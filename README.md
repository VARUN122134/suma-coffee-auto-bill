# SUMA COFFEE — Auto Bill

An automatic billing system for **SUMA COFFEE**, a coffee shop that supplies coffee, snacks and other items to regular customers every day and bills them monthly.

The app records daily supply quantities per customer, aggregates them per period, and generates a clean **PDF invoice** automatically. It runs in two flavours:

| Flavour | Where data lives | How it's used |
|---|---|---|
| 🌐 **Website** | Express server on a PC (`data/db.json`) | Browsers on the shop's network / a public tunnel URL |
| 📱 **Android App (APK)** | On the phone itself (`localStorage`) | Fully standalone — no PC or internet needed |

Both share the **same React codebase** — only the data layer changes (build-time switch).

---

## ✨ Features

- **Dashboard** — today's supply per customer, monthly totals, recent invoices.
- **Daily Supply Entry** — a grid to enter the quantity of each item supplied to each customer per day.
- **Customers** — add / edit / delete customers (name + place).
- **Items & Prices** — add / edit / delete items (name, unit, rate per unit, short label).
- **Instant Bill** — create a bill on the spot for any customer or walk-in with a fully **editable invoice number** and an optional **from/to period**. Live PDF preview + download + print.
- **Generate Bill (monthly)** — pick a customer + date range → auto-aggregate supply → PDF invoice.
- **Invoice history** — browse, view, re-download or delete past invoices.
- **PDF invoices** — clean, formal A4 layout with shop header, invoice/date/period block, itemised table, amount in words, and authorised-signature footer.
- **Shop Settings** — shop name, address, phone, GSTIN and footer text printed on every invoice.
- **Standalone Android app** — same features, data kept entirely on the device.

---

## 🧱 Tech Stack

| Layer | Technology |
|---|---|
| Frontend | React 19, Vite 8, JavaScript |
| Backend (website) | Node.js 24, Express 5 |
| PDF generation | jsPDF 4 (client-side, manual table layout) |
| Amount-in-words | Custom Indian (`numberToWordsIndian`) utility |
| Mobile | Capacitor 8 (Android) |
| Data (website) | JSON file storage (`data/db.json`) with automatic backups |
| Data (Android) | Browser `localStorage` on-device |
| Linting | Oxlint |

---

## 🏗 Architecture

```
Single React app
        │
        ├── import.meta.env.VITE_STANDALONE === "true"  (build-time)
        │
        ▼                              ▼
   Server-backed mode             Standalone mode
   (website build → dist)         (APK build → dist-standalone)
        │                              │
   api.js → fetch("/api/*")       api.js → lib/localDb.js
        │                              │
   Express server                   localStorage
   data/db.json + backups             (device-local)
```

- **Website build** (`vite build`) — `api.js` calls the Express REST API.
- **Standalone build** (`vite build --mode standalone`) — `api.js` swaps to a localStorage-backed implementation (`src/lib/localDb.js`) that mirrors the same API surface, so every page works identically with zero changes.

### File / folder structure

```
app/
├── index.html               # Vite entry
├── vite.config.js           # two output dirs: dist / dist-standalone
├── capacitor.config.json    # Android app config (webDir: dist-standalone)
├── .env.standalone          # VITE_STANDALONE=true for the APK build
├── server.js                # Express backend (website mode)
├── dev.mjs                  # Dev launcher
├── start.bat                # Production launcher (install → build → start)
├── gen-samples.mjs          # Regenerates sample invoices → E:\AUTO BILL\samples
├── src/
│   ├── main.jsx             # React bootstrap + service worker note
│   ├── App.jsx              # Layout, navigation, shop loading
│   ├── api.js               # Data-layer switcher (server vs local)
│   ├── index.css            # Styles
│   ├── lib/
│   │   ├── pdf.js           # jsPDF invoice template + download/print
│   │   ├── invoiceActions.js# Native (Capacitor) vs browser PDF actions
│   │   ├── localDb.js       # Standalone localStorage backend
│   │   └── numberToWords.js # Amount in words (Indian system)
│   └── pages/
│       ├── Dashboard.jsx
│       ├── DailySupply.jsx
│       ├── Customers.jsx
│       ├── Items.jsx
│       ├── InstantBill.jsx
│       ├── Invoices.jsx
│       └── ShopSettings.jsx
├── public/                  # favicon, icons
├── android/                 # Capacitor Android project (generated)
└── data/                    # (git-ignored) db.json, backups/, invoices/
```

---

## 🚀 Getting Started

### Prerequisites
- **Node.js 20+** (built with Node 24)
- npm

### Install
```bash
npm install
```

### Run in development (hot reload)
```bash
npm run dev
```
- Vite dev server: `http://localhost:5173` (proxies `/api` to port 5174)
- Express API: `http://localhost:5174`

### Run in production
```bash
npm run build
npm start
```
- Serves the built app + API at `http://localhost:5174`

Or double-click **`start.bat`** (installs, builds, then starts).

> On first run the server creates `data/db.json` automatically with default items, customers and shop details.

---

## 📱 Building the Android APK

```bash
# 1. Build the standalone web bundle (localStorage backend)
npm run build:apk

# 2. Sync it into the Android project
npx cap sync android

# 3. Build the release APK (uses Java 21 from Android Studio)
cd android
gradlew.bat assembleRelease
```

Output: `android/app/build/outputs/apk/release/app-release.apk`

**Signing:** the release build is signed from `android/keystore.properties` + `android/suma-release.keystore`. These files are **git-ignored** (never commit them). If they're missing, the build falls back to the debug key — good for local testing only.

> ⚠️ Keep the keystore and its passwords safe — you need them to install future app updates over an existing install.

### Android requirements
- **JDK 17–21** (Android Studio's bundled JBR 21 is recommended)
- **Android SDK** with platforms + build-tools installed
- Environment: `ANDROID_HOME` set, `JAVA_HOME` → JDK 21

---

## 🌐 Hosting the Website

The website is an Express app with file-based storage, so it can run:

1. **On the shop PC (default)** — `npm start`, reachable over the local network.
2. **Temporarily public** — tunnel the local server, e.g. Cloudflare Quick Tunnel (no account):
   ```bash
   cloudflared tunnel --url http://localhost:5174
   ```
   The printed `*.trycloudflare.com` URL is live while the PC stays on. It is temporary and has no uptime guarantee — fine for sharing, not for production.
3. **Permanent cloud hosting** — deploy to a host with a persistent disk (e.g. Render, Railway, Fly.io) so `data/db.json` survives redeploys.

---

## 🔌 REST API (website mode)

| Method | Endpoint | Description |
|---|---|---|
| GET | `/api/shop` | Get shop settings |
| PUT | `/api/shop` | Update shop settings |
| GET | `/api/items` | List items |
| POST | `/api/items` | Create item |
| PUT | `/api/items/:id` | Update item |
| DELETE | `/api/items/:id` | Delete item |
| GET | `/api/customers` | List customers |
| POST | `/api/customers` | Create customer |
| PUT | `/api/customers/:id` | Update customer |
| DELETE | `/api/customers/:id` | Delete customer |
| GET | `/api/entries?date=&customerId=` | Query supply entries |
| POST | `/api/entries/bulk` | Save a day's entries |
| GET | `/api/invoices` | List invoices (newest first) |
| GET | `/api/invoices/next` | Next invoice number |
| GET | `/api/invoices/preview?customerId=&from=&to=` | Preview a bill |
| POST | `/api/invoices/generate` | Generate + save a monthly invoice |
| POST | `/api/invoices/instant` | Save an instant bill (custom invoice no + period supported) |
| DELETE | `/api/invoices/:id` | Delete an invoice |
| GET | `/api/dashboard?month=` | Dashboard stats |

The **standalone app implements the same surface** locally, so pages are interchangeable between modes.

---

## 📄 PDF Invoice

Generated entirely in the browser with **jsPDF** (no server PDF dependency):

- A4, portrait, formal layout.
- Shop name / address / phone / GSTIN header.
- Invoice number, date and optional period block (right-aligned, no text overlaps).
- Itemised table (S.No, Description, Rate, Qty, Amount) with page-break support that repeats the table header.
- Total row with a thicker rule, amount in **Indian format** (`10,816.00`) and **amount in words** (`TEN THOUSAND ... RUPEES ONLY`).
- `Rs.` prefix is used because the ₹ glyph is not available in jsPDF's built-in Helvetica font.
- Footer with shop tagline and an **AUTHORISED SIGNATURE** line.

---

## 💾 Data & Backups

**Website mode**
- All data in `data/db.json` (a JSON mirror of the database).
- Every time an invoice is saved, an automatic backup is written to `data/backup/db-YYYY-MM-DD-HH-MM-SS.json`.
- Generated PDFs are stored in `data/invoices/`.

**Android (standalone) mode**
- The whole database lives in the device's `localStorage` under key `autoBillDb`.
- PDFs are regenerated on demand; Download/Print opens the Android share sheet (Save to Files, print via a PDF viewer).

---

## 🔒 Security Notes

- **Never commit** `android/*.keystore` or `android/keystore.properties` (already git-ignored).
- Keep `data/` out of version control (contains business data + backups).
- The Express server has no authentication — only run it on a trusted network or behind a secured tunnel. Add auth/reverse-proxy protection before any public production use.
- The quick Cloudflare tunnel is **unauthenticated** — anyone with the URL can use the site. Use only for temporary sharing.

---

## 🛠 Known Limitations

- Invoice numbers are not stored on PDF text extraction in a machine-readable way; they're rendered visually.
- `₹` renders as `Rs.` in the PDF (font limitation).
- The standalone app and the website do not sync data between each other.
- The quick public tunnel URL changes on every restart.
- No user authentication / multi-user support yet.

---

## 🔮 Roadmap

- [ ] Import/export of data as a file (for backups & phone ↔ PC transfer)
- [ ] Authentication / PIN access for the website
- [ ] Stable custom domain + HTTPS hosting
- [ ] Email/WhatsApp PDF delivery
- [ ] Multiple shops / billing series support

---

## 📦 Version

**1.0.0** — initial release. Website + standalone Android APK.
