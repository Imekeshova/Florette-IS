"""Florette IS: AI demand forecasting & stockout advisor (Python stdlib only).

Uses historical order time series from florette.db to calibrate:
  1. Weekday seasonality index (Mon-Sun)
  2. Linear regression demand trend (OLS on normal days)
  3. Empirical holiday uplift from peak periods (13-15 Feb, 6-8 Mar)
  4. Live order velocity pulse (reacts immediately when new orders arrive)
  5. Product mix & stem/material stockout predictions (when Part 1 stock exists)
  6. Out-of-sample backtest (last 14 normal days) with MAE / WAPE accuracy
"""
import datetime as dt
import math
import os
import sqlite3

HERE = os.path.dirname(os.path.abspath(__file__))
DB = os.environ.get("FLORETTE_DB") or os.path.join(HERE, "florette.db")
PEAK_DAYS = {"2026-02-13", "2026-02-14", "2026-02-15", "2026-03-06", "2026-03-07", "2026-03-08"}
WEEKDAY_NAMES = ["Mon", "Tue", "Wed", "Thu", "Fri", "Sat", "Sun"]
SCENARIO_LABELS = {
    "normal": "Normal weeks (baseline seasonality + trend)",
    "holiday": "Holiday peak (3-day floral rush at end of horizon)",
    "promo": "CRM promo campaign (+20% demand uplift)",
}


def _has_obj(con, name):
    return con.execute(
        "SELECT 1 FROM sqlite_master WHERE type IN ('table','view') AND name = ?",
        (name,),
    ).fetchone() is not None


def _clamp(val, lo, hi):
    return max(lo, min(hi, val))


def _fit_ols_slope(ys):
    """Return ordinary least squares slope over index 0..n-1."""
    n = len(ys)
    if n < 3:
        return 0.0
    mean_x = (n - 1) / 2.0
    mean_y = sum(ys) / n
    num = sum((i - mean_x) * (y - mean_y) for i, y in enumerate(ys))
    den = sum((i - mean_x) ** 2 for i in range(n))
    return num / den if den else 0.0


def _calibrate_normal_model(normal_series):
    """Fit baseline mean, weekday indices, and clamped trend on normal days."""
    if not normal_series:
        return 1.5, 25000.0, 0.5, 8000.0, {i: 1.0 for i in range(7)}, 0.0

    orders_list = [d["orders"] for d in normal_series]
    rev_list = [d["revenue"] for d in normal_series]
    n = len(normal_series)
    base_orders = max(0.2, sum(orders_list) / n)
    base_rev = max(1000.0, sum(rev_list) / n)

    var_o = sum((x - base_orders) ** 2 for x in orders_list) / max(1, n - 1)
    var_r = sum((x - base_rev) ** 2 for x in rev_list) / max(1, n - 1)
    std_orders = math.sqrt(var_o)
    std_rev = math.sqrt(var_r)

    by_wd = {i: [] for i in range(7)}
    for d in normal_series:
        by_wd[d["date_obj"].weekday()].append(d["orders"])

    weekday_idx = {}
    for wd in range(7):
        vals = by_wd[wd]
        if vals:
            weekday_idx[wd] = _clamp((sum(vals) / len(vals)) / base_orders, 0.55, 1.75)
        else:
            weekday_idx[wd] = 1.0

    slope = _clamp(_fit_ols_slope(orders_list), -0.008, 0.015)
    return base_orders, base_rev, std_orders, std_rev, weekday_idx, slope


def _predict_day(day_idx, weekday, base_orders, slope, weekday_idx, live_pulse, scenario_mult):
    trended = max(0.2, base_orders + slope * day_idx)
    return max(0.2, trended * weekday_idx.get(weekday, 1.0) * live_pulse * scenario_mult)


def _run_backtest(normal_series, avg_order_value):
    """Hold out the last 14 normal days and measure MAE / WAPE out-of-sample."""
    if len(normal_series) < 21:
        return {
            "test_days": 0,
            "mae_orders": 0.0,
            "mae_revenue": 0,
            "wape_orders": 0.0,
            "wape_revenue": 0.0,
            "accuracy_pct": 0.0,
            "actual_orders": 0,
            "predicted_orders": 0.0,
            "points": [],
        }

    test_size = 14
    train = normal_series[:-test_size]
    test = normal_series[-test_size:]
    base_orders, _, _, _, wd_idx, slope = _calibrate_normal_model(train)

    points = []
    abs_err_o = []
    abs_err_r = []
    tot_act_o = 0
    tot_pred_o = 0.0
    tot_act_r = 0
    tot_pred_r = 0

    for idx, d in enumerate(test):
        pred_o = _predict_day(
            len(train) + idx,
            d["date_obj"].weekday(),
            base_orders,
            slope,
            wd_idx,
            1.0,
            1.0,
        )
        pred_r = round(pred_o * avg_order_value)
        act_o = d["orders"]
        act_r = d["revenue"]
        abs_err_o.append(abs(act_o - pred_o))
        abs_err_r.append(abs(act_r - pred_r))
        tot_act_o += act_o
        tot_pred_o += pred_o
        tot_act_r += act_r
        tot_pred_r += pred_r
        points.append({
            "date": d["date"],
            "actual_orders": act_o,
            "predicted_orders": round(pred_o, 2),
            "actual_revenue": act_r,
            "predicted_revenue": pred_r,
        })

    mae_o = round(sum(abs_err_o) / test_size, 2)
    mae_r = round(sum(abs_err_r) / test_size)
    wape_o = round(100.0 * sum(abs_err_o) / max(1, tot_act_o), 1)
    wape_r = round(100.0 * sum(abs_err_r) / max(1, tot_act_r), 1)
    accuracy_pct = round(max(0.0, 100.0 - wape_o), 1)
    return {
        "test_days": test_size,
        "mae_orders": mae_o,
        "mae_revenue": mae_r,
        "wape_orders": wape_o,
        "wape_revenue": wape_r,
        "accuracy_pct": accuracy_pct,
        "actual_orders": tot_act_o,
        "predicted_orders": round(tot_pred_o, 1),
        "points": points,
    }


def build_forecast(horizon=14, scenario="normal", include_live=True, db_path=None):
    """Build multi-horizon demand forecast, product mix, stockout advisor & backtest."""
    try:
        horizon = int(horizon)
    except (TypeError, ValueError):
        horizon = 14
    if horizon not in (7, 14, 30):
        horizon = 14
    scenario = scenario if scenario in SCENARIO_LABELS else "normal"
    include_live = bool(include_live)

    path = db_path or DB
    con = sqlite3.connect(path, timeout=10)
    con.row_factory = sqlite3.Row
    try:
        hist_rows = con.execute(
            """SELECT date(o.delivery_slot) AS day,
                      COUNT(*) AS orders,
                      SUM(o.amount) AS revenue,
                      SUM(o.quantity) AS units,
                      SUM(o.quantity * p.stems) AS stems
               FROM orders o
               JOIN products p ON p.product_id = o.product_id
               WHERE o.is_demo = 0
               GROUP BY date(o.delivery_slot)
               ORDER BY day"""
        ).fetchall()

        live_summary = con.execute(
            """SELECT COUNT(*) AS orders,
                      COALESCE(SUM(o.amount), 0) AS revenue,
                      COALESCE(SUM(o.quantity), 0) AS units
               FROM orders o
               WHERE o.is_demo = 1"""
        ).fetchone()

        products_raw = con.execute(
            """SELECT p.product_id, p.name, p.price, p.stems,
                      COALESCE(SUM(CASE WHEN o.is_demo = 0 THEN o.quantity ELSE 0 END), 0) AS hist_units,
                      COALESCE(SUM(CASE WHEN o.is_demo = 0 THEN o.amount ELSE 0 END), 0) AS hist_revenue,
                      COALESCE(SUM(CASE WHEN o.is_demo = 1 THEN o.quantity ELSE 0 END), 0) AS live_units,
                      COALESCE(SUM(CASE WHEN o.is_demo = 1 THEN o.amount ELSE 0 END), 0) AS live_revenue
               FROM products p
               LEFT JOIN orders o ON o.product_id = p.product_id
               GROUP BY p.product_id
               ORDER BY p.product_id"""
        ).fetchall()

        by_day = {r["day"]: dict(r) for r in hist_rows if r["day"]}
        if by_day:
            min_d = dt.date.fromisoformat(min(by_day))
            max_d = dt.date.fromisoformat(max(by_day))
        else:
            max_d = dt.date.today()
            min_d = max_d - dt.timedelta(days=13)

        full_series = []
        cur = min_d
        while cur <= max_d:
            key = cur.isoformat()
            rec = by_day.get(key)
            full_series.append({
                "date": key,
                "date_obj": cur,
                "orders": int(rec["orders"]) if rec else 0,
                "revenue": int(rec["revenue"]) if rec else 0,
                "units": int(rec["units"]) if rec else 0,
                "stems": int(rec["stems"]) if rec else 0,
                "is_peak": key in PEAK_DAYS,
            })
            cur += dt.timedelta(days=1)

        normal_series = [d for d in full_series if not d["is_peak"]]
        peak_series = [d for d in full_series if d["is_peak"]]

        base_orders, base_rev, std_orders, std_rev, wd_idx, slope = _calibrate_normal_model(normal_series)
        all_hist_orders = sum(d["orders"] for d in full_series)
        all_hist_rev = sum(d["revenue"] for d in full_series)
        live_orders = int(live_summary["orders"] or 0)
        live_rev = int(live_summary["revenue"] or 0)

        if include_live and live_orders > 0:
            avg_order_value = (all_hist_rev + live_rev) / max(1, all_hist_orders + live_orders)
        else:
            avg_order_value = all_hist_rev / max(1, all_hist_orders) if all_hist_orders else 22000.0

        peak_avg = (sum(d["orders"] for d in peak_series) / len(peak_series)) if peak_series else base_orders * 3.5
        holiday_uplift = _clamp(peak_avg / max(0.2, base_orders), 1.8, 6.0)
        live_pulse = (1.0 + min(0.25, live_orders * 0.025)) if (include_live and live_orders > 0) else 1.0

        n_hist = len(normal_series)
        daily_forecast = []
        peak_window = {}
        if scenario == "holiday":
            # Place a 3-day holiday spike at the end of the selected horizon
            peak_window = {
                max(0, horizon - 3): max(1.6, holiday_uplift * 0.55),
                max(0, horizon - 2): max(1.9, holiday_uplift * 0.72),
                max(0, horizon - 1): holiday_uplift,
            }

        for i in range(horizon):
            f_date = max_d + dt.timedelta(days=i + 1)
            wd = f_date.weekday()
            scen_mult = 1.0
            is_holiday_day = False
            if scenario == "promo":
                scen_mult = 1.20
            elif scenario == "holiday" and i in peak_window:
                scen_mult = peak_window[i]
                is_holiday_day = True

            exp_orders = _predict_day(n_hist + i, wd, base_orders, slope, wd_idx, live_pulse, scen_mult)
            exp_rev = round(exp_orders * avg_order_value)
            band_rev = max(3500, round(std_rev * math.sqrt(scen_mult) * 0.85))
            daily_forecast.append({
                "date": f_date.isoformat(),
                "weekday": WEEKDAY_NAMES[wd],
                "expected_orders": round(exp_orders, 2),
                "expected_revenue": exp_rev,
                "low_revenue": max(0, exp_rev - band_rev),
                "high_revenue": exp_rev + band_rev,
                "weekday_index": round(wd_idx[wd], 2),
                "is_holiday_spike": is_holiday_day,
            })

        total_pred_orders = round(sum(d["expected_orders"] for d in daily_forecast), 1)
        total_pred_revenue = sum(d["expected_revenue"] for d in daily_forecast)
        peak_pred = max(daily_forecast, key=lambda d: d["expected_revenue"]) if daily_forecast else None

        # Product demand distribution (live orders get extra recency weight when enabled)
        live_weight = 2.5 if include_live else 0.0
        weighted_scores = {}
        total_weight = 0.0
        for p in products_raw:
            w = float(p["hist_units"]) + live_weight * float(p["live_units"])
            if w <= 0:
                w = 0.25  # tiny prior for newly added catalog bouquets with 0 historical rows
            weighted_scores[p["product_id"]] = w
            total_weight += w

        total_hist_units = sum(int(p["hist_units"]) for p in products_raw)
        units_per_order = (total_hist_units / max(1, all_hist_orders)) if all_hist_orders else 1.15
        total_pred_units = max(1.0, total_pred_orders * units_per_order)

        product_forecast = []
        for p in products_raw:
            share = weighted_scores[p["product_id"]] / total_weight if total_weight else 0.0
            f_units = round(total_pred_units * share, 1)
            f_rev = round(f_units * p["price"])
            f_stems = math.ceil(f_units * p["stems"])
            product_forecast.append({
                "product_id": p["product_id"],
                "name": p["name"],
                "price": p["price"],
                "stems": p["stems"],
                "hist_units": int(p["hist_units"]),
                "live_units": int(p["live_units"]) if include_live else 0,
                "share_pct": round(share * 100.0, 1),
                "forecast_units": f_units,
                "forecast_revenue": f_rev,
                "forecast_stems": f_stems,
            })
        product_forecast.sort(key=lambda x: (-x["forecast_units"], -x["forecast_revenue"]))

        # Stockout & reorder predictions when Part 1 inventory tables exist
        stock_connected = _has_obj(con, "stock") and _has_obj(con, "product_components")
        stock_forecast = []
        if stock_connected:
            has_sup = _has_obj(con, "suppliers")
            if has_sup:
                stock_rows = con.execute(
                    """SELECT s.stock_id, s.item_name, s.category, s.unit, s.quantity, s.min_quantity,
                              sp.name AS supplier, sp.lead_time_days
                       FROM stock s
                       JOIN suppliers sp ON sp.supplier_id = s.supplier_id"""
                ).fetchall()
            else:
                stock_rows = con.execute(
                    """SELECT stock_id, item_name, category, unit, quantity, min_quantity,
                              '' AS supplier, 1 AS lead_time_days
                       FROM stock"""
                ).fetchall()

            comp_rows = con.execute("SELECT product_id, stock_id, quantity FROM product_components").fetchall()
            f_units_map = {p["product_id"]: p["forecast_units"] for p in product_forecast}
            need_by_stock = {}
            for c_row in comp_rows:
                need_by_stock[c_row["stock_id"]] = (
                    need_by_stock.get(c_row["stock_id"], 0.0)
                    + f_units_map.get(c_row["product_id"], 0.0) * c_row["quantity"]
                )

            urg_rank = {"critical": 0, "warning": 1, "ok": 2}
            for s in stock_rows:
                projected_need = round(need_by_stock.get(s["stock_id"], 0.0), 1)
                daily_usage = round(projected_need / horizon, 2) if horizon else 0.0
                days_left = round(s["quantity"] / daily_usage, 1) if daily_usage > 0 else None
                lead = int(s["lead_time_days"] or 0)
                if s["quantity"] <= s["min_quantity"] or (days_left is not None and days_left <= lead):
                    urgency = "critical"
                elif days_left is not None and days_left <= lead + 3:
                    urgency = "warning"
                else:
                    urgency = "ok"
                reorder_qty = max(0, math.ceil(projected_need) + int(s["min_quantity"]) - int(s["quantity"]))
                stock_forecast.append({
                    "stock_id": s["stock_id"],
                    "item_name": s["item_name"],
                    "category": s["category"],
                    "unit": s["unit"],
                    "current_qty": int(s["quantity"]),
                    "min_quantity": int(s["min_quantity"]),
                    "supplier": s["supplier"],
                    "lead_time_days": lead,
                    "daily_usage": daily_usage,
                    "projected_need": projected_need,
                    "days_left": days_left,
                    "reorder_qty": reorder_qty,
                    "urgency": urgency,
                })
            stock_forecast.sort(
                key=lambda x: (urg_rank[x["urgency"]], x["days_left"] if x["days_left"] is not None else 9999.0, x["item_name"])
            )

        backtest = _run_backtest(normal_series, avg_order_value)
        history_recent = [
            {
                "date": d["date"],
                "orders": d["orders"],
                "revenue": d["revenue"],
                "is_peak": d["is_peak"],
            }
            for d in full_series[-21:]
        ]

        # AI actionable recommendations
        busiest_wd = max(wd_idx.items(), key=lambda kv: kv[1])
        top_prod = product_forecast[0] if product_forecast else None
        total_stems_needed = sum(p["forecast_stems"] for p in product_forecast)

        ai_notes = [
            "Next %d days (%s): projected %s orders and %s KZT revenue%s." % (
                horizon,
                scenario,
                total_pred_orders,
                f"{total_pred_revenue:,}".replace(",", " "),
                (" (boosted by %d live orders)" % live_orders) if (include_live and live_orders > 0) else "",
            ),
            "Seasonality peak: %s is the highest-demand weekday (index %.2fx) — schedule extra courier capacity." % (
                WEEKDAY_NAMES[busiest_wd[0]],
                busiest_wd[1],
            ),
        ]
        if top_prod:
            ai_notes.append(
                "Top forecasted bouquet: %s (~%.1f units, %d stems). Total floral stems needed across catalog: %d." % (
                    top_prod["name"],
                    top_prod["forecast_units"],
                    top_prod["forecast_stems"],
                    total_stems_needed,
                )
            )
        if stock_connected:
            crit = [x for x in stock_forecast if x["urgency"] == "critical"]
            warn = [x for x in stock_forecast if x["urgency"] == "warning"]
            if crit:
                names = ", ".join("%s (%s %s left)" % (x["item_name"], x["current_qty"], x["unit"]) for x in crit[:3])
                ai_notes.append("Critical stockout risk (%d items): %s — reorder immediately considering supplier lead time." % (len(crit), names))
            elif warn:
                names = ", ".join("%s (~%.1fd left)" % (x["item_name"], x["days_left"]) for x in warn[:3])
                ai_notes.append("Upcoming reorder window (%d items): %s." % (len(warn), names))
            else:
                ai_notes.append("Inventory coverage is healthy for the next %d days across all %d tracked items." % (horizon, len(stock_forecast)))

        return {
            "horizon": horizon,
            "scenario": scenario,
            "scenario_label": SCENARIO_LABELS[scenario],
            "include_live": include_live,
            "live_orders_count": live_orders,
            "live_pulse_factor": round(live_pulse, 3),
            "summary": {
                "forecast_orders": total_pred_orders,
                "forecast_revenue": total_pred_revenue,
                "avg_daily_revenue": round(total_pred_revenue / horizon),
                "avg_order_value": round(avg_order_value),
                "peak_day": peak_pred,
                "holiday_uplift": round(holiday_uplift, 2),
                "trend_slope_per_day": round(slope, 4),
                "total_stems_needed": total_stems_needed,
            },
            "weekday_indices": [
                {"weekday": WEEKDAY_NAMES[i], "index": round(wd_idx[i], 2)} for i in range(7)
            ],
            "history_recent": history_recent,
            "daily_forecast": daily_forecast,
            "product_forecast": product_forecast,
            "stock_connected": stock_connected,
            "stock_forecast": stock_forecast,
            "backtest": backtest,
            "ai_notes": ai_notes,
        }
    finally:
        con.close()


if __name__ == "__main__":
    import json
    print(json.dumps(build_forecast(14, "normal", True)["summary"], indent=2))
