# Manual Test Checklist

Tests that cannot be automated in Node.js without a browser or live credentials.

## How to run the automated suite first

```bash
cd oma-static
node tests/run_tests.js
```

---

## M1 — Popup detection (requires a real browser)

**Setup:** Serve the site locally: `python3 -m http.server 3000` then open `http://localhost:3000/cart.html`

**Successful popup (popups allowed):**

| Step | Expected result |
|---|---|
| Add a product to cart | Cart shows item and "Proceed to Checkout" button (enabled) |
| Click "Proceed to Checkout" | WhatsApp opens in a new tab |
| Cart re-renders | Cart is empty |
| Green notice text | Says "WhatsApp opened with your order pre-filled (ref OAS-…) — Please tap Send in WhatsApp" — no "confirmed", "paid", or "has been sent" |
| Reload cart.html | Same pre-filled notice appears once, then disappears on second reload |

**Blocked popup:**

| Step | Expected result |
|---|---|
| Enable popup blocker in browser settings | — |
| Click "Proceed to Checkout" | Yellow banner appears: "Your browser blocked the WhatsApp tab" |
| Cart re-renders | Cart items still present (not cleared) |
| sessionStorage check | No `oma_whatsapp_sent` key — reload shows NO misleading "sent" notice |
| Click "Open WhatsApp to continue your order →" | WhatsApp opens (anchor click, not window.open — never blocked) |
| After clicking fallback link | Cart clears, yellow banner replaced with green neutral notice |
| Backend recording | `tryRecordOrder` fires exactly once after fallback click |
| Double-tap fallback link | Second tap does not fire `tryRecordOrder` again (guard fires only once) |

**Browsers to test:** Chrome, Firefox (most common `noopener` null-return issue), Safari

---

## M2 — Live API — product loading (requires backend to be reachable)

| Step | Expected result |
|---|---|
| Open `index.html` via local server | Hero carousel shows 3 slides, category grid shows 4 tiles |
| Hot Deals section | Fetches from `/api/products/trending-deals/` and renders cards |
| Open `shop.html` | Products load from `/api/products/` |
| Type in search box | Results filter with 180 ms debounce |
| Select a category from the filter rail | URL and products update |
| Click a product card | Navigates to `product.html?slug=…` |
| Product detail | Image, name, price, variants all render |
| Click "Add to Cart" | Toast appears, cart badge increments |

---

## M3 — Auth flow (requires backend to be reachable)

| Step | Expected result |
|---|---|
| Open `login.html` | Form renders correctly |
| Submit empty form | Error: "Please enter your email and password." |
| Submit wrong password | Error from backend displayed |
| Submit correct credentials | Redirected to `index.html` |
| Check header | Profile icon appears, Wishlist icon appears |
| Open `wishlist.html` | Loads saved products from `/api/accounts/wishlist/` |
| Open `login.html` unauthenticated, then `wishlist.html` | Redirected to `login.html` |
| Open `signup.html` | Terms checkbox gates the submit button |
| Sign up with new email | Redirected to `login.html?registered=1` with success toast |

---

## M4 — WhatsApp order backend (requires Django backend with orders app deployed)

NOTE: Use `python manage.py test orders.tests.test_views --verbosity=2` to run
the automated Django tests for this endpoint. The manual steps below are for
integration smoke-testing against the live deployed endpoint.

| Step | Expected result |
|---|---|
| Submit valid order via `POST /api/orders/whatsapp/` | 201, pending `order_reference` returned (status = "pending") |
| Verify in Django Admin | Order saved as **Pending** — not confirmed, not paid |
| Submit order where `line_total != price * quantity` | 400, validation error, no record created |
| Submit order where `total_amount` < item sum | 400, validation error, no record created |
| Submit order where `total_amount` > item sum + ₦5,000 | 400, validation error, no record created |
| Submit same `order_reference` twice | Second request gets a new ref, still 201, still pending |
| All items present after duplicate-ref retry | Retry order has correct number of line items |
| Submit 21 requests from the same IP within an hour | 21st returns 429 |
| Check Django Admin `/admin/orders/whatsapporder/` | Orders visible with inline items, all status=Pending |
| Mark one order as Paid in Admin | Status updates — this is a manual staff action, not automatic |

---

## M5 — Google Drive image storage (requires GDRIVE_SERVICE_ACCOUNT_JSON)

| Step | Expected result |
|---|---|
| Set env vars in backend `.env`: `GDRIVE_SERVICE_ACCOUNT_JSON`, `GDRIVE_FOLDER_ID`, `GDRIVE_PUBLIC_SHARE=true` | — |
| Add `DEFAULT_FILE_STORAGE = "gdrive_storage.storage.GoogleDriveStorage"` to `settings.py` | — |
| Run `python manage.py check` | No errors |
| Open Django Admin, edit a product, upload an image | File uploads to Drive, `image.name` in DB is a Drive file ID |
| Open product API endpoint | `image` field returns `https://drive.google.com/uc?export=view&id=…` |
| Open that URL in a browser | Image renders correctly |
| Open storefront product page | Product image displays |
| Replace image in Admin | Old Drive file deleted, new file ID stored |

---

## M6 — Responsive layout (requires a browser)

| Viewport | Pages to check |
|---|---|
| Desktop (1280 px) | All 7 pages — header, footer, product grid, cart |
| Tablet (768 px) | index, shop, product, cart |
| Mobile (375 px) | All 7 pages — compact header, mobile filter sheet, cart |
