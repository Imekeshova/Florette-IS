"""Florette IS: supply chain part (low-stock alert and reorder suggestion).

Stock, suppliers and delivery times come from inventory.py (stock and suppliers tables).
This file only READS them and calculates what the shop should order and when.

How the suggestion is calculated for every stock item:

  daily use      = flowers used by all orders in the history (orders x recipe) / days in the history
  stock covers   = quantity in stock / daily use                       (how many days are left)
  reorder point  = minimum level + daily use x supplier delivery days  (stock needed until the delivery arrives)
  order now?     = quantity <= reorder point
  target level   = minimum level + daily use x (delivery days + 14 days), but at least 2 x minimum level
  order quantity = target level - quantity in stock   (rounded up: stems to 10, packaging to 1)

So a Kenyan supplier with 5 delivery days triggers an order earlier than a local one with 1 day.
"""
import math

COVER_DAYS = 14  # one order should cover two weeks after it arrives


def _usage(con):
    days = con.execute("""SELECT MAX(1, julianday(MAX(created_at)) - julianday(MIN(created_at)))
                          FROM orders WHERE is_demo = 0""").fetchone()[0] or 1
    use = {r[0]: (r[1] or 0) / days for r in con.execute("""
        SELECT pc.stock_id, SUM(o.quantity * pc.quantity)
        FROM product_components pc JOIN orders o ON o.product_id = pc.product_id AND o.is_demo = 0
        GROUP BY pc.stock_id""")}
    return use, days


def suggestions(con):
    use, days = _usage(con)
    cur = con.execute("SELECT * FROM v_stock ORDER BY item_name")
    cols = [d[0] for d in cur.description]
    items = []
    for r in cur.fetchall():
        s = dict(zip(cols, r))
        d = use.get(s["stock_id"], 0)
        lead = s["lead_time_days"]
        point = s["min_quantity"] + d * lead
        target = max(s["min_quantity"] + d * (lead + COVER_DAYS), 2 * s["min_quantity"])
        need = target - s["quantity"]
        step = 10 if s["unit"] in ("stem", "sprig") else 1
        qty = max(step, int(math.ceil(need / step) * step)) if need > 0 else step
        s.update({
            "daily_use": round(d, 2) if d < 1 else round(d, 1),
            "days_left": round(s["quantity"] / d, 1) if d else None,
            "reorder_point": int(math.ceil(point)),
            "order_now": s["quantity"] <= point,
            "suggested_qty": qty,
            "suggested_cost": qty * s["unit_cost"],
        })
        items.append(s)
    to_order = [i for i in items if i["order_now"]]
    to_order.sort(key=lambda i: (i["days_left"] if i["days_left"] is not None else 999))
    by_supplier = {}
    for i in to_order:
        b = by_supplier.setdefault(i["supplier_id"], {"supplier_id": i["supplier_id"], "supplier": i["supplier"],
                                                      "lead_time_days": i["lead_time_days"], "items": [], "total": 0})
        b["items"].append({"stock_id": i["stock_id"], "item_name": i["item_name"], "qty": i["suggested_qty"],
                           "unit": i["unit"], "cost": i["suggested_cost"]})
        b["total"] += i["suggested_cost"]
    sup = {r[0]: (r[1], r[2]) for r in con.execute("SELECT supplier_id, contact_person, phone FROM suppliers")}
    for b in by_supplier.values():
        b["contact_person"], b["phone"] = sup.get(b["supplier_id"], ("", ""))
        b["message"] = "Hello %s! Florette (Turksib market) would like to order: %s. Please deliver in %d day(s). Thank you!" % (
            b["contact_person"].split(" ")[0], ", ".join("%d %s %s" % (x["qty"], x["unit"], x["item_name"].lower()) for x in b["items"]),
            b["lead_time_days"])
    return {"history_days": round(days), "cover_days": COVER_DAYS, "items": to_order,
            "low": [i for i in items if i["level"] == "LOW"],
            "suppliers": sorted(by_supplier.values(), key=lambda b: -b["lead_time_days"]),
            "total_cost": sum(i["suggested_cost"] for i in to_order)}
