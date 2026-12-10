/*
 * TEST-ONLY mapping profile for the FAKE files in sample_data/.
 * These headers and location names were made up for the sample files and are NOT Odoo names.
 * Never copy them into config.js. Selecting this profile shows a "TEST PROFILE" banner.
 */
window.SHRINKAGE_TEST_PROFILE = {
  profileName: "TEST sample files (TEST-ONLY mapping)",
  isTest: true,
  mappingConfirmed: false,
  referenceSystemApproved: false,
  moves: {
    sheetName: null,
    headerRow: 1,
    columns: {
      date: "TEST Date",
      reference: "TEST Reference",
      sku: "TEST SKU",
      product: "TEST Product",
      category: "TEST Category",
      quantity: "TEST Quantity",
      unitCost: "TEST Unit Cost",
      sourceLocation: "TEST From",
      destinationLocation: "TEST To",
      operationReference: "Operation Reference",
    },
  },
  locations: {
    warehouse: [{ match: "startsWith", text: "TEST-WH/" }],
    adj: [{ match: "exact", text: "TEST-ADJ" }, { match: "startsWith", text: "TEST-WH/ADJ" }], // 2nd rule deliberately overlaps to test "ambiguous"
  },
  snapshots: { sheetName: null, headerRow: 1, columns: { date: "Date", value: "Total Value" }, rowsPerDate: "sum" },
  nonShrinkage: { mode: "column", column: "TEST Operation Type", categories: { "RTV": ["TEST RTV"], "Pull Back": ["TEST Pull Back"] } },
  nonSnapshotWeekdays: [],
  slashDateOrder: null,
  currencyLabel: "",
};
