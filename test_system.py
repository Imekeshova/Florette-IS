"""Florette IS: end-to-end test of orders, sales and automatic stock reduction.

Run:   python3 test_system.py

It builds a TEMPORARY database, starts the real web server on a free port and uses it through HTTP,
like the web pages do. Your own florette.db is never touched.

Checks:
  - a new order reduces stock automatically (every flower and packaging item of the recipe)
  - an order with not enough stock is refused and leaves no trace (no order, no customer, no stock change)
  - 10 orders at the same moment cannot take more than the stock has (no negative stock)
  - restock from a supplier increases stock
  - an order goes through all 6 statuses and is saved
  - after the server is stopped and started again, all orders, sales and stock are still there
  - the database passes all checks of check_db.py
"""
import json
import os
import sqlite3
import sys
import tempfile
import threading
import urllib.error
import urllib.request

HERE = os.path.dirname(os.path.abspath(__file__))
sys.path.insert(0, HERE)

TMP = tempfile.mkdtemp(prefix="florette_test_")
DB = os.path.join(TMP, "test.db")
os.environ["FLORETTE_DB"] = DB

import check_db  # noqa: E402
import inventory  # noqa: E402
import seed  # noqa: E402
import server  # noqa: E402
from http.server import ThreadingHTTPServer  # noqa: E402

server.Handler.log_message = lambda *a, **k: None  # quiet

results = []


def check(title, ok, detail=""):
    results.append((title, bool(ok)))
    print("  [%s] %s%s" % ("PASS" if ok else "FAIL", title, ("  (" + str(detail) + ")") if detail and not ok else ""))


def start():
    srv = ThreadingHTTPServer(("127.0.0.1", 0), server.Handler)
    threading.Thread(target=srv.serve_forever, daemon=True).start()
    return srv, "http://127.0.0.1:%d" % srv.server_address[1]


_tokens = {}


def login(base, username, password):
    req = urllib.request.Request(base + "/api/staff/login", method="POST", headers={"Content-Type": "application/json"},
                                 data=json.dumps({"username": username, "password": password}).encode())
    with urllib.request.urlopen(req) as r:
        return json.loads(r.read().decode())["token"]


def call(base, method, path, body=None, token=None):
    data = json.dumps(body).encode() if body is not None else None
    headers = {"Content-Type": "application/json"}
    token = token or _tokens.setdefault(base, login(base, "manager", "manager123"))
    headers["Authorization"] = "Bearer " + token
    req = urllib.request.Request(base + path, data=data, method=method, headers=headers)
    try:
        with urllib.request.urlopen(req) as r:
            return r.status, json.loads(r.read().decode())
    except urllib.error.HTTPError as e:
        return e.code, json.loads(e.read().decode())


def stock_map(base):
    return {i["item_name"]: i["quantity"] for i in call(base, "GET", "/api/stock")[1]["items"]}


def product_id(base, name):
    return next(p["product_id"] for p in call(base, "GET", "/api/catalog")[1]["products"] if p["name"] == name)


def order_body(pid, qty, phone, name="Test Customer"):
    return {"customer_name": name, "phone": phone, "channel": "Instagram", "product_id": pid, "quantity": qty,
            "address": "Abay 1", "delivery_slot": "2026-12-20T12:00"}


def count(sql, args=()):
    c = sqlite3.connect(DB)
    n = c.execute(sql, args).fetchone()[0]
    c.close()
    return n


def main():
    seed.build(DB, write_csv=False)
    server.ensure_staff_schema()
    srv, base = start()
    print("Temporary database:", DB, "\nServer:", base, "\n")

    print("1. Automatic stock reduction")
    rr11 = product_id(base, "Red Roses 11")  # 11 red roses, 3 greenery, 1 cellophane, 1 ribbon, 1 flower food
    before = stock_map(base)
    code, o = call(base, "POST", "/api/orders", order_body(rr11, 2, "+77015550001"))
    after = stock_map(base)
    check("New order is created (HTTP 201)", code == 201 and o["order_id"].startswith("FL-"), o)
    check("Red rose: 11 x 2 = 22 taken", before["Red rose"] - after["Red rose"] == 22)
    check("Greenery 6, cellophane 2, ribbon 2, flower food 2 taken",
          (before["Greenery"] - after["Greenery"], before["Cellophane wrap"] - after["Cellophane wrap"],
           before["Ribbon"] - after["Ribbon"], before["Flower food sachet"] - after["Flower food sachet"]) == (6, 2, 2, 2))
    check("Other stock items did not change",
          all(before[k] == after[k] for k in before if k not in ("Red rose", "Greenery", "Cellophane wrap", "Ribbon", "Flower food sachet")))
    check("The order shows what was taken from stock", {x["item_name"]: x["used"] for x in o["stock_used"]}.get("Red rose") == 22)
    expected_available = min(after[item] // q for item, q in inventory.RECIPES["Red Roses 11"].items())
    check("Catalog 'can be made' number = what the scarcest item allows (%d)" % expected_available,
          next(p["available"] for p in call(base, "GET", "/api/catalog")[1]["products"] if p["name"] == "Red Roses 11")
          == expected_available)

    print("\n2. Not enough stock")
    rr51 = product_id(base, "Red Roses 51")
    n_orders, n_cust, snap = count("SELECT COUNT(*) FROM orders"), count("SELECT COUNT(*) FROM customers"), stock_map(base)
    code, err = call(base, "POST", "/api/orders", order_body(rr51, 20, "+77015550002", "New Person"))
    check("Too large order is refused (HTTP 409) with a clear message", code == 409 and "Not enough stock" in err.get("error", ""), err)
    check("No order, no new customer and no stock change were saved",
          count("SELECT COUNT(*) FROM orders") == n_orders and count("SELECT COUNT(*) FROM customers") == n_cust and stock_map(base) == snap)
    # the database itself also refuses (also for someone using DB Browser)
    c = sqlite3.connect(DB)
    c.execute("PRAGMA foreign_keys = ON")
    try:
        c.execute("""INSERT INTO orders (order_id, customer_id, product_id, quantity, channel, amount, address, created_at,
                     delivery_slot, status, photo_approved, is_demo) VALUES ('FL-9999',1,?,20,'Walk-in',1,'x','2026-12-15 10:00',
                     '2026-12-16 10:00','New',0,1)""", (rr51,))
        refused = False
    except sqlite3.IntegrityError:
        refused = True
    c.close()
    check("The database trigger refuses it as well (direct SQL)", refused and count("SELECT COUNT(*) FROM orders") == n_orders)

    print("\n3. Ten orders at the same moment (hydrangea stock allows exactly 4 of Hydrangea Classic 5)")
    hc5 = product_id(base, "Hydrangea Classic 5")
    left = stock_map(base)["Hydrangea"]
    codes = []

    def worker(i):
        codes.append(call(base, "POST", "/api/orders", order_body(hc5, 1, "+7701555%04d" % (100 + i), "Rush %d" % i))[0])

    ts = [threading.Thread(target=worker, args=(i,)) for i in range(10)]
    [t.start() for t in ts]
    [t.join() for t in ts]
    expected_ok = left // 5
    check("Exactly %d orders succeed and %d are refused" % (expected_ok, 10 - expected_ok),
          codes.count(201) == expected_ok and codes.count(409) == 10 - expected_ok, sorted(codes))
    check("Hydrangea stock is %d (never negative)" % (left - 5 * expected_ok), stock_map(base)["Hydrangea"] == left - 5 * expected_ok)
    check("All order numbers are different", count("SELECT COUNT(*) - COUNT(DISTINCT order_id) FROM orders") == 0)

    print("\n4. Restock from the supplier")
    sid = next(i["stock_id"] for i in call(base, "GET", "/api/stock")[1]["items"] if i["item_name"] == "Hydrangea")
    code, item = call(base, "POST", "/api/stock/%d/restock" % sid, {"quantity": 40})
    check("Restock +40 hydrangeas", code == 200 and item["quantity"] == left - 5 * expected_ok + 40, item)
    check("A bad quantity is refused", call(base, "POST", "/api/stock/%d/restock" % sid, {"quantity": -5})[0] == 400)
    code, o2 = call(base, "POST", "/api/orders", order_body(hc5, 1, "+77015550003"))
    check("The same order now works again", code == 201, o2)

    print("\n5. Order is saved through all 6 statuses")
    oid = o["order_id"]
    steps = []
    steps.append(call(base, "POST", "/api/orders/%s/advance" % oid)[1]["status"])  # Paid
    steps.append(call(base, "POST", "/api/orders/%s/advance" % oid)[1]["status"])  # Being made
    code, _ = call(base, "POST", "/api/orders/%s/advance" % oid)
    check("Photo must be attached before approval (refused)", code == 400)
    call(base, "POST", "/api/orders/%s/photo" % oid, {"link": "https://example.com/photo.jpg"})
    for _ in range(3):
        steps.append(call(base, "POST", "/api/orders/%s/advance" % oid)[1]["status"])
    check("Statuses: Paid, Being made, Photo approved, Picked up, Delivered", steps == ["Paid", "Being made", "Photo approved", "Picked up", "Delivered"], steps)
    check("Delivered order cannot move further", call(base, "POST", "/api/orders/%s/advance" % oid)[0] == 400)

    print("\n6. Stop the server, start it again: is everything saved?")
    snapshot = {
        "orders": count("SELECT COUNT(*) FROM orders"),
        "stock": stock_map(base),
        "amount": count("SELECT amount FROM orders WHERE order_id = ?", (oid,)),
    }
    srv.shutdown()
    srv.server_close()
    c = sqlite3.connect(DB)
    inventory.upgrade(c)  # what server.py does on every start: must not duplicate or reset anything
    c.close()
    srv2, base2 = start()
    code, again = call(base2, "GET", "/api/orders/" + oid)
    check("Order is still there after restart, status Delivered, amount %d" % snapshot["amount"],
          code == 200 and again["status"] == "Delivered" and again["amount"] == 2 * 16000 and len(again["log"]) == 6, again)
    check("Number of orders is the same (%d)" % snapshot["orders"], count("SELECT COUNT(*) FROM orders") == snapshot["orders"])
    check("Stock quantities are the same after restart", stock_map(base2) == snapshot["stock"])
    check("Suppliers and stock were not duplicated by the upgrade", count("SELECT COUNT(*) FROM suppliers") == 20 and count("SELECT COUNT(*) FROM stock") == 21)
    check("Sale of %s is listed in the stock movements" % oid, count("SELECT COUNT(*) FROM stock_movements WHERE order_id=? AND reason='sale'", (oid,)) == len(inventory.RECIPES["Red Roses 11"]))
    srv2.shutdown()
    srv2.server_close()

    print("\n7. Database check (check_db.py) on the test database")
    for title, ok, detail in check_db.run_checks(DB):
        check(title, ok, detail)

    failed = [t for t, ok in results if not ok]
    print("\n%d of %d tests passed." % (len(results) - len(failed), len(results)))
    for f in failed:
        print("  FAILED:", f)
    return 1 if failed else 0


if __name__ == "__main__":
    try:
        code = main()
    finally:
        import shutil
        shutil.rmtree(TMP, ignore_errors=True)
    sys.exit(code)
