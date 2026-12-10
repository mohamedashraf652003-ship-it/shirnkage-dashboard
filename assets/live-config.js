/*
 * Live mapping for engine/engine-v2.js. Owner decisions of 2026-12-10 (docs/02 §6, L1–L5).
 * The column names below are the columns of this project's own feed (api/data.js), not Odoo field names.
 * api/data.js reads them from Odoo: stock.move (date, reference, quantity, locations), product.product
 * (internal reference, name, category) and stock.valuation.layer (unit cost booked at the time of the move).
 */
window.LIVE_CONFIG = {
  profileName: "LIVE – Odoo, warehouse MDC",
  mappingConfirmed: true,
  referenceSystemApproved: false,
  moves: { sheetName: null, headerRow: 1, columns: { date: "Date", reference: "Reference", sku: "SKU", product: "Product", category: "Product Category", quantity: "Quantity", unitCost: "Unit Cost", sourceLocation: "From", destinationLocation: "To", operationReference: "Operation Reference" } },
  // L2: Warehouse = locations of the MDC warehouse (labelled "[MDC] …" by api/data.js). L3: ADJ = Inventory adjustment only.
  locations: { warehouse: [{ match: "startsWith", text: "[MDC] " }], adj: [{ match: "exact", text: "Virtual Locations/Inventory adjustment" }] },
  snapshots: { sheetName: null, headerRow: 1, columns: { date: "Date", value: "Stock Value" }, rowsPerDate: "single" },
  // Q8 pending: no RTV / Pull Back identifier is set. In Odoo these are transfers, not moves to/from Inventory adjustment.
  nonShrinkage: { mode: "column", column: null, categories: { "RTV": [], "Pull Back": [] } },
  nonSnapshotWeekdays: [], // S1 pending (T3: a snapshot is expected every calendar day)
  slashDateOrder: null,
  currencyLabel: "EGP",
};
