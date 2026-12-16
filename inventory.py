"""Florette IS: suppliers, stock (inventory) and automatic stock reduction.

This module adds the "Suppliers" and "Stock" parts of the database:

  suppliers           who sells us flowers and packaging (20 simulated suppliers)
  stock               what we have in the shop now (21 items: flowers, greenery, packaging)
  product_components  the recipe of every bouquet: which stock items and how many of each
  stock_movements     every change of stock (initial, sale, restock): the audit trail

How the automatic reduction works (it is done by the DATABASE, not by the web page):

  1. BEFORE INSERT ON orders       -> if any item is not enough, the order is rejected
  2. AFTER  INSERT ON orders       -> writes one 'sale' row per stock item into stock_movements
  3. AFTER  INSERT ON stock_movements -> stock.quantity = stock.quantity + change

So it also works if someone inserts an order directly in DB Browser for SQLite.
stock.quantity is always equal to the sum of its movements (check_db.py verifies this).

upgrade(con) is safe to run many times: it only adds what is missing. seed.py calls it for a new
database and server.py calls it at start, so an older florette.db gets the new tables too.
All suppliers, phone numbers and stock quantities are SIMULATED for the course project.
"""
import json
import os

HERE = os.path.dirname(os.path.abspath(__file__))
TS = "strftime('%Y-%m-%d %H:%M','now','localtime')"

SCHEMA = """
CREATE TABLE IF NOT EXISTS suppliers (
  supplier_id    INTEGER PRIMARY KEY,
  name           TEXT NOT NULL UNIQUE,
  contact_person TEXT NOT NULL,
  phone          TEXT NOT NULL,
  city           TEXT NOT NULL,
  country        TEXT NOT NULL,
  supplies       TEXT NOT NULL,
  lead_time_days INTEGER NOT NULL CHECK (lead_time_days >= 0),
  created_at     TEXT NOT NULL
);
CREATE TABLE IF NOT EXISTS stock (
  stock_id     INTEGER PRIMARY KEY,
  item_name    TEXT NOT NULL UNIQUE,
  category     TEXT NOT NULL CHECK (category IN ('flower','greenery','packaging')),
  unit         TEXT NOT NULL,
  quantity     INTEGER NOT NULL DEFAULT 0 CHECK (quantity >= 0),
  min_quantity INTEGER NOT NULL DEFAULT 0 CHECK (min_quantity >= 0),
  unit_cost    INTEGER NOT NULL CHECK (unit_cost >= 0),
  supplier_id  INTEGER NOT NULL REFERENCES suppliers(supplier_id),
  updated_at   TEXT NOT NULL
);
CREATE TABLE IF NOT EXISTS product_components (
  product_id INTEGER NOT NULL REFERENCES products(product_id),
  stock_id   INTEGER NOT NULL REFERENCES stock(stock_id),
  quantity   INTEGER NOT NULL CHECK (quantity > 0),
  PRIMARY KEY (product_id, stock_id)
);
CREATE TABLE IF NOT EXISTS stock_movements (
  movement_id INTEGER PRIMARY KEY AUTOINCREMENT,
  stock_id    INTEGER NOT NULL REFERENCES stock(stock_id),
  change      INTEGER NOT NULL CHECK (change <> 0),
  reason      TEXT NOT NULL CHECK (reason IN ('initial','sale','restock','correction')),
  order_id    TEXT REFERENCES orders(order_id),
  created_at  TEXT NOT NULL
);

CREATE TRIGGER IF NOT EXISTS trg_orders_check_stock
BEFORE INSERT ON orders
WHEN EXISTS (SELECT 1 FROM product_components pc JOIN stock s ON s.stock_id = pc.stock_id
             WHERE pc.product_id = NEW.product_id AND s.quantity < pc.quantity * NEW.quantity)
BEGIN
  SELECT RAISE(ABORT, 'NOT_ENOUGH_STOCK');
END;

CREATE TRIGGER IF NOT EXISTS trg_orders_reduce_stock
AFTER INSERT ON orders
BEGIN
  INSERT INTO stock_movements (stock_id, change, reason, order_id, created_at)
  SELECT pc.stock_id, -pc.quantity * NEW.quantity, 'sale', NEW.order_id, __TS__
  FROM product_components pc WHERE pc.product_id = NEW.product_id;
END;

CREATE TRIGGER IF NOT EXISTS trg_movements_apply
AFTER INSERT ON stock_movements
BEGIN
  UPDATE stock SET quantity = quantity + NEW.change, updated_at = NEW.created_at
  WHERE stock_id = NEW.stock_id;
END;

CREATE VIEW IF NOT EXISTS v_stock AS
SELECT s.stock_id, s.item_name, s.category, s.unit, s.quantity, s.min_quantity, s.unit_cost,
       s.supplier_id, sp.name AS supplier, sp.lead_time_days, s.updated_at,
       CASE WHEN s.quantity <= s.min_quantity THEN 'LOW' ELSE 'OK' END AS level
FROM stock s JOIN suppliers sp ON sp.supplier_id = s.supplier_id;
""".replace("__TS__", TS)

# (name, contact person, city, country, what they supply, lead time in days)
SUPPLIERS = [
    ("Alatau Flora Wholesale", "Bauyrzhan Seitov", "Almaty", "Kazakhstan", "tulips, seasonal flowers", 1),
    ("Dutch Bloom Import", "Pieter de Vries", "Almaty", "Netherlands", "tulips, peonies, hydrangeas", 3),
    ("Quito Roses Ltd", "Maria Salazar", "Quito", "Ecuador", "red roses (long stem)", 5),
    ("Nairobi Stems Co", "Daniel Mwangi", "Nairobi", "Kenya", "spray roses, gypsophila", 5),
    ("Steppe Greenery", "Rustem Abdrakhmanov", "Almaty", "Kazakhstan", "eucalyptus, ruscus, greenery", 1),
    ("Tian Shan Blooms", "Gulmira Kenzhebayeva", "Almaty", "Kazakhstan", "chrysanthemums, alstroemeria", 1),
    ("Kapchagay Greenhouse", "Yerzhan Nurmagambetov", "Kapchagay", "Kazakhstan", "roses of mixed colours", 2),
    ("Shymkent Flowers Co-op", "Aizhan Tolegenova", "Shymkent", "Kazakhstan", "eustoma, gypsophila", 2),
    ("Ankara Cut Flowers", "Mehmet Yildiz", "Ankara", "Turkey", "lisianthus, eustoma", 4),
    ("Kraft & Pack Almaty", "Olga Sidorova", "Almaty", "Kazakhstan", "kraft paper and wrapping", 1),
    ("Box Studio KZ", "Madi Zhaksylykov", "Almaty", "Kazakhstan", "hat boxes, gift boxes", 3),
    ("Wicker House", "Lyazzat Omarova", "Astana", "Kazakhstan", "wicker baskets", 4),
    ("Ribbon Land", "Tatyana Kim", "Almaty", "Kazakhstan", "ribbons, bows", 2),
    ("Bishkek Peony Farm", "Aibek Toktogulov", "Bishkek", "Kyrgyzstan", "peonies (seasonal)", 3),
    ("Urumqi Floral Trade", "Li Wei", "Urumqi", "China", "hydrangeas, large-head flowers", 6),
    ("Aroma Fresh Supplies", "Natalya Volkova", "Almaty", "Kazakhstan", "flower food, preservatives", 2),
    ("Almaty Green Market", "Serik Dosmukhamedov", "Almaty", "Kazakhstan", "mixed seasonal stems", 1),
    ("Pink Petal Import", "Zhanna Akhmetova", "Almaty", "Kazakhstan", "pink and pastel roses", 3),
    ("Cellophane Plus", "Andrey Morozov", "Almaty", "Kazakhstan", "cellophane and film", 1),
    ("Sunrise Greenhouse", "Bakhyt Zhunusov", "Taldykorgan", "Kazakhstan", "chrysanthemums, autumn flowers", 2),
]

# (item, category, unit, start quantity, minimum level, cost per unit in KZT, supplier number)
STOCK = [
    ("Tulip", "flower", "stem", 320, 80, 450, 1),
    ("Red rose", "flower", "stem", 480, 100, 700, 3),
    ("Pink rose", "flower", "stem", 180, 50, 680, 18),
    ("Rose (assorted colours)", "flower", "stem", 140, 40, 650, 7),
    ("Spray rose", "flower", "stem", 120, 30, 550, 4),
    ("Peony", "flower", "stem", 60, 30, 1800, 14),
    ("Hydrangea", "flower", "stem", 24, 15, 2500, 15),
    ("Eustoma", "flower", "stem", 120, 40, 600, 8),
    ("Alstroemeria", "flower", "stem", 90, 30, 350, 6),
    ("Chrysanthemum", "flower", "stem", 80, 30, 300, 20),
    ("Lisianthus", "flower", "stem", 90, 30, 750, 9),
    ("Gypsophila", "flower", "stem", 110, 40, 300, 4),
    ("Eucalyptus", "greenery", "sprig", 60, 20, 250, 5),
    ("Greenery", "greenery", "sprig", 100, 30, 150, 5),
    ("Mixed seasonal stems", "flower", "stem", 160, 80, 400, 17),
    ("Kraft wrap", "packaging", "pcs", 60, 20, 200, 10),
    ("Hat box", "packaging", "pcs", 6, 4, 4500, 11),
    ("Wicker basket", "packaging", "pcs", 3, 3, 5500, 12),
    ("Ribbon", "packaging", "pcs", 150, 40, 120, 13),
    ("Cellophane wrap", "packaging", "pcs", 120, 40, 100, 19),
    ("Flower food sachet", "packaging", "pcs", 200, 50, 30, 16),
]

# Recipe of every bouquet (stems follow the catalog composition text).
# Assumption made by us: greenery sprigs, 1 ribbon and 1 flower food sachet per bouquet,
# and cellophane for bouquets that are not in kraft paper, a hat box or a basket.
RECIPES = {
    "Mini Tulips 5": {"Tulip": 5, "Kraft wrap": 1, "Ribbon": 1, "Flower food sachet": 1},
    "Spring Tulips 15": {"Tulip": 15, "Eucalyptus": 3, "Cellophane wrap": 1, "Ribbon": 1, "Flower food sachet": 1},
    "Red Roses 11": {"Red rose": 11, "Greenery": 3, "Cellophane wrap": 1, "Ribbon": 1, "Flower food sachet": 1},
    "Pink Roses 15": {"Pink rose": 15, "Greenery": 3, "Cellophane wrap": 1, "Ribbon": 1, "Flower food sachet": 1},
    "Mixed Seasonal 16": {"Rose (assorted colours)": 7, "Alstroemeria": 5, "Chrysanthemum": 4, "Greenery": 3,
                          "Cellophane wrap": 1, "Ribbon": 1, "Flower food sachet": 1},
    "Peony Dream 9": {"Peony": 9, "Eucalyptus": 3, "Cellophane wrap": 1, "Ribbon": 1, "Flower food sachet": 1},
    "Hydrangea Eustoma 12": {"Hydrangea": 3, "Eustoma": 9, "Greenery": 3, "Cellophane wrap": 1, "Ribbon": 1,
                             "Flower food sachet": 1},
    "Red Roses 25": {"Red rose": 25, "Greenery": 5, "Cellophane wrap": 1, "Ribbon": 1, "Flower food sachet": 1},
    "Pastel Garden 31": {"Rose (assorted colours)": 10, "Spray rose": 8, "Lisianthus": 6, "Gypsophila": 7,
                         "Cellophane wrap": 1, "Ribbon": 1, "Flower food sachet": 1},
    "Red Roses 51": {"Red rose": 51, "Greenery": 7, "Cellophane wrap": 1, "Ribbon": 1, "Flower food sachet": 1},
    "Luxury Flower Box 35": {"Rose (assorted colours)": 15, "Peony": 9, "Lisianthus": 11, "Hat box": 1, "Ribbon": 1,
                             "Flower food sachet": 1},
    "Grand Basket 75": {"Mixed seasonal stems": 75, "Wicker basket": 1, "Ribbon": 1, "Flower food sachet": 1},
    "Mini Roses 7": {"Pink rose": 7, "Greenery": 2, "Cellophane wrap": 1, "Ribbon": 1, "Flower food sachet": 1},
    "Gypsophila Cloud 25": {"Gypsophila": 25, "Kraft wrap": 1, "Ribbon": 1, "Flower food sachet": 1},
    "Eustoma Delight 15": {"Eustoma": 15, "Greenery": 3, "Cellophane wrap": 1, "Ribbon": 1, "Flower food sachet": 1},
    "Tulip Mix 25": {"Tulip": 25, "Eucalyptus": 4, "Cellophane wrap": 1, "Ribbon": 1, "Flower food sachet": 1},
    "Peony Mini 5": {"Peony": 5, "Eucalyptus": 2, "Cellophane wrap": 1, "Ribbon": 1, "Flower food sachet": 1},
    "Autumn Duo 20": {"Alstroemeria": 10, "Chrysanthemum": 10, "Greenery": 3, "Cellophane wrap": 1, "Ribbon": 1,
                      "Flower food sachet": 1},
    "Spray Rose Garden 21": {"Spray rose": 15, "Gypsophila": 6, "Cellophane wrap": 1, "Ribbon": 1,
                             "Flower food sachet": 1},
    "Hydrangea Classic 5": {"Hydrangea": 5, "Greenery": 3, "Cellophane wrap": 1, "Ribbon": 1, "Flower food sachet": 1},
}


def _now(con):
    return con.execute("SELECT " + TS).fetchone()[0]


def upgrade(con):
    """Create the inventory tables and fill them. Safe to call again and again."""
    con.executescript(SCHEMA)
    now = _now(con)

    # 1. bouquets from the catalog file that are not in the products table yet
    with open(os.path.join(HERE, "data", "catalog_seed.json"), encoding="utf-8") as fh:
        catalog = json.load(fh)
    have = {r[0] for r in con.execute("SELECT name FROM products")}
    for row in catalog:
        if row[0] not in have:
            con.execute("INSERT INTO products (name, composition, stems, price, photo_link) VALUES (?,?,?,?,?)", row)

    # 2. suppliers
    if con.execute("SELECT COUNT(*) FROM suppliers").fetchone()[0] == 0:
        for i, (nm, who, city, country, sup, lead) in enumerate(SUPPLIERS, 1):
            con.execute("INSERT INTO suppliers VALUES (?,?,?,?,?,?,?,?,?)",
                        (i, nm, who, "+7701000%04d" % (i * 11), city, country, sup, lead, now))

    # 3. stock: the row starts at 0 and the 'initial' movement (trigger) brings it to the start quantity
    if con.execute("SELECT COUNT(*) FROM stock").fetchone()[0] == 0:
        for i, (nm, cat, unit, qty, mn, cost, sup) in enumerate(STOCK, 1):
            con.execute("INSERT INTO stock VALUES (?,?,?,?,0,?,?,?,?)", (i, nm, cat, unit, mn, cost, sup, now))
            con.execute("INSERT INTO stock_movements (stock_id, change, reason, order_id, created_at) VALUES (?,?,?,NULL,?)",
                        (i, qty, "initial", now))

    # 4. recipes
    sid = {r[1]: r[0] for r in con.execute("SELECT stock_id, item_name FROM stock")}
    pid = {r[1]: r[0] for r in con.execute("SELECT product_id, name FROM products")}
    for pname, parts in RECIPES.items():
        for item, q in parts.items():
            con.execute("INSERT OR IGNORE INTO product_components VALUES (?,?,?)", (pid[pname], sid[item], q))
    con.commit()
