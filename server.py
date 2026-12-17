"""Florette IS: a small web system for order handling (prototype).

Run:   python3 server.py        then open http://127.0.0.1:8081
Needs only Python 3.8+ (no extra libraries). Data is stored in florette.db (SQLite).
All historical orders are simulated for the course project.
"""
import base64
import datetime as dt
import json
import math
import hashlib
import hmac
import secrets
import os
import re
import sqlite3
import sys
import uuid
from http.server import BaseHTTPRequestHandler, ThreadingHTTPServer
from urllib.parse import parse_qs, urlparse

import crm
import inventory
import supply
import sentiment
import chatbot
from product_i18n import i18n_for
import forecast

HERE = os.path.dirname(os.path.abspath(__file__))
DB = os.environ.get("FLORETTE_DB") or os.path.join(HERE, "florette.db")
STATIC = os.path.join(HERE, "static")
UPLOADS = os.path.join(HERE, "uploads")
STATUSES = ["New", "Paid", "Being made", "Photo approved", "Picked up", "Delivered"]
CHANNELS = ["Instagram", "WhatsApp", "TikTok", "Walk-in"]
FMT = "%Y-%m-%d %H:%M"
PEAK_DAYS = ("2026-02-13", "2026-02-14", "2026-02-15", "2026-03-06", "2026-03-07", "2026-03-08")

# ------------------------------------------------------------------ SQL page
QUERIES = [
    {"id": "q1", "title": "Q1. What share of deliveries is late?",
     "business": "Part 1 problem: late delivery. How big is it in our data?",
     "sql": """SELECT COUNT(*) AS delivered_orders,
       SUM(CASE WHEN on_time = 'no' THEN 1 ELSE 0 END) AS late_orders,
       ROUND(100.0 * SUM(CASE WHEN on_time = 'no' THEN 1 ELSE 0 END) / COUNT(*), 1) AS late_percent
FROM v_orders
WHERE status = 'Delivered' AND is_demo = 0;"""},
    {"id": "q2", "title": "Q2. Which sales channel brings the most revenue?",
     "business": "Where should the shop put its effort: Instagram, WhatsApp, TikTok or the shop itself?",
     "sql": """SELECT channel,
       COUNT(*) AS orders,
       SUM(amount) AS revenue_kzt,
       ROUND(100.0 * SUM(amount) / (SELECT SUM(amount) FROM orders WHERE is_demo = 0), 1) AS share_percent
FROM orders
WHERE is_demo = 0
GROUP BY channel
ORDER BY revenue_kzt DESC;"""},
    {"id": "q3", "title": "Q3. Which 5 bouquets sell best? (JOIN with the catalog)",
     "business": "What should the florists keep in stock? Stems come from the catalog table.",
     "sql": """SELECT p.name AS bouquet,
       SUM(o.quantity) AS units_sold,
       SUM(o.quantity * p.stems) AS stems_needed,
       SUM(o.amount) AS revenue_kzt
FROM orders o
JOIN products p ON p.product_id = o.product_id
WHERE o.is_demo = 0
GROUP BY p.product_id
ORDER BY units_sold DESC
LIMIT 5;"""},
    {"id": "q4", "title": "Q4. How many customers order again?",
     "business": "Customer intimacy strategy (Part 1): do customers come back? Customers are matched by phone number.",
     "sql": """SELECT COUNT(*) AS customers,
       SUM(CASE WHEN n >= 2 THEN 1 ELSE 0 END) AS repeat_customers,
       ROUND(100.0 * SUM(CASE WHEN n >= 2 THEN 1 ELSE 0 END) / COUNT(*), 1) AS repeat_percent
FROM (SELECT c.phone, COUNT(*) AS n
      FROM orders o JOIN customers c ON c.customer_id = o.customer_id
      WHERE o.is_demo = 0
      GROUP BY c.phone);"""},
    {"id": "q5", "title": "Q5. On which weekdays are the most deliveries?",
     "business": "How should courier shifts be planned during the week?",
     "sql": """SELECT CASE strftime('%w', delivery_slot)
         WHEN '1' THEN 'Mon' WHEN '2' THEN 'Tue' WHEN '3' THEN 'Wed' WHEN '4' THEN 'Thu'
         WHEN '5' THEN 'Fri' WHEN '6' THEN 'Sat' ELSE 'Sun' END AS weekday,
       COUNT(*) AS orders
FROM orders
WHERE is_demo = 0
GROUP BY strftime('%w', delivery_slot)
ORDER BY (CAST(strftime('%w', delivery_slot) AS INTEGER) + 6) % 7;"""},
    {"id": "q6", "title": "Q6. Are deliveries later on holiday days?",
     "business": "Supports decision 1 (couriers). Holiday period = 13-15 Feb and 6-8 Mar.",
     "sql": """SELECT CASE WHEN date(delivery_slot) IN ('2026-02-13','2026-02-14','2026-02-15',
                                 '2026-03-06','2026-03-07','2026-03-08')
            THEN 'Holiday period' ELSE 'Normal days' END AS day_type,
       COUNT(*) AS orders,
       SUM(CASE WHEN on_time = 'no' THEN 1 ELSE 0 END) AS late_orders,
       ROUND(100.0 * SUM(CASE WHEN on_time = 'no' THEN 1 ELSE 0 END) / COUNT(*), 1) AS late_percent
FROM v_orders
WHERE status = 'Delivered' AND is_demo = 0
GROUP BY day_type;"""},
]


def conclusion(qid, rows):
    try:
        if qid == "q1":
            r = rows[0]
            return "%s of %s deliveries were late (%s%%)." % (r["late_orders"], r["delivered_orders"], r["late_percent"])
        if qid == "q2":
            return "%s is the biggest channel with %s%% of revenue; %s is the smallest." % (
                rows[0]["channel"], rows[0]["share_percent"], rows[-1]["channel"])
        if qid == "q3":
            return "%s sells best (%s units). The top 5 are all in the shop's catalog, so stems per bouquet are known." % (
                rows[0]["bouquet"], rows[0]["units_sold"])
        if qid == "q4":
            r = rows[0]
            return "%s of %s customers (%s%%) ordered more than once." % (r["repeat_customers"], r["customers"], r["repeat_percent"])
        if qid == "q5":
            best = max(rows, key=lambda x: x["orders"])
            return "%s is the busiest weekday (%s orders)." % (best["weekday"], best["orders"])
        if qid == "q6":
            d = {r["day_type"]: r for r in rows}
            return "Holiday period: %s%% late, normal days: %s%% late." % (
                d["Holiday period"]["late_percent"], d["Normal days"]["late_percent"])
    except Exception:  # noqa
        return ""
    return ""


# ------------------------------------------------------------------ helpers
def conn():
    c = sqlite3.connect(DB, timeout=10)
    c.row_factory = sqlite3.Row
    c.execute("PRAGMA foreign_keys = ON")
    return c


def has_db_obj(c, name):
    return c.execute(
        "SELECT 1 FROM sqlite_master WHERE type IN ('table','view') AND name = ?",
        (name,),
    ).fetchone() is not None


def ro_conn():
    c = sqlite3.connect("file:%s?mode=ro" % DB.replace("\\", "/"), uri=True)
    c.row_factory = sqlite3.Row
    return c


def now_s():
    return dt.datetime.now().strftime(FMT)


def rows(c, sql, args=()):
    return [dict(r) for r in c.execute(sql, args).fetchall()]


class ApiError(Exception):
    def __init__(self, msg, code=400):
        Exception.__init__(self, msg)
        self.code = code


def _hide_secrets(action, table, column, *_):
    if action == sqlite3.SQLITE_READ:
        if table in ("customer_sessions", "staff_users", "staff_sessions"):
            return sqlite3.SQLITE_DENY
        if column in ("password_salt", "password_hash"):
            return sqlite3.SQLITE_IGNORE  # reads as NULL
    return sqlite3.SQLITE_OK


def run_select(sql):
    s = sql.strip().rstrip(";").strip()
    if not re.match(r"^(select|with)\b", s, re.I) or ";" in s:
        raise ApiError("Only one SELECT query is allowed.")
    c = ro_conn()
    c.set_authorizer(_hide_secrets)
    try:
        cur = c.execute(s)
        cols = [d[0] for d in cur.description]
        data = [dict(zip(cols, r)) for r in cur.fetchmany(300)]
        return cols, data
    except sqlite3.Error as e:
        raise ApiError("SQL error: %s" % e)
    finally:
        c.close()


# ------------------------------------------------------------------ API
PERIODS = {
    "all": ("All time", "1=1"),
    "jan": ("January 2026", "date(delivery_slot) BETWEEN '2026-01-01' AND '2026-01-31'"),
    "feb": ("February 2026", "date(delivery_slot) BETWEEN '2026-02-01' AND '2026-02-28'"),
    "mar": ("March 2026", "date(delivery_slot) BETWEEN '2026-03-01' AND '2026-03-31'"),
    "last30": ("Last 30 days of history", "date(delivery_slot) BETWEEN '2026-02-14' AND '2026-03-15'"),
    "holidays": ("Holiday periods", "date(delivery_slot) IN ('2026-02-13','2026-02-14','2026-02-15','2026-03-06','2026-03-07','2026-03-08')"),
}


def _build_dashboard_insights(exec_data, kpi_data, channels, holiday_stats):
    """Generate 4 data-driven managerial insights from live database metrics."""
    insights = []

    # 1. Inventory / Low Stock insight
    ls = exec_data["low_stock"]
    if ls["connected"]:
        if ls["count"] > 0:
            preview = ", ".join("%s (%s/%s %s)" % (x["item_name"], x["quantity"], x["min_quantity"], x["unit"])
                                for x in ls["items"][:3])
            insights.append({
                "area": "Inventory",
                "severity": "high",
                "title": "%d items at or below minimum stock" % ls["count"],
                "detail": "%s. Trigger supplier reorder immediately taking delivery lead time into account." % preview,
            })
        else:
            insights.append({
                "area": "Inventory",
                "severity": "ok",
                "title": "All stock items above safety minimum",
                "detail": "No shortages right now. Keep monitoring stem usage on weekend and holiday spikes.",
            })
    else:
        insights.append({
            "area": "Inventory",
            "severity": "med",
            "title": "Stock table pending Part 1 ERP merge",
            "detail": "Once Part 1 (suppliers & stock) is merged, low-stock alerts and lead-time warnings appear here automatically.",
        })

    # 2. Logistics / Delivery timing insight
    if holiday_stats and len(holiday_stats) >= 2:
        by_type = {r["day_type"]: r for r in holiday_stats}
        h = by_type.get("Holiday period")
        n = by_type.get("Normal days")
        if h and n:
            insights.append({
                "area": "Logistics",
                "severity": "high" if (h["late_percent"] or 0) > 25 else "med",
                "title": "Holiday late deliveries reach %s%% vs %s%% on normal days" % (h["late_percent"], n["late_percent"]),
                "detail": "Allocate extra couriers during peak 2-hour windows on 14 Feb and 8 Mar using Calculator 1 below.",
            })
    elif kpi_data.get("on_time_percent") is not None:
        insights.append({
            "area": "Logistics",
            "severity": "high" if kpi_data["on_time_percent"] < 90 else "ok",
            "title": "On-time delivery rate is %s%%" % kpi_data["on_time_percent"],
            "detail": "Average courier trip takes %s min (%s late orders in period)." % (
                kpi_data.get("avg_delivery_min") or "-", kpi_data.get("late_orders") or 0),
        })

    # 3. Best-seller & Assortment insight
    bs = exec_data.get("best_selling")
    if bs and exec_data.get("total_sales"):
        share = round(100.0 * bs["revenue"] / max(1, exec_data["total_sales"]), 1)
        insights.append({
            "area": "Assortment",
            "severity": "ok",
            "title": "%s leads sales (%s units, %s%% of revenue)" % (bs["name"], bs["units"], share),
            "detail": "Prioritize stem safety stock for top-selling bouquets and feature them first in the online catalog.",
        })

    # 4. Channels & Repeat customers insight
    if channels:
        top_ch = channels[0]
        rep_pct = kpi_data.get("repeat_percent")
        insights.append({
            "area": "CRM & Channels",
            "severity": "med" if (rep_pct is not None and rep_pct < 35) else "ok",
            "title": "%s drives %s%% of revenue · Repeat buyers: %s%%" % (
                top_ch["channel"], top_ch["share_percent"], rep_pct if rep_pct is not None else "-"),
            "detail": "Target returning customers with CRM promo codes to raise repeat rate and shift chats into tracked orders.",
        })

    return insights


def api_dashboard(qs=None):
    qs = qs or {}
    key = qs.get("period", ["all"])[0]
    include_live = qs.get("include_live", ["1"])[0] != "0"
    label, F = PERIODS.get(key, PERIODS["all"])
    exec_where = F if include_live else ("%s AND is_demo = 0" % F)

    c = conn()
    try:
        # Operational KPIs on delivered orders (backward compatible with home.js)
        k = rows(c, """SELECT COUNT(*) AS orders, SUM(amount) AS revenue, ROUND(AVG(amount)) AS avg_order,
                              SUM(on_time='yes') AS on_time, SUM(on_time='no') AS late,
                              ROUND(AVG(rating),2) AS avg_rating, COUNT(rating) AS rated
                       FROM v_orders WHERE status='Delivered' AND %s""" % F)[0]
        dur = rows(c, """SELECT ROUND(AVG((julianday(delivered_at)-julianday(picked_up_at))*1440)) AS m
                         FROM orders WHERE status='Delivered' AND %s""" % F)[0]["m"]
        rep = rows(c, """SELECT COUNT(*) AS customers, SUM(n>=2) AS repeat FROM
                         (SELECT c.phone, COUNT(*) AS n FROM orders o JOIN customers c ON c.customer_id=o.customer_id
                          WHERE o.status='Delivered' AND %s GROUP BY c.phone)""" % F)[0]

        # Executive KPIs from live + historical database
        ex = rows(c, """SELECT COUNT(*) AS total_orders,
                               COALESCE(SUM(amount), 0) AS total_sales,
                               SUM(CASE WHEN status='Delivered' THEN 1 ELSE 0 END) AS delivered_orders,
                               COALESCE(SUM(CASE WHEN status='Delivered' THEN amount ELSE 0 END), 0) AS delivered_sales,
                               SUM(CASE WHEN status!='Delivered' THEN 1 ELSE 0 END) AS active_orders,
                               SUM(CASE WHEN is_demo=1 THEN 1 ELSE 0 END) AS live_orders,
                               COALESCE(SUM(CASE WHEN is_demo=1 THEN amount ELSE 0 END), 0) AS live_sales
                        FROM orders WHERE %s""" % exec_where)[0]
        best_rows = rows(c, """SELECT p.product_id, p.name, SUM(o.quantity) AS units, SUM(o.amount) AS revenue
                               FROM orders o JOIN products p USING(product_id)
                               WHERE %s
                               GROUP BY p.product_id
                               ORDER BY units DESC, revenue DESC
                               LIMIT 1""" % exec_where)
        best_selling = best_rows[0] if best_rows else None

        low_connected = False
        low_items = []
        if has_db_obj(c, "v_stock"):
            low_connected = True
            low_items = rows(c, """SELECT item_name, category, unit, quantity, min_quantity, supplier, lead_time_days
                                   FROM v_stock WHERE level = 'LOW'
                                   ORDER BY (quantity - min_quantity) ASC, item_name""")
        elif has_db_obj(c, "stock"):
            low_connected = True
            low_items = rows(c, """SELECT item_name, category, unit, quantity, min_quantity,
                                          '' AS supplier, 0 AS lead_time_days
                                   FROM stock WHERE quantity <= min_quantity
                                   ORDER BY (quantity - min_quantity) ASC, item_name""")

        channels = rows(c, """SELECT channel, SUM(amount) AS revenue, COUNT(*) AS orders
                              FROM orders WHERE %s GROUP BY channel ORDER BY revenue DESC""" % exec_where)
        total_ch_rev = sum(ch["revenue"] or 0 for ch in channels) or 1
        for ch in channels:
            ch["share_percent"] = round(100.0 * (ch["revenue"] or 0) / total_ch_rev, 1)

        daily = rows(c, """SELECT date(delivery_slot) AS day, COUNT(*) AS orders,
                                  SUM(CASE WHEN on_time='no' THEN 1 ELSE 0 END) AS late
                           FROM v_orders WHERE status='Delivered' AND is_demo=0 AND %s
                           GROUP BY date(delivery_slot) ORDER BY day""" % F)
        top = rows(c, """SELECT p.product_id, p.name AS bouquet, SUM(o.quantity) AS units, SUM(o.amount) AS revenue
                         FROM orders o JOIN products p USING(product_id)
                         WHERE %s GROUP BY p.product_id ORDER BY revenue DESC LIMIT 8""" % exec_where)
        weekdays = rows(c, """SELECT CASE strftime('%%w', delivery_slot)
                                       WHEN '1' THEN 'Mon' WHEN '2' THEN 'Tue' WHEN '3' THEN 'Wed'
                                       WHEN '4' THEN 'Thu' WHEN '5' THEN 'Fri' WHEN '6' THEN 'Sat' ELSE 'Sun' END AS weekday,
                                     COUNT(*) AS orders,
                                     COALESCE(SUM(amount), 0) AS revenue
                              FROM orders WHERE %s
                              GROUP BY strftime('%%w', delivery_slot)
                              ORDER BY (CAST(strftime('%%w', delivery_slot) AS INTEGER) + 6) %% 7""" % exec_where)

        weekly = rows(c, """SELECT MIN(date(delivery_slot)) AS week_start, COUNT(*) AS orders, SUM(amount) AS revenue,
                                   ROUND(100.0*SUM(on_time='yes')/COUNT(*),1) AS on_time,
                                   ROUND(AVG((julianday(delivered_at)-julianday(picked_up_at))*1440)) AS duration,
                                   ROUND(AVG(amount)) AS avg_order, ROUND(AVG(rating),2) AS rating,
                                   ROUND(100.0*SUM(EXISTS(SELECT 1 FROM orders o2 WHERE o2.customer_id=v.customer_id
                                                          AND o2.created_at < v.created_at))/COUNT(*),1) AS repeat_share
                            FROM v_orders v WHERE status='Delivered' AND is_demo=0 AND %s
                            GROUP BY strftime('%%Y-%%W', delivery_slot) ORDER BY week_start""" % F)
        if include_live and key == "all" and (ex["live_orders"] or 0) > 0:
            weekly.append({
                "week_start": "Live",
                "orders": ex["live_orders"],
                "revenue": ex["live_sales"],
                "on_time": None,
                "duration": None,
                "avg_order": round(ex["live_sales"] / max(1, ex["live_orders"])),
                "rating": None,
                "repeat_share": None,
                "is_live": True,
            })

        holiday_stats = rows(c, """SELECT CASE WHEN date(delivery_slot) IN ('2026-02-13','2026-02-14','2026-02-15',
                                                                           '2026-03-06','2026-03-07','2026-03-08')
                                               THEN 'Holiday period' ELSE 'Normal days' END AS day_type,
                                          COUNT(*) AS orders,
                                          ROUND(100.0 * SUM(CASE WHEN on_time = 'no' THEN 1 ELSE 0 END) / COUNT(*), 1) AS late_percent
                                   FROM v_orders WHERE status = 'Delivered' AND is_demo = 0
                                   GROUP BY day_type""")

        active = rows(c, """SELECT order_id, customer_name, bouquet, product_id, status, delivery_slot FROM v_orders
                            WHERE status != 'Delivered' ORDER BY delivery_slot""")
        n = now_s()
        for a in active:
            a["overdue"] = a["delivery_slot"] < n
    finally:
        c.close()
    done = (k["on_time"] or 0) + (k["late"] or 0)
    kpi_data = {
        "orders": k["orders"], "revenue": k["revenue"] or 0, "avg_order": k["avg_order"],
        "on_time_percent": round(100.0 * (k["on_time"] or 0) / done, 1) if done else None,
        "late_orders": k["late"] or 0,
        "avg_delivery_min": dur,
        "repeat_percent": round(100.0 * (rep["repeat"] or 0) / rep["customers"], 1) if rep["customers"] else None,
        "avg_rating": k["avg_rating"], "rated": k["rated"],
    }
    exec_data = {
        "total_sales": ex["total_sales"] or 0,
        "total_orders": ex["total_orders"] or 0,
        "delivered_sales": ex["delivered_sales"] or 0,
        "delivered_orders": ex["delivered_orders"] or 0,
        "active_orders": ex["active_orders"] or 0,
        "live_orders": ex["live_orders"] or 0,
        "live_sales": ex["live_sales"] or 0,
        "best_selling": best_selling,
        "low_stock": {
            "count": len(low_items),
            "connected": low_connected,
            "items": low_items,
        },
    }
    insights = _build_dashboard_insights(exec_data, kpi_data, channels, holiday_stats)
    return {
        "kpi": kpi_data,
        "executive": exec_data,
        "low_stock": low_items,
        "insights": insights,
        "channels": channels, "daily": daily, "top": top, "weekdays": weekdays,
        "active": active, "peak_days": list(PEAK_DAYS),
        "weekly": weekly, "period": key, "period_label": label,
        "include_live": include_live, "updated_at": n,
        "periods": [{"key": kk, "label": vv[0]} for kk, vv in PERIODS.items()],
    }


TABLES = {"orders": "v_orders", "customers": "customers", "products": "products", "suppliers": "suppliers",
          "stock": "stock", "product_components": "product_components", "stock_movements": "stock_movements",
          "status_log": "status_log", "reviews": "reviews", "promo_codes": "promo_codes"}


def api_table(qs, limit=25):
    name = qs.get("name", ["orders"])[0]
    if name not in TABLES:
        raise ApiError("Unknown table.")
    src = TABLES[name]
    c = conn()
    cols = [r[1] for r in c.execute("PRAGMA table_info(%s)" % src).fetchall()]
    if name == "orders":
        cols = [x for x in ["order_id", "customer_name", "phone", "bouquet", "quantity", "amount", "channel", "created_at",
                            "delivery_slot", "delivered_at", "on_time", "status", "rating"] if x in cols]
    cols = [x for x in cols if x not in ("password_salt", "password_hash")]
    if name == "reviews":
        cols = [x for x in cols if x not in ("text_en",)]
    sort = qs.get("sort", [cols[0]])[0]
    sort = sort if sort in cols else cols[0]
    direction = "DESC" if qs.get("dir", ["asc"])[0] == "desc" else "ASC"
    q = qs.get("q", [""])[0].strip()
    where, args = "1=1", []
    if q:
        where = "(" + " OR ".join("CAST(%s AS TEXT) LIKE ?" % x for x in cols) + ")"
        args = ["%" + q + "%"] * len(cols)
    total = c.execute("SELECT COUNT(*) FROM %s WHERE %s" % (src, where), args).fetchone()[0]
    if limit is None:
        data = rows(c, "SELECT %s FROM %s WHERE %s ORDER BY %s %s" % (",".join(cols), src, where, sort, direction), args)
    else:
        page = max(1, int(qs.get("page", ["1"])[0] or 1))
        data = rows(c, "SELECT %s FROM %s WHERE %s ORDER BY %s %s LIMIT ? OFFSET ?" % (",".join(cols), src, where, sort, direction),
                    args + [limit, (page - 1) * limit])
    c.close()
    return {"name": name, "columns": cols, "rows": data, "total": total, "page_size": limit,
            "tables": [{"name": k2, "rows": None} for k2 in TABLES]}


def api_orders(qs):
    where, args = ["1=1"], []
    st = qs.get("status", [""])[0]
    if st == "active":
        where.append("status != 'Delivered'")
    elif st:
        where.append("status = ?")
        args.append(st)
    ch = qs.get("channel", [""])[0]
    if ch:
        where.append("channel = ?")
        args.append(ch)
    q = qs.get("q", [""])[0].strip()
    if q:
        where.append("(order_id LIKE ? OR customer_name LIKE ? OR phone LIKE ? OR bouquet LIKE ?)")
        args += ["%" + q + "%"] * 4
    late = qs.get("late", [""])[0]
    if late == "1":
        where.append("on_time = 'no'")
    c = conn()
    data = rows(c, """SELECT order_id, customer_name, phone, bouquet, quantity, amount, channel, address, created_at,
                             delivery_slot, status, picked_up_at, delivered_at, on_time, photo_link, photo_approved,
                             rating, is_demo,
                             EXISTS(SELECT 1 FROM customers cu WHERE cu.customer_id = v_orders.customer_id
                                    AND cu.password_hash IS NOT NULL) AS shop_customer
                      FROM v_orders WHERE %s
                      ORDER BY (status = 'Delivered'), CASE WHEN status='Delivered' THEN created_at END DESC,
                               delivery_slot LIMIT 400""" % " AND ".join(where), args)
    total = c.execute("SELECT COUNT(*) FROM orders").fetchone()[0]
    c.close()
    n = now_s()
    for d in data:
        d["overdue"] = d["status"] != "Delivered" and d["delivery_slot"] < n
        d["next_status"] = STATUSES[STATUSES.index(d["status"]) + 1] if d["status"] != "Delivered" else None
    return {"orders": data, "total_in_db": total}


def api_order(order_id):
    c = conn()
    o = rows(c, "SELECT * FROM v_orders WHERE order_id = ?", (order_id,))
    if not o:
        c.close()
        raise ApiError("Order not found", 404)
    log = rows(c, "SELECT status, changed_at FROM status_log WHERE order_id = ? ORDER BY log_id", (order_id,))
    used = rows(c, """SELECT s.item_name, s.unit, -m.change AS used FROM stock_movements m JOIN stock s ON s.stock_id = m.stock_id
                      WHERE m.order_id = ? AND m.reason = 'sale' ORDER BY s.category, s.item_name""", (order_id,))
    promo = rows(c, "SELECT code, discount_percent, discount_kzt FROM promo_codes WHERE used_order_id = ?", (order_id,))
    try:
        note = c.execute("SELECT photo_note FROM orders WHERE order_id = ?", (order_id,)).fetchone()
    except sqlite3.OperationalError:  # an older database without the column
        note = None
    shop_customer = has_shop_account(c, o[0]["customer_id"])
    c.close()
    o = o[0]
    o["shop_customer"] = shop_customer
    o["photo_note"] = note[0] if note else None
    o["promo"] = promo[0] if promo else None
    o["log"] = log
    o["stock_used"] = used
    o["next_status"] = STATUSES[STATUSES.index(o["status"]) + 1] if o["status"] != "Delivered" else None
    return o


def api_create_order(body):
    name = (body.get("customer_name") or "").strip()
    phone = re.sub(r"[^\d+]", "", body.get("phone") or "")
    channel = body.get("channel")
    address = (body.get("address") or "").strip()
    slot = (body.get("delivery_slot") or "").replace("T", " ")[:16]
    try:
        pid = int(body.get("product_id"))
        qty = int(body.get("quantity") or 1)
        dt.datetime.strptime(slot, FMT)
    except (TypeError, ValueError):
        raise ApiError("Check the bouquet, quantity and delivery time.")
    if len(name) < 2:
        raise ApiError("Customer name is required.")
    if len(re.sub(r"\D", "", phone)) < 10:
        raise ApiError("Phone number must have at least 10 digits.")
    if channel not in CHANNELS:
        raise ApiError("Choose a channel.")
    if len(address) < 3:
        raise ApiError("Address is required.")
    if not 1 <= qty <= 20:
        raise ApiError("Quantity must be from 1 to 20.")
    c = conn()
    try:
        c.execute("BEGIN IMMEDIATE")  # one writer at a time: order number and stock stay consistent
        p = c.execute("SELECT * FROM products WHERE product_id = ?", (pid,)).fetchone()
        if not p:
            raise ApiError("Unknown bouquet.")
        short = stock_shortages(c, pid, qty)
        if short:
            raise ApiError("Not enough stock for %d x %s: %s." % (qty, p["name"], "; ".join(
                "%s (need %d, have %d)" % (x["item_name"], x["need"], x["have"]) for x in short)), 409)
        cust = c.execute("SELECT customer_id FROM customers WHERE phone = ?", (phone,)).fetchone()
        if cust:
            cid = cust["customer_id"]
        else:
            cid = c.execute("INSERT INTO customers (name, phone, first_channel, created_at) VALUES (?,?,?,?)",
                            (name, phone, channel, now_s())).lastrowid
        last = c.execute("SELECT MAX(CAST(substr(order_id, 4) AS INTEGER)) FROM orders").fetchone()[0] or 0
        oid = "FL-%04d" % (last + 1)
        amount = p["price"] * qty
        promo = (body.get("promo_code") or "").strip().upper()
        discount = 0
        if promo:  # CRM: personal promo code of this customer (see crm.py)
            try:
                pr = crm.check_promo(c, promo, cid)
            except ValueError as e:
                raise ApiError(str(e))
            discount = int(round(amount * pr["discount_percent"] / 100.0))
            amount -= discount
        # The database triggers (see inventory.py) take the flowers from stock when this row is inserted.
        c.execute("""INSERT INTO orders (order_id, customer_id, product_id, quantity, channel, amount, address, created_at,
                                         delivery_slot, status, photo_approved, is_demo)
                     VALUES (?,?,?,?,?,?,?,?,?,?,0,1)""",
                  (oid, cid, pid, qty, channel, amount, address, now_s(), slot, "New"))
        if promo:
            crm.use_promo(c, promo, oid, discount)
        c.execute("INSERT INTO status_log (order_id, status, changed_at) VALUES (?,?,?)", (oid, "New", now_s()))
        c.commit()
    except sqlite3.IntegrityError as e:
        c.rollback()
        if "NOT_ENOUGH_STOCK" in str(e):
            raise ApiError("Not enough stock for this bouquet.", 409)
        raise ApiError("The order could not be saved: %s" % e)
    except Exception:
        c.rollback()
        raise
    finally:
        c.close()
    return api_order(oid)


def has_shop_account(c, customer_id):
    """True if the customer registered in the online shop. Such customers approve the bouquet photo
    themselves; for Instagram / WhatsApp / phone customers the staff confirm the approval for them."""
    try:
        r = c.execute("SELECT password_hash FROM customers WHERE customer_id = ?", (customer_id,)).fetchone()
    except sqlite3.OperationalError:  # older database without customer accounts
        return False
    return bool(r and r[0])


def api_advance(order_id):
    c = conn()
    c.execute("BEGIN IMMEDIATE")
    o = c.execute("SELECT * FROM orders WHERE order_id = ?", (order_id,)).fetchone()
    if not o:
        c.close()
        raise ApiError("Order not found", 404)
    if o["status"] == "Delivered":
        c.close()
        raise ApiError("This order is already delivered.")
    nxt = STATUSES[STATUSES.index(o["status"]) + 1]
    t = now_s()
    if nxt == "Photo approved":
        if not o["photo_link"]:
            c.close()
            raise ApiError("Attach the photo of the finished bouquet first. The customer must approve it.")
        if has_shop_account(c, o["customer_id"]):
            c.close()
            raise ApiError("This customer has a shop account: they approve the photo themselves in the shop (Track order).")
        c.execute("UPDATE orders SET photo_approved = 1 WHERE order_id = ?", (order_id,))
    if nxt == "Picked up":
        if not o["photo_approved"]:
            c.close()
            raise ApiError("The courier cannot take the order before the customer approves the photo.")
        c.execute("UPDATE orders SET picked_up_at = ? WHERE order_id = ?", (t, order_id))
    if nxt == "Delivered":
        c.execute("UPDATE orders SET delivered_at = ? WHERE order_id = ?", (t, order_id))
    c.execute("UPDATE orders SET status = ? WHERE order_id = ?", (nxt, order_id))
    c.execute("INSERT INTO status_log (order_id, status, changed_at) VALUES (?,?,?)", (order_id, nxt, t))
    c.commit()
    c.close()
    return api_order(order_id)


def api_photo(order_id, body):
    c = conn()
    c.execute("BEGIN IMMEDIATE")
    o = c.execute("SELECT * FROM orders WHERE order_id = ?", (order_id,)).fetchone()
    if not o:
        c.close()
        raise ApiError("Order not found", 404)
    if o["status"] in ("Picked up", "Delivered"):
        c.close()
        raise ApiError("The order is already dispatched.")
    link = (body.get("link") or "").strip()
    if body.get("data"):
        ext = os.path.splitext(body.get("filename") or "")[1].lower()
        if ext not in (".jpg", ".jpeg", ".png", ".webp"):
            c.close()
            raise ApiError("Use a JPG, PNG or WEBP photo.")
        try:
            raw = base64.b64decode(body["data"].split(",")[-1])
        except Exception:  # noqa
            c.close()
            raise ApiError("Could not read the photo.")
        if len(raw) > 4 * 1024 * 1024:
            c.close()
            raise ApiError("The photo is larger than 4 MB.")
        os.makedirs(UPLOADS, exist_ok=True)
        fname = "%s_%s%s" % (order_id, uuid.uuid4().hex, ext)
        with open(os.path.join(UPLOADS, fname), "wb") as fh:
            fh.write(raw)
        link = "/uploads/" + fname
    if not link:
        c.close()
        raise ApiError("Add a photo file or a link.")
    if not re.match(r"^(https?://|/uploads/)", link):
        c.close()
        raise ApiError("The link must start with http:// or https://")
    c.execute("UPDATE orders SET photo_link = ?, photo_approved = 0 WHERE order_id = ?", (link, order_id))
    try:  # a new photo answers the customer's remake request
        c.execute("UPDATE orders SET photo_note = NULL WHERE order_id = ?", (order_id,))
    except sqlite3.OperationalError:
        pass
    if o["status"] == "Photo approved":
        c.execute("UPDATE orders SET status = 'Being made' WHERE order_id = ?", (order_id,))
        c.execute("INSERT INTO status_log (order_id, status, changed_at) VALUES (?,?,?)",
                  (order_id, "Being made", now_s()))
    c.commit()
    c.close()
    return api_order(order_id)



# ------------------------------------------------------------------ STAFF SIDE (login with roles: staff / manager)
# Demo accounts. On the hosting set STAFF_PASSWORD and MANAGER_PASSWORD to change the passwords.
STAFF_ACCOUNTS = [
    ("staff", "Staff", "staff", "STAFF_PASSWORD", "staff123"),
    ("manager", "Manager", "manager", "MANAGER_PASSWORD", "manager123"),
]
# staff: orders, catalog, stock.  manager: everything (also dashboard, customers, SQL, reviews).
STAFF_PATHS = (r"^/api/orders$", r"^/api/orders/FL-\d+(/(advance|photo))?$", r"^/api/stock$",
               r"^/api/stock/\d+/restock$", r"^/api/supply/reorder$", r"^/api/catalog$")


def ensure_staff_schema():
    c = conn()
    c.execute("""CREATE TABLE IF NOT EXISTS staff_users (
        username TEXT PRIMARY KEY, display_name TEXT NOT NULL,
        role TEXT NOT NULL CHECK (role IN ('staff','manager')),
        password_salt TEXT NOT NULL, password_hash TEXT NOT NULL)""")
    c.execute("""CREATE TABLE IF NOT EXISTS staff_sessions (
        token TEXT PRIMARY KEY, username TEXT NOT NULL REFERENCES staff_users(username),
        created_at TEXT NOT NULL)""")
    for username, name, role, env, default in STAFF_ACCOUNTS:
        salt = secrets.token_hex(16)
        digest = _password_digest(os.environ.get(env) or default, salt)
        c.execute("""INSERT INTO staff_users (username, display_name, role, password_salt, password_hash)
                     VALUES (?,?,?,?,?) ON CONFLICT(username) DO UPDATE SET
                     display_name=excluded.display_name, role=excluded.role,
                     password_salt=excluded.password_salt, password_hash=excluded.password_hash""",
                  (username, name, role, salt, digest))
    c.commit()
    c.close()


def api_staff_login(body):
    username = (body.get("username") or "").strip().lower()
    password = body.get("password") or ""
    c = conn()
    u = c.execute("SELECT * FROM staff_users WHERE username = ?", (username,)).fetchone()
    if not u or not hmac.compare_digest(_password_digest(password, u["password_salt"]), u["password_hash"]):
        c.close()
        raise ApiError("Incorrect username or password.", 401)
    token = secrets.token_urlsafe(32)
    c.execute("INSERT INTO staff_sessions (token, username, created_at) VALUES (?,?,?)", (token, username, now_s()))
    c.commit()
    c.close()
    return {"token": token, "user": {"username": username, "name": u["display_name"], "role": u["role"]}}


def staff_from_token(token):
    if not token:
        return None
    c = conn()
    u = c.execute("""SELECT u.username, u.display_name AS name, u.role FROM staff_sessions s
                     JOIN staff_users u ON u.username = s.username WHERE s.token = ?""", (token,)).fetchone()
    c.close()
    return dict(u) if u else None


def api_staff_logout(token):
    c = conn()
    c.execute("DELETE FROM staff_sessions WHERE token = ?", (token,))
    c.commit()
    c.close()
    return {"ok": True}


def role_needed(path):
    """Lowest role that may call this path: 'staff' or 'manager'."""
    return "staff" if any(re.match(p, path) for p in STAFF_PATHS) else "manager"


# ------------------------------------------------------------------ CUSTOMER SIDE (demo authentication and payment)
def ensure_customer_schema():
    """Add customer login fields without changing the existing course-project schema."""
    c = conn()
    existing = {r[1] for r in c.execute("PRAGMA table_info(customers)").fetchall()}
    if "password_salt" not in existing:
        c.execute("ALTER TABLE customers ADD COLUMN password_salt TEXT")
    if "password_hash" not in existing:
        c.execute("ALTER TABLE customers ADD COLUMN password_hash TEXT")
    c.execute("""CREATE TABLE IF NOT EXISTS customer_sessions (
        token TEXT PRIMARY KEY,
        customer_id INTEGER NOT NULL REFERENCES customers(customer_id),
        created_at TEXT NOT NULL
    )""")
    c.commit()
    c.close()


def _password_digest(password, salt):
    return hashlib.pbkdf2_hmac("sha256", password.encode("utf-8"), salt.encode("utf-8"), 180000).hex()


def api_register(body):
    name = (body.get("name") or body.get("customer_name") or "").strip()
    phone = re.sub(r"[^\d+]", "", body.get("phone") or "")
    password = body.get("password") or ""
    if len(name) < 2:
        raise ApiError("Enter your name.")
    if len(re.sub(r"\D", "", phone)) < 10:
        raise ApiError("Enter a valid phone number.")
    if len(password) < 6:
        raise ApiError("Password must contain at least 6 characters.")
    c = conn()
    old = c.execute("SELECT customer_id, name, password_hash FROM customers WHERE phone = ?", (phone,)).fetchone()
    if old and old["password_hash"]:
        c.close()
        raise ApiError("An account with this phone number already exists.", 409)
    salt = secrets.token_hex(16)
    digest = _password_digest(password, salt)
    if old:  # an earlier Instagram / WhatsApp / phone customer: the new account keeps their order history and promo
        cid, name = old["customer_id"], old["name"]
        c.execute("UPDATE customers SET password_salt = ?, password_hash = ? WHERE customer_id = ?", (salt, digest, cid))
    else:
        cid = c.execute("INSERT INTO customers (name, phone, first_channel, created_at, password_salt, password_hash) VALUES (?,?,?,?,?,?)",
                        (name, phone, "Walk-in", now_s(), salt, digest)).lastrowid
    token = secrets.token_urlsafe(32)
    c.execute("INSERT INTO customer_sessions (token, customer_id, created_at) VALUES (?,?,?)", (token, cid, now_s()))
    c.commit()
    c.close()
    return {"token": token, "customer": {"customer_id": cid, "name": name, "phone": phone}}


def api_login(body):
    phone = re.sub(r"[^\d+]", "", body.get("phone") or "")
    password = body.get("password") or ""
    c = conn()
    customer = c.execute("SELECT * FROM customers WHERE phone = ?", (phone,)).fetchone()
    if not customer or not customer["password_salt"] or not customer["password_hash"]:
        c.close()
        raise ApiError("Incorrect phone number or password.", 401)
    candidate = _password_digest(password, customer["password_salt"])
    if not hmac.compare_digest(candidate, customer["password_hash"]):
        c.close()
        raise ApiError("Incorrect phone number or password.", 401)
    token = secrets.token_urlsafe(32)
    c.execute("INSERT INTO customer_sessions (token, customer_id, created_at) VALUES (?,?,?)",
              (token, customer["customer_id"], now_s()))
    c.commit()
    result = {"token": token, "customer": {"customer_id": customer["customer_id"],
              "name": customer["name"], "phone": customer["phone"]}}
    c.close()
    return result


def api_customer_orders(token):
    if not token:
        raise ApiError("Please log in.", 401)
    c = conn()
    session = c.execute("SELECT customer_id FROM customer_sessions WHERE token = ?", (token,)).fetchone()
    if not session:
        c.close()
        raise ApiError("Session expired. Please log in again.", 401)
    result = rows(c, "SELECT order_id, product_id, quantity, amount, address, created_at, delivery_slot, status, photo_link, photo_approved FROM orders WHERE customer_id = ? ORDER BY created_at DESC",
                  (session["customer_id"],))
    c.close()
    return {"orders": result}


def api_demo_payment(body):
    """Simulate successful payment by moving a new order to Paid; no real money is charged."""
    order_id = (body.get("order_id") or "").strip().upper()
    if not re.match(r"^FL-\d{4,}$", order_id):
        raise ApiError("Enter a valid order number.")
    c = conn()
    o = c.execute("SELECT status FROM orders WHERE order_id = ?", (order_id,)).fetchone()
    if not o:
        c.close()
        raise ApiError("Order not found.", 404)
    if o["status"] == "Paid":
        c.close()
        return {"payment": "already_paid", "order": api_order(order_id)}
    if o["status"] != "New":
        c.close()
        raise ApiError("Only a new order can be paid in the demo.")
    t = now_s()
    c.execute("UPDATE orders SET status = 'Paid' WHERE order_id = ?", (order_id,))
    c.execute("INSERT INTO status_log (order_id, status, changed_at) VALUES (?,?,?)", (order_id, "Paid", t))
    c.commit()
    c.close()
    return {"payment": "demo_success", "message": "Demo payment successful. No real money was charged.", "order": api_order(order_id)}
def stock_shortages(c, pid, qty):
    """Stock items that are not enough for qty bouquets of product pid."""
    return rows(c, """SELECT s.item_name, s.unit, s.quantity AS have, pc.quantity * ? AS need
                      FROM product_components pc JOIN stock s ON s.stock_id = pc.stock_id
                      WHERE pc.product_id = ? AND s.quantity < pc.quantity * ? ORDER BY s.item_name""", (qty, pid, qty))


def api_catalog():
    c = conn()
    # available = how many bouquets of this kind the current stock allows (the scarcest item decides)
    data = rows(c, """SELECT p.*, COALESCE((SELECT MIN(s.quantity / pc.quantity) FROM product_components pc
                                            JOIN stock s ON s.stock_id = pc.stock_id
                                            WHERE pc.product_id = p.product_id), 0) AS available
                      FROM products p ORDER BY p.price""")
    c.close()
    for p in data:  # Russian / Kazakh names for the shop
        p["i18n"] = i18n_for(p["name"])
    return {"products": data}


def api_stock():
    c = conn()
    items = rows(c, "SELECT * FROM v_stock ORDER BY (level = 'OK'), category, item_name")
    suppliers = rows(c, """SELECT sp.*, (SELECT COUNT(*) FROM stock s WHERE s.supplier_id = sp.supplier_id) AS items
                           FROM suppliers sp ORDER BY sp.name""")
    moves = rows(c, """SELECT m.movement_id, m.created_at, s.item_name, s.unit, m.change, m.reason, m.order_id
                       FROM stock_movements m JOIN stock s ON s.stock_id = m.stock_id
                       ORDER BY m.movement_id DESC LIMIT 30""")
    value = c.execute("SELECT COALESCE(SUM(quantity * unit_cost), 0) FROM stock").fetchone()[0]
    c.close()
    return {"items": items, "suppliers": suppliers, "movements": moves,
            "summary": {"items": len(items), "low": sum(1 for i in items if i["level"] == "LOW"),
                        "suppliers": len(suppliers), "value": value}}


def api_restock(stock_id, body):
    """A delivery from the supplier arrived: add it to stock (the trigger updates the quantity)."""
    try:
        qty = int(body.get("quantity"))
    except (TypeError, ValueError):
        raise ApiError("Enter the quantity as a whole number.")
    if not 1 <= qty <= 100000:
        raise ApiError("Quantity must be from 1 to 100000.")
    c = conn()
    try:
        c.execute("BEGIN IMMEDIATE")
        if not c.execute("SELECT 1 FROM stock WHERE stock_id = ?", (stock_id,)).fetchone():
            raise ApiError("Stock item not found", 404)
        c.execute("INSERT INTO stock_movements (stock_id, change, reason, order_id, created_at) VALUES (?,?,'restock',NULL,?)",
                  (stock_id, qty, now_s()))
        c.commit()
    except Exception:
        c.rollback()
        raise
    finally:
        c.close()
    c = conn()
    item = rows(c, "SELECT * FROM v_stock WHERE stock_id = ?", (stock_id,))[0]
    c.close()
    return item


def api_crm():
    c = conn()
    try:
        return crm.overview(c)
    finally:
        c.close()


def api_crm_customer(customer_id):
    c = conn()
    try:
        card = crm.customer_card(c, customer_id)
    finally:
        c.close()
    if not card:
        raise ApiError("Customer not found", 404)
    return card


def customer_from_token(c, token):
    s = c.execute("SELECT customer_id FROM customer_sessions WHERE token = ?", (token,)).fetchone() if token else None
    if not s:
        raise ApiError("Please log in.", 401)
    return s["customer_id"]


def ensure_photo_schema():
    """orders.photo_note: what the customer asked to change after seeing the bouquet photo."""
    c = sqlite3.connect(DB)
    cols = [r[1] for r in c.execute("PRAGMA table_info(orders)")]
    if "photo_note" not in cols:
        c.execute("ALTER TABLE orders ADD COLUMN photo_note TEXT")
        c.commit()
    c.close()


def api_customer_photo(token, order_id, decision, body):
    """The customer approves the bouquet photo in the shop, or asks the florist to remake it.
    Only after approval can the courier pick the order up (see api_advance)."""
    c = conn()
    try:
        c.execute("BEGIN IMMEDIATE")
        cid = customer_from_token(c, token)
        o = c.execute("SELECT * FROM orders WHERE order_id = ?", (order_id,)).fetchone()
        if not o or o["customer_id"] != cid:
            raise ApiError("Order not found.", 404)
        if o["status"] != "Being made" or not o["photo_link"] or o["photo_approved"]:
            raise ApiError("There is no new bouquet photo to check for this order.")
        if decision == "approve":
            t = now_s()
            c.execute("UPDATE orders SET photo_approved = 1, photo_note = NULL, status = 'Photo approved' WHERE order_id = ?",
                      (order_id,))
            c.execute("INSERT INTO status_log (order_id, status, changed_at) VALUES (?,?,?)", (order_id, "Photo approved", t))
        else:
            note = (body.get("comment") or "").strip()[:300] or "Please make the bouquet again."
            c.execute("UPDATE orders SET photo_link = NULL, photo_approved = 0, photo_note = ? WHERE order_id = ?",
                      (note, order_id))
        c.commit()
    except Exception:
        c.rollback()
        raise
    finally:
        c.close()
    return api_order(order_id)


def api_customer_promo(token):
    """The logged-in customer's own active promo code (shown in the shop and used at checkout)."""
    c = conn()
    try:
        cid = customer_from_token(c, token)
        crm.generate_promos(c)
        p = c.execute("""SELECT code, discount_percent, valid_until FROM promo_codes
                         WHERE customer_id = ? AND used_order_id IS NULL AND valid_until >= ?""", (cid, now_s())).fetchone()
        return {"promo": dict(p) if p else None}
    finally:
        c.close()


def api_reorder():
    c = conn()
    try:
        return supply.suggestions(c)
    finally:
        c.close()


def api_sql():
    out = []
    for q in QUERIES:
        cols, data = run_select(q["sql"])
        out.append(dict(q, columns=cols, rows=data, conclusion=conclusion(q["id"], data)))
    return {"queries": out}


def api_reviews():
    c = conn()
    revs = rows(c, "SELECT review_id AS id, review_date AS date, author, verified, lang, text, text_en, "
                   "manual_sentiment, manual_themes FROM reviews ORDER BY review_date, review_id")
    c.close()
    for r in revs:
        r["manual_themes"] = json.loads(r["manual_themes"])
        r["verified"] = bool(r["verified"])
    res = sentiment.analyse(revs)
    res["test"] = sentiment.analyse_test()
    return res


def api_decision_couriers(qs):
    day = qs.get("date", ["2026-03-08"])[0]
    per_courier = int(qs.get("capacity", ["3"])[0] or 3)
    c = conn()
    data = rows(c, """SELECT CAST(substr(delivery_slot, 12, 2) AS INTEGER) AS hour, COUNT(*) AS orders
                      FROM orders WHERE date(delivery_slot) = ? AND is_demo = 0 GROUP BY hour ORDER BY hour""", (day,))
    c.close()
    blocks = {}
    for r in data:
        b = r["hour"] // 2 * 2
        blocks[b] = blocks.get(b, 0) + r["orders"]
    total = sum(blocks.values())
    peak = max(blocks.values()) if blocks else 0
    return {"date": day, "total_orders": total, "capacity": per_courier,
            "blocks": [{"from": "%02d:00" % b, "to": "%02d:00" % (b + 2), "orders": n} for b, n in sorted(blocks.items())],
            "peak_block_orders": peak, "couriers_needed": math.ceil(peak / per_courier) if peak else 0}


def api_decision_purchase(qs):
    peak = qs.get("peak", ["2026-03-08"])[0]
    growth = float(qs.get("growth", ["10"])[0])
    safety = float(qs.get("safety", ["10"])[0])
    c = conn()
    data = rows(c, """SELECT p.name AS bouquet, SUM(o.quantity) AS units, SUM(o.quantity * p.stems) AS stems
                      FROM orders o JOIN products p USING(product_id)
                      WHERE date(o.delivery_slot) = ? AND o.is_demo = 0 GROUP BY p.product_id ORDER BY stems DESC""", (peak,))
    c.close()
    factor = (1 + growth / 100.0) * (1 + safety / 100.0)
    for r in data:
        r["recommended_units"] = math.ceil(r["units"] * factor)
        r["recommended_stems"] = math.ceil(r["stems"] * factor)
    return {"peak": peak, "growth": growth, "safety": safety, "factor": round(factor, 3), "rows": data,
            "total_stems": sum(r["stems"] for r in data),
            "recommended_stems": sum(r["recommended_stems"] for r in data)}


def api_forecast(qs=None):
    qs = qs or {}
    horizon = qs.get("horizon", ["14"])[0]
    scenario = qs.get("scenario", ["normal"])[0]
    include_live = qs.get("include_live", ["1"])[0] != "0"
    return forecast.build_forecast(horizon=horizon, scenario=scenario, include_live=include_live, db_path=DB)


def api_chat(body):
    """Bouquet assistant: message + optional history → reply + product cards."""
    message = (body.get("message") or body.get("text") or "").strip()
    history = body.get("history") or []
    if not isinstance(history, list):
        history = []
    # keep history short to avoid abuse
    history = history[-12:]
    lang = body.get("lang") if body.get("lang") in ("en", "ru", "kk") else "ru"
    result = chatbot.reply(message, history, lang=lang)
    return result


# ------------------------------------------------------------------ HTTP
def is_public(method, path):
    """Pages and API calls a shop customer needs. Everything else is for staff."""
    if method == "GET":
        return (path in ("/", "/index.html", "/api/staff/me") or
                path.startswith(("/static/", "/uploads/")) or
                path in ("/api/catalog", "/api/customer/orders", "/api/customer/promo") or
                bool(re.match(r"^/api/orders/FL-\d+$", path)))
    return (path in ("/api/auth/register", "/api/auth/login", "/api/staff/login", "/api/staff/logout",
                     "/api/orders", "/api/payment/demo", "/api/chat") or
            bool(re.match(r"^/api/customer/orders/FL-\d+/(approve|redo)$", path)))  # checks the customer token itself


class FloretteServer(ThreadingHTTPServer):
    """A browser opens many connections at once (page, styles, scripts, photos).
    The default queue of 5 made Windows refuse some of them, so a script sometimes did not load."""
    request_queue_size = 128
    daemon_threads = True


class Handler(BaseHTTPRequestHandler):
    server_version = "FloretteIS/1.0"

    def log_message(self, fmt, *args):  # quieter console
        sys.stderr.write("  %s\n" % (fmt % args))

    def send_json(self, obj, code=200):
        body = json.dumps(obj, ensure_ascii=False).encode("utf-8")
        self.send_response(code)
        self.send_header("Content-Type", "application/json; charset=utf-8")
        self.send_header("Content-Length", str(len(body)))
        self.send_header("Cache-Control", "no-store")
        self.end_headers()
        self.wfile.write(body)

    def send_file(self, path):
        real = os.path.realpath(path)
        allowed = (os.path.realpath(STATIC), os.path.realpath(UPLOADS))
        if not any(real.startswith(a + os.sep) for a in allowed) or not os.path.isfile(real):
            self.send_json({"error": "Not found"}, 404)
            return
        ext = os.path.splitext(real)[1].lower()
        ctype = {".html": "text/html; charset=utf-8", ".css": "text/css; charset=utf-8",
                 ".js": "application/javascript; charset=utf-8", ".png": "image/png", ".jpg": "image/jpeg",
                 ".jpeg": "image/jpeg", ".webp": "image/webp", ".svg": "image/svg+xml"}.get(ext, "application/octet-stream")
        with open(real, "rb") as fh:
            body = fh.read()
        self.send_response(200)
        self.send_header("Content-Type", ctype)
        self.send_header("Content-Length", str(len(body)))
        self.send_header("Cache-Control", "no-store")
        self.end_headers()
        self.wfile.write(body)

    def bearer(self):
        return self.headers.get("Authorization", "").replace("Bearer ", "", 1).strip()

    def route(self, method):
        u = urlparse(self.path)
        p, qs = u.path, parse_qs(u.query)
        if not is_public(method, p):
            user = staff_from_token(self.bearer())
            if not user:
                return self.send_json({"error": "Please log in as Staff or Manager."}, 401)
            if role_needed(p) == "manager" and user["role"] != "manager":
                return self.send_json({"error": "This page is only for the Manager."}, 403)
        body = {}
        if method == "POST":
            n = int(self.headers.get("Content-Length") or 0)
            if n > 6 * 1024 * 1024:
                raise ApiError("Request is too large.")
            raw = self.rfile.read(n) if n else b"{}"
            body = json.loads(raw.decode("utf-8") or "{}")
        if method == "GET":
            if p in ("/", "/index.html"):
                return self.send_file(os.path.join(STATIC, "index.html"))
            if p.startswith("/static/"):
                return self.send_file(os.path.join(STATIC, p[len("/static/"):]))
            if p.startswith("/uploads/"):
                return self.send_file(os.path.join(UPLOADS, p[len("/uploads/"):]))
            if p == "/api/staff/me":
                user = staff_from_token(self.bearer())
                if not user:
                    return self.send_json({"error": "Not logged in."}, 401)
                return self.send_json({"user": user})
            if p == "/api/dashboard":
                return self.send_json(api_dashboard(qs))
            if p == "/api/table":
                return self.send_json(api_table(qs))
            if p == "/api/table.csv":
                import csv
                import io
                t = api_table(qs, limit=None)
                buf = io.StringIO()
                w = csv.writer(buf)
                w.writerow(t["columns"])
                for r in t["rows"]:
                    w.writerow([r[c] for c in t["columns"]])
                body = ("﻿" + buf.getvalue()).encode("utf-8")
                self.send_response(200)
                self.send_header("Content-Type", "text/csv; charset=utf-8")
                self.send_header("Content-Disposition", 'attachment; filename="florette_%s.csv"' % t["name"])
                self.send_header("Content-Length", str(len(body)))
                self.end_headers()
                self.wfile.write(body)
                return
            if p == "/api/orders":
                return self.send_json(api_orders(qs))
            m = re.match(r"^/api/orders/(FL-\d+)$", p)
            if m:
                return self.send_json(api_order(m.group(1)))
            if p == "/api/catalog":
                return self.send_json(api_catalog())
            if p == "/api/customer/orders":
                token = self.headers.get("Authorization", "").replace("Bearer ", "", 1).strip()
                return self.send_json(api_customer_orders(token))
            if p == "/api/stock":
                return self.send_json(api_stock())
            if p == "/api/crm":
                return self.send_json(api_crm())
            m = re.match(r"^/api/crm/customers/(\d+)$", p)
            if m:
                return self.send_json(api_crm_customer(int(m.group(1))))
            if p == "/api/customer/promo":
                token = self.headers.get("Authorization", "").replace("Bearer ", "", 1).strip()
                return self.send_json(api_customer_promo(token))
            if p == "/api/supply/reorder":
                return self.send_json(api_reorder())
            if p == "/api/sql":
                return self.send_json(api_sql())
            if p == "/api/reviews":
                return self.send_json(api_reviews())
            if p == "/api/forecast":
                return self.send_json(api_forecast(qs))
            if p == "/api/decision/couriers":
                return self.send_json(api_decision_couriers(qs))
            if p == "/api/decision/purchase":
                return self.send_json(api_decision_purchase(qs))
        else:
            if p == "/api/auth/register":
                return self.send_json(api_register(body), 201)
            if p == "/api/auth/login":
                return self.send_json(api_login(body))
            if p == "/api/staff/login":
                return self.send_json(api_staff_login(body))
            if p == "/api/staff/logout":
                return self.send_json(api_staff_logout(self.bearer()))
            if p == "/api/payment/demo":
                return self.send_json(api_demo_payment(body))
            m = re.match(r"^/api/customer/orders/(FL-\d+)/(approve|redo)$", p)
            if m:
                return self.send_json(api_customer_photo(self.bearer(), m.group(1), m.group(2), body))
            if p == "/api/orders":
                return self.send_json(api_create_order(body), 201)
            m = re.match(r"^/api/orders/(FL-\d+)/(advance|photo)$", p)
            if m:
                if m.group(2) == "advance":
                    return self.send_json(api_advance(m.group(1)))
                return self.send_json(api_photo(m.group(1), body))
            m = re.match(r"^/api/stock/(\d+)/restock$", p)
            if m:
                return self.send_json(api_restock(int(m.group(1)), body))
            if p == "/api/sql/run":
                cols, data = run_select(body.get("sql") or "")
                return self.send_json({"columns": cols, "rows": data})
            if p == "/api/chat":
                return self.send_json(api_chat(body))
        self.send_json({"error": "Not found"}, 404)

    def handle_any(self, method):
        try:
            self.route(method)
        except ApiError as e:
            self.send_json({"error": str(e)}, e.code)
        except Exception as e:  # noqa
            self.send_json({"error": "Server error: %s" % e}, 500)

    def do_GET(self):
        self.handle_any("GET")

    def do_POST(self):
        self.handle_any("POST")


DEMO_PHONE, DEMO_PASSWORD = "+77083262705", "demo1234"


def ensure_demo_login():
    """Demo login for the CRM promo story: the Sleeping customer +77083262705 (code BACK10-0001)
    can log in to the shop with demo1234. Only set when this customer has no password yet,
    so it works on a fresh database (Render) and never overwrites a real account."""
    c = sqlite3.connect(DB)
    try:
        row = c.execute("SELECT customer_id FROM customers WHERE phone = ? AND password_hash IS NULL",
                        (DEMO_PHONE,)).fetchone()
        if row:
            salt = secrets.token_hex(16)
            c.execute("UPDATE customers SET password_salt = ?, password_hash = ? WHERE customer_id = ?",
                      (salt, _password_digest(DEMO_PASSWORD, salt), row[0]))
            c.commit()
    finally:
        c.close()


def main():
    if not os.path.exists(DB):
        import seed
        seed.build(DB)
    else:  # an older florette.db: add suppliers / stock tables and triggers if they are missing
        c = sqlite3.connect(DB)
        c.execute("PRAGMA foreign_keys = ON")
        inventory.upgrade(c)
        c.close()
    ensure_customer_schema()
    ensure_staff_schema()
    ensure_photo_schema()
    c = sqlite3.connect(DB)  # CRM: promo table and the automatic promo codes for the Sleeping group
    c.row_factory = sqlite3.Row
    crm.upgrade(c)
    crm.generate_promos(c)
    c.close()
    ensure_demo_login()
    port = int(os.environ.get("PORT") or (sys.argv[1] if len(sys.argv) > 1 else 8081))
    host = os.environ.get("HOST") or "127.0.0.1"  # hosting sets HOST=0.0.0.0
    srv = FloretteServer((host, port), Handler)
    print("Florette IS is running: http://127.0.0.1:%d   (stop with Ctrl+C)" % port)
    try:
        srv.serve_forever()
    except KeyboardInterrupt:
        print("\nStopped.")


if __name__ == "__main__":
    main()
