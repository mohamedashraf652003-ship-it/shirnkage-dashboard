/*
 * ============================================================================
 *  SHRINKAGE DASHBOARD — CONFIGURATION (the ONE place to map Odoo columns)
 * ============================================================================
 *
 *  !! The column names below are PLACEHOLDERS. !!
 *  The exact Odoo export columns are still pending (decision H1). When the
 *  real sample exports arrive, replace each placeholder with the exact header
 *  text from the Odoo XLSX (matching ignores upper/lower case and extra spaces).
 *  Then set mappingConfirmed: true.
 *
 *  Nothing here is a business rule. Business rules live in docs/ and in
 *  engine.js (only owner-approved rules are implemented).
 *
 *  After editing this file, reload the dashboard page in the browser.
 */
window.SHRINKAGE_CONFIG = {
  // Set to true only after the mapping has been checked against real Odoo exports (H1).
  // While false, the dashboard shows a "placeholder mapping" warning banner.
  mappingConfirmed: false,

  // ---------------------------------------------------------------------------
  // 1) Adjustment / move history export (Odoo XLSX)
  // ---------------------------------------------------------------------------
  moves: {
    sheetName: null,   // null = first sheet in the workbook
    headerRow: 1,      // row number that holds the column headers
    columns: {
      // internal field : "Odoo column header"      (PLACEHOLDERS — pending H1)
      date:          "Date",               // REQUIRED  date/time of the move
      reference:     "Reference",          // optional  move / document reference (display only)
      sku:           "Internal Reference", // REQUIRED  product SKU / internal reference
      product:       "Product",            // optional  product name (display only)
      category:      "Product Category",   // REQUIRED  for the Product Category breakdown
      quantity:      "Quantity",           // REQUIRED  adjustment quantity
      unitCost:      "Unit Cost",          // REQUIRED  unit cost AT THE TIME OF THE MOVE (historical)
      shrinkageCode: "Shrinkage Code",     // REQUIRED  Code ID, matched against the Code Master
    },
  },

  // ---------------------------------------------------------------------------
  // 2) Daily stock valuation snapshots export (Odoo XLSX)
  // ---------------------------------------------------------------------------
  snapshots: {
    sheetName: null,
    headerRow: 1,
    columns: {
      date:  "Date",          // REQUIRED  snapshot date             (PLACEHOLDER — pending H1)
      value: "Total Value",   // REQUIRED  stock valuation amount    (PLACEHOLDER — pending H1)
    },
    // How to read several rows with the same date (pending H1 — depends on the export shape):
    //   "sum"    = the export has one row per product/location per day; the rows are added up
    //              to give that day's total stock value.
    //   "single" = the export has exactly one total row per day; a date with more than one row
    //              is flagged as a duplicate and treated as a MISSING snapshot (never guessed).
    rowsPerDate: "sum",
  },

  // ---------------------------------------------------------------------------
  // 3) Non-Shrinkage Categories (RTV and Pull Back) — approved as a separate list,
  //    excluded from the Shrinkage Rate and from every shrinkage breakdown/view.
  //    Q8 (the list's fields / short IDs) is still pending, so recognition is configurable:
  //    a move-history column and the exact values in it that mean each category.
  // ---------------------------------------------------------------------------
  nonShrinkage: {
    column: "Shrinkage Code",             // Odoo column to look in (PLACEHOLDER — pending H1/Q8)
    categories: {
      "RTV":       ["RTV"],               // values meaning RTV        (PLACEHOLDER — pending H1/Q8)
      "Pull Back": ["Pull Back"],         // values meaning Pull Back  (PLACEHOLDER — pending H1/Q8)
    },
  },

  // ---------------------------------------------------------------------------
  // 4) Snapshot completeness
  // ---------------------------------------------------------------------------
  // Weekdays on which NO stock snapshot is expected. Empty = a snapshot is expected
  // every calendar day. Not yet confirmed by the owner — leave empty until confirmed.
  // Use names: "Saturday","Sunday","Monday","Tuesday","Wednesday","Thursday","Friday".
  nonSnapshotWeekdays: [],

  // ---------------------------------------------------------------------------
  // 5) Reading dates written as text
  // ---------------------------------------------------------------------------
  // Real Excel dates and ISO text (2026-11-03 or 2026-11-03 10:15:00) are always understood.
  // Text dates with slashes (03/11/2026) are ambiguous: set "DMY" or "MDY" once the Odoo
  // export format is known. While null, such dates are flagged and the line is not placed in a period.
  slashDateOrder: null,

  // Shown next to money amounts (e.g. "EGP"). Display only.
  currencyLabel: "",
};
