# Warehouse Shrinkage Dashboard

This folder has these parts:

| Part | Open | Version | Data |
|------|------|---------|------|
| **Management presentation** (deck + demo dashboard) | `presentation\index.html` | **v2: 7 Reference Codes** (PROPOSED, pending management approval) | Built-in **DEMO DATA – NOT ACTUAL COMPANY RESULTS**. No files needed. |
| **Real-data dashboard** | `dashboard\index.html` | **v2: 7 Reference Codes** (PROPOSED, pending management approval) | Your Odoo XLSX exports + `docs\reference-master-template.csv` |
| **Archived v1** (frozen copy) | `archive\v1-detailed-codes\` | v1: detailed Loss/Gain codes, unchanged | Same as v1 |

Demo data and real data never mix. The demo cannot load real files, and the real-data dashboard never shows demo data.
Every logic and mapping change is recorded in [MIGRATION-CHANGELOG.md](MIGRATION-CHANGELOG.md).

## Presenting to management

1. Double-click **`presentation\index.html`** (Edge or Chrome). Press **F** for full screen.
2. Navigate with **→ / Space / Page Down** (next), **← / Page Up** (back), **Home / End**, **M** (slide list) or **D** (open the demo dashboard).
   The bar at the bottom has the same controls.
3. Slide 7 (operational examples): click a Reference Code to show when to assign it, with illustrative Loss and Gain scenarios.
4. Slide 10 has a live, clickable preview of the dashboard. Click **Open the live demo dashboard** to show it full screen in a new tab.
5. In **`presentation\dashboard.html`** (the demo dashboard):
   - Switch **Weekly (Sat–Fri)** / **Monthly**.
   - Pick a period with the dropdown or the ‹ › buttons (or the ← → keys).
   - Click any point or bar in the trend charts to jump to that period.
   - Hover any chart for exact EGP values.
   - Use the tabs:
     - Executive overview
     - Loss vs Gain
     - Loss & Gain by Reference Code (with reconciliation)
     - Products & categories
     - Top 10 Loss Products
     - Daily follow-up
     - RTV report
     - Pull Back report
     - Unclassified adjustments
     - Data quality
   - **Real data mode ▸** (top right) opens the separate real-data dashboard. **◂ Management presentation** goes back to the deck.
6. To print or make a PDF of the deck, press Ctrl+P in the deck: each slide prints as one landscape page.

The 13 slides (new or reworked slides for v2 are marked PROPOSED on screen):

1. Title
2. Project overview
3. Why every adjustment needs a reference
4. The 7 Reference Codes
5. How Odoo determines Loss and Gain
6. How users assign the reference
7. Operational examples by Reference Code
8. Reference Master governance
9. Shrinkage calculation (with a worked DEMO example)
10. How the dashboard analyses adjustments by reference
11. Expected benefits
12. Management approval required
13. Path to implementation

### What is demo and what is real in the presentation

- Every figure in the deck and the demo dashboard comes from a synthetic, fixed dataset (`presentation\demo-data.js`).
  - It covers 1 Sep – 30 Nov 2026 for a fictional kids-wear catalogue. Values are in EGP.
  - It is labelled **DEMO DATA – NOT ACTUAL COMPANY RESULTS** on every screen: a permanent ribbon in the dashboard, and chips on the slides.
- The demo uses **DEMO location names** (`DEMO-WH/…`, `DEMO-ADJ/Inventory adjustment`) and its own column names. They exist only in the demo, are not Odoo names, and are never used by the real-data dashboard.
- The demo figures are calculated by the **same rules engine** as the real dashboard (`dashboard\engine-v2.js`):
  - Loss / Gain comes from the locations, and RTV and Pull Back are separated first.
  - Lines with no valid reference still count, under "No valid reference".
  - Invalid quantities and unrecognised directions are excluded.
  - Missing Cost is never substituted, and missing snapshots mark a period incomplete.
- The demo deliberately includes data problems so the control views have something to show:
  - 2 missing snapshot days
  - blank and invalid references
  - internal transfers and ADJ → ADJ moves
  - zero and negative quantities
  - a few Missing Cost lines
  - missing categories
  - a line with no date
- The operational examples are **illustrative only**: DEMO, not approved company policy. The whole Reference Code system is marked **PROPOSED – pending management approval**.
- No Shrinkage Rate target is shown (still pending).

---

# Real-data dashboard — v2 (7 Reference Codes)

> **Status: the Reference Code system is PROPOSED and pending management approval.**
> The Odoo column mapping and location rules are **NOT SET** until real Odoo exports are checked (H1).

An offline dashboard for the warehouse shrinkage process.

- **No install.** It is a plain HTML page. Open it in Microsoft Edge or Google Chrome.
- **No upload.** Files are read inside the browser on this computer.
- **No third-party libraries.**

## How to run

1. Open `dashboard\index.html`.
2. Choose the **Mapping profile**:
   - **Real data – dashboard/config.js:** for real Odoo exports.
   - **TEST sample files – TEST-ONLY mapping:** only for the fake files in `sample_data\`.
3. Load the files:
   1. **Adjustment / move history:** the Odoo export (.xlsx) with the added **Operation Reference** column. See the Excel import below.
   2. **Daily stock valuation snapshots:** the Odoo export (.xlsx).
   3. **Reference Master:** `docs\reference-master-template.csv` (the official master; `templates\` holds the generated copy).
   4. Only in separate-file mode: an **RTV export** and a **Pull Back export**.
4. Choose **Weekly (Sat–Fri)** or **Monthly**, pick a period, and use the tabs:
   - Summary
   - Loss & Gain by Reference Code (with reconciliation)
   - Breakdowns
   - Top 10 Loss Products
   - Unclassified Adjustments
   - Missing Cost
   - Daily follow-up
   - RTV report
   - Pull Back report
   - All periods
   - Data quality

Every table has a **Download CSV** button.

> With the real profile, everything is NOT SET, so nothing can be classified or read yet. Banners and the Data quality tab show exactly what is missing. This is intentional: nothing is invented.

## How classification works

For each line, in this order:

| Step | Check | Result |
|------|-------|--------|
| 1 | Date missing or unreadable | Cannot be placed in a period; listed in Data quality only |
| 2 | RTV / Pull Back identifier matches | **RTV / Pull Back report only.** Never in the KPIs or any shrinkage view. A quantity ≤ 0 or Missing Cost is flagged in that report. |
| 3 | Quantity missing, non-numeric, zero or negative | **Unclassified – Invalid Quantity**, excluded from the KPIs |
| 4 | Source → Destination | Warehouse → ADJ = **Loss**; ADJ → Warehouse = **Gain**. Anything else is **Unclassified – Direction not recognised** and excluded from the KPIs. |
| 5 | Unit cost missing | **Missing Cost:** counted as a line, never in any cost KPI, never estimated |
| 6 | Operation Reference | Grouping only. Missing or invalid → **"No valid reference"**: still in the KPIs, listed in Unclassified for correction |

- **Operation Reference never decides Loss or Gain.** Neither does the quantity sign.
- **RTV / Pull Back values match strictly:** exact text after trimming leading and trailing spaces only. Different case or repeated internal spaces do **not** match.
- **A missing SKU or Category** never removes a valid line from the KPIs. It is shown under "⚠ Missing" and flagged in Data quality, and never filled in.
- **KPI formulas are unchanged:**
  - Gross Loss Cost = Σ cost of costed Loss lines
  - Gross Gain Value = Σ cost of costed Gain lines
  - Net Adjustment Cost = Gross Loss − Gross Gain
  - Shrinkage Rate = Net ÷ Average Stock Value × 100
- Average Stock Value, snapshot completeness, Sat–Fri weeks and calendar months are unchanged.
- **Reconciliation:**
  - Loss and Gain are reconciled separately. The 7 codes plus "No valid reference" must add up to Gross Loss and Gross Gain.
  - Line counts are shown apart from costs. Missing Cost lines are counted but kept out of the cost reconciliation.
  - A ✓ or ✗ status is shown in every period.
- **Reference Master validation:**
  - All 7 codes must exist exactly once, with a valid Status.
  - A missing, duplicated or invalid code raises a Master Validation error. The affected lines move to "No valid reference" and **stay in the KPIs**.
- **Inactive references** stay valid for history: they are counted, and their use is flagged in Data quality.
- **No target line** is shown (B pending).

## Excel import (adjustment file)

Use `templates\adjustment-import-template.xlsx`:

1. Paste the Odoo export, with its header row, into the **Adjustments** sheet next to the **Operation Reference** column. Column position does not matter: the dashboard finds columns by their header. The only requirement is a column headed exactly `Operation Reference`.
2. In the **Operation Reference** column, choose one of `VEN RCV PUT PCK CYC RET INV` for each line: the code of the operational process responsible (R3). Leave it blank if unknown; never guess (R3, R4).
3. Save and load it as file 1.

- The dropdown is **a convenience only.** The dashboard re-validates every value, including pasted ones.
- Valid values are exactly the 7 upper-case codes after trimming spaces. Anything else (`rcv`, `RCV-1`, `RTV`, blank) is flagged "No valid reference" and is never corrected automatically.

| Field | Source | Required |
|-------|--------|----------|
| Date, SKU, Product Category, Quantity, Unit Cost at time of move, **Source Location**, **Destination Location** | Odoo (headers **NOT SET**, H1) | Yes |
| Reference, Product name | Odoo (NOT SET) | No |
| **Operation Reference** | **User**, added column | Yes |
| RTV / Pull Back identifier | Odoo (NOT SET, H1 / Q8) | In column mode |

The daily stock valuation file is unchanged.

To rebuild the templates: `powershell -ExecutionPolicy Bypass -File tools\make-import-template.ps1`

## How to map Odoo (when the real exports arrive)

Everything is in **`dashboard/config.js`**:

1. `moves.columns.*` and `snapshots.columns.*`: copy each header exactly as Odoo exports it. Case and extra spaces are ignored.
2. `locations.warehouse` and `locations.adj`: add rules from the real location names, e.g. `{ match: "startsWith", text: "<warehouse prefix>" }` or `{ match: "exact", text: "<ADJ location>" }`.
   **Do not guess.** The Data quality tab lists every Source → Destination combination found and how it was classified.
3. `nonShrinkage`:
   - `mode: "column"`: set the column and the exact values for RTV and Pull Back.
   - `mode: "separateFiles"`: if Odoo gives RTV and Pull Back as separate exports.
4. `snapshots.rowsPerDate` (`"sum"` or `"single"`), and `slashDateOrder` if dates are text with slashes.
5. Record the change in `MIGRATION-CHANGELOG.md`, then set `mappingConfirmed: true`.
6. After management approval of the 7 codes, set `referenceSystemApproved: true`.

## Try it with sample data

Select the **TEST sample files** profile, then load:

| File | What it is |
|------|-----------|
| `sample_data\SAMPLE-move-history.xlsx` | Fake lines with TEST headers and TEST locations. They cover every rule: blank, lowercase and invalid references; `RTV` typed as a reference; Warehouse→Warehouse, ADJ→ADJ, unknown, missing and ambiguous locations; qty 0, negative and blank; Missing Cost (Loss and Gain); RTV with adjustment-like locations; Pull Back; an Inactive reference; a missing category; a missing date. |
| `sample_data\SAMPLE-stock-snapshots.xlsx` | Fake daily stock values. 2026-11-12 and 2026-11-19 are deliberately missing. |
| `sample_data\TEST-ONLY-reference-master.csv` | A valid TEST master (INV set to Inactive to test the history rule) |
| `sample_data\TEST-ONLY-reference-master-BROKEN.csv` | Deliberately broken: PUT missing, PCK duplicated, CYC invalid Status, an extra code ABC, an empty description |

To recreate them: `powershell -ExecutionPolicy Bypass -File tools\make-sample-data.ps1`

## Files

```
dashboard/index.html        real-data dashboard v2 (open this)
dashboard/config.js         REAL mapping — every Odoo value NOT SET until H1
dashboard/test-profile.js   TEST-ONLY mapping for sample_data/ (never for real data)
dashboard/engine-v2.js      v2 calculations (Reference Codes, location direction)
dashboard/app.js            screens and tables
dashboard/xlsx-reader.js    built-in XLSX/CSV reader
templates/                  adjustment import template + Reference Master template
sample_data/                FAKE files for the TEST profile
tools/                      generators for sample data and templates (xlsx-writer.ps1 shared)
presentation/               management deck + demo dashboard (v2, DEMO DATA)
archive/v1-detailed-codes/  frozen copy of v1 (dashboard incl. engine.js, presentation, samples)
docs/                       process, decisions log (§6 updated for v2: R1–R11), Reference Master; superseded v1 files kept and marked
MIGRATION-CHANGELOG.md      every v2 logic / mapping change
tests/engine-v2.test.html   automated engine checks (open in Edge/Chrome; in-memory TEST data, 48 checks)
```

## Still pending

- **H1:** real Odoo exports (headers, location names, unit cost source). Everything is NOT SET until then.
- **Q8:** the RTV / Pull Back identifier, or confirmation that they come as separate exports.
- **M1:** management approval of the 7 Reference Code system. **G1:** who maintains the Reference Master. **S1:** which weekdays have no snapshot.
- **B:** a Shrinkage Rate target. Also: which weekdays have no snapshot, and the unclear handwriting items **A, C, D**.
