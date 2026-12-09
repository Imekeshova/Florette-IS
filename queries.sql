-- Florette IS: 6 SQL queries (SQLite). Run them in DB Browser for SQLite on florette.db,
-- or on the SQL analysis page of the website. Historical data is simulated.

-- Q1. What share of deliveries is late?
-- Part 1 problem: late delivery. How big is it in our data?
SELECT COUNT(*) AS delivered_orders,
       SUM(CASE WHEN on_time = 'no' THEN 1 ELSE 0 END) AS late_orders,
       ROUND(100.0 * SUM(CASE WHEN on_time = 'no' THEN 1 ELSE 0 END) / COUNT(*), 1) AS late_percent
FROM v_orders
WHERE status = 'Delivered' AND is_demo = 0;

-- Q2. Which sales channel brings the most revenue?
-- Where should the shop put its effort: Instagram, WhatsApp, TikTok or the shop itself?
SELECT channel,
       COUNT(*) AS orders,
       SUM(amount) AS revenue_kzt,
       ROUND(100.0 * SUM(amount) / (SELECT SUM(amount) FROM orders WHERE is_demo = 0), 1) AS share_percent
FROM orders
WHERE is_demo = 0
GROUP BY channel
ORDER BY revenue_kzt DESC;

-- Q3. Which 5 bouquets sell best? (JOIN with the catalog)
-- What should the florists keep in stock? Stems come from the catalog table.
SELECT p.name AS bouquet,
       SUM(o.quantity) AS units_sold,
       SUM(o.quantity * p.stems) AS stems_needed,
       SUM(o.amount) AS revenue_kzt
FROM orders o
JOIN products p ON p.product_id = o.product_id
WHERE o.is_demo = 0
GROUP BY p.product_id
ORDER BY units_sold DESC
LIMIT 5;

-- Q4. How many customers order again?
-- Customer intimacy strategy (Part 1): do customers come back? Customers are matched by phone number.
SELECT COUNT(*) AS customers,
       SUM(CASE WHEN n >= 2 THEN 1 ELSE 0 END) AS repeat_customers,
       ROUND(100.0 * SUM(CASE WHEN n >= 2 THEN 1 ELSE 0 END) / COUNT(*), 1) AS repeat_percent
FROM (SELECT c.phone, COUNT(*) AS n
      FROM orders o JOIN customers c ON c.customer_id = o.customer_id
      WHERE o.is_demo = 0
      GROUP BY c.phone);

-- Q5. On which weekdays are the most deliveries?
-- How should courier shifts be planned during the week?
SELECT CASE strftime('%w', delivery_slot)
         WHEN '1' THEN 'Mon' WHEN '2' THEN 'Tue' WHEN '3' THEN 'Wed' WHEN '4' THEN 'Thu'
         WHEN '5' THEN 'Fri' WHEN '6' THEN 'Sat' ELSE 'Sun' END AS weekday,
       COUNT(*) AS orders
FROM orders
WHERE is_demo = 0
GROUP BY strftime('%w', delivery_slot)
ORDER BY (CAST(strftime('%w', delivery_slot) AS INTEGER) + 6) % 7;

-- Q6. Are deliveries later on holiday days?
-- Supports decision 1 (couriers). Holiday period = 13-15 Feb and 6-8 Mar.
SELECT CASE WHEN date(delivery_slot) IN ('2026-02-13','2026-02-14','2026-02-15',
                                 '2026-03-06','2026-03-07','2026-03-08')
            THEN 'Holiday period' ELSE 'Normal days' END AS day_type,
       COUNT(*) AS orders,
       SUM(CASE WHEN on_time = 'no' THEN 1 ELSE 0 END) AS late_orders,
       ROUND(100.0 * SUM(CASE WHEN on_time = 'no' THEN 1 ELSE 0 END) / COUNT(*), 1) AS late_percent
FROM v_orders
WHERE status = 'Delivered' AND is_demo = 0
GROUP BY day_type;
