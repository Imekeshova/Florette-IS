"""Automated verification tests for Part 4 (BI & AI) integrated with Parts 1-3."""
import json
import os
import shutil
import sqlite3
import tempfile
import threading
import urllib.request
from http.server import ThreadingHTTPServer

import chatbot
import crm
import forecast
import seed
import server


def make_temp_db(tmpdir, name="test_florette.db"):
    db_path = os.path.join(tmpdir, name)
    seed.build(db_path, write_csv=False)
    server.DB = db_path
    forecast.DB = db_path
    chatbot.DB = db_path
    server.ensure_customer_schema()
    c = sqlite3.connect(db_path)
    c.row_factory = sqlite3.Row
    crm.upgrade(c)
    crm.generate_promos(c)
    c.close()
    return db_path


def test_suite_a_integrated(db_path):
    d0 = server.api_dashboard({"period": ["all"], "include_live": ["1"]})
    ex0 = d0["executive"]
    assert ex0["total_orders"] > 0
    assert ex0["total_sales"] > 0
    assert ex0["best_selling"] and ex0["best_selling"]["name"]
    assert ex0["low_stock"]["connected"] is True
    assert len(d0["weekdays"]) == 7
    assert len(d0["insights"]) >= 3
    assert len(d0["channels"]) >= 1
    assert len(d0["top"]) >= 1
    assert any(w.get("is_live") for w in d0["weekly"])

    # Check stock quantity before placing a live order for product_id=1 (Mini Tulips 5 uses Tulip)
    con = sqlite3.connect(db_path)
    tulips_before = con.execute("SELECT quantity FROM stock WHERE item_name='Tulip'").fetchone()[0]
    con.close()

    # Live order immediately updates Executive KPIs and reduces stock via trigger
    new_o = server.api_create_order({
        "customer_name": "Test Buyer",
        "phone": "+77019998877",
        "channel": "Instagram",
        "product_id": 1,
        "quantity": 2,
        "address": "Abay 10",
        "delivery_slot": "2026-12-20 14:00",
    })
    d1 = server.api_dashboard({"period": ["all"], "include_live": ["1"]})
    ex1 = d1["executive"]
    assert ex1["total_orders"] == ex0["total_orders"] + 1
    assert ex1["total_sales"] == ex0["total_sales"] + new_o["amount"]

    con = sqlite3.connect(db_path)
    tulips_after = con.execute("SELECT quantity FROM stock WHERE item_name='Tulip'").fetchone()[0]
    con.close()
    assert tulips_after < tulips_before

    # Forecast horizons, scenarios & stockout advisor
    f7 = forecast.build_forecast(7, "normal", True, db_path=db_path)
    f14 = forecast.build_forecast(14, "normal", True, db_path=db_path)
    f30 = forecast.build_forecast(30, "normal", True, db_path=db_path)
    assert len(f7["daily_forecast"]) == 7
    assert len(f14["daily_forecast"]) == 14
    assert len(f30["daily_forecast"]) == 30
    assert f14["backtest"]["test_days"] == 14
    assert 0 <= f14["backtest"]["accuracy_pct"] <= 100
    assert f14["stock_connected"] is True
    assert len(f14["stock_forecast"]) > 0
    for row in f14["stock_forecast"]:
        assert row["urgency"] in ("critical", "warning", "ok")
        assert row["reorder_qty"] >= 0

    f_hol = forecast.build_forecast(14, "holiday", True, db_path=db_path)
    f_pro = forecast.build_forecast(14, "promo", True, db_path=db_path)
    assert f_hol["summary"]["forecast_revenue"] > f14["summary"]["forecast_revenue"]
    assert f_pro["summary"]["forecast_revenue"] > f14["summary"]["forecast_revenue"]
    p1_fc = next(p for p in f14["product_forecast"] if p["product_id"] == 1)
    assert p1_fc["live_units"] >= 2

    # Chatbot dynamic catalog (20 bouquets) + history context + enriched product fields
    cat_rep = chatbot.reply("что есть в каталоге", db_path=db_path)
    assert "20 букетов" in cat_rep["reply"]
    assert all("sold_units" in p and "in_stock" in p for p in cat_rep["products"])

    r_roses = chatbot.reply("розы", db_path=db_path)
    assert any("Rose" in p["name"] for p in r_roses["products"])
    r_cheap = chatbot.reply(
        "дешевле",
        history=[{"role": "user", "text": "розы"}, {"role": "bot", "text": r_roses["reply"]}],
        db_path=db_path,
    )
    assert r_cheap["products"] and all(p["price"] <= 18000 for p in r_cheap["products"])
    print("Suite A (integrated Parts 1-4 schema): PASS")


def test_suite_b_fallback_without_stock(tmpdir):
    db_path = make_temp_db(tmpdir, "fallback.db")
    con = sqlite3.connect(db_path)
    con.executescript(
        """
        DROP VIEW IF EXISTS v_stock;
        DROP TRIGGER IF EXISTS trg_orders_check_stock;
        DROP TRIGGER IF EXISTS trg_orders_reduce_stock;
        DROP TRIGGER IF EXISTS trg_movements_apply;
        DROP TABLE IF EXISTS stock_movements;
        DROP TABLE IF EXISTS product_components;
        DROP TABLE IF EXISTS stock;
        DROP TABLE IF EXISTS suppliers;
        """
    )
    con.commit()
    con.close()

    d = server.api_dashboard({"period": ["all"], "include_live": ["1"]})
    assert d["executive"]["low_stock"]["connected"] is False
    assert d["executive"]["low_stock"]["items"] == []

    fc = forecast.build_forecast(14, "normal", True, db_path=db_path)
    assert fc["stock_connected"] is False
    assert fc["stock_forecast"] == []
    print("Suite B (graceful fallback without stock tables): PASS")


def test_suite_c_http(db_path):
    server.DB = db_path
    forecast.DB = db_path
    chatbot.DB = db_path

    srv = ThreadingHTTPServer(("127.0.0.1", 0), server.Handler)
    port = srv.server_address[1]
    t = threading.Thread(target=srv.serve_forever, daemon=True)
    t.start()
    try:
        base = "http://127.0.0.1:%d" % port
        with urllib.request.urlopen(base + "/") as r:
            assert r.status == 200
            html = r.read().decode("utf-8")
            assert 'data-tab="ai"' in html
            assert 'data-tab="crm"' in html
            assert 'data-tab="stock"' in html

        # Staff screens need a login now: log in as the manager (sees everything).
        server.ensure_staff_schema()
        login = urllib.request.Request(
            base + "/api/staff/login",
            data=json.dumps({"username": "manager", "password": "manager123"}).encode("utf-8"),
            headers={"Content-Type": "application/json"},
            method="POST",
        )
        with urllib.request.urlopen(login) as r:
            token = json.loads(r.read().decode("utf-8"))["token"]
        auth = {"Authorization": "Bearer " + token}

        for path in (
            "/api/dashboard",
            "/api/forecast?horizon=14&scenario=holiday",
            "/api/stock",
            "/api/crm",
            "/api/supply/reorder",
            "/api/reviews",
            "/api/orders",
        ):
            with urllib.request.urlopen(urllib.request.Request(base + path, headers=auth)) as r:
                assert r.status == 200
                data = json.loads(r.read().decode("utf-8"))
                assert isinstance(data, dict)

        req = urllib.request.Request(
            base + "/api/chat",
            data=json.dumps({"message": "розы до 20000"}).encode("utf-8"),
            headers={"Content-Type": "application/json"},
            method="POST",
        )
        with urllib.request.urlopen(req) as r:
            assert r.status == 200
            chat_data = json.loads(r.read().decode("utf-8"))
            assert "reply" in chat_data and len(chat_data["products"]) >= 1
    finally:
        srv.shutdown()
        srv.server_close()
    print("Suite C (live HTTP endpoints across all modules): PASS")


def main():
    tmpdir = tempfile.mkdtemp(prefix="florette_bi_test_")
    try:
        db_path = make_temp_db(tmpdir)
        test_suite_a_integrated(db_path)
        test_suite_b_fallback_without_stock(tmpdir)
        test_suite_c_http(db_path)
        print("ALL PART 4 BI & AI TESTS PASSED")
    finally:
        shutil.rmtree(tmpdir, ignore_errors=True)


if __name__ == "__main__":
    main()
