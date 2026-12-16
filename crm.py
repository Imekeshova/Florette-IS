"""Florette IS: CRM part (customer groups, order history, automatic promo code).

Customer groups are calculated from the orders table every time (nothing is typed by hand):

  VIP       3 or more orders, or 60 000 KZT or more spent in total
  Regular   2 orders
  Sleeping  1 order, and the last order was more than 30 days ago
  New       1 order in the last 30 days (or no orders yet)

"Today" for the groups is the date of the last order in the order history (the simulated data
ends in March 2026). New live orders from the website do not move this date.

Automatic promo: every customer in the Sleeping group gets a personal code BACK10-<id>
(10% off one order, valid 30 days). The system creates the codes by itself when the server starts
and every time the CRM page is opened. When the customer uses the code, the order amount is
10% lower and the code is marked as used (it cannot be used twice).
"""
import datetime as dt

PROMO_GROUP = "Sleeping"
PROMO_PERCENT = 10
PROMO_DAYS = 30
SLEEP_DAYS = 30
VIP_ORDERS = 3
VIP_SPENT = 60000

SCHEMA = """
CREATE TABLE IF NOT EXISTS promo_codes (
  code             TEXT PRIMARY KEY,
  customer_id      INTEGER NOT NULL REFERENCES customers(customer_id),
  customer_group   TEXT NOT NULL,
  discount_percent INTEGER NOT NULL CHECK (discount_percent BETWEEN 1 AND 50),
  created_at       TEXT NOT NULL,
  valid_until      TEXT NOT NULL,
  used_order_id    TEXT REFERENCES orders(order_id),
  used_at          TEXT,
  discount_kzt     INTEGER NOT NULL DEFAULT 0
);
"""

# one row per customer with their numbers and their group
GROUPS_SQL = """
WITH ref AS (SELECT COALESCE(MAX(created_at), strftime('%Y-%m-%d %H:%M','now','localtime')) AS today
             FROM orders WHERE is_demo = 0),
stats AS (
  SELECT c.customer_id, c.name, c.phone, c.first_channel,
         COUNT(o.order_id) AS orders, COALESCE(SUM(o.amount), 0) AS spent,
         MAX(o.created_at) AS last_order,
         CAST(julianday((SELECT today FROM ref)) - julianday(MAX(o.created_at)) AS INTEGER) AS days_since
  FROM customers c LEFT JOIN orders o ON o.customer_id = c.customer_id
  GROUP BY c.customer_id)
SELECT stats.*,
       CASE WHEN orders >= :vip_orders OR spent >= :vip_spent THEN 'VIP'
            WHEN orders = 2 THEN 'Regular'
            WHEN orders = 1 AND days_since > :sleep_days THEN 'Sleeping'
            ELSE 'New' END AS customer_group
FROM stats
"""

GROUPS = [
    ("VIP", "3+ orders or 60 000 ₸+ spent", "Thank them: priority delivery slot, personal florist."),
    ("Regular", "2 orders", "Keep them: remind before birthdays and holidays."),
    ("Sleeping", "1 order, more than 30 days ago", "Bring them back: automatic promo code -10%."),
    ("New", "1 order in the last 30 days", "Ask for a review and the photo rating."),
]


def _params():
    return {"vip_orders": VIP_ORDERS, "vip_spent": VIP_SPENT, "sleep_days": SLEEP_DAYS}


def _now():
    return dt.datetime.now().strftime("%Y-%m-%d %H:%M")


def upgrade(con):
    """Create the promo table. Safe to run many times."""
    con.executescript(SCHEMA)
    con.commit()


def customers(con):
    cur = con.execute(GROUPS_SQL, _params())
    cols = [d[0] for d in cur.description]
    return [dict(zip(cols, r)) for r in cur.fetchall()]


def customer_group(con, customer_id):
    for c in customers(con):
        if c["customer_id"] == customer_id:
            return c
    return None


def generate_promos(con):
    """Give every customer in the promo group one active code. Returns how many new codes were made."""
    now = dt.datetime.now()
    made = 0
    for c in customers(con):
        if c["customer_group"] != PROMO_GROUP:
            continue
        code = "BACK10-%04d" % c["customer_id"]
        if con.execute("SELECT 1 FROM promo_codes WHERE code = ?", (code,)).fetchone():
            continue
        con.execute("""INSERT INTO promo_codes (code, customer_id, customer_group, discount_percent, created_at, valid_until)
                       VALUES (?,?,?,?,?,?)""",
                    (code, c["customer_id"], PROMO_GROUP, PROMO_PERCENT, now.strftime("%Y-%m-%d %H:%M"),
                     (now + dt.timedelta(days=PROMO_DAYS)).strftime("%Y-%m-%d %H:%M")))
        made += 1
    con.commit()
    return made


def check_promo(con, code, customer_id):
    """Return the promo row if this customer may use this code now, else raise ValueError with the reason."""
    p = con.execute("SELECT * FROM promo_codes WHERE code = ?", ((code or "").strip().upper(),)).fetchone()
    if not p:
        raise ValueError("Promo code not found.")
    if p["customer_id"] != customer_id:
        raise ValueError("This promo code belongs to another customer.")
    if p["used_order_id"]:
        raise ValueError("This promo code was already used for order %s." % p["used_order_id"])
    if p["valid_until"] < _now():
        raise ValueError("This promo code has expired.")
    return p


def use_promo(con, code, order_id, discount_kzt):
    con.execute("UPDATE promo_codes SET used_order_id = ?, used_at = ?, discount_kzt = ? WHERE code = ?",
                (order_id, _now(), discount_kzt, code))


def overview(con):
    generate_promos(con)  # the "automatic" part: new sleeping customers get a code right away
    rows = customers(con)
    promos = {r["customer_id"]: dict(r) for r in con.execute("SELECT * FROM promo_codes ORDER BY created_at")}
    for r in rows:
        p = promos.get(r["customer_id"])
        r["promo_code"] = p["code"] if p else None
        r["promo_used"] = bool(p and p["used_order_id"])
    groups = []
    for name, rule, action in GROUPS:
        g = [r for r in rows if r["customer_group"] == name]
        groups.append({"name": name, "rule": rule, "action": action, "customers": len(g),
                       "spent": sum(r["spent"] for r in g),
                       "avg_orders": round(sum(r["orders"] for r in g) / len(g), 1) if g else 0})
    used = con.execute("SELECT COUNT(*), COALESCE(SUM(discount_kzt),0) FROM promo_codes WHERE used_order_id IS NOT NULL").fetchone()
    rows.sort(key=lambda r: (-r["spent"], r["name"]))
    return {"groups": groups, "customers": rows,
            "promo": {"group": PROMO_GROUP, "percent": PROMO_PERCENT, "days": PROMO_DAYS,
                      "codes": len(promos), "used": used[0], "discount_given": used[1]}}


def customer_card(con, customer_id):
    c = customer_group(con, customer_id)
    if not c:
        return None
    cur = con.execute("""SELECT order_id, bouquet, quantity, amount, channel, created_at, delivery_slot, status, on_time, rating
                         FROM v_orders WHERE customer_id = ? ORDER BY created_at DESC""", (customer_id,))
    cols = [d[0] for d in cur.description]
    c["history"] = [dict(zip(cols, r)) for r in cur.fetchall()]
    p = con.execute("SELECT * FROM promo_codes WHERE customer_id = ? ORDER BY created_at DESC", (customer_id,)).fetchone()
    c["promo"] = dict(p) if p else None
    fav = {}
    for h in c["history"]:
        fav[h["bouquet"]] = fav.get(h["bouquet"], 0) + h["quantity"]
    c["favourite"] = max(fav, key=lambda k: fav[k]) if fav else None
    return c
