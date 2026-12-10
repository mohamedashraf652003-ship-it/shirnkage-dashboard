# Shrinkage Code Master – Structure Proposal

> **⛔ PARTLY SUPERSEDED (2026-11-29).** The owner replaced the detailed Loss/Gain code structure with the
> **7 Reference Code system** (§0, decisions R1–R10). The new system is ✅ **owner-approved** and
> ⏳ **PROPOSED, pending management approval** (M1).
> Superseded sections (§1, §3, parts of §4 and §5) are **kept below for history** and marked ⛔ / ✏.
> Change details: `MIGRATION-CHANGELOG.md` (repo root).

Original status (v1): **Code Master structure APPROVED.** Only the codes themselves (Q7) and the Non-Shrinkage list fields (Q8) are ⏳ Pending.
This document defines the **structure** only.
**No actual shrinkage codes are defined here.** The owner provides or approves all codes.

---

## 0. Reference Code system (v2) ✅ Owner-approved 2026-11-29 · ⏳ PROPOSED, pending management approval (M1)

### 0a. The 7 Reference Codes (R1)

| Reference Code | Description |
|----------------|-------------|
| `VEN` | Vendors |
| `RCV` | Receiving |
| `PUT` | Putaway |
| `PCK` | Picking |
| `CYC` | Cycle Count |
| `RET` | Returns |
| `INV` | Inventory |

- These are operational references for classifying each stock adjustment. They are not Odoo-generated codes.
- There are **no separate Loss and Gain codes**. The `PREFIX-LNN` / `PREFIX-GNN` format is removed.
- Adding an 8th code needs a new decision.

### 0b. Reference Master (R5)

| # | Field | Rule |
|---|-------|------|
| 1 | **Reference Code** | Exactly one of the 7 codes. Unique. Never renamed or reused. |
| 2 | **Description** | The operation name. If empty, a warning is shown. |
| 3 | **Status** | `Active` or `Inactive` |

- No Adjustment Type, sequence number or Loss/Gain field.
- The file is `reference-master-template.csv` (7 rows, all Active).
- **Validation:** all 7 codes must exist exactly once with a valid Status.
  - A missing, duplicated or invalid code raises a **Master Validation error**.
  - A master problem **never removes** a direction-valid, quantity-valid adjustment from the KPIs. Its lines show under "No valid reference".
- **Governance:**
  - Never delete a code; retire it with Status = `Inactive`.
  - Never rename or reuse a code.
  - Inactive codes stay valid for historical adjustments and still count (R8).

### 0c. Loss / Gain and classification (R2, R3, R4, R6, R7, R9, R10)

The checks run in this order for each adjustment line:

1. **No usable date:** the line cannot be placed in a period. It is listed in Data Quality only.
2. **RTV / Pull Back** are identified first, from a configurable Odoo column and values, or from separate exports (R7). They go to their own reports only.
   Values are matched **strictly**: exact text after trimming leading and trailing spaces only. There is no lowercasing, no collapsing of internal spaces and no fuzzy matching (audit item 5, owner decision 29 Nov 2026).
3. **Quantity missing, zero or negative** → **Unclassified – Invalid Quantity**, excluded from the KPIs (R9).
4. **Direction:** Source = Warehouse and Destination = ADJ → **Loss**; Source = ADJ and Destination = Warehouse → **Gain**.
   Anything else → **Unclassified – Direction not recognised**, excluded from the KPIs (R2).
   Warehouse and ADJ are recognised by configurable location patterns. They stay **unconfirmed until H1** (R6).
5. **Missing unit cost:** "Missing Cost" (rule I). The line is counted in line counts but is never in any cost KPI, and no cost is estimated.
5a. **Missing SKU or Product Category:** this never removes an otherwise valid adjustment from the KPIs. The line is shown under the "⚠ Missing SKU" / "⚠ Missing Category" bucket and flagged in Data Quality. Missing values are never invented or filled in automatically (audit item 6, owner decision 29 Nov 2026).
6. **Operation Reference**, assigned by the user for each line and never guessed or auto-assigned (R3). It is used for **grouping only**.
   A missing or invalid value → **"No valid reference"**: the line still counts in the KPIs and is listed as Unclassified for correction (R4).

The **Operation Reference never decides Loss or Gain**, and neither does the quantity sign. Only the validated location direction does. The RTV / Pull Back exclusion comes first (R10).
The KPI formulas (P2, P3), Average Stock Value (W3a, W2, W3b), completeness (W3c), cost basis (I) and reporting periods are **unchanged**.

## 1. Code Master fields ⛔ SUPERSEDED by R5 (2026-11-29). Replaced by the 3-field Reference Master (§0b). Kept for history.

| # | Field | Type | Rules |
|---|-------|------|-------|
| 1 | **Code ID** | Text, unique | Format `PREFIX-LNN` or `PREFIX-GNN` (§3, Option A). The L/G letter must match Adjustment Type. Cannot be changed once created. A retired ID is never reused. |
| 2 | **Operation Group** | Fixed list | One of: Vendors, Picking, Receiving, Putaway, Cycle Count, Returns, Inventory |
| 3 | **Code Description** | Short text | One-line label for dropdowns and reports (suggested max ~60 characters) |
| 4 | **Detailed Explanation** | Long text | What situation the code represents |
| 5 | **How to Use This Code** | Long text | When to use it, when **not** to use it, any evidence or notes required |
| 6 | **Responsible Department** | Fixed list | Department accountable for adjustments under this code. One of the approved departments in §1a ✅ APPROVED (2026-11-29) |
| 7 | **Adjustment Type** | Fixed list | `Loss` or `Gain` |
| 8 | **Approval Required** | Fixed list | `Yes` or `No` only. No approver level is stored ✅ APPROVED (2026-11-29) |
| 9 | **Status** | Fixed list | `Active` or `Inactive` |

### 1a. Responsible Departments ✅ APPROVED (2026-11-29) · ⛔ No longer used in the master (R5). The list is kept for reference.

| # | Responsible Department |
|---|------------------------|
| 1 | Purchasing |
| 2 | Receiving |
| 3 | Warehouse Operations |
| 4 | Inventory Control |
| 5 | Returns |

Only these five values are allowed in the Responsible Department field.

### 1b. Project scope ✅ APPROVED (2026-11-29)

- The Shrinkage Analysis project covers the **warehouse only**.
- **Excluded:** all retail branches and Store Operations.
- There is **no branch-level shrinkage reporting** and **no branch responsibilities**.

## 2. Operation group prefixes ✅ APPROVED (2026-11-29) · Kept: these prefixes are now the 7 Reference Codes (R1)

| Group # | Operation Group | Prefix |
|---------|-----------------|--------|
| 1 | Vendors | `VEN` |
| 2 | Picking | `PCK` |
| 3 | Receiving | `RCV` |
| 4 | Putaway | `PUT` |
| 5 | Cycle Count | `CYC` |
| 6 | Returns | `RET` |
| 7 | Inventory | `INV` |

## 3. Code ID numbering scheme ⛔ SUPERSEDED by R1 (2026-11-29). No Loss/Gain codes and no sequence numbers. Kept for history.

**Decision (2026-11-29): Option A approved by owner.** Option B is rejected and kept below only for reference.

### Option A – Prefix + type + sequence ✅ APPROVED

```
PREFIX-LNN   (Loss codes)
PREFIX-GNN   (Gain codes)
```

| Part | Meaning |
|------|---------|
| `PREFIX` | Operation group (table in §2) |
| `L` / `G` | Loss / Gain. Must match the Adjustment Type field. |
| `NN` | 2-digit sequence within group and type: 01–99 |

Format only, not real codes: `RCV-L01`, `RCV-L02`, `RCV-G01`, `CYC-L01`.

- You can read the group and the loss/gain direction straight from the ID.
- There is room for 99 loss + 99 gain codes per group.

### Option B – Numeric group + range blocks ❌ REJECTED

```
SHR-<G><NNN>     G = group number 1–7
```

| Range | Meaning |
|-------|---------|
| `x001–x499` | Loss codes |
| `x500–x899` | Gain codes |
| `x900–x999` | Reserved |

Format only: `SHR-3001` (Receiving, loss), `SHR-3501` (Receiving, gain).

- Numeric IDs sort and filter easily in Excel or the ERP.
- The ID is harder to read without the Code Master next to it.

## 4. Rules for an editable Code Master ✅ APPROVED (all six rules) · ✏ AMENDED 2026-11-29 (see the notes on each rule)

1. **Add a code:** take the next free sequence number in the right group and type, fill in all 9 fields, and set Status = `Active`.
   ⛔ *Superseded by R1/R5: the 7 codes are fixed, and an 8th code needs a new decision.*
2. **Never delete a code.** Retire it with Status = `Inactive`. Historical adjustments keep their code. ✅ *Kept (R5, R8).*
3. **Never reuse or renumber a Code ID.** ✅ *Kept as "never rename or reuse a Reference Code" (R5).*
4. **Editing a code:** Description, Explanation, How to Use, Department and Approval can change. Group and Adjustment Type cannot. If those need to change, retire the code and create a new one.
   ⛔ *Superseded by R5: only Description and Status are editable.*
5. **Reports** count only codes in the Code Master. An adjustment with no code or an unknown code is flagged as **"Uncoded"**, never assigned a code silently.
   ✏ *Replaced by R2–R4: Loss/Gain comes from direction. A missing or invalid reference becomes "No valid reference", which counts in the KPIs and is flagged Unclassified. A reference is never assigned silently.*
6. **Storage:** one table (Excel/CSV) with one row per code. An empty template is in `code-master-template.csv`.
   ✏ *Now `reference-master-template.csv`, which has 7 rows. `code-master-template.csv` is kept, marked superseded.*

## 5. RTV and Pull Back – Non-Shrinkage Categories ✅ APPROVED (2026-11-29)

**Decision: Separate List.** RTV and Pull Back are stored in a separate **Non-Shrinkage Categories** list, **outside** the Shrinkage Code Master.

| Category | In Code Master? | In Shrinkage Rate? | Reporting |
|----------|-----------------|--------------------|-----------|
| RTV (Return to Vendor) | No | **No, excluded from all Shrinkage Rate calculations** | Its own separate report |
| Pull Back | No | **No, excluded from all Shrinkage Rate calculations** | Its own separate report |

Rules:
1. RTV and Pull Back are **not shrinkage codes**. They do not use the operation group prefixes or the `PREFIX-LNN` / `PREFIX-GNN` format.
   ✏ *2026-11-29: they are also **not Reference Codes**. They are identified from Odoo data before any shrinkage classification (R7, R10).*
2. The Code Master keeps **exactly the 9 approved fields** (§1). No "Include in Shrinkage Rate" field is added.
   ⛔ *Superseded by R5: the Reference Master has 3 fields. There is still no "Include in Shrinkage Rate" field.*
3. Every code in the Code Master counts toward the Shrinkage Rate. Nothing in the Non-Shrinkage Categories list counts toward it.
   ✏ *Amended by R2/R4: every direction-valid, quantity-valid adjustment counts, whatever its reference. Nothing in the Non-Shrinkage Categories list counts.*
4. Option 2 (keeping them inside the Code Master) is **rejected**.

⏳ PENDING: which fields the Non-Shrinkage Categories list needs, and whether it needs short IDs. See Q8.

## 6. Decisions log (whole project)

### Approved 2026-11-29: Reference Code system (v2) · ✅ Owner-approved – ⏳ Pending Management Approval (M1)

| # | Decision | Status |
|---|----------|--------|
| R1 | Use only 7 Reference Codes: VEN, RCV, PUT, PCK, CYC, RET, INV. No separate Loss and Gain codes; the `PREFIX-LNN` / `PREFIX-GNN` format is removed (§0a) | ✅ Owner-approved – ⏳ Pending Management Approval (M1) |
| R2 | Loss / Gain is decided automatically from the Odoo Source → Destination: Warehouse → ADJ = Loss; ADJ → Warehouse = Gain; any other combination = Unclassified (excluded from the KPIs, never guessed). Nobody enters Loss or Gain by hand | ✅ Owner-approved – ⏳ Pending Management Approval (M1) |
| R3 | The Operation Reference is a column added to the adjustment data and assigned by the user for each adjustment before import. It is not assumed to exist in Odoo, and it is never guessed or auto-assigned | ✅ Owner-approved – ⏳ Pending Management Approval (M1) |
| R4 (1A) | A direction-valid, quantity-valid adjustment with a missing or invalid reference **counts in the KPIs**. It is shown separately as "No valid reference" and flagged as Unclassified for correction. Reference Master problems never remove such lines from the KPIs | ✅ Owner-approved – ⏳ Pending Management Approval (M1) |
| R5 (2A) | Reference Master fields: Reference Code, Description, Status (Active/Inactive). No Adjustment Type, sequence or Loss/Gain field. The dashboard validates that all 7 codes exist exactly once (§0b) | ✅ Owner-approved – ⏳ Pending Management Approval (M1) |
| R6 (3A) | Warehouse and ADJ locations are recognised by configurable text patterns, which stay **placeholders / unconfirmed** until real Odoo exports are validated (H1). Odoo column names or location patterns are never invented | ✅ Owner-approved – ⏳ Pending Management Approval (M1) · ✏ Locations confirmed by L2 / L3 (2026-12-10) |
| R7 (4A) | RTV and Pull Back are identified from a configurable Odoo column and its values. If the real exports show they are separate files, separate exports are used instead. Values are matched exactly after trimming leading and trailing spaces only (audit item 5, 29 Nov 2026) | ✅ Owner-approved – ⏳ Pending Management Approval (M1) |
| R8 (5A) | Inactive Reference Codes stay valid for historical adjustments and still count in the KPIs. Their use is flagged in Data Quality | ✅ Owner-approved – ⏳ Pending Management Approval (M1) |
| R9 (6B) | A negative, zero or missing quantity → Unclassified (Invalid Quantity), excluded from the KPIs until reviewed. A Missing Cost line stays in line counts but is never in any cost KPI | ✅ Owner-approved – ⏳ Pending Management Approval (M1) |
| R10 | The Operation Reference never decides Loss or Gain. Only the validated location direction does, and the quantity sign never does. The RTV / Pull Back exclusion comes before shrinkage classification. Loss and Gain are reconciled separately: the 7 codes plus "No valid reference" equal Gross Loss Cost and Gross Gain Value | ✅ Owner-approved – ⏳ Pending Management Approval (M1) |
| R11 | Breakdowns and views (weekly and monthly): Reference Code (Loss by Reference Code, Gain by Reference Code), Loss vs Gain, Product / SKU, Product Category; Top 10 Loss Products; Unclassified Adjustments; Missing Cost; Daily follow-up; RTV and Pull Back reports; Data Quality. Replaces: Top 10 Loss Codes → Loss by Reference Code; Shrinkage Code breakdown → Reference Code breakdown; Uncoded → Unclassified Adjustments. *Drafted by Claude from owner-approved requests. R11 only documents the agreed reporting structure; it introduces no new KPI or calculation rule.* | ✅ Owner-approved (confirmed 29 Nov 2026) – ⏳ Pending Management Approval (M1) |

### Approved

Entries marked ⛔ or ✏ were changed on 2026-11-29 by the Reference Code decisions above. Their original text is kept.

| # | Decision | Status |
|---|----------|--------|
| Q1 | Code numbering: Option A, `PREFIX-LNN` and `PREFIX-GNN` | ⛔ Superseded by R1 (2026-11-29) |
| Q2 | Group prefixes as in §2 | ✅ Approved. Kept as the 7 Reference Codes (R1) |
| Q3 | RTV and Pull Back: a separate Non-Shrinkage Categories list with separate reports, excluded from the Shrinkage Rate (§5) | ✅ Approved. Unchanged; identified first (R7, R10) |
| Q4 | Approval Required: Yes/No only | ⛔ Superseded by R5 (field removed) |
| Q5 | Responsible Departments: the five in §1a | ⛔ No longer used in the master (R5). The list is kept for reference |
| Q6 | Code Master edit rules: all six rules in §4 | ✏ Amended by R1/R5/R2–R4: rules 1 and 4 superseded, rule 5 replaced, rule 6 renamed file; rules 2 and 3 kept (see §4) |
| P1 | Project scope: warehouse only; retail branches and Store Operations excluded (§1b) | ✅ Approved |
| P2 | Net Adjustment Cost = Gross Loss Cost − Gross Gain Value | ✅ Approved |
| P3 | Shrinkage Rate = Net Adjustment Cost / Average Stock Value × 100 | ✅ Approved |
| P4 | Stock valuation: Average Stock Value | ✅ Approved |
| P5 | Week definition: Saturday–Friday | ✅ Approved |
| P6 | Code Master has exactly the 9 approved fields | ⛔ Superseded by R5 (2026-11-29) |
| P7 | Operation groups: Vendors, Picking, Receiving, Putaway, Cycle Count, Returns, Inventory | ✅ Approved. Kept: they are the 7 Reference Codes (R1) |
| W3a | Average Stock Value = arithmetic average of the available daily stock valuation snapshots in the reporting period | ✅ Approved |
| W2 | Weekly Average Stock Value: daily snapshots inside that specific Saturday–Friday week, not the monthly average | ✅ Approved |
| W3b | Monthly Average Stock Value: daily snapshots inside that specific calendar month | ✅ Approved |
| W3c | Data completeness: never invent or estimate missing daily values; flag missing snapshots and incomplete periods; show the number of snapshots used | ✅ Approved |
| I | Cost basis: Adjustment Cost = Adjustment Qty × Unit Cost at the time of the move. Historical unit cost is kept; later cost updates never recalculate history; a missing cost is flagged "Missing Cost"; no automatic standard/average cost substitution; Gross Loss Cost and Gross Gain Value stay separately reportable | ✅ Approved |
| H | Data source: Odoo, exported as XLSX | ✅ Approved · ✏ Amended by L1 (2026-12-10): read live from Odoo instead of XLSX exports |
| Q7 | Code authoring: Claude drafts candidate codes and the owner reviews them. Drafts are in `03-code-master-draft.md` and only enter the Code Master after owner approval | ⛔ Superseded by R1 (2026-11-29). The draft file is kept, marked superseded |
| W4 | Weekly and monthly breakdowns: Operation Group, Shrinkage Code, Responsible Department, Loss vs Gain, Product / SKU, Product Category. Views: Top 10 Loss Products and Top 10 Loss Codes (by Gross Loss Cost), Uncoded Adjustments. Gross Loss, Gross Gain and Net kept as separate measures; RTV / Pull Back never mixed in; missing fields flagged, never invented | ✏ Amended by R11 (breakdowns and views). Separate measures, RTV / Pull Back exclusion and "flag, never invent" are unchanged |

### Implementation choices made while building the dashboard (2026-11-29)

| # | Choice | Status |
|---|--------|--------|
| T1 | Dashboard technology: a single offline HTML dashboard (no install, files read locally) | ✅ Owner-approved · ✏ Amended by L1 (2026-12-10): the dashboard is now a hosted page fed live from Odoo; still plain HTML/JS, no third-party browser libraries |
| T2 | Uncoded lines excluded from Gross Loss / Gain / Net and the Rate (v1 MVP) | ⛔ Superseded by R4 |
| T3 | Missing snapshots: a snapshot is expected every calendar day, unless the weekdays without one are listed in configuration (that list stays empty until S1 is decided) | ✅ Owner-approved |
| T4 | RTV / Pull Back recognised by a configurable column and values (v1 MVP) | ✅ Owner-approved. Kept as R7 |
| T5 | Management presentation and demo dashboard use clearly labelled DEMO DATA, kept separate from real data | ✅ Owner-approved · ✏ Amended 2026-12-10 (owner request): the presentation, the demo data and the upload dashboard were removed (archived in `archive/v2-demo-and-upload-2026-12-10/`). Only real data is shown, so demo and real data still never mix |

### Approved 2026-12-10: Live Odoo dashboard (owner decisions)

| # | Decision | Status |
|---|----------|--------|
| L1 | Remove the presentation and the upload (real-time file) dashboard. The demo dashboard becomes the live dashboard, reading Odoo (database `ninoskids18`) **read-only** through a Vercel Function that holds an Odoo API key in Vercel environment variables. The browser never sees the key. Engine `engine-v2.js` and every KPI and classification rule are unchanged | ✅ Owner-approved |
| L2 | Warehouse = Odoo warehouse **MDC** only (id 30): every internal location of that warehouse | ✅ Owner-approved |
| L3 | ADJ = the Odoo location **"Virtual Locations/Inventory adjustment"** only (id 14). MDC → ADJ = Loss, ADJ → MDC = Gain (R2 unchanged) | ✅ Owner-approved |
| L4 | Odoo holds no 7-code Operation Reference (its reasons are free text). Until it is decided, every line is reported under **"No valid reference"**; nothing is guessed or auto-assigned (R3, R4) | ✅ Owner-approved |
| L5 | Daily MDC stock-value snapshot recorded every evening from 2026-12-10 on (Vercel Cron → private Vercel Blob store). Earlier days are never back-filled or estimated (W3c); periods before enough snapshots exist show as incomplete | ✅ Owner-approved |

Data used from Odoo (read on 2026-12-10, answers part of H1): `stock.move` (state done; date, reference, product, quantity, source, destination); unit cost at the time of the move = |Σ value| ÷ |Σ quantity| of the move's `stock.valuation.layer` records (decision I; no layer → Missing Cost); `product.product` (internal reference = SKU, name, category); snapshot value = Σ `stock.quant.value` of MDC internal locations.

### Pending

| # | Question | Status |
|---|----------|--------|
| M1 | **Management approval** of the 7 Reference Code system, automatic Loss / Gain from locations, and the Operation Reference mandate (R1–R3) | ⏳ Pending |
| Q7a | Owner review of the draft codes in `03-code-master-draft.md` (approve / edit / reject each code) | ⛔ Closed, superseded by R1 (2026-11-29): no longer needed |
| Q8 | Non-Shrinkage Categories list: which fields does it need, and should RTV / Pull Back have short IDs? **Also needed:** the Odoo column and values that identify RTV and Pull Back, or confirmation that they are separate exports (R7). *2026-12-10:* in Odoo, RTV and Pull Back moves are transfers that do not pass through the ADJ location, so the live dashboard shows them as NOT SET until this is answered | ⏳ Pending |
| H1 | ✏ Partly answered by L1–L3 (2026-12-10): live Odoo models and MDC / ADJ locations are set; the original text follows. Exact Odoo export files and columns: the adjustment/move history and the daily stock valuation snapshots (a sample XLSX of each is needed). **Also needed:** the Source and Destination location columns, the exact location names for Warehouse and ADJ (R6), and where the unit cost at the time of the move comes from | ⏳ Pending |
| G1 | Who maintains the Reference Master and approves status changes | ⏳ Pending |
| S1 | Which weekdays, if any, have no daily stock snapshot | ⏳ Pending |
| B | Is "(0,1)" in the notes a 0.1% target or threshold? | ⏳ Pending |
| A | What does "→ (1) Senior" in the notes mean? | ⏳ Pending |
| C | What is the illegible third item "(3)" next to RTV / Pull Back? | ⏳ Pending |
| D | What does the cut-off "To … rate" line say? | ⏳ Pending |
