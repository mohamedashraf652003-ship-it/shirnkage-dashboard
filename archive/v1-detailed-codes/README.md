# Warehouse Shrinkage Dashboard

This folder has two separate parts:

| Part | Open | Data |
|------|------|------|
| **Management presentation** (deck + demo dashboard) | `presentation\index.html` | Built-in **DEMO DATA – NOT ACTUAL COMPANY RESULTS**. No files needed. |
| **Real-data dashboard (MVP)** | `dashboard\index.html` | Your Odoo XLSX exports + `docs\code-master-template.csv` |

The two modes never mix. The demo cannot load real files, and the real-data dashboard never shows demo data.

## Presenting to management

1. Double-click **`presentation\index.html`** (Edge or Chrome). Press **F** for full screen.
2. Navigate with **→ / Space / Page Down** (next), **← / Page Up** (back), **Home / End**, **M** (slide list) or **D** (open the demo dashboard).
   The bar at the bottom has the same controls.
3. Slide 6 (operational examples): click a group (VEN, RCV, PUT, PCK, CYC, RET, INV) to show its illustrative Loss and Gain scenarios.
4. Slide 9 has a live, clickable preview of the dashboard. Click **Open the live demo dashboard** to show it full screen in a new tab.
5. In **`presentation\dashboard.html`** (the demo dashboard):
   - Switch **Weekly (Sat–Fri)** / **Monthly**.
   - Pick a period with the dropdown or the ‹ › buttons (or the ← → keys).
   - Click any point or bar in the trend charts to jump to that period.
   - Hover any chart for exact EGP values.
   - Use the tabs: Executive overview, Loss vs Gain, Operations & departments, Products & categories, Top 10 losses, Daily follow-up, RTV report, Pull Back report, Uncoded adjustments, Data quality.
   - **Real data mode ▸** (top right) opens the separate real-data dashboard. **◂ Management presentation** goes back to the deck.
6. To print or make a PDF of the deck, press Ctrl+P in the deck: each slide prints as one landscape page.

The 12 slides:

1. Title
2. Project overview
3. Why shrinkage codes
4. Seven operation groups
5. Code structure
6. Operational examples
7. Code Master governance
8. Shrinkage calculation (with a worked DEMO example)
9. Dashboard reporting
10. Expected benefits
11. Management approval required
12. Path to implementation

### What is demo and what is real in the presentation

- Every figure in the deck and the demo dashboard comes from a synthetic, fixed dataset (`presentation\demo-data.js`).
  The dataset covers 1 Sep – 30 Nov 2026 for a fictional kids-wear catalogue. Values are in EGP.
  It is labelled **DEMO DATA – NOT ACTUAL COMPANY RESULTS** on every screen (a permanent ribbon in the dashboard, and chips on the slides).
- The demo figures are calculated by the **same approved rules engine** as the real dashboard (`dashboard\engine.js`), so the demo behaves exactly as the real reports will.
  For example: Missing Cost is flagged and not substituted, missing snapshots mark a period incomplete, and uncoded lines, RTV and Pull Back are excluded from the rate.
- The demo deliberately includes data problems so the control views have something to show:
  - 2 missing snapshot days
  - a few Missing Cost lines
  - uncoded and unknown codes
  - a line with no date
  - missing categories
- **Example codes** are copied from the **draft** list `docs\03-code-master-draft.md`, which is still under owner review (Q7a).
  They are marked "Illustrative · draft · not approved" wherever they appear. They are **not** approved company codes.
  The demo keeps its own copy and does not read or change `docs\` or the real Code Master.
- No Shrinkage Rate target is shown (still pending).

---

# Real-data dashboard — MVP

An offline dashboard for the warehouse shrinkage process defined in
`docs/01-shrinkage-process.md` and `docs/02-code-master-proposal.md` (§6 = decisions log).
It implements **only owner-approved rules**. Pending items (H1, Q7a, Q8, A–D) are not guessed.

- **No install.** It is a plain HTML page. Open it in Microsoft Edge or Google Chrome (current versions).
- **No upload.** Files are read inside the browser on this computer. Nothing is sent anywhere.
- **No third-party libraries.** XLSX files are read by a small built-in reader (`dashboard/xlsx-reader.js`).

## How to run

1. Open `dashboard\index.html` (double-click it, or right-click → Open with → Edge/Chrome).
2. Load the three files:
   1. **Adjustment / move history**: the Odoo export (.xlsx)
   2. **Daily stock valuation snapshots**: the Odoo export (.xlsx)
   3. **Code Master**: `docs\code-master-template.csv`
3. Choose **Weekly (Sat–Fri)** or **Monthly**, pick a period, and use the tabs.

Every table has a **Download CSV** button.

### Try it with sample data

`sample_data\` holds **fake** placeholder-shaped files for trying the dashboard:

| File | What it is |
|------|-----------|
| `SAMPLE-move-history.xlsx` | Fake adjustment lines (28 days). Includes deliberate problems: missing cost, missing category, a missing date, no code, an unknown code, RTV and Pull Back lines |
| `SAMPLE-stock-snapshots.xlsx` | Fake daily stock values (one row per category per day). 2026-11-12 and 2026-11-19 are deliberately missing |
| `TEST-ONLY-code-master.csv` | **Test codes only** (all use sequence `99`, all described "TEST ONLY - not a shrinkage code"). One row is deliberately invalid. **Never copy these into `docs\code-master-template.csv`.** |

To recreate them: `powershell -ExecutionPolicy Bypass -File tools\make-sample-data.ps1`

The real `docs\code-master-template.csv` is **empty** (codes are under owner review, Q7a).
With it loaded, every adjustment shows as **Uncoded**, and Gross Loss / Gross Gain / Net / Rate are 0.
That is expected. A banner says so.

## How to map the Odoo columns (H1)

All column names live in **one file: `dashboard/config.js`**. The current names are **placeholders**.

When the real Odoo sample exports arrive:

1. Open each export in Excel and note the exact header text of each needed column.
2. In `dashboard/config.js`, replace each placeholder with that header text.
   Matching ignores upper/lower case and extra spaces.

   | Internal field | Meaning | Required? |
   |----------------|---------|-----------|
   | `moves.columns.date` | Date of the move | Yes |
   | `moves.columns.sku` | Product SKU / internal reference | Yes |
   | `moves.columns.category` | Product category | Yes |
   | `moves.columns.quantity` | Adjustment quantity | Yes |
   | `moves.columns.unitCost` | Unit cost **at the time of the move** (historical) | Yes |
   | `moves.columns.shrinkageCode` | Code ID, matched exactly against the Code Master | Yes |
   | `moves.columns.reference` | Move/document reference (display only) | No |
   | `moves.columns.product` | Product name (display only) | No |
   | `snapshots.columns.date` | Snapshot date | Yes |
   | `snapshots.columns.value` | Stock valuation amount | Yes |

3. Set `snapshots.rowsPerDate`:
   - `"sum"` if the export has one row per product or location per day.
   - `"single"` if it has exactly one total row per day.
4. Set `nonShrinkage.column` and the exact values that mean **RTV** and **Pull Back** (pending Q8).
5. If Odoo writes dates as text with slashes (e.g. `03/11/2026`), set `slashDateOrder` to `"DMY"` or `"MDY"`.
6. Set `mappingConfirmed: true` and reload the page.
7. Check the **Data quality** tab. It shows each mapped field as Found / NOT FOUND, plus every header found in the files.

A required column that is not found is **flagged** (red banner, and every line is flagged as missing that field).
No value is ever invented.

## What the dashboard calculates (approved rules only)

| Measure | Rule (source) |
|---------|---------------|
| Adjustment Cost | \|Adjustment Qty\| × Unit Cost at the time of the move (I). Missing unit cost → **"Missing Cost"**: flagged, no cost, no substitute. |
| Loss or Gain | From the Code Master **Adjustment Type** of the line's code only. |
| Gross Loss Cost / Gross Gain Value | Sum of costed lines under valid Loss / Gain codes. Always shown separately. |
| Net Adjustment Cost | Gross Loss Cost − Gross Gain Value (P2) |
| Average Stock Value | Arithmetic mean of the **available** daily snapshots inside the period (W3a). Weekly = that Sat–Fri week (W2). Monthly = that calendar month (W3b). |
| Shrinkage Rate | Net Adjustment Cost ÷ Average Stock Value × 100 (P3) |
| Completeness | Missing snapshot days are listed and the period is marked **INCOMPLETE**. The snapshot count (used / expected) is always shown (W3c). |

Views (weekly and monthly, W4):
- Summary
- Breakdowns: Operation Group, Shrinkage Code, Responsible Department, Loss vs Gain, Product/SKU, Product Category
- Top 10 Loss Products and Top 10 Loss Codes, by Gross Loss Cost
- Uncoded Adjustments
- Missing Cost
- Daily follow-up
- RTV report and Pull Back report (separate, never in the rate or the shrinkage views)
- All periods
- Data quality (mapping check, line flags, Code Master validation)

### Implementation choices confirmed with the owner while building the MVP

- **Uncoded lines:** no code, a code not in the Code Master, or an invalid Code Master row. They are **excluded** from Gross Loss/Gain/Net and the Rate, and shown in Uncoded Adjustments with their known cost.
- **Snapshot days expected:** every calendar day, unless weekdays are listed in `nonSnapshotWeekdays` in `config.js`. That list is empty until the owner confirms.
- **RTV / Pull Back recognition:** a configurable column plus values in `config.js`.
- **Tech:** a single offline HTML dashboard.

### Other behaviour to know

- Lines whose Code Master row has Status = `Inactive` are still counted (historical adjustments keep their code). They are noted in the Summary.
- The Code Master is validated against the approved structure:
  - the 9 fields
  - `PREFIX-LNN` / `PREFIX-GNN` IDs, where the prefix must match the Operation Group and L/G must match Adjustment Type
  - the 5 departments, Yes/No, Active/Inactive
  - unique IDs

  An invalid row is not used: its lines become Uncoded, with the reason given.
- Lines with no usable date or quantity cannot be placed in a period. They are listed in Data quality.
- Quantity sign is ignored (|Qty|). Direction comes only from the code's Adjustment Type.
- **No target / threshold line** is shown: question B ("(0,1)") is pending.

## Files

```
dashboard/index.html       the dashboard page (open this)
dashboard/config.js        column mapping + settings — the ONE place to edit for Odoo columns
dashboard/engine.js        calculations (approved rules only)
dashboard/app.js           screens and tables
dashboard/xlsx-reader.js   built-in XLSX/CSV reader
dashboard/styles.css       styling
docs/                      process, decisions log, Code Master template (not edited by the dashboard)
sample_data/               FAKE files for trying the dashboard
tools/make-sample-data.ps1 regenerates sample_data/
presentation/index.html    management presentation (deck)
presentation/dashboard.html presentation-mode dashboard on DEMO DATA
presentation/demo-data.js  the synthetic DEMO dataset + illustrative (draft, not approved) codes
presentation/*.js / *.css  deck, charts and styling (reuse dashboard/engine.js, read-only)
```

## Still pending (not implemented on purpose)

- **H1** – exact Odoo export files and columns. The mapping is placeholder until then.
- **Q7a** – approved shrinkage codes. The Code Master is empty.
- **Q8** – Non-Shrinkage list fields / short IDs. RTV/Pull Back recognition values are placeholders.
- **A–D** – unclear handwriting, including whether "(0,1)" is a 0.1% target. No target line.
- Which weekdays (if any) have no stock snapshot. `nonSnapshotWeekdays` is empty.
