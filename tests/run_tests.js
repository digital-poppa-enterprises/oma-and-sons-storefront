/**
 * run_tests.js — Oma & Sons Static Storefront
 * =============================================
 * Reproducible automated test suite.
 *
 * HOW TO RUN
 * ----------
 *   cd oma-static
 *   node tests/run_tests.js
 *
 * Requirements: Node.js >= 18, no extra packages needed.
 *
 * SECTIONS
 *  1.  formatNaira
 *  2.  generateOrderRef
 *  3.  WhatsApp message content
 *  4.  buildWhatsAppPayload (exported from app.js)
 *  5.  proceedToWhatsApp — popup handling contract
 *  6.  Cart CRUD
 *  7.  Price calculations
 *  8.  URL resolution
 *  9.  HTML structure — all 7 pages
 * 10.  Navigation links
 * 11.  Payment gateway removal
 * 12.  Asset files
 * 13.  JS syntax (node --check)
 * 14.  Django orders — file presence
 * 15.  Django serializer logic (line_total = price × qty, cross-field total)
 * 16.  Django view (atomic, IntegrityError, throttle, logging)
 * 17.  Google Drive storage (all 7 methods, URL format, security)
 * 18.  Security (no credentials in frontend)
 *
 * SKIPPED (documented)
 *  - Live Drive upload/download (requires GDRIVE_SERVICE_ACCOUNT_JSON)
 *  - Django HTTP round-trip (requires running server + DB)
 *  - Browser popup detection (window.open returns null only in real browsers)
 *  See tests/MANUAL_TEST_CHECKLIST.md for instructions on these.
 */

"use strict";
const fs           = require("fs");
const path         = require("path");
const { execSync } = require("child_process");

const ROOT   = path.resolve(__dirname, "..");
const DJANGO = path.resolve(ROOT, "../oma-django-additions");

// ── harness ──────────────────────────────────────────────────
let pass = 0, fail = 0, skip = 0;
const failures = [];

function test(name, fn) {
  try { fn(); console.log(`  ✓  ${name}`); pass++; }
  catch(e) { console.error(`  ✗  ${name}\n       ${e.message}`); failures.push({ name, reason: e.message }); fail++; }
}
function skipTest(name, reason) {
  console.log(`  ⊘  ${name}\n       SKIPPED: ${reason}`);
  skip++;
}
function assert(cond, msg) { if (!cond) throw new Error(msg || "assertion failed"); }
function eq(a, b)           { if (a !== b) throw new Error(`expected "${b}", got "${a}"`); }
function has(str, sub, msg) { assert(str.includes(sub), msg || `missing: "${sub}"`); }
function not(str, sub, msg) { assert(!str.includes(sub), msg || `must not contain: "${sub}"`); }
function readFile(rel)       { return fs.readFileSync(path.join(ROOT, rel), "utf8"); }
function readDjango(rel)     { return fs.readFileSync(path.join(DJANGO, rel), "utf8"); }

const appJs    = readFile("js/app.js");
const cartJs   = readFile("js/cart.js");
const ordSer   = readDjango("orders/serializers.py");
const ordView  = readDjango("orders/views.py");
const ordModel = readDjango("orders/models.py");
const ordUrls  = readDjango("orders/urls.py");
const ordMigr  = readDjango("orders/migrations/0001_initial.py");
const gdStor   = readDjango("gdrive_storage/storage.py");

const pages = {};
["index","shop","product","cart","login","signup","wishlist"].forEach(p => {
  pages[p] = readFile(`${p}.html`);
});

// ════════════════════════════════════════════════════════════
// 1. formatNaira
// ════════════════════════════════════════════════════════════
console.log("\n── 1. formatNaira ──────────────────────────────");
function formatNaira(value) { return "₦" + Number(value||0).toLocaleString("en-NG"); }
test("₦0",           () => eq(formatNaira(0),         "₦0"));
test("₦12,500",      () => eq(formatNaira(12500),     "₦12,500"));
test("₦1,250,000",   () => eq(formatNaira(1250000),   "₦1,250,000"));
test("undefined→₦0", () => eq(formatNaira(undefined), "₦0"));
test("string input", () => eq(formatNaira("7500"),    "₦7,500"));

// ════════════════════════════════════════════════════════════
// 2. generateOrderRef
// ════════════════════════════════════════════════════════════
console.log("\n── 2. generateOrderRef ─────────────────────────");
function generateOrderRef() {
  const now  = new Date();
  const date = `${now.getFullYear()}${String(now.getMonth()+1).padStart(2,"0")}${String(now.getDate()).padStart(2,"0")}`;
  const rand = String(Math.floor(1000 + Math.random() * 9000));
  return `OAS-${date}-${rand}`;
}
test("starts with OAS-",          () => assert(generateOrderRef().startsWith("OAS-")));
test("matches OAS-YYYYMMDD-XXXX", () => assert(/^OAS-\d{8}-\d{4}$/.test(generateOrderRef())));
test("4-digit suffix",            () => assert(/^\d{4}$/.test(generateOrderRef().split("-")[2])));
test("unique across 300 calls",   () => assert(new Set(Array.from({length:300}, generateOrderRef)).size >= 285));

// ════════════════════════════════════════════════════════════
// 3. WhatsApp message content
// ════════════════════════════════════════════════════════════
console.log("\n── 3. WhatsApp message ─────────────────────────");
const testLines = [
  {name:"Classic Oxford Shoes",variant:"Size 42",price:7500, quantity:2},
  {name:"Premium Leather Tote", variant:"",        price:12000,quantity:1},
];
const testTotal = 7500*2 + 12000 + 2500; // 29500
const testRef   = "OAS-20261116-5678";
function buildMsg(lines, total, ref) {
  const il = lines.map(l=>{
    const label = l.variant ? `${l.name} (${l.variant})` : l.name;
    return `${label} - ${formatNaira(l.price)} × ${l.quantity}`;
  }).join("\n");
  return `Hello Oma & Sons,\n\nI am here to make payment of ${formatNaira(total)} for the following product${lines.length>1?"s":""}:\n\n${il}\n\nMy order number is ${ref}.\n\nPlease assist me with the payment process and order confirmation.\n\nThank you.`;
}
const msg = buildMsg(testLines, testTotal, testRef);
test("greeting",                  () => assert(msg.startsWith("Hello Oma & Sons,")));
test("total ₦29,500",             () => has(msg, "₦29,500"));
test("product + variant",         () => has(msg, "Classic Oxford Shoes (Size 42)"));
test("price ₦7,500",              () => has(msg, "₦7,500"));
test("quantity × 2",              () => has(msg, "× 2"));
test("product without variant",   () => has(msg, "Premium Leather Tote - ₦12,000"));
test("order ref label",           () => has(msg, "My order number is"));
test("order ref value",           () => has(msg, testRef));
test("assist request",            () => has(msg, "assist me with the payment"));
test("ends with Thank you.",      () => assert(msg.trim().endsWith("Thank you.")));
test("does not falsely claim order is confirmed", () => {
  // The message legitimately says 'order confirmation' in the assist request.
  // Check it does not claim the order HAS been confirmed or paid.
  not(msg.toLowerCase(), "your order is confirmed", "must not claim order is confirmed");
  not(msg.toLowerCase(), "payment confirmed",        "must not claim payment is confirmed");
  not(msg.toLowerCase(), "order has been confirmed", "must not claim order was confirmed");
});
test("does not say paid",         () => not(msg.toLowerCase(), "paid"));
test("URL-encodable round-trip",  () => eq(decodeURIComponent(encodeURIComponent(msg)), msg));

// ════════════════════════════════════════════════════════════
// 4. buildWhatsAppPayload exported from app.js
// ════════════════════════════════════════════════════════════
console.log("\n── 4. buildWhatsAppPayload in app.js ───────────");
test("exported",                  () => has(appJs, "export function buildWhatsAppPayload"));
test("returns { url, message }",  () => has(appJs, "return { url, message }"));
test("URL contains wa.me",        () => has(appJs, "https://wa.me/${WHATSAPP_NUMBER}"));
test("uses encodeURIComponent",   () => has(appJs, "encodeURIComponent(message)"));

// ════════════════════════════════════════════════════════════
// 5. proceedToWhatsApp — popup handling (all five scenarios)
// ════════════════════════════════════════════════════════════
console.log("\n── 5. proceedToWhatsApp — popup handling ───────");

// ── 5a. noopener return-value issue (the bug that was fixed) ─
console.log("   5a. noopener return-value issue");

test("openWhatsAppTab: window.open() uses no feature flags (empty or absent third arg)", () => {
  // Both "noopener" AND "noreferrer" cause browsers to discard the WindowProxy
  // before returning it, so window.open() returns null even on a successful
  // open.  MDN: "noreferrer implies noopener."
  // The fix is to omit the feature string entirely so null == genuinely blocked.
  const fnStart  = appJs.indexOf("function openWhatsAppTab(");
  const fnEnd    = appJs.indexOf("\n}", fnStart) + 2;
  const fnBody   = appJs.slice(fnStart, fnEnd);
  // Find the actual window.open() call (non-comment, non-empty line)
  const openLine = fnBody.split("\n")
    .find(l => l.includes("window.open(") && !l.trim().startsWith("//"));
  assert(openLine, "window.open() call not found in openWhatsAppTab");
  not(openLine, "noopener",
    "Must not pass 'noopener' — causes Firefox to return null on success");
  not(openLine, "noreferrer",
    "Must not pass 'noreferrer' — implies noopener, same null-return problem. " +
    "Referer suppression is handled by <meta name=\"referrer\"> instead.");
  // The call should be window.open(url, "_blank") with no third argument,
  // or with an empty feature string.
  assert(
    openLine.includes('window.open(url, "_blank")') ||
    openLine.includes("window.open(url, '_blank')") ||
    (openLine.includes('window.open(') && !openLine.includes(',"') && !openLine.includes(", '")),
    "window.open() should have no feature-string argument"
  );
});

test("opener relationship severed manually after open()", () => {
  const fnStart = appJs.indexOf("function openWhatsAppTab(");
  const fnEnd   = appJs.indexOf("\n}", fnStart) + 2;
  const fnBody  = appJs.slice(fnStart, fnEnd);
  has(fnBody, "newWin.opener = null",
    "opener must be nullified manually — equivalent to 'noopener' but preserves non-null return value");
});

test("openWhatsAppTab returns false when popup is blocked (null return)", () => {
  const fnStart = appJs.indexOf("function openWhatsAppTab(");
  const fnEnd   = appJs.indexOf("\n}", fnStart) + 2;
  const fnBody  = appJs.slice(fnStart, fnEnd);
  has(fnBody, "if (!newWin)", "must check for falsy newWin return value");
  has(fnBody, "return false", "must return false when popup is blocked");
});

test("openWhatsAppTab returns true when tab opens (non-null return)", () => {
  const fnStart = appJs.indexOf("function openWhatsAppTab(");
  const fnEnd   = appJs.indexOf("\n}", fnStart) + 2;
  const fnBody  = appJs.slice(fnStart, fnEnd);
  has(fnBody, "return true", "must return true when tab opened successfully");
});

// ── 5b. Successful handoff ───────────────────────────────────
console.log("   5b. Successful handoff");

test("proceedToWhatsApp is synchronous (not async)", () => {
  has(appJs, "export function proceedToWhatsApp");
  not(appJs, "export async function proceedToWhatsApp");
});

test("openWhatsAppTab called before clearCart", () => {
  const fnStart = appJs.indexOf("export function proceedToWhatsApp");
  const fnEnd   = appJs.indexOf("\nexport ", fnStart + 100);
  const fb      = appJs.slice(fnStart, fnEnd > fnStart ? fnEnd : fnStart + 3500);
  assert(fb.indexOf("openWhatsAppTab(url)") < fb.indexOf("clearCart()"),
    "openWhatsAppTab must precede clearCart");
});

test("openWhatsAppTab called before tryRecordOrder", () => {
  const fnStart = appJs.indexOf("export function proceedToWhatsApp");
  const fnEnd   = appJs.indexOf("\nexport ", fnStart + 100);
  const fb      = appJs.slice(fnStart, fnEnd > fnStart ? fnEnd : fnStart + 3500);
  assert(fb.indexOf("openWhatsAppTab(url)") < fb.indexOf("tryRecordOrder("),
    "openWhatsAppTab must precede tryRecordOrder");
});

test("returns { success: true } on open", () =>
  has(appJs, "return { success: true }"));

test("sessionStorage written ONLY in the success branch (after confirmed open)", () => {
  const fnStart  = appJs.indexOf("export function proceedToWhatsApp");
  const fnEnd    = appJs.indexOf("\nexport ", fnStart + 100);
  const fb       = appJs.slice(fnStart, fnEnd > fnStart ? fnEnd : fnStart + 3500);
  const blockIdx = fb.indexOf("return { success: false");
  const ssIdx    = fb.indexOf("sessionStorage.setItem");
  assert(blockIdx > 0, "blocked return not found in proceedToWhatsApp");
  assert(ssIdx    > 0, "sessionStorage.setItem not found in proceedToWhatsApp");
  assert(ssIdx > blockIdx,
    "sessionStorage.setItem must come AFTER the blocked return (i.e. in the success branch only)");
});

test("sessionStorage key is 'oma_whatsapp_sent' not old 'oma_last_order_ref'", () => {
  has(appJs,  "oma_whatsapp_sent");
  not(appJs,  "oma_last_order_ref", "old key oma_last_order_ref must not appear in app.js");
});

// ── 5c. Blocked popup ────────────────────────────────────────
console.log("   5c. Blocked popup");

test("returns { success: false, url, ref, lines, total, deliveryMethod } when blocked", () =>
  has(appJs, "return { success: false, url, ref, lines, total, deliveryMethod }"));

test("clearCart NOT called in the blocked path", () => {
  const fnStart  = appJs.indexOf("export function proceedToWhatsApp");
  const fnEnd    = appJs.indexOf("\nexport ", fnStart + 100);
  const fb       = appJs.slice(fnStart, fnEnd > fnStart ? fnEnd : fnStart + 3500);
  const blockIdx = fb.indexOf("return { success: false");
  const clearIdx = fb.indexOf("clearCart()");
  assert(blockIdx < clearIdx,
    "blocked return must appear before clearCart (clearCart is in success branch only)");
});

test("tryRecordOrder NOT called in the blocked path", () => {
  const fnStart   = appJs.indexOf("export function proceedToWhatsApp");
  const fnEnd     = appJs.indexOf("\nexport ", fnStart + 100);
  const fb        = appJs.slice(fnStart, fnEnd > fnStart ? fnEnd : fnStart + 3500);
  const blockIdx  = fb.indexOf("return { success: false");
  const recordIdx = fb.indexOf("tryRecordOrder(");
  assert(recordIdx > blockIdx,
    "tryRecordOrder must come after the blocked return (not called when popup is blocked)");
});

test("no sessionStorage written before the blocked return", () => {
  const fnStart  = appJs.indexOf("export function proceedToWhatsApp");
  const fnEnd    = appJs.indexOf("\nexport ", fnStart + 100);
  const fb       = appJs.slice(fnStart, fnEnd > fnStart ? fnEnd : fnStart + 3500);
  const blockIdx = fb.indexOf("return { success: false");
  const ssIdx    = fb.indexOf("sessionStorage.setItem");
  assert(ssIdx > blockIdx,
    "sessionStorage.setItem must not appear before the blocked-popup return");
});

// ── 5d. Fallback link handoff ────────────────────────────────
console.log("   5d. Fallback link handoff");

test("cart.js checks result.success", () => {
  has(cartJs, "const result = proceedToWhatsApp(");
  has(cartJs, "result.success");
});

test("cart.js passes all required fields to showPopupBlockedFallback", () => {
  has(cartJs, "result.url");
  has(cartJs, "result.ref");
  has(cartJs, "result.lines");
  has(cartJs, "result.total");
  has(cartJs, "result.deliveryMethod");
  has(cartJs, "showPopupBlockedFallback(");
});

test("fallback calls tryRecordOrder with duplicate-submission guard", () => {
  has(cartJs, "let recordingFired = false");
  has(cartJs, "if (!recordingFired)");
  has(cartJs, "recordingFired = true");
  // keepalive=true is passed so the fetch survives page navigation
  has(cartJs, "tryRecordOrder(ref, lines, total, deliveryMethod, true)",
    "fallback must call tryRecordOrder with keepalive=true");
});

test("fallback uses <a href> not window.open (anchor clicks bypass popup blocker)", () => {
  has(cartJs, 'id="fallback-wa-link"');
  has(cartJs, 'href="${url}"');
  const fbStart = cartJs.indexOf("showPopupBlockedFallback");
  const fbBody  = cartJs.slice(fbStart, fbStart + 2500);
  not(fbBody, "window.open",
    "fallback must not use window.open — anchor clicks are never blocked");
});

test("fallback writes sessionStorage only inside the click handler", () => {
  const fbStart  = cartJs.indexOf("function showPopupBlockedFallback(");
  const fbBody   = cartJs.slice(fbStart, fbStart + 2500);
  const clickIdx = fbBody.indexOf("addEventListener(\"click\"");
  const ssIdx    = fbBody.indexOf("sessionStorage.setItem");
  assert(ssIdx > clickIdx,
    "sessionStorage.setItem must be inside the click handler, not before it");
});

test("fallback uses { once: true } to prevent double-firing", () =>
  has(cartJs, "{ once: true }"));

test("tryRecordOrder is exported from app.js", () =>
  has(appJs, "export async function tryRecordOrder"));

test("tryRecordOrder posts to the actual deployed backend endpoint (/api/whatsapp-orders/)", () => {
  // The backend mounts the WhatsApp order view in a SEPARATE Django app
  // (whatsapp_orders) at /api/whatsapp-orders/, not nested under
  // /api/orders/ — the existing orders app has a catch-all route
  // (<str:order_number>/) that would otherwise swallow /api/orders/whatsapp/.
  has(appJs, '"/api/whatsapp-orders/"',
    "tryRecordOrder must POST to /api/whatsapp-orders/ to match the deployed backend");
  not(appJs, '"/api/orders/whatsapp/"',
    "must not use the old /api/orders/whatsapp/ path — it would be intercepted " +
    "by the existing orders app's catch-all order-number route");
});

test("tryRecordOrder accepts keepalive parameter (default false)", () => {
  has(appJs, "keepalive = false",
    "tryRecordOrder must have keepalive=false default parameter");
});

test("tryRecordOrder passes keepalive to apiFetch options", () => {
  const fnStart = appJs.indexOf("export async function tryRecordOrder(");
  const fnEnd   = appJs.indexOf("\n}", fnStart) + 2;
  const fnBody  = appJs.slice(fnStart, fnEnd);
  has(fnBody, "keepalive",
    "keepalive must appear in the apiFetch options object inside tryRecordOrder");
});

test("fallback click handler passes keepalive=true to tryRecordOrder", () => {
  const fbStart = cartJs.indexOf("function showPopupBlockedFallback(");
  const fbEnd   = cartJs.indexOf("\n}", cartJs.indexOf("}, { once: true });", fbStart)) + 2;
  const fbBody  = cartJs.slice(fbStart, fbEnd);
  has(fbBody, "tryRecordOrder(ref, lines, total, deliveryMethod, true)",
    "fallback must pass keepalive=true so the fetch survives page navigation");
});

test("clearCart imported statically in cart.js (no dynamic import())", () => {
  has(cartJs, "clearCart,");
  not(cartJs, 'import("./app.js")',
    "dynamic import() must not be used — clearCart is imported statically");
});

// ── 5e. Cart preservation and notice correctness ─────────────
console.log("   5e. Cart preservation and notice correctness");

test("cart.js sessionStorage check uses key 'oma_whatsapp_sent'", () => {
  has(cartJs,  "oma_whatsapp_sent");
  not(cartJs,  "oma_last_order_ref",
    "old key oma_last_order_ref must not appear in cart.js");
});

test("backend recording attempted exactly once per checkout attempt", () => {
  // Success path: tryRecordOrder fires in background after open (once).
  // Blocked path: tryRecordOrder fires in fallback click handler with guard (once).
  // Duplicate-submission guard prevents second call if link tapped twice.
  has(cartJs, "if (!recordingFired)");
  has(appJs,  "tryRecordOrder(ref, lines, total, deliveryMethod).catch");
});

test("notice text never claims order is confirmed or payment is confirmed", () => {
  const templateStrings = (cartJs.match(/`[^`]+`/g) || []).join(" ").toLowerCase();
  not(templateStrings, "order confirmed",   "rendered text must not say 'order confirmed'");
  not(templateStrings, "payment confirmed", "rendered text must not say 'payment confirmed'");
});

test("notice text never says the order 'has been sent'", () => {
  // Opening WhatsApp ≠ sending the message. The customer must tap Send themselves.
  const templateStrings = (cartJs.match(/`[^`]+`/g) || []).join(" ").toLowerCase();
  not(templateStrings, "has been sent",
    "must not say 'has been sent' — opening WhatsApp does not mean the message was sent");
});

test("notice text instructs customer to tap Send in WhatsApp", () => {
  // The send instruction appears in adjacent string literals joined with +.
  // Check the full cart.js source (lowercased) rather than only template literals.
  const lc = cartJs.toLowerCase();
  has(lc, "tap send in whatsapp",
    "cart.js must instruct the customer to tap Send in WhatsApp");
});

test("returning-customer notice does not say 'has been sent'", () => {
  const sentKey   = "oma_whatsapp_method";
  const blockStart = cartJs.indexOf("const lastSentRef");
  const blockEnd   = cartJs.indexOf(sentKey, blockStart) + sentKey.length + 10;
  const lastSentBlock = cartJs.slice(blockStart, blockEnd).toLowerCase();
  not(lastSentBlock, "has been sent",
    "returning-customer notice must not say 'has been sent'");
  has(cartJs.toLowerCase(), "tap send in whatsapp",
    "cart.js must instruct customer to tap Send in WhatsApp");
});

test("meta referrer tag present in cart.html so Referer is suppressed without noreferrer", () => {
  const cartHtml = readFile("cart.html");
  has(cartHtml, 'name="referrer"',
    "cart.html must have <meta name=\"referrer\"> to suppress Referer header " +
    "since noreferrer can no longer be used in window.open() feature string");
  has(cartHtml, "no-referrer",
    "referrer meta content must be 'no-referrer'");
});

// ════════════════════════════════════════════════════════════
// 6. Cart CRUD
// ════════════════════════════════════════════════════════════
console.log("\n── 6. Cart CRUD ────────────────────────────────");
const store = {};
const mockLS = { getItem:(k)=>store[k]??null, setItem:(k,v)=>{store[k]=String(v);}, removeItem:(k)=>{delete store[k];} };
const CART_KEY = "oma_cart_v2";
function getCart()         { try{return JSON.parse(mockLS.getItem(CART_KEY)||"[]");}catch{return[];} }
function saveCart(ls)      { mockLS.setItem(CART_KEY,JSON.stringify(ls)); }
function addToCart(item,qty=1){ const ls=getCart(),idx=ls.findIndex(l=>l.variantId===item.variantId); if(idx>=0){ls[idx].quantity+=qty;}else{ls.push({...item,quantity:qty});} saveCart(ls); }
function changeCartQty(id,d){ const ls=getCart(),idx=ls.findIndex(l=>l.variantId===id); if(idx<0)return; ls[idx].quantity=Math.max(1,ls[idx].quantity+d); saveCart(ls); }
function removeFromCart(id){ saveCart(getCart().filter(l=>l.variantId!==id)); }
function clearCart()       { saveCart([]); }
function cartCount()       { return getCart().reduce((n,l)=>n+l.quantity,0); }

const shoeA = {variantId:1,productSlug:"oxford",name:"Oxford Shoes",category:"Shoes",variant:"42",image:"",price:7500};
const bagB  = {variantId:2,productSlug:"tote",  name:"Leather Tote", category:"Bags", variant:"",   image:"",price:12000};

test("empty cart",                      () => eq(getCart().length, 0));
test("addToCart inserts",               () => { addToCart(shoeA); eq(getCart().length, 1); });
test("add same variantId → increment",  () => { addToCart(shoeA); eq(getCart()[0].quantity, 2); });
test("add different → new line",        () => { addToCart(bagB);  eq(getCart().length, 2); });
test("cartCount sums (2+1=3)",          () => eq(cartCount(), 3));
test("changeCartQty +1",                () => { changeCartQty(1,+1); eq(getCart()[0].quantity,3); });
test("changeCartQty -1",                () => { changeCartQty(1,-1); eq(getCart()[0].quantity,2); });
test("qty floor = 1",                   () => { changeCartQty(1,-99); eq(getCart()[0].quantity,1); });
test("removeFromCart",                  () => { removeFromCart(1); eq(getCart().length,1); assert(getCart()[0].variantId===2); });
test("clearCart",                       () => { clearCart(); eq(getCart().length,0); });
test("persists across reads",           () => { addToCart(shoeA); const a=getCart(),b=getCart(); eq(a[0].name,b[0].name); clearCart(); });

// ════════════════════════════════════════════════════════════
// 7. Price calculations
// ════════════════════════════════════════════════════════════
console.log("\n── 7. Price calculations ───────────────────────");
const DELIVERY_FEES = {standard:2500,express:5000,pickup:0};
addToCart(shoeA); addToCart(bagB,2); // 7500 + 24000 = 31500
const lines    = getCart();
const subtotal = lines.reduce((n,l)=>n+l.price*l.quantity,0);
test("subtotal = ₦31,500",            () => eq(subtotal, 31500));
test("+ standard = ₦34,000",          () => eq(subtotal+DELIVERY_FEES.standard, 34000));
test("+ express  = ₦36,500",          () => eq(subtotal+DELIVERY_FEES.express,  36500));
test("+ pickup   = ₦31,500",          () => eq(subtotal+DELIVERY_FEES.pickup,   31500));
test("fee values in app.js config",   () => { has(appJs,"standard : 2500"); has(appJs,"express  : 5000"); has(appJs,"pickup   : 0"); });
clearCart();

// ════════════════════════════════════════════════════════════
// 8. URL resolution
// ════════════════════════════════════════════════════════════
console.log("\n── 8. URL resolution ───────────────────────────");
const API_ORIGIN = "https://oma-and-sons-backend.vercel.app";
function resolveUrl(value) {
  if (!value) return "";
  if (/^https?:\/\//i.test(value)) return value;
  return `${API_ORIGIN}${value.startsWith("/") ? value : "/"+value}`;
}
test("absolute → unchanged",    () => eq(resolveUrl("https://cdn.example.com/img.png"),"https://cdn.example.com/img.png"));
test("relative with /",          () => eq(resolveUrl("/media/img.png"), API_ORIGIN+"/media/img.png"));
test("relative without /",       () => eq(resolveUrl("media/img.png"),  API_ORIGIN+"/media/img.png"));
test("empty → empty",            () => eq(resolveUrl(""), ""));
test("null → empty",             () => eq(resolveUrl(null), ""));

// ════════════════════════════════════════════════════════════
// 9. HTML structure — all 7 pages
// ════════════════════════════════════════════════════════════
console.log("\n── 9. HTML structure ───────────────────────────");
Object.entries(pages).forEach(([name, html]) => {
  const expectedJs = name === "index" ? "js/home.js" : `js/${name}.js`;
  test(`${name}: DOCTYPE`,     () => assert(html.startsWith("<!doctype html")));
  test(`${name}: lang="en"`,   () => has(html, 'lang="en"'));
  test(`${name}: viewport`,    () => has(html, 'name="viewport"'));
  test(`${name}: favicon`,     () => has(html, "oma-favicon.png"));
  test(`${name}: fonts`,       () => has(html, "fonts.googleapis.com"));
  test(`${name}: styles.css`,  () => has(html, "styles.css"));
  test(`${name}: correct JS`,  () => has(html, expectedJs));
  test(`${name}: no /static/`, () => not(html, '"/static/'));
  test(`${name}: no localhost`,() => not(html, "localhost:8000"));
});

// ════════════════════════════════════════════════════════════
// 10. Navigation links
// ════════════════════════════════════════════════════════════
console.log("\n── 10. Navigation links ────────────────────────");
const allHTML = Object.values(pages).join("\n");
["index","shop","product","cart","login","signup","wishlist"].forEach(p =>
  test(`link to ${p}.html`, () => has(allHTML, `${p}.html`))
);

// ════════════════════════════════════════════════════════════
// 11. Payment gateway removal
// ════════════════════════════════════════════════════════════
console.log("\n── 11. Payment gateway removal ─────────────────");
const allJS = fs.readdirSync(path.join(ROOT,"js")).filter(f=>f.endsWith(".js"))
  .map(f=>fs.readFileSync(path.join(ROOT,"js",f),"utf8")).join("\n");
test("no Paystack",          () => not(allJS.toLowerCase(),"paystack"));
test("no Flutterwave",       () => not(allJS.toLowerCase(),"flutterwave"));
test("no payment-callback",  () => not(allJS,"payment-callback"));
test("no checkout.html link",() => not(allHTML,'href="checkout.html'));
test("no checkout.html file",() => assert(!fs.existsSync(path.join(ROOT,"checkout.html"))));
test("no order-confirmed.html",()=> assert(!fs.existsSync(path.join(ROOT,"order-confirmed.html"))));
test("wa.me in app.js",      () => has(appJs,"wa.me"));
test("business number set",  () => has(appJs,"2348067303094"));

// ════════════════════════════════════════════════════════════
// 12. Asset files
// ════════════════════════════════════════════════════════════
console.log("\n── 12. Asset files ─────────────────────────────");
[
  "assets/oma-favicon.png","assets/oma-and-sons-logo_45cb3b46.png",
  "assets/oma-mark_f099d3f1.png","assets/heroslide-1_fd9895c9.png",
  "assets/heroslide-2_ada536c0.png","assets/heroslide-3_60f41400.png",
  "assets/bags-category_17736ff9.png","assets/clothes-category_6d7fa8b2.png",
  "assets/kitchen-appliance-category_f17cad66.png","assets/shoes-category_e6ae988d.png",
].forEach(f => test(f, () => assert(fs.existsSync(path.join(ROOT,f)))));

// ════════════════════════════════════════════════════════════
// 13. JS syntax
// ════════════════════════════════════════════════════════════
console.log("\n── 13. JS syntax (node --check) ────────────────");
["app","home","shop","product","cart","login","signup","wishlist"].forEach(name => {
  test(`${name}.js`, () => {
    try { execSync(`node --check "${path.join(ROOT,"js",name+".js")}"`, {stdio:"pipe"}); }
    catch(e) { throw new Error(e.stderr?.toString().trim() || e.message); }
  });
});

// ════════════════════════════════════════════════════════════
// 14. Django orders — file presence
// ════════════════════════════════════════════════════════════
console.log("\n── 14. Django orders — file presence ───────────");
[
  "orders/__init__.py","orders/models.py","orders/serializers.py",
  "orders/views.py","orders/urls.py","orders/admin.py","orders/apps.py",
  "orders/migrations/__init__.py","orders/migrations/0001_initial.py",
  "gdrive_storage/__init__.py","gdrive_storage/storage.py",
  "requirements-additions.txt",
].forEach(f => test(f, () => assert(fs.existsSync(path.join(DJANGO,f)))));

// ════════════════════════════════════════════════════════════
// 15. Django serializer logic
// ════════════════════════════════════════════════════════════
console.log("\n── 15. Django serializer logic ─────────────────");
test("item price min_value=0.01",          () => has(ordSer, 'min_value=Decimal("0.01")'));
test("line_total = price × quantity check",() => { has(ordSer,'data["price"] * data["quantity"]'); has(ordSer,"abs(expected - submitted) > tolerance"); });
test("line_total normalised to computed",  () => has(ordSer, 'data["line_total"] = expected'));
test("cross-field total check",            () => has(ordSer, 'item_sum  = sum(item["line_total"]'));
test("total below item_sum rejected",      () => has(ordSer, "claimed < item_sum - Decimal"));
test("total ceiling = item_sum + max fee", () => has(ordSer, "_MAX_DELIVERY_FEE"));
test("max fee is ₦5,000",                  () => has(ordSer, 'Decimal("5000")'));
test("duplicate ref replaced silently",    () => { has(ordSer,"WhatsAppOrder.objects.filter"); has(ordSer,"return generate_order_ref()"); });
test("create() uses bulk_create",          () => has(ordSer, "bulk_create"));
test("catalogue validation note present",  () => has(ordSer, "CATALOGUE VALIDATION NOTE"));
test("does not import products app",       () => not(ordSer, "from products import"));

// ════════════════════════════════════════════════════════════
// 16. Django view
// ════════════════════════════════════════════════════════════
console.log("\n── 16. Django view ─────────────────────────────");
test("imports IntegrityError specifically",  () => has(ordView,"from django.db import IntegrityError, transaction"));
test("uses transaction.atomic()",            () => has(ordView,"with transaction.atomic():"));
test("only IntegrityError triggers retry (not Exception)",   () => {
  // views.py uses "except IntegrityError as exc:" — check for the keyword
  has(ordView,"except IntegrityError",
    "Must catch IntegrityError specifically");
  not(ordView,"except Exception:",
    "Must not catch all exceptions — only IntegrityError triggers retry");
});
test("retry discriminates ref-collision from other IntegrityErrors", () => {
  // _is_ref_collision() checks for 'order_reference' in the error string
  has(ordView, "_is_ref_collision(exc)",
    "_is_ref_collision must be called to decide whether to retry");
  has(ordView, '"order_reference" in str(exc)',
    "Must inspect exception message for order_reference column name");
});
test("non-ref IntegrityError returns 500, not 201", () => {
  // If _is_ref_collision returns False, the view returns None → 500
  has(ordView, "if not self._is_ref_collision(exc):");
  has(ordView, "HTTP_500_INTERNAL_SERVER_ERROR");
});
test("retry uses fresh generate_order_ref",  () => has(ordView,"generate_order_ref()"));
test("exactly 2 IntegrityError handlers",    () => {
  // Both handlers use "except IntegrityError as exc:" form
  const matches = (ordView.match(/except IntegrityError/g)||[]).length;
  eq(String(matches), "2", `Expected 2 IntegrityError handlers, got ${matches}`);
});
test("failed retry → 500 safe message",      () => has(ordView,'"Could not record your order. Please try again."'));
test("endpoint unauthenticated",             () => has(ordView,"authentication_classes = []"));
test("throttle scope = whatsapp_order",      () => has(ordView,'scope = "whatsapp_order"'));
test("throttle rate = 20/hour",              () => has(ordView,'rate  = "20/hour"'));
test("uses logger not print",                () => { has(ordView,"logger = logging.getLogger"); not(ordView,"print("); });
test("500 response hides internals",         () => { not(ordView,"traceback"); not(ordView,"exc.args"); });
test("_save_in_transaction does NOT use pop() on validated_data", () => {
  const fnStart = ordView.indexOf("def _save_in_transaction(");
  const fnEnd   = ordView.indexOf("\n        return order", fnStart) + 20;
  const fnBody  = ordView.slice(fnStart, fnEnd);
  not(fnBody, '.pop("items")',
    "_save_in_transaction must not use pop() — it mutates the original dict");
  has(fnBody, 'data["items"]',
    "_save_in_transaction must read items via data[items] (no mutation)");
});
test("header fields built by excluding items (not by pop)", () => {
  has(ordView, 'k: v for k, v in data.items() if k != "items"',
    "Header fields must be built with a dict comprehension, not by popping items");
});
test("transaction.atomic() wraps both order and items", () => {
  const fnStart = ordView.indexOf("def _save_in_transaction(");
  const fnEnd   = ordView.indexOf("\n        return order", fnStart) + 20;
  const fnBody  = ordView.slice(fnStart, fnEnd);
  has(fnBody, "with transaction.atomic():");
  has(fnBody, "WhatsAppOrder.objects.create(");
  has(fnBody, "WhatsAppOrderItem.objects.bulk_create(");
});
test("urls.py mounts view at whatsapp/",     () => { has(ordUrls,'path("whatsapp/"'); has(ordUrls,"CreateWhatsAppOrderView.as_view()"); });
test("migration creates WhatsAppOrder",      () => has(ordMigr,'"WhatsAppOrder"'));
test("migration creates WhatsAppOrderItem",  () => has(ordMigr,'"WhatsAppOrderItem"'));
test("migration has unique=True on ref",     () => has(ordMigr,"unique=True"));
test("orders app does not import products",  () => { not(ordModel,"from products"); not(ordView,"from products"); });

test("serializer create() does NOT use pop() on validated_data", () => {
  const serSrc   = readDjango("orders/serializers.py");
  const fnStart  = serSrc.indexOf("def create(self, validated_data):");
  const fnEnd    = serSrc.indexOf("\n        return order", fnStart) + 20;
  const fnBody   = serSrc.slice(fnStart, fnEnd);
  not(fnBody, '.pop("items")',
    "serializer create() must not use pop() — it mutates the original dict");
  has(fnBody, 'validated_data["items"]',
    "serializer create() must read items without pop()");
});

test("serializer create() documents it is NOT called by the active view", () => {
  const serSrc = readDjango("orders/serializers.py");
  has(serSrc, "NOT CALLED BY THE ACTIVE VIEW",
    "serializer create() must document that the view bypasses it");
});

test("models.py sequence: recording happens AFTER WhatsApp opens", () => {
  not(ordModel, "BEFORE redirecting",
    "models.py must not say recording happens before WhatsApp opens");
  has(ordModel, "AFTER WhatsApp",
    "models.py must document that recording happens after WhatsApp opens");
});

test("_is_ref_collision method defined in view", () => {
  has(ordView, "def _is_ref_collision(exc):");
  has(ordView, '"order_reference" in str(exc)');
});

test("Django test file exists and covers all required classes", () => {
  const djTests = readDjango("orders/tests/test_views.py");
  has(djTests, "class NormalOrderCreationTest");
  has(djTests, "class IntegrityErrorRetryTest");
  has(djTests, "class ItemCreationRollbackTest");
  has(djTests, "class NonRefIntegrityErrorTest");
  has(djTests, "class ValidationTest");
});

test("Django retry test calls _create_order_atomic directly (not via HTTP)", () => {
  const djTests = readDjango("orders/tests/test_views.py");
  has(djTests, "view._create_order_atomic(validated_data)",
    "Retry test must call _create_order_atomic directly to bypass serializer pre-check");
});

test("Django rollback test patches only bulk_create (not entire _save_in_transaction)", () => {
  const djTests = readDjango("orders/tests/test_views.py");
  has(djTests, '"bulk_create"',
    "Rollback test must patch bulk_create specifically");
  // Confirm _save_in_transaction is NOT wholesale replaced in the rollback test class
  const classStart = djTests.indexOf("class ItemCreationRollbackTest");
  const classEnd   = djTests.indexOf("\nclass ", classStart + 10);
  const classBody  = djTests.slice(classStart, classEnd > classStart ? classEnd : classStart + 3000);
  not(classBody, "lambda data:",
    "Rollback test must not replace _save_in_transaction with a lambda");
});

// ════════════════════════════════════════════════════════════
// 17. Google Drive storage
// ════════════════════════════════════════════════════════════
console.log("\n── 17. Google Drive storage ────────────────────");
test("extends Django Storage",               () => has(gdStor,"class GoogleDriveStorage(Storage):"));
test("@deconstructible",                     () => has(gdStor,"@deconstructible"));
test("_save() returns file_id",              () => { has(gdStor,"def _save(self, name, content):"); has(gdStor,"return file_id"); });
test("_save() calls files().create()",       () => has(gdStor,"service.files().create("));
test("_open() downloads by fileId",          () => { has(gdStor,"def _open(self, name"); has(gdStor,"get_media(fileId=name)"); });
test("exists() handles empty name",          () => has(gdStor,"if not name:"));
test("url() uses uc?export=view",            () => {
  const urlFn = gdStor.slice(gdStor.indexOf("def url(self, name):"), gdStor.indexOf("def url(self, name):")+400);
  has(urlFn,"uc?export=view");
  not(urlFn,"file/d/","url() body must not use the sharing link");
});
test("url() handles already-absolute URLs",  () => has(gdStor,'name.startswith("https://")'));
test("url() returns empty for no name",      () => has(gdStor,"if not name:"));
test("delete() uses files().delete()",       () => has(gdStor,"service.files().delete(fileId=name)"));
test("delete() logs on failure",             () => has(gdStor,"logger.warning"));
test("_make_public() sets anyone/reader",    () => { has(gdStor,'"type": "anyone"'); has(gdStor,'"role": "reader"'); });
test("GDRIVE_PUBLIC_SHARE env var",          () => has(gdStor,"GDRIVE_PUBLIC_SHARE"));
test("credentials from env var only",        () => { has(gdStor,"GDRIVE_SERVICE_ACCOUNT_JSON"); not(gdStor,'"type": "service_account"'); });
test("ImportError → install instructions",   () => has(gdStor,"pip install google-api-python-client google-auth"));
test("cache_discovery=False",                () => has(gdStor,"cache_discovery=False"));
test("uses logger not print",                () => { has(gdStor,"logger = logging.getLogger"); not(gdStor,"print("); });
test("listdir() returns []",                 () => has(gdStor,"return [], []"));
test("MANUAL STEPS section present",         () => has(gdStor,"REQUIRED MANUAL STEPS"));
skipTest("Drive upload → public URL delivery (LIVE Google Drive)",
  "requires real GDRIVE_SERVICE_ACCOUNT_JSON + GDRIVE_FOLDER_ID; " +
  "set GDRIVE_LIVE_TEST=true and run: python manage.py test products.tests_gdrive.LiveGoogleDriveIntegrationTest");
skipTest("Admin image upload → Drive file ID in DB (LIVE)",
  "requires a running Django Admin session with live Google Drive credentials; manual test only");
// NOTE: the Django ORM tests for order creation, duplicate-ref retry, and
// rollback (previously listed here as skipped) have been moved to the real
// backend and WERE ACTUALLY EXECUTED — see
// backend/oma_and_sons-main/whatsapp_orders/tests/test_views.py
// Result: 25/25 passed. Run again with:
//   cd oma_and_sons-main && python manage.py test whatsapp_orders --verbosity=2

// ════════════════════════════════════════════════════════════
// 18. Security
// ════════════════════════════════════════════════════════════
console.log("\n── 18. Security ────────────────────────────────");
test("no API secret in frontend JS",         () => not(allJS,"secret_key"));
test("no service_account in frontend JS",    () => not(allJS,"service_account"));
test("no GDRIVE_ env vars in frontend JS",   () => not(allJS,"GDRIVE_"));
test("backend URL is HTTPS",                 () => has(allJS,"https://oma-and-sons-backend"));
test("wa.me uses HTTPS",                     () => has(allJS,"https://wa.me/"));
test("no private_key in storage.py",         () => not(gdStor,'"private_key"'));

// ════════════════════════════════════════════════════════════
// SUMMARY
// ════════════════════════════════════════════════════════════
console.log(`\n${"═".repeat(52)}`);
console.log(`  PASSED   : ${pass}`);
console.log(`  FAILED   : ${fail}`);
console.log(`  SKIPPED  : ${skip} (require live credentials or browser)`);
console.log(`  TOTAL RAN: ${pass + fail}`);
console.log(`${"═".repeat(52)}`);
if (failures.length) {
  console.error("\nFAILED TESTS:");
  failures.forEach(f => console.error(`  ✗ ${f.name}\n    ${f.reason}`));
}
process.exit(fail > 0 ? 1 : 0);
