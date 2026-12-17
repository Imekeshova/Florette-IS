/* Florette IS front end: plain JavaScript, no libraries. */
"use strict";

const $ = (sel, root) => (root || document).querySelector(sel);
const view = $("#view");
const STATUS_CLASS = { "New": "b-New", "Paid": "b-Paid", "Being made": "b-Being", "Photo approved": "b-Photo", "Picked up": "b-Picked", "Delivered": "b-Delivered" };
const THEME_NAMES = { photo_mismatch: "Photo does not match", freshness: "Freshness", delivery_timing: "Delivery time", service: "Service / communication", order_content: "Order content (quantity, extras)", price_payment: "Price / payment", atmosphere: "Shop atmosphere" };

function esc(s) {
  return String(s == null ? "" : s).replace(/[&<>"']/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[c]));
}
const kzt = (n) => (n == null ? "-" : Number(n).toLocaleString("en-US") + " ₸");
const num = (n) => (n == null ? "-" : Number(n).toLocaleString("en-US"));

/* ------------------------------------------------------------ staff login (roles: staff / manager) */
const TOKEN_KEY = "florette_staff_token";
const ROLE_TABS = { staff: ["orders", "catalog", "stock"], manager: ["home", "dashboard", "orders", "catalog", "crm", "stock", "sql", "ai", "reviews"] };
let currentUser = null;

async function api(path, opts) {
  opts = opts || {};
  const token = sessionStorage.getItem(TOKEN_KEY);
  if (token) opts.headers = Object.assign({ Authorization: "Bearer " + token }, opts.headers || {});
  let res, data;
  try {
    res = await fetch("/api" + path, opts);
    data = await res.json();
  } catch (e) {
    throw new Error("The server is starting. Please wait a minute and try again.");
  }
  if (res.status === 401 && path !== "/staff/login") { sessionStorage.removeItem(TOKEN_KEY); currentUser = null; showLogin(data.error); }
  if (!res.ok) throw new Error(data.error || "Request failed");
  return data;
}
function post(path, body) {
  return api(path, { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify(body || {}) });
}
let toastTimer;
function toast(msg, isErr) {
  const t = $("#toast");
  t.textContent = msg;
  t.className = "toast" + (isErr ? " err" : "");
  t.hidden = false;
  clearTimeout(toastTimer);
  toastTimer = setTimeout(() => { t.hidden = true; }, 3800);
}
function badge(status) {
  return '<span class="badge ' + (STATUS_CLASS[status] || "") + '">' + esc(status) + "</span>";
}
function pickupHint(order) {
  if (order.status === "Picked up" || order.status === "Delivered" || order.overdue) return "";
  return ' <span class="red small" data-pickup-slot="' + esc(order.delivery_slot) + '"></span>';
}
function refreshPickupHints() {
  document.querySelectorAll("[data-pickup-slot]").forEach((hint) => {
    const minutes = Math.ceil((new Date(hint.dataset.pickupSlot.replace(" ", "T")).getTime() - Date.now()) / 60000);
    const label = minutes < 0 ? "Overdue · awaiting pickup" : minutes <= 30 ? "Due in " + minutes + " min · awaiting pickup" : "";
    if (hint.textContent !== label) hint.textContent = label;
  });
}
window.setInterval(refreshPickupHints, 10000);
function closeModal() { $("#modal-root").innerHTML = ""; }
function openModal(html, wide) {
  $("#modal-root").innerHTML = '<div class="overlay" id="overlay"><div class="modal' + (wide ? " wide" : "") + '">' + html + "</div></div>";
  $("#overlay").addEventListener("mousedown", (e) => { if (e.target.id === "overlay") closeModal(); });
}

// every catalog bouquet has its own photo p<id>.jpg (see static/img/CREDITS.md)
function bqImg(id) { return id >= 1 && id <= 20 ? "/static/img/p" + id + ".jpg" : "/static/img/bq" + (((id - 1) % 10) + 1) + ".jpg"; }

/* ------------------------------------------------------------ router */
function showLogin(message) {
  const root = $("#login-root");
  if (root.firstChild) { if (message) $("#login-err").textContent = message; return; }
  root.innerHTML = '<div class="overlay"><div class="modal" style="max-width:420px"><h2>Florette staff login</h2>' +
    '<p class="muted small">Log in as <b>Staff</b> (orders, catalog, stock) or as <b>Manager</b> (everything, including the dashboard).</p>' +
    '<div style="display:flex;flex-direction:column;gap:10px;margin-top:12px"><input id="login-user" placeholder="Username" autocomplete="username"><input id="login-pass" type="password" placeholder="Password" autocomplete="current-password">' +
    '<div class="red small" id="login-err">' + esc(message || "") + '</div></div>' +
    '<div class="actions" style="justify-content:space-between"><span class="muted small">Demo: staff / staff123<br>manager / manager123</span><button class="primary" id="login-go">Log in</button></div>' +
    '<p class="small" style="margin:14px 0 0;text-align:center"><a href="/static/customer.html">Are you a customer? Open the shop →</a></p></div></div>';
  const go = async () => {
    try {
      const r = await post("/staff/login", { username: $("#login-user").value, password: $("#login-pass").value });
      sessionStorage.setItem(TOKEN_KEY, r.token);
      root.innerHTML = "";
      startApp();
    } catch (e) { $("#login-err").textContent = e.message; }
  };
  $("#login-go").addEventListener("click", go);
  $("#login-pass").addEventListener("keydown", (e) => { if (e.key === "Enter") go(); });
  $("#login-user").focus();
}

function applyRole(user) {
  currentUser = user;
  const allowed = ROLE_TABS[user.role] || [];
  document.querySelectorAll("#tabs a").forEach((a) => { a.style.display = allowed.includes(a.dataset.tab) ? "" : "none"; });
  const who = $("#who");
  who.innerHTML = esc(user.name) + " · " + esc(user.role) + ' · <a href="#" id="logout" style="color:inherit">Log out</a>';
  $("#logout").addEventListener("click", async (e) => {
    e.preventDefault();
    try { await post("/staff/logout"); } catch (err) { /* already logged out */ }
    sessionStorage.removeItem(TOKEN_KEY);
    location.hash = "";
    location.reload();
  });
}

async function startApp() {
  try {
    const me = await fetch("/api/staff/me", { headers: { Authorization: "Bearer " + (sessionStorage.getItem(TOKEN_KEY) || "") } });
    if (!me.ok) return showLogin();
    applyRole((await me.json()).user);
  } catch (e) { return showLogin(); }
  if (typeof refreshLowBadge === "function") refreshLowBadge();
  route();
}

const routes = { home: renderHome, dashboard: renderDashboard, orders: renderOrders, catalog: renderCatalog, stock: renderStock, sql: renderSql, ai: renderForecast, reviews: renderReviews };
function route() {
  if (!currentUser) return;  // wait for login
  const allowed = ROLE_TABS[currentUser.role] || [];
  let name = (location.hash || "#home").slice(1);
  if (!allowed.includes(name)) { name = allowed[0]; if (location.hash !== "#" + name) { location.hash = "#" + name; return; } }
  const fn = routes[name] || renderHome;
  document.body.dataset.page = routes[name] ? name : "home";
  document.querySelectorAll("#tabs a").forEach((a) => a.classList.toggle("on", a.dataset.tab === name));
  closeModal();
  const tip = document.getElementById("svg-tip");
  if (tip) tip.hidden = true;
  view.innerHTML = '<p class="muted">Loading...</p>';
  fn().catch((e) => { view.innerHTML = '<div class="note rose">Could not load this page: ' + esc(e.message) + "</div>"; });
}
window.addEventListener("hashchange", route);

function bindSvgTips(root) {
  let tip = document.getElementById("svg-tip");
  if (!tip) {
    tip = document.createElement("div");
    tip.id = "svg-tip";
    tip.className = "svg-tip";
    tip.hidden = true;
    document.body.appendChild(tip);
  }
  root.querySelectorAll("[data-tip]").forEach((el) => {
    el.addEventListener("mousemove", (e) => {
      tip.textContent = el.getAttribute("data-tip");
      tip.hidden = false;
      const x = Math.min(window.innerWidth - 270, e.clientX + 14);
      const y = Math.max(10, e.clientY - 42);
      tip.style.left = x + "px";
      tip.style.top = y + "px";
    });
    el.addEventListener("mouseleave", () => { tip.hidden = true; });
  });
}

/* ------------------------------------------------------------ dashboard */
function barList(items, labelKey, valKey, fmt, cls) {
  const max = Math.max.apply(null, items.map((i) => i[valKey]).concat([1]));
  return items.map((i) =>
    '<div class="bar-row"><div>' + esc(i[labelKey]) + '</div><div class="bar"><i class="' + (cls || "") + '" style="width:' + (100 * i[valKey] / max).toFixed(1) + '%"></i></div><div class="num">' + fmt(i[valKey]) + "</div></div>"
  ).join("");
}

function daysChart(daily, peaks) {
  const w = 1100, h = 190, pad = 22;
  const start = new Date(daily[0].day + "T00:00:00"), end = new Date(daily[daily.length - 1].day + "T00:00:00");
  const n = Math.round((end - start) / 86400000) + 1;
  const map = {};
  daily.forEach((d) => { map[d.day] = d; });
  const max = Math.max.apply(null, daily.map((d) => d.orders));
  const bw = (w - pad * 2) / n;
  let svg = "";
  for (let i = 0; i < n; i++) {
    const d = new Date(start.getTime() + i * 86400000);
    const key = d.toISOString().slice(0, 10);
    const row = map[key];
    const x = pad + i * bw;
    if (!row) continue;
    const bh = (h - 50) * row.orders / max;
    const lateH = (h - 50) * row.late / max;
    const peak = peaks.indexOf(key) >= 0;
    const tip = key + ": " + row.orders + " orders, " + row.late + " late";
    svg += '<rect x="' + (x + 1).toFixed(1) + '" y="' + (h - 24 - bh).toFixed(1) + '" width="' + (bw - 2).toFixed(1) + '" height="' + bh.toFixed(1) + '" rx="2" fill="' + (peak ? "#EBA9B8" : "#A8B58A") + '" data-tip="' + esc(tip) + '"><title>' + tip + "</title></rect>";
    if (row.late) svg += '<rect x="' + (x + 1).toFixed(1) + '" y="' + (h - 24 - lateH).toFixed(1) + '" width="' + (bw - 2).toFixed(1) + '" height="' + lateH.toFixed(1) + '" rx="2" fill="#8E4A55" opacity=".85" data-tip="' + esc(tip) + '"/>';
    if (row.orders >= 12) svg += '<text x="' + (x + bw / 2).toFixed(1) + '" y="' + (h - 28 - bh).toFixed(1) + '" font-size="11" text-anchor="middle" fill="#555">' + row.orders + "</text>";
    if (key === "2026-02-14" || key === "2026-03-08") svg += '<text x="' + (x + bw / 2).toFixed(1) + '" y="' + (h - 8) + '" font-size="11" text-anchor="middle" fill="#8d2e40">' + (key === "2026-02-14" ? "14 Feb" : "8 Mar") + "</text>";
  }
  [["2026-01-15", "Jan"], ["2026-02-01", "Feb"], ["2026-03-01", "Mar"]].forEach((m) => {
    const i = Math.round((new Date(m[0] + "T00:00:00") - start) / 86400000);
    if (i >= 0 && i < n) svg += '<text x="' + (pad + i * bw).toFixed(1) + '" y="12" font-size="11" fill="#777">' + m[1] + "</text>";
  });
  return '<svg class="chart-days" viewBox="0 0 ' + w + " " + h + '" preserveAspectRatio="none">' + svg + "</svg>";
}

/* small animated helpers */
function sparkline(values, color) {
  const v = values.filter((x) => x != null);
  if (v.length < 2) return "";
  const w = 120, h = 34, min = Math.min.apply(null, v), max = Math.max.apply(null, v), span = (max - min) || 1;
  const pts = v.map((x, i) => [(i / (v.length - 1)) * w, h - 3 - ((x - min) / span) * (h - 8)]);
  const line = pts.map((p) => p[0].toFixed(1) + "," + p[1].toFixed(1)).join(" ");
  return '<svg class="spark" viewBox="0 0 ' + w + " " + h + '" preserveAspectRatio="none"><polyline points="0,' + h + " " + line + " " + w + "," + h + '" fill="' + color + '" opacity=".16" stroke="none"/><polyline class="draw" points="' + line + '" fill="none" stroke="' + color + '" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"/></svg>';
}
function weeklyChart(weekly, metric) {
  if (!weekly.length) return '<p class="muted">No data for this period.</p>';
  const isOrders = metric === "orders";
  const valOf = (x) => Number(isOrders ? x.orders : x.revenue) || 0;
  const w = 1100, h = 220, padL = 60, padB = 28, padT = 16;
  const max = Math.max.apply(null, weekly.map(valOf).concat([1])) * 1.15;
  const step = weekly.length > 1 ? (w - padL - 22) / (weekly.length - 1) : 0;
  const pts = weekly.map((x, i) => [padL + i * step, padT + (h - padT - padB) * (1 - valOf(x) / max)]);
  const line = pts.map((p) => p[0].toFixed(1) + "," + p[1].toFixed(1)).join(" ");
  let svg = '<defs><linearGradient id="wg" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#B46A72" stop-opacity=".35"/><stop offset="1" stop-color="#B46A72" stop-opacity="0"/></linearGradient></defs>';
  for (let g = 0; g <= 3; g++) {
    const y = padT + (h - padT - padB) * g / 3;
    const raw = max * (1 - g / 3);
    const lbl = isOrders ? Math.round(raw) : (raw >= 1000 ? Math.round(raw / 1000) + "k" : Math.round(raw));
    svg += '<line x1="' + padL + '" x2="' + w + '" y1="' + y + '" y2="' + y + '" stroke="#2D3A47" stroke-opacity=".07"/><text x="' + (padL - 8) + '" y="' + (y + 4) + '" font-size="11" text-anchor="end" fill="#6E7884">' + lbl + "</text>";
  }
  svg += '<polygon points="' + padL + "," + (h - padB) + " " + line + " " + pts[pts.length - 1][0].toFixed(1) + "," + (h - padB) + '" fill="url(#wg)"/>';
  svg += '<polyline class="draw" points="' + line + '" fill="none" stroke="#B46A72" stroke-width="3" stroke-linejoin="round" stroke-linecap="round"/>';
  weekly.forEach((x, i) => {
    const p = pts[i];
    const isLive = !!x.is_live;
    const tip = (isLive ? "Live orders (in progress + demo)" : "Week of " + x.week_start) +
      "\n" + kzt(x.revenue) + " · " + x.orders + " orders" +
      (x.on_time != null ? " · " + x.on_time + "% on time" : "");
    svg += '<g class="wpt"><circle cx="' + p[0].toFixed(1) + '" cy="' + p[1].toFixed(1) + '" r="' + (isLive ? 6.5 : 5) + '" fill="' + (isLive ? "#A8B58A" : "#fff") + '" stroke="' + (isLive ? "#2D3A47" : "#B46A72") + '" stroke-width="2.5"/>' +
      '<rect x="' + (p[0] - 18).toFixed(1) + '" y="' + padT + '" width="36" height="' + (h - padT - padB) + '" fill="transparent" data-tip="' + esc(tip) + '"><title>' + esc(tip) + "</title></rect></g>";
    if (isLive || i % 2 === 0 || weekly.length < 6) {
      const xl = isLive ? "Live" : x.week_start.slice(5).replace("-", ".");
      svg += '<text x="' + p[0].toFixed(1) + '" y="' + (h - 8) + '" font-size="11" font-weight="' + (isLive ? "700" : "400") + '" text-anchor="middle" fill="' + (isLive ? "#5F6F45" : "#6E7884") + '">' + xl + "</text>";
    }
  });
  return '<svg class="chart-week" viewBox="0 0 ' + w + " " + h + '">' + svg + "</svg>";
}
function countUp(root) {
  root.querySelectorAll("[data-count]").forEach((el) => {
    const target = Number(el.dataset.count), dec = Number(el.dataset.dec || 0), suf = el.dataset.suf || "";
    const t0 = performance.now(), dur = 900;
    (function tick(t) {
      const k = Math.min(1, (t - t0) / dur), e = 1 - Math.pow(1 - k, 3);
      el.textContent = (target * e).toLocaleString("en-US", { minimumFractionDigits: dec, maximumFractionDigits: dec }) + suf;
      if (k < 1) requestAnimationFrame(tick);
    })(t0);
  });
}
function growBars(root) {
  root.querySelectorAll(".bar > i").forEach((b) => { const w = b.style.width; b.style.width = "0"; requestAnimationFrame(() => requestAnimationFrame(() => { b.style.width = w; })); });
}

let dashPeriod = "all";
let dashIncludeLive = true;
let dashTrendMetric = "revenue";
let dashTopMetric = "revenue";

async function renderDashboard() {
  const d = await api("/dashboard?period=" + dashPeriod + "&include_live=" + (dashIncludeLive ? "1" : "0"));
  const k = d.kpi, ex = d.executive || {}, wk = d.weekly;
  const ls = ex.low_stock || { count: 0, connected: false, items: [] };
  const bs = ex.best_selling;
  const col = (key) => wk.map((x) => x[key]);
  const val = (n, dec, suf) => '<span data-count="' + (n == null ? 0 : n) + '" data-dec="' + (dec || 0) + '" data-suf="' + (suf || "") + '">0</span>';
  const kpi = (label, value, hint, cls, spark) => '<div class="card kpi ' + (cls || "") + '"><div class="label">' + label + '</div><div class="value">' + value + '</div><div class="hint">' + hint + "</div>" + (spark || "") + "</div>";

  const lowHint = ls.connected
    ? (ls.count > 0 ? esc(ls.items.slice(0, 2).map((x) => x.item_name).join(", ")) + (ls.count > 2 ? " +" + (ls.count - 2) + " more" : "") : "all stock above minimum")
    : "waiting for Part 1 Stock table";
  const lowCls = ls.connected ? (ls.count > 0 ? "exec bad" : "exec good") : "exec";

  const alertStrip = ls.connected && ls.count > 0
    ? '<div class="alert-strip"><div><strong>Low Stock Alert (' + ls.count + ' items):</strong> reorder needed before stockout</div><div class="alert-items">' +
      ls.items.slice(0, 6).map((x) => '<span class="flag">' + esc(x.item_name) + ": " + x.quantity + "/" + x.min_quantity + " " + esc(x.unit) + (x.supplier ? " · " + esc(x.supplier) + " (" + x.lead_time_days + "d)" : "") + "</span>").join("") +
      "</div></div>"
    : "";

  // One line under the 4 numbers: what the manager should do today
  const todo = [];
  if (ls.connected && ls.count > 0) todo.push("reorder " + ls.count + " low stock item" + (ls.count > 1 ? "s" : "") + " now (" + esc(ls.items.slice(0, 2).map((x) => x.item_name).join(", ")) + (ls.count > 2 ? " and more" : "") + ")");
  else if (ls.connected) todo.push("no urgent reorder, stock is above the minimum");
  if (bs) todo.push("keep enough flowers for " + esc(bs.name) + ", the best seller");
  if (k.on_time_percent != null) todo.push(k.on_time_percent < 95 ? "only " + k.on_time_percent + " % of deliveries are on time, add a courier on busy days" : "deliveries are on time, keep the courier plan");
  const decisionLine = todo.length
    ? '<div class="card" style="margin:0 0 16px;padding:12px 16px;border-left:4px solid #8E4A55"><b>Decision for today:</b> ' + todo.map((x) => "<span>" + x + "</span>").join("; ") + ".</div>"
    : "";

  const decisionGuide =
    '<div class="card" style="margin-bottom:16px"><h2>How managers use this Dashboard for decisions</h2>' +
    '<div class="scroll-x"><table><tr><th>Indicator / Chart</th><th>What it measures</th><th>Managerial decision</th><th>Type</th></tr>' +
    '<tr><td><b>Total Sales &amp; Trend</b></td><td>Live + historical revenue (₸) and order volume</td><td>Adjust daily marketing spend, run promo campaigns in slow weeks, track holiday ROI</td><td><span class="tag mg">Tactical</span></td></tr>' +
    '<tr><td><b>Total Orders &amp; Weekday Chart</b></td><td>Order load across Mon–Sun and 2-hour delivery slots</td><td>Schedule florist &amp; courier shifts on peak days (Fri–Sun, 14 Feb, 8 Mar)</td><td><span class="tag op">Operational</span></td></tr>' +
    '<tr><td><b>Best-selling Product</b></td><td>Top bouquet by units sold &amp; revenue share</td><td>Prioritize fresh stem procurement for flagship recipes and feature hits in catalog</td><td><span class="tag mg">Managerial</span></td></tr>' +
    '<tr><td><b>Low Stock Items</b></td><td>Items at or below safety threshold + supplier lead time</td><td>Trigger immediate supplier reorder before popular bouquets go out of stock</td><td><span class="tag op">Operational</span></td></tr>' +
    '<tr><td><b>Sales by Channel &amp; Repeat %</b></td><td>Revenue share across Instagram, WhatsApp, TikTok, Walk-in</td><td>Shift ad budget to top ROI channel and issue CRM promo codes to raise retention</td><td><span class="tag st">Strategic</span></td></tr>' +
    "</table></div></div>";

  view.innerHTML =
    '<div class="dash-head"><div><h1>Business dashboard</h1>' +
    '<p class="sub">' + esc(d.period_label) + ". Live KPIs from the shared SQLite database (florette.db). Updates immediately when orders are placed or stock changes.</p></div>" +
    '<div class="dash-controls"><div class="periods">' + d.periods.map((p) => '<button class="pchip' + (p.key === d.period ? " on" : "") + '" data-period="' + p.key + '">' + esc(p.label) + "</button>").join("") + "</div>" +
    '<div class="live-bar"><span class="live-dot"></span><label><input type="checkbox" id="d-live"' + (dashIncludeLive ? " checked" : "") + '> Include live orders</label><span class="muted">Updated ' + esc((d.updated_at || "").slice(11, 16)) + '</span><button class="small-btn" id="d-refresh">Refresh</button></div></div></div>' +

    '<div class="grid kpis-exec">' +
    kpi("Total Sales", val(ex.total_sales, 0, " ₸"), kzt(ex.delivered_sales) + " delivered · " + kzt(ex.live_sales) + " live", "exec") +
    kpi("Total Orders", val(ex.total_orders), num(ex.delivered_orders) + " delivered · " + num(ex.active_orders) + " active", "exec") +
    '<div class="card kpi exec"><div class="label">Best-selling Product</div><div class="value kpi-text">' + esc(bs ? bs.name : "-") + '</div><div class="hint">' + (bs ? num(bs.units) + " units · " + kzt(bs.revenue) : "No sales yet") + "</div></div>" +
    kpi("Low Stock Items", ls.connected ? val(ls.count) : "N/A", lowHint, lowCls) +
    "</div>" +
    decisionLine +
    alertStrip +

    '<div class="grid kpis kpis-ops">' +
    kpi("On-time delivery", val(k.on_time_percent, 1, " %"), num(k.late_orders) + " late orders", k.on_time_percent < 95 ? "bad" : "good", sparkline(col("on_time"), "#8E4A55")) +
    kpi("Delivery duration", val(k.avg_delivery_min, 0, " min"), "pick-up to delivery", "", sparkline(col("duration"), "#5F6F45")) +
    kpi("Revenue / order", val(k.avg_order, 0, " ₸"), "average order value", "", sparkline(col("avg_order"), "#44607a")) +
    kpi("Repeat customers", val(k.repeat_percent, 1, " %"), "ordered 2+ times", "", sparkline(col("repeat_share"), "#B46A72")) +
    kpi("Average rating", val(k.avg_rating, 2), num(k.rated) + " rated orders", "", sparkline(col("rating"), "#5F6F45")) +
    "</div>" +

    '<div class="card" style="margin-bottom:16px"><div class="chart-head"><h2>Sales trend (weekly + live)</h2><div class="chart-toggle">' +
    '<button data-trend="revenue" class="' + (dashTrendMetric === "revenue" ? "on" : "") + '">Revenue (₸)</button>' +
    '<button data-trend="orders" class="' + (dashTrendMetric === "orders" ? "on" : "") + '">Orders</button>' +
    '</div></div><div id="trend-wrap">' + weeklyChart(wk, dashTrendMetric) + '</div><div class="legend"><span style="--c:#B46A72">weekly sales</span><span style="--c:#A8B58A">live demo orders</span></div></div>' +

    '<div class="grid two"><div class="card"><h2>Sales by channel</h2>' +
    barList(d.channels.map((c) => ({ label: c.channel + " (" + c.orders + ")", revenue: c.revenue })), "label", "revenue", kzt) +
    '</div><div class="card"><div class="chart-head"><h2>Best-selling bouquets</h2><div class="chart-toggle">' +
    '<button data-top="revenue" class="' + (dashTopMetric === "revenue" ? "on" : "") + '">Revenue (₸)</button>' +
    '<button data-top="units" class="' + (dashTopMetric === "units" ? "on" : "") + '">Units</button>' +
    '</div></div><div id="top-wrap">' + barList(d.top, "bouquet", dashTopMetric, dashTopMetric === "revenue" ? kzt : num, "blue") + "</div></div></div>" +

    '<div class="grid two"><div class="card"><h2>Sales by weekday (Mon–Sun)</h2>' +
    barList((d.weekdays || []).map((w) => ({ label: w.weekday + " (" + w.orders + ")", revenue: w.revenue })), "label", "revenue", kzt, "rose") +
    '</div><div class="card"><h2>Deliveries per day</h2>' + (d.daily.length ? daysChart(d.daily, d.peak_days) : '<p class="muted">No data for this period.</p>') +
    '<div class="legend"><span style="--c:#A8B58A">normal day</span><span style="--c:#EBA9B8">holiday period</span><span style="--c:#8E4A55">late</span></div></div></div>' +

    '<div class="card" style="margin-bottom:16px"><h2>Orders in progress</h2>' +
    (d.active.length
      ? "<table><tr><th>Order</th><th>Customer</th><th>Bouquet</th><th>Status</th><th>Delivery slot</th></tr>" + d.active.map((a) =>
        '<tr class="' + (a.overdue ? "overdue" : "") + '"><td>' + esc(a.order_id) + "</td><td>" + esc(a.customer_name) + "</td><td>" + esc(a.bouquet) + "</td><td>" + badge(a.status) + "</td><td>" + esc(a.delivery_slot) + (a.overdue ? ' <span class="red">overdue</span>' : pickupHint(a)) + "</td></tr>").join("") + "</table>"
      : '<p class="muted">No open orders. Create one in the Orders tab.</p>') + "</div>" +
    '<div class="card" style="margin-bottom:14px"><h2>Stock alerts</h2>' +
    ((d.low_stock || []).length
      ? '<p class="muted small">These items are at or below their minimum level. Order them from the supplier in the <a href="#stock">Stock</a> tab.</p><table><tr><th>Item</th><th class="num">In stock</th><th class="num">Minimum</th><th>Supplier</th></tr>' +
        (d.low_stock || []).map((x) => '<tr><td>' + esc(x.item_name) + '</td><td class="num red">' + num(x.quantity) + " " + esc(x.unit) + '</td><td class="num">' + num(x.min_quantity) + "</td><td>" + esc(x.supplier) + "</td></tr>").join("") + "</table>"
      : '<p class="muted">All stock items are above their minimum level.</p>') + "</div>" +
    '<h2 style="margin-top:22px">Managerial insights &amp; decision support</h2>' +
    '<div class="insights-grid">' + (d.insights || []).map((ins) =>
      '<div class="card insight-card sev-' + esc(ins.severity) + '"><div class="area">' + esc(ins.area) + "</div><h3>" + esc(ins.title) + '</h3><p class="muted small" style="margin:0">' + esc(ins.detail) + "</p></div>"
    ).join("") + "</div>" +
    decisionGuide +
    '<div class="grid two" id="decisions"></div>';

  view.querySelectorAll("[data-period]").forEach((b) => b.addEventListener("click", () => {
    dashPeriod = b.dataset.period;
    const y = window.scrollY;
    renderDashboard().then(() => window.scrollTo(0, y));
  }));
  $("#d-live").addEventListener("change", () => {
    dashIncludeLive = $("#d-live").checked;
    const y = window.scrollY;
    renderDashboard().then(() => window.scrollTo(0, y));
  });
  $("#d-refresh").addEventListener("click", () => {
    const y = window.scrollY;
    renderDashboard().then(() => window.scrollTo(0, y));
  });
  view.querySelectorAll("[data-trend]").forEach((b) => b.addEventListener("click", () => {
    dashTrendMetric = b.dataset.trend;
    view.querySelectorAll("[data-trend]").forEach((x) => x.classList.toggle("on", x === b));
    $("#trend-wrap").innerHTML = weeklyChart(wk, dashTrendMetric);
    bindSvgTips($("#trend-wrap"));
  }));
  view.querySelectorAll("[data-top]").forEach((b) => b.addEventListener("click", () => {
    dashTopMetric = b.dataset.top;
    view.querySelectorAll("[data-top]").forEach((x) => x.classList.toggle("on", x === b));
    $("#top-wrap").innerHTML = barList(d.top, "bouquet", dashTopMetric, dashTopMetric === "revenue" ? kzt : num, "blue");
    growBars($("#top-wrap"));
  }));
  countUp(view);
  growBars(view);
  bindSvgTips(view);
  refreshPickupHints();
  renderDecisions();
}

async function renderDecisions() {
  const box = $("#decisions");
  box.innerHTML =
    '<div class="card"><span class="tag op">Operational</span><span class="tag st">Structured</span><h2 style="margin-top:8px">1. How many couriers do we need on a busy day?</h2>' +
    '<p class="muted small">Fixed rule: one courier can do about 3 deliveries in a 2-hour window. Look at the busiest 2-hour window of the day.</p>' +
    '<div class="row-inline"><div><label>Day</label><select id="d1-date"><option value="2026-03-08">8 Mar 2026 (holiday)</option><option value="2026-02-14">14 Feb 2026 (holiday)</option><option value="2026-02-21">21 Feb 2026 (normal)</option><option value="2026-01-24">24 Jan 2026 (normal)</option></select></div>' +
    '<div><label>Deliveries per courier / 2 h</label><input id="d1-cap" type="number" min="1" max="10" value="3"></div></div><div id="d1-out"></div></div>' +
    '<div class="card"><span class="tag mg">Managerial</span><span class="tag st">Semi-structured</span><h2 style="margin-top:8px">2. How many flowers do we buy before a holiday?</h2>' +
    '<p class="muted small">Start from what we sold on the same day last year. The manager adds judgement: expected growth and a safety margin.</p>' +
    '<div class="row-inline"><div><label>Holiday (last year)</label><select id="d2-peak"><option value="2026-03-08">8 March</option><option value="2026-02-14">14 February</option></select></div>' +
    '<div><label>Growth: <b id="d2-g-v">10</b> %</label><input id="d2-g" type="range" min="0" max="40" value="10"></div>' +
    '<div><label>Safety margin: <b id="d2-s-v">10</b> %</label><input id="d2-s" type="range" min="0" max="30" value="10"></div></div><div id="d2-out"></div></div>';
  async function d1() {
    const r = await api("/decision/couriers?date=" + $("#d1-date").value + "&capacity=" + ($("#d1-cap").value || 3));
    $("#d1-out").innerHTML = '<div class="dec-result">' + r.total_orders + " orders on this day. Busiest window: " + r.blocks.filter((b) => b.orders === r.peak_block_orders).map((b) => b.from + "-" + b.to).join(", ") +
      " with " + r.peak_block_orders + " orders.<br>Couriers needed: <b>" + r.couriers_needed + "</b></div>" +
      '<div style="margin-top:8px">' + barList(r.blocks.map((b) => ({ label: b.from + "-" + b.to, orders: b.orders })), "label", "orders", num) + "</div>";
  }
  async function d2() {
    const g = $("#d2-g").value, s = $("#d2-s").value;
    $("#d2-g-v").textContent = g; $("#d2-s-v").textContent = s;
    const r = await api("/decision/purchase?peak=" + $("#d2-peak").value + "&growth=" + g + "&safety=" + s);
    $("#d2-out").innerHTML = '<div class="dec-result">Sold on that day: <b>' + num(r.total_stems) + "</b> stems. Buy: <b>" + num(r.recommended_stems) + "</b> stems (x" + r.factor + ").</div>" +
      '<table style="margin-top:8px"><tr><th>Bouquet</th><th class="num">Stems sold</th><th class="num">Stems to buy</th></tr>' +
      r.rows.map((x) => "<tr><td>" + esc(x.bouquet) + '</td><td class="num">' + x.stems + '</td><td class="num">' + x.recommended_stems + "</td></tr>").join("") + "</table>";
  }
  ["d1-date", "d1-cap"].forEach((id) => $("#" + id).addEventListener("input", d1));
  ["d2-peak", "d2-g", "d2-s"].forEach((id) => $("#" + id).addEventListener("input", d2));
  d1(); d2();
}

/* ------------------------------------------------------------ orders */
let orderFilter = { q: "", status: "", channel: "", late: false };

async function renderOrders() {
  view.innerHTML =
    "<h1>Orders</h1>" +
    '<p class="sub">One register for every channel. Each order gets a number and moves through six steps; time stamps are saved at every step.</p>' +
    '<div class="toolbar">' +
    '<div class="grow"><label>Search</label><input id="f-q" placeholder="Order number, customer, phone, bouquet" value="' + esc(orderFilter.q) + '"></div>' +
    '<div><label>Status</label><select id="f-status"><option value="">All</option><option value="active">Open orders</option>' + ["New", "Paid", "Being made", "Photo approved", "Picked up", "Delivered"].map((s) => '<option value="' + s + '">' + s + "</option>").join("") + "</select></div>" +
    '<div><label>Channel</label><select id="f-channel"><option value="">All</option>' + ["Instagram", "WhatsApp", "TikTok", "Walk-in"].map((s) => '<option value="' + s + '">' + s + "</option>").join("") + "</select></div>" +
    '<div><label>&nbsp;</label><label style="color:inherit"><input type="checkbox" id="f-late"> Late only</label></div>' +
    '<div><label>&nbsp;</label><button class="primary" id="new-order">+ New order</button></div></div>' +
    '<div class="card" style="padding:6px 10px"><div id="orders-table"></div></div>';
  $("#f-status").value = orderFilter.status; $("#f-channel").value = orderFilter.channel; $("#f-late").checked = orderFilter.late;
  const reload = () => {
    orderFilter = { q: $("#f-q").value, status: $("#f-status").value, channel: $("#f-channel").value, late: $("#f-late").checked };
    loadOrders();
  };
  ["f-q", "f-status", "f-channel", "f-late"].forEach((id) => $("#" + id).addEventListener("input", reload));
  $("#new-order").addEventListener("click", openNewOrder);
  await loadOrders();
}

async function loadOrders() {
  const f = orderFilter;
  const r = await api("/orders?q=" + encodeURIComponent(f.q) + "&status=" + encodeURIComponent(f.status) + "&channel=" + encodeURIComponent(f.channel) + (f.late ? "&late=1" : ""));
  const box = $("#orders-table");
  if (!box) return;
  if (!r.orders.length) { box.innerHTML = '<p class="muted" style="padding:12px">No orders match.</p>'; return; }
  box.innerHTML = "<table><tr><th>Order</th><th>Customer</th><th>Bouquet</th><th class=\"num\">Amount</th><th>Channel</th><th>Delivery slot</th><th>Status</th><th>Photo</th><th></th></tr>" +
    r.orders.map((o) => {
      const cls = o.on_time === "no" ? "late" : (o.overdue ? "overdue" : "");
      const timing = o.on_time === "no" ? ' <span class="red">late</span>' : (o.overdue ? ' <span class="red">overdue</span>' : (o.on_time === "yes" ? ' <span class="green">on time</span>' : pickupHint(o)));
      const photo = o.photo_link ? (o.photo_approved ? '<span class="green">approved</span>' : "attached") : '<span class="muted">none</span>';
      return '<tr class="' + cls + '"><td><a href="#" data-open="' + o.order_id + '">' + o.order_id + "</a>" + (o.is_demo ? ' <span class="chip">live</span>' : "") + "</td><td>" + esc(o.customer_name) + '<div class="muted small">' + esc(o.phone) + "</div></td><td>" + esc(o.bouquet) + (o.quantity > 1 ? " x" + o.quantity : "") + '</td><td class="num">' + num(o.amount) + "</td><td>" + esc(o.channel) + "</td><td>" + esc(o.delivery_slot) + timing + "</td><td>" + badge(o.status) + "</td><td>" + photo + "</td><td>" +
        (o.next_status === "Photo approved" && o.shop_customer
          ? '<span class="muted small" title="Ordered in the online shop: the customer approves the photo on the Track order page">customer approves</span>'
          : (o.next_status ? '<button class="small-btn" data-adv="' + o.order_id + '">&rarr; ' + esc(o.next_status) + "</button>" : "")) + "</td></tr>";
    }).join("") + "</table>" + '<p class="muted small" style="padding:6px 8px">Showing ' + r.orders.length + " of " + r.total_in_db + " orders.</p>";
  refreshPickupHints();
  box.querySelectorAll("[data-adv]").forEach((b) => b.addEventListener("click", () => advance(b.dataset.adv)));
  box.querySelectorAll("[data-open]").forEach((a) => a.addEventListener("click", (e) => { e.preventDefault(); openOrder(a.dataset.open); }));
}

async function advance(id) {
  try {
    const o = await post("/orders/" + id + "/advance");
    toast(id + " is now: " + o.status);
    await loadOrders();
    if ($(".modal")) openOrder(id);
  } catch (e) {
    toast(e.message, true);
  }
}

async function openOrder(id) {
  const o = await api("/orders/" + id);
  const canPhoto = o.status !== "Picked up" && o.status !== "Delivered";
  openModal(
    '<h2>' + esc(o.order_id) + " " + badge(o.status) + (o.on_time === "no" ? ' <span class="red">late</span>' : "") + "</h2>" +
    '<p class="muted">' + esc(o.customer_name) + ", " + esc(o.phone) + " · " + esc(o.channel) + "<br>" + esc(o.bouquet) + (o.quantity > 1 ? " x" + o.quantity : "") + " · " + kzt(o.amount) + "<br>" + esc(o.address) + " · slot " + esc(o.delivery_slot) + "</p>" +
    '<p class="muted">Catalog recipe: ' + num(o.stems_per_unit) + ' stems per bouquet.</p>' +
    "<h3>Taken from stock</h3>" + (o.stock_used.length ? "<p class=\"muted small\">" + o.stock_used.map((x) => esc(x.item_name) + " <b>" + num(x.used) + "</b> " + esc(x.unit)).join(" · ") + "</p>" : '<p class="muted small">Nothing was taken from stock for this order (historical order from before the stock module).</p>') +
    "<h3>History</h3><ul class=\"timeline\">" + o.log.map((l) => "<li>" + esc(l.status) + '<span class="t">' + esc(l.changed_at) + "</span></li>").join("") + "</ul>" +
    "<h3>Bouquet photo (customer approval)</h3>" +
    (o.photo_note ? '<div class="note rose"><b>The customer asked to remake the bouquet:</b> ' + esc(o.photo_note) + "<br>Make the changes and attach a new photo.</div>" : "") +
    (o.photo_link ? (/^\/uploads\//.test(o.photo_link) ? '<img class="photo-big" src="' + esc(o.photo_link) + '"><br>' : '<a href="' + esc(o.photo_link) + '" target="_blank" rel="noopener">Open photo link</a><br>') +
      (o.photo_approved ? '<span class="green">Approved by the customer</span>' : '<span class="muted">Waiting for customer approval</span>') : '<p class="muted">No photo yet. The florist adds a photo of the finished bouquet; the customer must approve it before the courier takes the order.</p>') +
    (canPhoto ? '<div class="form-grid" style="margin-top:10px"><div><label>Photo file</label><input type="file" id="ph-file" accept="image/*"></div><div><label>or photo link</label><input id="ph-link" placeholder="https://..."></div></div><button id="ph-save" style="margin-top:8px">Attach photo</button>' : "") +
    (o.next_status === "Photo approved" && o.shop_customer && o.photo_link ? '<p class="muted small">This customer ordered in the online shop, so they approve the photo themselves on the "Track order" page. The status changes as soon as they press "Approve".</p>' : "") +
    '<div class="error" id="m-err"></div><div class="actions"><button id="m-close">Close</button>' + (o.next_status && !(o.next_status === "Photo approved" && o.shop_customer) ?'<button class="primary" id="m-adv">' + (o.next_status === "Photo approved" ? "Customer approved the photo" : "Next: " + esc(o.next_status)) + "</button>" : "") + "</div>", true);
  $("#m-close").addEventListener("click", closeModal);
  if ($("#m-adv")) $("#m-adv").addEventListener("click", async () => {
    try { await advance(id); } catch (e) { $("#m-err").textContent = e.message; }
  });
  if ($("#ph-save")) $("#ph-save").addEventListener("click", async () => {
    const file = $("#ph-file").files[0];
    try {
      if (file) {
        const data = await new Promise((res, rej) => { const fr = new FileReader(); fr.onload = () => res(fr.result); fr.onerror = rej; fr.readAsDataURL(file); });
        await post("/orders/" + id + "/photo", { filename: file.name, data });
      } else {
        await post("/orders/" + id + "/photo", { link: $("#ph-link").value });
      }
      toast("Photo attached to " + id);
      await loadOrders();
      openOrder(id);
    } catch (e) { $("#m-err").textContent = e.message; }
  });
}

async function openNewOrder() {
  const cat = (await api("/catalog")).products;
  const d = new Date(Date.now() + 86400000);
  d.setHours(12, 0, 0, 0);
  const local = new Date(d.getTime() - d.getTimezoneOffset() * 60000).toISOString().slice(0, 16);
  openModal('<h2>New order</h2><div class="form-grid">' +
    '<div><label>Customer name</label><input id="n-name"></div><div><label>Phone</label><input id="n-phone" placeholder="+7 777 000 00 00"></div>' +
    '<div><label>Channel</label><select id="n-channel"><option value="Instagram">Instagram</option><option value="WhatsApp">WhatsApp</option><option value="TikTok">TikTok</option><option value="Walk-in">Walk-in</option></select></div>' +
    '<div><label>Bouquet</label><select id="n-prod">' + cat.map((p) => '<option value="' + p.product_id + '" data-price="' + p.price + '">' + esc(p.name) + " (" + num(p.price) + " ₸)</option>").join("") + "</select></div>" +
    '<div class="full muted small" id="n-recipe"></div><div class="full small" id="n-stock"></div><div><label>Quantity</label><input id="n-qty" type="number" min="1" max="20" value="1"></div><div><label>Amount</label><input id="n-amount" disabled></div>' +
    '<div class="full"><label>Address</label><input id="n-addr"></div><div class="full"><label>Delivery date and time</label><input id="n-slot" type="datetime-local" value="' + local + '"></div></div>' +
    '<div class="error" id="m-err"></div><div class="actions"><button id="m-close">Cancel</button><button class="primary" id="n-save">Create order</button></div>');
  const upd = () => {
    const product = cat[$("#n-prod").selectedIndex];
    $("#n-amount").value = kzt(product.price * Number($("#n-qty").value || 1));
    $("#n-recipe").textContent = product.composition + " · " + product.stems + " stems per bouquet";
    const q = Number($("#n-qty").value || 1);
    $("#n-stock").innerHTML = product.available >= q
      ? '<span class="green">In stock: enough for ' + product.available + " bouquet(s) of this kind.</span> The flowers are taken from stock when you create the order."
      : '<span class="red">Not enough stock: only ' + product.available + " bouquet(s) of this kind can be made now.</span> Restock in the Stock tab.";
  };
  $("#n-prod").addEventListener("input", upd); $("#n-qty").addEventListener("input", upd); upd();
  $("#m-close").addEventListener("click", closeModal);
  $("#n-save").addEventListener("click", async () => {
    try {
      const o = await post("/orders", { customer_name: $("#n-name").value, phone: $("#n-phone").value, channel: $("#n-channel").value, product_id: $("#n-prod").value, quantity: $("#n-qty").value, address: $("#n-addr").value, delivery_slot: $("#n-slot").value });
      closeModal();
      toast("Order " + o.order_id + " created. Price filled in from the catalog.");
      orderFilter = { q: "", status: "active", channel: "", late: false };
      renderOrders();
    } catch (e) { $("#m-err").textContent = e.message; }
  });
}

/* ------------------------------------------------------------ catalog */
async function renderCatalog() {
  const r = await api("/catalog");
  const colors = ["#F7C8D3", "#FBD9C2", "#E9A0B0", "#F2B2C2", "#CFC3E3", "#E7C4E0", "#A9B7C6", "#D9818D", "#E9D49C", "#B46A72", "#D8C7A8", "#A8B58A"];
  view.innerHTML = "<h1>Catalog</h1>" +
    '<p class="sub">Every bouquet has a photo, a fixed number of stems and a price. The number of bouquets that can be made is calculated from the stock. The order form takes the price from here, so the composition cannot change without the customer knowing.</p>' +
    '<div class="grid catalog">' + r.products.map((p, i) =>
      '<div class="card bq" style="padding:0;overflow:hidden"><img src="' + bqImg(p.product_id) + '" alt="" style="width:100%;aspect-ratio:1;object-fit:cover;display:block"><div style="padding:16px 20px 20px"><h3>' + esc(p.name) + "</h3><p>" + esc(p.composition) + '</p><p class="muted small">' + p.stems + ' stems · ' + (p.available > 0 ? '<span class="green">' + p.available + " can be made from stock</span>" : '<span class="red">out of stock</span>') + '</p><div class="price">' + num(p.price) + " ₸</div></div></div>").join("") + "</div>";
}

/* ------------------------------------------------------------ stock and suppliers */
async function renderStock() {
  const r = await api("/stock");
  const sm = r.summary;
  const reason = { initial: "start", sale: "order", restock: "delivery", correction: "correction" };
  view.innerHTML = "<h1>Stock &amp; suppliers</h1>" +
    '<p class="sub">Every new order takes its flowers and packaging from stock automatically (the database does it). A delivery from a supplier is added with the Restock button. Stock data is simulated.</p>' +
    '<div class="grid kpis" style="grid-template-columns:repeat(4,1fr)">' +
    '<div class="card kpi"><div class="label">Stock items</div><div class="value">' + sm.items + '</div><div class="hint">flowers, greenery, packaging</div></div>' +
    '<div class="card kpi ' + (sm.low ? "bad" : "good") + '"><div class="label">Low stock</div><div class="value">' + sm.low + '</div><div class="hint">at or below the minimum</div></div>' +
    '<div class="card kpi"><div class="label">Stock value</div><div class="value">' + kzt(sm.value) + '</div><div class="hint">quantity x cost per unit</div></div>' +
    '<div class="card kpi"><div class="label">Suppliers</div><div class="value">' + sm.suppliers + '</div><div class="hint">in the supplier list</div></div></div>' +
    '<div id="reorder"></div>' +
    '<div class="card" style="margin-bottom:16px"><h2>Stock</h2><table><tr><th>Item</th><th>Type</th><th class="num">In stock</th><th class="num">Minimum</th><th class="num">Cost / unit</th><th>Supplier</th><th>Updated</th><th></th></tr>' +
    r.items.map((i) => '<tr><td>' + esc(i.item_name) + '</td><td>' + esc(i.category) + '</td><td class="num ' + (i.level === "LOW" ? "red" : "") + '">' + num(i.quantity) + " " + esc(i.unit) + (i.level === "LOW" ? " · low" : "") + '</td><td class="num">' + num(i.min_quantity) + '</td><td class="num">' + num(i.unit_cost) + ' ₸</td><td>' + esc(i.supplier) + '<div class="muted small">delivery ' + i.lead_time_days + ' day(s)</div></td><td class="muted small">' + esc(i.updated_at) + '</td><td><button class="small-btn" data-restock="' + i.stock_id + '" data-name="' + esc(i.item_name) + '">+ Restock</button></td></tr>').join("") + "</table></div>" +
    '<div class="grid two"><div class="card"><h2>Last stock movements</h2><table><tr><th>Time</th><th>Item</th><th class="num">Change</th><th>Reason</th></tr>' +
    r.movements.map((m) => '<tr><td class="muted small">' + esc(m.created_at) + '</td><td>' + esc(m.item_name) + '</td><td class="num ' + (m.change < 0 ? "red" : "green") + '">' + (m.change > 0 ? "+" : "") + num(m.change) + '</td><td>' + esc(reason[m.reason] || m.reason) + (m.order_id ? " " + esc(m.order_id) : "") + "</td></tr>").join("") + "</table></div>" +
    '<div class="card"><h2>Suppliers</h2><table><tr><th>Supplier</th><th>Supplies</th><th>City</th><th class="num">Days</th></tr>' +
    r.suppliers.map((x) => '<tr><td>' + esc(x.name) + '<div class="muted small">' + esc(x.contact_person) + " · " + esc(x.phone) + '</div></td><td>' + esc(x.supplies) + '</td><td>' + esc(x.city) + ", " + esc(x.country) + '</td><td class="num">' + x.lead_time_days + "</td></tr>").join("") + "</table></div></div>";
  view.querySelectorAll("[data-restock]").forEach((b) => b.addEventListener("click", () => {
    openModal("<h2>Restock: " + esc(b.dataset.name) + '</h2><p class="muted">A delivery from the supplier arrived. How many units to add to stock?</p><div class="form-grid"><div><label>Quantity</label><input id="rs-qty" type="number" min="1" value="50"></div></div>' +
      '<div class="error" id="m-err"></div><div class="actions"><button id="m-close">Cancel</button><button class="primary" id="rs-save">Add to stock</button></div>');
    $("#m-close").addEventListener("click", closeModal);
    $("#rs-save").addEventListener("click", async () => {
      try {
        const it = await post("/stock/" + b.dataset.restock + "/restock", { quantity: $("#rs-qty").value });
        closeModal();
        toast(it.item_name + ": now " + num(it.quantity) + " " + it.unit + " in stock");
        renderStock();
      } catch (e) { $("#m-err").textContent = e.message; }
    });
  }));
  if (window.renderReorder) renderReorder();  // reorder suggestion block (crm.js, supply chain part)
}

/* ------------------------------------------------------------ SQL */
let dbState = { name: "orders", q: "", sort: "", dir: "asc", page: 1 };

async function loadDb() {
  const s = dbState;
  const qs = "name=" + s.name + "&q=" + encodeURIComponent(s.q) + "&sort=" + encodeURIComponent(s.sort) + "&dir=" + s.dir;
  const t = await api("/table?" + qs + "&page=" + s.page);
  const box = $("#db-out");
  if (!box) return;
  $("#db-csv").setAttribute("href", "/api/table.csv?" + qs);
  const pages = Math.max(1, Math.ceil(t.total / t.page_size));
  const cell = (v) => { const txt = v == null ? "" : String(v); return esc(txt.length > 70 ? txt.slice(0, 67) + "..." : txt); };
  box.innerHTML = '<div class="db-scroll"><table class="db"><tr>' + t.columns.map((c) => '<th data-sort="' + c + '" class="sortable">' + esc(c) + (s.sort === c ? (s.dir === "asc" ? " &#9650;" : " &#9660;") : "") + "</th>").join("") + "</tr>" +
    t.rows.map((r) => "<tr>" + t.columns.map((c) => "<td>" + cell(r[c]) + "</td>").join("") + "</tr>").join("") + "</table></div>" +
    '<div class="pager"><span class="muted small">' + num(t.total) + " rows · page " + s.page + " of " + pages + '</span><span><button class="small-btn" id="pg-prev"' + (s.page <= 1 ? " disabled" : "") + '>&larr; Prev</button> <button class="small-btn" id="pg-next"' + (s.page >= pages ? " disabled" : "") + ">Next &rarr;</button></span></div>";
  box.querySelectorAll("[data-sort]").forEach((th) => th.addEventListener("click", () => {
    if (s.sort === th.dataset.sort) s.dir = s.dir === "asc" ? "desc" : "asc"; else { s.sort = th.dataset.sort; s.dir = "asc"; }
    s.page = 1; loadDb();
  }));
  $("#pg-prev").addEventListener("click", () => { s.page--; loadDb(); });
  $("#pg-next").addEventListener("click", () => { s.page++; loadDb(); });
}
async function renderSql() {
  const r = await api("/sql");
  const table = (cols, rows) => '<table><tr>' + cols.map((c) => "<th>" + esc(c) + "</th>").join("") + "</tr>" + rows.map((x) => "<tr>" + cols.map((c) => "<td>" + esc(x[c]) + "</td>").join("") + "</tr>").join("") + "</table>";
  view.innerHTML = "<h1>SQL analysis</h1>" +
    '<p class="sub">The database behind the system, and six business questions answered with SQL (SQLite). The queries run live when this page opens.</p>' +
    '<div class="card" style="margin-bottom:16px"><div class="db-head"><h2 style="margin:0">Browse the database</h2><div class="periods" id="db-tabs">' +
    ["orders", "customers", "products", "suppliers", "stock", "product_components", "stock_movements", "status_log", "reviews"].map((t) => '<button class="pchip' + (t === dbState.name ? " on" : "") + '" data-tb="' + t + '">' + t + "</button>").join("") +
    '</div></div><div class="toolbar" style="margin:12px 0 8px"><div class="grow"><input id="db-q" placeholder="Search in this table" value="' + esc(dbState.q) + '"></div><div><a class="btn" id="db-csv" href="#">Download CSV</a></div></div><div id="db-out"></div></div>' +
    r.queries.map((q) => '<div class="card" style="margin-bottom:14px"><h2>' + esc(q.title) + '</h2><p class="muted small">' + esc(q.business) + "</p><pre class=\"sql\">" + esc(q.sql) + "</pre>" + table(q.columns, q.rows) + '<div class="q-concl">' + esc(q.conclusion) + "</div></div>").join("") +
    '<div class="card"><h2>Try your own query</h2><p class="muted small">Only SELECT is allowed. Tables: orders, customers, products, suppliers, stock, product_components, stock_movements, status_log, reviews. Views: v_orders, v_stock.</p><textarea id="sql-box" rows="4">SELECT status, COUNT(*) AS orders FROM orders GROUP BY status;</textarea><div style="margin:8px 0"><button class="primary" id="sql-run">Run</button></div><div id="sql-out"></div></div>';
  view.querySelectorAll("[data-tb]").forEach((b) => b.addEventListener("click", () => {
    dbState = { name: b.dataset.tb, q: "", sort: "", dir: "asc", page: 1 };
    view.querySelectorAll("[data-tb]").forEach((x) => x.classList.toggle("on", x === b));
    $("#db-q").value = "";
    loadDb();
  }));
  let qTimer;
  $("#db-q").addEventListener("input", () => { clearTimeout(qTimer); qTimer = setTimeout(() => { dbState.q = $("#db-q").value; dbState.page = 1; loadDb(); }, 250); });
  loadDb();
  $("#sql-run").addEventListener("click", async () => {
    try {
      const x = await post("/sql/run", { sql: $("#sql-box").value });
      $("#sql-out").innerHTML = x.rows.length ? table(x.columns, x.rows) : '<p class="muted">No rows.</p>';
    } catch (e) { $("#sql-out").innerHTML = '<div class="error">' + esc(e.message) + "</div>"; }
  });
}

/* ------------------------------------------------------------ AI demand forecast */
let aiHorizon = 14;
let aiScenario = "normal";
let aiIncludeLive = true;

function forecastChart(f) {
  const hist = f.history_recent || [];
  const fc = f.daily_forecast || [];
  const all = hist.map((x) => ({ date: x.date, rev: x.revenue, ord: x.orders, kind: "hist", is_peak: x.is_peak }))
    .concat(fc.map((x) => ({ date: x.date, rev: x.expected_revenue, low: x.low_revenue, high: x.high_revenue, ord: x.expected_orders, wd: x.weekday, kind: "fc", is_spike: x.is_holiday_spike })));
  if (!all.length) return '<p class="muted">Not enough historical data.</p>';

  const w = 1100, h = 250, padL = 62, padR = 18, padT = 18, padB = 30;
  const maxY = Math.max.apply(null, all.map((x) => (x.high != null ? x.high : x.rev)).concat([10000])) * 1.1;
  const n = all.length;
  const step = n > 1 ? (w - padL - padR) / (n - 1) : 0;
  const xAt = (i) => padL + i * step;
  const yAt = (v) => padT + (h - padT - padB) * (1 - v / maxY);

  let svg = "";
  for (let g = 0; g <= 3; g++) {
    const y = padT + (h - padT - padB) * g / 3;
    const raw = maxY * (1 - g / 3);
    svg += '<line x1="' + padL + '" x2="' + (w - padR) + '" y1="' + y.toFixed(1) + '" y2="' + y.toFixed(1) + '" stroke="#2D3A47" stroke-opacity=".08"/>' +
      '<text x="' + (padL - 8) + '" y="' + (y + 4).toFixed(1) + '" font-size="11" text-anchor="end" fill="#6E7884">' + Math.round(raw / 1000) + "k</text>";
  }

  // Confidence band for forecast slice
  const hLen = hist.length;
  if (fc.length) {
    const topPts = fc.map((d, j) => xAt(hLen + j).toFixed(1) + "," + yAt(d.high_revenue).toFixed(1));
    const botPts = fc.slice().reverse().map((d, j) => xAt(hLen + fc.length - 1 - j).toFixed(1) + "," + yAt(d.low_revenue).toFixed(1));
    svg += '<polygon points="' + topPts.concat(botPts).join(" ") + '" fill="#A8B58A" opacity=".24"/>';
  }

  // Vertical separator where forecast begins
  if (hLen > 0 && fc.length > 0) {
    const sx = (xAt(hLen - 1) + xAt(hLen)) / 2;
    svg += '<line x1="' + sx.toFixed(1) + '" x2="' + sx.toFixed(1) + '" y1="' + padT + '" y2="' + (h - padB) + '" stroke="#2D3A47" stroke-dasharray="4 4" stroke-opacity=".45"/>' +
      '<text x="' + (sx + 6).toFixed(1) + '" y="' + (padT + 11) + '" font-size="11" font-weight="700" fill="#2D3A47">Forecast start</text>';
  }

  // Actual polyline
  if (hist.length) {
    const hLine = hist.map((d, i) => xAt(i).toFixed(1) + "," + yAt(d.revenue).toFixed(1)).join(" ");
    svg += '<polyline class="draw" points="' + hLine + '" fill="none" stroke="#B46A72" stroke-width="2.8" stroke-linecap="round" stroke-linejoin="round"/>';
  }

  // Forecast polyline (bridged from last historical point)
  if (fc.length) {
    const bridge = hist.length ? [xAt(hLen - 1).toFixed(1) + "," + yAt(hist[hLen - 1].revenue).toFixed(1)] : [];
    const fLine = bridge.concat(fc.map((d, j) => xAt(hLen + j).toFixed(1) + "," + yAt(d.expected_revenue).toFixed(1))).join(" ");
    svg += '<polyline points="' + fLine + '" fill="none" stroke="#2D3A47" stroke-width="2.8" stroke-dasharray="7 5" stroke-linecap="round" stroke-linejoin="round"/>';
  }

  all.forEach((d, i) => {
    const cx = xAt(i), cy = yAt(d.rev);
    const tip = d.kind === "hist"
      ? "Actual · " + d.date + (d.is_peak ? " (holiday)" : "") + "\n" + kzt(d.rev) + " · " + d.ord + " orders"
      : "Forecast · " + d.date + " (" + d.wd + ")" + (d.is_spike ? " [Peak]" : "") + "\n" + kzt(d.rev) + " · ~" + d.ord + " orders\nRange: " + kzt(d.low) + " – " + kzt(d.high);
    const col = d.kind === "hist" ? (d.is_peak ? "#8E4A55" : "#B46A72") : (d.is_spike ? "#8E4A55" : "#2D3A47");
    svg += '<circle cx="' + cx.toFixed(1) + '" cy="' + cy.toFixed(1) + '" r="' + (d.is_spike || d.is_peak ? 5 : 3.8) + '" fill="#fff" stroke="' + col + '" stroke-width="2"/>' +
      '<rect x="' + (cx - 12).toFixed(1) + '" y="' + padT + '" width="24" height="' + (h - padT - padB) + '" fill="transparent" data-tip="' + esc(tip) + '"><title>' + esc(tip) + "</title></rect>";
    if (i === 0 || i === hLen - 1 || i === n - 1 || i % Math.max(4, Math.floor(n / 7)) === 0) {
      svg += '<text x="' + cx.toFixed(1) + '" y="' + (h - 8) + '" font-size="10.5" text-anchor="middle" fill="#6E7884">' + d.date.slice(5) + "</text>";
    }
  });
  return '<svg class="chart-forecast" viewBox="0 0 ' + w + " " + h + '">' + svg + "</svg>";
}

async function renderForecast() {
  const f = await api("/forecast?horizon=" + aiHorizon + "&scenario=" + aiScenario + "&include_live=" + (aiIncludeLive ? "1" : "0"));
  const s = f.summary || {}, bt = f.backtest || {};
  const peak = s.peak_day;

  const stockPanel = f.stock_connected
    ? '<div class="card"><h2>AI stockout &amp; reorder advisor</h2><p class="muted small">Projected stem/material consumption over ' + f.horizon + ' days vs current stock &amp; supplier lead times.</p>' +
      '<div class="scroll-x"><table><tr><th>Item</th><th class="num">In stock</th><th class="num">Days left</th><th class="num">Lead</th><th class="num">Reorder</th><th>Status</th></tr>' +
      f.stock_forecast.slice(0, 10).map((x) =>
        '<tr><td><b>' + esc(x.item_name) + '</b><div class="muted small">' + esc(x.supplier || x.category) + "</div></td>" +
        '<td class="num">' + num(x.current_qty) + " " + esc(x.unit) + "</td>" +
        '<td class="num">' + (x.days_left == null ? "-" : x.days_left + " d") + "</td>" +
        '<td class="num">' + x.lead_time_days + " d</td>" +
        '<td class="num"><b>' + (x.reorder_qty > 0 ? "+" + num(x.reorder_qty) : "0") + "</b></td>" +
        '<td><span class="urg-badge urg-' + esc(x.urgency) + '">' + esc(x.urgency) + "</span></td></tr>"
      ).join("") + "</table></div></div>"
    : '<div class="card"><h2>AI stockout &amp; reorder advisor</h2>' +
      '<div class="note"><b>Part 1 ERP integration ready:</b> Total projected floral stems needed over ' + f.horizon + ' days: <b>' + num(s.total_stems_needed) + ' stems</b>. Once Part 1 adds the <code>stock</code>, <code>suppliers</code> &amp; <code>product_components</code> tables, this panel automatically calculates days until stockout and exact reorder quantities per supplier.</div>' +
      '<p class="muted small">Top stem demand by bouquet:</p><table><tr><th>Bouquet</th><th class="num">Forecast units</th><th class="num">Stems needed</th></tr>' +
      (f.product_forecast || []).slice(0, 6).map((p) =>
        "<tr><td>" + esc(p.name) + '</td><td class="num">' + p.forecast_units + '</td><td class="num"><b>' + num(p.forecast_stems) + "</b></td></tr>"
      ).join("") + "</table></div>";

  view.innerHTML =
    '<div class="dash-head"><div><h1>AI Demand Forecast &amp; Inventory Advisor</h1>' +
    '<p class="sub">' + esc(f.scenario_label) + ". Calibrated live from SQLite order history" + (f.live_orders_count ? " + " + f.live_orders_count + " live orders" : "") + ".</p></div>" +
    '<div class="dash-controls">' +
    '<div class="periods">' + [7, 14, 30].map((hz) => '<button class="pchip' + (hz === f.horizon ? " on" : "") + '" data-hz="' + hz + '">' + hz + " days</button>").join("") + "</div>" +
    '<div class="periods">' + [["normal", "Normal"], ["holiday", "Holiday Peak"], ["promo", "Promo +20%"]].map((sc) => '<button class="pchip' + (sc[0] === f.scenario ? " on" : "") + '" data-sc="' + sc[0] + '">' + sc[1] + "</button>").join("") + "</div>" +
    '<div class="live-bar"><label><input type="checkbox" id="ai-live"' + (aiIncludeLive ? " checked" : "") + '> Live pulse</label><button class="small-btn" id="ai-refresh">Recalculate</button></div>' +
    "</div></div>" +

    '<div class="grid kpis-exec">' +
    '<div class="card kpi exec"><div class="label">Forecasted Revenue (' + f.horizon + 'd)</div><div class="value">' + kzt(s.forecast_revenue) + '</div><div class="hint">' + kzt(s.avg_daily_revenue) + " / day avg</div></div>" +
    '<div class="card kpi exec"><div class="label">Forecasted Orders</div><div class="value">' + s.forecast_orders + '</div><div class="hint">live pulse x' + f.live_pulse_factor + " · AOV " + kzt(s.avg_order_value) + "</div></div>" +
    '<div class="card kpi exec"><div class="label">Peak Day Forecast</div><div class="value kpi-text">' + (peak ? esc(peak.date + " (" + peak.weekday + ")") : "-") + '</div><div class="hint">' + (peak ? kzt(peak.expected_revenue) + " · ~" + peak.expected_orders + " orders" : "") + "</div></div>" +
    '<div class="card kpi exec ' + (bt.accuracy_pct >= 70 ? "good" : "") + '"><div class="label">Backtest Accuracy (14d)</div><div class="value">' + (bt.test_days ? bt.accuracy_pct + " %" : "N/A") + '</div><div class="hint">' + (bt.test_days ? "MAE " + bt.mae_orders + " orders/day · WAPE " + bt.wape_orders + "%" : "Need 21+ days") + "</div></div>" +
    "</div>" +

    '<div class="card" style="margin-bottom:16px"><h2>Actuals (last 21 days) vs AI Demand Forecast (' + f.horizon + ' days)</h2>' +
    forecastChart(f) +
    '<div class="legend"><span style="--c:#B46A72">historical actual revenue</span><span style="--c:#2D3A47">AI expected revenue</span><span style="--c:#A8B58A">confidence interval</span></div></div>' +

    '<div class="card" style="margin-bottom:16px"><h2>AI Managerial Recommendations</h2><ul class="timeline">' +
    (f.ai_notes || []).map((n) => "<li>" + esc(n) + "</li>").join("") + "</ul></div>" +

    '<div class="grid two"><div class="card"><h2>Predicted bouquet demand (' + f.horizon + ' days)</h2>' +
    '<table><tr><th>Bouquet</th><th class="num">Share</th><th class="num">Forecast</th><th class="num">Est. Revenue</th></tr>' +
    (f.product_forecast || []).slice(0, 10).map((p) =>
      "<tr><td>" + esc(p.name) + (p.live_units > 0 ? ' <span class="chip">+' + p.live_units + " live</span>" : "") + '</td><td class="num">' + p.share_pct + '%</td><td class="num"><b>' + p.forecast_units + '</b></td><td class="num">' + kzt(p.forecast_revenue) + "</td></tr>"
    ).join("") + "</table></div>" + stockPanel + "</div>" +

    '<div class="grid two">' +
    '<div class="card"><h2>Weekday Seasonality Index</h2><p class="muted small">Learned demand multiplier vs average normal day (1.00x = baseline).</p>' +
    barList((f.weekday_indices || []).map((w) => ({ label: w.weekday, val: w.index })), "label", "val", (v) => v.toFixed(2) + "x") +
    "</div>" +
    '<div class="card"><h2>How the AI model works &amp; Backtest validation</h2>' +
    '<p class="muted small">Pure statistical time-series decomposition on real SQLite orders: <b>(Baseline + OLS Trend) &times; Weekday Seasonality &times; Live Velocity &times; Scenario Uplift</b>. Empirical holiday multiplier learned from 14 Feb &amp; 8 Mar is <b>' + s.holiday_uplift + "x</b>.</p>" +
    (bt.test_days
      ? '<div class="note blue" style="margin-bottom:10px"><b>Out-of-sample test (last ' + bt.test_days + ' normal days):</b> Actual ' + bt.actual_orders + " orders vs Predicted " + bt.predicted_orders + " orders · MAE = <b>" + bt.mae_orders + " orders/day</b> (" + kzt(bt.mae_revenue) + ") · WAPE = " + bt.wape_orders + "%.</div>" +
        '<div class="scroll-x"><table><tr><th>Date</th><th class="num">Actual</th><th class="num">Predicted</th><th class="num">Actual ₸</th><th class="num">Pred ₸</th></tr>' +
        bt.points.slice(-6).map((pt) => "<tr><td>" + esc(pt.date) + '</td><td class="num">' + pt.actual_orders + '</td><td class="num">' + pt.predicted_orders + '</td><td class="num">' + num(pt.actual_revenue) + '</td><td class="num">' + num(pt.predicted_revenue) + "</td></tr>").join("") + "</table></div>"
      : '<p class="muted">Not enough history for 14-day backtest.</p>') +
    "</div></div>";

  view.querySelectorAll("[data-hz]").forEach((b) => b.addEventListener("click", () => {
    aiHorizon = Number(b.dataset.hz);
    const y = window.scrollY;
    renderForecast().then(() => window.scrollTo(0, y));
  }));
  view.querySelectorAll("[data-sc]").forEach((b) => b.addEventListener("click", () => {
    aiScenario = b.dataset.sc;
    const y = window.scrollY;
    renderForecast().then(() => window.scrollTo(0, y));
  }));
  $("#ai-live").addEventListener("change", () => {
    aiIncludeLive = $("#ai-live").checked;
    const y = window.scrollY;
    renderForecast().then(() => window.scrollTo(0, y));
  });
  $("#ai-refresh").addEventListener("click", () => {
    const y = window.scrollY;
    renderForecast().then(() => window.scrollTo(0, y));
  });
  growBars(view);
  bindSvgTips(view);
}

/* ------------------------------------------------------------ AI review analysis */
async function renderReviews() {
  const r = await api("/reviews");
  const s = r.summary, t = r.test;
  const sent = (x) => '<span class="' + (x === "positive" ? "sent-pos" : x === "negative" ? "sent-neg" : "sent-unk") + '">' + esc(x) + "</span>";
  const themeItems = Object.keys(s.negative_theme_count).map((k) => ({ label: THEME_NAMES[k] || k, n: s.negative_theme_count[k] }));
  view.innerHTML = "<h1>Review AI</h1>" +
    '<p class="sub">Sentiment and topic analysis of the public 2GIS reviews of Florette. A small rule-based language tool (Russian, Kazakh and English word lists) sorts each review. The owner reads the result and decides what to do.</p>' +
    '<div class="grid kpis" style="grid-template-columns:repeat(4,1fr)">' +
    '<div class="card kpi"><div class="label">Reviews analysed</div><div class="value">' + s.total + '</div><div class="hint">' + s.old_total + " before 5 Dec + " + (s.total - s.old_total) + " new</div></div>" +
    '<div class="card kpi bad"><div class="label">Negative (first ' + s.old_total + ")</div><div class=\"value\">" + s.old_negative + " of " + s.old_total + '</div><div class="hint">' + Math.round(100 * s.old_negative / s.old_total) + " % negative</div></div>" +
    '<div class="card kpi"><div class="label">Test on another shop</div><div class="value">' + t.accuracy + ' %</div><div class="hint">' + t.correct + " of " + t.total + " reviews correct</div></div>" +
    '<div class="card kpi bad"><div class="label">Need a human check</div><div class="value">' + s.flagged + '</div><div class="hint">copied text / review burst</div></div></div>' +
    '<div class="note">On the ' + s.total + ' Florette reviews the program is right in ' + s.sentiment_correct + " cases (" + s.sentiment_accuracy + " %). This number is too good: we wrote the word lists after reading these same reviews. The fair test is the other shop (911 Flowers, " + t.total + " reviews the program had not seen): " + t.accuracy + " % correct.</div>" +
    '<div class="grid two"><div class="card"><h2>What negative reviews complain about</h2>' + barList(themeItems, "label", "n", num, "rose") + '<p class="muted small">Topics found by the AI in the ' + s.manual_negative + ' negative reviews. One review can have several topics.</p></div>' +
    '<div class="card"><h2>Where the AI is wrong</h2><p class="muted small">Test on 911 Flowers: it found ' + t.negative_found + " of " + t.manual_negative + " negative reviews. Kazakh: " + t.kazakh_correct + " of " + t.kazakh_total + " correct. All " + t.errors.length + " mistakes are reviews it could not classify:</p><table>" +
    t.errors.map((e) => "<tr><td>" + esc(e.lang) + "</td><td>" + esc(e.text.slice(0, 70)) + '</td><td class="muted">human: ' + esc(e.manual_sentiment) + ", AI: " + esc(e.ai_sentiment) + "</td></tr>").join("") + "</table></div></div>" +
    '<div class="card" style="margin-bottom:14px"><h2>Reviews of Florette</h2><div class="toolbar" style="margin-bottom:6px"><label style="color:inherit"><input type="checkbox" id="only-old"> Only the ' + s.old_total + " reviews that existed on 3 Dec 2026</label></div><div id=\"rev-table\"></div></div>" +
    '<div class="note blue"><b>Human in the loop.</b> The AI only sorts and counts. Flagged reviews (copied text, many reviews on one day, not verified) are shown to the owner as "check this", they are not deleted or judged by the program. The owner decides about refunds, staff training and answers to customers.</div>';
  const draw = () => {
    const only = $("#only-old").checked;
    const list = r.reviews.filter((x) => !only || x.date < "2026-12-01");
    $("#rev-table").innerHTML = "<table><tr><th>#</th><th>Date</th><th>Review (translated)</th><th>Human</th><th>AI</th><th></th><th>AI topics</th><th>Check</th></tr>" + list.map((x) =>
      "<tr><td>" + x.id + "</td><td>" + esc(x.date) + (x.verified ? '<div class="green small">verified</div>' : "") + "</td><td style=\"max-width:340px\">" + esc(x.text_en) + "<details><summary>original (" + esc(x.lang) + ")</summary>" + esc(x.text) + "</details></td><td>" + sent(x.manual_sentiment) + "</td><td>" + sent(x.ai_sentiment) + "</td><td>" + (x.sentiment_match ? '<span class="ok">&#10003;</span>' : '<span class="no">&#10007;</span>') + "</td><td>" +
      x.ai_themes.map((k) => '<span class="chip">' + esc(THEME_NAMES[k] || k) + "</span>").join("") + "</td><td>" + x.flags.map((f) => '<span class="flag">' + esc(f) + "</span>").join("") + "</td></tr>").join("") + "</table>";
  };
  $("#only-old").addEventListener("input", draw);
  draw();
}

startApp();
