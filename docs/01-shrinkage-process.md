# Shrinkage Analysis Process

Status: **PARTLY APPROVED**. Approved items are marked ✅; unresolved items are marked ⏳ Pending.
Source: handwritten notes in `docs/` (two images, 2026-11-29) and owner decisions recorded since then.
Rule: nothing in this project may add business rules or shrinkage codes that the owner has not confirmed.
The full decisions log is in `02-code-master-proposal.md` §6.

> **Updated 2026-11-29: 7 Reference Code system (R1–R11).** Status: ✅ Owner-approved – ⏳ Pending Management Approval (M1).
> Detailed Loss/Gain shrinkage codes are replaced by 7 Reference Codes, and Loss / Gain now comes from the Odoo locations.
> The KPI formulas, Average Stock Value, the snapshot and cost rules, and the reporting periods are **unchanged**.
> Superseded text is kept and marked ⛔ / ✏.

## Scope ✅ APPROVED

- **Warehouse only.**
- **Excluded:** all retail branches and Store Operations.
- There is no branch-level shrinkage reporting and there are no branch responsibilities.

---

## 1. Process steps

| Step | Description | Status |
|------|-------------|--------|
| 1 | Pull the **move history for adjustments** from **Odoo** (XLSX export) | ✅ Approved. Columns ⏳ Pending (H1), now including the Source and Destination locations |
| 1a | The user assigns one of the **7 Reference Codes** to each adjustment, in an added **Operation Reference** column, before import. It is never guessed (R3) | ✅ Owner-approved – ⏳ Pending Management Approval (M1) |
| 1b | RTV and Pull Back are identified first and sent to their own reports (R7, R10) | ✅ Owner-approved – ⏳ Pending Management Approval (M1) |
| 2 | Cost each adjustment line: **Adjustment Quantity × Unit Cost at the time of the move** (§2b) | ✅ Approved |
| 2a | Classify each line as **Loss** (Warehouse → ADJ) or **Gain** (ADJ → Warehouse) from the Odoo locations. Anything else, or a quantity ≤ 0, is **Unclassified** and excluded (R2, R9) | ✅ Owner-approved – ⏳ Pending Management Approval (M1) |
| 3 | Split the costed lines into **Gross Loss Cost** and **Gross Gain Value**, then calculate **Net Adjustment Cost** (§2) | ✅ Approved. The split now comes from direction (R2) |
| 4 | Calculate **Average Stock Value** for the period from daily snapshots (§2a) | ✅ Approved |
| 5 | Calculate the **Shrinkage Rate KPI** (§2) | ✅ Approved |
| 6 | Compare the rate to a target. The notes show "(0,1)", possibly 0.1% | ⏳ Pending (B) |
| 7 | **Daily follow-up**; **Weekly** (Saturday–Friday) and **Monthly** reporting | ✅ Approved |
| 8 | ~~Classify every adjustment with a **Shrinkage Code** from the Code Master~~ | ⛔ Superseded by R1 / R3 (2026-11-29). Replaced by step 1a (Reference Code) and step 2a (direction) |

## 2. KPI formulas ✅ APPROVED

```
Net Adjustment Cost = Gross Loss Cost − Gross Gain Value

Shrinkage Rate (%)  = Net Adjustment Cost / Average Stock Value × 100
```

- **Gross Loss Cost:** total cost of **Loss** adjustments, i.e. Source = Warehouse and Destination = ADJ (R2).
  ~~total cost of adjustments under Loss codes (`PREFIX-LNN`)~~ ⛔ superseded 2026-11-29
- **Gross Gain Value:** total cost of **Gain** adjustments, i.e. Source = ADJ and Destination = Warehouse (R2).
  ~~total value of adjustments under Gain codes (`PREFIX-GNN`)~~ ⛔ superseded 2026-11-29
- A line counts whether or not its Operation Reference is valid (R4). Lines with an unrecognised direction or a quantity ≤ 0 are excluded (R2, R9). Missing Cost lines carry no cost (§2b).
- A missing SKU or Product Category never removes an otherwise valid line from the KPIs. The line is shown under "⚠ Missing SKU" / "⚠ Missing Category" and flagged in Data Quality, and the value is never filled in (audit item 6).
- **Stock valuation:** **Average Stock Value**.
- **RTV** and **Pull Back** are **excluded from all Shrinkage Rate calculations** (§5).

## 2a. Average Stock Value ✅ APPROVED

```
Average Stock Value = Σ (available daily stock valuation snapshots in the period)
                      ÷ (number of available snapshots in the period)
```

| Period | Snapshots used | Status |
|--------|----------------|--------|
| Weekly | Daily snapshots inside **that specific week (Saturday–Friday)**. The monthly average is **not** used. | ✅ Approved |
| Monthly | Daily snapshots inside **that specific calendar month** | ✅ Approved |

### Data completeness rule ✅ APPROVED

1. **Never invent or estimate** a missing daily stock value.
2. **Flag missing snapshots**, and clearly mark any reporting period that has missing snapshots as **incomplete**.
3. Always **show how many snapshots** were used in each calculation.

## 2b. Cost basis per adjustment line ✅ APPROVED

```
Adjustment Cost = Adjustment Quantity × Unit Cost at the time of the move
```

Rules:
1. Each adjustment line **keeps its historical unit cost**: the product cost recorded at the time of the adjustment/move.
2. A later update to the product cost **must not recalculate or change** historical adjustment values.
3. If the historical unit cost is missing, **flag the line as "Missing Cost"**.
4. **Never automatically substitute** standard cost or the current average cost.
5. **Gross Loss Cost** and **Gross Gain Value** stay **separately reportable**, not only shown as the net figure.

## 3. Reporting periods

| Period | Rule | Status |
|--------|------|--------|
| Daily | Follow-up | ✅ Approved |
| Weekly | **Saturday–Friday**, with Average Stock Value from that week's daily snapshots | ✅ Approved |
| Monthly | **Calendar month**, with Average Stock Value from that month's daily snapshots | ✅ Approved |

## 3a. Report breakdowns and views ✅ APPROVED (W4) · ✏ AMENDED by R11 (2026-11-29)

The same breakdowns and views apply to **both Weekly and Monthly** reports.

**Breakdowns (R11):**
1. **Reference Code**, as Loss by Reference Code and Gain by Reference Code: the 7 codes plus "No valid reference", reconciled separately to Gross Loss and Gross Gain (R10)
2. Loss vs Gain (from direction)
3. Product / SKU
4. Product Category

~~Operation Group · Shrinkage Code · Responsible Department~~ ⛔ superseded 2026-11-29. The Reference Code replaces both Operation Group and Shrinkage Code, and Responsible Department is no longer in the master (R5).

**Report views (R11):**
- **Top 10 Loss Products** by Gross Loss Cost
- **Loss by Reference Code** (replaces ~~Top 10 Loss Codes~~)
- **Unclassified Adjustments** (replaces ~~Uncoded Adjustments~~):
  (A) lines excluded from the KPIs because their direction was not recognised or their quantity is invalid;
  (B) lines counted in the KPIs whose reference must be corrected (missing or invalid)
- Missing Cost, Daily follow-up, RTV report, Pull Back report, Data Quality

**Measures** (always kept as separate measures):
- Gross Loss Cost
- Gross Gain Value
- Net Adjustment Cost

**Rules:**
1. Warehouse-only scope applies.
2. RTV and Pull Back are **never mixed into** the Shrinkage Rate or any shrinkage breakdown or view. They appear only in their own separate reports.
3. If the source data is missing a required field, **flag it**. Never invent a value.

## 4. Operation groups ✅ APPROVED · now the 7 Reference Codes (R1)

VEN Vendors · PCK Picking · RCV Receiving · PUT Putaway · CYC Cycle Count · RET Returns · INV Inventory. See `02-code-master-proposal.md` §0.

1. Vendors
2. Picking
3. Receiving
4. Putaway
5. Cycle Count
6. Returns
7. Inventory

## 5. Non-Shrinkage Categories ✅ APPROVED

RTV and Pull Back are kept in a separate **Non-Shrinkage Categories** list, **outside** the Shrinkage Code Master. See `02-code-master-proposal.md` §5.
Since 2026-11-29 they are also not Reference Codes. They are identified **before** any shrinkage classification, from a configurable Odoo column and values or from separate exports (R7, R10).

| Category | In Code Master? | In Shrinkage Rate? | Reporting |
|----------|-----------------|--------------------|-----------|
| RTV (Return to Vendor) | No | **No, excluded from all Shrinkage Rate calculations** | Its own separate report |
| Pull Back | No | **No, excluded from all Shrinkage Rate calculations** | Its own separate report |

The notes show a third item, "(3)", on the same line as RTV and Pull Back. It is **illegible**. ⏳ Pending (C)

## 6. Process questions

| # | Question | Status |
|---|----------|--------|
| A | What does "→ (1) Senior" in the notes mean? | ⏳ Pending |
| B | Is "(0,1)" a 0.1% Shrinkage Rate target or threshold? | ⏳ Pending |
| C | What is the third item "(3)" next to RTV / Pull Back? | ⏳ Pending |
| D | What does the cut-off "To … rate" line say? | ⏳ Pending |
| F | Losses only or net? | ✅ Approved: Net = Gross Loss Cost − Gross Gain Value |
| H | Source system and export format | ✅ Approved: **Odoo**, exported as **XLSX** |
| H1 | Exact export files and columns: the adjustment/move history and the daily stock valuation snapshots (a sample export of each is needed). Also needed: the Source and Destination location columns and the exact Warehouse / ADJ location names (R6) | ⏳ Pending |
| M1 | Management approval of the 7 Reference Code system (R1–R3) | ⏳ Pending |
| I | Cost basis per line | ✅ Approved: unit cost at the time of the move; historical values never recalculated; missing cost flagged "Missing Cost"; no substitution (§2b) |
| W1 | Week definition | ✅ Approved: Saturday–Friday |
| W2 | Weekly Average Stock Value | ✅ Approved: daily snapshots inside that Saturday–Friday week, not the monthly average |
| W3 | Stock valuation | ✅ Approved: Average Stock Value |
| W3a | Averaging method | ✅ Approved: arithmetic average of the available daily snapshots in the period |
| W3b | Monthly Average Stock Value | ✅ Approved: daily snapshots inside that calendar month |
| W3c | Data completeness | ✅ Approved: no estimates; flag missing snapshots and incomplete periods; show the snapshot count (§2a) |
| W4 | Report breakdowns | ✅ Approved: six breakdowns + Top 10 Loss Products, Top 10 Loss Codes and Uncoded Adjustments views, weekly and monthly (§3a). ✏ Amended by R11 (2026-11-29): Reference Code, Loss vs Gain, Product / SKU and Product Category; Loss by Reference Code; Unclassified Adjustments |
