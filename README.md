# Florette IS: prototype (Endterm, Part 3 and Part 4)

A small web system for **Florette**, a flower shop in the Turksib market, Almaty.
It shows the core process from Part 2 (order → payment → making → photo approval → courier → delivery),
a dashboard with KPIs, SQL analysis, and an AI review analysis.

All historical orders, customers and phone numbers are **simulated** (fixed random seed). They are not real Florette sales.

## How to run (Mac or Windows)

You need only Python 3.8 or newer. There is nothing to install.

```
python3 server.py
```

Open http://127.0.0.1:8081 in the browser. Stop with Ctrl+C.
On Windows use `python server.py`. On the first start the database `florette.db` is created automatically.
To reset all data (for example before the demo), delete `florette.db` and `uploads/*` files and start again, or run `python3 seed.py`.

## Login and roles

The staff site (`/`) now asks for a login. Three roles:

| Role | Login | What it can open |
|---|---|---|
| Customer | phone + password (page `/static/customer.html`) | catalog, cart, own orders |
| Staff | `staff` / `staff123` | Orders, Catalog, Stock |
| Manager | `manager` / `manager123` | everything: Dashboard, Customers, SQL analysis, Review AI |

The server also checks the role: Staff gets 403 on manager pages. On the hosting set `STAFF_PASSWORD` and `MANAGER_PASSWORD` to change the demo passwords.

## What is inside

The final report is in the report folder: [Word](report/Florette_Endterm_Report.docx) and [PDF](report/Florette_Endterm_Report.pdf).

| Tab | What it does |
|---|---|
| Dashboard | 6 KPIs, revenue by channel, deliveries per day, open orders, 2 decision tools |
| Orders | order register, new order form, 6 status steps, photo approval, time stamps, late flag |
| Catalog | 12 bouquets with fixed stems and price |
| SQL analysis | 6 business questions with SQL, live results, own SELECT box |
| Review AI | sentiment and topic analysis of 22 public 2GIS reviews, test on 41 reviews of another shop |

Features that work live (for the demo):
1. **Order intake**: create an order, the system gives a number (FL-0124) and takes the price from the catalog.
2. **Status and time stamps**: buttons move the order through New, Paid, Being made, Photo approved, Picked up, Delivered. Orders awaiting pickup show a warning in Orders and Dashboard during the last 30 minutes before the delivery slot. Late orders turn red.
3. **Photo approval rule**: the courier cannot take the order until a photo is attached and approved.

## Files

- `server.py`: web server and API (Python standard library only)
- `seed.py`: creates `florette.db` with 120 simulated orders, 82 customers, 12 bouquets, 22 reviews
- `sentiment.py`: review analysis (rule-based, Russian / Kazakh / English word lists) and the fair test
- `queries.sql`: the 6 SQL queries
- `data/orders_dataset.csv`, `data/catalog.csv`, `data/customers.csv`: the dataset (120 orders)
- `data/reviews.json`: the 22 Florette reviews with our manual labels; `data/test_reviews.json`: 41 reviews of another shop used as a test
- `static/`: the web pages (HTML, CSS, JavaScript)

## SQL without the website

Open `florette.db` in DB Browser for SQLite (free), open `queries.sql` and run the queries.

## Limits

Statuses are set by staff (no courier app), there is no WhatsApp or Kaspi connection, no stock or freshness tracking.
These parts are in the full system design in Part 2.
