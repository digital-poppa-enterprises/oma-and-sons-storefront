/**
 * app.js — Oma & Sons Storefront
 * ================================
 * Shared module loaded by every page.
 * Exports: config, API client, cart, auth, toast, utilities.
 *
 * Nothing here touches the DOM directly — each page's own
 * script handles its own elements. This file only provides
 * data functions and event helpers.
 */

// ============================================================
// CONFIG
// ============================================================

export const API_ORIGIN = "https://oma-and-sons-backend.vercel.app";
export const WHATSAPP_NUMBER = "2348067303094"; // business line

/** localStorage / sessionStorage key names */
const TOKEN_KEY        = "oma_auth_token";
const REMEMBER_KEY     = "oma_auth_remember";
const CART_SESSION_KEY = "oma_cart_session";
export const CART_KEY  = "oma_cart_v2";

/** Delivery fee lookup (₦) */
export const DELIVERY_FEES = {
  standard : 2500,
  express  : 5000,
  pickup   : 0,
};

/** Category display labels */
export const CATEGORY_LABELS = {
  "kitchen-appliances" : "Kitchen Appliances",
  shoes                : "Shoes",
  clothes              : "Clothes",
  bags                 : "Bags",
};

export const NAV_CATEGORIES = ["kitchen-appliances", "shoes", "clothes", "bags"];

export const STORES = [
  { name: "Ago Palace Way Store", address: "123 Main Road, Lagos" },
  { name: "Ijesha Store",         address: "45 Market Street, Lagos" },
];

export const FOOTER_DESC =
  "Premium thrift, apparel, and household items. Quality assured, delivered nationwide.";

/** Hero carousel slides */
export const HERO_SLIDES = [
  {
    image : "assets/heroslide-1_fd9895c9.png",
    title : ["Omawhiyte & Sons", "Goes Digital"],
    copy  : "Premium thrift, apparel, and household items delivered nationwide.",
  },
  {
    image : "assets/heroslide-2_ada536c0.png",
    title : ["Upgrade Your", "Kitchen"],
    copy  : "Quality pots, pans, plates, and home appliances straight from our warehouse.",
  },
  {
    image : "assets/heroslide-3_60f41400.png",
    title : ["Warehouse Direct", "Fashion"],
    copy  : "Authentic grade-A shoes, bags, and clothing.",
  },
];

/** Category banner images */
export const CATEGORY_ASSETS = {
  "kitchen-appliances" : "assets/kitchen-appliance-category_f17cad66.png",
  shoes                : "assets/shoes-category_e6ae988d.png",
  clothes              : "assets/clothes-category_6d7fa8b2.png",
  bags                 : "assets/bags-category_17736ff9.png",
};

/** Transparent 1×1 fallback SVG shown when a product image fails to load */
export const IMG_FALLBACK =
  "data:image/svg+xml,%3Csvg xmlns=%27http://www.w3.org/2000/svg%27 viewBox=%270 0 200 200%27%3E%3Crect width=%27200%27 height=%27200%27 fill=%27%23f3f2ef%27/%3E%3Cg fill=%27none%27 stroke=%27%23c7c5bf%27 stroke-width=%276%27 stroke-linecap=%27round%27 stroke-linejoin=%27round%27%3E%3Crect x=%2738%27 y=%2752%27 width=%27124%27 height=%2796%27 rx=%276%27/%3E%3Ccircle cx=%2774%27 cy=%2784%27 r=%2710%27/%3E%3Cpath d=%27M38 130l34-30 26 22 30-34 34 40%27/%3E%3C/g%3E%3C/svg%3E";

// ============================================================
// CURRENCY FORMATTING
// ============================================================

/**
 * Format a number as Nigerian Naira.
 * @param {number} value
 * @returns {string}  e.g. "₦12,500"
 */
export function formatNaira(value) {
  return "₦" + Number(value || 0).toLocaleString("en-NG");
}

// ============================================================
// AUTH — token stored in localStorage (remember me) or
//         sessionStorage (this session only)
// ============================================================

/** Read the stored auth token from either storage layer */
export function getToken() {
  return localStorage.getItem(TOKEN_KEY) || sessionStorage.getItem(TOKEN_KEY);
}

/**
 * Persist an auth token.
 * @param {string}  token
 * @param {boolean} remember  true → localStorage, false → sessionStorage
 */
export function setToken(token, remember = true) {
  if (!token) return;
  if (remember) {
    localStorage.setItem(TOKEN_KEY, token);
    localStorage.setItem(REMEMBER_KEY, "1");
    sessionStorage.removeItem(TOKEN_KEY);
  } else {
    sessionStorage.setItem(TOKEN_KEY, token);
    localStorage.removeItem(TOKEN_KEY);
    localStorage.removeItem(REMEMBER_KEY);
  }
}

/** Remove auth token from both storage layers */
export function clearToken() {
  localStorage.removeItem(TOKEN_KEY);
  localStorage.removeItem(REMEMBER_KEY);
  sessionStorage.removeItem(TOKEN_KEY);
}

// ============================================================
// CART — persisted in localStorage as a JSON array of lines.
//
//  Each line:
//    { variantId, productSlug, name, category, variant,
//      image, price, quantity }
//
//  Cart lives entirely in the browser. No backend cart API
//  is called — the cart contents are only sent to the business
//  via the WhatsApp message at checkout.
// ============================================================

/** Read the full cart array from localStorage */
export function getCart() {
  try {
    return JSON.parse(localStorage.getItem(CART_KEY) || "[]");
  } catch {
    return [];
  }
}

/** Overwrite the cart in localStorage */
export function saveCart(lines) {
  localStorage.setItem(CART_KEY, JSON.stringify(lines));
  // Dispatch a custom event so any open page can react in real time
  window.dispatchEvent(new CustomEvent("oma-cart-update", { detail: { lines } }));
}

/**
 * Add a product variant to the cart.
 * If the variant is already in the cart its quantity is incremented.
 * @param {object} item  — { variantId, productSlug, name, category, variant, image, price }
 * @param {number} qty   — how many to add (default 1)
 */
export function addToCart(item, qty = 1) {
  const lines = getCart();
  const idx   = lines.findIndex((l) => l.variantId === item.variantId);
  if (idx >= 0) {
    lines[idx].maxQty = item.maxQty;
    lines[idx].quantity = Math.min(lines[idx].quantity + qty, item.maxQty || Infinity);
  } else {
    lines.push({ ...item, quantity: qty });
  }
  saveCart(lines);
  showToast("Added to Cart.");
}

/**
 * Change the quantity of a cart line.
 * @param {number|string} variantId
 * @param {number}        delta  — +1 or −1
 */
export function changeCartQty(variantId, delta) {
  const lines   = getCart();
  const idx     = lines.findIndex((l) => String(l.variantId) === String(variantId));
  if (idx < 0) return;
  lines[idx].quantity = Math.max(1, Math.min(lines[idx].quantity + delta, lines[idx].maxQty || Infinity));
  saveCart(lines);
}

/**
 * Remove a line from the cart entirely.
 * @param {number|string} variantId
 */
export function removeFromCart(variantId) {
  saveCart(getCart().filter((l) => String(l.variantId) !== String(variantId)));
}

/** Wipe the cart (called after user is redirected to WhatsApp) */
export function clearCart() {
  saveCart([]);
}

/** Total number of items in the cart (sum of quantities) */
export function cartCount() {
  return getCart().reduce((n, l) => n + l.quantity, 0);
}

// ============================================================
// WISHLIST — stored in localStorage, independent of auth.
//  When the user is logged in the wishlist also syncs with the
//  backend via toggleWishlist() / fetchWishlist().
// ============================================================

const WISHLIST_KEY = "oma_wishlist";

export function getWishlist() {
  try {
    return JSON.parse(localStorage.getItem(WISHLIST_KEY) || "[]");
  } catch {
    return [];
  }
}

export function isWishlisted(productId) {
  return getWishlist().includes(String(productId));
}

/** Toggle a product in/out of the local wishlist */
export function toggleLocalWishlist(productId) {
  const list = getWishlist();
  const id   = String(productId);
  const next = list.includes(id) ? list.filter((x) => x !== id) : [...list, id];
  localStorage.setItem(WISHLIST_KEY, JSON.stringify(next));
  window.dispatchEvent(new CustomEvent("oma-wishlist-update"));
  return next.includes(id); // true = added
}

/** Copy the signed-in account's saved items into this browser and update hearts */
export async function syncWishlist() {
  if (!getToken()) return;
  try {
    const data = await api.wishlist();
    const ids  = (data?.items || []).map((i) => String(i.product));
    localStorage.setItem(WISHLIST_KEY, JSON.stringify(ids));
    document.querySelectorAll("[data-heart]").forEach((h) => {
      const on = ids.includes(h.dataset.heart);
      h.classList.toggle("is-saved", on);
      h.querySelector("svg")?.setAttribute("fill", on ? "currentColor" : "none");
    });
    window.dispatchEvent(new Event("oma-wishlist-update"));
  } catch {}
}

// ============================================================
// API CLIENT
// Thin wrapper around fetch() for the Django backend.
// All endpoints still live at oma-and-sons-backend.vercel.app.
// ============================================================

/**
 * Core fetch wrapper.
 * Attaches the auth token and JSON headers automatically.
 * Throws an Error with a human-readable message on non-2xx.
 */
export async function apiFetch(path, options = {}) {
  const headers = new Headers(options.headers || {});
  headers.set("Accept", "application/json");

  if (options.body && !(options.body instanceof FormData)) {
    headers.set("Content-Type", "application/json");
  }

  const token = getToken();
  if (token) headers.set("Authorization", `Token ${token}`);

  // The Django backend uses a session key header to identify anonymous carts
  const cartSession = sessionStorage.getItem(CART_SESSION_KEY);
  if (cartSession) headers.set("X-Cart-Session", cartSession);

  const res  = await fetch(`${API_ORIGIN}${path}`, { ...options, headers, credentials: "include" });

  // Persist any cart session key the backend returns
  const newSession = res.headers.get("X-Cart-Session") || res.headers.get("x-cart-session");
  if (newSession) sessionStorage.setItem(CART_SESSION_KEY, newSession);
  const text = await res.text();
  let payload = null;
  if (text) {
    try { payload = JSON.parse(text); } catch { payload = text; }
  }

  // An expired or revoked token makes the backend reject even public requests.
  // Drop it and retry once as a guest.
  if (res.status === 401 && token) {
    clearToken();
    return apiFetch(path, options);
  }

  if (!res.ok) {
    const msg =
      (typeof payload === "object" && payload !== null)
        ? Object.values(payload).flat().find((v) => typeof v === "string") ||
          `Request failed (${res.status})`
        : (typeof payload === "string" ? payload : `Request failed (${res.status})`);
    const err  = new Error(msg);
    err.status  = res.status;
    err.payload = payload;
    if (res.status === 401) window.dispatchEvent(new Event("oma-auth-expired"));
    throw err;
  }

  return payload;
}

/** Resolve a backend-relative path or absolute URL to a full URL */
export function resolveUrl(value) {
  if (!value) return "";
  if (/^https?:\/\//i.test(value)) return value;
  return `${API_ORIGIN}${value.startsWith("/") ? value : "/" + value}`;
}

/**
 * Map of product slug → backend media filename.
 * Used by resolveProductImage() so product images are always
 * sourced from the backend even when the API response omits them.
 */
const MEDIA_BY_SLUG = {
  "professional-stand-mixer-series-7"   : "oma-product-professional-stand-mixer.jpg",
  "pro-series-professional-blender"     : "oma-product-professional-blender.jpg",
  "premium-espresso-maker"              : "oma-product-premium-espresso-maker.jpg",
  "premium-stainless-steel-kettle"      : "oma-product-stainless-kettle.jpg",
  "classic-oxford-shoes"                : "oma-product-classic-oxford-shoes.jpg",
  "essential-white-sneakers"            : "oma-product-essential-white-sneakers.jpg",
  "heritage-leather-loafers"            : "oma-product-heritage-leather-loafers.jpg",
  "canvas-high-top-sneakers"            : "oma-product-canvas-high-top-sneakers.jpg",
  "vintage-tweed-blazer"                : "oma-product-vintage-tweed-blazer.jpg",
  "silk-champagne-blouse"               : "oma-product-silk-champagne-blouse.jpg",
  "classic-blue-denim-jacket"           : "oma-product-classic-blue-denim-jacket.jpg",
  "chunky-knit-wool-sweater"            : "oma-product-chunky-knit-wool-sweater.jpg",
  "premium-leather-tote"                : "oma-product-premium-leather-tote.jpg",
  "executive-leather-tote"              : "oma-product-executive-leather-tote.jpg",
  "classic-leather-tote"                : "oma-product-classic-leather-tote.jpg",
  "camel-crossbody-bag"                 : "oma-product-camel-crossbody-bag.jpg",
};

/** Resolve the best image URL for a product object returned by the API */
export function resolveProductImage(product) {
  if (!product) return IMG_FALLBACK;
  const slug     = product.slug || product.id;
  const filename = MEDIA_BY_SLUG[slug];
  if (filename) return resolveUrl(`/media/products/${filename}`);
  return resolveUrl(product.image) || IMG_FALLBACK;
}

/** Attach to img.onerror — swaps in the fallback exactly once */
export function handleImageError(img) {
  if (img.dataset.fallbackApplied) return;
  img.dataset.fallbackApplied = "true";
  img.src = IMG_FALLBACK;
}

/** All typed API calls */
export const api = {
  listProducts    : (p = {})  => apiFetch(`/api/products/?${new URLSearchParams(
                                   Object.entries(p).filter(([, v]) => v !== "" && v != null))}`),
  getProduct      : (slug)    => apiFetch(`/api/products/${encodeURIComponent(slug)}/`),
  getDeals        : ()        => apiFetch("/api/products/trending-deals/"),
  getCategories   : ()        => apiFetch("/api/products/categories/"),
  login           : (body)    => apiFetch("/api/accounts/login/",    { method: "POST", body: JSON.stringify(body) }),
  register        : (body)    => apiFetch("/api/accounts/register/", { method: "POST", body: JSON.stringify(body) }),
  logout          : ()        => apiFetch("/api/accounts/logout/",   { method: "POST" }),
  profile         : ()        => apiFetch("/api/accounts/profile/"),
  wishlist        : ()        => apiFetch("/api/accounts/wishlist/"),
  toggleWishlist  : (body)    => apiFetch("/api/accounts/wishlist/", { method: "POST", body: JSON.stringify(body) }),
};

// ============================================================
// TOAST NOTIFICATIONS
// A small fixed banner that appears in the bottom-right corner.
// Matches the .app-toast / .app-toast--error CSS in styles.css.
// ============================================================

let toastTimer = null;

/**
 * Show a brief toast notification.
 * @param {string}  message
 * @param {"success"|"error"} tone
 */
export function showToast(message, tone = "success") {
  let el = document.querySelector(".app-toast");
  if (!el) {
    el = document.createElement("div");
    document.body.appendChild(el);
  }
  el.className = `app-toast${tone === "error" ? " app-toast--error" : ""}`;
  el.textContent = message;
  clearTimeout(toastTimer);
  toastTimer = setTimeout(() => el.remove(), 2600);
}

// ============================================================
// SHARED HEADER / FOOTER RENDERING
// Injected into every page at load time.
// ============================================================

/**
 * Build and inject the site header into an element with id="site-header".
 * Shows the cart badge live via "oma-cart-update" events.
 * @param {string} [activeCategory]  — highlights the matching nav link
 */
export function renderHeader(activeCategory = "") {
  syncWishlist();
  const wrap = document.getElementById("site-header");
  if (!wrap) return;

  const count = cartCount();
  const token = getToken();

  // ---- Desktop header ----
  wrap.innerHTML = `
    <!-- =====================================================
         DESKTOP HEADER — hidden below 760px via CSS (.desktop-only)
         Three-column grid: logo | nav | actions
    ===================================================== -->
    <header class="site-header desktop-only" id="desktop-header">
      <a href="index.html" class="header-logo" aria-label="Omawhiyte & Sons home">
        <img src="assets/oma-and-sons-logo_45cb3b46.png" alt="Omawhiyte & Sons" />
      </a>
      <nav class="desktop-nav" aria-label="Product categories">
        ${NAV_CATEGORIES.map((cat) => `
          <a href="shop.html?category=${cat}"
             class="${activeCategory === cat ? "is-active" : ""}">
            ${CATEGORY_LABELS[cat]}
          </a>`).join("")}
      </nav>
      <div class="header-actions" aria-label="Store utilities">
        <a href="shop.html" aria-label="Search products">
          <svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 24 24" fill="none"
               stroke="currentColor" stroke-width="1.7" stroke-linecap="round" stroke-linejoin="round">
            <circle cx="11" cy="11" r="8"/><line x1="21" y1="21" x2="16.65" y2="16.65"/>
          </svg>
        </a>
        <a href="cart.html" aria-label="My cart" class="icon-badge-wrap">
          <svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 24 24" fill="none"
               stroke="currentColor" stroke-width="1.7" stroke-linecap="round" stroke-linejoin="round">
            <path d="M6 2 3 6v14a2 2 0 002 2h14a2 2 0 002-2V6l-3-4z"/><line x1="3" y1="6" x2="21" y2="6"/>
            <path d="M16 10a4 4 0 01-8 0"/>
          </svg>
          ${count > 0 ? `<span class="icon-badge">${count > 99 ? "99+" : count}</span>` : ""}
        </a>
        ${token ? `
        <a href="wishlist.html" aria-label="My wishlist" class="icon-badge-wrap">
          <svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 24 24" fill="none"
               stroke="currentColor" stroke-width="1.7" stroke-linecap="round" stroke-linejoin="round">
            <path d="M20.84 4.61a5.5 5.5 0 00-7.78 0L12 5.67l-1.06-1.06a5.5 5.5 0 00-7.78 7.78l1.06 1.06L12 21.23l7.78-7.78 1.06-1.06a5.5 5.5 0 000-7.78z"/>
          </svg>
        </a>` : ""}
        <div class="profile-menu-wrap">
          <button id="profile-btn" aria-label="${token ? "My profile" : "Sign in"}"
                  ${token ? 'aria-haspopup="true" aria-expanded="false"' : ""}>
            <svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 24 24" fill="none"
                 stroke="currentColor" stroke-width="1.7" stroke-linecap="round" stroke-linejoin="round">
              <path d="M20 21v-2a4 4 0 00-4-4H8a4 4 0 00-4 4v2"/><circle cx="12" cy="7" r="4"/>
            </svg>
          </button>
        </div>
      </div>
    </header>

    <!-- =====================================================
         MOBILE HEADER — shown below 760px via CSS (.mobile-only)
         Logo left · hamburger right
    ===================================================== -->
    <header class="mobile-header mobile-only" id="mobile-header">
      <a href="index.html" class="mobile-header-logo" aria-label="Omawhiyte & Sons home">
        <img src="assets/oma-and-sons-logo_45cb3b46.png" alt="Omawhiyte & Sons" />
      </a>
      <button id="mobile-menu-btn" aria-label="Open menu">
        <svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 24 24" fill="none"
             stroke="currentColor" stroke-width="1.7" stroke-linecap="round" stroke-linejoin="round">
          <line x1="3" y1="12" x2="21" y2="12"/><line x1="3" y1="6" x2="21" y2="6"/>
          <line x1="3" y1="18" x2="21" y2="18"/>
        </svg>
      </button>
    </header>`;

  // Profile menu toggle (desktop)
  const profileBtn = document.getElementById("profile-btn");
  if (profileBtn) {
    profileBtn.addEventListener("click", () => {
      if (!token) {
        location.href = "login.html";
        return;
      }
      toggleProfileMenu();
    });
  }

  // Mobile hamburger
  const mobileBtn = document.getElementById("mobile-menu-btn");
  if (mobileBtn) {
    mobileBtn.addEventListener("click", openMobileMenu);
  }

  // Keep cart badge live when cart changes on this page
  window.addEventListener("oma-cart-update", () => {
    const badge = document.querySelector(".icon-badge");
    const n     = cartCount();
    if (badge) {
      badge.textContent = n > 99 ? "99+" : String(n);
      badge.style.display = n > 0 ? "" : "none";
    }
  });
}

/** Toggle the desktop profile drop-down */
function toggleProfileMenu() {
  const wrap = document.querySelector(".profile-menu-wrap");
  if (!wrap) return;
  let menu = wrap.querySelector(".profile-menu");
  if (menu) { menu.remove(); return; }

  // Build drop-down
  menu = document.createElement("div");
  menu.className = "profile-menu";
  menu.innerHTML = `<button id="sign-out-btn">Sign Out</button>`;
  wrap.appendChild(menu);

  document.getElementById("sign-out-btn").addEventListener("click", async () => {
    try { await api.logout(); } catch {}
    clearToken();
    location.href = "index.html";
  });

  // Clicking anywhere outside closes it
  const layer = document.createElement("div");
  layer.className = "profile-menu-layer";
  layer.addEventListener("click", () => { layer.remove(); menu.remove(); });
  document.body.appendChild(layer);
}

/** Build and show the mobile slide-in menu */
function openMobileMenu() {
  const token = getToken();
  const count = cartCount();

  const layer = document.createElement("div");
  layer.className = "mobile-menu-layer";

  layer.innerHTML = `
    <aside class="mobile-menu" aria-label="Mobile navigation">
      <button class="menu-close" aria-label="Close menu">
        <svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 24 24" fill="none"
             stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"
             width="22" height="22">
          <line x1="18" y1="6" x2="6" y2="18"/><line x1="6" y1="6" x2="18" y2="18"/>
        </svg>
      </button>
      <a href="index.html" class="menu-logo" aria-label="Omawhiyte & Sons home">
        <img src="assets/oma-and-sons-logo_45cb3b46.png" alt="Omawhiyte & Sons" />
      </a>
      <nav>
        ${NAV_CATEGORIES.map((cat) =>
          `<button onclick="location.href='shop.html?category=${cat}'">${CATEGORY_LABELS[cat]}</button>`
        ).join("")}
        <button onclick="location.href='shop.html'">Products</button>
        <span class="menu-rule"></span>
        <button onclick="location.href='cart.html'">
          My Cart
          ${count > 0 ? `<span class="menu-count">${count}</span>` : ""}
        </button>
        ${token ? `<button onclick="location.href='wishlist.html'">My Wishlist</button>` : ""}
        ${token
          ? `<button id="mobile-sign-out">Sign Out</button>`
          : `<button onclick="location.href='login.html'">Sign In</button>`}
      </nav>
    </aside>`;

  // Close on backdrop click
  layer.addEventListener("click", (e) => {
    if (e.target === layer) layer.remove();
  });
  layer.querySelector(".menu-close").addEventListener("click", () => layer.remove());

  if (token) {
    layer.querySelector("#mobile-sign-out")?.addEventListener("click", async () => {
      try { await api.logout(); } catch {}
      clearToken();
      location.href = "index.html";
    });
  }

  document.body.appendChild(layer);
}

/**
 * Inject the shared footer into an element with id="site-footer".
 */
export function renderFooter() {
  const wrap = document.getElementById("site-footer");
  if (!wrap) return;

  wrap.innerHTML = `
    <!-- =====================================================
         FOOTER — desktop four-column grid / mobile stacked
    ===================================================== -->
    <footer class="site-footer">
      <!-- Desktop layout -->
      <div class="footer-desktop desktop-only">
        <div class="footer-brand">
          <a href="index.html" aria-label="Home">
            <img src="assets/oma-and-sons-logo_45cb3b46.png"
                 alt="Omawhiyte & Sons" />
          </a>
          <p>${FOOTER_DESC}</p>
        </div>
        <div>
          <h3>Physical Stores</h3>
          ${STORES.map((s) => `<p><strong>${s.name}:</strong><br>${s.address}</p>`).join("")}
        </div>
        <div>
          <h3>Quick Links</h3>
          <a href="https://wa.me/${WHATSAPP_NUMBER}" target="_blank" rel="noopener">Contact Us</a>
        </div>
        <div>
          <h3>Payment</h3>
          <div class="payment-chips"><span>CARD</span><span>TRF</span></div>
          <p>© 2026 Omawhiyte & Sons Dynamic Ventures.<br>All rights reserved.</p>
        </div>
      </div>

      <!-- Mobile layout -->
      <div class="footer-mobile mobile-only">
        <div class="footer-mobile-brand">
          <a href="index.html">
            <img src="assets/oma-and-sons-logo_45cb3b46.png" alt="Omawhiyte & Sons" />
          </a>
          <p>${FOOTER_DESC}</p>
        </div>
        <section>
          <h3>PHYSICAL STORES</h3>
          ${STORES.map((s) => `<p><strong>${s.name}:</strong><br>${s.address}</p>`).join("")}
        </section>
        <section class="quick-mobile">
          <button id="quick-links-toggle">
            QUICK LINKS
            <svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 24 24" fill="none"
                 stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"
                 width="13">
              <polyline points="6 9 12 15 18 9"/>
            </svg>
          </button>
          <div id="quick-links-panel" style="display:none">
            <a href="https://wa.me/${WHATSAPP_NUMBER}" target="_blank" rel="noopener">Contact Us</a>
          </div>
        </section>
        <section>
          <h3>PAYMENT</h3>
          <div class="payment-chips"><span>CARD</span><span>TRF</span></div>
        </section>
        <p class="footer-copy">
          © 2026 Omawhiyte & Sons Dynamic Ventures. All rights reserved.
        </p>
      </div>
    </footer>`;

  // Quick links accordion
  document.getElementById("quick-links-toggle")?.addEventListener("click", () => {
    const panel = document.getElementById("quick-links-panel");
    const btn   = document.getElementById("quick-links-toggle");
    const open  = panel.style.display !== "none";
    panel.style.display = open ? "none" : "block";
    btn.querySelector("svg")?.classList.toggle("flip", !open);
  });
}

/**
 * Inject the draggable WhatsApp floating button into the page.
 * Clicking (not dragging) opens wa.me in a new tab.
 * Matches the .whatsapp-widget CSS from styles.css.
 */
export function renderWhatsAppWidget() {
  const btn = document.createElement("button");
  btn.className   = "whatsapp-widget";
  btn.style.right  = "22px";
  btn.style.bottom = "22px";
  btn.setAttribute("aria-label", "Chat on WhatsApp");
  btn.innerHTML = `
    <svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 24 24" fill="none"
         stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"
         width="17">
      <path d="M21 15a2 2 0 01-2 2H7l-4 4V5a2 2 0 012-2h14a2 2 0 012 2z"/>
    </svg>`;

  // Drag logic — a small move threshold distinguishes tap from drag
  let drag = null;
  let pos  = { right: 22, bottom: 22 };

  btn.addEventListener("pointerdown", (e) => {
    btn.setPointerCapture(e.pointerId);
    drag = { x: e.clientX, y: e.clientY, right: pos.right, bottom: pos.bottom, moved: false };
  });
  btn.addEventListener("pointermove", (e) => {
    if (!drag) return;
    const dx = e.clientX - drag.x;
    const dy = e.clientY - drag.y;
    if (Math.abs(dx) + Math.abs(dy) > 6) drag.moved = true;
    pos.right  = Math.max(12, Math.min(window.innerWidth  - 60, drag.right  - dx));
    pos.bottom = Math.max(12, Math.min(window.innerHeight - 60, drag.bottom - dy));
    btn.style.right  = pos.right  + "px";
    btn.style.bottom = pos.bottom + "px";
  });
  btn.addEventListener("pointerup", () => {
    if (drag && !drag.moved) {
      window.open(`https://wa.me/${WHATSAPP_NUMBER}`, "_blank", "noopener,noreferrer");
    }
    drag = null;
  });

  document.body.appendChild(btn);
}

/**
 * Render an inline product card HTML string.
 * Used by HomePage (hot deals), ShopPage, WishlistPage,
 * and ProductDetailPage (recommendations).
 *
 * @param {object}  product   — API product object
 * @param {string}  variant   — "shop" | "deal" | "recommendation"
 * @param {boolean} showCart  — show the add-to-cart bag icon
 * @returns {string}  HTML string
 */
export function productCardHTML(product, variant = "shop", showCart = false) {
  const price = product.price ?? product.variants?.[0]?.price ?? 0;
  const image = resolveProductImage(product);
  const slug  = product.slug || product.id;
  const cat   = product.category_name || CATEGORY_LABELS[product.category] || product.category || "";
  const saved = isWishlisted(product.id);

  return `
    <article
      class="product-card product-card--${variant}"
      data-slug="${slug}"
      data-product-id="${product.id}"
      tabindex="0"
      role="link"
      aria-label="${product.name}"
    >
      <div class="product-image-wrap">
        ${product.badge ? `<span class="product-badge">${product.badge}</span>` : ""}
        ${variant === "shop" ? `
          <button class="heart-button${saved ? " is-saved" : ""}"
                  data-heart="${product.id}"
                  aria-label="Save ${product.name}">
            <svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 24 24"
                 fill="${saved ? "currentColor" : "none"}"
                 stroke="currentColor" stroke-width="1.7" width="16" height="16">
              <path d="M20.84 4.61a5.5 5.5 0 00-7.78 0L12 5.67l-1.06-1.06a5.5 5.5 0 00-7.78 7.78l1.06 1.06L12 21.23l7.78-7.78 1.06-1.06a5.5 5.5 0 000-7.78z"/>
            </svg>
          </button>` : ""}
        <img src="${image}"
             alt="${product.name}"
             loading="lazy"
             onerror="this.dataset.fallbackApplied||(this.dataset.fallbackApplied='true',this.src='${IMG_FALLBACK}')" />
      </div>
      <div class="product-card-copy">
        <h3>${product.name}</h3>
        ${variant !== "mobile" ? `<p>${cat}</p>` : ""}
        <div class="product-price-row">
          <strong>${formatNaira(price)}</strong>
          ${product.formerPrice ? `<del>${formatNaira(product.formerPrice)}</del>` : ""}
          ${showCart ? `
            <button class="card-cart" data-cart-add="${slug}" aria-label="Add ${product.name} to cart">
              <svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 24 24" fill="none"
                   stroke="currentColor" stroke-width="1.7" width="16" height="16">
                <path d="M6 2 3 6v14a2 2 0 002 2h14a2 2 0 002-2V6l-3-4z"/>
                <line x1="3" y1="6" x2="21" y2="6"/>
                <path d="M16 10a4 4 0 01-8 0"/>
              </svg>
            </button>` : ""}
        </div>
      </div>
    </article>`;
}

/**
 * Wire up navigation and cart/heart interactions on a grid of product cards.
 * Call this after injecting productCardHTML() into the DOM.
 * @param {HTMLElement} container  — the element containing the cards
 */
export function bindProductCards(container) {
  if (!container) return;

  container.addEventListener("click", async (e) => {
    const card    = e.target.closest(".product-card");
    const heart   = e.target.closest("[data-heart]");
    const cartBtn = e.target.closest("[data-cart-add]");

    // --- Heart / wishlist ---
    if (heart) {
      e.stopPropagation();
      const id    = heart.dataset.heart;
      if (!getToken()) {
        location.href = `login.html?reason=save&product=${heart.closest(".product-card")?.dataset.slug || ""}`;
        return;
      }
      const added = toggleLocalWishlist(id);
      heart.classList.toggle("is-saved", added);
      heart.querySelector("svg").setAttribute("fill", added ? "currentColor" : "none");
      // Also sync to backend if logged in
      if (getToken()) {
        try { await api.toggleWishlist({ product_id: id }); } catch {}
      }
      return;
    }

    // --- Add to cart (bag icon) ---
    if (cartBtn) {
      e.stopPropagation();
      const slug = cartBtn.dataset.cartAdd;
      try {
        const product = await api.getProduct(slug);
        const variant = product.variants?.[0];
        if (!variant?.id || variant.available === false) {
          showToast("This product is currently unavailable.", "error");
          return;
        }
        addToCart({
          variantId   : variant.id,
          productSlug : slug,
          name        : product.name,
          category    : CATEGORY_LABELS[product.category] || product.category,
          variant     : variant.variant_name || variant.size || "",
          image       : resolveProductImage(product),
          price       : Number(variant.price || product.price || 0),
          maxQty      : variant.stock_quantity,
        });
      } catch (err) {
        showToast(err.message || "Could not add to cart.", "error");
      }
      return;
    }

    // --- Navigate to product detail ---
    if (card) {
      const slug = card.dataset.slug;
      if (slug) location.href = `product.html?slug=${slug}`;
    }
  });

  // Keyboard: Enter on a card navigates
  container.addEventListener("keydown", (e) => {
    if (e.key !== "Enter") return;
    const card = e.target.closest(".product-card");
    if (card) location.href = `product.html?slug=${card.dataset.slug}`;
  });
}

// ============================================================
// WHATSAPP CHECKOUT MESSAGE BUILDER
// Called from cart.html when the user clicks "Proceed to Checkout".
// ============================================================

/**
 * Generate a unique order reference number.
 * Format: OAS-YYYYMMDD-XXXX  (XXXX = 4 random digits)
 * @returns {string}
 */
export function generateOrderRef() {
  const now  = new Date();
  const date = `${now.getFullYear()}${String(now.getMonth() + 1).padStart(2, "0")}${String(now.getDate()).padStart(2, "0")}`;
  const rand = String(Math.floor(1000 + Math.random() * 9000));
  return `OAS-${date}-${rand}`;
}

/**
 * Attempt to record the order on the backend.
 *
 * @param {string}  ref            — order reference
 * @param {Array}   lines          — cart lines
 * @param {number}  total          — grand total (₦)
 * @param {string}  deliveryMethod — "standard" | "express" | "pickup"
 * @param {boolean} [keepalive]    — pass true when this call may outlive the
 *   current page (e.g. called from a click handler that immediately navigates
 *   away).  keepalive: true tells the browser to complete the fetch even if
 *   the page is unloaded before the response arrives.  Requires body ≤ 64 KB.
 *   See: https://developer.mozilla.org/en-US/docs/Web/API/Request/keepalive
 */
export async function tryRecordOrder(ref, lines, total, deliveryMethod, keepalive = false) {
  try {
    // NOTE: this endpoint lives in a separate Django app (whatsapp_orders),
    // not nested under /api/orders/, because the existing backend's
    // orders/urls.py has a catch-all route (<str:order_number>/) that would
    // otherwise intercept a path like /api/orders/whatsapp/.
    await apiFetch("/api/whatsapp-orders/", {
      method   : "POST",
      keepalive,                // passed through to fetch() via ...options in apiFetch
      body     : JSON.stringify({
        order_reference  : ref,
        delivery_method  : deliveryMethod,
        total_amount     : total,
        items: lines.map((l) => ({
          product_slug : l.productSlug,
          variant_id   : l.variantId,
          name         : l.name,
          variant      : l.variant || "",
          price        : l.price,
          quantity     : l.quantity,
          line_total   : l.price * l.quantity,
        })),
      }),
    });
  } catch {
    // Endpoint not yet deployed or unreachable — silently continue.
    // The WhatsApp message itself is the primary order record.
  }
}

/**
 * Build the WhatsApp URL and message for a given set of cart lines.
 * Exported so cart.js can display the fallback link directly.
 *
 * @param {Array}  lines  — cart lines
 * @param {number} total  — grand total (₦)
 * @param {string} ref    — order reference string
 * @returns {{ url: string, message: string }}
 */
export function buildWhatsAppPayload(lines, total, ref) {
  const itemLines = lines
    .map((l) => {
      const label = l.variant ? `${l.name} (${l.variant})` : l.name;
      return `${label} - ${formatNaira(l.price)} × ${l.quantity}`;
    })
    .join("\n");

  const message =
    `Hello Oma & Sons,\n\n` +
    `I am here to make payment of ${formatNaira(total)} for the following product${lines.length > 1 ? "s" : ""}:\n\n` +
    `${itemLines}\n\n` +
    `My order number is ${ref}.\n\n` +
    `Please assist me with the payment process and order confirmation.\n\n` +
    `Thank you.`;

  const url = `https://wa.me/${WHATSAPP_NUMBER}?text=${encodeURIComponent(message)}`;
  return { url, message };
}

/**
 * Open a URL in a new tab synchronously within the user's click gesture,
 * sever the opener relationship manually, and return whether the tab opened.
 *
 * WHY NOT "noopener" IN THE FEATURE STRING
 * -----------------------------------------
 * Passing "noopener" in the third argument to window.open() causes Firefox
 * (and some versions of Chrome) to return null even when the tab opens
 * successfully.  This makes null-checking an unreliable blocked-popup signal.
 *
 * The correct approach is to omit "noopener" from the feature string and
 * instead immediately nullify newWin.opener after open() returns.  This:
 *   - Preserves a non-null WindowProxy on successful open (reliable detection).
 *   - Still returns null when the browser actually blocks the popup.
 *   - Severs the opener relationship just as securely as the feature string.
 *   - Keeps "noreferrer" in the feature string (suppresses the Referer header).
 *
 * References:
 *   https://developer.mozilla.org/en-US/docs/Web/API/Window/open#noopener
 *   https://developer.mozilla.org/en-US/docs/Web/HTML/Attributes/rel/noopener
 *
 * @param {string} url
 * @returns {boolean}  true when the tab opened, false when it was blocked
 */
function openWhatsAppTab(url) {
  // ── Why we pass NO feature flags to window.open() ──────────────────────
  //
  // Both "noopener" and "noreferrer" cause Firefox (and some other browsers)
  // to discard the WindowProxy reference before returning it, so window.open()
  // returns null even when the tab opens successfully.  MDN documents this:
  //   "noreferrer implies noopener."
  //   https://developer.mozilla.org/en-US/docs/Web/API/Window/open
  //
  // Using null as a blocked-popup signal is therefore unreliable when either
  // flag is present.  The fix is to omit the feature string entirely, so
  // the browser uses its defaults and returns a non-null WindowProxy on
  // success and null only when the popup is genuinely blocked.
  //
  // We then immediately set newWin.opener = null to sever the opener
  // relationship manually, which is equivalent in effect to "noopener"
  // without affecting the return value.
  //
  // The Referer header is suppressed at the HTML level by the existing
  // <meta name="referrer" content="no-referrer"> tag rather than via
  // the feature string, so we do not lose that protection.
  // (If that meta tag is not present, add it to index.html / cart.html.)
  //
  // Must be called synchronously within the user gesture — no await before this.
  const newWin = window.open(url, "_blank");

  if (!newWin) {
    // Browser returned null — the popup was genuinely blocked.
    return false;
  }

  // Sever the opener relationship immediately after confirming a non-null return.
  try {
    newWin.opener = null;
  } catch {
    // Cross-origin pages may throw when setting .opener; the browser already
    // isolates cross-origin windows in that case, so this is safe to ignore.
  }

  return true;
}

/**
 * Initiate the WhatsApp checkout flow from the cart page.
 *
 * IMPORTANT: this function is synchronous and must be called directly
 * inside a click event handler with no await before it.  Any async work
 * before window.open() causes browsers to classify the new tab as an
 * unsolicited popup and block it.
 *
 * Returns a result object so cart.js can respond appropriately:
 *
 *   { success: true }
 *       Tab opened.  Cart cleared.  Backend recording fired in background.
 *       sessionStorage key "oma_whatsapp_sent" set so a reload shows notice.
 *
 *   { success: false, url, ref, lines, total, deliveryMethod }
 *       Popup blocked.  Cart NOT cleared.  No backend recording yet.
 *       All fields needed for the fallback link and a later recording attempt
 *       are returned so cart.js can complete the handoff when the customer
 *       explicitly clicks the fallback link.
 *
 * sessionStorage is written ONLY on success to avoid showing a stale
 * "order sent" notice when the popup was blocked and the page is reloaded.
 *
 * @param {Array}  lines
 * @param {number} total
 * @param {string} deliveryMethod
 * @returns {{ success: boolean, url?: string, ref?: string,
 *             lines?: Array, total?: number, deliveryMethod?: string }}
 */
export function proceedToWhatsApp(lines, total, deliveryMethod) {
  const ref       = generateOrderRef();
  const { url }   = buildWhatsAppPayload(lines, total, ref);

  // ── Open synchronously within the user gesture ──────────────────────────
  const opened = openWhatsAppTab(url);

  if (!opened) {
    // Popup was blocked — do NOT write sessionStorage, do NOT clear the cart.
    // Return everything the caller needs to show the fallback and retry.
    return { success: false, url, ref, lines, total, deliveryMethod };
  }

  // Tab opened successfully.
  // 1. Write sessionStorage NOW (after confirmed success) so a page reload
  //    shows the "sent" notice only when the handoff actually happened.
  sessionStorage.setItem("oma_whatsapp_sent",   ref);
  sessionStorage.setItem("oma_whatsapp_method", deliveryMethod);

  // 2. Clear the cart — the customer has been handed off.
  clearCart();

  // 3. Best-effort background recording — fires after the tab is open.
  //    If the endpoint is down the WhatsApp handoff is unaffected.
  tryRecordOrder(ref, lines, total, deliveryMethod).catch(() => {});

  return { success: true };
}
