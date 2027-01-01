# AI Usage Documentation

This document records how AI tools were used during the development of **FileSure — A Company's Story**, how outputs were verified, what defects were caught, and which engineering decisions were made by the human reviewer.

---

## 1. AI Tooling Used

- **Antigravity AI Coding Assistant** (Gemini model series), operating with workspace file tools, terminal execution, and a headless browser verification subagent.

---

## 2. Tasks Assisted by AI

- **Phase 1 (Domain Engine)**: Bootstrapping React/TypeScript/Vite/Vitest configuration and implementing the modular domain pipeline (`schema.ts`, `dates.ts`, `units.ts`, `duplicates.ts`, `revisions.ts`, `financialYears.ts`, `anomalies.ts`, `calculations.ts`, `formatters.ts`, `pipeline.ts`) plus unit tests.
- **Phase 2 (Design System & Shell)**: Creating layered CSS design tokens, accessible `<header>`/`<nav>`/`<main>`/`<footer>` landmarks, Company Identity Header, and Loading/Empty/Invalid state views.
- **Phase 3 (Financial Story Dashboard)**: Implementing Recharts revenue/profit and margin visualizations, unit switching, optional simulation toggles, observation derivation, and data transparency disclosures.
- **Phase 4 (Timeline, Data Health, Ledger & Inspector)**: Implementing `queries.ts`, editorial timeline, 5-tier Data Health Centre, multi-filter Filing Ledger, native `<dialog>` Filing Inspector drawer, and Vite/Rollup chunk splitting.
- **Phase 5 (Ingestion, Exports & Reliability)**: Implementing `LoadCompanyModal`, `exports.ts` CSV generation, `PrintableCompanyReportModal` + `@media print` stylesheet, `O(1)` issue lookup indexing, and pagination for large filing lists.
- **Phase 6 (Audit & Documentation)**: Performing repository audit, clean-install verification, deployment configs, and documentation drafts.

---

## 3. Summary of Key User Directives & Prompts

Development proceeded across six gated phases, each reviewed and approved by the human developer before starting the next:

- **Phase 1**: Approved the architecture with five mandatory corrections (non-invalidation of `S1190`, transparent issue counts instead of a health score, explicit epistemic separation, raw financial precision preservation, and keeping `S1239` at `8.91 lakhs` by default with crores as an optional simulation).
- **Phase 2**: Locked four product decisions (retain Recharts `v2.15.4`, separate `FY 2020-21` from the five `Accounts`-only years missing Annual returns in the supplied dataset, keep ISO `S1081` as canonical while preserving `DD/MM/YYYY`, and default timeline to chronological filed date) and scoped Phase 2 to the shell and design system.
- **Phase 3**: Directed building the 60-second Executive Story, Performance & Margin charts, Key Observations, and Data Transparency sections without hardcoding calculated results.
- **Phase 4**: Directed building the Company Timeline, 5-tier Data Health Centre, searchable Filing Ledger, and Filing Inspector drawer while keeping business logic outside React components and optimizing bundle chunks.
- **Phase 5**: Directed adding JSON upload & company switching, CSV and print/PDF exports, accessibility review, large-list reliability, and visual polish.
- **Phase 6**: Directed full project audit, clean-install check, GitHub & documentation preparation, deployment readiness, and demonstration script.

---

## 4. Code Review & Issues Caught During Verification

Generated code was reviewed at every phase through strict TypeScript (`tsc -b --noEmit`), Vitest suites, and live Chromium desktop (`1280×800`) and mobile (`390×844`) inspection. Real issues caught and fixed during development include:

1. **IEEE-754 floating-point drift in revision deltas**: `activeAcc.profit.lakhs - prevAcc.profit.lakhs` produced `-1.6999999999999993` instead of `-1.7` (`29.8 - 31.5`). Caught by `tests/revisions.test.ts` and fixed in `src/domain/revisions.ts` by deriving lakh deltas from integer INR differences via `scaleDecimalByPowerOfTen(..., -5)`.
2. **Misleading Executive KPI YoY subtext**: Because `S1239` (`FY 2023-24`) reports `8.91 lakhs` prior to `1124.6 lakhs` (`FY 2024-25`), showing raw YoY revenue change (`12521.77%`) on the Executive Summary margin card risked misleading readers. Caught during Phase 3 testing and replaced with a unit-mismatch disclosure when the prior period is flagged.
3. **Mobile layout & card overflow defects**: Live `390×844` Chromium checks caught uneven two-line wrapping on mobile navigation buttons (`58.39px` vs. `40px`), `3.2px` horizontal overflow on the Timeline sort segmented control, and tight badge wrapping inside the desktop `Company & Incorporation` KPI card. Fixed with `white-space: nowrap`, flex wrapping, and `min-inline-size: 0` rules.
4. **Test environment & Rollup chunk cleanup**: Added `tests/setup.ts` (`ResizeObserver` stub for `jsdom` Recharts containers), replaced `window.scrollTo` with `document.documentElement.scrollTop = 0` to eliminate `jsdom` stderr errors, and removed an empty `vendor-react` Rollup chunk from `vite.config.ts`.

---

## 5. Human-Owned Engineering Decisions

The following foundational requirements and product boundaries were defined and approved by the human developer:

- Never auto-classify `S1190` loan repayment as invalid; flag its chronological inconsistency for investigation.
- Never invent a composite company health score; display transparent severity and category counts.
- Distinguish reported facts, calculated metrics, suspected anomalies, and hypothetical corrections across every UI surface.
- Preserve raw financial values, decimal precision, duplicate records (`S1081` with ISO canonical), and superseded filings (`S1166`).
- Distinguish `FY 2020-21` (missing both Accounts and Annual return) from the five years missing Annual returns in the supplied dataset without assuming regulatory non-compliance.
- Require explicit human approval before any GitHub push or live deployment action.
