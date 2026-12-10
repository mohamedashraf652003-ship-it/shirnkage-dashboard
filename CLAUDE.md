# CLAUDE.md — Warehouse Shrinkage Dashboard

Read this file before any work in this folder. The source of truth for every decision is the
decisions log in `docs/02-code-master-proposal.md` §6. If this file and that log disagree, the log wins:
report the difference, and don't fix it silently.

---

## 1. Project objectives and scope (warehouse only)

- **Objective:** measure and follow up warehouse stock shrinkage from Odoo adjustment data. Every
  adjustment is classified as Loss or Gain, grouped by Reference Code, and reported weekly and monthly.
- **Deliverables:**
  - an offline real-data dashboard (`dashboard/`)
  - a management presentation and demo dashboard (`presentation/`) that use DEMO DATA only
- **Scope (P1, approved):** the **warehouse only**. All retail branches and Store Operations are excluded.
  There is no branch-level reporting and there are no branch responsibilities.
- **Data source (H, approved):** Odoo, exported as XLSX.
- **Technology (T1, approved):** plain offline HTML/JS. No install, no upload, no third-party libraries.
  It opens from `file://` in Edge or Chrome.
- **Demo data and real data never mix (T5):**
  - The demo is labelled **DEMO DATA – NOT ACTUAL COMPANY RESULTS** on every screen.
  - The real dashboard never shows demo data.

## 2. Shrinkage calculation rules and KPI definitions

### KPIs (approved: P2, P3, P4, I)

| KPI | Definition |
|-----|-----------|
| Adjustment Cost | Adjustment Qty × Unit Cost **at the time of the move** (I) |
| Gross Loss Cost | Σ cost of costed Loss lines |
| Gross Gain Value | Σ cost of costed Gain lines |
| Net Adjustment Cost | Gross Loss Cost − Gross Gain Value (P2) |
| Shrinkage Rate | Net Adjustment Cost ÷ Average Stock Value × 100 (P3) |
| Average Stock Value | Arithmetic average of the **available** daily stock valuation snapshots in the period (P4, W3a) |

- **Weekly** average: the snapshots inside that Saturday–Friday week (W2, P5).
- **Monthly** average: the snapshots inside that calendar month (W3b).
- **Completeness (W3c):** missing snapshots are never invented or estimated. Flag them, mark the period
  incomplete, and show the number of snapshots used.
- **Cost basis (I):** historical unit cost is kept, and later cost updates never recalculate history.
  A missing cost becomes **Missing Cost**: the line is counted, but it is never in any cost KPI, and no
  standard or average cost is substituted.
- Gross Loss, Gross Gain and Net are always reported as separate measures.
- No Shrinkage Rate target is shown (B is pending).

### Classification order (R2–R10), for each line

1. No usable date: listed in Data Quality only.
2. **RTV / Pull Back first (R7, R10, Q3):** these go to their own reports only and are **never** in the
   KPIs or any shrinkage view. Values match strictly: exact text after trimming leading and trailing
   spaces only.
3. Quantity missing, zero or negative: **Unclassified – Invalid Quantity**, excluded from the KPIs (R9).
4. **Direction (R2):**
   - Warehouse → ADJ = **Loss**
   - ADJ → Warehouse = **Gain**
   - anything else = **Unclassified – Direction not recognised**, excluded from the KPIs.
5. Missing unit cost: **Missing Cost** (see above).
5a. A missing SKU or Category never removes a valid line from the KPIs. It shows under "⚠ Missing",
    is flagged in Data Quality, and is never filled in.
6. **Operation Reference (R3, R4):** grouping only. A missing or invalid value becomes
   **"No valid reference"**: the line still counts in the KPIs and is listed in Unclassified for correction.

- The Operation Reference **never** decides Loss or Gain, and neither does the quantity sign (R10).
- **Reconciliation (R10):** Loss and Gain are reconciled separately. The 7 codes plus "No valid reference"
  must equal Gross Loss Cost and Gross Gain Value. Missing Cost lines are counted but kept out of the cost
  reconciliation.

## 3. The 7 Reference Codes (R1)

**Status:** ✅ owner-approved · ⏳ **PROPOSED, pending management approval (M1)**. Always label them this way.

| Code | Description |
|------|-------------|
| `VEN` | Vendors |
| `RCV` | Receiving |
| `PUT` | Putaway |
| `PCK` | Picking |
| `CYC` | Cycle Count |
| `RET` | Returns |
| `INV` | Inventory |

- There are no separate Loss and Gain codes, and the `PREFIX-LNN` / `PREFIX-GNN` format is removed.
- An 8th code needs a new decision.
- RTV and Pull Back are **not** Reference Codes. They are Non-Shrinkage Categories, kept in a separate list.
- **Reference Master (R5):** exactly 3 fields: Reference Code, Description, Status (`Active` / `Inactive`).
  - All 7 codes must exist exactly once. A problem raises a Master Validation error, and the affected lines
    stay in the KPIs under "No valid reference".
  - Never delete a code: retire it with `Inactive`. Never rename or reuse a code.
  - Inactive codes still count for history, and their use is flagged in Data Quality (R8).
- Users assign the reference per line before import. It is never guessed or auto-assigned (R3).
  Valid values are the 7 upper-case codes after trimming. Anything else is never auto-corrected.

## 4. Key project files and their purposes

| Path | Purpose |
|------|---------|
| `dashboard/index.html` | Real-data dashboard v2 (open this) |
| `dashboard/engine-v2.js` | v2 calculation engine. The demo uses it too |
| `dashboard/config.js` | REAL Odoo mapping. Every Odoo value stays **NOT SET** until H1 |
| `dashboard/test-profile.js` | TEST-ONLY mapping for `sample_data/`. Never use it for real data |
| `dashboard/app.js`, `styles.css`, `xlsx-reader.js` | Screens and tables, styling, built-in XLSX/CSV reader |
| `presentation/index.html` | 13-slide management deck (DEMO DATA) |
| `presentation/dashboard.html`, `demo-dashboard.js`, `demo-data.js` | Demo dashboard and its fixed synthetic dataset |
| `docs/01-shrinkage-process.md` | Process description |
| `docs/02-code-master-proposal.md` | **Decisions log (§6): the source of truth** |
| `docs/03-code-master-draft.md` | Superseded v1 draft codes, kept for history |
| `docs/reference-master-template.csv` | Official Reference Master (7 rows, Active) |
| `templates/` | Adjustment import template (.xlsx) and Reference Master copy |
| `sample_data/` | FAKE TEST files, including a deliberately BROKEN master |
| `tools/` | PowerShell generators for samples and templates (`xlsx-writer.ps1` is shared) |
| `tests/engine-v2.test.html` | Automated engine checks (48), run from `file://` |
| `MIGRATION-CHANGELOG.md` | Record of every logic, mapping or template change, with its date |
| `archive/` | Frozen copies: `v1-detailed-codes/`, `v2-english-only/`, `claude-md/` |

## 5. Approved decisions and pending items

**Approved (see docs/02 §6 for the full wording):**
- P1–P5, P7, W2, W3a–W3c, I, H, Q2, Q3, T1, T3–T5
- R1–R11: owner-approved, pending M1

Superseded items (Q1, Q4, P6, Q7, T2) are kept in the log for history. Never treat them as current, and
never reopen an approved item as Pending.

**Pending (do not implement or assume any answer):**

| # | Item |
|---|------|
| M1 | Management approval of the 7 Reference Code system, automatic Loss / Gain from locations, and the Operation Reference mandate |
| H1 | Real Odoo exports: column headers, Source / Destination columns, Warehouse / ADJ location names, unit cost source |
| Q8 | RTV / Pull Back identifier (column and values, or separate exports); fields of the Non-Shrinkage list |
| G1 | Who maintains the Reference Master and approves status changes |
| S1 | Which weekdays, if any, have no daily snapshot |
| B | Whether "(0,1)" in the notes is a 0.1% target or threshold |
| A, C, D | Unclear handwritten items |

## 6. Rules against changing business logic, formulas or figures without approval

- **Never invent** business rules, codes, Odoo column names, location names, targets or thresholds.
  Propose them, get the owner's approval, and only then implement.
- **Never change** a KPI formula, classification rule, the Reference Code list or the Reference Master
  fields without an explicit owner decision recorded in docs/02 §6.
- **Never estimate or fill in** missing data (snapshots, costs, SKUs, categories, references).
  Flag the gap instead.
- Don't add new KPIs, percentages, judgement labels ("within control", etc.) or usage rules. Earlier
  audits removed these as unapproved additions.
- Keep anything unconfirmed as `NOT SET` / `null` in `config.js`, and as open questions in `docs/`.
- If a request would conflict with an approved decision, stop and ask. Don't work around it.
- Don't start new dashboard or presentation work unless the owner explicitly asks for it.

## 7. Archiving, testing and validating changes before implementation

**Before a change:**
1. Confirm the change is approved and identify the decision it relies on.
2. Archive the files it touches: copy them into `archive/<version-or-topic>/`. Archived copies are frozen,
   so never edit them.
3. Record the demo baseline figures to compare against. Current baseline: Sep 2026 Gross Loss EGP 146,205,
   Gross Gain EGP 39,510, Rate 0.222%.

**After a change:**
1. Run `tests/engine-v2.test.html` in Edge or Chrome from `file://`: all checks must pass (currently 48 / 48).
2. Check that reconciliation passes in every weekly and monthly period, and that the weekly sums equal
   the monthly sums.
3. Check that figures outside the scope of the change are unchanged (compare with the baseline).
4. Check that every page renders from `file://` with no errors and no NaN, and that the DEMO and PROPOSED
   labels are still present.
5. Record the change in `MIGRATION-CHANGELOG.md` with the date, the decision it relies on, the files
   touched and what was verified.
6. Superseded text in `docs/` is **marked, never deleted** (⛔ superseded, ✏ amended).
