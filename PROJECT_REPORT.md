# SUMA COFFEE — Auto Bill
## Project Report

**Version 1.0.0** · December 2025
**Client:** SUMA COFFEE (coffee shop & supply business)

---

## 1. Introduction

SUMA COFFEE supplies coffee, snacks and related items to regular customers (hotels, shops, offices) on a daily basis and bills them on a monthly cycle. Manual billing was slow and error-prone: quantities recorded on paper, totals worked out by hand, and invoices typed out individually.

**Auto Bill** replaces that workflow with a digital system that:

1. Records daily supply quantities per customer in a single grid.
2. Aggregates the quantities for any date range automatically.
3. Generates a formal, itemised PDF invoice in seconds.
4. Keeps a history of every generated invoice with re-download capability.
5. Works on the shop's PC/browser **and** as a fully standalone Android app — so billing is possible even without a computer or internet.

---

## 2. Objectives & Requirements

| # | Requirement | Status |
|---|---|---|
| R1 | Record daily item supply per customer quickly | ✅ Implemented (Daily Supply grid) |
| R2 | Maintain master data: customers, items, rates, shop details | ✅ Implemented |
| R3 | Generate a monthly bill for a customer for any date range | ✅ Implemented (period auto-suggested) |
| R4 | Support instant/walk-in billing with custom invoice number | ✅ Implemented |
| R5 | Professional PDF invoice with amount in words | ✅ Implemented (jsPDF) |
| R6 | Store invoice history; view / re-download / delete | ✅ Implemented |
| R7 | Dashboard summary of today's & monthly activity | ✅ Implemented |
| R8 | Automatic backup of data on every invoice save | ✅ Implemented |
| R9 | Standalone Android app (no PC, no internet) | ✅ Implemented (Capacitor + localStorage) |
| R10 | Public hosting option for remote access | ✅ Implemented (temporary tunnel) |
| R11 | Source code on GitHub with docs | ✅ Implemented |

---

## 3. System Architecture

### 3.1 Overall design

A **single React codebase** with a **build-time data-layer switch** produces two deployables:

```
                ┌────────────────────────────┐
                │      React 19 + Vite 8     │
                └─────────────┬──────────────┘
                              │  import.meta.env.VITE_STANDALONE
              ┌───────────────┴───────────────┐
              ▼                               ▼
   ┌─────────────────────┐        ┌──────────────────────────┐
   │  Website build      │        │  Standalone build        │
   │  vite build         │        │  vite build --mode standalone
   │  → dist/            │        │  → dist-standalone/      │
   │  api.js → REST      │        │  api.js → localDb.js     │
   └──────────┬──────────┘        └────────────┬─────────────┘
              ▼                                ▼
   ┌─────────────────────┐        ┌──────────────────────────┐
   │ Express 5 server    │        │  localStorage (on-device)│
   │ data/db.json        │        │  Capacitor 8 webview     │
   └─────────────────────┘        └──────────────────────────┘
```

**Why this design:** one feature set, one test surface, two products. Every page calls the same `api.js` functions; only the implementation behind them changes. This keeps the Android app in lock-step with the website with zero extra development.

### 3.2 Website mode (client–server)

- **Frontend:** React 19 single-page app. Pages fetch data via the REST API.
- **Backend:** Express 5 server (`server.js`).
  - Serves the built SPA and all `/api/*` endpoints.
  - Persists everything to `data/db.json` (JSON file acting as the database).
  - SPA fallback fixed: stale `/assets/*` requests return 404 instead of HTML; `index.html` is served with `Cache-Control: no-cache`.
- **PDF generation:** client-side with jsPDF — no server PDF dependency.
- **Backups:** on every invoice save, `data/db.json` is copied to `data/backup/db-<timestamp>.json`. PDFs are also archived to `data/invoices/`.

### 3.3 Standalone mode (Android)

- The standalone build compiles the same React app with `VITE_STANDALONE=true`.
- `api.js` routes all calls to `src/lib/localDb.js`, an in-memory/localStorage implementation that mirrors the entire REST API surface (CRUD, invoices, dashboard, previews, next-invoice-number).
- **Capacitor 8** packages `dist-standalone/` into an Android WebView app (`com.sumacoffee.autobill`).
- PDF actions use `@capacitor/filesystem` + `@capacitor/share`, so "Download/Print" opens the native Android share sheet (save to files, print via PDF viewers).
- The entire database lives in `localStorage` (`key: autoBillDb`) — fully offline.

### 3.4 Data flow (monthly billing)

```
Daily Supply entries (item × customer × date)
        │  POST /api/entries/bulk
        ▼
db.json ──► Bill preview (GET /api/invoices/preview)
        │     aggregates items × quantities within from..to
        ▼
POST /api/invoices/generate  →  invoice record saved
        │     invoice number = next in series
        ▼
jsPDF → PDF rendered in browser → download / print
        │
        └─► data/backup snapshot + PDF archived
```

---

## 4. Database Schema

`data/db.json` (single JSON document, `db` root):

| Key | Type | Contents |
|---|---|---|
| `shop` | object | name, address, phone, gstin, footer |
| `items` | array | `{id, name, unit, rate, short}` |
| `customers` | array | `{id, name, place}` |
| `entries` | array | `{id, date, customerId, items: {itemId: qty}}` |
| `invoices` | array | `{id, invoiceNumber, customerId, customerName, date, from, to, items:[{name,unit,rate,qty,amount}], total, status}` |
| `nextInvoiceNo` | number | auto-incrementing invoice series counter |

The standalone `localDb` seeds the same structure (with default SUMA COFFEE data) and stores it in `localStorage`.

---

## 5. Modules / Screens

| Screen | Purpose | Key logic |
|---|---|---|
| **Dashboard** | Today's supplies, monthly totals, recent invoices | Aggregations over `entries` & `invoices` |
| **Daily Supply** | Enter qty per item per customer for a date; save all at once | Bulk upsert of `entries` |
| **Customers** | Manage customer master data | CRUD |
| **Items** | Manage items + rates + units | CRUD |
| **Instant Bill** | Walk-in / on-demand bill | Editable invoice no + optional from/to; live PDF preview; download/print |
| **Invoices** | Monthly bill generation + history | Period aggregation, preview, generate, re-download, delete |
| **Shop Settings** | Shop details printed on invoices | CRUD (single record) |

**PDF invoice layout** (`src/lib/pdf.js`):
- A4 portrait · shop header (name, address, phone, GSTIN)
- Right-aligned **invoice no / date / period** block (width-aware — no label/value overlap)
- Itemised table: S.No, Description, Rate, Qty, Amount — auto page-break repeating the header
- Total with thick rule · amount in **Indian format** + **amount in words** (`TEN THOUSAND ... RUPEES ONLY`)
- Footer tagline + **AUTHORISED SIGNATURE** line
- `Rs.` used in place of ₹ (Helvetica font limitation in jsPDF)

---

## 6. Build & Deployment

### 6.1 Commands

| Task | Command |
|---|---|
| Install | `npm install` |
| Dev (hot reload) | `npm run dev` (Vite :5173 → proxy :5174) |
| Build website | `npm run build` → `dist/` |
| Run website (production) | `npm start` → `http://localhost:5174` |
| Build standalone web | `npm run build:apk` → `dist-standalone/` |
| Sync Capacitor | `npx cap sync android` |
| Build APK | `cd android && gradlew assembleRelease` |

### 6.2 Android build environment (verified)

- **JDK:** Android Studio JBR **21** (`C:\Program Files\Android\Android Studio\jbr`)
- **Android SDK:** `%LOCALAPPDATA%\Android\Sdk` (platform **android-36**, build-tools 36.1.0, licenses accepted)
- **Gradle:** 8.14.3 wrapper · **AGP:** 8.13.0
- **Capacitor:** 8.5.0 (core, cli, android, filesystem, share, app)
- **APK output:** `android/app/build/outputs/apk/release/app-release.apk` → ~3.4 MB
- **Signing:** release keystore (`suma-release.keystore`, alias `suma`) via `android/keystore.properties`. **Files are git-ignored — keep them safe** for future updates.
- App id `com.sumacoffee.autobill`, label **Suma Coffee**, minSdk 24, targetSdk 36.

### 6.3 Hosting

1. **Local network** — default; run `npm start` on the shop PC.
2. **Temporary public sharing** — Cloudflare Quick Tunnel:
   `cloudflared tunnel --url http://localhost:5174` → live `*.trycloudflare.com` URL while the PC is on (no account needed; URL changes each start; no uptime guarantee).
3. **Permanent hosting** — deploy to a host with persistent storage (Render / Railway / Fly.io) so `data/db.json` survives redeploys. Wrap with HTTPS + authentication.

---

## 7. Testing

| Area | Method | Result |
|---|---|---|
| REST API | Manual curl / browser tests | ✅ All endpoints verified (items, customers, entries bulk-save, invoice preview/generate/instant, next number, delete) |
| Invoice series | API override test | ✅ Custom invoice no respected (`50` → next `51`); DB restored after |
| PDF layout | PyMuPDF text/coordinate extraction | ✅ No label/value overlaps; title clears rule; typo `computerized` → `computerised` fixed |
| SPA fallback | Request stale `/assets/*` | ✅ Returns 404 instead of corrupted HTML-as-JS |
| Website build | `npm run build` + production serve | ✅ Bundle served correctly at :5174 |
| APK | `aapt dump badging` | ✅ Package `com.sumacoffee.autobill`, versionName 1.0, signed, valid |
| Public URL | Tunnel + browse | ✅ Site + API reachable with same assets |

---

## 8. Security Considerations

- Keystore + passwords **excluded** from version control (`.gitignore`).
- Business data (`data/`) excluded from version control; automatic backup on every invoice save.
- The public tunnel is **unauthenticated** — temporary sharing only; any production deployment must add authentication and HTTPS.
- Server has no built-in auth — deploy only on trusted networks unless protected.

---

## 9. Known Limitations & Future Work

**Limitations**
- `₹` renders as `Rs.` in PDFs (jsPDF font limitation).
- No data sync between phone app and PC server.
- No multi-user / authentication support.
- Temporary tunnel URL changes on restart.

**Roadmap**
- Data import/export (backup & phone ⇄ PC transfer).
- PIN / authentication for web access.
- Stable custom domain with HTTPS.
- PDF delivery via email / WhatsApp.
- Multi-billing-series support.

---

## 10. Conclusion

The project met all ten requirements. SUMA COFFEE now has a fast, reliable, fully offline-capable billing system available both on the shop PC and as a standalone Android app, with professional PDF invoices, automatic backups, and a complete source repository on GitHub for future maintenance.
