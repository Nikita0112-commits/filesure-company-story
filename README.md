# FileSure — A Company's Story

An explainable corporate financial intelligence web application that transforms raw corporate registry filings into a structured, auditable company story—preserving original records while clearly separating **reported facts**, **calculated metrics**, **suspected anomalies**, and **hypothetical simulations**.

---

## 1. Problem Statement

Corporate registry exports frequently arrive as raw, heterogeneous JSON records containing mixed monetary units (`rupees`, `lakhs`, `crores`), inconsistent date formats (`YYYY-MM-DD` alongside `DD/MM/YYYY`), duplicate submissions, revised financial statements, missing reporting periods, and chronological or unit anomalies. Naive dashboards silently overwrite records, interpolate gaps, or invent opaque "health scores," obscuring what is actually known versus what requires investigation.

**FileSure — A Company's Story** solves this by preserving every original filing record and surfacing transparent, evidence-backed financial analysis.

---

## 2. Main Features

- **Executive Company Story**: 60-second overview with incorporation details, latest financial year performance, net profit margin, total equity raised, and an epistemically tagged narrative.
- **Interactive Financial Performance & Profitability Charts**: Recharts visualizations with **Lakhs (`₹ L`) / Crores (`₹ Cr`)** switching, negative profit/loss representation below zero, explicit missing financial-year gaps, revised filing callouts, accessible tabular alternatives, and an optional **hypothetical simulation** toggle for suspected unit mismatches (off by default).
- **Company Story Timeline**: Chronological filing feed (oldest to newest by default, with optional filing-ID sorting), expandable event metadata, revision indicators, and chronological anomaly flags.
- **Data Health Centre**: Severity-organized audit ledger (`Critical`, `High`, `Medium`, `Low`, `Informational`) with severity/category filters, original reported values, analytical impact, and suggested investigation steps—without inventing composite scores or auto-declaring records invalid.
- **Searchable Filing Ledger & Filing Inspector Drawer**: Multi-filter table preserving all raw records (including duplicates and superseded revisions) paired with a native modal slide-over inspector showing raw JSON, parsed dates, normalized values, duplicate/revision links, and side-by-side simulation comparisons.
- **Dynamic JSON Ingestion & Exports**: Drag-and-drop or paste custom company JSON payloads with schema validation, switch back to the bundled sample dataset at any time, export RFC 4180 CSV ledgers, and generate Print / Save-as-PDF corporate financial reports.

---

## 3. Technology Stack

- **UI Framework**: React 19, TypeScript 5.8 (strict mode)
- **Build Tooling**: Vite 6 (with Rollup vendor chunk splitting & route-level `React.lazy`)
- **Visualization & Icons**: Recharts 2.15.4, Lucide React
- **Testing**: Vitest 3, Testing Library (`@testing-library/react`, `@testing-library/jest-dom`), `jsdom`
- **Styling**: Layered CSS (`@layer reset, tokens, base, components`) with tiered design tokens and `@media print` report rules

---

## 4. Architecture

All parsing, schema validation, unit normalization, duplicate/revision resolution, anomaly rules, financial calculations, query helpers, and CSV exports live in pure TypeScript modules under `src/domain/`, completely decoupled from React UI components.

See [docs/ARCHITECTURE.md](docs/ARCHITECTURE.md) for the full module diagram, epistemic data model, and precision-preserving unit scaling design.

---

## 5. Installation

```bash
git clone <repository-url>
cd FileSure-Company-Story
npm install
```

> Verified with Node.js v26.9.0 and npm 11.19.1 (`package-lock.json` included for reproducible `npm ci` installs).

---

## 6. Running the Application

Start the local development server:

```bash
npm run dev
```

Build and preview the production bundle:

```bash
npm run build
npm run preview
```

---

## 7. Testing & Type Checking

Run the full automated test suite and TypeScript strict check:

```bash
npm run typecheck
npm test
```

See [docs/TESTING.md](docs/TESTING.md) for details on the 14 test suites (47 tests) covering domain rules, edge cases, UI interactions, JSON uploads, and CSV/report exports.

---

## 8. Dataset Format

The application bundles `filings.json` (`Tarangini Packaging Private Limited`, a fictional sample dataset) and accepts any JSON matching:

```json
{
  "company": "Company Name Pvt Ltd",
  "note": "Optional dataset disclosure note",
  "filings": [
    {
      "id": "S1001",
      "form": "Incorporation",
      "filed": "2016-07-11",
      "financial_year": null,
      "directors": ["Director A", "Director B"],
      "capital_inr": 100000
    }
  ]
}
```

Supported `form` types and required fields:

| Form | `financial_year` | Required Fields |
| :--- | :--- | :--- |
| `Incorporation` | `null` or `YYYY-YY` | `directors` (`string[]`), `capital_inr` (`number >= 0`) |
| `Accounts` | `YYYY-YY` | `unit` (`"rupees" \| "lakhs" \| "crores"`), `revenue` (`number`), `profit` (`number`) |
| `Annual return` | `YYYY-YY` | `shareholders` (`integer >= 0`) |
| `Share allotment` | `null` or `YYYY-YY` | `shares` (`integer >= 0`), `raised_inr` (`number >= 0`) |
| `Loan registered` / `Loan repaid` | `null` or `YYYY-YY` | `lender` (`string`), `amount_inr` (`number >= 0`) |
| `Director joined` / `Director left` | `null` or `YYYY-YY` | `name` (`string`) |

Filing dates accept `YYYY-MM-DD` and `DD/MM/YYYY` and are validated against real calendar dates.

---

## 9. Screenshots

### Financial Performance & Narrative (Desktop)
![Desktop Financial Performance](docs/screenshots/desktop-financial-performance.png)

### Filing Ledger & Slide-Over Inspector (Desktop)
![Desktop Filing Inspector](docs/screenshots/desktop-filing-inspector.png)

### Print & PDF-Ready Company Report (Desktop)
![Desktop Company Report](docs/screenshots/desktop-company-report.png)

### Responsive Customer Layout (Mobile 390px)
![Mobile Overview](docs/screenshots/mobile-overview.png)

---

## 10. Known Limitations

- **Client-side PDF generation**: Reports use browser-native **Print / Save as PDF** (`window.print()` with `@media print` styling) rather than bundling a heavy PDF rendering library; headers/footers depend on browser print dialog settings.
- **Strict form schema**: Only the 8 documented corporate filing forms are accepted; unrecognized form names are surfaced as explicit schema errors rather than guessed.
- **Client-side dataset processing**: All validation and indexing run in browser memory; Ledger and Timeline views paginate at 50 rows/items per page for responsiveness, while extreme datasets (tens of thousands of rows) would benefit from backend/worker processing.

---

## 11. Deployment

The application builds to a purely static bundle in `dist/` (`npm run build`) with zero backend dependencies or API secrets. Ready-to-use static deployment configurations are included for:

- **Vercel** (`vercel.json` with SPA rewrite and static build settings)
- **GitHub Pages** (`.github/workflows/deploy.yml` CI build & Pages workflow)

See [docs/DEMO_SCRIPT.md](docs/DEMO_SCRIPT.md) for a 3–5 minute product walkthrough script.
