/* Home page and falling sakura petals. Loaded before app.js (uses its helpers when the page is drawn). */
"use strict";

/* ------------------------------------------------------------ falling petals (canvas, requestAnimationFrame) */
(function startPetals() {
  const canvas = document.getElementById("petals");
  if (!canvas) return;
  const ctx = canvas.getContext("2d");
  const reduce = window.matchMedia && window.matchMedia("(prefers-reduced-motion: reduce)").matches;
  const COLORS = ["#F7C8D3", "#F2B2C2", "#FBD9E2", "#E99DB0", "#FFE4EA", "#F5BFCB"];
  let W = 0, H = 0, petals = [], last = 0;

  function resize() {
    const dpr = Math.min(window.devicePixelRatio || 1, 2);
    W = window.innerWidth; H = window.innerHeight;
    canvas.width = Math.round(W * dpr); canvas.height = Math.round(H * dpr);
    ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    const want = Math.max(16, Math.min(44, Math.round(W * H / 42000)));
    while (petals.length < want) petals.push(make(true));
    petals.length = want;
  }
  function make(initial) {
    return {
      x: Math.random() * W, y: initial ? Math.random() * H : -24 - Math.random() * 120,
      s: 6 + Math.random() * 9, vy: 26 + Math.random() * 40, vx: 6 + Math.random() * 18,
      rot: Math.random() * 6.28, vr: (Math.random() - 0.5) * 1.5,
      sw: Math.random() * 6.28, sws: 0.5 + Math.random() * 0.9, amp: 14 + Math.random() * 30,
      flip: Math.random() * 6.28, vf: 1 + Math.random() * 2.2,
      col: COLORS[(Math.random() * COLORS.length) | 0], a: 0.5 + Math.random() * 0.42
    };
  }
  function drawPetal(p) {
    const s = p.s;
    ctx.save();
    ctx.translate(p.x + Math.sin(p.sw) * p.amp, p.y);
    ctx.rotate(p.rot);
    ctx.scale(1, 0.5 + 0.5 * Math.abs(Math.cos(p.flip)));
    ctx.globalAlpha = p.a;
    ctx.fillStyle = p.col;
    ctx.beginPath();
    ctx.moveTo(0, -s);
    ctx.bezierCurveTo(s * 0.95, -s * 0.7, s * 0.8, s * 0.55, 0, s);
    ctx.bezierCurveTo(-s * 0.8, s * 0.55, -s * 0.95, -s * 0.7, 0, -s);
    ctx.fill();
    ctx.globalAlpha = p.a * 0.5;
    ctx.fillStyle = "#E58FA4";
    ctx.beginPath();
    ctx.ellipse(0, s * 0.55, s * 0.16, s * 0.3, 0, 0, 6.3);
    ctx.fill();
    ctx.restore();
  }
  function frame(t) {
    const dt = Math.min(0.05, (t - last) / 1000 || 0.016);
    last = t;
    ctx.clearRect(0, 0, W, H);
    for (let i = 0; i < petals.length; i++) {
      const p = petals[i];
      p.y += p.vy * dt; p.x += p.vx * dt; p.rot += p.vr * dt; p.sw += p.sws * dt; p.flip += p.vf * dt;
      if (p.y > H + 30 || p.x > W + 80) petals[i] = make(false);
      drawPetal(petals[i]);
    }
    if (!document.hidden) requestAnimationFrame(frame);
  }
  window.addEventListener("resize", resize);
  document.addEventListener("visibilitychange", () => { if (!document.hidden) { last = performance.now(); requestAnimationFrame(frame); } });
  resize();
  if (reduce) { ctx.clearRect(0, 0, W, H); petals.forEach(drawPetal); } else { requestAnimationFrame(frame); }
})();

/* ------------------------------------------------------------ sakura artwork (SVG, drawn by code) */
function sakuraArt() {
  let seed = 7;
  const rnd = () => { seed = (seed * 16807) % 2147483647; return (seed - 1) / 2147483646; };
  function blossom(x, y, r, rot) {
    let g = '<g transform="translate(' + x + " " + y + ") rotate(" + rot + ')">';
    for (let i = 0; i < 5; i++) g += '<ellipse cx="0" cy="' + (-r * 0.62) + '" rx="' + (r * 0.46) + '" ry="' + (r * 0.72) + '" fill="url(#petalG)" transform="rotate(' + (i * 72) + ')"/>';
    g += '<circle r="' + (r * 0.16) + '" fill="#B46A72"/>';
    for (let i = 0; i < 7; i++) {
      const a = i * 51.4 * Math.PI / 180, l = r * (0.42 + rnd() * 0.12);
      g += '<line x1="0" y1="0" x2="' + (Math.cos(a) * l).toFixed(1) + '" y2="' + (Math.sin(a) * l).toFixed(1) + '" stroke="#B46A72" stroke-width="1.4"/><circle cx="' + (Math.cos(a) * l).toFixed(1) + '" cy="' + (Math.sin(a) * l).toFixed(1) + '" r="' + (r * 0.05) + '" fill="#8E4A55"/>';
    }
    return g + "</g>";
  }
  function leaf(x, y, r, rot) {
    return '<ellipse cx="' + x + '" cy="' + y + '" rx="' + r + '" ry="' + (r * 0.45) + '" fill="#A8B58A" opacity=".9" transform="rotate(' + rot + " " + x + " " + y + ')"/>';
  }
  const branches = [
    "M 640 30 C 540 80 500 150 400 190 S 220 250 90 238",
    "M 470 150 C 450 220 400 260 330 330 S 250 440 215 520",
    "M 400 190 C 430 250 470 290 500 360",
    "M 250 245 C 220 190 190 160 130 140"
  ];
  let s = '<svg viewBox="0 0 600 624" xmlns="http://www.w3.org/2000/svg" role="img" aria-label="Cherry blossom branch">' +
    '<defs><linearGradient id="bgG" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#F4BFCD"/><stop offset=".45" stop-color="#FFF1E2"/><stop offset="1" stop-color="#C6D49F"/></linearGradient>' +
    '<radialGradient id="sunG" cx=".5" cy=".5" r=".5"><stop offset="0" stop-color="#fff" stop-opacity=".95"/><stop offset="1" stop-color="#fff" stop-opacity="0"/></radialGradient>' +
    '<radialGradient id="petalG" cx=".5" cy=".8" r=".9"><stop offset="0" stop-color="#F2A9BB"/><stop offset=".6" stop-color="#F9D0DA"/><stop offset="1" stop-color="#FFEFF3"/></radialGradient>' +
    '<filter id="blur8"><feGaussianBlur stdDeviation="9"/></filter><filter id="blur3"><feGaussianBlur stdDeviation="2.2"/></filter></defs>' +
    '<rect width="600" height="624" fill="url(#bgG)"/><circle cx="330" cy="250" r="230" fill="url(#sunG)"/>';
  for (let i = 0; i < 12; i++) s += '<circle cx="' + (rnd() * 600) + '" cy="' + (rnd() * 624) + '" r="' + (14 + rnd() * 34) + '" fill="' + (rnd() > .5 ? "#fff" : "#E6EDCF") + '" opacity="' + (0.25 + rnd() * 0.3) + '" filter="url(#blur8)"/>';
  // far blossoms (blurred, behind)
  s += '<g filter="url(#blur3)" opacity=".75">';
  for (let i = 0; i < 9; i++) s += blossom(60 + rnd() * 480, 380 + rnd() * 220, 26 + rnd() * 18, rnd() * 360);
  s += "</g>";
  s += '<g class="sway">';
  branches.forEach((d, i) => { s += '<path d="' + d + '" fill="none" stroke="#7A5156" stroke-width="' + (i === 0 ? 13 : i === 1 ? 9 : 6) + '" stroke-linecap="round"/>'; });
  for (let i = 0; i < 16; i++) s += leaf(90 + rnd() * 520, 40 + rnd() * 330, 14 + rnd() * 9, rnd() * 180);
  const spots = [[560, 60], [520, 100], [470, 150], [420, 175], [372, 200], [320, 222], [260, 240], [180, 245], [120, 240], [440, 215], [345, 300], [300, 345], [250, 430], [225, 500], [480, 330], [500, 355], [160, 150], [130, 140], [210, 175], [415, 120], [590, 40]];
  spots.forEach((p) => { s += blossom(p[0] + rnd() * 18 - 9, p[1] + rnd() * 18 - 9, 25 + rnd() * 14, rnd() * 360); });
  [[395, 135], [295, 190], [205, 205], [490, 270], [350, 395]].forEach((p) => { s += blossom(p[0], p[1], 17 + rnd() * 6, rnd() * 360); });
  s += "</g></svg>";
  return s;
}

/* ------------------------------------------------------------ home view */
const STEP_TEXT = [
  ["New", "Every channel gets one order number"],
  ["Paid", "Kaspi QR or transfer is confirmed"],
  ["Being made", "The florist follows the fixed recipe"],
  ["Photo approved", "The customer approves the real bouquet"],
  ["Picked up", "The courier takes it, the time is saved"],
  ["Delivered", "Time is checked against the slot"]
];

async function renderHome() {
  const d = await api("/dashboard");
  const k = d.kpi;
  const next = d.active.length ? d.active[0] : null;
  const dateTxt = next ? new Date(next.delivery_slot.replace(" ", "T")).toLocaleDateString("en-GB", { weekday: "short", day: "numeric", month: "short" }).toUpperCase().replace(",", "") : "";
  const hm = next ? next.delivery_slot.slice(11, 16) : "--:--";
  view.innerHTML =
    '<section class="hero"><div>' +
    '<a class="chip-open" href="#orders"><b>' + d.active.length + "</b> open orders right now &nbsp;&rarr;</a>" +
    '<h1>Flowers that<br>look like the <span class="u">photo.<svg viewBox="0 0 220 16" preserveAspectRatio="none"><path d="M2 10 C 40 2, 70 14, 110 8 S 180 4, 218 9" fill="none" stroke="#A8B58A" stroke-width="5" stroke-linecap="round"/></svg></span></h1>' +
    '<p class="lead">One order register for Instagram, WhatsApp and TikTok. The customer approves a photo of the bouquet, the courier takes it only after that, and every step gets a time.</p>' +
    '<div class="cta"><a class="btn primary" href="#orders" id="hero-new">Create an order &nbsp;&rarr;</a><a class="link" href="#dashboard">Open the dashboard</a></div>' +
    '<div class="hero-stats"><div class="avatars"><i style="background:#F7C8D3">FL</i><i style="background:#A8B58A">OR</i><i style="background:#A9B7C6">KZ</i></div><span>' + num(k.orders) + " orders in the demo data · " + k.on_time_percent + " % delivered on time · " + k.repeat_percent + " % come back</span></div>" +
    '</div><div class="blob-wrap"><div class="blob">' + sakuraArt() + "</div>" +
    '<div class="float-card"><a class="go" href="#orders" aria-label="Open orders">&rarr;</a><div class="lab">NEXT DELIVERY</div>' +
    (next
      ? '<div class="ttl">' + esc(next.bouquet) + '</div><div class="when">' + esc(dateTxt) + '</div><div class="big">' + esc(hm) + '</div><div class="where">' + esc(next.order_id) + " · " + esc(next.customer_name) + " · " + esc(next.status) + "</div>"
      : '<div class="ttl">No open orders</div><div class="big">--:--</div><div class="where">Create one to see it here</div>') +
    "</div></div></section>" +
    '<div class="sec-head"><h2>How an order moves</h2><a href="#orders">Open the orders &rarr;</a></div>' +
    '<div class="grid steps">' + STEP_TEXT.map((s, i) => '<div class="card step"><div class="n">' + (i + 1) + "</div><h3>" + s[0] + "</h3><p>" + s[1] + "</p></div>").join("") + "</div>" +
    '<div class="sec-head"><h2>Orders in progress</h2><a href="#orders">All orders &rarr;</a></div>' +
    (d.active.length
      ? '<div class="grid cards3">' + d.active.slice(0, 3).map((o) =>
        '<a class="card order-card" href="#orders" style="text-decoration:none;color:inherit"><div class="strip"></div><img src="' + bqImg(o.product_id || 1) + '" alt="" style="width:100%;height:180px;object-fit:cover;display:block"><div class="in">' + badge(o.status) + (o.overdue ? ' <span class="red">overdue</span>' : "") + "<h3>" + esc(o.bouquet) + '</h3><div class="meta">' + esc(o.order_id) + " · " + esc(o.customer_name) + '</div><div><b>' + esc(o.delivery_slot) + "</b></div></div></a>").join("") + "</div>"
      : '<div class="card" style="margin-bottom:44px"><p class="muted">No open orders. Create the first one.</p></div>') +
    '<div class="sec-head"><h2>What the reviews told us</h2><a href="#reviews">Review AI &rarr;</a></div>' +
    '<div class="grid cards3"><div class="card fix-card"><div class="big">5 of 9</div><p>negative reviews say the bouquet did not look like the photo.</p><div class="arrow">Fix: the customer approves a photo first</div></div>' +
    '<div class="card fix-card sage"><div class="big">105 min</div><p>late, according to one customer who requested delivery at 09:00 and received the order at 10:45.</p><div class="arrow">Fix: time stamps and a late flag</div></div>' +
    '<div class="card fix-card sky"><div class="big">3 chats</div><p>Instagram, WhatsApp and TikTok orders can be entered in the same staff register.</p><div class="arrow">Fix: one register with numbers</div></div></div>' +
    '<div class="cta-band"><div><h2>Try the system</h2><p>Create an order, attach a photo, approve it and send the courier. Watch the dashboard change.</p></div><div style="display:flex;gap:12px;flex-wrap:wrap"><a class="btn sage" href="#dashboard">See the dashboard</a><a class="btn primary" href="#orders" id="cta-new">Create an order</a></div></div>';
  const openForm = () => setTimeout(() => { const b = document.getElementById("new-order"); if (b) b.click(); }, 450);
  ["hero-new", "cta-new"].forEach((id) => { const el = document.getElementById(id); if (el) el.addEventListener("click", openForm); });
}
