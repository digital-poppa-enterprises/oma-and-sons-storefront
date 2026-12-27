/**
 * product.js — Oma & Sons · Product Detail Page
 * ================================================
 * Reads ?slug= from the URL, fetches the product, renders all
 * detail sections, handles Add to Cart and wishlist toggle.
 */

import {
  renderHeader,
  renderFooter,
  renderWhatsAppWidget,
  api,
  CATEGORY_LABELS,
  formatNaira,
  resolveProductImage,
  handleImageError,
  addToCart,
  isWishlisted,
  syncWishlist,
  toggleLocalWishlist,
  getToken,
  showToast,
  productCardHTML,
  bindProductCards,
  cartCount,
} from "./app.js";

// ============================================================
// COMPACT MOBILE HEADER (back-arrow + logo + cart)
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
// READ SLUG FROM URL
// ============================================================

const slug = new URLSearchParams(location.search).get("slug");

if (!slug) {
  document.getElementById("detail-state").textContent = "Product not found.";
  document.getElementById("detail-state").className   = "inline-state error-state";
} else {
  loadProduct(slug);
}

// ============================================================
// LOAD & RENDER PRODUCT
// ============================================================

let currentProduct  = null;
let selectedVariant = null;
let quantity        = 1;

async function loadProduct(slug) {
  try {
    const product = await api.getProduct(slug);
    currentProduct  = product;
    selectedVariant = product.variants?.[0] || null;
    renderProduct(product);
    loadRelated(product);
  } catch {
    document.getElementById("detail-state").textContent = "Product not found.";
    document.getElementById("detail-state").className   = "inline-state error-state";
  }
}

function renderProduct(product) {
  // Show the detail page, hide the loading state
  document.getElementById("detail-loading").style.display = "none";
  document.getElementById("detail-page").style.display    = "";

  // Page title
  document.title = `${product.name} — Omawhiyte & Sons`;

  // Breadcrumb
  const catName  = CATEGORY_LABELS[product.category] || product.category_name || "Shop";
  const catLink  = document.getElementById("breadcrumb-category-link");
  if (catLink) {
    catLink.href        = `shop.html?category=${product.category}`;
    catLink.textContent = catName;
  }
  const breadName = document.getElementById("breadcrumb-name");
  if (breadName) breadName.textContent = product.name;

  // Image
  const img = document.getElementById("detail-img");
  img.src = resolveProductImage(product);
  img.alt = product.name;
  img.onerror = () => handleImageError(img);

  // Text fields
  document.getElementById("detail-collection").textContent =
    product.collection || "";
  document.getElementById("detail-badge").textContent =
    product.badge === "BEST SELLER" ? "BEST SELLER" : "";
  document.getElementById("detail-name").textContent = product.name;
  document.getElementById("detail-description").textContent =
    product.description || "";

  // Price
  updatePriceDisplay(product);

  // Variant selector
  if ((product.variants?.length || 0) > 1) {
    const sel  = document.getElementById("variant-select");
    const lbl  = document.getElementById("variant-label");
    sel.innerHTML = product.variants.map((v) =>
      `<option value="${v.id}">${v.variant_name || v.size} — ${formatNaira(v.price)}</option>`
    ).join("");
    lbl.style.display = "";

    sel.addEventListener("change", () => {
      selectedVariant = product.variants.find((v) => String(v.id) === sel.value) || null;
      quantity = 1;
      document.getElementById("qty-display").textContent = quantity;
      updatePriceDisplay(product);
      updateCartButtons();
    });
  }

  // Heart / wishlist
  const saved    = isWishlisted(product.id);
  const heartBtn = document.getElementById("heart-btn");
  const heartIco = document.getElementById("heart-icon");
  heartBtn.classList.toggle("is-saved", saved);
  heartIco.setAttribute("fill", saved ? "currentColor" : "none");
  heartBtn.addEventListener("click", async () => {
    if (!getToken()) {
      location.href = `login.html?reason=save&product=${slug}`;
      return;
    }
    const nowSaved = toggleLocalWishlist(product.id);
    heartBtn.classList.toggle("is-saved", nowSaved);
    heartIco.setAttribute("fill", nowSaved ? "currentColor" : "none");
    try { await api.toggleWishlist({ product_id: product.id }); } catch {}
  });

  // Refresh the heart once the account's saved items arrive
  window.addEventListener("oma-wishlist-update", () => {
    const on = isWishlisted(product.id);
    heartBtn.classList.toggle("is-saved", on);
    heartIco.setAttribute("fill", on ? "currentColor" : "none");
  });

  // Finish a save that was started before signing in
  if (getToken() && new URLSearchParams(location.search).get("autosave") === "1") {
    history.replaceState(null, "", `product.html?slug=${encodeURIComponent(slug)}`);
    syncWishlist().then(async () => {
      if (isWishlisted(product.id)) return;
      try {
        await api.toggleWishlist({ product_id: product.id });
        toggleLocalWishlist(product.id);
        showToast("Saved to your wishlist.", "success");
      } catch {
        showToast("Could not save this item.", "error");
      }
    });
  }

  // Stock message
  updateCartButtons();

  // Mobile accordions
  buildMobileDisclosures(product);
}

/** Update price fields when selected variant changes */
function updatePriceDisplay(product) {
  const price  = selectedVariant?.price || product.price;
  const former = product.formerPrice;
  document.getElementById("detail-price").textContent = formatNaira(price);
  const formerEl = document.getElementById("detail-former-price");
  if (former) {
    formerEl.textContent   = formatNaira(former);
    formerEl.style.display = "";
  } else {
    formerEl.style.display = "none";
  }
}

/** Enable / disable Add to Cart buttons based on stock */
function updateCartButtons() {
  const unavailable = selectedVariant?.available === false;
  const stockMsg    = document.getElementById("stock-message");
  const btnD        = document.getElementById("add-cart-desktop");
  const btnM        = document.getElementById("add-cart-mobile");

  if (unavailable) {
    stockMsg.textContent  = "Currently unavailable";
    stockMsg.className    = "stock-message is-unavailable";
    if (btnD) btnD.disabled = true;
    if (btnM) btnM.disabled = true;
  } else {
    const qty = selectedVariant?.stock_quantity ?? 0;
    stockMsg.textContent = `${qty} available`;
    stockMsg.className   = "stock-message";
    if (btnD) btnD.disabled = false;
    if (btnM) btnM.disabled = false;
  }
}

// ============================================================
// QUANTITY CONTROL
// ============================================================

document.getElementById("qty-down")?.addEventListener("click", () => {
  quantity = Math.max(1, quantity - 1);
  document.getElementById("qty-display").textContent = quantity;
});
document.getElementById("qty-up")?.addEventListener("click", () => {
  quantity = Math.min(quantity + 1, selectedVariant?.stock_quantity || Infinity);
  document.getElementById("qty-display").textContent = quantity;
});

// ============================================================
// ADD TO CART
// ============================================================

function handleAddToCart() {
  if (!currentProduct || !selectedVariant?.id || selectedVariant.available === false) return;
  addToCart({
    variantId   : selectedVariant.id,
    productSlug : slug,
    name        : currentProduct.name,
    category    : CATEGORY_LABELS[currentProduct.category] || currentProduct.category,
    variant     : selectedVariant.variant_name || selectedVariant.size || "",
    image       : resolveProductImage(currentProduct),
    price       : Number(selectedVariant.price || currentProduct.price || 0),
    maxQty      : selectedVariant.stock_quantity,
  }, quantity);
}

document.getElementById("add-cart-desktop")?.addEventListener("click", handleAddToCart);
document.getElementById("add-cart-mobile")?.addEventListener("click", handleAddToCart);

// ============================================================
// MOBILE ACCORDIONS
// ============================================================

function buildMobileDisclosures(product) {
  const wrap = document.getElementById("mobile-disclosures");
  if (!wrap) return;

  const items = [
    {
      title   : "Product Details",
      content : `<p>${product.description || "No description available."}</p>`,
    },
    {
      title   : "Shipping & Returns",
      content : `
        <div class="detail-reassurance">
          <p>
            <svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 24 24" fill="none"
                 stroke="currentColor" stroke-width="1.8" width="14" stroke-linecap="round" stroke-linejoin="round">
              <rect x="1" y="3" width="15" height="13"/><path d="M16 8h4l3 5v3h-7V8z"/>
              <circle cx="5.5" cy="18.5" r="2.5"/><circle cx="18.5" cy="18.5" r="2.5"/>
            </svg>
            <span><strong>Free Delivery</strong><br>On orders over ₦100,000 within Lagos. Promo terms apply.</span>
          </p>
        </div>`,
    },
    {
      title   : "Store Availability",
      content : `
        <p><strong>Ago Palace Way Store</strong><br>123 Main Road, Lagos</p>
        <p><strong>Ijesha Store</strong><br>45 Market Street, Lagos</p>`,
    },
  ];

  // CSS targets .detail-disclosure > button and .detail-disclosure > div directly
  wrap.innerHTML = items.map((item) => `
    <section class="detail-disclosure">
      <button type="button">
        ${item.title}
        <svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 24 24" fill="none"
             stroke="currentColor" stroke-width="2" width="13" stroke-linecap="round" stroke-linejoin="round">
          <polyline points="6 9 12 15 18 9"/>
        </svg>
      </button>
      <div style="display:none">${item.content}</div>
    </section>`).join("");

  // Wire up each disclosure toggle using the CSS selector pattern
  wrap.querySelectorAll(".detail-disclosure > button").forEach((btn) => {
    btn.addEventListener("click", () => {
      const panel = btn.nextElementSibling;
      const svg   = btn.querySelector("svg");
      const open  = panel.style.display !== "none";
      panel.style.display = open ? "none" : "block";
      svg?.classList.toggle("flip", !open);
    });
  });
}

// ============================================================
// RELATED PRODUCTS
// ============================================================

async function loadRelated(product) {
  try {
    let related = Array.isArray(product.recommendations)
      ? product.recommendations.slice(0, 4)
      : [];

    if (!related.length) {
      const all = await api.listProducts({ category: product.category });
      related   = (Array.isArray(all) ? all : all?.results || [])
        .filter((p) => p.slug !== product.slug)
        .slice(0, 4);
    }

    if (!related.length) return;

    const section = document.getElementById("recommendations");
    const title   = document.getElementById("recommendations-title");
    const grid    = document.getElementById("recommendations-grid");

    title.textContent =
      product.category === "kitchen-appliances"
        ? "Complete Your Kitchen"
        : "Complete Your Wardrobe";

    grid.innerHTML = related.map((p) => productCardHTML(p, "recommendation", true)).join("");
    section.style.display = "";
    bindProductCards(grid);
  } catch {
    // Related products failing silently is fine
  }
}
