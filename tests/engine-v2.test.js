/*
 * Automated checks for dashboard/engine-v2.js (Reference Codes v2).
 * Uses its own in-memory TEST data (no files), so it runs from file:// as well.
 * Open tests/engine-v2.test.html in Edge / Chrome. Nothing is written anywhere.
 */
(function () {
  "use strict";
  const E = window.ShrinkageEngineV2;
  const results = [];
  const check = (group, name, ok, detail = "") => results.push({ group, name, ok: !!ok, detail });

  // ---- TEST-only configuration (independent of config.js and test-profile.js) ----
  const CFG = {
    moves: { sheetName: null, headerRow: 1, columns: { date: "D", reference: "Ref", sku: "SKU", product: "Prod", category: "Cat", quantity: "Qty", unitCost: "UC", sourceLocation: "From", destinationLocation: "To", operationReference: "Operation Reference" } },
    locations: { warehouse: [{ match: "startsWith", text: "T-WH/" }], adj: [{ match: "exact", text: "T-ADJ" }, { match: "startsWith", text: "T-WH/ADJ" }] },
    snapshots: { sheetName: null, headerRow: 1, columns: { date: "D", value: "V" }, rowsPerDate: "single" },
    nonShrinkage: { mode: "column", column: "OpType", categories: { "RTV": ["TEST RTV"], "Pull Back": ["TEST Pull Back"] } },
    nonSnapshotWeekdays: [], slashDateOrder: null, currencyLabel: "",
  };
  const H = ["D", "Ref", "SKU", "Prod", "Cat", "Qty", "UC", "From", "To", "OpType", "Operation Reference"];
  const D1 = "2026-11-21 10:00:00"; // Saturday → week 2026-11-21
  const rows = [H];
  const add = (ref, o) => rows.push([o.d === undefined ? D1 : o.d, ref, o.sku === undefined ? "SKU-1" : o.sku, "P1", o.cat === undefined ? "Cat A" : o.cat,
    o.q === undefined ? 2 : o.q, o.uc === undefined ? 10 : o.uc, o.f, o.t, o.op || "ADJ", o.r === undefined ? "PCK" : o.r]);
  const WH = "T-WH/Stock/A", ADJ = "T-ADJ";
  add("valid-loss", { f: WH, t: ADJ, q: 3, uc: 10, r: "PCK" });            // 30 loss PCK
  add("valid-gain", { f: ADJ, t: WH, q: 2, uc: 5, r: "CYC" });             // 10 gain CYC
  add("missing-ref", { f: WH, t: ADJ, q: 1, uc: 7, r: "" });               //  7 loss NO_REF
  add("invalid-ref-lower", { f: WH, t: ADJ, q: 1, uc: 4, r: "pck" });      //  4 loss NO_REF
  add("invalid-ref-rtv", { f: ADJ, t: WH, q: 1, uc: 6, r: "RTV" });        //  6 gain NO_REF
  add("inactive-ref", { f: WH, t: ADJ, q: 1, uc: 9, r: "INV" });           //  9 loss INV (Inactive)
  add("qty-zero", { f: WH, t: ADJ, q: 0 });
  add("qty-negative", { f: WH, t: ADJ, q: -2 });
  add("qty-blank", { f: WH, t: ADJ, q: "" });
  add("missing-cost-loss", { f: WH, t: ADJ, q: 4, uc: "", r: "PCK" });     // loss line, no cost
  add("missing-cost-gain", { f: ADJ, t: WH, q: 1, uc: "", r: "" });        // gain line, no cost, NO_REF
  add("dir-wh-wh", { f: WH, t: "T-WH/Stock/B" });
  add("dir-adj-adj", { f: ADJ, t: ADJ });
  add("dir-neither", { f: WH, t: "T-Vendor" });
  add("dir-src-missing", { f: "", t: ADJ });
  add("dir-ambiguous", { f: "T-WH/ADJ-Temp", t: WH });
  add("missing-sku", { f: WH, t: ADJ, q: 1, uc: 3, sku: "", r: "RET" });   //  3 loss RET
  add("missing-cat", { f: WH, t: ADJ, q: 1, uc: 2, cat: "", r: "RET" });   //  2 loss RET
  add("missing-date", { d: "", f: WH, t: ADJ });
  // RTV / Pull Back – strict matching (audit item 5)
  add("rtv-exact", { f: WH, t: ADJ, op: "TEST RTV", q: 5, uc: 10, r: "RCV" }); // adjustment-like locations, still RTV
  add("rtv-trim", { f: WH, t: "T-Vendor", op: "  TEST RTV  ", q: 1, uc: 10, r: "" });
  add("rtv-case", { f: WH, t: ADJ, op: "test rtv", q: 1, uc: 100, r: "PUT" });   // NOT RTV → shrinkage Loss PUT 100
  add("rtv-spaces", { f: WH, t: "T-Vendor", op: "TEST  RTV", q: 1, uc: 10, r: "" }); // NOT RTV → direction not recognised
  add("pb-exact", { f: "T-Store", t: WH, op: "TEST Pull Back", q: 2, uc: 10, r: "" });
  add("pb-trim", { f: "T-Store", t: WH, op: " TEST Pull Back", q: 1, uc: "", r: "" });
  add("pb-case", { f: ADJ, t: WH, op: "TEST PULL BACK", q: 1, uc: 50, r: "VEN" }); // NOT Pull Back → Gain VEN 50
  add("pb-spaces", { f: "T-Store", t: WH, op: "TEST Pull  Back", q: 1, uc: 10, r: "" }); // NOT Pull Back → direction not recognised

  const snaps = [["D", "V"]];
  for (let d = 21; d <= 27; d++) snaps.push([`2026-11-${d}`, 1000000]);
  const master = (rowsM) => ({ sheets: [{ name: "m", rows: [["Reference Code", "Description", "Status"], ...rowsM] }], date1904: false });
  const VALID = master([["VEN", "Vendors", "Active"], ["RCV", "Receiving", "Active"], ["PUT", "Putaway", "Active"], ["PCK", "Picking", "Active"], ["CYC", "Cycle Count", "Active"], ["RET", "Returns", "Active"], ["INV", "Inventory", "Inactive"]]);
  const BROKEN = master([["VEN", "", "Active"], ["RCV", "Receiving", "Active"], ["PCK", "Picking", "Active"], ["PCK", "Dup", "Active"], ["CYC", "Cycle Count", "Retired"], ["RET", "Returns", "Active"], ["INV", "Inventory", "Active"], ["ABC", "x", "Active"]]);
  const book = (r) => ({ sheets: [{ name: "s", rows: r }], date1904: false });
  const books = (m, r = rows) => ({ moves: book(r), snapshots: book(snaps), referenceMaster: m, nonShrink: {} });

  const R = E.run(books(VALID), CFG);
  const mv = R.data.moves;
  const find = (ref) => [["counted", mv.counted], ["excluded", mv.excluded], ["nonShrink", mv.nonShrink], ["unplaced", mv.unplaced]]
    .map(([g, ls]) => [g, ls.find((l) => l.reference === ref)]).find(([, l]) => l) || [null, null];
  const expect = (group, ref, pred, desc) => { const [g, l] = find(ref); check(group, `${ref}: ${desc}`, l && pred(g, l), l ? `→ ${g}${l.direction ? " " + l.direction : ""}${l.nonShrinkage ? " " + l.nonShrinkage : ""} · ${l.excludedReason || l.refProblem || l.unplacedReason || l.nsQtyProblem || "ok"}` : "line not found"); };

  // ---- Classification ----
  expect("Classification", "valid-loss", (g, l) => g === "counted" && l.direction === "Loss" && l.ref === "PCK" && l.cost === 30, "Warehouse → ADJ = Loss, cost 30");
  expect("Classification", "valid-gain", (g, l) => g === "counted" && l.direction === "Gain" && l.ref === "CYC" && l.cost === 10, "ADJ → Warehouse = Gain, cost 10");
  expect("Classification", "missing-ref", (g, l) => g === "counted" && l.refKey === E.NO_REF && l.refProblem === "Missing reference", "counted under No valid reference");
  expect("Classification", "invalid-ref-lower", (g, l) => g === "counted" && l.refKey === E.NO_REF && /Invalid value "pck"/.test(l.refProblem), "lowercase rejected, still counted");
  expect("Classification", "invalid-ref-rtv", (g, l) => g === "counted" && !l.nonShrinkage && /Invalid value "RTV"/.test(l.refProblem), "\"RTV\" typed as reference is not an RTV line");
  expect("Classification", "inactive-ref", (g, l) => g === "counted" && l.ref === "INV" && l.refStatus === "Inactive" && l.flags.includes("Inactive reference"), "Inactive counted and flagged");
  expect("Classification", "qty-zero", (g, l) => g === "excluded" && l.excludedReason === "Invalid Quantity – zero", "excluded");
  expect("Classification", "qty-negative", (g, l) => g === "excluded" && l.excludedReason === "Invalid Quantity – negative", "excluded");
  expect("Classification", "qty-blank", (g, l) => g === "excluded" && /missing or non-numeric/.test(l.excludedReason), "excluded");
  expect("Classification", "missing-cost-loss", (g, l) => g === "counted" && l.direction === "Loss" && l.cost === null && l.flags.includes("Missing Cost"), "counted line, no cost");
  expect("Classification", "missing-cost-gain", (g, l) => g === "counted" && l.direction === "Gain" && l.cost === null && l.refKey === E.NO_REF, "counted line, no cost, No valid reference");
  expect("Classification", "dir-wh-wh", (g, l) => g === "excluded" && /Warehouse → Warehouse/.test(l.excludedReason), "excluded");
  expect("Classification", "dir-adj-adj", (g, l) => g === "excluded" && /ADJ → ADJ/.test(l.excludedReason), "excluded");
  expect("Classification", "dir-neither", (g, l) => g === "excluded" && /neither/.test(l.excludedReason), "excluded");
  expect("Classification", "dir-src-missing", (g, l) => g === "excluded" && /Source location missing/.test(l.excludedReason), "excluded");
  expect("Classification", "dir-ambiguous", (g, l) => g === "excluded" && /Ambiguous/.test(l.excludedReason), "excluded");
  expect("Classification", "missing-sku", (g, l) => g === "counted" && l.sku === "" && l.flags.includes("Missing SKU"), "counted, flagged Missing SKU, not filled in");
  expect("Classification", "missing-cat", (g, l) => g === "counted" && l.category === "" && l.flags.includes("Missing Category"), "counted, flagged Missing Category, not filled in");
  expect("Classification", "missing-date", (g, l) => g === "unplaced" && l.unplacedReason === "Missing date", "cannot be placed in a period");

  // ---- RTV / Pull Back strict matching (audit item 5) ----
  expect("RTV / Pull Back strict matching", "rtv-exact", (g, l) => g === "nonShrink" && l.nonShrinkage === "RTV" && !l.direction, "exact value → RTV (before shrinkage, despite Warehouse → ADJ)");
  expect("RTV / Pull Back strict matching", "rtv-trim", (g, l) => g === "nonShrink" && l.nonShrinkage === "RTV", "leading/trailing spaces trimmed → RTV");
  expect("RTV / Pull Back strict matching", "rtv-case", (g, l) => g === "counted" && !l.nonShrinkage && l.direction === "Loss", "different case → NOT RTV (classified as shrinkage by direction)");
  expect("RTV / Pull Back strict matching", "rtv-spaces", (g, l) => g === "excluded" && !l.nonShrinkage, "repeated internal spaces → NOT RTV");
  expect("RTV / Pull Back strict matching", "pb-exact", (g, l) => g === "nonShrink" && l.nonShrinkage === "Pull Back", "exact value → Pull Back");
  expect("RTV / Pull Back strict matching", "pb-trim", (g, l) => g === "nonShrink" && l.nonShrinkage === "Pull Back" && l.missingCost, "leading space trimmed → Pull Back (Missing Cost flagged)");
  expect("RTV / Pull Back strict matching", "pb-case", (g, l) => g === "counted" && !l.nonShrinkage && l.direction === "Gain", "different case → NOT Pull Back");
  expect("RTV / Pull Back strict matching", "pb-spaces", (g, l) => g === "excluded" && !l.nonShrinkage, "repeated internal spaces → NOT Pull Back");

  // ---- KPIs and reconciliation (week 2026-11-21) ----
  const p = R.periods.weekly.find((x) => x.id === "2026-11-21");
  const a = R.analyse(p);
  // Loss: valid-loss 30 + missing-ref 7 + invalid-ref-lower 4 + inactive-ref 9 + missing-sku 3 + missing-cat 2 + rtv-case 100 = 155
  // Gain: valid-gain 10 + invalid-ref-rtv 6 + pb-case 50 = 66
  check("KPIs & reconciliation", "Gross Loss Cost = 155.00 (Missing Cost lines carry no cost)", Math.abs(a.totals.loss - 155) < 1e-9, `got ${a.totals.loss}`);
  check("KPIs & reconciliation", "Gross Gain Value = 66.00", Math.abs(a.totals.gain - 66) < 1e-9, `got ${a.totals.gain}`);
  check("KPIs & reconciliation", "Net Adjustment Cost = Gross Loss − Gross Gain = 89.00", Math.abs(a.totals.net - 89) < 1e-9, `got ${a.totals.net}`);
  check("KPIs & reconciliation", "Shrinkage Rate = Net ÷ Average Stock Value × 100 = 0.0089%", Math.abs(a.rate - (89 / 1000000) * 100) < 1e-12 && a.snap.count === 7, `got ${a.rate}, snapshots ${a.snap.count}`);
  check("KPIs & reconciliation", "Loss lines 8 = 7 costed + 1 Missing Cost (counts separate from cost)", a.totals.lossLines === 8 && a.totals.lossCosted === 7 && a.totals.lossMissingCost === 1, JSON.stringify({ l: a.totals.lossLines, c: a.totals.lossCosted, m: a.totals.lossMissingCost }));
  check("KPIs & reconciliation", "Gain lines 4 = 3 costed + 1 Missing Cost", a.totals.gainLines === 4 && a.totals.gainCosted === 3 && a.totals.gainMissingCost === 1, JSON.stringify({ l: a.totals.gainLines, c: a.totals.gainCosted, m: a.totals.gainMissingCost }));
  check("KPIs & reconciliation", "Loss reconciliation: 7 codes + No valid reference = Gross Loss", a.recon.loss.ok && Math.abs(a.recon.loss.total.cost - 155) < 1e-9, `Σ ${a.recon.loss.total.cost}`);
  check("KPIs & reconciliation", "Gain reconciliation: 7 codes + No valid reference = Gross Gain", a.recon.gain.ok && Math.abs(a.recon.gain.total.cost - 66) < 1e-9, `Σ ${a.recon.gain.total.cost}`);
  const nr = a.recon.loss.rows.find((r) => r.code === E.NO_REF), gr = a.recon.gain.rows.find((r) => r.code === E.NO_REF);
  check("KPIs & reconciliation", "No valid reference: Loss 11.00 (2 lines), Gain 6.00 (2 lines, 1 Missing Cost)", Math.abs(nr.cost - 11) < 1e-9 && nr.lines === 2 && Math.abs(gr.cost - 6) < 1e-9 && gr.lines === 2 && gr.missingCost === 1, JSON.stringify({ nr, gr }));
  const rtv = a.nonShrinkReports.RTV, pb = a.nonShrinkReports["Pull Back"];
  check("KPIs & reconciliation", "RTV report: 2 lines, cost 60.00, excluded from KPIs", rtv.count === 2 && Math.abs(rtv.cost - 60) < 1e-9, JSON.stringify({ c: rtv.count, cost: rtv.cost }));
  check("KPIs & reconciliation", "Pull Back report: 2 lines, cost 20.00, 1 Missing Cost", pb.count === 2 && Math.abs(pb.cost - 20) < 1e-9 && pb.missingCost === 1, JSON.stringify({ c: pb.count, cost: pb.cost, mc: pb.missingCost }));
  check("KPIs & reconciliation", "Every breakdown (Reference, Loss vs Gain, SKU, Category) sums to the KPIs", a.breakdowns.every((b) => { const s = b.rows.reduce((t, r) => [t[0] + r.loss, t[1] + r.gain], [0, 0]); return Math.abs(s[0] - a.totals.loss) < 1e-9 && Math.abs(s[1] - a.totals.gain) < 1e-9; }));
  check("KPIs & reconciliation", "Missing SKU / Category lines stay in the KPIs under the ⚠ Missing buckets", a.breakdowns.find((b) => b.id === "sku").rows.some((r) => r.key.startsWith("⚠") && r.loss === 3) && a.breakdowns.find((b) => b.id === "category").rows.some((r) => r.key.startsWith("⚠") && r.loss === 2));

  // ---- Independence of the reference and the master ----
  const tot = (RR) => { const x = RR.analyse(RR.periods.weekly[0]); return [x.totals.loss, x.totals.gain, x.totals.lossLines, x.totals.gainLines].join("/"); };
  const flipped = rows.map((r, i) => (i === 0 ? r : [...r.slice(0, 10), "VEN"]));
  check("Independence", "Changing every Operation Reference never changes Loss/Gain totals", tot(E.run(books(VALID, flipped), CFG)) === tot(R));
  const RB = E.run(books(BROKEN), CFG);
  check("Independence", "BROKEN Reference Master: same KPI totals", tot(RB) === tot(R));
  check("Independence", "BROKEN master: errors for PUT missing, PCK duplicated, CYC invalid status, ABC extra", RB.data.master.rowErrors.length === 4 && !RB.data.master.valid, RB.data.master.rowErrors.join(" | "));
  check("Independence", "No Reference Master: same KPI totals", tot(E.run(books(null), CFG)) === tot(R));

  // ---- Real configuration: nothing invented, nothing classified ----
  const REAL = window.SHRINKAGE_CONFIG;
  const odooFields = [...Object.entries(REAL.moves.columns).filter(([k]) => k !== "operationReference"), ...Object.entries(REAL.snapshots.columns)];
  check("Real configuration", "All Odoo column headers are NOT SET (null)", odooFields.every(([, v]) => v == null), odooFields.filter(([, v]) => v != null).map(([k]) => k).join(", "));
  check("Real configuration", "Warehouse and ADJ location rules are empty", !REAL.locations.warehouse.length && !REAL.locations.adj.length);
  check("Real configuration", "RTV / Pull Back column and values are NOT SET", REAL.nonShrinkage.column == null && Object.values(REAL.nonShrinkage.categories).every((v) => !v.length));
  const RR = E.run(books(VALID), REAL);
  check("Real configuration", "With the real config, no line is classified", RR.data.moves.counted.length === 0 && RR.data.moves.nonShrink.length === 0 && RR.periods.weekly.length === 0);

  // ---- render ----
  const passed = results.filter((r) => r.ok).length;
  const groups = [...new Set(results.map((r) => r.group))];
  const esc = (s) => String(s).replace(/[&<>]/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;" }[c]));
  document.getElementById("summary").innerHTML = `<b class="${passed === results.length ? "pass" : "fail"}" id="result" data-result="${passed === results.length ? "PASS" : "FAIL"}">${passed} / ${results.length} checks passed</b>`;
  document.getElementById("out").innerHTML = groups.map((g) => `<h2>${esc(g)}</h2><table>${results.filter((r) => r.group === g).map((r) => `<tr class="${r.ok ? "pass" : "fail"}"><td>${r.ok ? "PASS" : "FAIL"}</td><td>${esc(r.name)}</td><td class="d">${esc(r.detail)}</td></tr>`).join("")}</table>`).join("");
})();
