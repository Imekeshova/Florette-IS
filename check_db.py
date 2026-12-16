"""Florette IS: database check.

Run:   python3 check_db.py              (checks florette.db)
       python3 check_db.py other.db     (checks another file)

It does NOT change your data. Part 3 runs a trial order inside a transaction and then rolls it back.

What is checked (the points of the "Database & ERP" task):
  1. the file is healthy and all 5 main tables exist: Customers, Products, Suppliers, Orders, Stock
  2. every main table has at least 20 records
  3. links between tables are correct (no order without a customer / bouquet, no stock without a supplier)
  4. the data is consistent (order amount = price x quantity, status history, stock = sum of movements)
  5. automatic stock reduction works (trial order, then rollback) and an order without enough stock is refused
"""
import os
import sqlite3
import sys

HERE = os.path.dirname(os.path.abspath(__file__))
MAIN_TABLES = ["customers", "products", "suppliers", "orders", "stock"]
OTHER_TABLES = ["product_components", "stock_movements", "status_log"]
TRIGGERS = ["trg_orders_check_stock", "trg_orders_reduce_stock", "trg_movements_apply"]


def run_checks(db_path):
    """Returns a list of (title, ok, detail). Never changes the data."""
    out = []

    def add(title, ok, detail=""):
        out.append((title, bool(ok), detail))

    con = sqlite3.connect(db_path)
    con.execute("PRAGMA foreign_keys = ON")
    q1 = lambda sql, a=(): con.execute(sql, a).fetchone()[0]  # noqa: E731

    # ---- 1. file and tables
    add("Database file is healthy (PRAGMA integrity_check)", q1("PRAGMA integrity_check") == "ok")
    names = {r[0] for r in con.execute("SELECT name FROM sqlite_master WHERE type IN ('table','view')")}
    missing = [t for t in MAIN_TABLES + OTHER_TABLES if t not in names]
    add("Tables Customers, Products, Suppliers, Orders, Stock exist (+ recipes, movements, status log)",
        not missing, "missing: " + ", ".join(missing) if missing else "")
    if missing:
        return out

    # ---- 2. at least 20 records
    for t in MAIN_TABLES:
        n = q1("SELECT COUNT(*) FROM %s" % t)
        add("%s has at least 20 records" % t.capitalize(), n >= 20, "%d records" % n)

    # ---- 3. links
    fk = con.execute("PRAGMA foreign_key_check").fetchall()
    add("All foreign keys are valid (PRAGMA foreign_key_check)", not fk, "%d broken links" % len(fk) if fk else "")
    add("Every order has a customer and a bouquet",
        q1("""SELECT COUNT(*) FROM orders o WHERE NOT EXISTS (SELECT 1 FROM customers c WHERE c.customer_id=o.customer_id)
              OR NOT EXISTS (SELECT 1 FROM products p WHERE p.product_id=o.product_id)""") == 0)
    add("Every stock item has a supplier",
        q1("SELECT COUNT(*) FROM stock s WHERE NOT EXISTS (SELECT 1 FROM suppliers p WHERE p.supplier_id=s.supplier_id)") == 0)
    add("Every bouquet has a recipe (so stock can be reduced)",
        q1("SELECT COUNT(*) FROM products p WHERE NOT EXISTS (SELECT 1 FROM product_components c WHERE c.product_id=p.product_id)") == 0)
    add("Customer phone numbers are unique", q1("SELECT COUNT(*) - COUNT(DISTINCT phone) FROM customers") == 0)

    # ---- 4. consistency
    # a used promo code (CRM, crm.py) makes the amount lower by the discount saved in promo_codes
    disc = ("COALESCE((SELECT discount_kzt FROM promo_codes pc WHERE pc.used_order_id = o.order_id), 0)"
            if "promo_codes" in names else "0")
    bad = q1("""SELECT COUNT(*) FROM orders o JOIN products p ON p.product_id=o.product_id
                WHERE o.amount <> p.price * o.quantity - %s""" % disc)
    add("Order amount = catalog price x quantity (minus promo discount)", bad == 0, "%d wrong amounts" % bad if bad else "")
    bad = q1("""SELECT COUNT(*) FROM orders o WHERE (SELECT status FROM status_log l WHERE l.order_id=o.order_id
                                                     ORDER BY log_id DESC LIMIT 1) IS NOT o.status""")
    add("Every order's status equals the last row of its status history", bad == 0, "%d differ" % bad if bad else "")
    bad = q1("SELECT COUNT(*) FROM orders WHERE status='Delivered' AND (delivered_at IS NULL OR picked_up_at IS NULL)")
    add("Delivered orders have pick-up and delivery time stamps", bad == 0)
    add("No stock item is negative", q1("SELECT COUNT(*) FROM stock WHERE quantity < 0") == 0)
    bad = q1("""SELECT COUNT(*) FROM stock s
                WHERE s.quantity <> COALESCE((SELECT SUM(change) FROM stock_movements m WHERE m.stock_id=s.stock_id), 0)""")
    add("Stock quantity = sum of its movements (nothing changed without a record)", bad == 0, "%d differ" % bad if bad else "")
    bad = q1("""SELECT COUNT(*) FROM (
                  SELECT m.order_id, m.stock_id, SUM(-m.change) AS used FROM stock_movements m
                  WHERE m.reason='sale' GROUP BY m.order_id, m.stock_id) x
                JOIN orders o ON o.order_id = x.order_id
                JOIN product_components c ON c.product_id = o.product_id AND c.stock_id = x.stock_id
                WHERE x.used <> c.quantity * o.quantity""")
    add("Stock taken for each order = recipe x quantity", bad == 0, "%d differ" % bad if bad else "")
    # live orders created after the stock module started (older live orders have no movements, and that is fine)
    since = "(SELECT MIN(created_at) FROM stock_movements)"
    n_live_all = q1("SELECT COUNT(*) FROM orders WHERE is_demo=1 AND created_at >= " + since)
    n_live = q1("SELECT COUNT(*) FROM orders o WHERE is_demo=1 AND created_at >= " + since +
                " AND EXISTS (SELECT 1 FROM stock_movements m WHERE m.order_id=o.order_id)")
    add("Every new live order has stock movements", n_live == n_live_all, "%d of %d" % (n_live, n_live_all))

    # ---- 5. automatic reduction (trial order, rolled back)
    trig = {r[0] for r in con.execute("SELECT name FROM sqlite_master WHERE type='trigger'")}
    add("Triggers for automatic stock reduction exist", all(t in trig for t in TRIGGERS),
        "missing: " + ", ".join(t for t in TRIGGERS if t not in trig) if not all(t in trig for t in TRIGGERS) else "")
    if all(t in trig for t in TRIGGERS):
        try:
            out.extend(_trial_order(con))
        except sqlite3.OperationalError as e:  # for example a read-only copy
            add("Trial order (automatic reduction)", False, "could not run: %s" % e)
    con.close()
    return out


def _trial_order(con):
    out = []
    con.isolation_level = None  # manual transaction control
    snap = lambda: dict(con.execute("SELECT stock_id, quantity FROM stock").fetchall())  # noqa: E731
    cust = con.execute("SELECT customer_id FROM customers ORDER BY customer_id LIMIT 1").fetchone()[0]
    # a bouquet that can be made now, and one quantity that is too large for the stock
    prod = con.execute("""SELECT p.product_id, p.price FROM products p WHERE
                          (SELECT MIN(s.quantity / c.quantity) FROM product_components c JOIN stock s USING(stock_id)
                           WHERE c.product_id = p.product_id) >= 1 ORDER BY p.product_id LIMIT 1""").fetchone()
    if not prod:
        out.append(("Trial order: a bouquet that can be made from the current stock", False, "stock is empty: restock first"))
        return out
    pid, price = prod
    need = dict(con.execute("SELECT stock_id, quantity FROM product_components WHERE product_id=?", (pid,)).fetchall())
    ins = ("INSERT INTO orders (order_id, customer_id, product_id, quantity, channel, amount, address, created_at, "
           "delivery_slot, status, photo_approved, is_demo) VALUES (?,?,?,?, 'Walk-in', ?, 'trial', '2000-01-01 10:00', "
           "'2000-01-02 10:00', 'New', 0, 1)")
    before = snap()
    con.execute("BEGIN")
    try:
        con.execute(ins, ("FL-TEST", cust, pid, 2, price * 2))
        after = snap()
        ok = all(after[s] == before[s] - 2 * q for s, q in need.items()) and \
            all(after[s] == before[s] for s in before if s not in need)
        out.append(("Trial order of 2 bouquets reduced every recipe item by recipe x 2", ok, ""))
    finally:
        con.execute("ROLLBACK")
    out.append(("Trial order was rolled back: stock is back to the old numbers", snap() == before, ""))
    con.execute("BEGIN")
    try:
        con.execute(ins, ("FL-TEST", cust, pid, 100000, price * 100000))
        refused = False
    except sqlite3.IntegrityError:
        refused = True
    finally:
        con.execute("ROLLBACK")
    out.append(("An order with not enough stock is refused by the database", refused and snap() == before, ""))
    return out


def main():
    path = sys.argv[1] if len(sys.argv) > 1 else os.path.join(HERE, "florette.db")
    if not os.path.exists(path):
        print("Database not found: %s\nStart the server once (python3 server.py) or run python3 seed.py" % path)
        return 2
    results = run_checks(path)
    print("Florette IS database check: %s\n" % path)
    for title, ok, detail in results:
        print("  [%s] %s%s" % ("PASS" if ok else "FAIL", title, ("  (" + detail + ")") if detail else ""))
    failed = [r for r in results if not r[1]]
    print("\n%d of %d checks passed." % (len(results) - len(failed), len(results)))
    return 1 if failed else 0


if __name__ == "__main__":
    sys.exit(main())
