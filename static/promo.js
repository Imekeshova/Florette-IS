/* Florette shop: shows the customer's personal promo code (CRM part, see crm.py). */
"use strict";

let shownPromo = null;

function renderPromo() {
    const box = document.getElementById("my-promo");
    if (!box) return;
    if (!shownPromo) { box.innerHTML = ""; return; }
    const p = shownPromo;
    box.innerHTML = `<div class="promo-box">${t("promo.text", {
        code: `<code>${escapeHtml(p.code)}</code>`,
        pct: Number(p.discount_percent),
        date: escapeHtml(String(p.valid_until).slice(0, 10))
    })} <button type="button" class="small-btn" id="promo-use">${escapeHtml(t("promo.use"))}</button></div>`;
    document.getElementById("promo-use").addEventListener("click", () => {
        document.getElementById("co-promo").value = p.code;
        location.hash = "checkout";
    });
}

async function loadPromo() {
    if (!token) { shownPromo = null; renderPromo(); return; }
    try {
        shownPromo = (await api("/customer/promo")).promo || null;
    } catch (e) {
        shownPromo = null;
    }
    renderPromo();
}

document.addEventListener("langchange", renderPromo);
loadPromo();
