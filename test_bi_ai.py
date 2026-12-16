"""Automated verification tests for Part 4 (BI & AI) on standalone and Part-1-integrated schemas."""
import json
import os
import shutil
import sqlite3
import tempfile
import threading
import urllib.request
from http.server import ThreadingHTTPServer

import chatbot
import forecast
import seed
import server


def make_temp_db(tmpdir):
    db_path = os.path.join(tmpdir, "test_florette.db")
    tmp_data = os.path.join(tmpdir, "data")
    shutil.copytree(seed.DATA, tmp_data)
    orig_seed_db = seed.DB
    orig_seed_data = seed.DATA
    seed.DB = db_path
    seed.DATA = tmp_data
    try:
        seed.build()
    finally:
        seed.DB = orig_seed_db
        seed.DATA = orig_seed_data
    server.DB = db_path
    forecast.DB = db_path
    chatbot.DB = db_path
    server.ensure_customer_schema()
    return db_path


def attach_part1_erp_schema(db_path):
    """Add Part 1 (suppliers, stock, product_components, stock_movements, v_stock, triggers) to test DB."""
    con = sqlite3.connect(db_path)
    con.executescript(
        """
        CREATE TABLE suppliers (
          supplier_id    INTEGER PRIMARY KEY,
          name           TEXT NOT NULL UNIQUE,
          contact_person TEXT NOT NULL,
          phone          TEXT NOT NULL,
          city           TEXT NOT NULL,
          country        TEXT NOT NULL,
          supplies       TEXT NOT NULL,
          lead_time_days INTEGER NOT NULL,
          created_at     TEXT NOT NULL
        );
        CREATE TABLE stock (
          stock_id     INTEGER PRIMARY KEY,
          item_name    TEXT NOT NULL UNIQUE,
          category     TEXT NOT NULL,
          unit         TEXT NOT NULL,
          quantity     INTEGER NOT NULL DEFAULT 0,
          min_quantity INTEGER NOT NULL DEFAULT 0,
          unit_cost    INTEGER NOT NULL,
          supplier_id  INTEGER NOT NULL REFERENCES suppliers(supplier_id),
          updated_at   TEXT NOT NULL
        );
        CREATE TABLE product_components (
          product_id INTEGER NOT NULL REFERENCES products(product_id),
          stock_id   INTEGER NOT NULL REFERENCES stock(stock_id),
          quantity   INTEGER NOT NULL,
          PRIMARY KEY (product_id, stock_id)
        );
        CREATE TABLE stock_movements (
          movement_id INTEGER PRIMARY KEY AUTOINCREMENT,
          stock_id    INTEGER NOT NULL REFERENCES stock(stock_id),
          change      INTEGER NOT NULL,
          reason      TEXT NOT NULL,
          order_id    TEXT REFERENCES orders(order_id),
          created_at  TEXT NOT NULL
        );
        CREATE TRIGGER trg_orders_reduce_stock
        AFTER INSERT ON orders
        BEGIN
          INSERT INTO stock_movements (stock_id, change, reason, order_id, created_at)
          SELECT pc.stock_id, -pc.quantity * NEW.quantity, 'sale', NEW.order_id, '2026-12-16 14:00'
          FROM product_components pc WHERE pc.product_id = NEW.product_id;
        END;
        CREATE TRIGGER trg_movements_apply
        AFTER INSERT ON stock_movements
        BEGIN
          UPDATE stock SET quantity = quantity + NEW.change, updated_at = NEW.created_at
          WHERE stock_id = NEW.stock_id;
        END;
        CREATE VIEW v_stock AS
        SELECT s.stock_id, s.item_name, s.category, s.unit, s.quantity, s.min_quantity, s.unit_cost,
               s.supplier_id, sp.name AS supplier, sp.lead_time_days, s.updated_at,
               CASE WHEN s.quantity <= s.min_quantity THEN 'LOW' ELSE 'OK' END AS level
        FROM stock s JOIN suppliers sp ON sp.supplier_id = s.supplier_id;
        """
    )
    con.execute("INSERT INTO suppliers VALUES (1,'Quito Roses Ltd','Maria','+77010001111','Quito','Ecuador','roses',5,'2026-12-16 10:00')")
    con.execute("INSERT INTO suppliers VALUES (2,'Alatau Flora','Bauyrzhan','+77010002222','Almaty','Kazakhstan','tulips',1,'2026-12-16 10:00')")
    # Red rose starts just above min_quantity (50 vs min 40), Tulip starts already low (20 vs min 30)
    con.execute("INSERT INTO stock VALUES (1,'Red rose','flower','stem',50,40,450,1,'2026-12-16 10:00')")
    con.execute("INSERT INTO stock VALUES (2,'Tulip','flower','stem',20,30,300,2,'2026-12-16 10:00')")
    # Product 3 is Red Roses 11 in seed catalog (check dynamically by name)
    p_red = con.execute("SELECT product_id FROM products WHERE name='Red Roses 11'").fetchone()[0]
    p_tulip = con.execute("SELECT product_id FROM products WHERE name='Spring Tulips 15'").fetchone()[0]
    con.execute("INSERT INTO product_components VALUES (?, 1, 11)", (p_red,))
    con.execute("INSERT INTO product_components VALUES (?, 2, 15)", (p_tulip,))
    con.commit()
    con.close()
    return p_red, p_tulip


def test_suite_a_standalone(db_path):
    d0 = server.api_dashboard({"period": ["all"], "include_live": ["1"]})
    ex0 = d0["executive"]
    assert ex0["total_orders"] > 0
    assert ex0["total_sales"] > 0
    assert ex0["best_selling"] and ex0["best_selling"]["name"]
    assert ex0["low_stock"]["connected"] is False
    assert len(d0["weekdays"]) == 7
    assert len(d0["insights"]) >= 3
    assert len(d0["channels"]) >= 1
    assert len(d0["top"]) >= 1
    assert any(w.get("is_live") for w in d0["weekly"])

    # Live order immediately updates Executive KPIs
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

    # Forecast horizons & scenarios
    f7 = forecast.build_forecast(7, "normal", True, db_path=db_path)
    f14 = forecast.build_forecast(14, "normal", True, db_path=db_path)
    f30 = forecast.build_forecast(30, "normal", True, db_path=db_path)
    assert len(f7["daily_forecast"]) == 7
    assert len(f14["daily_forecast"]) == 14
    assert len(f30["daily_forecast"]) == 30
    assert f14["backtest"]["test_days"] == 14
    assert 0 <= f14["backtest"]["accuracy_pct"] <= 100

    f_hol = forecast.build_forecast(14, "holiday", True, db_path=db_path)
    f_pro = forecast.build_forecast(14, "promo", True, db_path=db_path)
    assert f_hol["summary"]["forecast_revenue"] > f14["summary"]["forecast_revenue"]
    assert f_pro["summary"]["forecast_revenue"] > f14["summary"]["forecast_revenue"]
    p1_fc = next(p for p in f14["product_forecast"] if p["product_id"] == 1)
    assert p1_fc["live_units"] >= 2

    # Chatbot dynamic catalog + history context + enriched product fields
    cat_rep = chatbot.reply("что есть в каталоге", db_path=db_path)
    assert "12 букетов" in cat_rep["reply"]
    assert all("sold_units" in p and "in_stock" in p for p in cat_rep["products"])

    r_roses = chatbot.reply("розы", db_path=db_path)
    assert any("Rose" in p["name"] for p in r_roses["products"])
    r_cheap = chatbot.reply(
        "дешевле",
        history=[{"role": "user", "text": "розы"}, {"role": "bot", "text": r_roses["reply"]}],
        db_path=db_path,
    )
    assert r_cheap["products"] and all(p["price"] <= 18000 for p in r_cheap["products"])
    print("Suite A (standalone main schema): PASS")


def test_suite_b_erp(db_path):
    p_red, p_tulip = attach_part1_erp_schema(db_path)
    d_before = server.api_dashboard({"period": ["all"], "include_live": ["1"]})
    assert d_before["executive"]["low_stock"]["connected"] is True
    assert d_before["executive"]["low_stock"]["count"] == 1
    assert d_before["executive"]["low_stock"]["items"][0]["item_name"] == "Tulip"

    # Ordering 1 x Red Roses 11 reduces Red rose stock from 50 -> 39 (<= 40 min_quantity), triggering LOW alert
    server.api_create_order({
        "customer_name": "ERP Buyer",
        "phone": "+77025554433",
        "channel": "WhatsApp",
        "product_id": p_red,
        "quantity": 1,
        "address": "Dostyk 50",
        "delivery_slot": "2026-12-20 16:00",
    })
    d_after = server.api_dashboard({"period": ["all"], "include_live": ["1"]})
    assert d_after["executive"]["low_stock"]["count"] == 2
    low_names = {x["item_name"] for x in d_after["executive"]["low_stock"]["items"]}
    assert low_names == {"Red rose", "Tulip"}

    # Forecast stockout advisor
    fc = forecast.build_forecast(14, "normal", True, db_path=db_path)
    assert fc["stock_connected"] is True
    assert len(fc["stock_forecast"]) == 2
    for row in fc["stock_forecast"]:
        assert row["days_left"] is not None
        assert row["urgency"] in ("critical", "warning", "ok")
        assert row["reorder_qty"] >= 0

    # Chatbot marks Spring Tulips 15 (needs 15 tulips, stock has 20 -> in_stock=True),
    # let's test out-of-stock ranking when Tulip drops below 15
    con = sqlite3.connect(db_path)
    con.execute("UPDATE stock SET quantity = 5 WHERE item_name = 'Tulip'")
    con.commit()
    con.close()
    prods = chatbot.load_products(db_path=db_path)
    tulip_prod = next(p for p in prods if p["product_id"] == p_tulip)
    assert tulip_prod["in_stock"] is False
    print("Suite B (integrated Part 1 ERP schema): PASS")


def test_suite_c_http():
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

        for path in ("/api/dashboard", "/api/forecast?horizon=14&scenario=holiday", "/api/reviews", "/api/orders"):
            with urllib.request.urlopen(base + path) as r:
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
    print("Suite C (live HTTP endpoints): PASS")


def main():
    tmpdir = tempfile.mkdtemp(prefix="florette_bi_test_")
    try:
        db_path = make_temp_db(tmpdir)
        test_suite_a_standalone(db_path)
        test_suite_b_erp(db_path)
        test_suite_c_http()
        print("ALL PART 4 BI & AI TESTS PASSED")
    finally:
        shutil.rmtree(tmpdir, ignore_errors=True)


if __name__ == "__main__":
    main()
