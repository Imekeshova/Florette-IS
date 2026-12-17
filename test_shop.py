"""Florette IS: tests for the customer shop (photo approval by the customer, tracking, photos, languages).

Run:   python test_shop.py

Builds a TEMPORARY database and starts the real server on a free port. Your own florette.db is never touched.
"""
import json
import os
import re
import sqlite3
import sys
import tempfile
import threading
import urllib.error
import urllib.request

HERE = os.path.dirname(os.path.abspath(__file__))
sys.path.insert(0, HERE)
TMP = tempfile.mkdtemp(prefix="florette_shop_test_")
DB = os.path.join(TMP, "test.db")
os.environ["FLORETTE_DB"] = DB

import crm  # noqa: E402
import seed  # noqa: E402
import server  # noqa: E402
from http.server import ThreadingHTTPServer  # noqa: E402

server.Handler.log_message = lambda *a, **k: None
results = []


def check(title, ok, detail=None):
    results.append(ok)
    print("  [%s] %s%s" % ("PASS" if ok else "FAIL", title, "" if ok else "  -> %s" % (detail,)))


def call(method, path, body=None, token=None):
    req = urllib.request.Request(BASE + path, method=method, data=json.dumps(body).encode() if body is not None else None,
                                 headers={"Content-Type": "application/json", **({"Authorization": "Bearer " + token} if token else {})})
    try:
        with urllib.request.urlopen(req) as r:
            return r.status, json.loads(r.read().decode())
    except urllib.error.HTTPError as e:
        return e.code, json.loads(e.read().decode())


seed.build(DB, write_csv=False)
server.ensure_customer_schema()
server.ensure_staff_schema()
server.ensure_photo_schema()
c = sqlite3.connect(DB)
c.row_factory = sqlite3.Row
crm.upgrade(c)
c.close()
srv = ThreadingHTTPServer(("127.0.0.1", 0), server.Handler)
BASE = "http://127.0.0.1:%d/api" % srv.server_address[1]
threading.Thread(target=srv.serve_forever, daemon=True).start()

staff = call("POST", "/staff/login", {"username": "staff", "password": "staff123"})[1]["token"]
ann = call("POST", "/auth/register", {"name": "Aigerim Test", "phone": "+7 701 555 11 22", "password": "flowers123"})[1]["token"]
bob = call("POST", "/auth/register", {"name": "Dana Test", "phone": "+7 701 555 33 44", "password": "flowers123"})[1]["token"]


def new_order(token_phone, name):
    code, o = call("POST", "/orders", {"customer_name": name, "phone": token_phone, "channel": "Walk-in", "product_id": 3,
                                       "quantity": 1, "address": "Suyunbay 1", "delivery_slot": "2026-12-30T15:00"})
    return o["order_id"]


print("Customer approves the bouquet photo")
oid = new_order("+7 701 555 11 22", "Aigerim Test")
call("POST", "/payment/demo", {"order_id": oid})
call("POST", "/orders/%s/advance" % oid, token=staff)  # Being made
code, _ = call("POST", "/customer/orders/%s/approve" % oid, token=ann)
check("No photo yet: the customer cannot approve", code == 400, code)
call("POST", "/orders/%s/photo" % oid, {"link": "https://example.com/bouquet.jpg"}, token=staff)
code, _ = call("POST", "/customer/orders/%s/approve" % oid)
check("Approving needs the customer login", code == 401, code)
code, _ = call("POST", "/customer/orders/%s/approve" % oid, token=bob)
check("Another customer cannot approve this order", code == 404, code)
code, _ = call("POST", "/orders/%s/advance" % oid, token=staff)
check("Staff cannot approve for a shop customer (only the customer can)", code == 400, code)
code, o = call("GET", "/orders/%s" % oid, token=staff)
check("The order tells staff it is a shop customer", o.get("shop_customer") is True, o.get("shop_customer"))

code, o = call("POST", "/customer/orders/%s/redo" % oid, {"comment": "More white roses, please"}, token=ann)
check("Customer can ask to remake the bouquet", code == 200 and o["status"] == "Being made" and not o["photo_link"], o)
check("The remake request is saved for the florist", o.get("photo_note") == "More white roses, please", o.get("photo_note"))
code, staff_view = call("GET", "/orders/%s" % oid, token=staff)
check("Staff see the request in the order", staff_view.get("photo_note") == "More white roses, please")

call("POST", "/orders/%s/photo" % oid, {"link": "https://example.com/bouquet2.jpg"}, token=staff)
code, o = call("GET", "/orders/%s" % oid)
check("A new photo clears the request", o.get("photo_note") is None and o["photo_link"].endswith("bouquet2.jpg"), o.get("photo_note"))
code, o = call("POST", "/customer/orders/%s/approve" % oid, token=ann)
check("Customer approves the new photo -> status 'Photo approved'", code == 200 and o["status"] == "Photo approved" and o["photo_approved"] == 1, o.get("status"))
check("The approval time is in the tracking history", [x["status"] for x in o["log"]][-1] == "Photo approved")
code, _ = call("POST", "/customer/orders/%s/approve" % oid, token=ann)
check("The same photo cannot be approved twice", code == 400, code)
code, o = call("POST", "/orders/%s/advance" % oid, token=staff)
check("After approval the courier can pick it up", code == 200 and o["status"] == "Picked up", o.get("status"))
code, mine = call("GET", "/customer/orders", token=ann)
check("My orders show the status and the photo approval", any(x["order_id"] == oid and x["photo_approved"] == 1 for x in mine["orders"]))

walk_in = new_order("+7 777 000 99 88", "Phone Customer")  # ordered by phone, no shop account
for _ in range(2):
    call("POST", "/orders/%s/advance" % walk_in, token=staff)  # Paid, Being made
call("POST", "/orders/%s/photo" % walk_in, {"link": "https://example.com/b.jpg"}, token=staff)
code, o = call("POST", "/orders/%s/advance" % walk_in, token=staff)
check("For a phone customer without an account, staff confirm the approval", code == 200 and o["status"] == "Photo approved", o)

print("Earlier customer creates a shop account")
c = sqlite3.connect(DB)
old_id, old_phone = c.execute("SELECT customer_id, phone FROM customers WHERE customer_id = 2").fetchone()
old_orders = c.execute("SELECT COUNT(*) FROM orders WHERE customer_id = 2").fetchone()[0]
c.close()
code, r = call("POST", "/auth/register", {"name": "Someone", "phone": old_phone, "password": "flowers123"})
check("An old phone customer can register in the shop", code == 201 and r["customer"]["customer_id"] == old_id, (code, r))
code, mine = call("GET", "/customer/orders", token=r.get("token"))
check("The new account shows the customer's earlier orders", len(mine.get("orders", [])) == old_orders, (len(mine.get("orders", [])), old_orders))
code, _ = call("POST", "/auth/register", {"name": "Someone", "phone": old_phone, "password": "other12345"})
check("The same phone cannot register a second time", code == 409, code)

print("Customer screens")
for i in range(1, 21):
    path = os.path.join(HERE, "static", "img", "p%d.jpg" % i)
    if not os.path.exists(path):
        check("Photo p%d.jpg exists" % i, False)
import hashlib  # noqa: E402
hashes = {hashlib.md5(open(os.path.join(HERE, "static", "img", "p%d.jpg" % i), "rb").read()).hexdigest() for i in range(1, 21)}
check("All 20 bouquets have their own, different photo", len(hashes) == 20, len(hashes))
code, cat = call("GET", "/catalog")
check("Catalog has at least 20 bouquets", len(cat["products"]) >= 20)
i18n = open(os.path.join(HERE, "static", "i18n.js"), encoding="utf-8").read()


def keys(lang):
    block = re.search(r"\b%s: \{(.*?)\n    \}" % lang, i18n, re.S).group(1)
    return set(re.findall(r'"([\w.\- ]+)":', block))


check("KZ, RU and EN have the same texts", keys("en") == keys("ru") == keys("kk"),
      (keys("en") ^ keys("ru")) | (keys("en") ^ keys("kk")))
html = open(os.path.join(HERE, "static", "customer.html"), encoding="utf-8").read()
used = set(re.findall(r'data-i18n(?:-ph)?="([^"]+)"', html))
check("Every text on the shop page has a translation", used <= keys("en"), used - keys("en"))

# Bouquet names in RU / KZ, and the chat assistant in the shop language
check("Every bouquet has a Russian and a Kazakh name",
      all(p.get("i18n", {}).get("ru", {}).get("name") and p["i18n"].get("kk", {}).get("name") for p in cat["products"]),
      [p["name"] for p in cat["products"] if not p.get("i18n")])
code, r = call("POST", "/chat", {"message": "қызғалдақ", "lang": "kk"})
check("Chat answers in Kazakh and finds tulips", "таптым" in r["reply"] and "қызғалдақ" in r["reply"].lower(), r["reply"][:80])
code, r = call("POST", "/chat", {"message": "Roses up to 20 000", "lang": "en"})
check("Chat answers in English with a budget", "up to 20 000" in r["reply"] and all(p["price"] <= 20000 for p in r["products"]),
      r["reply"][:80])
code, r = call("POST", "/chat", {"message": "На 8 марта", "lang": "ru"})
check("\"8 марта\" is a holiday, not a price of 8 000", r["reply"].startswith("Ищу: повод: 8 марта."), r["reply"][:80])

# Staff order list knows which orders come from the online shop (no quick "Photo approved" button for them)
oid2 = new_order("+7 701 555 11 22", "Aigerim Test")
call("POST", "/orders/%s/advance" % oid2, token=staff)
code, lst = call("GET", "/orders?q=%s" % oid2, token=staff)
row = lst["orders"][0] if lst.get("orders") else {}
check("Order list marks shop customers", row.get("shop_customer") == 1, row)

# The demo login for the promo story works on a fresh database (Render) without demo_setup.py
server.ensure_demo_login()
code, r = call("POST", "/auth/login", {"phone": "+77083262705", "password": "demo1234"})
check("Demo login +77083262705 / demo1234 works on a fresh database", code == 200, r)
code, pr = call("GET", "/customer/promo", token=r.get("token"))
check("The demo customer has the promo code BACK10-0001", "BACK10-0001" in json.dumps(pr), pr)

srv.shutdown()
print("\n%d of %d tests passed." % (sum(results), len(results)))
sys.exit(0 if all(results) else 1)
