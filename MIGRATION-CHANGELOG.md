# Migration changelog: detailed Loss/Gain codes (v1) → 7 Reference Codes (v2)

**Status:** the 7 Reference Code system is **PROPOSED, pending management approval**.
**Authority:** owner-approved migration specification v2 (2026-11-29). Owner decisions: 1A, 2A, 3A, 4A, 5A, 6B.
**Rule for this file:** every change to the logic, mapping or templates is recorded here, with its date.

---

## 2026-11-29 · Phase 1: Archive

- `archive/v1-detailed-codes/` was created as a frozen copy of v1:
  - `dashboard/`: 6 files
  - `presentation/`: 9 files
  - `sample_data/`: 3 files
  - `tools/make-sample-data.ps1`
  - `README.md`
- The archived copy opens and works on its own.

## 2026-11-29 · Phase 2: Real-data dashboard (`dashboard/`)

### Logic (new file `dashboard/engine-v2.js`)

| Topic | v1 | v2 |
|-------|----|----|
| Classification codes | Detailed `PREFIX-LNN` / `PREFIX-GNN` codes | 7 Reference Codes: VEN, RCV, PUT, PCK, CYC, RET, INV (fixed list) |
| Loss / Gain decided by | The code's Adjustment Type | **Only** the Odoo Source → Destination direction: Warehouse → ADJ = Loss, ADJ → Warehouse = Gain, otherwise Unclassified. The reference and the quantity sign never decide it. |
| RTV / Pull Back | Value in the shrinkage-code column | Configurable Odoo column + values, or separate exports (4A). Checked **before** shrinkage classification. |
| Quantity | Absolute value used | Missing, zero or negative → **Unclassified – Invalid Quantity**, excluded from the KPIs (6B) |
| Line without a valid code / reference | "Uncoded", **excluded** from the KPIs | Direction-valid → **counted** in the KPIs under "No valid reference" and listed in Unclassified for correction (1A) |
| Master file problems | Invalid rows' lines became Uncoded (excluded) | The Master is validated (all 7 exactly once, valid Status). Problems are shown as a Master Validation error. Affected lines stay in the KPIs under "No valid reference". |
| Inactive code / reference | Counted | Counted and flagged in Data Quality (5A). Unchanged in effect. |
| Missing Cost | Flagged, no cost | Flagged, counted as a line, never in any cost KPI, never estimated. Unchanged in effect. |
| Reconciliation | — | **New:** Loss and Gain reconciled separately; the 7 codes plus "No valid reference" equal Gross Loss / Gross Gain; counts shown apart from costs; Missing Cost kept out of the cost reconciliation |
| Breakdowns | Operation Group, Shrinkage Code, Responsible Department, Loss vs Gain, Product/SKU, Product Category | Reference Code, Loss vs Gain, Product/SKU, Product Category. Responsible Department was removed (2A). |
| Views | Top 10 Loss Codes, Uncoded Adjustments | Loss by Reference Code, Gain by Reference Code, Unclassified Adjustments (two sections) |
| **Unchanged** | | KPI formulas (P2, P3), Average Stock Value (W3a, W2, W3b), snapshot completeness (W3c), cost basis (I), Sat–Fri weeks (P5), calendar months, warehouse-only scope (P1), RTV / Pull Back excluded (Q3) |

`dashboard/engine.js` (v1) is **kept unchanged**, because `presentation/` still uses it until Phase 3.

### Mapping (`dashboard/config.js`)

| Setting | Before (v1) | Now (v2) | Why |
|---------|-------------|----------|-----|
| `moves.columns.date / reference / sku / product / category / quantity / unitCost` | Placeholder names ("Date", "Quantity", …) | `null` = **NOT SET** | Owner condition: do not invent Odoo column names (H1) |
| `moves.columns.shrinkageCode` | "Shrinkage Code" | **Removed** | Replaced by the Operation Reference |
| `moves.columns.sourceLocation / destinationLocation` | — | **New**, `null` (NOT SET) | Direction rule (R2) |
| `moves.columns.operationReference` | — | **New**: "Operation Reference" | A column added by the user, defined by this project, not Odoo |
| `locations.warehouse / adj` | — | **New**: empty lists (NOT SET) | 3A: patterns to be confirmed from real exports |
| `snapshots.columns.date / value` | "Date" / "Total Value" (placeholders) | `null` (NOT SET) | Do not invent names (H1) |
| `nonShrinkage.mode` | — | **New**: `"column"` | 4A; switch to `"separateFiles"` if the exports show separate files |
| `nonShrinkage.column` / values | "Shrinkage Code" / "RTV", "Pull Back" | `null` / empty (NOT SET) | Do not invent (H1 / Q8) |
| `referenceSystemApproved` | — | **New**: `false` | Shows the "PROPOSED" banner until management approves |

**TEST-only mapping:** `dashboard/test-profile.js` (new). It holds fake headers (`TEST …`) and fake locations (`TEST-WH/…`, `TEST-ADJ`) for the `sample_data/` files only. It is selected explicitly in the dashboard and shows a TEST banner.

### Templates and samples

| File | Change |
|------|--------|
| `templates/reference-master-template.csv` | **New.** 3 fields (Reference Code, Description, Status); 7 rows, Active |
| `templates/adjustment-import-template.xlsx` | **New.** Adjustments sheet with an Operation Reference dropdown (the 7 codes; convenience only), plus Instructions and Reference Codes sheets |
| `tools/xlsx-writer.ps1` | **New.** Shared XLSX writer: multi-sheet, dropdowns, **case-sensitive** strings (fixes v1 writer behaviour that merged `rcv` into `RCV`) |
| `tools/make-import-template.ps1` | **New.** Builds both templates |
| `tools/make-sample-data.ps1` | Rewritten for v2: TEST headers, locations, references, every edge case |
| `sample_data/SAMPLE-move-history.xlsx` | Regenerated (v2 shape) |
| `sample_data/SAMPLE-stock-snapshots.xlsx` | Regenerated with the same design and headers |
| `sample_data/TEST-ONLY-reference-master.csv`, `…-BROKEN.csv` | **New** |
| `sample_data/TEST-ONLY-code-master.csv` | **Removed.** The copy in the archive is kept. |

### UI (`dashboard/index.html`, `app.js`, `styles.css`)

- Mapping-profile selector (Real / TEST).
- Reference Master loader, plus optional RTV and Pull Back loaders in separate-file mode.
- New banners:
  - PROPOSED
  - Odoo mapping not confirmed
  - Location rules not configured
  - Master Validation error
  - TEST profile
- New views: Loss / Gain by Reference Code, Reference Code breakdown, two reconciliation tables, Unclassified (two sections).
- Data Quality now shows:
  - mapping status, including NOT SET fields
  - location rules
  - every Source → Destination combination
  - Master validation
  - reference compliance
  - Inactive usage
  - invalid quantities
  - per-period reconciliation status

### Verified (2026-11-29)

- **22 classification paths** checked one by one on the TEST sample, one line each; all pass.
- Reconciliation passes in every weekly and monthly period: the Reference breakdown, Loss vs Gain, SKU, Category and daily totals all equal the KPIs, and the weekly sum equals the monthly sum.
- The same KPI totals result when:
  - every Operation Reference is changed, which proves the reference never decides Loss or Gain
  - the BROKEN master is loaded
  - no master is loaded
- An independent recomputation in Excel/PowerShell matches the dashboard exactly for all 4 weeks: loss, gain, line counts, Missing Cost counts, Average Stock Value, snapshots and rate.
- UI sweep: every tab × every period × both period types, with the valid and the BROKEN master. No errors, no NaN.
- Real profile with everything NOT SET: nothing is classified and nothing is invented; every missing setting is flagged.
- `presentation/` files are byte-identical to the archive. `dashboard/engine.js` is unchanged. The deck and demo dashboard still render from `file://`.

## 2026-11-29 · Phase 3: Presentation (`presentation/`), after the owner validated Phase 2

### Demo dataset (`presentation/demo-data.js`, rewritten)
- Same period (1 Sep – 30 Nov 2026), catalogue, EGP, snapshot design and 2 missing snapshot days.
- **Adjustments in v2 shape:**
  - DEMO From/To locations, with Loss = `DEMO-WH/…` → `DEMO-ADJ/Inventory adjustment` and Gain the reverse
  - an Operation Reference on each line, one of the 7 codes
  - an Operation Type column that identifies RTV (`DEMO RTV`) and Pull Back (`DEMO Pull Back`)
- **Demo-only mapping:** the demo has its own config (`CONFIG`). The DEMO location and column names are not Odoo names and are not used by `dashboard/config.js`.
- **Deliberate cases:**
  - blank and invalid references (`pck`, `RCV1`, `CC`)
  - internal transfers (Warehouse → Warehouse) and ADJ → ADJ moves
  - zero and negative quantities
  - Missing Cost
  - missing category
  - a line with no date
- **Removed:** the 31 illustrative draft codes and Loss/Gain pairs.
- **Added:** illustrative scenarios per Reference Code (`ILLUSTRATIVE_SCENARIOS`), marked DEMO and not approved policy.

### Demo dashboard (`presentation/dashboard.html`, `demo-dashboard.js`)
- Now loads `../dashboard/engine-v2.js`. The ribbon reads "Reference Code system PROPOSED – pending management approval".
- **Tabs:**
  - Executive overview
  - Loss vs Gain
  - **Loss & Gain by Reference Code** (with both reconciliation tables)
  - Products & categories
  - **Top 10 Loss Products**
  - Daily follow-up
  - RTV report
  - Pull Back report
  - **Unclassified adjustments** (A · excluded, B · reference to correct)
  - Data quality, now with Source → Destination combinations, Master validation, reference compliance and per-period reconciliation status
- **Removed:** Top 10 Loss Codes, the Shrinkage Code breakdown, the Operation Group and Department charts, and the Uncoded tab.

### Deck (`presentation/index.html`, `deck.js`, `deck.css`)
- **13 slides** (was 12). Everything about the new structure is marked **PROPOSED**.
- **New slides:** 4 The 7 Reference Codes · 5 How Odoo determines Loss and Gain · 6 How users assign the reference.
- **Reworked slides:**
  - 3: example with direction + reference
  - 7: operational examples by Reference Code, with "when to assign"
  - 8: Reference Master governance (3 fields, rules, validation)
  - 9: calculation flow and worked example on engine v2
  - 10: analysis by reference
  - 11: benefits
  - 12: management approvals (9 decisions, starting with approval of the 7 codes and of automatic Loss / Gain)
  - 13: next steps

### Retired
- `dashboard/engine.js` (v1) was removed from the live folder after both presentation pages were switched to v2 and tested. An identical copy remains in `archive/v1-detailed-codes/dashboard/engine.js`, and the archived v1 still works.

### Verified (2026-11-29)
- **Demo:** reconciliation passes in every weekly and monthly period; the Reference, type, SKU, category and daily breakdowns all equal the KPIs; the weekly sum equals the monthly sum.
- **Demo UI sweep:** 170 tab × period views with no errors, no NaN and the DEMO label present.
- **Deck:**
  - All 13 slides fit inside the slide area.
  - All 7 example tabs render.
  - The worked example (September 2026: Gross Loss EGP 146,205, Rate 0.222%) equals the dashboard's figure.
- **Rendered from `file://` in Edge:** the v2 deck, demo dashboard and real dashboard, and the archived v1 deck, demo and dashboard.

## 2026-11-29 · Phase 4: Documentation (`docs/`), after the owner confirmed coordination with the original session

**Principle:** superseded text is **marked, never deleted** (⛔ superseded, ✏ amended, ~~struck through~~ where inline).

| File | Change |
|------|--------|
| `docs/02-code-master-proposal.md` | **Top:** a "partly superseded" banner. **New §0:** the Reference Code system (the 7 codes, the 3-field Reference Master with its validation and governance, the classification order, and the unchanged KPI rules). **§1** ⛔ marked superseded by R5; **§1a** marked no longer used; **§2** kept as the 7 Reference Codes; **§3** ⛔ superseded by R1; **§4** a status note on each rule (1 and 4 superseded, 5 replaced, 6 renamed, 2 and 3 kept); **§5** rules 1–3 annotated. **§6 log:** new entries **R1–R11** (owner-approved, ⏳ pending management approval M1); Q1, P6, Q4, Q7 → ⛔ superseded; Q5 → no longer used; Q6 and W4 → ✏ amended; Q2, P7 kept as the Reference Codes; new table **T1–T5** for the implementation choices (T2 "uncoded excluded" ⛔ superseded by R4); pending: **Q7a closed**, Q8 and H1 extended, new **M1, G1, S1** |
| `docs/01-shrinkage-process.md` | **Top:** an update banner. Process steps 1a (assign the reference), 1b (RTV / Pull Back first) and 2a (direction) added; step 8 ⛔ superseded. §2 Gross Loss / Gain defined by direction (the old definitions are struck through). §3a breakdowns and views amended by R11. §4 groups = Reference Codes. §5 note added on identifying RTV and Pull Back. Questions table: H1 extended, M1 added, W4 amended |
| `docs/03-code-master-draft.md` | A **SUPERSEDED** header added. Content unchanged |
| `docs/reference-master-template.csv` | **New:** the official Reference Master, identical to `templates/reference-master-template.csv` (7 rows, Active) |
| `docs/code-master-template.csv` | **Unchanged.** It is marked superseded in the docs/02 decision log; the CSV itself is not annotated, so its format stays intact |

**New decision R11** records the breakdowns and views the owner specified for v2 (Reference Code, Loss / Gain by Reference Code, Top 10 Loss Products, Unclassified Adjustments, …). This formalises the W4 amendment from migration spec §5a.

**Related app changes:** the dashboard's Reference Master loader hint now points to `docs/reference-master-template.csv`. README updated.

**Verified:**
- `docs/reference-master-template.csv` validates in engine v2: all 7 codes, no errors.
- The TEST-profile totals and reconciliation are unchanged.
- A scan of docs/01 and docs/02 shows every remaining old-structure reference sits inside a ⛔ or ✏ marked section, or in a "replaces …" note.

## 2026-11-29 · Audit fixes (owner decisions on audit items 1–8)

The post-Phase-4 audit listed 10 items: 6 conflicts (1–6) and 4 unapproved additions (7–10). The owner decided items 1–8. **Items 9 and 10 are not decided and were not changed.**

| Item | Owner decision | Change | Files |
|------|----------------|--------|-------|
| 1 R11 | **Confirm** | Status set to "✅ Owner-approved (confirmed 29 Nov 2026) – ⏳ Pending Management Approval (M1)". Note added: "Drafted by Claude from owner-approved requests. R11 only documents the agreed reporting structure; it introduces no new KPI or calculation rule." | `docs/02` |
| 2 M1 labels | **Approve** | R1–R11 all labelled "✅ Owner-approved – ⏳ Pending Management Approval (M1)". The same label is applied to the §6 heading and to docs/01 process steps 1a, 1b, 2a and the update banner | `docs/02`, `docs/01` |
| 3 Wording | **Approve** | Deck slide 8: "requires a new management decision" → "requires a new decision" (matches the docs) | `presentation/index.html` |
| 4 Demo tab | **Keep as is** | Recorded deviation: spec v1 §5b named the demo tab "Operations by Reference Code". It is built and kept as **"Loss & Gain by Reference Code"**, matching the owner's wording "Loss by Reference Code / Gain by Reference Code". No code change | this changelog |
| 5 RTV / Pull Back | **Strict matching** | Identifier values now match exactly after trimming leading/trailing spaces only. There is no lowercasing, no collapsing of internal spaces and no fuzzy matching. Column-header lookup and location matching are unchanged (location matching stays case-insensitive, as approved). Real config values stay NOT SET. Recorded in R7 and docs/02 §0c step 2 | `dashboard/engine-v2.js`, `docs/02` |
| 6 Missing SKU / Category | **Approve** | Rule documented: never removes an otherwise valid line from the KPIs; shown under "⚠ Missing SKU / Category"; flagged in Data Quality; never filled in. The demo Data Quality now also lists missing-SKU lines (the real dashboard already flagged both). Engine behaviour unchanged | `docs/02` §0c step 5a, `docs/01` §2, `presentation/demo-dashboard.js` |
| 7 Gain offset | **Remove** | Card removed from the demo Loss vs Gain tab (3 cards remain). Not replaced | `presentation/demo-dashboard.js`, `presentation/dashboard.css` (`.k3`) |
| 8 Compliance % | **Remove the percentage** (the owner's message was cut off after these words; the proposed scope was applied) | Percentage removed everywhere; counts kept. Real Data Quality "Reference compliance" row removed (the "No valid reference" count row stays). Demo: the Unclassified "Reference compliance" tile removed (3 tiles remain); the Data Quality tile now shows the **count** of "No valid reference" lines. Deck slide 10 text "reference compliance" → "references to correct" | `dashboard/app.js`, `presentation/demo-dashboard.js`, `presentation/index.html` |

**New persistent tests:** `tests/engine-v2.test.html` + `tests/engine-v2.test.js`. They use in-memory TEST data and run from `file://`. There are **48 checks**:
- classification (19)
- RTV / Pull Back strict matching (8): exact, leading/trailing spaces, different case, repeated internal spaces, for both categories
- KPIs and reconciliation (13)
- reference / master independence (4)
- real configuration NOT SET (4)

**Verified:**
- 48 / 48 checks pass in Edge from `file://`.
- Demo: 170 tab × period views with no errors; reconciliation passes in every period; the monthly figures are unchanged (Sep loss 146,205 / gain 39,510 / 0.222%).
- Real dashboard with the TEST profile: 66 views; weekly figures unchanged and still equal to the independent Excel check.
- The deck worked example is still 0.222%, and the archived v1 still renders.

## 2026-11-29 · Audit items 9 and 10 (owner decision: "Neutralise both")

| Item | Change | Files |
|------|--------|-------|
| 9 Judgement labels | "✓ Within control / ⚠ Needs follow-up" removed from the 4 demo Data Quality tiles. Each tile now shows a neutral count, e.g. "2 days flagged" or "0 lines flagged", with no threshold or judgement | `presentation/demo-dashboard.js` |
| 10 Illustrative guidance | The "when to assign" sentences, including the CYC condition "no other operation is identified as the cause", are replaced by neutral **operation scopes** (proposed, pending approval), e.g. CYC "Routine cycle counts of locations". Rule-like conditions are removed from the illustrative scenarios: "after a recount", "after a full search", "sealed and intact at receipt", "otherwise it is RTV", "not returnable to the vendor", "Confirmed …", "Planned …" | `presentation/demo-data.js` (`ILLUSTRATIVE_SCENARIOS.*.scope`), `presentation/deck.js` |
| 10 Deck wording | Slide 4 code descriptions = the same neutral scopes, with the note "neutral descriptions … not usage rules". "Why only 7?" and slide 2's challenges are labelled **proposed rationale**. Slide 6 user rules now cite their source: R3; R3/R4; "owner rule: do not modify historical adjustment records". The slide 7 footnote cites R3 | `presentation/index.html`, `presentation/deck.js` |
| 10 Import template | The fixed layout ("paste starting at cell B1", "in column A") is removed. The instructions now say column position does not matter, because the dashboard finds columns by header; the only requirement is a column headed exactly "Operation Reference". Column A in the template is noted as "for convenience only". Rules now cite R3 / R4 and the owner rule. Template regenerated; the docs Reference Master copy is still identical | `tools/make-import-template.ps1`, `templates/adjustment-import-template.xlsx`, `README.md` |

**Verified:**
- The demo's 170 views show no judgement labels; there are no errors; the figures are unchanged (Sep 146,205 / 39,510 / 0.222%).
- All 13 deck slides fit, and all 7 example tabs show the neutral scopes.
- The template opens in Excel with the dropdown intact.
- 48 / 48 engine checks pass.
- All pages render from `file://`.

## 2026-11-29 · Remaining Data Quality percentages removed (completes audit item 8; owner request)

| Tile | Before | After |
|------|--------|-------|
| Snapshot completeness | 97.8% · 89 of 91 days · 2 missing | **89** · of 91 days available · 2 missing |
| Direction recognised | 98.8% · 6 direction not recognised · 3 invalid quantity | **711** · Loss/Gain lines · 6 direction not recognised · 3 invalid quantity |
| Cost availability | 99.0% · 7 Loss/Gain lines with Missing Cost | **704** · of 711 Loss/Gain lines costed · 7 with Missing Cost |

- The flagged-line counts are unchanged (2 days, 9 lines, 7 lines flagged). No replacement percentage and no new KPI were added. The unused percentage helper (`score`) was removed.
- **File changed:** `presentation/demo-dashboard.js`, the Data Quality view only. No other file and no business logic changed.
- **Verified:** a baseline comparison of all 170 demo views (every tab × every weekly and monthly period).
  - Only the 17 Data Quality views changed, and the only differences are inside the 4 tiles.
  - The other 153 views are identical, character for character.
  - No percentage remains in the Data Quality tiles. No errors. Reconciliation passes in every period. The page renders from `file://`.

## 2026-12-10 · Hosting on Vercel (owner request)

- **Decision relied on:** the owner asked for the project to be pushed to GitHub and deployed on Vercel. This changes how T1 ("opens from `file://`") is delivered. The T1 wording in `docs/02` §6 is **not yet amended**: it needs the owner's recorded decision. *(✏ 2026-12-10: amended by L1, see the entry below.)*
- **Change:** new root `index.html`, a landing page with links to the deck, the demo dashboard and the real-data dashboard. It shows the PROPOSED and DEMO labels and has no figures, KPIs or business logic.
- **Unchanged:** every other file. The pages still open from `file://`.
- **Hosting:** Vercel project `shirnkage-dashboard`, deployed from the `main` branch with no build step.

## 2026-12-10 · Live Odoo dashboard (owner decisions L1–L5)

- **Decisions relied on:** L1–L5 in `docs/02` §6 (recorded 2026-12-10). T1, T5 and H are marked ✏ amended. H1 and R6 are marked as partly answered.
- **Archive:** `archive/v2-demo-and-upload-2026-12-10/` is a frozen copy of the earlier state: `presentation/`, `dashboard/`, root `index.html`, `README.md`, `CLAUDE.md`, this file, `tests/` and `docs/02`.
- **Removed:**
  - `presentation/`: the deck, the demo dashboard and the demo data
  - `dashboard/`: the XLSX upload dashboard, the XLSX reader and the test profile
- **Moved, content unchanged:**
  - `dashboard/engine-v2.js` → `engine/engine-v2.js`
  - `dashboard/config.js` → `engine/config.js` (kept for the tests' "real config NOT SET" checks)
- **Added:**

  | File | What it does |
  |------|--------------|
  | `index.html`, `assets/live-dashboard.js`, `assets/live.css` | The live dashboard: the former demo dashboard's screens, fed from Odoo. LIVE ribbon, PROPOSED labels kept, a Refresh button. Long line tables show the first 500 lines; their totals use every line |
  | `assets/live-config.js` | Mapping for the Odoo feed: Warehouse = `[MDC] ` locations (L2), ADJ = `Virtual Locations/Inventory adjustment` (L3). RTV / Pull Back are NOT SET (Q8) |
  | `assets/live-data.js` | Loads `api/data` and the Reference Master, then runs `engine-v2.js` |
  | `api/data.js` | Vercel Function, read-only. Reads MDC ⇄ ADJ done moves (default: from the 1st of the month two months back), the unit cost from the valuation layers (decision I) and the snapshots |
  | `api/snapshot.js` | Daily cron: Σ value of MDC internal stock → private Blob (L5) |
  | `api/_lib/` | Odoo client (only `search_read`, `read` and `read_group` are allowed), the scope ids (MDC 30, ADJ 14; names checked on every run) and the snapshot store |
  | `package.json`, `vercel.json`, `.gitignore` | `@vercel/blob`, the function limits and the cron at 20:00 UTC |
- **Unchanged:**
  - `engine-v2.js` and every KPI formula and classification rule
  - the Reference Master
  - `docs/` (apart from the §6 entries above), `templates/`, `sample_data/` and `tools/`
- **Behaviour to note:**
  - Every line shows under "No valid reference" (L4).
  - Odoo moves with quantity 0 ("Product Quantity Confirmed") are Unclassified – Invalid Quantity (R9).
  - The Shrinkage Rate is n/a until snapshots exist (W3c).
- **Verified:**

  | Check | Result |
  |-------|--------|
  | `tests/engine-v2.test.html` from `file://` | 48 / 48 |
  | `api/data.js` against a mock Odoo shaped like real ninoskids18 records | Cairo dates, including the UTC midnight edge; Missing Cost when a move has no layer; MDC labels |
  | Dashboard rendered with that feed, all 10 tabs, weekly and monthly | No JS errors, no NaN; LIVE and PROPOSED shown; no DEMO text |
  | Mock November totals | Loss 37,500 and Gain 10,800, as expected |
  | Error state | Shows the configuration message and no figures |

## Still open (outside this migration)

- None from the audit. Business items still pending: M1, H1, Q8, G1, S1, B, A, C, D (see docs/02 §6).

- **M1:** management approval of the Reference Code system.
- **H1:** a real Odoo export (headers, Source / Destination columns, Warehouse / ADJ names, unit cost source).
- **Q8:** the RTV / Pull Back identifier.
- **G1:** Reference Master owner.
- **S1:** which weekdays have no snapshot.
- **B:** a Shrinkage Rate target.
- **A, C, D:** unclear handwriting.
