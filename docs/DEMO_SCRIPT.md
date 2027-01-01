# FileSure — A Company's Story: 3–5 Minute Demonstration Script

**Target Duration**: ~4 minutes  
**Precondition**: Application running at `http://localhost:5173` (`npm run dev`) or deployed static URL, starting on the bundled `Tarangini Packaging Private Limited` dataset (`filings.json`).

---

## 1. Company Overview (0:00 – 0:45)

- **Show**: The Company Identity Header and **Section 1 — Executive Company Story**.
- **Talking Points**:
  - Point out the immediate 60-second summary: *Tarangini Packaging Private Limited*, incorporated **11 Jul 2016** (`₹1,00,000` initial capital, `₹46,00,000` total equity raised), latest reported period **FY 2024-25** (`S1266`, `₹11.25 Cr` revenue, `₹1.02 Cr` profit, `9.1%` net margin).
  - Highlight the **Data Quality Findings (7)** strip in the header (`3 High`, `1 Medium`, `2 Low`, `1 Info`, `3 to investigate`)—emphasizing that FileSure avoids inventing opaque "health scores."
  - Point out the three-part narrative clearly separating **Reported Facts**, **Calculated Observations**, and **Uncertainties & Anomalies**.

---

## 2. Financial Performance (0:45 – 1:35)

- **Show**: **Section 2 — Financial Performance** chart.
- **Actions & Talking Points**:
  - Hover over `FY 2016-17` and `FY 2019-20` to show crimson loss bars dipping below `₹0`, then point to the **Missing FY 2020-21** shaded band—explaining that missing periods are preserved as real gaps rather than interpolated.
  - Point to `FY 2021-22` (`S1171 Revised`, superseding `S1166`).
  - Toggle **Lakhs (`₹ L`) ↔ Crores (`₹ Cr`)** to demonstrate scale switching without mutating raw data.
  - Point out the amber `FY 2023-24` (`S1239`) bar kept at its reported **`8.91 lakhs`** default, then click **Simulate S1239 as crores (`8.91 Cr`)** to show how FileSure isolates hypothetical corrections (`violet` bar + `Hypothetical Simulation Active` badge), then reset back to reported defaults.

---

## 3. Profitability Analysis (1:35 – 2:00)

- **Show**: **Section 3 — Profitability & Net Margin (%)** and **Section 4 / 5** briefly.
- **Actions & Talking Points**:
  - Show how margins swung from `-16.85%` (`2016-17`) to positive (`4.25%`–`8.48%`), dipped to `-11.4%` (`2019-20`), and stabilized at `7.22%`–`9.1%` (`2021-22`–`2024-25`).
  - Note the analytical insight on `S1239`: its `8.64%` margin stays invariant across lakhs or crores because both numerator and denominator share the same unit.
  - Click **Show Margin Table** briefly to show the accessible tabular alternative.

---

## 4. Company Timeline (2:00 – 2:35)

- **Show**: Click **Company Story** in the primary navigation bar.
- **Actions & Talking Points**:
  - Walk through the chronological rail from Incorporation (`S1001`, `11 Jul 2016`) through share allotments, director changes (`Arvind Rao` leaving, `Farah Khan` joining), and accounts filings.
  - Highlight **`S1190` (`30 Jun 2019`, Loan repaid)** appearing before **`S1102` (`20 Jan 2020`, Loan registered)**, flagged for investigation rather than auto-rejected as invalid.
  - Expand **Details** on `S1190` and toggle **Filing ID Sequence** ↔ **Filed Date (Oldest → Newest)**.

---

## 5. Data Health Centre (2:35 – 3:05)

- **Show**: Click **Data Quality** in the primary navigation bar.
- **Actions & Talking Points**:
  - Show the 5-tier severity organizer (`Critical 0`, `High 3`, `Medium 1`, `Low 2`, `Informational 1`).
  - Filter by **High** severity or **Chronology** category to show each issue's original reported values, why it matters, confirmed vs. suspected status, and suggested investigation—noting that the five `Accounts`-only years missing Annual returns are disclosed as dataset gaps, not legal non-compliance.

---

## 6. Filing Inspector (3:05 – 3:40)

- **Show**: Click **`S1190`** (or navigate to **Filing Inspector** ledger and filter/inspect `S1081`, `S1171`, `S1239`).
- **Actions & Talking Points**:
  - In **Filing Ledger**, filter or search `S1081` to show both preserved records (`29/10/2019` duplicate copy and `2019-10-29` ISO canonical).
  - Open **Inspect** on `S1081` (showing the Duplicate Group switcher), `S1171` (showing the FY `2021-22` revision delta: `+₹10,00,000` revenue, `-₹1,70,000` profit), and `S1239` (showing raw JSON + reported vs. optional crores simulation).

---

## 7. Uploading Another Company's JSON (3:40 – 4:10)

- **Show**: Click **Load Company Data** in the top utility bar.
- **Actions & Talking Points**:
  - Paste or upload an invalid payload briefly to demonstrate graceful schema validation (`role="alert"` diagnostics without crashing).
  - Load a valid custom company JSON file and show the entire dashboard—identity header, charts, timeline, data health, and ledger—update dynamically.
  - Click **Reset Sample** to restore `Tarangini Packaging Private Limited`.

---

## 8. Exporting the Report (4:10 – 4:30)

- **Show**: Top utility bar **Export CSV** and **Company Report**.
- **Actions & Talking Points**:
  - Click **Export CSV** to download the complete RFC 4180 ledger (preserving duplicate, superseded, normalized INR, and anomaly columns).
  - Click **Company Report** to open the Print & PDF-ready executive dossier, noting the explicit missing-year and `S1239` disclosures, and click **Print / Save PDF**.
