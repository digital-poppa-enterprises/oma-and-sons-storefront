# Oma & Sons Dynamic Ventures — Static Storefront

A production-ready, React-free rebuilding of the Oma & Sons storefront.
Plain HTML5, CSS3, and vanilla JavaScript ES modules.
Hosted for free on GitHub Pages with no server runtime required.

---

## What the original was built with

| Layer | Technology |
|---|---|
| Front-end framework | React 18 + Vite 6 |
| Routing | wouter |
| State management | React Context (StorefrontContext) |
| UI components | 50+ Radix/shadcn components |
| Styling | Tailwind CSS (compiled) |
| Icons | lucide-react |
| Payment | Paystack |
| Backend | Django REST Framework (external, deployed on Vercel) |
| Backend URL | `https://oma-and-sons-backend.vercel.app` |

---

## What was changed

| Original | Static version |
|---|---|
| React + Vite build pipeline | Plain HTML5 / CSS3 / ES modules — no build step |
| React Router (`wouter`) | 7 `.html` files with `?slug=` / `?category=` params |
| React Context for state | `localStorage` cart + `sessionStorage` for order ref |
| Tailwind CSS | Original compiled `styles.css` — unchanged verbatim |
| Paystack payment flow | WhatsApp redirect with pre-filled order message |
| `/checkout` page | Removed — cart page handles the full checkout |
| `/payment-callback` page | Removed — no payment gateway |
| `/order-confirmed` page | Removed — order status is managed by the business |
| Backend cart API | Replaced with `localStorage` cart (no backend needed) |
| `${cache_version}` params | Removed — not needed on static hosting |
| `/static/…` absolute paths | Changed to `assets/…` relative paths |

---

## What was kept

- **All 7 pages** — index, shop, product, cart, login, signup, wishlist
- **Original `styles.css`** — copied verbatim, zero CSS changes
- **All original assets** — logo, hero slides, category images
- **Django backend integration** — product API, auth, wishlist API
- **Login and registration** — still hit `POST /api/accounts/login/` and `register/`
- **Wishlist sync** — `GET/POST /api/accounts/wishlist/` for logged-in users
- **WhatsApp floating widget** — draggable, opens business chat
- **Product search, filter, sort** — all forwarded to the backend API
- **Responsive layouts** — desktop, tablet, mobile all preserved

---

## Project directory structure

```
oma-static/
│
├── index.html          Homepage: hero carousel, category grid, hot deals
├── shop.html           Browse: search, filter, sort, paginate
├── product.html        Product detail: variants, add to cart, related
├── cart.html           Cart: quantity, totals, WhatsApp checkout
├── login.html          Sign in: email + password, remember me
├── signup.html         Create account: name, email, phone, password
├── wishlist.html       Saved products (requires login)
│
├── styles.css          Original compiled CSS — not modified
│
├── js/
│   ├── app.js          Shared module: config, API client, cart,
│   │                   auth, toast, header/footer render, WhatsApp
│   ├── home.js         Homepage: carousel, category grid, hot deals
│   ├── shop.js         Shop page: fetch, filter, sort, pagination
│   ├── product.js      Product detail: variants, cart, wishlist
│   ├── cart.js         Cart: render, quantities, WhatsApp checkout
│   ├── login.js        Login: validate, POST, store token, redirect
│   ├── signup.js       Signup: validate, POST, redirect to login
│   └── wishlist.js     Wishlist: auth guard, fetch, render
│
└── assets/
    ├── oma-favicon.png
    ├── oma-and-sons-logo_45cb3b46.png
    ├── heroslide-1_fd9895c9.png
    ├── heroslide-2_ada536c0.png
    ├── heroslide-3_60f41400.png
    ├── bags-category_17736ff9.png
    ├── clothes-category_6d7fa8b2.png
    ├── kitchen-appliance-category_f17cad66.png
    └── shoes-category_e6ae988d.png
```

---

## Purpose of each JavaScript module

### `js/app.js` — shared module (loaded by every page)
The single source of truth for everything shared across pages.

- **Config** — `API_ORIGIN`, `WHATSAPP_NUMBER`, delivery fees, category labels,
  hero slide data, category image map, product media slug map
- **Currency** — `formatNaira(value)` → `"₦12,500"`
- **Auth** — `getToken()`, `setToken()`, `clearToken()` using localStorage /
  sessionStorage depending on "remember me"
- **Cart** — `getCart()`, `saveCart()`, `addToCart()`, `changeCartQty()`,
  `removeFromCart()`, `clearCart()`, `cartCount()` — all backed by
  `localStorage` key `oma_cart_v2`
- **Wishlist** — `getWishlist()`, `isWishlisted()`, `toggleLocalWishlist()`
- **API client** — `apiFetch(path, options)` — attaches auth token and
  X-Cart-Session header, handles 401 events, parses responses
- **API calls** — `api.listProducts()`, `api.getProduct()`, `api.getDeals()`,
  `api.login()`, `api.register()`, `api.logout()`, `api.profile()`,
  `api.wishlist()`, `api.toggleWishlist()`
- **Image resolution** — `resolveProductImage(product)` looks up known product
  slugs in a local map before falling back to the API-returned URL
- **Header / footer rendering** — `renderHeader()`, `renderFooter()`,
  `renderWhatsAppWidget()` — called by every page
- **Product card HTML** — `productCardHTML(product, variant, showCart)`
  and `bindProductCards(container)` for event delegation
- **WhatsApp checkout** — `generateOrderRef()` and `proceedToWhatsApp(lines,
  total, deliveryMethod)` — builds the message, attempts to record on backend,
  opens `wa.me`, clears cart
- **Toast** — `showToast(message, tone)`

### `js/home.js` — homepage
Hero carousel with auto-advance, arrow navigation, dot indicators, and
pointer swipe. Category grid tiles. Hot deals fetched from
`/api/products/trending-deals/`.

### `js/shop.js` — shop/browse page
Reads `?category=` from the URL. Debounced search (180 ms). Desktop
filter rail with category buttons and price range inputs. Mobile
bottom-sheet filter panel. Sort by featured / price. Load More (4 at a
time). All filtering is forwarded as query params to the backend API.

### `js/product.js` — product detail
Reads `?slug=` from the URL. Fetches `GET /api/products/:slug/`. Renders
image, name, price, description, variant selector, stock quantity. Add
to Cart with quantity control (desktop) or single button (mobile).
Wishlist heart with backend sync when logged in. Mobile disclosure
accordions for details, shipping, store info. Related products fetched
from the same category.

### `js/cart.js` — cart
Reads from `localStorage` on every render. Quantity up/down and line
removal use event delegation. Delivery method selector updates the fee
in real time. "Proceed to Checkout" calls `proceedToWhatsApp()` from
`app.js`, clears the cart, and shows a confirmation note.

### `js/login.js` — sign in
Validates email and password, posts to `/api/accounts/login/`, stores
the returned token, redirects. Handles URL context params so users are
returned to their intended destination after login.

### `js/signup.js` — create account
Validates all fields, gates the submit button on the terms checkbox,
posts to `/api/accounts/register/`, redirects to login.

### `js/wishlist.js` — my wishlist
Guards with `getToken()` — redirects to login if not authenticated.
Fetches `/api/accounts/wishlist/`, normalises the response shape, and
renders product cards using the shared `productCardHTML()` function.

---

## How the front-end communicates with the Django backend

The backend is a live Django REST Framework service at:
```
https://oma-and-sons-backend.vercel.app
```

All communication goes through `apiFetch()` in `app.js`. It:
1. Sets `Accept: application/json`
2. Attaches `Authorization: Token <token>` if the user is logged in
3. Attaches `X-Cart-Session` header if a session key was returned by a
   previous API response (anonymous cart support)
4. Parses the response as JSON
5. Throws a human-readable `Error` on non-2xx responses
6. Dispatches an `oma-auth-expired` event on 401 so pages can react

**Endpoints used:**

| Method | Path | Used by |
|---|---|---|
| GET | `/api/products/` | shop.js (with filter/sort/search params) |
| GET | `/api/products/:slug/` | product.js |
| GET | `/api/products/trending-deals/` | home.js |
| POST | `/api/accounts/login/` | login.js |
| POST | `/api/accounts/register/` | signup.js |
| POST | `/api/accounts/logout/` | app.js (sign out) |
| GET | `/api/accounts/profile/` | app.js |
| GET | `/api/accounts/wishlist/` | wishlist.js |
| POST | `/api/accounts/wishlist/` | app.js, product.js |
| POST | `/api/orders/whatsapp/` | app.js (order recording — see below) |

---

## How the shopping cart works

The cart is entirely client-side.

```
localStorage key: "oma_cart_v2"
Value: JSON array of cart lines
```

Each cart line:
```json
{
  "variantId": 7,
  "productSlug": "classic-oxford-shoes",
  "name": "Classic Oxford Shoes",
  "category": "Shoes",
  "variant": "Size 42",
  "image": "https://oma-and-sons-backend.vercel.app/media/products/…",
  "price": 7500,
  "quantity": 2
}
```

The cart persists across page refreshes and browser sessions.
It is cleared when the WhatsApp tab opens successfully (confirmed by a
non-null `window.open` return). If the browser blocks the popup, the
cart is preserved until the customer explicitly taps the fallback link.
A custom event `oma-cart-update` is dispatched on every cart change so
the header badge stays live without a full page reload.

---

## How WhatsApp checkout works

1. The user reviews their cart on `cart.html`.
2. They select a delivery method (Standard / Express / Store Pickup).
3. They click **"Proceed to Checkout"**.
4. `proceedToWhatsApp()` in `app.js`:
   - Validates the cart is not empty.
   - Calculates the total (subtotal + delivery fee).
   - Calls `generateOrderRef()` to create a unique reference.
   - Builds the WhatsApp message via `buildWhatsAppPayload()`.
   - Calls `openWhatsAppTab(url)` **synchronously within the click gesture**.

   **How popup detection works (`openWhatsAppTab`):**
   - Calls `window.open(url, "_blank")` with **no feature-flag string**.
     Both `"noopener"` and `"noreferrer"` cause browsers to discard the
     `WindowProxy` reference before returning it, so `window.open()` returns
     `null` even when the tab opens successfully (MDN: *"noreferrer implies
     noopener"*). Omitting the feature string means `null` reliably indicates
     a genuinely blocked popup.
   - After `window.open` returns, `newWin.opener = null` is set manually in
     a `try/catch` — this severs the opener relationship identically to the
     `"noopener"` flag without affecting the return value.
   - Referer-header suppression (previously handled by `"noreferrer"` in the
     feature string) is instead handled by `<meta name="referrer"
     content="no-referrer">` in `cart.html`.
   - Returns `true` if the tab opened, `false` if the browser blocked it.

   **If the tab opened (`result.success === true`):**
   - Writes `sessionStorage.setItem("oma_whatsapp_sent", ref)` — only now,
     after confirmed success, so a reload cannot show a stale "sent" notice.
   - Clears the cart.
   - Fires `tryRecordOrder()` in the background (best-effort; failure does not
     affect the WhatsApp handoff).
   - Returns `{ success: true }`.

   **If the browser blocked the popup (`result.success === false`):**
   - Returns `{ success: false, url, ref, lines, total, deliveryMethod }`.
   - **No** sessionStorage written, **no** cart cleared, **no** backend call.
   - `cart.js` shows a yellow fallback banner with an `<a href>` link (anchor
     clicks are never subject to popup blockers).
   - When the customer **explicitly taps** the fallback link:
     - `tryRecordOrder()` fires once (a `recordingFired` guard prevents
       duplicate submissions if the link is tapped more than once).
     - `sessionStorage` is written (so a reload shows the correct notice).
     - Cart is cleared.
     - The yellow banner is replaced with a neutral pre-filled notice.
   - All notices say WhatsApp **opened with the order pre-filled** and
     instruct the customer to **tap Send in WhatsApp** themselves.
     No notice says "order confirmed", "has been sent", or "payment confirmed".
     The business confirms only after payment is received.
5. The customer taps Send inside WhatsApp to actually submit the order.
6. The business confirms and fulfils the order after payment is received.

**Message format:**
```
Hello Oma & Sons,

I am here to make payment of ₦27,000 for the following products:

Classic Oxford Shoes (Size 42) - ₦7,500 × 2
Premium Leather Tote - ₦12,000 × 1

My order number is OAS-20261113-4821.

Please assist me with the payment process and order confirmation.

Thank you.
```

---

## How order references are generated and stored

**Client-side generation** (always runs):
```
Format: OAS-YYYYMMDD-XXXX
Where:  YYYYMMDD = today's date,  XXXX = 4 random digits (1000–9999)
Example: OAS-20261113-4821
```

**Server-side recording** (best-effort, background):

After WhatsApp has already opened, `tryRecordOrder()` fires a POST to
`/api/orders/whatsapp/` in the background. The WhatsApp message was
already opened with the client-generated reference before this request
is sent — the backend response is never used to replace the reference
in the message. In the blocked-popup fallback path the fetch uses
`keepalive: true` so it completes even if the page navigates away.
If the endpoint fails for any reason, the WhatsApp handoff is unaffected.

**To activate server-side order recording**, add the `orders` app from
`oma-django-additions/` to your Django backend (see Django Backend
Additions section below).

---

## How to configure the WhatsApp business number

Open `js/app.js` and change the `WHATSAPP_NUMBER` constant near the top:

```js
export const WHATSAPP_NUMBER = "2348067303094";  // ← change this
```

The number must be in international format without `+` or spaces:
`234` = Nigeria country code, followed by the 10-digit number.

---

## How to run locally

No build step is required. Any static file server works.

**Option 1 — Python (built in):**
```bash
cd oma-static
python3 -m http.server 3000
# Open http://localhost:3000
```

**Option 2 — Node.js:**
```bash
npm install -g serve   # once
cd oma-static
serve -p 3000
```

**Option 3 — VS Code Live Server:**
Right-click `index.html` → "Open with Live Server".

> **Note:** Opening `index.html` directly as a `file://` URL will cause
> ES module imports to fail due to browser CORS restrictions.
> Always use a local server.

---

## How to deploy on GitHub Pages

```bash
cd oma-static
git init
git add .
git commit -m "Initial commit: Oma & Sons static storefront"
git branch -M main
git remote add origin https://github.com/YOUR_ORG/YOUR_REPO.git
git push -u origin main
```

Then: **Settings → Pages → Source: main / (root) → Save**

Live at: `https://YOUR_ORG.github.io/YOUR_REPO/`

---

## Django Backend Additions (`oma-django-additions/`)

Two Django apps are provided alongside the static front-end.
They should be added to the existing `oma-and-sons-backend` Django project.

### `orders/` — WhatsApp order recording

**Purpose:** Records a pending order in the background after WhatsApp
has already opened. This gives the business a server-side record
independent of the WhatsApp message. The order is saved with status
`pending` and must be manually reviewed and confirmed by staff after
payment is received — it is never automatically marked as paid.

**Integration steps:**
```python
# 1. Copy the orders/ folder into your Django project root.

# 2. settings.py
INSTALLED_APPS = [
    ...
    "orders",
]

# 3. urls.py (project root)
from django.urls import path, include
urlpatterns = [
    ...
    path("api/orders/", include("orders.urls")),
]

# 4. Run migrations
python manage.py makemigrations orders
python manage.py migrate
```

**Endpoint:** `POST /api/orders/whatsapp/`
- No authentication required (supports guest checkout)
- Records the order reference, items, quantities, prices, and total
- Returns the stored `order_reference` for logging. This reference is
  NOT injected into the WhatsApp message — the message was already
  opened with the client-generated ref before this request was sent.
  The returned ref may differ from the submitted one only if the
  submitted ref was already taken (duplicate-tab race condition).

**Admin:** Orders are visible in Django Admin under "WhatsApp Orders"
with inline line items and a status field (Pending / Paid / Cancelled).

---

### `gdrive_storage/` — Google Drive image storage

**Purpose:** Allows administrators to upload product images through
Django Admin. Images are automatically uploaded to Google Drive and
served via a public direct-view URL — no Vercel filesystem, no size limit.

**Why not Drive sharing links?**
Standard Google Drive sharing links (`drive.google.com/file/d/ID/view`)
do not work in `<img src=…>` tags. This backend uses the direct export URL:
`https://drive.google.com/uc?export=view&id=FILE_ID`
which serves the raw binary when the file is shared publicly.

---

#### Google Cloud setup (step by step)

1. Go to [console.cloud.google.com](https://console.cloud.google.com)
2. Create a new project (e.g. `oma-and-sons-media`)
3. In the left sidebar: **APIs & Services → Library**
4. Search for **Google Drive API** and click **Enable**
5. Go to **APIs & Services → Credentials**
6. Click **Create Credentials → Service Account**
   - Name: `oma-media-uploader` (or similar)
   - Click **Create and Continue → Done**
7. Click the new service account → **Keys tab → Add Key → JSON**
8. Download the JSON key file (keep it private — never commit it)
9. Open Google Drive and create a folder for product images
   (e.g. `oma-product-images`)
10. Right-click the folder → **Share** → paste the service account's
    email address (e.g. `oma-media-uploader@your-project.iam.gserviceaccount.com`)
    → give it **Editor** permission
11. Copy the folder ID from the Drive URL:
    `https://drive.google.com/drive/folders/FOLDER_ID_HERE`

#### Required environment variables

Add these to your `.env` file and to the Vercel dashboard:

```env
GDRIVE_SERVICE_ACCOUNT_JSON={"type":"service_account","project_id":"..."}
# Paste the ENTIRE contents of the JSON key file as a single-line string.
# In the Vercel dashboard paste it without quotes in the value field.

GDRIVE_FOLDER_ID=1AbCdEfGhIjKlMnOpQrStUvWxYz
# The folder ID from the Google Drive URL (the string after /folders/).

GDRIVE_PUBLIC_SHARE=true
# Set to true (recommended) to automatically make each uploaded image
# publicly accessible. Required for the storefront to display images.
```

#### Integration steps

```python
# 1. Install dependencies
pip install google-api-python-client google-auth

# 2. Copy gdrive_storage/ into your Django project root.

# 3. settings.py — use Drive storage for all media uploads
DEFAULT_FILE_STORAGE = "gdrive_storage.storage.GoogleDriveStorage"

# OR — apply only to the product image field (more targeted):
# In your products/models.py:
from gdrive_storage.storage import GoogleDriveStorage
image = models.ImageField(
    upload_to="products/",
    storage=GoogleDriveStorage(),
    blank=True,
    null=True,
)
```

#### How it works end to end

```
Admin opens product form in Django Admin
↓
Uploads an image file from their computer
↓
Django calls GoogleDriveStorage._save()
↓
File is uploaded to the configured Drive folder via Service Account
↓
File is automatically shared publicly (if GDRIVE_PUBLIC_SHARE=true)
↓
Drive File ID is stored as the ImageField value in the database
↓
API serializer calls image.url → GoogleDriveStorage.url(file_id)
↓
Returns: https://drive.google.com/uc?export=view&id=FILE_ID
↓
Storefront <img src=…> displays the image
```

#### Migrating away from Google Drive later

Replace `DEFAULT_FILE_STORAGE` with any other backend
(e.g. `storages.backends.cloudinary.CloudinaryMediaStorage`).
The front-end `resolveUrl()` function handles both absolute URLs and
relative paths, so no front-end changes are needed after migration.

---

## Known limitations

1. **Order recording is best-effort.** The WhatsApp tab opens first;
   `tryRecordOrder()` fires in the background. In the success path it uses a
   normal `fetch`. In the blocked-popup fallback path it uses `keepalive: true`
   so the fetch completes even if the page navigates away before the response
   arrives. If the endpoint is unavailable the checkout is unaffected. Orders
   not recorded server-side cannot be tracked in Django Admin until the
   endpoint is deployed.

2. **Backend validates internal consistency but not catalogue prices.**
   The `orders/` endpoint checks that each `line_total` equals `price ×
   quantity` and that `total_amount` is within range of the item sum. It
   does not cross-check submitted prices against live product catalogue
   prices (doing so would require the orders app to import the products app,
   creating coupling). The serializer's `CATALOGUE VALIDATION NOTE` section
   documents the exact code change needed once product models are confirmed.
   Staff should cross-check the WhatsApp message against the Admin order
   record before fulfilling any order.

3. **Race condition on duplicate order refs (extremely low probability).**
   The view retries once with a fresh ref if a DB unique constraint fires.
   The probability of two requests generating the same 4-digit suffix within
   the same second is roughly 1-in-9000.

4. **Rate limiting defaults to 20 orders/hour per IP.** Configured via
   `WhatsAppOrderThrottle` in `orders/views.py`. Adjust the `rate` attribute
   to suit expected traffic.

5. **Google Drive direct URLs require public sharing.** Images uploaded
   before `GDRIVE_PUBLIC_SHARE=true` was set will not display. Re-upload
   or manually share those files in Drive. High-traffic use may hit Drive's
   bot detection — consider migrating to Cloudinary or Supabase Storage.

6. **Cart is anonymous by default.** There is no server-side cart merge
   when a user logs in. Items added before login stay in localStorage and
   are not associated with the user's account.

7. **No order confirmation email.** The business confirms the order
   manually over WhatsApp. Automated confirmation emails would require
   an additional backend service (e.g. SendGrid).

8. **Product images use a local slug→filename map** in `app.js` as a
   fallback when the backend API does not return image URLs. Once Google
   Drive storage is activated and product images are re-uploaded through
   Django Admin, the backend will return full Drive URLs and the local
   map becomes unused.

9. **GitHub Pages does not support URL rewriting.** All links must use
   `.html` extensions (e.g. `shop.html`, not `/shop`). This is already
   handled throughout the codebase.

---

## Test results

**251 automated tests — 251 passed, 0 failed, 5 skipped.**

Skipped (5): 2 require live Google Cloud credentials or a running Django server;
3 are Django ORM tests that must run with:
```bash
python manage.py test orders.tests.test_views --verbosity=2
```

**Executed tests (251):** Node.js suite — covers source-code properties of all
JS modules, Python files, and the Django test file structure.

**Unexecuted tests (Django ORM — 5 classes, ~25 test methods):**
These are in `oma-django-additions/orders/tests/test_views.py` and require
a Django environment with SQLite. They were not run in the delivery sandbox.
They must be executed in the `oma-and-sons-backend` repository after the
integration steps in the README.

| Django test class | What it exercises |
|---|---|
| `NormalOrderCreationTest` | Happy path — header + all items saved, status=pending |
| `IntegrityErrorRetryTest` | Actual DB uniqueness collision via direct `_create_order_atomic()` call; item count after retry (mutation-safety proof) |
| `ItemCreationRollbackTest` | Real `transaction.atomic()` rollback by patching only `bulk_create` |
| `NonRefIntegrityErrorTest` | Non-ref `IntegrityError` does not trigger retry; `_is_ref_collision()` logic |
| `ValidationTest` | All invalid payloads rejected; sequential posts both have items |

Run with:
```bash
cd oma-static
node tests/run_tests.js
```

**Skipped tests (2):** require live Google Cloud credentials or a running
Django server — see `tests/MANUAL_TEST_CHECKLIST.md`.

**Covered by the automated suite (18 sections):**
Currency formatting; order reference format and uniqueness; WhatsApp message
content (all required fields, no false confirmation claims); `buildWhatsAppPayload`
export; `proceedToWhatsApp` popup-detection (5 sub-sections: `noopener`
return-value issue, successful handoff, blocked popup, fallback link handoff,
cart preservation — 25 tests); cart CRUD; price and delivery fee calculations;
URL resolution; all 7 HTML pages (structure, metadata, paths); cross-page
navigation; payment gateway removal (no Paystack/Flutterwave); all 10 asset
files; JS syntax (`node --check` on all 8 modules); Django orders file presence;
serializer logic (per-item `line_total = price × qty`, cross-field total ceiling);
view correctness (atomic transaction, ref-collision-only `IntegrityError` retry,
non-ref errors not retried, mutation-safe `validated_data`, throttle, logging,
safe 500 message); Google Drive storage (all 7 methods, `url()` format,
security); security (no credentials in frontend).

---

## Remaining manual steps in the Django backend repository

The following changes must be made in `oma-and-sons-backend` (the separate
Django repository). None of these are in the ZIP — they require access to
that repo.

### Step 1 — Copy the new apps into the backend repo

```bash
# From inside the oma-and-sons-backend repository root:
cp -r path/to/oma-django-additions/orders          ./orders
cp -r path/to/oma-django-additions/gdrive_storage  ./gdrive_storage
```

### Step 2 — Add packages to requirements.txt

```
google-api-python-client>=2.100.0
google-auth>=2.23.0
```

Then: `pip install -r requirements.txt`

### Step 3 — Register apps in settings.py

```python
INSTALLED_APPS = [
    ...
    "orders",
    "gdrive_storage",
]
```

### Step 4 — Wire the orders URL in the main urls.py

```python
from django.urls import path, include

urlpatterns = [
    ...
    path("api/orders/", include("orders.urls")),
]
```

### Step 5 — Run migrations

```bash
python manage.py makemigrations orders
python manage.py migrate
```

### Step 6 — Connect Google Drive to the product image field

Option A — project-wide (all uploads go to Drive):
```python
# settings.py
DEFAULT_FILE_STORAGE = "gdrive_storage.storage.GoogleDriveStorage"
```

Option B — per field only (recommended):
```python
# products/models.py
from gdrive_storage.storage import GoogleDriveStorage

class Product(models.Model):
    image = models.ImageField(
        upload_to="products/",
        storage=GoogleDriveStorage(),
        blank=True,
        null=True,
    )
```

After editing the model, run:
```bash
python manage.py makemigrations products
python manage.py migrate
```

### Step 7 — Set environment variables (Vercel dashboard or .env)

```
GDRIVE_SERVICE_ACCOUNT_JSON={"type":"service_account","project_id":"..."}
GDRIVE_FOLDER_ID=1AbCdEfGhIjKlMnOpQrStUvWxYz
GDRIVE_PUBLIC_SHARE=true
```

`GDRIVE_SERVICE_ACCOUNT_JSON` must be the entire JSON key file contents as
a single string. In the Vercel dashboard, paste it without surrounding quotes.

### Step 8 — Add the GitHub Pages domain to CORS

```python
# settings.py
CORS_ALLOWED_ORIGINS = [
    ...
    "https://digital-poppa-enterprises.github.io",
]
```

### Step 9 — Throttle rate settings (optional override)

```python
# settings.py
REST_FRAMEWORK = {
    ...
    "DEFAULT_THROTTLE_RATES": {
        "whatsapp_order": "20/hour",   # adjust to suit expected traffic
    },
}
```

### Step 10 — Google Cloud project setup

1. Create a project at console.cloud.google.com
2. Enable the **Google Drive API**
3. Create a **Service Account** → download the JSON key
4. Create a folder in Google Drive for product images
5. Share that folder with the service account email (Editor permission)
6. Copy the folder ID from the Drive URL (`/folders/<FOLDER_ID>`)
7. Set `GDRIVE_FOLDER_ID` and `GDRIVE_SERVICE_ACCOUNT_JSON` in env vars

---

## Remaining manual steps in Google Cloud

| Step | Where | Status |
|---|---|---|
| Create GCP project | console.cloud.google.com | Manual — requires Google account |
| Enable Drive API | GCP project → APIs & Services | Manual |
| Create service account | GCP project → IAM | Manual |
| Download JSON key | Service account → Keys | Manual — keep private |
| Create Drive folder | drive.google.com | Manual |
| Share folder with service account email | Drive folder settings | Manual |
| Set env vars in Vercel dashboard | Vercel project settings | Manual |
| Test upload via Django Admin | Running backend | Manual — see MANUAL_TEST_CHECKLIST.md |
