# Florette IS: final exam project

One working information system for **Florette**, a flower shop in the Turksib market, Almaty.
ERP, supply chain, CRM, e-commerce, BI and AI all use **one shared SQLite database** (`florette.db`):
data entered in one part shows up in the others.

All orders, customers, phone numbers and reviews are **simulated or anonymous** (fixed random seed). They are not real Florette data.

## 1. How to open it

You need only **Python 3.8 or newer**. There is nothing to install.

```
python3 server.py
```

On Windows use `python server.py`. The first start creates the database and the 20 promo codes automatically.

| Open this address | For whom |
|---|---|
| http://127.0.0.1:8081/static/customer.html | **Customer shop** (works on a phone) |
| http://127.0.0.1:8081/ | **Staff and manager site** (login required) |

Stop the server with `Ctrl+C`.

**Open it on a phone (same Wi-Fi as the laptop):** start with `HOST=0.0.0.0 python3 server.py` (Windows: `set HOST=0.0.0.0` first), then open `http://<laptop-IP>:8081/static/customer.html` on the phone.

**Prepare the demo (once, with the server stopped):** `python3 demo_setup.py` gives one Sleeping customer a login (`+77083262705` / `demo1234`) so the CRM promo can be shown in the shop. Then start the server.

**Reset all data before the demo:** stop the server, delete `florette.db` and the files in `uploads/`, run `python3 demo_setup.py`, start again.

## 2. Three roles and demo logins

| Role | Login | Screens it can open |
|---|---|---|
| **Customer** (user) | Register in the shop with name, phone and a password of at least 8 characters, or log in with phone + password | Catalog with search and filters, cart, checkout, test payment, order tracking, **bouquet photo approval**, personal promo code, chat assistant |
| **Staff** | `staff` / `staff123` | **Orders** (process them through all statuses, attach the photo), **Catalog**, **Stock** (restock, low-stock alert, reorder suggestion) |
| **Manager** | `manager` / `manager123` | Everything staff can open **plus** **Dashboard**, **Customers (CRM)**, **SQL analysis**, **AI Forecast**, **Review AI** |

The roles are enforced **on the server**, not only by hiding buttons:

| Request | No login | Customer | Staff | Manager |
|---|---|---|---|---|
| Dashboard, CRM, SQL, reviews | 401 | 401 | **403** | 200 |
| Orders, stock, restock, reorder list | 401 | 401 | 200 | 200 |
| Shop, cart, create order, test payment | allowed | allowed | allowed | allowed |

To change the demo passwords on a hosting service, set the environment variables `STAFF_PASSWORD` and `MANAGER_PASSWORD`.

## 3. Where each exam requirement is

| Part of the system | Where to see it | What it does |
|---|---|---|
| **Core data and ERP** | Staff site → Stock, Orders. Tables: `customers`, `products`, `suppliers`, `stock`, `orders`, `product_components`, `stock_movements` | A new order takes the flowers and packaging from stock automatically (database triggers) and adds to sales totals. An order that stock cannot cover is refused. |
| **Main business process** | Staff site → Orders | Order → Paid → Being made → Photo approved → Picked up → Delivered. Every step has a time stamp. The florist attaches a photo of the bouquet and **the customer approves it in the shop** (or asks to remake it with a comment). The courier cannot take the order before the photo is approved. For phone / Instagram customers without a shop account, staff confirm the approval for them. Late orders turn red. |
| **Supply chain** | Staff site → Stock | Low-stock alert, **reorder suggestion** (quantity, cost, message grouped by supplier) and a supplier list with delivery days (1 to 6 days). A restock button adds delivered goods to stock. |
| **CRM** | Manager → Customers | Groups VIP / Regular / Sleeping / New calculated from orders, order history per customer, and an **automatic promo** `BACK10-<id>` (10% off, 30 days, one use) for the Sleeping group. |
| **Customer screens** | `/static/customer.html` | Browse 20 bouquets, each with its own photo; **search and filters** by price, flower and colour; sorting; cart, checkout with promo code, **test payment** (no real money); **visual order tracking** (6 steps with times, updates every 15 seconds) with **photo approval**; my account. **KZ / RU / EN** switch (bouquet names and the chat assistant too). Works on a phone. |
| **Dashboard** | Manager → Dashboard | KPI cards from the live database (delivered orders, revenue, average order, on-time %, late orders, average delivery minutes, repeat customers, rating), revenue by channel, top bouquets, open orders, low-stock list, and a **"Decisions this dashboard supports"** section with two what-if tools (couriers per peak day, flowers to buy before a holiday). |
| **AI features** | Customer shop → chat assistant; Manager → AI Forecast, Review AI | (1) Chat assistant finds bouquets from a free-text request in Russian, Kazakh or English (budget, flower, colour, occasion). (2) Review AI: sentiment and topic analysis of 22 Florette reviews, tested on 41 reviews of another shop. Rule-based, no internet or API key needed. |
| **Users and roles** | Login screens | 3 roles: customer, staff, manager (see section 2). |

## 4. How to test it (about 5 minutes)

**A. The full story**

1. Open the shop, **Register** a customer, choose *Luxury Flower Box 35* (48,000 ₸), quantity 2, address, time slot, and place the order. The order number appears (for example `FL-0124`).
2. Click **Test payment** for that order: the status becomes *Paid*.
3. Log in to the staff site as `staff`. In **Stock**, *Hat box* is now **LOW** (6 → 4) and appears in the reorder suggestion with supplier *Box Studio KZ* (3 days).
4. In **Orders**, open the order and move it to *Being made*. Attach a JPG from `static/img`. In the shop, **Track order** now shows the photo: press **Approve photo** (or *Ask to remake*). The order becomes *Photo approved*; staff can now mark *Picked up* and *Delivered*. The courier step is refused before the customer approves.
5. Log in as `manager`: **Dashboard** shows the new order in *open orders* and the new low-stock item; after delivery the order count and revenue change.

**B. Roles**

6. Log in as `staff`: the tabs are only Orders, Catalog, Stock. Opening `/api/dashboard` with the staff token returns **403**.

**C. CRM and AI**

7. Manager → **Customers**: the Sleeping group has 20 customers, each with a promo code. In the shop log in as `+77083262705` / `demo1234` (after `demo_setup.py`): **My account** shows the personal code `BACK10-0001`. Click *Use at checkout*: the price drops by 10% (21,000 → 18,900 ₸ for *Pink Roses 15*) and the code cannot be used a second time.
8. In the shop chat type: `розовые розы до 25000 на день рождения`. The assistant returns matching bouquets.

**D. Automatic tests** (they use a temporary database; your `florette.db` is never touched)

```
python3 test_system.py     # 46 checks: ERP, stock triggers, order statuses, restart persistence
python3 test_crm.py        # 22 checks: CRM groups, promo, supply chain
python3 test_shop.py       # 27 checks: photo approval by the customer, shop accounts, 20 unique photos, KZ/RU/EN texts, chat languages
python3 test_bi_ai.py      # dashboard, AI forecast, chat assistant
python3 check_db.py        # database consistency checks
```

## 5. Data (made-up, anonymous)

| Table | Records |
|---|---|
| orders | 120 historical + 3 demo |
| customers | 85 |
| products (bouquets) | 20, each with a fixed recipe in `product_components` (104 rows) |
| stock items | 21 |
| suppliers | 20 |
| status log | 726 |
| reviews | 22 |
| promo codes | 20 (created automatically) |

Files: `seed.py` builds the database, `data/*.csv` and `data/*.json` hold the same data for inspection, `queries.sql` has the 6 SQL analysis queries.

## 6. Project files

| File | Purpose |
|---|---|
| `server.py` | Web server, API, login and roles (Python standard library only) |
| `inventory.py` | Stock, suppliers, recipes and the triggers that reduce stock |
| `supply.py` | Low-stock alert and reorder suggestion |
| `crm.py` | Customer groups, order history, automatic promo |
| `chatbot.py` | Chat assistant (AI feature 1) |
| `sentiment.py` | Review analysis (AI feature 2) |
| `seed.py`, `check_db.py`, `demo_setup.py` | Database creation, checks, demo login for the promo story |
| `test_system.py`, `test_crm.py`, `test_shop.py`, `test_bi_ai.py` | Automated tests |
| `static/i18n.js` | Shop texts in Kazakh, Russian and English |
| `static/staff-i18n.js` | KZ / RU / EN for the staff and manager panel (switch in the top right corner) |
| `product_i18n.py` | Bouquet names and compositions in Russian and Kazakh (shop and chat) |
| `static/img/p1.jpg … p20.jpg` | One photo per bouquet (sources and licenses in `static/img/CREDITS.md`) |
| `static/` | Web pages: `index.html` (staff and manager), `customer.html` (shop) |
| `report/`, `defense/` | Earlier endterm report and defense guide |
| `TEAM.md` | Who did what |

## 7. Limits

Statuses are set by staff (no courier app). Payment is a **test mode** button, there is no Kaspi or WhatsApp connection. The AI features are rule-based, not a trained model. Roles use simple demo accounts: a real launch needs HTTPS and individual staff accounts. A customer who ordered before by phone can create a shop account with the same number; a real launch should confirm the number with an SMS code.
