/*
 * ============================================================================
 *  SHRINKAGE DASHBOARD — REAL-DATA CONFIGURATION (the ONE place to map Odoo)
 *  Reference Code system v2 — PROPOSED, pending management approval
 * ============================================================================
 *
 *  Every Odoo value below is NOT SET (null / empty) on purpose. The exact Odoo export
 *  headers and location names are not known yet (decision H1). Nothing is invented.
 *  While a field is NOT SET the dashboard flags it and never fills in a value.
 *
 *  When real Odoo sample exports are available:
 *    1. Copy each header text exactly as it appears in the export (case and extra
 *       spaces are ignored when matching).
 *    2. Fill the Warehouse and ADJ location rules from the real location names.
 *    3. Record every change in MIGRATION-CHANGELOG.md, then set mappingConfirmed: true.
 *
 *  The fake mapping used for the files in sample_data/ lives in test-profile.js and is
 *  never used for real data.
 */
window.SHRINKAGE_CONFIG = {
  profileName: "Real data (config.js)",
  mappingConfirmed: false,          // true only after checking against real Odoo exports (H1)
  referenceSystemApproved: false,   // true only after management approves the 7 Reference Codes

  // ---------------------------------------------------------------------------
  // 1) Adjustment / move history export (Odoo XLSX + the user-filled Operation Reference column)
  // ---------------------------------------------------------------------------
  moves: {
    sheetName: null,  // null = first sheet
    headerRow: 1,
    columns: {
      date:                null,  // REQUIRED  Odoo: date of the move                        — NOT SET (H1)
      reference:           null,  // optional  Odoo: move / document reference               — NOT SET (H1)
      sku:                 null,  // REQUIRED  Odoo: product SKU / internal reference        — NOT SET (H1)
      product:             null,  // optional  Odoo: product name                            — NOT SET (H1)
      category:            null,  // REQUIRED  Odoo: product category                        — NOT SET (H1)
      quantity:            null,  // REQUIRED  Odoo: moved quantity (must be > 0)            — NOT SET (H1)
      unitCost:            null,  // REQUIRED  Odoo: unit cost AT THE TIME OF THE MOVE       — NOT SET (H1)
      sourceLocation:      null,  // REQUIRED  Odoo: source location of the move             — NOT SET (H1)
      destinationLocation: null,  // REQUIRED  Odoo: destination location of the move        — NOT SET (H1)
      operationReference:  "Operation Reference", // REQUIRED — column ADDED BY THE USER (not an Odoo field);
                                                  // values: VEN, RCV, PUT, PCK, CYC, RET, INV
    },
  },

  // ---------------------------------------------------------------------------
  // 2) Location rules — decide Loss / Gain (Warehouse → ADJ = Loss, ADJ → Warehouse = Gain)
  //    Each rule: { match: "exact" | "startsWith", text: "<location text from Odoo>" }
  //    Matching ignores upper/lower case and leading/trailing spaces.
  //    EMPTY until real Odoo location names are confirmed (H1). While empty, every
  //    adjustment is "Unclassified – Direction not recognised" and excluded from KPIs.
  // ---------------------------------------------------------------------------
  locations: {
    warehouse: [],  // NOT SET (H1)
    adj: [],        // NOT SET (H1)
  },

  // ---------------------------------------------------------------------------
  // 3) Daily stock valuation snapshots export (Odoo XLSX) — rules unchanged
  // ---------------------------------------------------------------------------
  snapshots: {
    sheetName: null,
    headerRow: 1,
    columns: {
      date:  null,  // REQUIRED  snapshot date          — NOT SET (H1)
      value: null,  // REQUIRED  stock valuation amount — NOT SET (H1)
    },
    // "sum" = one row per product/location per day, added up per day;
    // "single" = exactly one total row per day (duplicates flagged, day treated as missing).
    // Pending H1 (depends on the export shape).
    rowsPerDate: "sum",
  },

  // ---------------------------------------------------------------------------
  // 4) RTV and Pull Back — Non-Shrinkage Categories, always excluded from the Shrinkage Rate.
  //    Checked BEFORE shrinkage classification.
  //    mode "column":        an Odoo column + the exact values that mean each category.
  //    mode "separateFiles": RTV and Pull Back come as their own exports (same column mapping
  //                          as the move history); two extra loaders appear in the dashboard.
  //    Column and values are NOT SET until confirmed (H1 / Q8).
  // ---------------------------------------------------------------------------
  nonShrinkage: {
    mode: "column",
    column: null,             // NOT SET (H1 / Q8)
    categories: {
      "RTV":       [],        // NOT SET (H1 / Q8)
      "Pull Back": [],        // NOT SET (H1 / Q8)
    },
  },

  // ---------------------------------------------------------------------------
  // 5) Snapshot completeness — weekdays with NO expected snapshot. Empty = every day.
  //    Not yet confirmed by the owner.
  // ---------------------------------------------------------------------------
  nonSnapshotWeekdays: [],

  // Text dates with slashes (03/11/2026) need "DMY" or "MDY"; null = flagged as ambiguous.
  slashDateOrder: null,

  currencyLabel: "",
};
