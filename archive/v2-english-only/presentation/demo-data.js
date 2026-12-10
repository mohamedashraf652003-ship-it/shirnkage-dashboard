/*
 * DEMO DATA — NOT ACTUAL COMPANY RESULTS.   (v2 — 7 Reference Codes, PROPOSED)
 *
 * Deterministic, synthetic dataset for the management presentation. Shaped like an Odoo adjustment
 * export (with DEMO location names) plus the user-filled "Operation Reference" column, a daily stock
 * valuation export, and the 7-row Reference Master. Calculated by the same engine as the real-data
 * dashboard (dashboard/engine-v2.js), so all approved rules apply.
 *
 * The DEMO location names and column headers below exist only in this file. They are NOT Odoo names
 * and are never used by the real-data dashboard.
 */
(function () {
  "use strict";

  const REFERENCES = [
    ["VEN", "Vendors"], ["RCV", "Receiving"], ["PUT", "Putaway"], ["PCK", "Picking"],
    ["CYC", "Cycle Count"], ["RET", "Returns"], ["INV", "Inventory"],
  ];

  // Illustrative scenarios per reference (DEMO / illustrative only — not approved company policy).
  // Audit item 10 (owner decision 29 Nov 2026): neutral wording only. "scope" is a neutral description of the
  // operation (proposed, pending approval). No usage conditions or procedures are implied. The only usage rule
  // is the owner's R3: assign the code of the operational process responsible for the adjustment.
  const ILLUSTRATIVE_SCENARIOS = {
    VEN: { scope: "Supplier deliveries",
      loss: ["Units missing inside a sealed vendor carton", "Vendor-caused defect found in the warehouse"],
      gain: ["Extra units found inside a sealed vendor carton"] },
    RCV: { scope: "Unloading, checking and booking receipts",
      loss: ["More units booked at receipt than physically arrived", "Items damaged while unloading or checking"],
      gain: ["More units arrived physically than were booked at receipt"] },
    PUT: { scope: "Moving stock to, and placing it in, storage locations",
      loss: ["Stock booked to a location that cannot be found", "Items damaged while being put away"],
      gain: ["Stock found in a location with no system record"] },
    PCK: { scope: "Picking, packing and shipping orders",
      loss: ["More units picked and shipped than the order booked", "Items damaged while being picked or packed"],
      gain: ["Units confirmed as picked but still in the warehouse"] },
    CYC: { scope: "Routine cycle counts of locations",
      loss: ["Count below the system quantity", "Damaged stock found during a count"],
      gain: ["Count above the system quantity"] },
    RET: { scope: "Returned stock coming back into the warehouse",
      loss: ["Fewer units arrived than the return document shows", "Returned item found unsellable"],
      gain: ["More units arrived than the return document shows"] },
    INV: { scope: "Full physical inventory, write-offs and data corrections",
      loss: ["Shortage found in a full physical inventory", "Write-off of obsolete or damaged stock", "System / unit-of-measure error that overstated stock"],
      gain: ["Overage found in a full physical inventory", "System error that understated stock"] },
  };
  // ---- Deterministic RNG (mulberry32) ----
  let seed = 20261129;
  const rnd = () => { seed = (seed + 0x6d2b79f5) | 0; let t = Math.imul(seed ^ (seed >>> 15), 1 | seed); t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t; return ((t ^ (t >>> 14)) >>> 0) / 4294967296; };
  const ri = (a, b) => a + Math.floor(rnd() * (b - a + 1));
  const pickWeighted = (items, k) => { const tot = items.reduce((s, x) => s + x[k], 0); let r = rnd() * tot; for (const x of items) { r -= x[k]; if (r <= 0) return x; } return items[items.length - 1]; };

  // ---- Synthetic kids-wear catalogue (DEMO) ----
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
  for (const [cat, code, items] of CATALOGUE) for (const [name, cost] of items) {
    n++;
    const size = cat === "Baby Clothing" ? ["0-6M", "6-12M", "12-18M"][n % 3] : ["2-3Y", "4-5Y", "6-7Y", "8-9Y", "10-11Y"][(n * 3) % 5];
    const w = cat === "Accessories" ? 3.2 : cat === "Kids Footwear" ? 2.6 : cat === "Kids Outerwear" ? 1.6 : 1 + ((n * 7) % 5) / 5;
    PRODUCTS.push({ sku: `KW-${code}-${String(1000 + n * 37).slice(-4)}`, name: `${name} (${size})`, cat, cost, w });
  }

  // ---- Reference activity pattern (illustrative) ----
  const REF_W = [
    { ref: "CYC", w: 30, gain: 0.4 }, { ref: "PCK", w: 22, gain: 0.15 }, { ref: "PUT", w: 15, gain: 0.35 }, { ref: "RCV", w: 14, gain: 0.25 },
    { ref: "RET", w: 9, gain: 0.2 }, { ref: "VEN", w: 7, gain: 0.2 }, { ref: "INV", w: 3, gain: 0.3 },
  ];
  const QTY = (ref) => (ref === "CYC" ? ri(1, 6) : ref === "RCV" || ref === "VEN" ? ri(2, 12) : ref === "INV" ? ri(4, 18) : ri(1, 4));

  // ---- DEMO locations (not Odoo names) ----
  const BINS = ["DEMO-WH/Stock/A-01-02", "DEMO-WH/Stock/A-03-01", "DEMO-WH/Stock/B-02-04", "DEMO-WH/Stock/C-01-03", "DEMO-WH/Stock/D-04-02", "DEMO-WH/Shipping/Packing"];
  const ADJ = "DEMO-ADJ/Inventory adjustment";
  const VENDOR = "DEMO-Partners/Vendors";
  const PB_SRC = "DEMO-Transit/Pull Back";

  const START = Date.UTC(2026, 8, 1), END = Date.UTC(2026, 10, 30), DAY = 86400000;
  const key = (t) => new Date(t).toISOString().slice(0, 10);
  const MISSING_SNAPSHOTS = ["2026-10-09", "2026-11-13"];
  const FULL_INVENTORY_DAY = "2026-10-31";
  const WRITE_OFF_DAYS = ["2026-09-30", "2026-10-31", "2026-11-30"];

  const HEAD = ["Date", "Reference", "SKU", "Product", "Product Category", "Quantity", "Unit Cost", "From", "To", "Operation Type", "Operation Reference"];
  const moveRows = [HEAD];
  const snapRows = [["Date", "Stock Value"]];
  let refNo = 0;
  const unitCost = (p, t) => Math.round(p.cost * (1 + (new Date(t).getUTCMonth() - 8) * 0.015) * 100) / 100;
  function add(t, p, qty, from, to, opType, ref, o = {}) {
    refNo++;
    const prefix = opType === "DEMO RTV" ? "WH/RTV" : opType === "DEMO Pull Back" ? "WH/PB" : opType === "DEMO Internal Transfer" ? "WH/INT" : "WH/ADJ";
    moveRows.push([`${key(t)} ${String(ri(8, 18)).padStart(2, "0")}:${String(ri(0, 59)).padStart(2, "0")}:00`, `${prefix}/2026/${String(refNo).padStart(5, "0")}`,
      p.sku, p.name, o.noCategory ? "" : p.cat, qty, o.noCost ? "" : unitCost(p, t), from, to, opType, ref]);
  }
  const bin = () => BINS[ri(0, BINS.length - 1)];
  function adjustment(t, p, ref, qty, isGain, o = {}) {
    add(t, p, qty, isGain ? ADJ : bin(), isGain ? bin() : ADJ, "DEMO Inventory Adjustment", o.refOverride !== undefined ? o.refOverride : ref, o);
  }

  let stock = 47850000;
  for (let t = START; t <= END; t += DAY) {
    const k = key(t), dow = new Date(t).getUTCDay();
    const lines = dow === 5 ? ri(2, 4) : ri(6, 10);
    for (let i = 0; i < lines; i++) {
      const rw = pickWeighted(REF_W, "w"), p = pickWeighted(PRODUCTS, "w"), q = QTY(rw.ref), gain = rnd() < rw.gain;
      const roll = rnd();
      if (roll < 0.035) { adjustment(t, p, rw.ref, q, gain, { refOverride: "" }); continue; }                                  // reference left blank
      if (roll < 0.045) { adjustment(t, p, rw.ref, q, gain, { refOverride: ["pck", "RCV1", "CC"][ri(0, 2)] }); continue; }  // invalid reference typed
      if (roll < 0.053) { add(t, p, q, bin(), bin(), "DEMO Internal Transfer", rw.ref); continue; }                           // internal transfer included by mistake
      if (roll < 0.056) { add(t, p, q, ADJ, ADJ, "DEMO Inventory Adjustment", rw.ref); continue; }                            // ADJ -> ADJ
      if (roll < 0.059) { adjustment(t, p, rw.ref, rnd() < 0.5 ? 0 : -q, gain); continue; }                                  // invalid quantity
      adjustment(t, p, rw.ref, q, gain, { noCost: rnd() < 0.008, noCategory: rnd() < 0.004 });
    }
    if (k === FULL_INVENTORY_DAY) {
      for (let i = 0; i < 26; i++) adjustment(t, pickWeighted(PRODUCTS, "w"), "INV", ri(2, 14), false);
      for (let i = 0; i < 14; i++) adjustment(t, pickWeighted(PRODUCTS, "w"), "INV", ri(1, 9), true);
    }
    if (WRITE_OFF_DAYS.includes(k)) for (let i = 0; i < 5; i++) adjustment(t, PRODUCTS[ri(0, PRODUCTS.length - 1)], "INV", ri(6, 20), false);
    if (dow !== 5) {
      for (let i = 0, m = ri(0, 2); i < m; i++) add(t, PRODUCTS[ri(0, PRODUCTS.length - 1)], ri(4, 30), bin(), VENDOR, "DEMO RTV", "", { noCost: rnd() < 0.03 });
      for (let i = 0, m = rnd() < 0.55 ? 1 : 0; i < m; i++) add(t, PRODUCTS[ri(0, PRODUCTS.length - 1)], ri(6, 36), PB_SRC, bin(), "DEMO Pull Back", "");
    }
    stock *= 1 + (rnd() - 0.47) * 0.008 + (new Date(t).getUTCMonth() === 10 ? 0.0021 : 0.0004);
    if (!MISSING_SNAPSHOTS.includes(k)) snapRows.push([k, Math.round(stock * 100) / 100]);
  }
  moveRows.push(["", "WH/ADJ/2026/99999", PRODUCTS[3].sku, PRODUCTS[3].name, PRODUCTS[3].cat, 2, PRODUCTS[3].cost, BINS[0], ADJ, "DEMO Inventory Adjustment", "PCK"]); // no date

  const masterRows = [["Reference Code", "Description", "Status"], ...REFERENCES.map(([c, d]) => [c, d, "Active"])];

  const CONFIG = {
    profileName: "DEMO dataset",
    mappingConfirmed: true,
    referenceSystemApproved: false,
    moves: { sheetName: null, headerRow: 1, columns: { date: "Date", reference: "Reference", sku: "SKU", product: "Product", category: "Product Category", quantity: "Quantity", unitCost: "Unit Cost", sourceLocation: "From", destinationLocation: "To", operationReference: "Operation Reference" } },
    locations: { warehouse: [{ match: "startsWith", text: "DEMO-WH/" }], adj: [{ match: "exact", text: ADJ }] },
    snapshots: { sheetName: null, headerRow: 1, columns: { date: "Date", value: "Stock Value" }, rowsPerDate: "single" },
    nonShrinkage: { mode: "column", column: "Operation Type", categories: { "RTV": ["DEMO RTV"], "Pull Back": ["DEMO Pull Back"] } },
    nonSnapshotWeekdays: [],
    slashDateOrder: null,
    currencyLabel: "EGP",
  };
  const books = {
    moves: { sheets: [{ name: "DEMO moves", rows: moveRows }], date1904: false },
    snapshots: { sheets: [{ name: "DEMO snapshots", rows: snapRows }], date1904: false },
    referenceMaster: { sheets: [{ name: "DEMO Reference Master", rows: masterRows }], date1904: false },
    nonShrink: {},
  };

  window.DemoData = {
    LABEL: "DEMO DATA – NOT ACTUAL COMPANY RESULTS",
    PROPOSED: "Reference Code system – PROPOSED, pending management approval",
    REFERENCES, ILLUSTRATIVE_SCENARIOS, CONFIG, books, DEMO_LOCATIONS: { BINS, ADJ, VENDOR, PB_SRC },
    run: () => window.ShrinkageEngineV2.run(books, CONFIG),
  };
})();
