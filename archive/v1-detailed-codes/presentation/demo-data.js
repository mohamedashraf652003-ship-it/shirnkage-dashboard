/*
 * DEMO DATA — NOT ACTUAL COMPANY RESULTS.
 *
 * Deterministic, synthetic dataset for the management presentation. Every number is generated
 * by a fixed pseudo-random seed, so the deck and the dashboard always show the same values.
 *
 * Illustrative codes: copied from docs/03-code-master-draft.md (snapshot 2026-11-29), which is a
 * DRAFT UNDER OWNER REVIEW (Q7a). They are used here ONLY as illustrations and are NOT approved
 * company codes. The real Code Master (docs/code-master-template.csv) is not read or changed.
 *
 * The data is shaped like the two Odoo exports + the Code Master CSV and is calculated by the
 * same engine as the real-data dashboard (dashboard/engine.js), so all approved rules apply.
 */
(function () {
  "use strict";

  // ---- Illustrative codes (draft, not approved) -------------------------------------------
  // [Code ID, Operation Group, Description, Detailed Explanation, How to Use, Department, Type]
  const ILLUSTRATIVE_CODES = [
    ["VEN-L01", "Vendors", "Vendor short-pack in sealed carton", "Units missing inside a vendor carton that was sealed and intact at receipt; found when the carton was opened.", "Use when the seal was intact at receiving. Not for shortages found during the receiving count.", "Purchasing", "Loss"],
    ["VEN-L02", "Vendors", "Vendor defect – not claimable", "Vendor-caused defect where the item cannot be returned or credited.", "Only when a vendor return/credit is not possible; otherwise use the RTV process (not shrinkage).", "Purchasing", "Loss"],
    ["VEN-L03", "Vendors", "Vendor mislabel – loss side", "Vendor labelled items as SKU A but they are SKU B, so SKU A is short.", "Always booked together with VEN-G01 for the same quantity.", "Purchasing", "Loss"],
    ["VEN-G01", "Vendors", "Vendor mislabel – gain side", "Matching gain for VEN-L03 on the SKU actually received.", "Only as the pair of VEN-L03.", "Purchasing", "Gain"],
    ["VEN-G02", "Vendors", "Vendor over-pack in sealed carton", "Extra units inside a vendor carton that was sealed and intact at receipt.", "When the seal was intact at receiving.", "Purchasing", "Gain"],
    ["RCV-L01", "Receiving", "Over-received in system", "More units booked at receipt than physically arrived.", "When the Odoo receipt quantity is higher than the physical quantity.", "Receiving", "Loss"],
    ["RCV-L02", "Receiving", "Damaged during unloading / receiving", "Items damaged by warehouse handling while unloading or checking.", "Warehouse-caused damage at receiving; vendor defects use VEN-L02 or RTV.", "Receiving", "Loss"],
    ["RCV-L03", "Receiving", "Wrong SKU received in system – loss side", "Receipt booked to the wrong SKU, so the booked SKU is short.", "Always booked together with RCV-G02.", "Receiving", "Loss"],
    ["RCV-G01", "Receiving", "Under-received in system", "More units arrived physically than were booked at receipt.", "When the physical quantity is higher than the Odoo receipt.", "Receiving", "Gain"],
    ["RCV-G02", "Receiving", "Wrong SKU received in system – gain side", "Matching gain for RCV-L03 on the correct SKU.", "Only as the pair of RCV-L03.", "Receiving", "Gain"],
    ["PUT-L01", "Putaway", "Lost at putaway – not found after search", "Stock booked to a location cannot be found after a full search.", "Only after searching other locations; if found, do a location transfer.", "Warehouse Operations", "Loss"],
    ["PUT-L02", "Putaway", "Damaged during putaway / handling", "Items damaged while being moved to or placed in storage.", "Damage during putaway or internal handling.", "Warehouse Operations", "Loss"],
    ["PUT-G01", "Putaway", "Found stock – unrecorded putaway", "Stock found in a location with no system record anywhere.", "Only when no matching record exists in any location.", "Warehouse Operations", "Gain"],
    ["PCK-L01", "Picking", "Over-picked / over-shipped", "More units picked and shipped than the order booked.", "When it is confirmed extra units left the warehouse.", "Warehouse Operations", "Loss"],
    ["PCK-L02", "Picking", "Damaged during picking / packing", "Items damaged while being picked or packed.", "Warehouse-caused damage during picking or packing.", "Warehouse Operations", "Loss"],
    ["PCK-L03", "Picking", "Wrong item shipped – loss side", "SKU B shipped instead of SKU A, so SKU B is short.", "Always booked together with PCK-G01.", "Warehouse Operations", "Loss"],
    ["PCK-G01", "Picking", "Wrong item shipped – gain side", "Matching gain for PCK-L03 on the SKU still in stock.", "Only as the pair of PCK-L03.", "Warehouse Operations", "Gain"],
    ["PCK-G02", "Picking", "Under-picked – confirmed but not shipped", "Pick confirmed in the system but units stayed in the warehouse.", "When confirmed-picked units are found still in stock.", "Warehouse Operations", "Gain"],
    ["CYC-L01", "Cycle Count", "Unexplained cycle count shortage", "Count below system quantity; no root cause after a recount.", "Only after a recount; if a cause is found, use that group's code.", "Inventory Control", "Loss"],
    ["CYC-L02", "Cycle Count", "Damaged stock found at cycle count – cause unknown", "Damaged stock found during a count with no known cause.", "When damage cannot be traced to receiving, putaway or picking.", "Inventory Control", "Loss"],
    ["CYC-G01", "Cycle Count", "Unexplained cycle count overage", "Count above system quantity; no root cause after a recount.", "Only after a recount.", "Inventory Control", "Gain"],
    ["RET-L01", "Returns", "Return received short vs document", "Fewer units arrived than the return document shows.", "When the physical return quantity is below the document.", "Returns", "Loss"],
    ["RET-L02", "Returns", "Returned item unsellable – write-off", "Returned item damaged/unsellable and cannot go back to the vendor.", "If it can go back to the vendor, use RTV instead (not shrinkage).", "Returns", "Loss"],
    ["RET-L03", "Returns", "Return booked to wrong SKU – loss side", "Return booked to the wrong SKU, so the booked SKU is short.", "Always booked together with RET-G01.", "Returns", "Loss"],
    ["RET-G01", "Returns", "Return received over / wrong SKU – gain side", "More units than the return document, or the pair of RET-L03.", "Return overages, or as the pair of RET-L03.", "Returns", "Gain"],
    ["INV-L01", "Inventory", "Full physical inventory shortage", "Shortage found during a full (wall-to-wall) physical inventory.", "Only for full inventory counts; routine counts use CYC codes.", "Inventory Control", "Loss"],
    ["INV-L02", "Inventory", "Confirmed theft / pilferage", "Loss confirmed as theft after investigation.", "Only when theft is confirmed.", "Inventory Control", "Loss"],
    ["INV-L03", "Inventory", "Obsolete / damaged stock write-off", "A planned write-off of obsolete or damaged stock.", "For a decided write-off, not damage found during operations.", "Inventory Control", "Loss"],
    ["INV-L04", "Inventory", "System / unit-of-measure error – loss side", "A data error overstated stock.", "To correct a confirmed system or data error.", "Inventory Control", "Loss"],
    ["INV-G01", "Inventory", "Full physical inventory overage", "Overage found during a full physical inventory.", "Only for full inventory counts.", "Inventory Control", "Gain"],
    ["INV-G02", "Inventory", "System / unit-of-measure error – gain side", "A data error understated stock.", "To correct a confirmed system or data error.", "Inventory Control", "Gain"],
  ];
  const PAIRS = { "VEN-L03": "VEN-G01", "RCV-L03": "RCV-G02", "PCK-L03": "PCK-G01", "RET-L03": "RET-G01" };

  // ---- Deterministic RNG -------------------------------------------------------------------
  let seed = 20261129;
  const rnd = () => { // mulberry32
    seed = (seed + 0x6d2b79f5) | 0;
    let t = Math.imul(seed ^ (seed >>> 15), 1 | seed);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
  const ri = (a, b) => a + Math.floor(rnd() * (b - a + 1));
  function pickWeighted(items, wKey) {
    const total = items.reduce((s, x) => s + x[wKey], 0);
    let r = rnd() * total;
    for (const x of items) { r -= x[wKey]; if (r <= 0) return x; }
    return items[items.length - 1];
  }

  // ---- Synthetic kids-wear catalogue (DEMO) --------------------------------------------------
  const CATALOGUE = [
    ["Baby Clothing", "BAB", [["Baby Cotton Bodysuit 3-Pack", 165], ["Baby Romper Printed", 140], ["Baby Knit Cardigan", 210], ["Newborn Gift Set", 320], ["Baby Sleepsuit Zip", 155], ["Baby Bib & Hat Set", 70]]],
    ["Boys Tops", "BTP", [["Boys Cotton T-Shirt", 85], ["Boys Polo Shirt", 120], ["Boys Hooded Sweatshirt", 230], ["Boys Graphic Long-Sleeve Tee", 110], ["Boys Oxford Shirt", 175]]],
    ["Boys Bottoms", "BBT", [["Boys Slim Denim Jeans", 260], ["Boys Cargo Trousers", 220], ["Boys Jogger Pants", 150], ["Boys Chino Shorts", 130]]],
    ["Girls Tops", "GTP", [["Girls Printed T-Shirt", 80], ["Girls Ruffle Blouse", 145], ["Girls Knit Sweater", 240], ["Girls Sequin Top", 190]]],
    ["Girls Dresses", "GDR", [["Girls Party Dress", 380], ["Girls Denim Pinafore", 250], ["Girls Floral Summer Dress", 210], ["Girls Tulle Skirt Dress", 330]]],
    ["Girls Bottoms", "GBT", [["Girls Leggings 2-Pack", 95], ["Girls Denim Jeans", 240], ["Girls Pleated Skirt", 160]]],
    ["Kids Outerwear", "OUT", [["Kids Puffer Jacket", 620], ["Kids Denim Jacket", 410], ["Kids Fleece Zip Jacket", 290], ["Kids Raincoat", 340]]],
    ["Kids Sleepwear", "SLP", [["Kids Pyjama Set", 175], ["Kids Fleece Pyjama", 210], ["Kids Bathrobe", 260]]],
    ["Kids Footwear", "FTW", [["Kids Canvas Sneakers", 280], ["Kids Sports Shoes", 450], ["Kids Sandals", 190], ["Kids School Shoes", 390], ["Kids Winter Boots", 520]]],
    ["Accessories", "ACC", [["Kids Socks 5-Pack", 60], ["Kids Cap", 75], ["Kids Backpack", 330], ["Hair Accessories Set", 45], ["Kids Sunglasses", 90], ["Kids Belt", 65]]],
  ];
  const PRODUCTS = [];
  let n = 0;
  for (const [cat, code, items] of CATALOGUE) {
    items.forEach(([name, cost], i) => {
      n++;
      const size = cat === "Baby Clothing" ? ["0-6M", "6-12M", "12-18M"][n % 3] : ["2-3Y", "4-5Y", "6-7Y", "8-9Y", "10-11Y"][(n * 3) % 5];
      // Loss-prone weighting: small/high-value items are lost more often (illustrative pattern)
      const w = cat === "Accessories" ? 3.2 : cat === "Kids Footwear" ? 2.6 : cat === "Kids Outerwear" ? 1.6 : 1 + ((n * 7) % 5) / 5;
      PRODUCTS.push({ sku: `KW-${code}-${String(1000 + n * 37).slice(-4)}`, name: `${name} (${size})`, cat, cost, w });
    });
  }

  // ---- Code activity weights (illustrative operating pattern) -------------------------------
  const CODE_W = {
    "CYC-L01": 16, "PCK-L02": 10, "PUT-L01": 9, "RCV-L02": 7, "PCK-L01": 6, "CYC-L02": 5, "RET-L02": 5,
    "VEN-L01": 4, "RCV-L01": 4, "PUT-L02": 3, "RET-L01": 3, "PCK-L03": 3, "RCV-L03": 2, "VEN-L03": 1.5,
    "VEN-L02": 2, "RET-L03": 1.2, "INV-L04": 1, "INV-L02": 0.25,
    "CYC-G01": 9, "PUT-G01": 5, "RCV-G01": 3, "PCK-G02": 2.5, "VEN-G02": 1.5, "INV-G02": 0.8,
  };
  const CODE_LIST = Object.entries(CODE_W).map(([id, w]) => ({ id, w }));
  const QTY = (id) => (id.startsWith("CYC") ? ri(1, 6) : id.startsWith("RCV") || id.startsWith("VEN") ? ri(2, 12) : id === "INV-L04" || id === "INV-G02" ? ri(6, 24) : ri(1, 4));

  // ---- Period of the demo dataset -------------------------------------------------------------
  const START = Date.UTC(2026, 8, 1); // 2026-09-01
  const END = Date.UTC(2026, 10, 30); // 2026-11-30
  const DAY = 86400000;
  const key = (t) => new Date(t).toISOString().slice(0, 10);
  const MISSING_SNAPSHOTS = ["2026-10-09", "2026-11-13"]; // deliberately missing to demonstrate the completeness rule
  const FULL_INVENTORY_DAY = "2026-10-31";               // illustrative wall-to-wall count
  const WRITE_OFF_DAYS = ["2026-09-30", "2026-10-31", "2026-11-30"];

  const moveRows = [["Date", "Reference", "SKU", "Product", "Product Category", "Quantity", "Unit Cost", "Shrinkage Code"]];
  const snapRows = [["Date", "Stock Value"]];
  let ref = 0;
  const unitCost = (p, t) => Math.round(p.cost * (1 + (new Date(t).getUTCMonth() - 8) * 0.015) * 100) / 100; // small historical cost drift
  function addMove(t, h, p, qty, code, opts = {}) {
    ref++;
    const prefix = code === "RTV" ? "WH/RTV" : code === "Pull Back" ? "WH/PB" : "WH/ADJ";
    moveRows.push([`${key(t)} ${String(h).padStart(2, "0")}:${String(ri(0, 59)).padStart(2, "0")}:00`, `${prefix}/2026/${String(ref).padStart(5, "0")}`,
      p.sku, p.name, opts.noCategory ? "" : p.cat, qty, opts.noCost ? "" : unitCost(p, t), code]);
  }

  let stock = 47850000;
  for (let t = START; t <= END; t += DAY) {
    const k = key(t);
    const dow = new Date(t).getUTCDay();
    const lines = dow === 5 ? ri(2, 4) : ri(6, 10); // lighter Friday activity (illustrative)
    for (let i = 0; i < lines; i++) {
      const c = pickWeighted(CODE_LIST, "w").id;
      const p = pickWeighted(PRODUCTS, "w");
      const q = QTY(c);
      const roll = rnd();
      if (roll < 0.045) { addMove(t, ri(8, 18), p, q, ""); continue; }                                    // no code (uncoded)
      if (roll < 0.058) { addMove(t, ri(8, 18), p, q, ["DAMAGED", "CC ADJ", "RCV-L9"][ri(0, 2)]); continue; } // code not in Code Master
      addMove(t, ri(8, 18), p, q, c, { noCost: rnd() < 0.008, noCategory: rnd() < 0.004 });
      if (PAIRS[c]) { const p2 = PRODUCTS[(PRODUCTS.indexOf(p) + 1) % PRODUCTS.length]; addMove(t, ri(8, 18), p2, q, PAIRS[c]); }
    }
    if (k === FULL_INVENTORY_DAY) {
      for (let i = 0; i < 26; i++) addMove(t, ri(9, 20), pickWeighted(PRODUCTS, "w"), ri(2, 14), "INV-L01");
      for (let i = 0; i < 14; i++) addMove(t, ri(9, 20), pickWeighted(PRODUCTS, "w"), ri(1, 9), "INV-G01");
    }
    if (WRITE_OFF_DAYS.includes(k)) for (let i = 0; i < 5; i++) addMove(t, 16, PRODUCTS[ri(0, PRODUCTS.length - 1)], ri(6, 20), "INV-L03");
    // Non-Shrinkage categories (separate reports only)
    if (dow !== 5) {
      for (let i = 0, m = ri(0, 2); i < m; i++) addMove(t, ri(9, 17), PRODUCTS[ri(0, PRODUCTS.length - 1)], ri(4, 30), "RTV", { noCost: rnd() < 0.03 });
      for (let i = 0, m = rnd() < 0.55 ? 1 : 0; i < m; i++) addMove(t, ri(9, 17), PRODUCTS[ri(0, PRODUCTS.length - 1)], ri(6, 36), "Pull Back");
    }
    // Daily stock valuation snapshot (seasonal winter build-up in November)
    stock *= 1 + (rnd() - 0.47) * 0.008 + (new Date(t).getUTCMonth() === 10 ? 0.0021 : 0.0004);
    if (!MISSING_SNAPSHOTS.includes(k)) snapRows.push([k, Math.round(stock * 100) / 100]);
  }
  // One line with no date, to demonstrate the "cannot be placed in a period" data-quality check
  moveRows.push(["", "WH/ADJ/2026/99999", PRODUCTS[3].sku, PRODUCTS[3].name, PRODUCTS[3].cat, 2, PRODUCTS[3].cost, "PCK-L02"]);

  const codeMasterRows = [window.ShrinkageEngine.CODE_MASTER_FIELDS.slice(),
    ...ILLUSTRATIVE_CODES.map(([id, g, d, e, h, dept, type]) => [id, g, d, e, h, dept, type, "Yes", "Active"])];

  const CONFIG = {
    mappingConfirmed: true,
    moves: { sheetName: null, headerRow: 1, columns: { date: "Date", reference: "Reference", sku: "SKU", product: "Product", category: "Product Category", quantity: "Quantity", unitCost: "Unit Cost", shrinkageCode: "Shrinkage Code" } },
    snapshots: { sheetName: null, headerRow: 1, columns: { date: "Date", value: "Stock Value" }, rowsPerDate: "single" },
    nonShrinkage: { column: "Shrinkage Code", categories: { "RTV": ["RTV"], "Pull Back": ["Pull Back"] } },
    nonSnapshotWeekdays: [],
    slashDateOrder: null,
    currencyLabel: "EGP",
  };

  const books = {
    moves: { sheets: [{ name: "DEMO moves", rows: moveRows }], date1904: false },
    snapshots: { sheets: [{ name: "DEMO snapshots", rows: snapRows }], date1904: false },
    codeMaster: { sheets: [{ name: "DEMO illustrative codes", rows: codeMasterRows }], date1904: false },
  };

  window.DemoData = {
    LABEL: "DEMO DATA – NOT ACTUAL COMPANY RESULTS",
    CODE_NOTE: "Illustrative codes from the draft under owner review (Q7a) – not approved company codes",
    ILLUSTRATIVE_CODES, CONFIG, books,
    run: () => window.ShrinkageEngine.run(books, CONFIG),
  };
})();
