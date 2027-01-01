# Architecture Documentation

## 1. Guiding Principles

1. **Non-destructive ingestion**: Raw JSON records are preserved verbatim with 0-based `sourceIndex` handles so duplicate IDs (`S1081`) and superseded filings (`S1166`) are never silently dropped or mutated.
2. **Epistemic separation**: Every surfaced number or finding carries an explicit classification:
   - `reported_fact` — directly reported in a filing record
   - `calculated_metric` — derived via deterministic math (unit scaling, margins, YoY changes)
   - `suspected_anomaly` — flagged for human investigation (`S1190` chronology, `S1239` unit mismatch, missing `FY 2020-21`)
   - `hypothetical_correction` — optional user-toggled simulation (`S1239` as crores)
3. **Decimal precision safety**: Currency scaling between `rupees`, `lakhs` ($10^5$), and `crores` ($10^7$) uses string digit-shifting (`scaleDecimalByPowerOfTen`) to avoid IEEE-754 floating-point drift.

---

## 2. Module Structure

```text
src/
├── domain/                    # Pure TypeScript business logic (React-free)
│   ├── types.ts               # Raw, normalized, epistemic, anomaly & summary types
│   ├── schema.ts              # Strict JSON parser & form-level validator
│   ├── dates.ts               # YYYY-MM-DD & DD/MM/YYYY calendar validation + FY parsing
│   ├── units.ts               # Exact decimal-shift scaling (rupees / lakhs / crores)
│   ├── duplicates.ts          # Duplicate ID grouping (prefers ISO date as canonical)
│   ├── revisions.ts           # Multi-filing Accounts resolution per FY + exact deltas
│   ├── financialYears.ts      # Continuous FY span & missing full/partial FY detection
│   ├── anomalies.ts           # Transparent severity/category rules (no health score)
│   ├── calculations.ts        # Series construction, safe YoY/margin, optional simulation
│   ├── formatters.ts          # Indian digit grouping (₹12,00,000) & date formatting
│   ├── pipeline.ts            # End-to-end orchestration (`processCompanyDataset`)
│   ├── queries.ts             # Sorting, filtering, O(1) issue map, inspector builder
│   ├── exports.ts             # RFC 4180 CSV generator with UTF-8 BOM
│   └── index.ts               # Domain barrel export
├── components/
│   ├── layout/                # `AppShell`, `CompanyIdentityHeader`, `SectionNav`
│   ├── states/                # `LoadingState`, `EmptyState`, `InvalidDataState`
│   ├── financial/             # Executive story, Recharts charts, observations, transparency
│   ├── intelligence/          # Timeline, Data Health Centre, Filing Ledger, Inspector drawer
│   ├── upload/                # `LoadCompanyModal` (drag-drop / file picker / JSON paste)
│   └── export/                # `PrintableCompanyReportModal`
└── styles/                    # Layered CSS (`tokens.css`, `global.css`, `financial-story.css`, `intelligence.css`, `print.css`)
```

---

## 3. Data Flow Pipeline

1. **Validate (`schema.ts`)**: Parses raw JSON text or objects; empty or malformed inputs halt before analysis and route to `EmptyState` or `InvalidDataState`.
2. **Parse & Normalize (`dates.ts`, `units.ts`)**: Converts valid dates into canonical ISO timestamps while preserving raw strings and normalizes `Accounts` figures into INR, lakhs, and crores.
3. **Resolve (`duplicates.ts`, `revisions.ts`)**: Marks non-canonical duplicates (`disposition: 'duplicate'`) and earlier FY statements (`disposition: 'superseded'`) with bidirectional links.
4. **Analyze (`financialYears.ts`, `anomalies.ts`, `calculations.ts`)**: Detects missing periods, chronology flags (`S1190`), and unit outliers (`S1239`), building both the default `financialSeries` and the separate `simulatedS1239Series`.
5. **Present & Export (`queries.ts`, `exports.ts`, `components/`)**: UI views consume `ProcessedCompanyDataset` via memoized selectors and `O(1)` issue maps, with lazy-loaded secondary tabs and modals (`React.lazy`) and Rollup `manualChunks` splitting `recharts` and `lucide-react`.
