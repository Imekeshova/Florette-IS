"""Creates florette.db with simulated data.

Run:  python3 seed.py
All orders, customers and phone numbers are SIMULATED for this course project.
They are not real Florette sales. The random seed is fixed, so everybody gets the same data.
"""
import csv
import datetime as dt
import json
import os
import random
import sqlite3

import crm
import inventory

HERE = os.path.dirname(os.path.abspath(__file__))
DB = os.path.join(HERE, "florette.db")
DATA = os.path.join(HERE, "data")

SCHEMA = """
CREATE TABLE customers (
  customer_id   INTEGER PRIMARY KEY,
  name          TEXT NOT NULL,
  phone         TEXT NOT NULL UNIQUE,
  first_channel TEXT NOT NULL,
  created_at    TEXT NOT NULL
);
CREATE TABLE products (
  product_id  INTEGER PRIMARY KEY,
  name        TEXT NOT NULL UNIQUE,
  composition TEXT NOT NULL,
  stems       INTEGER NOT NULL,
  price       INTEGER NOT NULL,
  photo_link  TEXT
);
CREATE TABLE orders (
  order_id       TEXT PRIMARY KEY,
  customer_id    INTEGER NOT NULL REFERENCES customers(customer_id),
  product_id     INTEGER NOT NULL REFERENCES products(product_id),
  quantity       INTEGER NOT NULL DEFAULT 1,
  channel        TEXT NOT NULL,
  amount         INTEGER NOT NULL,
  address        TEXT NOT NULL,
  created_at     TEXT NOT NULL,
  delivery_slot  TEXT NOT NULL,
  status         TEXT NOT NULL,
  picked_up_at   TEXT,
  delivered_at   TEXT,
  photo_link     TEXT,
  photo_approved INTEGER NOT NULL DEFAULT 0,
  rating         INTEGER,
  is_demo        INTEGER NOT NULL DEFAULT 0
);
CREATE TABLE status_log (
  log_id     INTEGER PRIMARY KEY AUTOINCREMENT,
  order_id   TEXT NOT NULL REFERENCES orders(order_id),
  status     TEXT NOT NULL,
  changed_at TEXT NOT NULL
);
CREATE TABLE reviews (
  review_id        INTEGER PRIMARY KEY,
  review_date      TEXT NOT NULL,
  author           TEXT,
  verified         INTEGER NOT NULL,
  lang             TEXT,
  text             TEXT NOT NULL,
  text_en          TEXT,
  manual_sentiment TEXT NOT NULL,
  manual_themes    TEXT NOT NULL
);
CREATE VIEW v_orders AS
SELECT o.*, c.name AS customer_name, c.phone AS phone, p.name AS bouquet, p.stems AS stems_per_unit,
       CASE WHEN o.delivered_at IS NULL THEN NULL
            WHEN o.delivered_at <= o.delivery_slot THEN 'yes' ELSE 'no' END AS on_time
FROM orders o
JOIN customers c ON c.customer_id = o.customer_id
JOIN products  p ON p.product_id  = o.product_id;
"""

FEMALE = ["Aigerim", "Dana", "Aruzhan", "Madina", "Zarina", "Laura", "Dinara", "Nazerke", "Aliya", "Saltanat",
          "Kamila", "Assel", "Gulnaz", "Yuliya", "Olga", "Elena", "Anna", "Marina", "Svetlana", "Diana", "Samal",
          "Karina", "Alina", "Zhanar", "Botagoz", "Moldir", "Ainur", "Dariga"]
MALE = ["Timur", "Arman", "Dias", "Askar", "Bolat", "Ruslan", "Marat", "Nursultan", "Alikhan", "Daniyar", "Yerlan",
        "Aidar", "Maxim", "Andrey", "Sergey", "Denis", "Kairat", "Aslan", "Dauren", "Nurzhan"]
SURNAMES = ["Sadykov", "Serikbayev", "Omarov", "Bekov", "Smagulov", "Akhmetov", "Tulegenov", "Nurgaliyev", "Kuznetsov",
            "Petrov", "Ivanov", "Zhumabayev", "Mukhametov", "Kassymov", "Sultanov", "Orazov", "Yerzhanov", "Abenov"]
NEUTRAL_SURNAMES = ["Kim", "Pak", "Li"]
STREETS = ["Satpayev", "Tole bi", "Zhandosov", "Seyfullin", "Utegen batyr", "Abay", "Al-Farabi", "Dostyk",
           "Rozybakiyev", "Raiymbek", "Suyunbay", "Nauryzbay batyr", "Zharokov", "Furmanov", "Gagarin"]
CHANNELS = ["Instagram", "WhatsApp", "TikTok", "Walk-in"]
CHANNEL_W = [42, 30, 14, 14]
PRODUCT_W = {"Mini Tulips 5": 9, "Spring Tulips 15": 13, "Red Roses 11": 15, "Pink Roses 15": 10,
             "Mixed Seasonal 16": 12, "Peony Dream 9": 5, "Hydrangea Eustoma 12": 6, "Red Roses 25": 8,
             "Pastel Garden 31": 6, "Red Roses 51": 5, "Luxury Flower Box 35": 5, "Grand Basket 75": 3}
STATUSES = ["New", "Paid", "Being made", "Photo approved", "Picked up", "Delivered"]

FMT = "%Y-%m-%d %H:%M"


def f(d):
    return d.strftime(FMT)


def make_person(rng, used):
    while True:
        if rng.random() < 0.6:
            first, last = rng.choice(FEMALE), rng.choice(SURNAMES)
            last = last + "a" if not last.endswith("a") else last
        else:
            first, last = rng.choice(MALE), rng.choice(SURNAMES)
        if rng.random() < 0.08:
            last = rng.choice(NEUTRAL_SURNAMES)
        name = first + " " + last
        if name not in used:
            used.add(name)
            return name


def peak_days():
    d = dt.date
    return {d(2026, 2, 13): 5, d(2026, 2, 14): 13, d(2026, 2, 15): 4,
            d(2026, 3, 6): 4, d(2026, 3, 7): 5, d(2026, 3, 8): 15}


def build(db_path=None, write_csv=True):
    """Create a fresh database. db_path and write_csv are used by the tests (temporary database)."""
    db_path = db_path or DB
    rng = random.Random(2026)
    if os.path.exists(db_path):
        os.remove(db_path)
    con = sqlite3.connect(db_path)
    con.execute("PRAGMA foreign_keys = ON")
    con.executescript(SCHEMA)

    # catalog (same 12 bouquets as in the team's Google Sheet)
    with open(os.path.join(DATA, "catalog_seed.json"), encoding="utf-8") as fh:
        catalog = json.load(fh)
    for i, row in enumerate(catalog, 1):
        con.execute("INSERT INTO products VALUES (?,?,?,?,?,?)", (i, row[0], row[1], row[2], row[3], row[4]))
    prods = {r[1]: r for r in con.execute("SELECT * FROM products")}
    names = list(PRODUCT_W)

    # delivery days
    peaks = peak_days()
    days = []
    for d, n in peaks.items():
        days += [d] * n
    normal = [dt.date(2026, 1, 13) + dt.timedelta(days=i) for i in range(0, 62)]
    normal = [d for d in normal if d not in peaks]
    n_normal = 120 - len(days)
    # weekends a bit busier
    weights = [1.6 if d.weekday() >= 5 else 1.0 for d in normal]
    days += rng.choices(normal, weights=weights, k=n_normal)
    days.sort()

    # exactly 25 late orders: 10 on normal days, 15 on peak days (20.8 %)
    peak_idx = [i for i, d in enumerate(days) if d in peaks]
    norm_idx = [i for i, d in enumerate(days) if d not in peaks]
    late = set(rng.sample(peak_idx, 15)) | set(rng.sample(norm_idx, 10))

    # customers: 82 people, 38 extra orders go to repeat buyers
    used = set()
    people = []
    for _ in range(82):
        name = make_person(rng, used)
        phone = "+7" + rng.choice(["701", "702", "705", "707", "708", "747", "775", "777", "778"]) + \
                "".join(str(rng.randint(0, 9)) for _ in range(7))
        people.append({"name": name, "phone": phone, "chan": rng.choices(CHANNELS, CHANNEL_W)[0], "id": None})
    seq = list(range(82)) + [rng.randrange(82) for _ in range(38)]
    rng.shuffle(seq)

    rows = []
    for idx, day in enumerate(days):
        person = people[seq[idx]]
        peak = day in peaks
        hour = rng.choice([10, 11, 12, 13, 14, 15, 16, 17, 18, 19, 20]) if peak else rng.choice(
            [9, 10, 11, 12, 13, 14, 15, 16, 17, 18, 19, 20, 21])
        slot = dt.datetime(day.year, day.month, day.day, hour, rng.choice([0, 30]))
        w = dict(PRODUCT_W)
        if day == dt.date(2026, 3, 8):
            w["Spring Tulips 15"] += 10
            w["Mixed Seasonal 16"] += 6
        if day == dt.date(2026, 2, 14):
            w["Red Roses 11"] += 8
            w["Red Roses 25"] += 6
        prod = prods[rng.choices(names, [w[n] for n in names])[0]]
        qty = rng.choices([1, 2, 3], [86, 10, 4])[0]
        channel = person["chan"] if rng.random() < 0.75 else rng.choices(CHANNELS, CHANNEL_W)[0]
        lead_h = rng.randint(30, 140) if peak else rng.randint(5, 55)
        created = slot - dt.timedelta(hours=lead_h, minutes=rng.randint(0, 59))
        if created.hour < 8:
            created = created.replace(hour=rng.randint(9, 11))
        if created.hour >= 23:
            created = created.replace(hour=rng.randint(18, 22))
        if idx in late:
            delivered = slot + dt.timedelta(minutes=rng.randint(8, 75))
        else:
            delivered = slot - dt.timedelta(minutes=rng.randint(3, 40))
        picked = delivered - dt.timedelta(minutes=rng.randint(18, 55))
        approved = picked - dt.timedelta(minutes=rng.randint(8, 30))
        making = approved - dt.timedelta(minutes=rng.randint(25, 70))
        paid = min(created + dt.timedelta(minutes=rng.randint(5, 40)), making - dt.timedelta(minutes=5))
        if idx in late:
            rating = rng.choice([1, 2, 2, 3, 3, 4]) if rng.random() < 0.75 else None
        else:
            rating = rng.choice([3, 4, 4, 5, 5, 5]) if rng.random() < 0.7 else None
        rows.append(dict(person=person, prod=prod, qty=qty, channel=channel, created=created, slot=slot,
                         paid=paid, making=making, approved=approved, picked=picked, delivered=delivered,
                         rating=rating, address="%s %d" % (rng.choice(STREETS), rng.randint(5, 260)) +
                         (", apt %d" % rng.randint(1, 120) if rng.random() < 0.6 else "")))
    rows.sort(key=lambda r: r["created"])

    # insert customers in order of first order
    cid = 0
    for r in rows:
        p = r["person"]
        if p["id"] is None:
            cid += 1
            p["id"] = cid
            con.execute("INSERT INTO customers VALUES (?,?,?,?,?)", (cid, p["name"], p["phone"], r["channel"], f(r["created"])))
    for i, r in enumerate(rows, 1):
        oid = "FL-%04d" % i
        photo = r["prod"][5]
        con.execute("INSERT INTO orders VALUES (?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,0)",
                    (oid, r["person"]["id"], r["prod"][0], r["qty"], r["channel"], r["prod"][4] * r["qty"], r["address"],
                     f(r["created"]), f(r["slot"]), "Delivered", f(r["picked"]), f(r["delivered"]), photo, 1, r["rating"]))
        for st, t in zip(STATUSES, [r["created"], r["paid"], r["making"], r["approved"], r["picked"], r["delivered"]]):
            con.execute("INSERT INTO status_log (order_id,status,changed_at) VALUES (?,?,?)", (oid, st, f(t)))

    # suppliers, stock, recipes and the triggers that reduce stock after every new order.
    # This comes BEFORE the demo orders, so the 3 live orders below already take flowers from stock.
    inventory.upgrade(con)
    crm.upgrade(con)  # promo code table (CRM part)

    # three live demo orders around "now", so the order board is not empty
    now = dt.datetime.now().replace(second=0, microsecond=0)
    demo = [("Aigerim (demo)", "+77010000001", "Instagram", "Red Roses 11", "Dostyk 101", 1, "New"),
            ("Marat (demo)", "+77010000002", "WhatsApp", "Spring Tulips 15", "Abay 52, apt 14", 1, "Paid"),
            ("Dana (demo)", "+77010000003", "TikTok", "Pink Roses 15", "Seyfullin 81", 2, "Being made")]
    n = len(rows)
    for k, (nm, ph, ch, pn, addr, qty, st) in enumerate(demo, 1):
        cid += 1
        con.execute("INSERT INTO customers VALUES (?,?,?,?,?)", (cid, nm, ph, ch, f(now)))
        p = prods[pn]
        slot = (now + dt.timedelta(days=1)).replace(hour=10 + 2 * k, minute=0)
        oid = "FL-%04d" % (n + k)
        con.execute("INSERT INTO orders VALUES (?,?,?,?,?,?,?,?,?,?,NULL,NULL,NULL,0,NULL,1)",
                    (oid, cid, p[0], qty, ch, p[4] * qty, addr, f(now), f(slot), st))
        for s in STATUSES[:STATUSES.index(st) + 1]:
            con.execute("INSERT INTO status_log (order_id,status,changed_at) VALUES (?,?,?)", (oid, s, f(now)))

    with open(os.path.join(DATA, "reviews.json"), encoding="utf-8") as fh:
        for r in json.load(fh):
            con.execute("INSERT INTO reviews VALUES (?,?,?,?,?,?,?,?,?)",
                        (r["id"], r["date"], r["author"], int(r["verified"]), r["lang"], r["text"], r["text_en"],
                         r["manual_sentiment"], json.dumps(r["manual_themes"])))
    con.commit()

    if not write_csv:
        con.close()
        return db_path

    # CSV exports (the dataset deliverable)
    def dump(sql, path):
        cur = con.execute(sql)
        with open(os.path.join(DATA, path), "w", newline="", encoding="utf-8-sig") as fh:
            w = csv.writer(fh)
            w.writerow([c[0] for c in cur.description])
            w.writerows(cur.fetchall())
    dump("SELECT order_id,customer_name,phone,channel,bouquet,quantity,amount,address,created_at,delivery_slot,status,"
         "picked_up_at,delivered_at,on_time,photo_link,photo_approved,rating FROM v_orders WHERE is_demo=0 ORDER BY order_id",
         "orders_dataset.csv")
    dump("SELECT * FROM products", "catalog.csv")
    dump("SELECT * FROM customers", "customers.csv")
    dump("SELECT * FROM suppliers", "suppliers.csv")
    dump("SELECT * FROM stock", "stock.csv")
    con.close()
    print("Created", db_path)
    return db_path


if __name__ == "__main__":
    build()
