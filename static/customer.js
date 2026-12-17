"use strict";

const API = "/api";
let token = localStorage.getItem("customer_token") || "";
let customer = JSON.parse(localStorage.getItem("customer_info") || "null");
let cart = JSON.parse(localStorage.getItem("florette_cart") || "[]");
let products = [];
let lastCreated = [];          // orders created by the last checkout (shown in the payment block)
let trackedId = "";            // order shown in the tracking block
let trackTimer = null;
const STEPS = ["New", "Paid", "Being made", "Photo approved", "Picked up", "Delivered"];
const STATUS_CLASS = { "New": "b-New", "Paid": "b-Paid", "Being made": "b-Being", "Photo approved": "b-Photo", "Picked up": "b-Picked", "Delivered": "b-Delivered" };
const statusBadge = status => `<span class="badge ${STATUS_CLASS[status] || ""}">${escapeHtml(t("st." + status))}</span>`;
const money = n => Number(n || 0).toLocaleString("ru-RU").replace(/ /g, " ") + " ₸";
const photoOf = id => (Number(id) >= 1 && Number(id) <= 20) ? `/static/img/p${Number(id)}.jpg` : `/static/img/bq${((Number(id) - 1) % 10) + 1}.jpg`;

/* ------------------------------------------------------------ product attributes for the filters */
// Main colors of each bouquet, as seen on its photo.
const PRODUCT_COLORS = {
    1: ["red", "white"], 2: ["purple", "orange"], 3: ["red"], 4: ["pink"], 5: ["orange"], 6: ["pink", "white"],
    7: ["purple", "white"], 8: ["red"], 9: ["pink", "white"], 10: ["red", "pink"], 11: ["white", "pink"],
    12: ["red", "white"], 13: ["pink"], 14: ["white"], 15: ["white"], 16: ["red", "pink", "white", "yellow", "purple"],
    17: ["pink"], 18: ["pink", "yellow", "white"], 19: ["pink"], 20: ["blue", "white"]
};
const COLORS = { red: "#C0392B", pink: "#F2A7BB", white: "#FFFFFF", purple: "#B9A3D9", orange: "#F4A77C", yellow: "#F3D46B", blue: "#8FB3E0" };
const FLOWER_WORDS = {
    rose: /\brose/i, tulip: /tulip/i, peony: /peon/i, hydrangea: /hydrangea/i, eustoma: /eustoma|lisianthus/i,
    gypsophila: /gypsophila/i, chrysanthemum: /chrysanthem/i, alstroemeria: /alstroemeria/i
};
const EXTRA_FLOWERS = { 12: ["rose", "chrysanthemum", "eustoma"] };  // "75 mixed stems" basket, from its photo

function flowersOf(p) {
    const text = (p.name || "") + " " + (p.composition || "");
    const list = Object.keys(FLOWER_WORDS).filter(f => FLOWER_WORDS[f].test(text));
    (EXTRA_FLOWERS[p.product_id] || []).forEach(f => { if (!list.includes(f)) list.push(f); });
    return list;
}
function colorsOf(p) {
    if (PRODUCT_COLORS[p.product_id]) return PRODUCT_COLORS[p.product_id];
    const c = (p.composition || "").toLowerCase();
    return Object.keys(COLORS).filter(k => c.includes(k));
}
// Bouquet name and composition in the shop language (the server sends RU / KZ in p.i18n).
function productById(id) {
    return products.find(x => Number(x.product_id) === Number(id));
}
function pName(p) {
    const tr = p && p.i18n && p.i18n[shopLang];
    return (tr && tr.name) || (p && p.name) || "";
}
function pComp(p) {
    const tr = p && p.i18n && p.i18n[shopLang];
    return (tr && tr.composition) || (p && p.composition) || "";
}
// Name for an order or cart line: from the catalog if possible, else the stored English name.
function nameById(id, fallback) {
    const p = productById(id);
    return p ? pName(p) : (fallback || "");
}

// Search text: name, composition, and flower / color names in all three languages.
function searchText(p) {
    const words = [p.name, p.composition];
    Object.values(p.i18n || {}).forEach(tr => words.push(tr.name, tr.composition));
    ["en", "ru", "kk"].forEach(l => {
        flowersOf(p).forEach(f => words.push(I18N[l]["fl." + f]));
        colorsOf(p).forEach(c => words.push(I18N[l]["col." + c]));
    });
    return words.join(" ").toLowerCase();
}

const filters = { q: "", price: "", flower: "", colors: [], sort: "recommended" };

async function api(path, options = {}) {
    let response, data;
    try {
        response = await fetch(API + path, {
        ...options,
        headers: {
            "Content-Type": "application/json",
            ...(token ? { "Authorization": "Bearer " + token } : {}),
            ...(options.headers || {})
        }
        });
        data = await response.json();
    } catch (e) {
        throw new Error(t(response ? "err.generic" : "err.network"));
    }
    if (!response.ok) {
        const err = new Error(serverError(data.error));
        err.status = response.status;
        throw err;
    }
    return data;
}

function escapeHtml(value) {
    return String(value ?? "").replace(/[&<>"']/g, ch => ({
        "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;"
    })[ch]);
}

/* ------------------------------------------------------------ account (panel under the button in the top right corner) */
const accountPanel = document.getElementById("account");
const accountBtn = document.getElementById("account-btn");
const accountBackdrop = document.getElementById("account-backdrop");

function openAccount() {
    accountPanel.hidden = false;
    accountBackdrop.hidden = false;
    accountBtn.setAttribute("aria-expanded", "true");
    const first = accountPanel.querySelector("form:not([hidden]) input, #logout-btn:not([hidden])");
    if (first && !(token && customer)) setTimeout(() => first.focus(), 50);
}
function closeAccount() {
    accountPanel.hidden = true;
    accountBackdrop.hidden = true;
    accountBtn.setAttribute("aria-expanded", "false");
    if (location.hash === "#account") history.replaceState(null, "", location.pathname + location.search);
}
function updateAccountButton() {
    const label = document.getElementById("account-label");
    label.textContent = token && customer ? String(customer.name || "").split(" ")[0] || t("nav.account") : t("acc.login");
    accountBtn.classList.toggle("in", Boolean(token && customer));
}
accountBtn.addEventListener("click", () => accountPanel.hidden ? openAccount() : closeAccount());
accountBackdrop.addEventListener("click", closeAccount);
document.getElementById("account-close").addEventListener("click", closeAccount);
document.getElementById("account-orders").addEventListener("click", closeAccount);
document.addEventListener("keydown", e => { if (e.key === "Escape" && !accountPanel.hidden) closeAccount(); });
window.addEventListener("hashchange", () => { if (location.hash === "#account") openAccount(); });

function showAuth(type) {
    document.getElementById("login-form").hidden = type !== "login";
    document.getElementById("register-form").hidden = type !== "register";
    document.querySelector(".auth-tabs").hidden = false;
    document.getElementById("account-profile").hidden = true;
    document.getElementById("auth-message").textContent = "";
    document.querySelectorAll("[data-auth]").forEach(b => b.classList.toggle("on", b.dataset.auth === type));
}

function showCustomerAccount() {
    document.getElementById("login-form").hidden = true;
    document.getElementById("register-form").hidden = true;
    document.querySelector(".auth-tabs").hidden = true;
    document.getElementById("account-profile").hidden = false;
    document.getElementById("profile-name").textContent = customer?.name || "";
    document.getElementById("profile-phone").textContent = customer?.phone || "";
    document.getElementById("auth-message").textContent = "";
}

function saveToken(data) {
    token = data.token;
    customer = data.customer;
    localStorage.setItem("customer_token", token);
    localStorage.setItem("customer_info", JSON.stringify(customer));
    showCustomerAccount();
    updateAccountButton();
    document.getElementById("checkout-message").textContent = "";
    loadOrders();
    if (trackedId) trackOrder(trackedId);
}

function logout() {
    token = "";
    customer = null;
    localStorage.removeItem("customer_token");
    localStorage.removeItem("customer_info");
    document.getElementById("account-profile").hidden = true;
    document.querySelector(".auth-tabs").hidden = false;
    document.getElementById("login-form").hidden = false;
    document.getElementById("register-form").hidden = true;
    document.getElementById("auth-message").textContent = t("acc.loggedOut");
    document.getElementById("orders-list").innerHTML = "";
    updateAccountButton();
    if (window.loadPromo) loadPromo();  // no token: clears the promo block
}

document.getElementById("register-form").addEventListener("submit", async function(e) {
    e.preventDefault();
    const form = new FormData(this);
    try {
        const result = await api("/auth/register", {
            method: "POST",
            body: JSON.stringify({ name: form.get("name"), phone: form.get("phone"), password: form.get("password") })
        });
        saveToken(result);
        this.reset();
    } catch (error) {
        document.getElementById("auth-message").textContent = error.message;
    }
});

document.getElementById("login-form").addEventListener("submit", async function(e) {
    e.preventDefault();
    const form = new FormData(this);
    // Staff and managers sometimes log in here with their username (no digits): send them to the staff panel.
    const login = String(form.get("phone") || "").trim();
    if (/[a-z]/i.test(login) && !/\d{5,}/.test(login)) {
        try {
            const r = await api("/staff/login", { method: "POST", body: JSON.stringify({ username: login, password: form.get("password") }) });
            sessionStorage.setItem("florette_staff_token", r.token);
            location.href = "/";
        } catch (error) {
            document.getElementById("auth-message").textContent = t("acc.staffWrong");
        }
        return;
    }
    try {
        const result = await api("/auth/login", {
            method: "POST",
            body: JSON.stringify({ phone: form.get("phone"), password: form.get("password") })
        });
        saveToken(result);
        this.reset();
    } catch (error) {
        document.getElementById("auth-message").textContent = error.message;
    }
});

/* ------------------------------------------------------------ catalog with search and filters */
async function loadCatalog() {
    try {
        const data = await api("/catalog");
        products = data.products || [];
        renderFilters();
        renderCatalog();
        renderCart();  // cart lines get names in the shop language
    } catch (error) {
        document.getElementById("product-list").textContent = error.message;
    }
}

function renderFilters() {
    const opt = (v, label, cur) => `<option value="${v}"${v === cur ? " selected" : ""}>${escapeHtml(label)}</option>`;
    document.getElementById("f-price").innerHTML =
        opt("", t("filter.anyPrice"), filters.price) + opt("1", t("filter.p1"), filters.price) +
        opt("2", t("filter.p2"), filters.price) + opt("3", t("filter.p3"), filters.price);
    const used = new Set(products.flatMap(flowersOf));
    document.getElementById("f-flower").innerHTML = opt("", t("filter.anyFlower"), filters.flower) +
        Object.keys(FLOWER_WORDS).filter(f => used.has(f)).map(f => opt(f, t("fl." + f), filters.flower)).join("");
    document.getElementById("f-sort").innerHTML = opt("recommended", t("sort.recommended"), filters.sort) +
        opt("cheap", t("sort.cheap"), filters.sort) + opt("expensive", t("sort.expensive"), filters.sort);
    document.getElementById("f-colors").innerHTML = Object.keys(COLORS).map(c => `
        <button type="button" class="color-chip${filters.colors.includes(c) ? " on" : ""}" data-color="${c}" aria-pressed="${filters.colors.includes(c)}">
            <i style="background:${COLORS[c]}"></i>${escapeHtml(t("col." + c))}
        </button>`).join("");
    document.querySelectorAll("#f-colors [data-color]").forEach(b => b.addEventListener("click", () => {
        const c = b.dataset.color;
        filters.colors = filters.colors.includes(c) ? filters.colors.filter(x => x !== c) : [...filters.colors, c];
        renderFilters();
        renderCatalog();
    }));
}

function filteredProducts() {
    const q = filters.q.trim().toLowerCase();
    let list = products.filter(p => {
        const price = Number(p.price);
        if (filters.price === "1" && price > 15000) return false;
        if (filters.price === "2" && (price < 15000 || price > 30000)) return false;
        if (filters.price === "3" && price <= 30000) return false;
        if (filters.flower && !flowersOf(p).includes(filters.flower)) return false;
        if (filters.colors.length && !filters.colors.some(c => colorsOf(p).includes(c))) return false;
        if (q && !q.split(/\s+/).every(w => searchText(p).includes(w))) return false;
        return true;
    });
    if (filters.sort === "cheap") list = [...list].sort((a, b) => a.price - b.price);
    if (filters.sort === "expensive") list = [...list].sort((a, b) => b.price - a.price);
    return list;
}

function renderCatalog() {
    const list = filteredProducts();
    document.getElementById("f-count").textContent = t("filter.found", { n: list.length });
    document.getElementById("product-list").innerHTML = list.map(p => `
        <article class="card product-card">
            <div class="strip"></div>
            <img src="${photoOf(p.product_id)}" alt="${escapeHtml(pName(p))}" loading="lazy">
            <div class="in">
                <h3>${escapeHtml(pName(p))}</h3>
                <p>${escapeHtml(pComp(p))}</p>
                <div class="tags">${flowersOf(p).map(f => `<span class="ftag">${escapeHtml(t("fl." + f))}</span>`).join("")}
                    <span class="dots">${colorsOf(p).map(c => `<i title="${escapeHtml(t("col." + c))}" style="background:${COLORS[c]}"></i>`).join("")}</span></div>
                <p>${escapeHtml(t("product.stems", { n: Number(p.stems || 0) }))}</p>
                <div class="foot-row">
                    <span class="price">${money(p.price)}</span>
                    <button type="button" class="primary" onclick="addToCart(${Number(p.product_id)}, true)">${escapeHtml(t("product.add"))}</button>
                </div>
            </div>
        </article>`).join("") || `<p class="muted empty-filter">${escapeHtml(t("filter.none"))}</p>`;
}

document.getElementById("f-search").addEventListener("input", e => { filters.q = e.target.value; renderCatalog(); });
document.getElementById("f-price").addEventListener("change", e => { filters.price = e.target.value; renderCatalog(); });
document.getElementById("f-flower").addEventListener("change", e => { filters.flower = e.target.value; renderCatalog(); });
document.getElementById("f-sort").addEventListener("change", e => { filters.sort = e.target.value; renderCatalog(); });
document.getElementById("f-reset").addEventListener("click", () => {
    Object.assign(filters, { q: "", price: "", flower: "", colors: [], sort: "recommended" });
    document.getElementById("f-search").value = "";
    renderFilters();
    renderCatalog();
});

/* ------------------------------------------------------------ cart and checkout */
function saveCart() {
    localStorage.setItem("florette_cart", JSON.stringify(cart));
    renderCart();
}

function addToCart(productId, notify) {
    const product = products.find(p => Number(p.product_id) === Number(productId));
    if (!product) return;
    const item = cart.find(x => Number(x.product_id) === Number(productId));
    if (item) {
        if (item.quantity < 20) item.quantity++;
    } else {
        cart.push({ product_id: Number(product.product_id), name: product.name, price: Number(product.price), quantity: 1 });
    }
    saveCart();
    if (notify) toast(t("product.added") + ": " + pName(product));
}

function changeQuantity(productId, amount) {
    const item = cart.find(x => Number(x.product_id) === Number(productId));
    if (!item) return;
    item.quantity += amount;
    if (item.quantity <= 0) cart = cart.filter(x => Number(x.product_id) !== Number(productId));
    else if (item.quantity > 20) item.quantity = 20;
    saveCart();
}

function renderCart() {
    const container = document.getElementById("cart-items");
    if (!container) return;
    container.innerHTML = cart.map(item => `
        <div class="cart-item">
            <img class="thumb" src="${photoOf(item.product_id)}" alt="">
            <span class="name">${escapeHtml(nameById(item.product_id, item.name))}</span>
            <span class="qty">
                <button type="button" aria-label="-1" onclick="changeQuantity(${Number(item.product_id)}, -1)">−</button>
                <span>${Number(item.quantity)}</span>
                <button type="button" aria-label="+1" onclick="changeQuantity(${Number(item.product_id)}, 1)">+</button>
            </span>
            <strong class="sum">${money(Number(item.price) * Number(item.quantity))}</strong>
        </div>`).join("") || `<p class="empty">${escapeHtml(t("cart.empty"))}</p>`;
    const total = cart.reduce((sum, item) => sum + Number(item.price) * Number(item.quantity), 0);
    document.getElementById("cart-total").textContent = money(total);
    document.getElementById("cart-count").textContent = cart.reduce((sum, item) => sum + Number(item.quantity), 0);
}

document.getElementById("checkout-form").addEventListener("submit", async function(e) {
    e.preventDefault();
    const message = document.getElementById("checkout-message");
    if (!token || !customer) {
        message.textContent = t("co.login");
        openAccount();
        return;
    }
    if (!cart.length) {
        message.textContent = t("co.empty");
        return;
    }
    const form = new FormData(this);
    const deliverySlot = form.get("delivery_slot");
    const address = form.get("address");
    const promoCode = String(form.get("promo_code") || "").trim();
    const created = [];
    try {
        // The server creates one bouquet type per order.
        // A promo code (CRM part) is used once, so it goes only with the first bouquet of the cart.
        for (const [index, item] of cart.entries()) {
            const result = await api("/orders", {
                method: "POST",
                body: JSON.stringify({
                    customer_name: customer.name, phone: customer.phone, channel: "Walk-in",
                    product_id: item.product_id, quantity: item.quantity, address, delivery_slot: deliverySlot,
                    promo_code: index === 0 ? promoCode : ""
                })
            });
            created.push(result);
        }
        cart = [];
        saveCart();
        this.reset();
        message.textContent = t("co.done", { ids: created.map(o => o.order_id).join(", ") });
        lastCreated = created;
        renderPayment();
        if (created[0]) trackOrder(created[0].order_id);
        loadOrders();
        if (window.loadPromo) loadPromo();
    } catch (error) {
        message.textContent = error.message;
    }
});

function renderPayment() {
    document.getElementById("payment-info").innerHTML = lastCreated.map(o => `
        <div class="card order-card">
            <div class="strip"></div>
            <div class="in">
                <div class="muted small">${escapeHtml(t("pay.order"))}</div>
                <h3>${escapeHtml(o.order_id)}</h3>
                <div class="amount">${money(o.amount)}</div>
                ${o.status === "New"
                    ? `<button type="button" class="primary" onclick="payOrder('${escapeHtml(o.order_id)}')">${escapeHtml(t("pay.btn"))}</button>`
                    : statusBadge(o.status)}
            </div>
        </div>`).join("");
}

async function payOrder(orderId) {
    try {
        await api("/payment/demo", { method: "POST", body: JSON.stringify({ order_id: orderId }) });
        toast(t("pay.done"));
        lastCreated = lastCreated.map(o => o.order_id === orderId ? { ...o, status: "Paid" } : o);
        renderPayment();
        trackOrder(orderId);
        loadOrders();
    } catch (error) {
        toast(error.message, true);
    }
}

/* ------------------------------------------------------------ order tracking (visual steps + photo approval) */
document.getElementById("tracking-form").addEventListener("submit", function(e) {
    e.preventDefault();
    trackOrder(String(new FormData(this).get("order_id") || "").trim().toUpperCase());
});

const isImage = link => /^\/uploads\//.test(link || "") || /\.(jpe?g|png|webp|gif)(\?|$)/i.test(link || "");

function stepTimes(order) {
    const times = {};
    (order.log || []).forEach(step => { times[step.status] = step.changed_at; });  // last time wins
    return times;
}

function renderPhotoBlock(order) {
    if (order.status === "Being made" && order.photo_link && !order.photo_approved) {
        const pic = isImage(order.photo_link)
            ? `<img class="photo-check" src="${escapeHtml(order.photo_link)}" alt="">`
            : `<a href="${escapeHtml(order.photo_link)}" target="_blank" rel="noopener">${escapeHtml(t("tr.openPhoto"))}</a>`;
        const actions = token
            ? `<div class="photo-actions">
                   <button type="button" class="primary" id="ph-approve">${escapeHtml(t("tr.approve"))}</button>
                   <button type="button" id="ph-redo">${escapeHtml(t("tr.redo"))}</button>
               </div>
               <div class="redo-box" id="redo-box" hidden>
                   <textarea id="redo-text" rows="2" maxlength="300" placeholder="${escapeHtml(t("tr.redoPh"))}"></textarea>
                   <div class="photo-actions">
                       <button type="button" class="primary" id="redo-send">${escapeHtml(t("tr.send"))}</button>
                       <button type="button" id="redo-cancel">${escapeHtml(t("tr.cancel"))}</button>
                   </div>
               </div>`
            : `<p class="muted small"><a href="#account">${escapeHtml(t("tr.login"))}</a></p>`;
        return `<div class="photo-panel attention">
                    <h4>${escapeHtml(t("tr.check"))}</h4>
                    <p class="muted small">${escapeHtml(t("tr.checkHint"))}</p>
                    ${pic}${actions}
                </div>`;
    }
    if (order.status === "Being made" || order.status === "Paid" || order.status === "New") {
        const note = order.photo_note
            ? `<p class="small"><b>${escapeHtml(t("tr.yourNote"))}</b> ${escapeHtml(order.photo_note)}</p>` : "";
        return order.status === "Being made"
            ? `<div class="photo-panel"><p class="muted small">${escapeHtml(t("tr.waitPhoto"))}</p>${note}</div>` : "";
    }
    if (order.photo_link && isImage(order.photo_link)) {
        return `<div class="photo-panel done"><img class="photo-small" src="${escapeHtml(order.photo_link)}" alt="">
                <span class="green small">✓ ${escapeHtml(t("tr.photoOk"))}</span></div>`;
    }
    return "";
}

async function trackOrder(orderId) {
    if (!orderId) return;
    const box = document.getElementById("tracking-result");
    try {
        const order = await api("/orders/" + encodeURIComponent(orderId));
        trackedId = order.order_id;
        const times = stepTimes(order);
        const current = STEPS.indexOf(order.status);
        const pct = Math.round(current / (STEPS.length - 1) * 100);
        const steps = STEPS.map((s, i) => {
            const cls = i < current ? "done" : i === current ? "current" : "todo";
            return `<li class="${cls}">
                        <span class="dot">${i < current || (i === current && s === "Delivered") ? "✓" : i + 1}</span>
                        <div><b>${escapeHtml(t("st." + s))}</b>
                        <div class="muted small">${escapeHtml(t("sd." + s))}</div></div>
                        <span class="t">${escapeHtml(times[s] || "")}</span>
                    </li>`;
        }).join("");
        box.innerHTML = `
            <div class="track-card">
                <div class="track-head">
                    <img class="thumb" src="${photoOf(order.product_id)}" alt="">
                    <div class="grow">
                        <h3>${escapeHtml(order.order_id)} ${statusBadge(order.status)}</h3>
                        <p class="muted small">${escapeHtml(nameById(order.product_id, order.bouquet))}${order.quantity > 1 ? " ×" + Number(order.quantity) : ""} · ${money(order.amount)}</p>
                    </div>
                </div>
                <div class="progress" role="progressbar" aria-valuenow="${pct}" aria-valuemin="0" aria-valuemax="100"><i style="width:${pct}%"></i></div>
                <ol class="steps">${steps}</ol>
                ${renderPhotoBlock(order)}
                <div class="track-meta">
                    <span><span class="muted small">${escapeHtml(t("tr.delivery"))}</span><br><b>${escapeHtml(order.delivery_slot || "")}</b></span>
                    <span><span class="muted small">${escapeHtml(t("tr.address"))}</span><br><b>${escapeHtml(order.address || "")}</b></span>
                </div>
                ${order.status !== "Delivered" ? `<p class="muted small live">● ${escapeHtml(t("tr.auto"))}</p>` : ""}
            </div>`;
        bindPhotoActions(order.order_id);
        clearInterval(trackTimer);
        if (order.status !== "Delivered") {
            trackTimer = setInterval(() => {
                // refresh quietly, but never while the customer is typing a remake request
                const redo = document.getElementById("redo-box");
                if (document.visibilityState === "visible" && !(redo && !redo.hidden)) trackOrder(trackedId);
            }, 15000);
        }
    } catch (error) {
        box.innerHTML = `<p class="form-msg">${escapeHtml(error.message)}</p>`;
    }
}

function bindPhotoActions(orderId) {
    const approve = document.getElementById("ph-approve");
    if (!approve) return;
    const send = async (decision, comment) => {
        try {
            await api(`/customer/orders/${encodeURIComponent(orderId)}/${decision}`, {
                method: "POST", body: JSON.stringify({ comment: comment || "" })
            });
            toast(decision === "approve" ? t("tr.approved") : t("tr.redoSent"));
            trackOrder(orderId);
            loadOrders();
        } catch (error) {
            toast(error.message, true);
        }
    };
    approve.addEventListener("click", () => send("approve"));
    document.getElementById("ph-redo").addEventListener("click", () => {
        document.getElementById("redo-box").hidden = false;
        document.getElementById("redo-text").focus();
    });
    document.getElementById("redo-cancel").addEventListener("click", () => { document.getElementById("redo-box").hidden = true; });
    document.getElementById("redo-send").addEventListener("click", () => send("redo", document.getElementById("redo-text").value));
}

/* ------------------------------------------------------------ my orders */
async function loadOrders() {
    if (!token) return;
    try {
        if (window.loadPromo) loadPromo();
        const data = await api("/customer/orders");
        const productById = new Map(products.map(p => [Number(p.product_id), p]));
        document.getElementById("orders-list").innerHTML = (data.orders || []).map(order => {
            const product = productById.get(Number(order.product_id));
            const step = STEPS.indexOf(order.status);
            const needPhoto = order.status === "Being made" && order.photo_link && !order.photo_approved;
            return `
                <div class="card order-card${needPhoto ? " need-photo" : ""}">
                    <div class="strip"></div>
                    <div class="in">
                        <div class="row">${statusBadge(order.status)}<span class="muted small">${escapeHtml(order.created_at || "")}</span></div>
                        <h3>${escapeHtml(order.order_id)}</h3>
                        <p class="muted">${escapeHtml(product ? pName(product) : "")}${order.quantity > 1 ? " ×" + Number(order.quantity) : ""}</p>
                        <div class="mini-steps">${STEPS.map((s, i) => `<i class="${i <= step ? "on" : ""}" title="${escapeHtml(t("st." + s))}"></i>`).join("")}</div>
                        ${needPhoto ? `<p class="red small">📷 ${escapeHtml(t("ord.needPhoto"))}</p>` : ""}
                        <div class="amount">${money(order.amount)}</div>
                        <button type="button" onclick="trackOrder('${escapeHtml(order.order_id)}'); location.hash = 'tracking'">${escapeHtml(t("ord.view"))}</button>
                    </div>
                </div>`;
        }).join("") || `<p class="muted">${escapeHtml(t("ord.none"))}</p>`;
    } catch (error) {
        if (error.status === 401) {  // the saved login is no longer valid (for example the demo database was rebuilt)
            logout();
            document.getElementById("auth-message").textContent = t("acc.expired");
            return;
        }
        document.getElementById("orders-list").textContent = error.message;
    }
}

let toastTimer;
function toast(msg, isErr) {
    let el = document.getElementById("toast");
    if (!el) { el = document.createElement("div"); el.id = "toast"; document.body.appendChild(el); }
    el.textContent = msg;
    el.className = "toast" + (isErr ? " err" : "");
    el.hidden = false;
    clearTimeout(toastTimer);
    toastTimer = setTimeout(() => { el.hidden = true; }, 3800);
}

// highlight the nav item of the section being read
const shopLinks = [...document.querySelectorAll("#shop-tabs a[href^='#']")];
function markNav() {
    const y = window.scrollY + 140;
    let current = shopLinks[0];
    shopLinks.forEach(a => { const el = document.querySelector(a.getAttribute("href")); if (el && el.getBoundingClientRect().top + window.scrollY <= y) current = a; });
    shopLinks.forEach(a => a.classList.toggle("on", a === current));
}
window.addEventListener("scroll", markNav, { passive: true });
markNav();

// switching the language redraws everything that is built by JavaScript
document.addEventListener("langchange", () => {
    updateAccountButton();
    renderFilters();
    renderCatalog();
    renderCart();
    renderPayment();
    loadOrders();
    if (trackedId) trackOrder(trackedId);
});

window.showAuth = showAuth;
window.logout = logout;
window.addToCart = addToCart;
window.changeQuantity = changeQuantity;
window.payOrder = payOrder;
window.trackOrder = trackOrder;

updateAccountButton();
loadCatalog().then(() => {
    renderCart();
    if (token && customer) {
        showCustomerAccount();
        loadOrders();
    } else {
        token = "";
        customer = null;
        localStorage.removeItem("customer_token");
        localStorage.removeItem("customer_info");
        showAuth("login");
    }
    openTrackLink();
});

// a link like customer.html#track=FL-0125 opens the tracking of that order
function openTrackLink() {
    const m = location.hash.match(/^#track=(FL-\d+)$/i);
    if (!m) return;
    trackOrder(m[1].toUpperCase());
    document.getElementById("tracking").scrollIntoView();
}
window.addEventListener("hashchange", openTrackLink);

/* ------------------------------------------------------------ bouquet assistant chatbot */
(function initChat() {
    const fab = document.getElementById("chat-fab");
    const panel = document.getElementById("chat-panel");
    const closeBtn = document.getElementById("chat-close");
    const form = document.getElementById("chat-form");
    const input = document.getElementById("chat-input");
    const messages = document.getElementById("chat-messages");
    const suggestions = document.getElementById("chat-suggestions");
    if (!fab || !panel) return;

    let history = [];
    let busy = false;
    let greeted = false;

    function openChat() {
        panel.hidden = false;
        fab.setAttribute("aria-expanded", "true");
        if (!greeted) {
            greeted = true;
            appendBot(t("chat.hello"), [], [t("chat.s1"), t("chat.s2"), t("chat.s3"), t("chat.s4")]);
        }
        setTimeout(() => input.focus(), 100);
    }
    function closeChat() {
        panel.hidden = true;
        fab.setAttribute("aria-expanded", "false");
    }
    fab.addEventListener("click", () => panel.hidden ? openChat() : closeChat());
    // a new language before the first question: greet again in that language
    document.addEventListener("langchange", () => {
        if (history.length) return;
        messages.innerHTML = "";
        greeted = false;
        if (!panel.hidden) openChat();
    });
    closeBtn.addEventListener("click", closeChat);

    function renderMarkdownLite(text) {
        return escapeHtml(text).replace(/\*\*(.+?)\*\*/g, "<b>$1</b>");
    }

    function appendBot(text, items, suggs) {
        const bubble = document.createElement("div");
        bubble.className = "chat-bubble bot";
        bubble.innerHTML = renderMarkdownLite(text);
        if (items && items.length) {
            const box = document.createElement("div");
            box.className = "chat-products";
            items.forEach(p => {
                const row = document.createElement("div");
                row.className = "chat-product";
                row.innerHTML =
                    '<img class="cp-img" src="' + photoOf(p.product_id) + '" alt="">' +
                    '<div class="grow"><div class="cp-name">' + escapeHtml(pName(p)) + '</div>' +
                    '<div class="cp-meta">' + escapeHtml(t("product.stems", { n: Number(p.stems) })) + ' · ' + escapeHtml(pComp(p)) + '</div></div>' +
                    '<div style="text-align:right"><div class="cp-price">' + money(p.price) + '</div>' +
                    '<button type="button" class="primary" data-add="' + Number(p.product_id) + '">' + escapeHtml(t("product.add")) + '</button></div>';
                box.appendChild(row);
            });
            bubble.appendChild(box);
            bubble.querySelectorAll("[data-add]").forEach(btn => {
                btn.addEventListener("click", () => addToCart(Number(btn.dataset.add), true));
            });
        }
        messages.appendChild(bubble);
        messages.scrollTop = messages.scrollHeight;
        renderSuggestions(suggs || []);
    }

    function appendUser(text) {
        const bubble = document.createElement("div");
        bubble.className = "chat-bubble user";
        bubble.textContent = text;
        messages.appendChild(bubble);
        messages.scrollTop = messages.scrollHeight;
    }

    function renderSuggestions(list) {
        suggestions.innerHTML = (list || []).map(s =>
            '<button type="button" data-sugg="' + escapeHtml(s) + '">' + escapeHtml(s) + "</button>"
        ).join("");
        suggestions.querySelectorAll("[data-sugg]").forEach(b => {
            b.addEventListener("click", () => {
                input.value = b.dataset.sugg;
                form.dispatchEvent(new Event("submit", { cancelable: true }));
            });
        });
    }

    form.addEventListener("submit", async (e) => {
        e.preventDefault();
        const text = (input.value || "").trim();
        if (!text || busy) return;
        input.value = "";
        appendUser(text);
        history.push({ role: "user", text });
        busy = true;
        const typing = document.createElement("div");
        typing.className = "chat-typing";
        typing.textContent = "…";
        messages.appendChild(typing);
        messages.scrollTop = messages.scrollHeight;
        try {
            const res = await api("/chat", { method: "POST", body: JSON.stringify({ message: text, history, lang: shopLang }) });
            typing.remove();
            history.push({ role: "bot", text: res.reply });
            appendBot(res.reply || "", res.products || [], res.suggestions || []);
        } catch (err) {
            typing.remove();
            appendBot(t("chat.err") + " " + err.message, [], [t("chat.s2"), t("chat.s1")]);
        } finally {
            busy = false;
            input.focus();
        }
    });
})();
