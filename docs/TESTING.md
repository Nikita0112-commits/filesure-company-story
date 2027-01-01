# Testing Documentation

## Commands

```bash
npm run typecheck   # Strict TypeScript check (`tsc -b --noEmit`)
npm test            # Single-run Vitest suite (`vitest run`)
npm run test:watch  # Watch mode during development
```

---

## Test Suite Coverage (14 Files, 47 Tests)

### Domain Unit & Integration Tests

| Test File | Scope Covered |
| :--- | :--- |
| `tests/schema.test.ts` | Empty JSON, malformed JSON, empty objects/arrays, bad calendar dates, invalid FYs, invalid units, negative/zero revenue handling |
| `tests/dates.test.ts` | `YYYY-MM-DD` and `DD/MM/YYYY` parsing, leap-year rejection, exact day differences, FY parsing |
| `tests/units.test.ts` | Exact `rupees` / `lakhs` / `crores` decimal scaling, negative/zero amounts, non-mutating hypothetical simulation |
| `tests/formatters.test.ts` | Indian digit grouping (`₹1,20,00,000`), negative signs, raw precision formatting, Indian dates |
| `tests/duplicates.test.ts` | `S1081` duplicate detection across `29/10/2019` and `2019-10-29`, canonical ISO selection, raw preservation |
| `tests/revisions.test.ts` | `S1166` -> `S1171` revision chain for FY `2021-22`, superseded retention, exact revenue/profit deltas |
| `tests/financialYears.test.ts` | Continuous FY coverage, missing `FY 2020-21` detection, `null` YoY handling after missing period |
| `tests/anomalies.test.ts` | `S1190` loan chronology flagged for investigation (not auto-invalidated), `S1239` unit mismatch default vs. simulation, transparent severity counts |
| `tests/calculations.test.ts` | Zero revenue (`profitMarginPct: null`), zero profit, negative profit, negative revenue flagging |
| `tests/pipeline.test.ts` | Full integration against bundled `filings.json` |

### UI, Accessibility & Product Workflow Tests

| Test File | Scope Covered |
| :--- | :--- |
| `tests/app-shell.test.tsx` | Identity header facts, transparent issue counts (no health score), missing FY vs. dataset-missing Annual returns, section navigation, Loading/Empty/Invalid states |
| `tests/financial-story.test.tsx` | Executive KPIs, Lakhs/Crores unit toggle, `S1239` default vs. optional simulation toggle, margin table, observations, epistemic labels |
| `tests/phase4-intelligence.test.tsx` | Timeline date vs. filing-ID sorting, expandable details, 5-tier Data Health Centre filtering, Filing Ledger filters, Filing Inspector drawer (`S1081`, `S1166`/`S1171`, `S1239`, `S1190`) |
| `tests/phase5-product.test.tsx` | RFC 4180 CSV export, Print/PDF report modal, JSON upload switching, malformed/unknown-unit upload errors, reset to sample, 120-record pagination |

---

## Test Environment Notes

- `tests/setup.ts` provides a `ResizeObserver` stub for `jsdom` so Recharts `ResponsiveContainer` mounts cleanly in unit tests.
- Real SVG chart rendering, responsive breakpoints (`1280×800` desktop and `390×844` mobile), and zero-overflow checks are verified in live headless Chromium.
