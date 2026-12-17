/* Florette IS staff screens for the CRM and supply chain part:
   - "Customers" tab: customer groups, order history per customer, automatic promo code (crm.py)
   - "What to order" block on the Stock tab: low-stock alert and reorder suggestion (supply.py)
   - red low-stock counter on the Stock tab link (seen on every page)
   Uses the helpers from app.js ($, esc, kzt, num, api, badge, openModal, openOrder). */
"use strict";

const GROUP_CLASS = { VIP: "g-vip", Regular: "g-regular", Sleeping: "g-sleeping", New: "g-new" };
const groupTag = (g) => '<span class="gtag ' + (GROUP_CLASS[g] || "") + '">' + esc(g) + "</span>";
let crmFilter = { group: "", q: "" };

/* ------------------------------------------------------------ Customers (CRM) */
async function renderCrm() {
  const r = await api("/crm");
  const pr = r.promo;
  view.innerHTML = "<h1>Customers (CRM)</h1>" +
    '<p class="sub">The system puts every customer into a group from their own orders: how many orders, how much money, how long ago. Nobody types the group by hand. Click a customer to see the order history.</p>' +
    '<div class="grid kpis" style="grid-template-columns:repeat(4,1fr)">' + r.groups.map((g) =>
      '<button class="card kpi gcard' + (crmFilter.group === g.name ? " on" : "") + '" data-group="' + esc(g.name) + '"><div class="label">' + groupTag(g.name) + " " + esc(g.rule) + '</div><div class="value">' + num(g.customers) + '</div><div class="hint">' + kzt(g.spent) + " spent · " + g.avg_orders + " orders each</div><div class=\"hint\" style=\"margin-top:6px\">" + esc(g.action) + "</div></button>").join("") + "</div>" +
    '<div class="note blue"><b>Automatic promo for the ' + esc(pr.group) + " group.</b> Every customer who ordered only once and did not come back for 30 days gets a personal code <b>BACK10-…</b> (" + pr.percent + "% off one order, valid " + pr.days + " days). The system makes the codes by itself. " +
    "Codes made: <b>" + num(pr.codes) + "</b> · used: <b>" + num(pr.used) + "</b> · discount given: <b>" + kzt(pr.discount_given) + "</b>.</div>" +
    '<div class="card"><div class="toolbar" style="display:flex;gap:10px;flex-wrap:wrap;margin-bottom:10px"><input id="crm-q" placeholder="Search name or phone" value="' + esc(crmFilter.q) + '" style="width:260px;max-width:100%">' +
    '<select id="crm-g" style="width:auto"><option value="">All groups</option>' + r.groups.map((g) => "<option value=\"" + esc(g.name) + "\"" + (crmFilter.group === g.name ? " selected" : "") + ">" + esc(g.name) + "</option>").join("") + "</select></div><div id=\"crm-table\"></div></div>";
  const draw = () => {
    const q = crmFilter.q.toLowerCase();
    const list = r.customers.filter((c) => (!crmFilter.group || c.customer_group === crmFilter.group) &&
      (!q || c.name.toLowerCase().includes(q) || c.phone.includes(q)));
    $("#crm-table").innerHTML = '<p class="muted small">' + list.length + " customer(s)</p>" +
      '<table><tr><th>Customer</th><th>Group</th><th class="num">Orders</th><th class="num">Spent</th><th>Last order</th><th>First channel</th><th>Promo code</th></tr>' +
      list.map((c) => '<tr class="click" data-cid="' + c.customer_id + '"><td>' + esc(c.name) + '<div class="muted small">' + esc(c.phone) + "</div></td><td>" + groupTag(c.customer_group) +
        '</td><td class="num">' + num(c.orders) + '</td><td class="num">' + kzt(c.spent) + "</td><td>" + esc(c.last_order || "-") +
        (c.days_since != null && c.days_since > 0 ? '<div class="muted small">' + c.days_since + " days before the last day of history</div>" : "") + "</td><td>" + esc(c.first_channel) + "</td><td>" +
        (c.promo_code ? "<code>" + esc(c.promo_code) + "</code>" + (c.promo_used ? ' <span class="green small">used</span>' : "") : '<span class="muted">-</span>') + "</td></tr>").join("") + "</table>";
    view.querySelectorAll("[data-cid]").forEach((tr) => tr.addEventListener("click", () => openCustomer(tr.dataset.cid)));
  };
  $("#crm-q").addEventListener("input", (e) => { crmFilter.q = e.target.value; draw(); });
  $("#crm-g").addEventListener("input", (e) => { crmFilter.group = e.target.value; renderCrm(); });
  view.querySelectorAll("[data-group]").forEach((b) => b.addEventListener("click", () => {
    crmFilter.group = crmFilter.group === b.dataset.group ? "" : b.dataset.group;
    renderCrm();
  }));
  draw();
}

async function openCustomer(id) {
  const c = await api("/crm/customers/" + id);
  const p = c.promo;
  openModal("<h2>" + esc(c.name) + " " + groupTag(c.customer_group) + "</h2>" +
    '<p class="muted">' + esc(c.phone) + " · first came from " + esc(c.first_channel) + "<br>" + num(c.orders) + " order(s) · " + kzt(c.spent) + " in total" +
    (c.favourite ? " · favourite bouquet: <b>" + esc(c.favourite) + "</b>" : "") + "</p>" +
    (p ? '<div class="note">Promo code <code>' + esc(p.code) + "</code> · " + p.discount_percent + "% off · valid until " + esc(p.valid_until.slice(0, 10)) + " · " +
      (p.used_order_id ? '<span class="green">used for ' + esc(p.used_order_id) + " (" + kzt(p.discount_kzt) + " off)</span>" : "not used yet") +
      (!p.used_order_id ? '<div class="small" style="margin-top:6px">Message to send: <i>"Hello ' + esc(c.name.split(" ")[0]) + "! We miss you at Florette. Your code " + esc(p.code) + " gives " + p.discount_percent + '% off your next bouquet."</i></div>' : "") + "</div>" : "") +
    "<h3>Order history</h3>" + (c.history.length
      ? '<table><tr><th>Order</th><th>Date</th><th>Bouquet</th><th class="num">Amount</th><th>Channel</th><th>Status</th><th>Rating</th></tr>' +
        c.history.map((h) => '<tr class="click" data-oid="' + esc(h.order_id) + '"><td>' + esc(h.order_id) + "</td><td>" + esc(h.created_at) + "</td><td>" + esc(h.bouquet) + (h.quantity > 1 ? " x" + h.quantity : "") +
          '</td><td class="num">' + kzt(h.amount) + "</td><td>" + esc(h.channel) + "</td><td>" + badge(h.status) + (h.on_time === "no" ? ' <span class="red small">late</span>' : "") + "</td><td>" + (h.rating ? "★ " + h.rating : "-") + "</td></tr>").join("") + "</table>"
      : '<p class="muted">No orders yet.</p>') +
    '<div class="actions"><button id="m-close">Close</button></div>', true);
  $("#m-close").addEventListener("click", closeModal);
  document.querySelectorAll("#modal-root [data-oid]").forEach((tr) => tr.addEventListener("click", () => openOrder(tr.dataset.oid)));
}

/* ------------------------------------------------------------ What to order (supply chain) */
async function renderReorder() {
  const box = $("#reorder");
  if (!box) return;
  const r = await api("/supply/reorder");
  box.innerHTML = '<div class="card reorder-card" style="margin-bottom:16px"><h2>What to order from suppliers</h2>' +
    '<p class="muted small">For every item the system takes the daily use from the order history (' + r.history_days + " days, orders x bouquet recipes) and the supplier's delivery time. " +
    "If the stock will not last until a new delivery arrives (minimum + daily use x delivery days), it suggests an order that brings the item back to the minimum + " + r.cover_days + " days of use (at least twice the minimum).</p>" +
    (r.items.length
      ? '<table><tr><th>Item</th><th class="num">In stock</th><th class="num">Use / day</th><th class="num">Lasts</th><th class="num">Order at</th><th>Supplier</th><th class="num">Suggested order</th><th></th></tr>' +
        r.items.map((i) => '<tr><td>' + esc(i.item_name) + (i.level === "LOW" ? ' <span class="alert-pill">LOW</span>' : "") + '</td><td class="num">' + num(i.quantity) + " " + esc(i.unit) +
          '</td><td class="num">' + (i.daily_use < 0.1 ? "&lt;0.1" : i.daily_use) + '</td><td class="num ' + (i.days_left != null && i.days_left <= i.lead_time_days ? "red" : "") + '">' + (i.days_left == null ? "-" : i.days_left + " d") +
          '</td><td class="num">' + num(i.reorder_point) + "</td><td>" + esc(i.supplier) + '<div class="muted small">delivery ' + i.lead_time_days + " day(s)</div></td>" +
          '<td class="num"><b>' + num(i.suggested_qty) + " " + esc(i.unit) + '</b><div class="muted small">' + kzt(i.suggested_cost) + "</div></td>" +
          '<td><button class="small-btn" data-recv="' + i.stock_id + '" data-qty="' + i.suggested_qty + '" data-name="' + esc(i.item_name) + '">Delivery arrived</button></td></tr>').join("") + "</table>" +
        '<p class="small" style="margin-top:8px">Total suggested purchase: <b>' + kzt(r.total_cost) + "</b></p>" +
        '<h3>Order messages by supplier</h3><div class="grid two">' + r.suppliers.map((s) =>
          '<div class="card soft"><b>' + esc(s.supplier) + '</b> <span class="muted small">· ' + esc(s.phone) + " · delivery " + s.lead_time_days + " day(s) · " + kzt(s.total) + "</span>" +
          '<p class="small" style="margin:6px 0 8px">' + esc(s.message) + '</p><button class="small-btn" data-copy="' + esc(s.message) + '">Copy message</button></div>').join("") + "</div>"
      : '<p class="green">Nothing to order now: every item will last until a new delivery arrives.</p>') + "</div>";
  box.querySelectorAll("[data-recv]").forEach((b) => b.addEventListener("click", async () => {
    try {
      const it = await post("/stock/" + b.dataset.recv + "/restock", { quantity: b.dataset.qty });
      toast(it.item_name + ": +" + b.dataset.qty + ", now " + num(it.quantity) + " " + it.unit + " in stock");
      renderStock();
    } catch (e) { toast(e.message, true); }
  }));
  box.querySelectorAll("[data-copy]").forEach((b) => b.addEventListener("click", async () => {
    try { await navigator.clipboard.writeText(b.dataset.copy); toast("Message copied. Paste it into WhatsApp."); } catch (e) { toast("Could not copy", true); }
  }));
  updateLowBadge(r.low.length);
}

/* ------------------------------------------------------------ low-stock counter on the Stock tab */
function updateLowBadge(n) {
  const a = document.querySelector('#tabs a[data-tab="stock"]');
  if (!a) return;
  let b = a.querySelector(".low-badge");
  if (!n) { if (b) b.remove(); return; }
  if (!b) { b = document.createElement("span"); b.className = "low-badge"; a.appendChild(b); }
  b.textContent = n;
  b.title = n + " stock item(s) at or below the minimum";
}
async function refreshLowBadge() {
  try { const r = await api("/stock"); updateLowBadge(r.summary.low); } catch (e) { /* server not ready */ }
}
window.addEventListener("hashchange", refreshLowBadge);
refreshLowBadge();

routes.crm = renderCrm;
if (location.hash === "#crm") route();
