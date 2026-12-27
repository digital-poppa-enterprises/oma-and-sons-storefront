/**
 * cart.js — Oma & Sons · Cart Page
 * ==================================
 * Renders the cart from localStorage, handles quantity changes,
 * line removal, delivery method selection, and the WhatsApp
 * checkout redirect.
 *
 * CHANGED from original:
 *   - No backend cart API calls — cart is 100% localStorage
 *   - "Proceed to Checkout" calls proceedToWhatsApp() from app.js
 *     which builds the message and opens wa.me in a new tab,
 *     then clears the cart.
 */

import {
  renderHeader,
  renderFooter,
  renderWhatsAppWidget,
  getCart,
  changeCartQty,
  removeFromCart,
  clearCart,
  formatNaira,
  DELIVERY_FEES,
  IMG_FALLBACK,
  proceedToWhatsApp,
  tryRecordOrder,
  resolveUrl,
  cartCount,
  showToast,
} from "./app.js";

// ============================================================
// COMPACT MOBILE HEADER
// ============================================================

function renderCompactHeader() {
  const wrap = document.getElementById("compact-header");
  if (!wrap) return;
  const count = cartCount();
  wrap.innerHTML = `
    <header class="mobile-compact-header mobile-only">
      <button onclick="window.history.back()" aria-label="Go back">
        <svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 24 24" fill="none"
             stroke="currentColor" stroke-width="1.7" stroke-linecap="round" stroke-linejoin="round">
          <polyline points="15 18 9 12 15 6"/>
        </svg>
      </button>
      <a href="index.html" class="mobile-compact-logo" aria-label="Home">
        <img src="assets/oma-and-sons-logo_45cb3b46.png" alt="Omawhiyte & Sons" />
      </a>
      <a href="cart.html" class="icon-badge-wrap" aria-label="My cart">
        <svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 24 24" fill="none"
             stroke="currentColor" stroke-width="1.7" stroke-linecap="round" stroke-linejoin="round">
          <path d="M6 2 3 6v14a2 2 0 002 2h14a2 2 0 002-2V6l-3-4z"/>
          <line x1="3" y1="6" x2="21" y2="6"/>
          <path d="M16 10a4 4 0 01-8 0"/>
        </svg>
        ${count > 0 ? `<span class="icon-badge">${count > 99 ? "99+" : count}</span>` : ""}
      </a>
    </header>`;
}

renderHeader();
renderCompactHeader();
renderFooter();
renderWhatsAppWidget();

// ============================================================
// STATE
// ============================================================

let deliveryMethod = "standard";

// ============================================================
// DOM REFERENCES
// ============================================================

const cartLayout     = document.getElementById("cart-layout");
const emptyCart      = document.getElementById("empty-cart");
const linesWrap      = document.getElementById("cart-lines");
const itemsLabel     = document.getElementById("items-label");
const subtotalVal    = document.getElementById("subtotal-value");
const deliveryFeeEl  = document.getElementById("delivery-fee");
const totalVal       = document.getElementById("total-value");
const deliverySel    = document.getElementById("delivery-method");
const checkoutBtn    = document.getElementById("checkout-btn");
const noticeBanner   = document.getElementById("order-sent-notice");

// ============================================================
// NOTICE HELPERS
// ============================================================

/**
 * Show a neutral informational notice above the cart.
 * Does NOT say "order confirmed" or "payment confirmed".
 * @param {string} html  — trusted HTML (constructed internally only, never from user input)
 */
function showNotice(html) {
  if (!noticeBanner) return;
  noticeBanner.innerHTML = `
    <div style="background:#f0fdf4;border:1px solid #bbf7d0;color:#166534;
                padding:14px 18px;border-radius:8px;margin:14px 0;
                font-size:14px;line-height:1.5">
      ${html}
    </div>`;
  noticeBanner.style.display = "";
}

/**
 * Show a yellow fallback banner when the browser blocked the popup.
 *
 * The cart is NOT cleared here — the customer has not yet been handed off.
 * When the customer clicks "Open WhatsApp →":
 *   1. tryRecordOrder() is called once (duplicate-submission guard prevents
 *      a second call if the button is clicked more than once).
 *   2. The cart is cleared.
 *   3. The notice updates to the neutral sent-notice.
 *
 * The fallback link is a plain <a href> so the browser treats the click
 * as a direct navigation — no popup blocker applies to anchor clicks.
 *
 * @param {string} url            — full wa.me URL with pre-filled message
 * @param {string} ref            — order reference
 * @param {Array}  lines          — cart lines (for backend recording)
 * @param {number} total          — grand total (for backend recording)
 * @param {string} deliveryMethod — delivery method (for backend recording)
 */
function showPopupBlockedFallback(url, ref, lines, total, deliveryMethod) {
  if (!noticeBanner) return;

  noticeBanner.innerHTML = `
    <div id="fallback-banner"
         style="background:#fefce8;border:1px solid #fde68a;color:#78350f;
                padding:14px 18px;border-radius:8px;margin:14px 0;
                font-size:14px;line-height:1.5">
      <strong>Your browser blocked the WhatsApp tab.</strong><br>
      Your cart has been kept. Tap the button below to open WhatsApp —
      your order details and reference <strong>${ref}</strong> are pre-filled.
      <br><br>
      <a id="fallback-wa-link"
         href="${url}"
         target="_blank"
         rel="noreferrer"
         style="display:inline-block;background:#25d366;color:#fff;
                padding:10px 20px;border-radius:6px;font-weight:600;
                text-decoration:none">
        Open WhatsApp to continue your order →
      </a>
      <br><br>
      <small>Your cart will be cleared once you tap the button above.</small>
    </div>`;
  noticeBanner.style.display = "";

  // Guard: ensure tryRecordOrder fires exactly once even if the link is clicked
  // multiple times (e.g. the customer double-taps).
  let recordingFired = false;

  document.getElementById("fallback-wa-link")?.addEventListener("click", () => {
    if (!recordingFired) {
      recordingFired = true;
      // keepalive: true tells the browser to keep this fetch alive even if
      // the page navigates away before the response arrives — which is likely
      // since the customer is about to open WhatsApp.
      tryRecordOrder(ref, lines, total, deliveryMethod, true).catch(() => {});
    }

    // Write sessionStorage so a page reload shows the sent-notice correctly.
    sessionStorage.setItem("oma_whatsapp_sent",   ref);
    sessionStorage.setItem("oma_whatsapp_method", deliveryMethod);

    // Clear the cart — the customer has committed to WhatsApp.
    clearCart();
    render();

    // Replace the yellow banner with the neutral pre-filled notice.
    showNotice(
      `WhatsApp opened with your order pre-filled (ref <strong>${ref}</strong>). ` +
      "<strong>Please tap Send in WhatsApp</strong> to submit your order. " +
      "Our team will contact you to confirm once payment is received."
    );
  }, { once: true }); // { once: true } removes the listener after the first click
}

// ============================================================
// CHECK FOR RETURNING FROM WHATSAPP
// sessionStorage key "oma_whatsapp_sent" is written ONLY after a confirmed
// successful handoff (tab opened or fallback link clicked).
// A blocked popup that was never resolved leaves no sessionStorage key,
// so no misleading notice appears on reload.
// ============================================================

const lastSentRef = sessionStorage.getItem("oma_whatsapp_sent");
if (lastSentRef) {
  showNotice(
    `WhatsApp opened with your order pre-filled (ref <strong>${lastSentRef}</strong>). ` +
    "Please tap Send in WhatsApp to submit your order. " +
    "Our team will contact you to confirm once payment is received."
  );
  sessionStorage.removeItem("oma_whatsapp_sent");
  sessionStorage.removeItem("oma_whatsapp_method");
}

// ============================================================
// RENDER CART
// ============================================================

function render() {
  const lines = getCart();
  linesWrap.innerHTML = "";

  if (!lines.length) {
    cartLayout.style.display = "none";
    emptyCart.style.display  = "";
    checkoutBtn.disabled     = true;
    return;
  }

  cartLayout.style.display = "";
  emptyCart.style.display  = "none";
  checkoutBtn.disabled     = false;

  // Build each cart line
  lines.forEach((line) => {
    const article = document.createElement("article");
    article.className = "cart-line";
    article.innerHTML = `
      <img src="${resolveUrl(line.image) || IMG_FALLBACK}"
           alt="${line.name}"
           onerror="this.dataset.fallbackApplied||(this.dataset.fallbackApplied='true',this.src='${IMG_FALLBACK}')" />
      <div class="cart-line-copy">
        <h2>${line.name}</h2>
        <p>${line.category}${line.variant ? " · " + line.variant : ""}</p>
        <strong class="mobile-only">${formatNaira(line.price)}</strong>
        <!-- Quantity control -->
        <div class="quantity-control" aria-label="Quantity">
          <button class="qty-down" data-id="${line.variantId}" aria-label="Decrease quantity">−</button>
          <span>${line.quantity}</span>
          <button class="qty-up" data-id="${line.variantId}" aria-label="Increase quantity">+</button>
        </div>
      </div>
      <strong class="cart-line-price desktop-only">${formatNaira(line.price * line.quantity)}</strong>
      <button class="remove-line" data-remove="${line.variantId}" aria-label="Remove ${line.name}">
        <svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 24 24" fill="none"
             stroke="currentColor" stroke-width="2" width="16" stroke-linecap="round" stroke-linejoin="round">
          <line x1="18" y1="6" x2="6" y2="18"/><line x1="6" y1="6" x2="18" y2="18"/>
        </svg>
      </button>`;
    linesWrap.appendChild(article);
  });

  updateTotals(lines);
}

/** Recalculate and display subtotal / fee / total */
function updateTotals(lines) {
  const subtotal = lines.reduce((n, l) => n + l.price * l.quantity, 0);
  const fee      = deliveryMethod === "pickup" ? 0 : DELIVERY_FEES[deliveryMethod] ?? DELIVERY_FEES.standard;
  const total    = subtotal + fee;

  const count = lines.reduce((n, l) => n + l.quantity, 0);
  itemsLabel.textContent   = `Subtotal (${count} item${count !== 1 ? "s" : ""})`;
  subtotalVal.textContent  = formatNaira(subtotal);
  deliveryFeeEl.textContent = deliveryMethod === "pickup"
    ? "Free"
    : formatNaira(fee);
  totalVal.textContent     = formatNaira(total);
}

// ============================================================
// EVENTS — quantity, remove, delivery method, checkout
// ============================================================

// Quantity and remove — event delegation on cart lines
linesWrap.addEventListener("click", (e) => {
  const down   = e.target.closest(".qty-down");
  const up     = e.target.closest(".qty-up");
  const remove = e.target.closest("[data-remove]");

  if (down)   { changeCartQty(down.dataset.id,   -1); render(); return; }
  if (up)     { changeCartQty(up.dataset.id,      +1); render(); return; }
  if (remove) { removeFromCart(remove.dataset.remove); render(); return; }
});

// Delivery method change
deliverySel?.addEventListener("change", () => {
  deliveryMethod = deliverySel.value;
  updateTotals(getCart());
});

// Proceed to Checkout → WhatsApp
checkoutBtn?.addEventListener("click", () => {
  const lines = getCart();
  if (!lines.length) return;

  const subtotal = lines.reduce((n, l) => n + l.price * l.quantity, 0);
  const fee      = deliveryMethod === "pickup" ? 0 : DELIVERY_FEES[deliveryMethod] ?? DELIVERY_FEES.standard;
  const total    = subtotal + fee;

  // proceedToWhatsApp() is synchronous — it must be called directly
  // inside this click handler (no await before it) or the browser will
  // block the new tab as an unsolicited popup.
  const result = proceedToWhatsApp(lines, total, deliveryMethod);

  if (result.success) {
    // Tab opened — cart has been cleared and sessionStorage written inside
    // proceedToWhatsApp. Re-render to show the empty state.
    render();
    // Read the ref from sessionStorage — proceedToWhatsApp wrote it there
    // only on confirmed success.
    const sentRef = sessionStorage.getItem("oma_whatsapp_sent") || "saved";
    showNotice(
      `WhatsApp opened with your order pre-filled (ref <strong>${sentRef}</strong>). ` +
      "<strong>Please tap Send in WhatsApp</strong> to submit your order. " +
      "Our team will contact you to confirm once payment is received."
    );
  } else {
    // Popup was blocked. Cart NOT cleared.
    // Pass all fields so the fallback can record + clear later.
    showPopupBlockedFallback(
      result.url,
      result.ref,
      result.lines,
      result.total,
      result.deliveryMethod
    );
  }
});

// ============================================================
// INITIAL RENDER + LIVE UPDATES
// ============================================================

render();

// Keep in sync if another tab modifies the cart
window.addEventListener("oma-cart-update", render);
