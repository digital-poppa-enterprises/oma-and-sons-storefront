/**
 * home.js — Oma & Sons · Home Page
 * ==================================
 * Responsibilities:
 *   1. Render the shared header, footer, and WhatsApp widget
 *   2. Build the hero carousel
 *   3. Build the category grid
 *   4. Fetch and render Hot Deals from the backend API
 */

import {
  renderHeader,
  renderFooter,
  renderWhatsAppWidget,
  HERO_SLIDES,
  CATEGORY_ASSETS,
  CATEGORY_LABELS,
  NAV_CATEGORIES,
  api,
  productCardHTML,
  bindProductCards,
} from "./app.js";

// ============================================================
// 1. SHARED CHROME
// ============================================================
renderHeader();
renderFooter();
renderWhatsAppWidget();

// ============================================================
// 2. HERO CAROUSEL
// ============================================================

const heroSection  = document.getElementById("hero");
const slidesWrap   = document.getElementById("hero-slides");
const prevBtn      = document.getElementById("hero-prev");
const nextBtn      = document.getElementById("hero-next");
const dotsWrap     = document.getElementById("hero-dots");

let activeSlide    = 0;
let autoInterval   = null;
let pointerStartX  = null;

/** Build the slide and dot markup once */
function buildHero() {
  // Slides
  HERO_SLIDES.forEach((slide, i) => {
    const div = document.createElement("div");
    div.className = `hero-slide${i === 0 ? " is-active" : ""}`;
    div.style.backgroundImage = `url(${slide.image})`;
    div.setAttribute("aria-hidden", String(i !== 0));
    div.innerHTML = `
      <div class="hero-overlay"></div>
      <div class="hero-content">
        <h1>${slide.title.map((line) => `<span>${line}</span>`).join("")}</h1>
        <p>${slide.copy}</p>
        <a href="shop.html" class="hero-cta">Shop Now</a>
      </div>`;
    slidesWrap.appendChild(div);

    // Dot button
    const dot = document.createElement("button");
    dot.className = i === 0 ? "is-active" : "";
    dot.setAttribute("role", "tab");
    dot.setAttribute("aria-label", `Go to slide ${i + 1}`);
    dot.addEventListener("click", () => goTo(i));
    dotsWrap.appendChild(dot);
  });
}

/** Activate a specific slide */
function goTo(index) {
  const slides = slidesWrap.querySelectorAll(".hero-slide");
  const dots   = dotsWrap.querySelectorAll("button");

  slides[activeSlide].classList.remove("is-active");
  slides[activeSlide].setAttribute("aria-hidden", "true");
  dots[activeSlide].classList.remove("is-active");

  activeSlide = (index + HERO_SLIDES.length) % HERO_SLIDES.length;

  slides[activeSlide].classList.add("is-active");
  slides[activeSlide].setAttribute("aria-hidden", "false");
  dots[activeSlide].classList.add("is-active");
}

/** Move by delta (−1 = previous, +1 = next) */
function move(delta) {
  goTo(activeSlide + delta);
}

/** Start the auto-advance interval */
function startAuto() {
  stopAuto();
  autoInterval = setInterval(() => move(1), 6500);
}

/** Stop the auto-advance interval */
function stopAuto() {
  if (autoInterval) clearInterval(autoInterval);
}

// Arrow buttons
prevBtn.addEventListener("click", () => { move(-1); startAuto(); });
nextBtn.addEventListener("click", () => { move(1);  startAuto(); });

// Show/hide arrows on hover
heroSection.addEventListener("mouseenter", () => {
  prevBtn.classList.add("is-visible");
  nextBtn.classList.add("is-visible");
  stopAuto();
});
heroSection.addEventListener("mouseleave", () => {
  prevBtn.classList.remove("is-visible");
  nextBtn.classList.remove("is-visible");
  startAuto();
});

// Swipe support
heroSection.addEventListener("pointerdown", (e) => { pointerStartX = e.clientX; });
heroSection.addEventListener("pointerup",   (e) => {
  if (pointerStartX === null) return;
  const delta = e.clientX - pointerStartX;
  if (Math.abs(delta) > 40) move(delta > 0 ? -1 : 1);
  pointerStartX = null;
  startAuto();
});

buildHero();
startAuto();

// ============================================================
// 3. CATEGORY GRID
// ============================================================

const catGrid = document.getElementById("category-grid");

NAV_CATEGORIES.forEach((cat) => {
  const a = document.createElement("a");
  a.href      = `shop.html?category=${cat}`;
  a.className = `category-tile category-tile--${cat}`;
  a.innerHTML = `
    <img src="${CATEGORY_ASSETS[cat]}" alt="${CATEGORY_LABELS[cat]}" loading="lazy" />
    <span class="category-cover"></span>
    <strong>${CATEGORY_LABELS[cat]}</strong>`;
  catGrid.appendChild(a);
});

// ============================================================
// 4. HOT DEALS
// Fetch the backend trending deals and render up to 4 cards.
// If the fetch fails or returns nothing, the section stays hidden.
// ============================================================

(async () => {
  try {
    const payload = await api.getDeals();
    const deals   = (Array.isArray(payload) ? payload : payload?.results || []).slice(0, 4);
    if (!deals.length) return;

    const grid    = document.getElementById("hot-deal-grid");
    const section = document.getElementById("hot-deals-section");

    grid.innerHTML = deals.map((p) => productCardHTML(p, "deal", true)).join("");
    section.style.display = "";           // show the section
    bindProductCards(grid);               // wire up navigation + cart/heart
  } catch {
    // Silently hide the section if the fetch fails
  }
})();
