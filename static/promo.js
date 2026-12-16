/* Florette shop: shows the customer's personal promo code (CRM part, see crm.py). */
"use strict";

async function loadPromo() {
    const box = document.getElementById("my-promo");
    if (!box || !token) return;
    try {
        const { promo } = await api("/customer/promo");
        if (!promo) { box.innerHTML = ""; return; }
        box.innerHTML = `
            <div class="promo-box">
                <b>We missed you!</b> Your personal code <code>${escapeHtml(promo.code)}</code>
                gives ${Number(promo.discount_percent)}% off one order until ${escapeHtml(promo.valid_until.slice(0, 10))}.
                <button type="button" class="small-btn" id="promo-use">Use at checkout</button>
            </div>`;
        document.getElementById("promo-use").addEventListener("click", () => {
            document.getElementById("co-promo").value = promo.code;
            location.hash = "checkout";
        });
    } catch (e) {
        box.innerHTML = "";
    }
}
loadPromo();
