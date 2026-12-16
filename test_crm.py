"""Florette IS: tests for the CRM and supply chain part (crm.py, supply.py).

Run:   python test_crm.py

Like test_system.py it builds a TEMPORARY database and starts the real server on a free port.
Your own florette.db is never touched.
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
TMP = tempfile.mkdtemp(prefix="florette_crm_test_")
DB = os.path.join(TMP, "test.db")
os.environ["FLORETTE_DB"] = DB

import check_db  # noqa: E402
import crm  # noqa: E402
import seed  # noqa: E402
import server  # noqa: E402
from http.server import ThreadingHTTPServer  # noqa: E402

server.Handler.log_message = lambda *a, **k: None
results = []


def check(title, ok, detail=None):
    results.append(ok)
    print("  [%s] %s%s" % ("PASS" if ok else "FAIL", title, "" if ok else "  -> %s" % (detail,)))


_mgr = []


def call(method, path, body=None, token=None):
    if token is None and not path.startswith("/staff/login"):
        if not _mgr:
            _mgr.append(json.loads(urllib.request.urlopen(urllib.request.Request(
                BASE + "/staff/login", method="POST", headers={"Content-Type": "application/json"},
                data=json.dumps({"username": "manager", "password": "manager123"}).encode())).read().decode())["token"])
        token = _mgr[0]
    req = urllib.request.Request(BASE + path, method=method, data=json.dumps(body).encode() if body is not None else None,
                                 headers={"Content-Type": "application/json", **({"Authorization": "Bearer " + token} if token else {})})
    try:
        with urllib.request.urlopen(req) as r:
            return r.status, json.loads(r.read().decode())
    except urllib.error.HTTPError as e:
        return e.code, json.loads(e.read().decode())


seed.build(DB, write_csv=False)
c = sqlite3.connect(DB)
c.row_factory = sqlite3.Row
server.ensure_staff_schema()
crm.upgrade(c)
crm.generate_promos(c)
c.close()
server.ensure_customer_schema()
srv = ThreadingHTTPServer(("127.0.0.1", 0), server.Handler)
BASE = "http://127.0.0.1:%d/api" % srv.server_address[1]
threading.Thread(target=srv.serve_forever, daemon=True).start()

print("CRM")
code, r = call("GET", "/crm")
groups = {g["name"]: g for g in r["groups"]}
check("Every customer is in exactly one group", sum(g["customers"] for g in r["groups"]) == len(r["customers"]))
check("All 4 groups have customers", all(groups[g]["customers"] > 0 for g in ("VIP", "Regular", "Sleeping", "New")),
      {k: v["customers"] for k, v in groups.items()})
vip = [x for x in r["customers"] if x["customer_group"] == "VIP"]
check("VIP rule: 3+ orders or 60 000+ spent", all(x["orders"] >= 3 or x["spent"] >= 60000 for x in vip))
sleeping = [x for x in r["customers"] if x["customer_group"] == "Sleeping"]
check("Sleeping rule: 1 order, more than 30 days ago", all(x["orders"] == 1 and x["days_since"] > 30 for x in sleeping))
check("Every Sleeping customer got a promo code automatically", all(x["promo_code"] for x in sleeping))
others = [x for x in r["customers"] if x["customer_group"] != "Sleeping"]
check("Other groups did not get a promo code", not any(x["promo_code"] for x in others))

one = sleeping[0]
code, card = call("GET", "/crm/customers/%d" % one["customer_id"])
check("Customer card shows the order history", code == 200 and len(card["history"]) == one["orders"], card)

print("Promo code at checkout")
stock = {x["stock_id"]: x["quantity"] for x in call("GET", "/stock")[1]["items"]}
order = {"customer_name": one["name"], "phone": one["phone"], "channel": "Instagram", "product_id": 1, "quantity": 2,
         "address": "Test street 1", "delivery_slot": "2026-12-30 12:00"}
code, o = call("POST", "/orders", dict(order, promo_code=one["promo_code"]))
price = call("GET", "/catalog")[1]["products"]
price = [p for p in price if p["product_id"] == 1][0]["price"]
check("Order with the promo code costs 10%% less (%d -> %d)" % (price * 2, o.get("amount", 0)),
      code == 201 and o["amount"] == price * 2 - round(price * 2 * 0.1), o)
check("Order shows which promo was used", (o.get("promo") or {}).get("code") == one["promo_code"], o.get("promo"))
new_stock = {x["stock_id"]: x["quantity"] for x in call("GET", "/stock")[1]["items"]}
check("Stock still goes down for a promo order", any(new_stock[k] < stock[k] for k in stock))
code, e = call("POST", "/orders", dict(order, promo_code=one["promo_code"]))
check("The same code cannot be used twice", code == 400 and "already used" in e.get("error", ""), e)
other = sleeping[1]
code, e = call("POST", "/orders", dict(order, promo_code=other["promo_code"]))
check("A code of another customer is refused", code == 400 and "another customer" in e.get("error", ""), e)
code, e = call("POST", "/orders", dict(order, promo_code="FAKE-1"))
check("An unknown code is refused", code == 400, e)
after = {x["customer_id"]: x for x in call("GET", "/crm")[1]["customers"]}
check("After the second order the customer moves out of Sleeping", after[one["customer_id"]]["customer_group"] != "Sleeping",
      after[one["customer_id"]]["customer_group"])

print("Customer screen")
code, reg = call("POST", "/auth/register", {"name": "Test Person", "phone": "+77019998877", "password": "secret123"})
code, pr = call("GET", "/customer/promo", token=reg["token"])
check("A new customer has no promo code", code == 200 and pr["promo"] is None, pr)
code, e = call("GET", "/customer/promo")
check("Promo page needs login", code == 401)

print("Supply chain")
code, s = call("GET", "/supply/reorder")
check("Reorder list answers", code == 200 and "items" in s, s)
check("Every LOW item is in the reorder list", all(any(i["stock_id"] == lo["stock_id"] for i in s["items"]) for lo in s["low"]))
check("Every suggestion has a supplier, delivery days and quantity > 0",
      all(i["supplier"] and i["lead_time_days"] >= 0 and i["suggested_qty"] > 0 for i in s["items"]))
check("Order messages are grouped by supplier", sum(len(b["items"]) for b in s["suppliers"]) == len(s["items"]))
if s["items"]:
    first = s["items"][0]
    call("POST", "/stock/%d/restock" % first["stock_id"], {"quantity": first["suggested_qty"]})
    s2 = call("GET", "/supply/reorder")[1]
    check("After the suggested delivery the item leaves the list (%s)" % first["item_name"],
          not any(i["stock_id"] == first["stock_id"] for i in s2["items"]))

print("Database")
bad = [t for t, ok, d in check_db.run_checks(DB) if not ok]
check("check_db.py passes (amount = price x qty - promo discount)", not bad, bad)

srv.shutdown()
print("\n%d of %d tests passed." % (sum(results), len(results)))
sys.exit(0 if all(results) else 1)
