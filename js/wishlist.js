/**
 * wishlist.js — Oma & Sons · My Wishlist Page
 * ==============================================
 * Requires auth — redirects to login.html if no token found.
 * Fetches the wishlist from GET /api/accounts/wishlist/.
 * Maps raw wishlist items to the product card shape and renders them.
 */

import {
  renderHeader,
  renderFooter,
  renderWhatsAppWidget,
  api,
  getToken,
  resolveUrl,
  IMG_FALLBACK,
  CATEGORY_LABELS,
  productCardHTML,
  bindProductCards,
  resolveProductImage,
  syncWishlist,
  cartCount,
} from "./app.js";

// ============================================================
// AUTH GUARD — redirect to login if not authenticated
// ============================================================

if (!getToken()) {
  location.href = "login.html";
}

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
// DOM REFERENCES
// ============================================================

const stateEl  = document.getElementById("wishlist-state");
const emptyEl  = document.getElementById("wishlist-empty");
const gridEl   = document.getElementById("wishlist-grid");

// ============================================================
// FETCH AND RENDER
// ============================================================

(async () => {
  try {
    const payload = await api.wishlist();

    // Normalize the wishlist payload — the backend returns different shapes
    const raw = Array.isArray(payload)
      ? payload
      : payload?.items || payload?.wishlist || [];

    if (!raw.length) {
      stateEl.style.display = "none";
      emptyEl.style.display = "";
      return;
    }

    await syncWishlist();
    const catalogue = await api.listProducts().catch(() => []);
    const images = new Map((Array.isArray(catalogue) ? catalogue : []).map((p) => [p.slug, resolveProductImage(p)]));

    // Map raw wishlist entries to the same shape productCardHTML() expects
    const products = raw.map((item) => ({
      id            : item.product ?? item.product_id ?? item.id,
      slug          : item.product_slug || item.slug || String(item.product ?? item.product_id ?? item.id),
      name          : item.product_name || item.name || "Product",
      category      : item.product_category || item.category || "",
      category_name : CATEGORY_LABELS[item.product_category] || item.product_category || "",
      price         : Number(item.product_price || item.price || 0),
      formerPrice   : item.product_former_price || null,
      badge         : item.product_badge || null,
      image         : images.get(item.product_slug) || resolveUrl(item.product_image || item.image) || IMG_FALLBACK,
      variants      : item.variants || [],
    }));

    stateEl.style.display = "none";
    gridEl.style.display  = "";
    gridEl.innerHTML      = products.map((p) => productCardHTML(p, "shop", true)).join("");
    bindProductCards(gridEl);
    gridEl.addEventListener("click", (e) => {
      const heart = e.target.closest("[data-heart]");
      if (heart) heart.closest(".product-card")?.remove();
      if (!gridEl.querySelector(".product-card")) {
        gridEl.style.display  = "none";
        emptyEl.style.display = "";
      }
    });

  } catch (err) {
    stateEl.textContent = err.status === 401
      ? "Please sign in to view your wishlist."
      : `Error loading wishlist: ${err.message}`;
    stateEl.className = "inline-state error-state";
  }
})();
