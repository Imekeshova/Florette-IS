"use strict";

const API = "/api";
let token = localStorage.getItem("customer_token") || "";
let customer = JSON.parse(localStorage.getItem("customer_info") || "null");
let cart = JSON.parse(localStorage.getItem("florette_cart") || "[]");
let products = [];
const STATUS_CLASS = { "New": "b-New", "Paid": "b-Paid", "Being made": "b-Being", "Photo approved": "b-Photo", "Picked up": "b-Picked", "Delivered": "b-Delivered" };
const statusBadge = status => `<span class="badge ${STATUS_CLASS[status] || ""}">${escapeHtml(status)}</span>`;
const money = n => Number(n || 0).toLocaleString("en-US") + " ₸";

async function api(path, options = {}) {
    const response = await fetch(API + path, {
        ...options,
        headers: {
            "Content-Type": "application/json",
            ...(token ? { "Authorization": "Bearer " + token } : {}),
            ...(options.headers || {})
        }
    });
    const data = await response.json();
    if (!response.ok) throw new Error(data.error || "Request failed");
    return data;
}

function escapeHtml(value) {
    return String(value ?? "").replace(/[&<>"']/g, ch => ({
        "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;"
    })[ch]);
}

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
    document.getElementById("profile-name").textContent = customer?.name || "Customer";
    document.getElementById("profile-phone").textContent = customer?.phone || "";
    document.getElementById("auth-message").textContent = "";
}

function saveToken(data) {
    token = data.token;
    customer = data.customer;
    localStorage.setItem("customer_token", token);
    localStorage.setItem("customer_info", JSON.stringify(customer));
    showCustomerAccount();
    loadOrders();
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
    document.getElementById("auth-message").textContent = "You have logged out.";
    document.getElementById("orders-list").innerHTML = "";
}

document.getElementById("register-form").addEventListener("submit", async function(e) {
    e.preventDefault();
    const form = new FormData(this);
    try {
        const result = await api("/auth/register", {
            method: "POST",
            body: JSON.stringify({
                name: form.get("name"),
                phone: form.get("phone"),
                password: form.get("password")
            })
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
    try {
        const result = await api("/auth/login", {
            method: "POST",
            body: JSON.stringify({
                phone: form.get("phone"),
                password: form.get("password")
            })
        });
        saveToken(result);
        this.reset();
    } catch (error) {
        document.getElementById("auth-message").textContent = error.message;
    }
});

async function loadCatalog() {
    try {
        const data = await api("/catalog");
        products = data.products || [];
        // Use the bouquet photos bundled with the project. Instagram post URLs
        // are web pages, not direct image files, so they cannot be used in <img>.
        const bouquetPhotos = [9, 9, 10, 4, 8, 6, 3, 10, 2, 5, 7, 1];
        document.getElementById("product-list").innerHTML = products.map(p => {
            const photoNumber = bouquetPhotos[(Number(p.product_id) - 1) % bouquetPhotos.length] || 1;
            return `
            <article class="card product-card">
                <div class="strip"></div>
                <img src="/static/img/bq${photoNumber}.jpg" alt="${escapeHtml(p.name)}" loading="lazy">
                <div class="in">
                    <h3>${escapeHtml(p.name)}</h3>
                    <p>${escapeHtml(p.composition || "")}</p>
                    <p>${Number(p.stems || 0)} stems</p>
                    <div class="foot-row">
                        <span class="price">${money(p.price)}</span>
                        <button type="button" class="primary" onclick="addToCart(${Number(p.product_id)})">Add to cart</button>
                    </div>
                </div>
            </article>
        `;
        }).join("");
    } catch (error) {
        document.getElementById("product-list").textContent = error.message;
    }
}

function saveCart() {
    localStorage.setItem("florette_cart", JSON.stringify(cart));
    renderCart();
}

function addToCart(productId) {
    const product = products.find(p => Number(p.product_id) === Number(productId));
    if (!product) return;
    const item = cart.find(x => Number(x.product_id) === Number(productId));
    if (item) {
        if (item.quantity < 20) item.quantity++;
    } else {
        cart.push({
            product_id: Number(product.product_id),
            name: product.name,
            price: Number(product.price),
            quantity: 1
        });
    }
    saveCart();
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
            <span class="name">${escapeHtml(item.name)}</span>
            <span class="qty">
                <button type="button" aria-label="Remove one" onclick="changeQuantity(${Number(item.product_id)}, -1)">−</button>
                <span>${Number(item.quantity)}</span>
                <button type="button" aria-label="Add one" onclick="changeQuantity(${Number(item.product_id)}, 1)">+</button>
            </span>
            <strong class="sum">${money(Number(item.price) * Number(item.quantity))}</strong>
        </div>
    `).join("") || '<p class="empty">Your cart is empty. Pick a bouquet from the catalog.</p>';
    const total = cart.reduce((sum, item) => sum + Number(item.price) * Number(item.quantity), 0);
    document.getElementById("cart-total").textContent = money(total);
    document.getElementById("cart-count").textContent =
        cart.reduce((sum, item) => sum + Number(item.quantity), 0);
}

document.getElementById("checkout-form").addEventListener("submit", async function(e) {
    e.preventDefault();
    const message = document.getElementById("checkout-message");
    if (!token || !customer) {
        message.textContent = "Please log in before placing an order.";
        location.hash = "account";
        return;
    }
    if (!cart.length) {
        message.textContent = "Your cart is empty.";
        return;
    }

    const form = new FormData(this);
    const deliverySlot = form.get("delivery_slot");
    const address = form.get("address");
    const promoCode = String(form.get("promo_code") || "").trim();
    const created = [];

    try {
        // The existing server creates one bouquet type per order.
        // A promo code (CRM part) is used once, so it goes only with the first bouquet of the cart.
        for (const [index, item] of cart.entries()) {
            const result = await api("/orders", {
                method: "POST",
                body: JSON.stringify({
                    customer_name: customer.name,
                    phone: customer.phone,
                    channel: "Walk-in",
                    product_id: item.product_id,
                    quantity: item.quantity,
                    address,
                    delivery_slot: deliverySlot,
                    promo_code: index === 0 ? promoCode : ""
                })
            });
            created.push(result);
        }

        cart = [];
        saveCart();
        this.reset();

        const ids = created.map(o => o.order_id).join(", ");
        message.textContent = "Order created successfully: " + ids;

        const first = created[0];
        document.getElementById("payment-info").innerHTML = created.map(o => `
            <div class="card order-card">
                <div class="strip"></div>
                <div class="in">
                    <div class="muted small">Order</div>
                    <h3>${escapeHtml(o.order_id)}</h3>
                    <div class="amount">${money(o.amount)}</div>
                    <button type="button" class="primary" onclick="payOrder('${escapeHtml(o.order_id)}')">Pay (test mode)</button>
                </div>
            </div>
        `).join("");
        if (first) {
            document.getElementById("tracking-result").textContent =
                "Your order number: " + first.order_id;
        }
        loadOrders();
    } catch (error) {
        message.textContent = error.message;
    }
});

async function payOrder(orderId) {
    const box = document.getElementById("payment-info");
    try {
        const result = await api("/payment/demo", {
            method: "POST",
            body: JSON.stringify({ order_id: orderId })
        });
        toast(result.message || "Payment completed.");
        trackOrder(orderId);
        loadOrders();
    } catch (error) {
        toast(error.message, true);
    }
}

document.getElementById("tracking-form").addEventListener("submit", function(e) {
    e.preventDefault();
    const orderId = new FormData(this).get("order_id");
    trackOrder(orderId);
});

async function trackOrder(orderId) {
    try {
        const order = await api("/orders/" + encodeURIComponent(orderId));
        const history = (order.log || []).map(step => `
            <li>${escapeHtml(step.status)}<span class="t">${escapeHtml(step.changed_at)}</span></li>
        `).join("");
        document.getElementById("tracking-result").innerHTML = `
            <div class="track-card">
                <div class="row" style="display:flex;justify-content:space-between;gap:10px;align-items:center;flex-wrap:wrap">
                    <h3 style="margin:0">${escapeHtml(order.order_id)}</h3>
                    ${statusBadge(order.status)}
                </div>
                <p>${escapeHtml(order.bouquet || order.name || "")}</p>
                <p class="muted small">Delivery: ${escapeHtml(order.delivery_slot || "")}</p>
                <ul class="timeline">${history}</ul>
            </div>`;
    } catch (error) {
        document.getElementById("tracking-result").innerHTML = `<p class="form-msg">${escapeHtml(error.message)}</p>`;
    }
}

async function loadOrders() {
    if (!token) return;
    try {
        if (window.loadPromo) loadPromo();
        const data = await api("/customer/orders");
        const productById = new Map(products.map(p => [Number(p.product_id), p]));
        document.getElementById("orders-list").innerHTML = (data.orders || []).map(order => {
            const product = productById.get(Number(order.product_id));
            return `
                <div class="card order-card">
                    <div class="strip"></div>
                    <div class="in">
                        ${statusBadge(order.status)}
                        <h3>${escapeHtml(order.order_id)}</h3>
                        <p class="muted">${escapeHtml(product ? product.name : "Bouquet")}</p>
                        <div class="amount">${money(order.amount)}</div>
                        <button type="button" onclick="trackOrder('${escapeHtml(order.order_id)}'); location.hash = 'tracking'">View order</button>
                    </div>
                </div>`;
        }).join("") || '<p class="muted">No orders yet.</p>';
    } catch (error) {
        document.getElementById("orders-list").textContent = error.message;
    }
}

let toastTimer;
function toast(msg, isErr) {
    let t = document.getElementById("toast");
    if (!t) { t = document.createElement("div"); t.id = "toast"; document.body.appendChild(t); }
    t.textContent = msg;
    t.className = "toast" + (isErr ? " err" : "");
    t.hidden = false;
    clearTimeout(toastTimer);
    toastTimer = setTimeout(() => { t.hidden = true; }, 3800);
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

window.showAuth = showAuth;
window.logout = logout;
window.addToCart = addToCart;
window.changeQuantity = changeQuantity;
window.payOrder = payOrder;
window.trackOrder = trackOrder;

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
});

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
            appendBot(
                "Сәлем! Я помощник Florette.\nНапишите, что ищете — бюджет, цветок или повод.\nНапример: «розы до 20 000» или «маме на день рождения».",
                [],
                ["Розы до 20 000 ₸", "Тюльпаны", "Недорогой букет", "На 8 марта"]
            );
        }
        setTimeout(() => input.focus(), 100);
    }
    function closeChat() {
        panel.hidden = true;
        fab.setAttribute("aria-expanded", "false");
    }
    fab.addEventListener("click", () => panel.hidden ? openChat() : closeChat());
    closeBtn.addEventListener("click", closeChat);

    function renderMarkdownLite(text) {
        return escapeHtml(text).replace(/\*\*(.+?)\*\*/g, "<b>$1</b>");
    }

    function appendBot(text, products, suggs) {
        const bubble = document.createElement("div");
        bubble.className = "chat-bubble bot";
        bubble.innerHTML = renderMarkdownLite(text);
        if (products && products.length) {
            const box = document.createElement("div");
            box.className = "chat-products";
            products.forEach(p => {
                const row = document.createElement("div");
                row.className = "chat-product";
                row.innerHTML =
                    '<div><div class="cp-name">' + escapeHtml(p.name) + '</div>' +
                    '<div class="cp-meta">' + Number(p.stems) + ' stems · ' + escapeHtml(p.composition || "") + '</div></div>' +
                    '<div style="text-align:right"><div class="cp-price">' + money(p.price) + '</div>' +
                    '<button type="button" class="primary" data-add="' + Number(p.product_id) + '">В корзину</button></div>';
                box.appendChild(row);
            });
            bubble.appendChild(box);
            bubble.querySelectorAll("[data-add]").forEach(btn => {
                btn.addEventListener("click", () => {
                    addToCart(Number(btn.dataset.add));
                    toast("Добавлено в корзину");
                });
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
        typing.textContent = "Печатает…";
        messages.appendChild(typing);
        messages.scrollTop = messages.scrollHeight;
        try {
            const res = await api("/chat", {
                method: "POST",
                body: JSON.stringify({ message: text, history })
            });
            typing.remove();
            history.push({ role: "bot", text: res.reply });
            appendBot(res.reply || "", res.products || [], res.suggestions || []);
        } catch (err) {
            typing.remove();
            appendBot("Не удалось ответить: " + err.message, [], ["Розы", "До 20 000 ₸"]);
        } finally {
            busy = false;
            input.focus();
        }
    });
})();
