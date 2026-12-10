/* Real-data dashboard UI (Reference Codes v2). No business rules live here — see engine-v2.js. */
(function () {
  "use strict";
  const E = window.ShrinkageEngineV2;
  const PROFILES = { real: window.SHRINKAGE_CONFIG, test: window.SHRINKAGE_TEST_PROFILE };
  const $ = (id) => document.getElementById(id);
  const books = { moves: null, snapshots: null, referenceMaster: null, nonShrink: {} };
  const state = { profile: "real", ptype: "weekly", periodId: null, tab: "summary", result: null };
  let tableRegistry = [];
  const CFG = () => PROFILES[state.profile];

  // ---- formatting ----
  const esc = (s) => String(s == null ? "" : s).replace(/[&<>"']/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[c]));
  const cur = () => (CFG().currencyLabel ? " " + CFG().currencyLabel : "");
  const money = (v) => (v == null ? "—" : v.toLocaleString("en-US", { minimumFractionDigits: 2, maximumFractionDigits: 2 }));
  const num = (v) => (v == null ? "—" : v.toLocaleString("en-US", { maximumFractionDigits: 3 }));
  const pct = (v) => (v == null ? "n/a" : v.toLocaleString("en-US", { minimumFractionDigits: 3, maximumFractionDigits: 3 }) + " %");
  const raw = (v) => (v == null ? "" : String(v));

  // ---- file loading ----
  function bindLoader(inputId, statusId, assign) {
    $(inputId).addEventListener("change", async (ev) => {
      const file = ev.target.files[0];
      if (!file) return;
      const st = $(statusId);
      st.textContent = "Reading…"; st.className = "lstatus";
      try { assign(await window.SheetReader.readFile(file)); st.textContent = "✓ " + file.name; st.className = "lstatus ok"; }
      catch (e) { assign(null); st.textContent = "✗ " + e.message; st.className = "lstatus bad"; }
      recompute();
    });
  }
  bindLoader("f-moves", "s-moves", (b) => (books.moves = b));
  bindLoader("f-snapshots", "s-snapshots", (b) => (books.snapshots = b));
  bindLoader("f-referenceMaster", "s-referenceMaster", (b) => (books.referenceMaster = b));
  for (const cat of ["RTV", "Pull Back"]) bindLoader("f-ns-" + cat, "s-ns-" + cat, (b) => (books.nonShrink[cat] = b));
  $("profile").addEventListener("change", (e) => { state.profile = e.target.value; recompute(); });

  function recompute() {
    document.querySelectorAll(".loader.ns").forEach((el) => (el.hidden = (CFG().nonShrinkage || {}).mode !== "separateFiles"));
    state.result = E.run(books, CFG());
    const ps = state.result.periods[state.ptype];
    if (!ps.find((p) => p.id === state.periodId)) state.periodId = ps.length ? ps[ps.length - 1].id : null;
    render();
  }
  document.querySelectorAll("[data-ptype]").forEach((b) => b.addEventListener("click", () => {
    state.ptype = b.dataset.ptype;
    document.querySelectorAll("[data-ptype]").forEach((x) => x.classList.toggle("on", x === b));
    state.periodId = null; recompute();
  }));
  $("period").addEventListener("change", (e) => { state.periodId = e.target.value; render(); });

  const TABS = () => [
    ["summary", "Summary"], ["reference", "Loss & Gain by Reference Code"], ["breakdowns", "Breakdowns"], ["top10", "Top 10 Loss Products"],
    ["unclassified", "Unclassified Adjustments"], ["missingcost", "Missing Cost"], ["daily", "Daily follow-up"],
    ...state.result.data.moves.categories.map((c) => ["ns:" + c, c + " report"]),
    ["periods", "All periods"], ["quality", "Data quality"],
  ];

  // ---- banners ----
  function banners() {
    const out = [];
    const r = state.result, cfg = CFG();
    if (cfg.isTest) out.push(["test", "<b>TEST PROFILE.</b> Fake column and location names for the files in <code>sample_data/</code> only. Not an Odoo mapping. Do not use for real data."]);
    if (!cfg.referenceSystemApproved) out.push(["warn", "<b>Reference Code system: PROPOSED, pending management approval.</b> The 7 Reference Codes (VEN, RCV, PUT, PCK, CYC, RET, INV) are not yet approved by management."]);
    if (!cfg.isTest && !cfg.mappingConfirmed) out.push(["warn", "<b>Odoo mapping not confirmed (H1).</b> Odoo column names and location rules in <code>dashboard/config.js</code> are NOT SET until real exports are checked. Nothing is filled in."]);
    if (!r.data.moves.locationRules.configured) out.push(["bad", "<b>Location rules not configured.</b> Without Warehouse and ADJ rules no adjustment can be classified as Loss or Gain. All adjustments are Unclassified and excluded from the KPIs."]);
    const m = r.data.master;
    if (!m.valid) out.push(["bad", `<b>Reference Master validation error.</b> ${[...m.fileErrors, ...m.rowErrors].map(esc).join(" ")} Affected adjustments stay in the KPIs under "No valid reference". See Data quality.`]);
    for (const e of [...r.data.moves.fileErrors, ...r.data.snapshots.fileErrors]) out.push(["bad", esc(e)]);
    for (const w of [...r.data.moves.warnings, ...r.data.snapshots.warnings]) out.push(["info", esc(w)]);
    if (!books.moves) out.push(["info", "Load the move history file to see adjustments."]);
    if (!books.snapshots) out.push(["info", "Load the daily stock snapshot file to calculate Average Stock Value and the Shrinkage Rate."]);
    $("banners").innerHTML = out.map(([k, h]) => `<div class="banner ${k}">${h}</div>`).join("");
  }

  // ---- table helper (CSV export) ----
  function table(title, cols, rows, opts = {}) {
    const id = tableRegistry.length;
    tableRegistry.push({ title, cols, rows });
    const head = cols.map((c) => `<th class="${c.num ? "n" : ""}">${esc(c.h)}</th>`).join("");
    const body = rows.length
      ? rows.map((r) => `<tr class="${opts.rowClass ? opts.rowClass(r) : ""}">${cols.map((c) => `<td class="${c.num ? "n" : ""}">${c.html ? c.html(r) : esc(c.f(r))}</td>`).join("")}</tr>`).join("")
      : `<tr><td colspan="${cols.length}" class="empty">${esc(opts.empty || "No rows.")}</td></tr>`;
    const foot = opts.total ? `<tfoot><tr>${cols.map((c, i) => `<td class="${c.num ? "n" : ""}">${i === 0 ? "Total" : c.t ? esc(c.t(rows)) : ""}</td>`).join("")}</tr></tfoot>` : "";
    return `<div class="tblwrap"><div class="tblhead"><h3>${esc(title)}</h3>${rows.length ? `<button class="csv" data-csv="${id}">Download CSV</button>` : ""}</div>
      ${opts.note ? `<p class="note">${opts.note}</p>` : ""}
      <div class="scroll"><table><thead><tr>${head}</tr></thead><tbody>${body}</tbody>${foot}</table></div></div>`;
  }
  document.addEventListener("click", (e) => {
    const b = e.target.closest("[data-csv]");
    if (!b) return;
    const t = tableRegistry[+b.dataset.csv];
    const q = (v) => { const s = String(v == null ? "" : v); return /[",\n]/.test(s) ? `"${s.replace(/"/g, '""')}"` : s; };
    const csv = [t.cols.map((c) => q(c.h)).join(","), ...t.rows.map((r) => t.cols.map((c) => q(c.raw ? c.raw(r) : c.f ? c.f(r) : "")).join(","))].join("\r\n");
    const a = document.createElement("a");
    a.href = URL.createObjectURL(new Blob(["﻿" + csv], { type: "text/csv" }));
    a.download = t.title.replace(/[^\w\- ]+/g, "").trim().replace(/\s+/g, "_") + ".csv";
    a.click();
  });

  const sumOf = (k, fmt = money) => (rows) => fmt(rows.reduce((s, r) => s + (r[k] || 0), 0));
  const measureCols = () => [
    { h: "Gross Loss Cost" + cur(), num: true, f: (r) => money(r.loss), raw: (r) => r.loss.toFixed(2), t: sumOf("loss") },
    { h: "Gross Gain Value" + cur(), num: true, f: (r) => money(r.gain), raw: (r) => r.gain.toFixed(2), t: sumOf("gain") },
    { h: "Net Adjustment Cost" + cur(), num: true, f: (r) => money(r.net), raw: (r) => r.net.toFixed(2), t: sumOf("net") },
    { h: "Loss lines", num: true, f: (r) => r.lossLines, t: sumOf("lossLines", String) },
    { h: "Gain lines", num: true, f: (r) => r.gainLines, t: sumOf("gainLines", String) },
    { h: "Missing Cost lines", num: true, f: (r) => r.missingCost, t: sumOf("missingCost", String) },
  ];
  const lineCols = (extra = []) => [
    { h: "Row", num: true, f: (l) => l.row },
    { h: "Date", f: (l) => l.dateKey || raw(l.dateRaw) },
    { h: "Reference", f: (l) => l.reference },
    { h: "SKU", f: (l) => l.sku || E.MISSING },
    { h: "Product", f: (l) => l.product },
    { h: "Category", f: (l) => l.category || E.MISSING },
    { h: "Source location", f: (l) => l.src || E.MISSING },
    { h: "Destination location", f: (l) => l.dst || E.MISSING },
    { h: "Qty (as in file)", num: true, f: (l) => (l.qty == null ? raw(l.qtyRaw) || E.MISSING : num(l.qty)) },
    { h: "Unit cost", num: true, f: (l) => (l.unitCost == null ? "Missing Cost" : money(l.unitCost)) },
    { h: "Adjustment Cost" + cur(), num: true, f: (l) => (l.cost == null ? (l.unitCost == null ? "Missing Cost" : "—") : money(l.cost)), raw: (l) => (l.cost == null ? "" : l.cost.toFixed(2)) },
    { h: "Operation Reference (as in file)", f: (l) => raw(l.refRaw) },
    ...extra,
  ];
  function reconTable(rc) {
    const name = rc.direction === "Loss" ? "Gross Loss Cost" : "Gross Gain Value";
    const status = rc.ok ? `<span class="ok">✓ Reconciled: Σ cost = ${name} (${money(rc.kpi)})</span>` : `<span class="badtxt">✗ Reconciliation failed: Σ cost ${money(rc.total.cost)} vs ${name} ${money(rc.kpi)} (difference ${money(rc.difference)})</span>`;
    return table(`Reconciliation – ${rc.direction}`, [
      { h: "Reference Code", f: (r) => (r.code === E.NO_REF ? "⚠ " + r.code : r.code) },
      { h: `${rc.direction} lines`, num: true, f: (r) => r.lines, t: () => rc.total.lines },
      { h: "Costed lines", num: true, f: (r) => r.costed, t: () => rc.total.costed },
      { h: "Missing Cost lines (not in cost)", num: true, f: (r) => r.missingCost, t: () => rc.total.missingCost },
      { h: `${rc.direction} cost${cur()}`, num: true, f: (r) => money(r.cost), raw: (r) => r.cost.toFixed(2), t: () => money(rc.total.cost) },
    ], rc.rows, { total: true, note: status + " · Line counts are shown separately from costs; Missing Cost lines are excluded from the cost reconciliation." });
  }

  // ---- views ----
  const kpi = (label, value, sub, cls = "") => `<div class="kpi ${cls}"><div class="kl">${esc(label)}</div><div class="kv">${value}</div>${sub ? `<div class="ks">${sub}</div>` : ""}</div>`;

  function viewSummary(a) {
    const s = a.snap, t = a.totals;
    const flags = [];
    if (!s.complete) flags.push(`<div class="banner bad"><b>Incomplete period:</b> ${s.missing.length} of ${s.expected} expected daily snapshots are missing. Average Stock Value uses only the ${s.count} available snapshots (no estimates).</div>`);
    if (t.missingCost) flags.push(`<div class="banner bad"><b>${t.missingCost} Loss/Gain line(s) have Missing Cost.</b> They are counted as lines but are not in any cost KPI (no substitute cost). See Missing Cost.</div>`);
    if (a.refToCorrect.length) flags.push(`<div class="banner warn"><b>${a.refToCorrect.length} line(s) have no valid Operation Reference.</b> They <b>are</b> included in the KPIs (direction is known) under "No valid reference" and listed in Unclassified for correction.</div>`);
    if (a.excluded.length) flags.push(`<div class="banner warn"><b>${a.excluded.length} line(s) are Unclassified and excluded from the KPIs</b> (direction not recognised or invalid quantity). See Unclassified Adjustments.</div>`);
    if (a.inactiveRefLines) flags.push(`<div class="banner info">${a.inactiveRefLines} line(s) use an Inactive Reference Code (still valid for history and counted).</div>`);
    if (!a.recon.loss.ok || !a.recon.gain.ok) flags.push(`<div class="banner bad"><b>Reconciliation failed.</b> See Loss & Gain by Reference Code.</div>`);
    return `${flags.join("")}
      <div class="kpis">
        ${kpi("Gross Loss Cost" + cur(), money(t.loss), `${t.lossCosted} costed of ${t.lossLines} Loss line(s)`, "loss")}
        ${kpi("Gross Gain Value" + cur(), money(t.gain), `${t.gainCosted} costed of ${t.gainLines} Gain line(s)`, "gain")}
        ${kpi("Net Adjustment Cost" + cur(), money(t.net), "Gross Loss − Gross Gain")}
        ${kpi("Average Stock Value" + cur(), s.average == null ? "no snapshots" : money(s.average), `${s.count} snapshot(s) used · ${s.expected} expected`, s.complete ? "" : "warnk")}
        ${kpi("Shrinkage Rate", pct(a.rate), "Net ÷ Average Stock Value × 100" + (s.complete ? "" : " · <b>incomplete period</b>"), s.complete && t.lines ? "rate" : "rate warnk")}
      </div>
      <p class="note">Loss / Gain comes only from the Odoo Source → Destination direction. RTV and Pull Back are excluded (${Object.entries(a.nonShrinkReports).map(([c, r]) => `${esc(c)}: ${r.count} line(s), ${money(r.cost)}${cur()}`).join(" · ")}).</p>
      ${table("Loss vs Gain", [{ h: "Adjustment type (from direction)", f: (r) => r.label }, ...measureCols()], a.breakdowns.find((b) => b.id === "type").rows, { total: true })}`;
  }

  function viewReference(a) {
    const refCol = { h: "Reference Code", f: (r) => r.label };
    const lossRows = a.byRef.slice().sort((x, y) => y.loss - x.loss);
    const gainRows = a.byRef.slice().sort((x, y) => y.gain - x.gain);
    return `<p class="note">The 7 Reference Codes are used for grouping only. They never decide Loss or Gain. Lines without a valid reference stay in the KPIs under "⚠ No valid reference".</p>` +
      table("Loss by Reference Code", [refCol, { h: "Gross Loss Cost" + cur(), num: true, f: (r) => money(r.loss), raw: (r) => r.loss.toFixed(2), t: sumOf("loss") }, { h: "Loss lines", num: true, f: (r) => r.lossLines, t: sumOf("lossLines", String) }, { h: "Missing Cost lines", num: true, f: (r) => r.lossMissingCost, t: sumOf("lossMissingCost", String) }, { h: "Share of Gross Loss", num: true, f: (r) => (a.totals.loss ? ((r.loss / a.totals.loss) * 100).toFixed(1) + " %" : "—") }], lossRows, { total: true }) +
      table("Gain by Reference Code", [refCol, { h: "Gross Gain Value" + cur(), num: true, f: (r) => money(r.gain), raw: (r) => r.gain.toFixed(2), t: sumOf("gain") }, { h: "Gain lines", num: true, f: (r) => r.gainLines, t: sumOf("gainLines", String) }, { h: "Missing Cost lines", num: true, f: (r) => r.gainMissingCost, t: sumOf("gainMissingCost", String) }], gainRows, { total: true }) +
      table("Reference Code breakdown", [refCol, ...measureCols()], a.byRef, { total: true }) +
      reconTable(a.recon.loss) + reconTable(a.recon.gain);
  }

  function viewBreakdowns(a) {
    return a.breakdowns.map((b) => table(`By ${b.title}`, [{ h: b.title, f: (r) => r.label }, ...measureCols()], b.rows, { total: true, empty: "No Loss/Gain lines in this period." })).join("");
  }

  function viewTop10(a) {
    return table("Top 10 Loss Products (by Gross Loss Cost)", [{ h: "#", num: true, f: (r) => a.top10Products.indexOf(r) + 1 }, { h: "Product / SKU", f: (r) => r.label }, { h: "Gross Loss Cost" + cur(), num: true, f: (r) => money(r.loss), raw: (r) => r.loss.toFixed(2) }, { h: "Loss lines", num: true, f: (r) => r.lossLines }], a.top10Products, { empty: "No costed Loss lines in this period." });
  }

  function viewUnclassified(a) {
    const byReason = (lines, key) => { const m = new Map(); for (const l of lines) { const k = l[key]; const r = m.get(k) || { reason: k, lines: 0, cost: 0 }; r.lines++; r.cost += l.cost || 0; m.set(k, r); } return Array.from(m.values()); };
    return `<p class="note">Two different groups. <b>Excluded from KPIs</b>: the Loss/Gain direction could not be recognised or the quantity is invalid, so the line cannot be costed as Loss or Gain. <b>Counted in KPIs, reference to correct</b>: the direction is valid, but the Operation Reference is missing or invalid. Nothing is ever corrected or assigned automatically.</p>` +
      table("A · Excluded from KPIs – summary", [{ h: "Reason", f: (r) => r.reason }, { h: "Lines", num: true, f: (r) => r.lines }], byReason(a.excluded, "excludedReason"), { empty: "None in this period." }) +
      table("A · Excluded from KPIs – lines", lineCols([{ h: "Reason", f: (l) => l.excludedReason }]), a.excluded, { empty: "None in this period." }) +
      table("B · Counted in KPIs, reference to correct – summary", [{ h: "Reason", f: (r) => r.reason }, { h: "Lines", num: true, f: (r) => r.lines }, { h: "Cost in KPIs" + cur(), num: true, f: (r) => money(r.cost) }], byReason(a.refToCorrect, "refProblem"), { empty: "None in this period." }) +
      table("B · Counted in KPIs, reference to correct – lines", lineCols([{ h: "Direction", f: (l) => l.direction }, { h: "Reference problem", f: (l) => l.refProblem }]), a.refToCorrect, { empty: "None in this period." });
  }

  function viewMissingCost(a) {
    const kind = (l) => (l.nonShrinkage ? l.nonShrinkage : `${l.direction} · ${l.ref || "No valid reference"}`);
    return `<p class="note">Lines whose historical unit cost is missing. They are counted as lines in the operational reports, but are never in Gross Loss, Gross Gain, Net or the Shrinkage Rate. No cost is estimated or substituted.</p>` +
      table("Missing Cost lines", lineCols([{ h: "Line type", f: kind }]), a.missingCostLines, { empty: "No Missing Cost lines in this period." });
  }

  function viewDaily(a) {
    return (a.snap.missing.length ? table("Missing daily snapshots", [{ h: "Date", f: (r) => r.date }, { h: "Reason", f: (r) => r.reason }], a.snap.missing) : "") +
      table("Daily follow-up", [
        { h: "Date", f: (r) => r.date }, { h: "Day", f: (r) => r.weekday }, ...measureCols(),
        { h: "No valid reference (counted)", num: true, f: (r) => r.refToCorrect, t: sumOf("refToCorrect", String) },
        { h: "Excluded (unclassified)", num: true, f: (r) => r.excluded, t: sumOf("excluded", String) },
        { h: "RTV / Pull Back lines", num: true, f: (r) => r.nonShrink, t: sumOf("nonShrink", String) },
        { h: "Stock snapshot" + cur(), num: true, f: (r) => (r.snapshot == null ? (r.snapshotIssue ? "Invalid" : "Missing") : money(r.snapshot)) },
      ], a.daily, { total: true, rowClass: (r) => (r.snapshot == null ? "miss" : ""), note: "Daily follow-up shows measures only; the Shrinkage Rate is reported weekly and monthly." });
  }

  function viewNonShrink(a, cat) {
    const r = a.nonShrinkReports[cat], cfg = CFG();
    const how = cfg.nonShrinkage.mode === "separateFiles" ? `its own ${esc(cat)} export file` : `column "${esc(cfg.nonShrinkage.column || "NOT SET")}" = ${(cfg.nonShrinkage.categories[cat] || []).map((v) => `"${esc(v)}"`).join(", ") || "(no values set)"}`;
    return `<div class="banner info"><b>${esc(cat)}</b> is a Non-Shrinkage Category. It is checked <b>before</b> shrinkage classification and is excluded from the Shrinkage Rate and every shrinkage view. Recognised by ${how}.</div>
      <div class="kpis">${kpi("Lines", r.count)}${kpi("Quantity (valid lines)", num(r.qty))}${kpi("Cost" + cur(), money(r.cost), "costed, valid-quantity lines")}${kpi("Missing Cost lines", r.missingCost, "", r.missingCost ? "warnk" : "")}${kpi("Invalid Quantity lines", r.invalidQty, "not in this report's cost", r.invalidQty ? "warnk" : "")}</div>` +
      table(`${cat} lines`, lineCols([{ h: "Flags", f: (l) => l.flags.join(", ") }]), r.lines, { empty: `No ${cat} lines in this period.` });
  }

  function viewPeriods() {
    const res = state.result;
    const rows = res.periods[state.ptype].map((p) => ({ p, a: res.analyse(p) }));
    return table(`All ${state.ptype} periods`, [
      { h: "Period", f: (r) => r.p.label },
      { h: "Gross Loss Cost" + cur(), num: true, f: (r) => money(r.a.totals.loss) },
      { h: "Gross Gain Value" + cur(), num: true, f: (r) => money(r.a.totals.gain) },
      { h: "Net Adjustment Cost" + cur(), num: true, f: (r) => money(r.a.totals.net) },
      { h: "Average Stock Value" + cur(), num: true, f: (r) => money(r.a.snap.average) },
      { h: "Snapshots used / expected", num: true, f: (r) => `${r.a.snap.count} / ${r.a.snap.expected}` },
      { h: "Shrinkage Rate", num: true, f: (r) => pct(r.a.rate) },
      { h: "Snapshot status", f: (r) => (r.a.snap.complete ? "Complete" : "INCOMPLETE") },
      { h: "Missing Cost lines", num: true, f: (r) => r.a.totals.missingCost },
      { h: "No valid reference", num: true, f: (r) => r.a.refToCorrect.length },
      { h: "Excluded (unclassified)", num: true, f: (r) => r.a.excluded.length },
      { h: "Reconciliation", f: (r) => (r.a.recon.loss.ok && r.a.recon.gain.ok ? "✓" : "✗ FAILED") },
    ], rows, { rowClass: (r) => (r.a.snap.complete ? "" : "miss") });
  }

  function viewQuality(a) {
    const d = state.result.data, cfg = CFG();
    const mapRows = (section, cols, mapping) => Object.entries(cols).map(([f, h]) => ({ section, field: f, header: h == null ? "" : h, status: mapping ? mapping.status[f] : h == null ? "NOT SET" : "File not loaded" }));
    const mapping = [...mapRows("Move history", cfg.moves.columns, d.moves.mapping), ...mapRows("Snapshots", cfg.snapshots.columns, d.snapshots.mapping)];
    const locRules = ["warehouse", "adj"].flatMap((side) => (cfg.locations[side] || []).map((e) => ({ side: side === "adj" ? "ADJ" : "Warehouse", match: e.match, text: e.text })));
    const all = [...d.moves.counted, ...d.moves.excluded, ...d.moves.nonShrink, ...d.moves.unplaced];
    const flagCounts = new Map();
    for (const l of all) for (const f of l.flags) flagCounts.set(f, (flagCounts.get(f) || 0) + 1);
    const counted = d.moves.counted;
    const ps = state.result.periods[state.ptype].map((p) => ({ p, a: state.result.analyse(p) }));
    const m = d.master;
    return table("Column mapping (" + cfg.profileName + ")", [{ h: "File", f: (r) => r.section }, { h: "Field", f: (r) => r.field }, { h: "Configured header", f: (r) => r.header || "NOT SET" }, { h: "Status", f: (r) => r.status }], mapping, { rowClass: (r) => (r.status === "Found" ? "" : "miss") }) +
      (d.moves.mapping ? `<p class="note">Headers found in the move history file: ${d.moves.mapping.headers.map((h) => `<code>${esc(h)}</code>`).join(" ")}</p>` : "") +
      table("Location rules", [{ h: "Side", f: (r) => r.side }, { h: "Match", f: (r) => r.match }, { h: "Text", f: (r) => r.text }], locRules, { empty: "NOT SET – no Warehouse / ADJ rules configured. Every adjustment is Unclassified." }) +
      table("Source → Destination combinations found (all periods)", [{ h: "Source location", f: (r) => r.src || E.MISSING }, { h: "Destination location", f: (r) => r.dst || E.MISSING }, { h: "Classification", f: (r) => r.classification }, { h: "Lines", num: true, f: (r) => r.lines }],
        Array.from(d.moves.combos.values()).sort((x, y) => y.lines - x.lines), { rowClass: (r) => (r.classification.startsWith("Unclassified") ? "miss" : ""), empty: "No adjustment lines loaded.", note: "Includes every non-RTV / non-Pull Back line with a date. Unrecognised combinations are never guessed." }) +
      table("Reference Master validation", [{ h: "Check", f: (r) => r[0] }, { h: "Result", f: (r) => r[1] }], [
        ["Loaded", m.loaded ? "Yes" : "NO"],
        ["All 7 codes exactly once, valid Status", m.valid ? "✓ Valid" : "✗ Master Validation error"],
        ...m.fileErrors.map((e) => ["File error", e]), ...m.rowErrors.map((e) => ["Error", e]), ...m.warnings.map((w) => ["Warning", w]),
        ...E.REFERENCE_CODES.map((c) => [c, m.codes.has(c) ? `${m.codes.get(c).status} — ${m.codes.get(c).description}` : `UNAVAILABLE: ${m.unavailable.get(c)}`]),
      ], { rowClass: (r) => (/^(File error|Error)$/.test(r[0]) || String(r[1]).startsWith("UNAVAILABLE") || String(r[1]).startsWith("✗") ? "miss" : "") }) +
      table("Reference and quantity checks (all periods)", [{ h: "Check", f: (r) => r[0] }, { h: "Result", num: true, f: (r) => r[1] }], [
        ["Loss/Gain lines (direction + quantity valid)", counted.length],
        ["Lines with no valid reference (counted in KPIs)", counted.filter((l) => !l.ref).length],
        ["Lines using an Inactive reference (counted)", counted.filter((l) => l.refStatus === "Inactive").length],
        ["Excluded – Invalid Quantity", d.moves.excluded.filter((l) => l.excludedGroup === "Invalid Quantity").length],
        ["Excluded – Direction not recognised", d.moves.excluded.filter((l) => l.excludedGroup === "Direction not recognised").length],
        ["RTV / Pull Back lines", d.moves.nonShrink.length],
        ["Lines with no usable date", d.moves.unplaced.length],
        ...Array.from(flagCounts.entries()).map(([f, n]) => [`Flag: ${f}`, n]),
      ]) +
      `<h2 class="sec">Reconciliation – ${esc(a ? a.period.label : "no period")}</h2>` + (a ? reconTable(a.recon.loss) + reconTable(a.recon.gain) : "") +
      table(`Reconciliation status – all ${state.ptype} periods`, [{ h: "Period", f: (r) => r.p.label }, { h: "Loss", f: (r) => (r.a.recon.loss.ok ? "✓" : "✗ " + money(r.a.recon.loss.difference)) }, { h: "Gain", f: (r) => (r.a.recon.gain.ok ? "✓" : "✗ " + money(r.a.recon.gain.difference)) }], ps) +
      table("Lines that cannot be placed in a period (excluded from every report)", lineCols([{ h: "Problem", f: (l) => l.unplacedReason }]), d.moves.unplaced, { empty: "None." }) +
      table("Snapshot rows with problems", [{ h: "Row", num: true, f: (r) => r.row }, { h: "Date", f: (r) => r.date || "" }, { h: "Problem", f: (r) => r.issue }, { h: "Value in file", f: (r) => raw(r.value) }], d.snapshots.badRows, { empty: "None." });
  }

  // ---- render ----
  function render() {
    tableRegistry = [];
    banners();
    const r = state.result, ps = r.periods[state.ptype];
    $("period").innerHTML = ps.map((p) => `<option value="${p.id}" ${p.id === state.periodId ? "selected" : ""}>${esc(p.label)}</option>`).join("");
    if (!TABS().some(([id]) => id === state.tab)) state.tab = "summary";
    $("tabs").innerHTML = TABS().map(([id, label]) => `<button data-tab="${esc(id)}" class="${state.tab === id ? "on" : ""}">${esc(label)}</button>`).join("");
    $("tabs").querySelectorAll("[data-tab]").forEach((b) => b.addEventListener("click", () => { state.tab = b.dataset.tab; render(); }));
    const p = ps.find((x) => x.id === state.periodId);
    const a = p ? r.analyse(p) : null;
    const v = $("view");
    if (state.tab === "quality") { v.innerHTML = viewQuality(a); return; }
    if (!p) { v.innerHTML = books.moves || books.snapshots ? `<p class="empty big">No line or snapshot can be placed in a period yet (see the messages above and the Data quality tab).</p>` : `<p class="empty big">Load the files above to start.</p>`; return; }
    if (state.tab === "periods") { v.innerHTML = viewPeriods(); return; }
    const views = { summary: viewSummary, reference: viewReference, breakdowns: viewBreakdowns, top10: viewTop10, unclassified: viewUnclassified, missingcost: viewMissingCost, daily: viewDaily };
    v.innerHTML = `<h2>${esc(p.label)}</h2>` + (state.tab.startsWith("ns:") ? viewNonShrink(a, state.tab.slice(3)) : views[state.tab](a));
  }

  recompute();
})();
