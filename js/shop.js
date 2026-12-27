/**
 * shop.js — Oma & Sons · Shop / Browse Page
 * ===========================================
 * Handles:
 *   - Rendering the shared header (compact mobile + full desktop)
 *   - Reading ?category= from the URL
 *   - Fetching products from the backend with debouncing
 *   - Applying client-side sort after fetch
 *   - Desktop filter rail + mobile bottom-sheet filter
 *   - Load More pagination (4 items at a time)
 */

import {
  renderHeader,
  renderFooter,
  renderWhatsAppWidget,
  CATEGORY_LABELS,
  NAV_CATEGORIES,
  api,
  productCardHTML,
  bindProductCards,
  cartCount,
  getToken,
} from "./app.js";

// ============================================================
// COMPACT MOBILE HEADER (shown instead of the full header)
// ============================================================

function renderCompactHeader() {
  const wrap = document.getElementById("compact-header");
  if (!wrap) return;
  const count = cartCount();
  wrap.innerHTML = `
    <header class="mobile-compact-header mobile-only">
      <button id="compact-menu-btn" aria-label="Open menu">
        <svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 24 24" fill="none"
             stroke="currentColor" stroke-width="1.7" stroke-linecap="round" stroke-linejoin="round">
          <line x1="3" y1="12" x2="21" y2="12"/>
          <line x1="3" y1="6"  x2="21" y2="6"/>
          <line x1="3" y1="18" x2="21" y2="18"/>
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
// The compact header's menu button opens the same menu as the main header
document.getElementById("compact-menu-btn")?.addEventListener("click", () => {
  document.getElementById("mobile-menu-btn")?.click();
});
renderFooter();
renderWhatsAppWidget();

// ============================================================
// STATE
// ============================================================

const params = new URLSearchParams(location.search);

let state = {
  category : params.get("category") || "",
  minPrice : "",
  maxPrice : "",
  sort     : "featured",
  search   : "",
};

let allProducts  = [];   // current fetch result
let visibleCount = 4;    // how many to show at a time
let fetchTimer   = null; // debounce handle

// ============================================================
// DOM REFERENCES
// ============================================================

const grid          = document.getElementById("product-grid");
const gridState     = document.getElementById("grid-state");
const loadMoreBtn   = document.getElementById("load-more-btn");
const searchInput   = document.getElementById("search-input");
const sortDesktop   = document.getElementById("sort-desktop");
const countLabel    = document.getElementById("product-count");
const headingEl     = document.getElementById("shop-heading");
const breadCat      = document.getElementById("breadcrumb-category");
const mobileFilterBtn  = document.getElementById("mobile-filter-btn");
const filterSheetLayer = document.getElementById("filter-sheet-layer");
const closeSheetBtn    = document.getElementById("close-filter-sheet");

// ============================================================
// HEADING HELPERS
// ============================================================

function updateHeading() {
  const name = state.category ? CATEGORY_LABELS[state.category] : "All Products";
  if (state.category === "clothes") {
    headingEl.textContent = "Premium Thrift Clothes";
  } else if (!state.category) {
    headingEl.textContent = "Premium Thrift Finds";
  } else {
    headingEl.textContent = `Premium ${name}`;
  }

  // Breadcrumb extra segment
  if (breadCat) {
    breadCat.innerHTML = state.category ? `<span>›</span><span>${name}</span>` : "";
  }
}

// ============================================================
// FILTER RAIL BUILDERS
// ============================================================

function buildDesktopFilters() {
  const wrap = document.getElementById("desktop-category-filters");
  if (!wrap) return;

  const all = document.createElement("button");
  all.textContent = "All Products";
  all.className   = !state.category ? "is-current" : "";
  all.addEventListener("click", () => { state.category = ""; state.minPrice = ""; state.maxPrice = ""; syncFilterUI(); fetch(); });
  wrap.appendChild(all);

  NAV_CATEGORIES.forEach((cat) => {
    const btn = document.createElement("button");
    btn.textContent = CATEGORY_LABELS[cat];
    btn.className   = state.category === cat ? "is-current" : "";
    btn.dataset.cat = cat;
    btn.addEventListener("click", () => { state.category = cat; syncFilterUI(); fetch(); });
    wrap.appendChild(btn);
  });
}

function buildMobileFilters() {
  const wrap = document.getElementById("mobile-category-filters");
  if (!wrap) return;

  const all = document.createElement("button");
  all.textContent = "All Products";
  all.className   = !state.category ? "is-current" : "";
  all.addEventListener("click", () => { state.category = ""; syncFilterUI(); });
  wrap.appendChild(all);

  NAV_CATEGORIES.forEach((cat) => {
    const btn = document.createElement("button");
    btn.textContent = CATEGORY_LABELS[cat];
    btn.className   = state.category === cat ? "is-current" : "";
    btn.dataset.cat = cat;
    btn.addEventListener("click", () => {
      state.category = cat;
      wrap.querySelectorAll("button").forEach((b) => b.classList.toggle("is-current", b.dataset.cat === cat || (!cat && !b.dataset.cat)));
    });
    wrap.appendChild(btn);
  });
}

/** Keep desktop filter buttons in sync with current state */
function syncFilterUI() {
  document.querySelectorAll("#desktop-category-filters button").forEach((btn) => {
    btn.classList.toggle("is-current",
      btn.dataset.cat ? btn.dataset.cat === state.category : !state.category);
  });
  document.querySelectorAll("#mobile-category-filters button").forEach((btn) => {
    btn.classList.toggle("is-current",
      btn.dataset.cat ? btn.dataset.cat === state.category : !state.category);
  });
  updateHeading();
}

buildDesktopFilters();
buildMobileFilters();
updateHeading();

// ============================================================
// PRODUCT FETCH (debounced 180 ms)
// ============================================================

function fetch() {
  clearTimeout(fetchTimer);
  fetchTimer = setTimeout(doFetch, 180);
}

async function doFetch() {
  gridState.style.display = "";
  gridState.textContent   = "Loading products…";
  gridState.className     = "inline-state";
  grid.querySelectorAll(".product-card").forEach((c) => c.remove());
  loadMoreBtn.style.display = "none";

  try {
    const payload = await api.listProducts({
      category  : state.category,
      min_price : state.minPrice,
      max_price : state.maxPrice,
      sort      : state.sort,
      search    : state.search,
    });

    allProducts  = Array.isArray(payload) ? payload : (payload?.results || []);
    visibleCount = state.category ? Math.min(4, allProducts.length) : 4;

    if (!allProducts.length) {
      gridState.textContent = "No products found.";
      countLabel.textContent = "0 Products";
      return;
    }

    gridState.style.display = "none";
    countLabel.textContent  = `${allProducts.length} Products`;
    renderPage();

  } catch {
    gridState.textContent = "We couldn't load products right now. Please try again shortly.";
    gridState.className   = "inline-state error-state";
  }
}

/** Render (or re-render) the visible slice of allProducts */
function renderPage() {
  grid.querySelectorAll(".product-card").forEach((c) => c.remove());

  const slice    = allProducts.slice(0, visibleCount);
  const fragment = document.createDocumentFragment();
  slice.forEach((p) => {
    const tmp = document.createElement("div");
    tmp.innerHTML = productCardHTML(p, "shop", true);
    fragment.appendChild(tmp.firstElementChild);
  });
  grid.appendChild(fragment);
  bindProductCards(grid);

  loadMoreBtn.style.display = !state.category && visibleCount < allProducts.length ? "" : "none";
}

// ============================================================
// EVENTS
// ============================================================

// Search (debounced)
searchInput?.addEventListener("input", () => {
  state.search = searchInput.value.trim();
  visibleCount = 4;
  fetch();
});

// Desktop sort
sortDesktop?.addEventListener("change", () => {
  state.sort = sortDesktop.value;
  fetch();
});

// Desktop apply filter
document.getElementById("apply-filter-desktop")?.addEventListener("click", () => {
  state.minPrice = document.getElementById("min-price")?.value || "";
  state.maxPrice = document.getElementById("max-price")?.value || "";
  visibleCount   = 4;
  fetch();
});

// Load More
loadMoreBtn?.addEventListener("click", () => {
  visibleCount += 4;
  renderPage();
});

// Mobile filter sheet — open
mobileFilterBtn?.addEventListener("click", () => {
  filterSheetLayer.style.display = "block";
});

// Mobile filter sheet — close (backdrop or X button)
filterSheetLayer?.addEventListener("click", (e) => {
  if (e.target === filterSheetLayer) filterSheetLayer.style.display = "none";
});
closeSheetBtn?.addEventListener("click", () => {
  filterSheetLayer.style.display = "none";
});

// Mobile apply
document.getElementById("apply-filter-mobile")?.addEventListener("click", () => {
  state.minPrice = document.getElementById("mobile-min-price")?.value || "";
  state.maxPrice = document.getElementById("mobile-max-price")?.value || "";
  state.sort     = document.getElementById("sort-mobile")?.value || "featured";
  sortDesktop.value = state.sort;
  visibleCount   = 4;
  filterSheetLayer.style.display = "none";
  syncFilterUI();
  fetch();
});

// ============================================================
// INITIAL FETCH
// ============================================================
fetch();
