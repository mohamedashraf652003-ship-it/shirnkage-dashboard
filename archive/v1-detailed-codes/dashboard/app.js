/* Dashboard UI: loads files, runs the engine, renders views. No business rules live here. */
(function () {
  "use strict";
  const CFG = window.SHRINKAGE_CONFIG;
  const E = window.ShrinkageEngine;
  const $ = (id) => document.getElementById(id);
  const books = { moves: null, snapshots: null, codeMaster: null };
  const fileNames = {};
  const state = { ptype: "weekly", periodId: null, tab: "summary", result: null };
  let tableRegistry = [];

  // ---- formatting ----
  const esc = (s) => String(s == null ? "" : s).replace(/[&<>"']/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[c]));
  const cur = CFG.currencyLabel ? " " + CFG.currencyLabel : "";
  const money = (v) => (v == null ? "—" : v.toLocaleString("en-US", { minimumFractionDigits: 2, maximumFractionDigits: 2 }));
  const num = (v) => (v == null ? "—" : v.toLocaleString("en-US", { maximumFractionDigits: 3 }));
  const pct = (v) => (v == null ? "n/a" : v.toLocaleString("en-US", { minimumFractionDigits: 3, maximumFractionDigits: 3 }) + " %");

  // ---- file loading ----
  for (const kind of Object.keys(books)) {
    $("f-" + kind).addEventListener("change", async (ev) => {
      const file = ev.target.files[0];
      if (!file) return;
      const st = $("s-" + kind);
      st.textContent = "Reading…"; st.className = "lstatus";
      try {
        books[kind] = await window.SheetReader.readFile(file);
        fileNames[kind] = file.name;
        st.textContent = "✓ " + file.name; st.className = "lstatus ok";
      } catch (e) {
        books[kind] = null;
        st.textContent = "✗ " + e.message; st.className = "lstatus bad";
      }
      recompute();
    });
  }

  function recompute() {
    state.result = E.run(books, CFG);
    const ps = state.result.periods[state.ptype];
    if (!ps.find((p) => p.id === state.periodId)) state.periodId = ps.length ? ps[ps.length - 1].id : null;
    render();
  }

  // ---- controls ----
  document.querySelectorAll("[data-ptype]").forEach((b) => b.addEventListener("click", () => {
    state.ptype = b.dataset.ptype;
    document.querySelectorAll("[data-ptype]").forEach((x) => x.classList.toggle("on", x === b));
    state.periodId = null;
    recompute();
  }));
  $("period").addEventListener("change", (e) => { state.periodId = e.target.value; render(); });

  const TABS = () => [
    ["summary", "Summary"], ["breakdowns", "Breakdowns"], ["top10", "Top 10 Loss"], ["uncoded", "Uncoded Adjustments"],
    ["missingcost", "Missing Cost"], ["daily", "Daily follow-up"],
    ...Object.keys(CFG.nonShrinkage.categories || {}).map((c) => ["ns:" + c, c + " report"]),
    ["periods", "All periods"], ["quality", "Data quality"],
  ];

  // ---- banners ----
  function banners() {
    const out = [];
    const r = state.result;
    if (!CFG.mappingConfirmed) out.push(["warn", "<b>Placeholder column mapping.</b> The Odoo column names in <code>dashboard/config.js</code> are placeholders until real sample exports are checked (pending H1). Results are only as reliable as that mapping."]);
    const cm = r.data.codeMaster;
    if (!cm.loaded) out.push(["warn", "<b>No Code Master loaded.</b> Load <code>docs/code-master-template.csv</code>. Without it every adjustment is Uncoded and Gross Loss / Gross Gain / Rate stay at 0."]);
    else if (cm.codes.size === 0) out.push(["warn", "<b>The Code Master has no valid codes</b> (codes are still under owner review, Q7a). Every adjustment is shown as <b>Uncoded</b>; Gross Loss Cost, Gross Gain Value, Net and the Shrinkage Rate are 0 until approved codes are added."]);
    for (const e of [...cm.fileErrors, ...r.data.moves.fileErrors, ...r.data.snapshots.fileErrors]) out.push(["bad", esc(e)]);
    if (!books.moves) out.push(["info", "Load the move history file to see adjustments."]);
    if (!books.snapshots) out.push(["info", "Load the daily stock snapshot file to calculate Average Stock Value and the Shrinkage Rate."]);
    $("banners").innerHTML = out.map(([k, h]) => `<div class="banner ${k}">${h}</div>`).join("");
  }

  // ---- table helper (with CSV export) ----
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

  const sumOf = (k) => (rows) => money(rows.reduce((s, r) => s + (r[k] || 0), 0));
  const measureCols = () => [
    { h: "Gross Loss Cost" + cur, num: true, f: (r) => money(r.loss), raw: (r) => r.loss.toFixed(2), t: sumOf("loss") },
    { h: "Gross Gain Value" + cur, num: true, f: (r) => money(r.gain), raw: (r) => r.gain.toFixed(2), t: sumOf("gain") },
    { h: "Net Adjustment Cost" + cur, num: true, f: (r) => money(r.net), raw: (r) => r.net.toFixed(2), t: sumOf("net") },
    { h: "Lines", num: true, f: (r) => r.lines, t: (rows) => rows.reduce((s, r) => s + r.lines, 0) },
    { h: "Missing Cost lines", num: true, f: (r) => r.missingCost, t: (rows) => rows.reduce((s, r) => s + r.missingCost, 0) },
  ];
  const lineCols = (extra = []) => [
    { h: "Row", num: true, f: (l) => l.row },
    { h: "Date", f: (l) => l.dateKey || String(l.dateRaw == null ? "" : l.dateRaw) },
    { h: "Reference", f: (l) => l.reference },
    { h: "SKU", f: (l) => l.sku || E.MISSING },
    { h: "Product", f: (l) => l.product },
    { h: "Category", f: (l) => l.category || E.MISSING },
    { h: "Qty", num: true, f: (l) => (l.qty == null ? String(l.qtyRaw == null ? "" : l.qtyRaw) || E.MISSING : num(l.qty)) },
    { h: "Unit cost", num: true, f: (l) => (l.unitCost == null ? "Missing Cost" : money(l.unitCost)) },
    { h: "Adjustment Cost" + cur, num: true, f: (l) => (l.cost == null ? "Missing Cost" : money(l.cost)), raw: (l) => (l.cost == null ? "Missing Cost" : l.cost.toFixed(2)) },
    { h: "Code (as in file)", f: (l) => l.codeRaw },
    ...extra,
  ];

  // ---- views ----
  function kpi(label, value, sub, cls = "") { return `<div class="kpi ${cls}"><div class="kl">${esc(label)}</div><div class="kv">${value}</div>${sub ? `<div class="ks">${sub}</div>` : ""}</div>`; }

  function viewSummary(a) {
    const s = a.snap, t = a.totals;
    const flags = [];
    if (!s.complete) flags.push(`<div class="banner bad"><b>Incomplete period:</b> ${s.missing.length} of ${s.expected} expected daily snapshots are missing. Average Stock Value uses only the ${s.count} available snapshots (no estimates). See the Daily follow-up tab for the missing dates.</div>`);
    if (t.missingCost) flags.push(`<div class="banner bad"><b>${t.missingCost} coded line(s) have Missing Cost</b> and are not included in the cost totals (no substitute cost is used). See the Missing Cost tab.</div>`);
    if (a.uncoded.length) flags.push(`<div class="banner warn"><b>${a.uncoded.length} uncoded adjustment line(s)</b> (known cost ${money(a.uncodedCost)}${cur}${a.uncodedMissingCost ? `, ${a.uncodedMissingCost} with Missing Cost` : ""}) are <b>not</b> in Gross Loss / Gross Gain / Net or the Shrinkage Rate. See Uncoded Adjustments.</div>`);
    if (a.inactiveCodeLines) flags.push(`<div class="banner info">${a.inactiveCodeLines} line(s) use a code with Status = Inactive (historical adjustments keep their code and are counted).</div>`);
    return `${flags.join("")}
      <div class="kpis">
        ${kpi("Gross Loss Cost" + cur, money(t.loss), `${t.lossLines} costed loss line(s)`, "loss")}
        ${kpi("Gross Gain Value" + cur, money(t.gain), `${t.gainLines} costed gain line(s)`, "gain")}
        ${kpi("Net Adjustment Cost" + cur, money(t.net), "Gross Loss − Gross Gain")}
        ${kpi("Average Stock Value" + cur, s.average == null ? "no snapshots" : money(s.average), `${s.count} snapshot(s) used · ${s.expected} expected`, s.complete ? "" : "warnk")}
        ${kpi("Shrinkage Rate", pct(a.rate), "Net ÷ Average Stock Value × 100" + (s.complete ? "" : " · <b>incomplete period</b>") + (a.codedCount === 0 ? " · <b>no coded adjustments in this period</b>" : ""), s.complete && a.codedCount ? "rate" : "rate warnk")}
      </div>
      <p class="note">Shrinkage figures include only lines with a valid code in the Code Master. RTV and Pull Back are excluded and shown in their own reports
      (${Object.entries(a.nonShrinkReports).map(([c, r]) => `${esc(c)}: ${r.count} line(s), ${money(r.cost)}${cur}`).join(" · ")}).</p>
      ${table("Loss vs Gain", [{ h: "Adjustment Type", f: (r) => r.label }, ...measureCols()], a.breakdowns.find((b) => b.id === "type").rows, { total: true, empty: "No coded adjustments in this period." })}`;
  }

  function viewBreakdowns(a) {
    return a.breakdowns.map((b) => table(`By ${b.title}`, [{ h: b.title, f: (r) => r.label }, ...measureCols()], b.rows, { total: true, empty: "No coded adjustments in this period." })).join("");
  }

  function viewTop10(a) {
    const cols = (h) => [{ h: "#", num: true, f: (r) => a._rank.get(r) }, { h, f: (r) => r.label }, ...measureCols().slice(0, 1), { h: "Loss lines", num: true, f: (r) => r.lossLines }];
    a._rank = new Map();
    a.top10Products.forEach((r, i) => a._rank.set(r, i + 1));
    a.top10Codes.forEach((r, i) => a._rank.set(r, i + 1));
    return table("Top 10 Loss Products (by Gross Loss Cost)", cols("Product / SKU"), a.top10Products, { empty: "No costed loss lines in this period." }) +
      table("Top 10 Loss Codes (by Gross Loss Cost)", cols("Shrinkage Code"), a.top10Codes, { empty: "No costed loss lines in this period." });
  }

  function viewUncoded(a) {
    const byReason = new Map();
    for (const l of a.uncoded) { const r = byReason.get(l.uncodedReason) || { reason: l.uncodedReason, lines: 0, cost: 0, mc: 0 }; r.lines++; r.cost += l.cost || 0; if (l.missingCost) r.mc++; byReason.set(l.uncodedReason, r); }
    return `<p class="note">Adjustments without a valid, approved Shrinkage Code. They are never assigned a code automatically and are not part of the Shrinkage Rate.</p>` +
      table("Uncoded summary by reason", [{ h: "Reason", f: (r) => r.reason }, { h: "Lines", num: true, f: (r) => r.lines }, { h: "Known cost" + cur, num: true, f: (r) => money(r.cost) }, { h: "Missing Cost lines", num: true, f: (r) => r.mc }], Array.from(byReason.values()), { empty: "No uncoded adjustments in this period." }) +
      table("Uncoded Adjustments", lineCols([{ h: "Reason", f: (l) => l.uncodedReason }]), a.uncoded, { empty: "No uncoded adjustments in this period." });
  }

  function viewMissingCost(a) {
    const kind = (l) => (l.nonShrinkage ? l.nonShrinkage : l.code ? "Coded" : "Uncoded");
    return `<p class="note">Lines whose historical unit cost is missing. No standard or average cost is substituted; these lines carry no cost in any total.</p>` +
      table("Missing Cost lines", lineCols([{ h: "Line type", f: kind }]), a.missingCostLines, { empty: "No Missing Cost lines in this period." });
  }

  function viewDaily(a) {
    const missing = a.snap.missing;
    return (missing.length ? table("Missing daily snapshots", [{ h: "Date", f: (r) => r.date }, { h: "Reason", f: (r) => r.reason }], missing) : "") +
      table("Daily follow-up", [
        { h: "Date", f: (r) => r.date }, { h: "Day", f: (r) => r.weekday }, ...measureCols(),
        { h: "Uncoded lines", num: true, f: (r) => r.uncoded, t: (rows) => rows.reduce((s, r) => s + r.uncoded, 0) },
        { h: "RTV / Pull Back lines", num: true, f: (r) => r.nonShrink, t: (rows) => rows.reduce((s, r) => s + r.nonShrink, 0) },
        { h: "Stock snapshot" + cur, num: true, f: (r) => (r.snapshot == null ? (r.snapshotIssue ? "Invalid" : "Missing") : money(r.snapshot)) },
      ], a.daily, { total: true, rowClass: (r) => (r.snapshot == null ? "miss" : ""), note: "Daily follow-up shows measures only; the Shrinkage Rate is reported weekly and monthly." });
  }

  function viewNonShrink(a, cat) {
    const r = a.nonShrinkReports[cat];
    return `<div class="banner info"><b>${esc(cat)}</b> is a Non-Shrinkage Category: excluded from the Shrinkage Rate and from every shrinkage breakdown and view. Recognised by column "${esc(CFG.nonShrinkage.column)}" = ${(CFG.nonShrinkage.categories[cat] || []).map((v) => `"${esc(v)}"`).join(", ") || "(no values configured)"}.</div>
      <div class="kpis">${kpi("Lines", r.count)}${kpi("Quantity", num(r.qty))}${kpi("Cost" + cur, money(r.cost), "costed lines only")}${kpi("Missing Cost lines", r.missingCost, "", r.missingCost ? "warnk" : "")}</div>` +
      table(`${cat} lines`, lineCols(), r.lines, { empty: `No ${cat} lines in this period.` });
  }

  function viewPeriods() {
    const res = state.result;
    const rows = res.periods[state.ptype].map((p) => { const a = res.analyse(p); return { p, a }; });
    return table(`All ${state.ptype} periods`, [
      { h: "Period", f: (r) => r.p.label },
      { h: "Gross Loss Cost" + cur, num: true, f: (r) => money(r.a.totals.loss) },
      { h: "Gross Gain Value" + cur, num: true, f: (r) => money(r.a.totals.gain) },
      { h: "Net Adjustment Cost" + cur, num: true, f: (r) => money(r.a.totals.net) },
      { h: "Average Stock Value" + cur, num: true, f: (r) => money(r.a.snap.average) },
      { h: "Snapshots used / expected", num: true, f: (r) => `${r.a.snap.count} / ${r.a.snap.expected}` },
      { h: "Shrinkage Rate", num: true, f: (r) => pct(r.a.rate) },
      { h: "Snapshot status", f: (r) => (r.a.snap.complete ? "Complete" : "INCOMPLETE") },
      { h: "Missing Cost (coded)", num: true, f: (r) => r.a.totals.missingCost },
      { h: "Uncoded lines", num: true, f: (r) => r.a.uncoded.length },
    ], rows, { rowClass: (r) => (r.a.snap.complete ? "" : "miss") });
  }

  function viewQuality() {
    const d = state.result.data;
    const mapRows = (section, cfgCols, mapping) => Object.entries(cfgCols).map(([f, h]) => ({ section, field: f, header: h, found: mapping ? (mapping.found[f] != null ? "Found" : "NOT FOUND") : "File not loaded" }));
    const mapping = [...mapRows("Move history", CFG.moves.columns, d.moves.mapping), ...mapRows("Snapshots", CFG.snapshots.columns, d.snapshots.mapping)];
    const flagCounts = new Map();
    for (const l of [...d.moves.lines, ...d.moves.unplaced]) for (const f of l.flags) flagCounts.set(f, (flagCounts.get(f) || 0) + 1);
    const cmIssues = d.codeMaster.rows.filter((r) => r.issues.length || r.warnings.length);
    return table("Column mapping (dashboard/config.js)", [{ h: "File", f: (r) => r.section }, { h: "Field", f: (r) => r.field }, { h: "Configured Odoo header", f: (r) => r.header }, { h: "Status", f: (r) => r.found }], mapping, { rowClass: (r) => (r.found === "NOT FOUND" ? "miss" : ""), note: CFG.mappingConfirmed ? "" : "Mapping not yet confirmed against real Odoo exports (H1)." }) +
      (d.moves.mapping ? `<p class="note">Headers found in the move history file: ${d.moves.mapping.headers.map((h) => `<code>${esc(h)}</code>`).join(" ")}</p>` : "") +
      (d.snapshots.mapping ? `<p class="note">Headers found in the snapshot file: ${d.snapshots.mapping.headers.map((h) => `<code>${esc(h)}</code>`).join(" ")}</p>` : "") +
      table("Line flags (all periods)", [{ h: "Flag", f: (r) => r[0] }, { h: "Lines", num: true, f: (r) => r[1] }], Array.from(flagCounts.entries()), { empty: "No line flags." }) +
      table("Lines that cannot be placed in a period (excluded from every report)", lineCols([{ h: "Problem", f: (l) => l.unplacedReason }]), d.moves.unplaced, { empty: "None." }) +
      table("Snapshot rows with problems", [{ h: "Row", num: true, f: (r) => r.row }, { h: "Date", f: (r) => r.date || "" }, { h: "Problem", f: (r) => r.issue }, { h: "Value in file", f: (r) => r.value }], d.snapshots.badRows, { empty: "None." }) +
      table("Code Master validation", [{ h: "Row", num: true, f: (r) => r.rowNumber }, { h: "Code ID", f: (r) => r["Code ID"] }, { h: "Valid?", f: (r) => (r.valid ? "Yes" : "NO — not usable") }, { h: "Errors", f: (r) => r.issues.join("; ") }, { h: "Warnings", f: (r) => r.warnings.join("; ") }], cmIssues,
        { empty: d.codeMaster.loaded ? `No Code Master problems. Valid codes: ${d.codeMaster.codes.size}.` : "Code Master not loaded.", note: d.codeMaster.loaded ? `Code Master rows: ${d.codeMaster.rows.length} · valid codes: ${d.codeMaster.codes.size}` : "" });
  }

  // ---- render ----
  function render() {
    tableRegistry = [];
    banners();
    const r = state.result;
    const ps = r.periods[state.ptype];
    const has = ps.length > 0;
    $("controls").hidden = !has && !books.codeMaster;
    $("tabs").hidden = false;
    $("period").innerHTML = ps.map((p) => `<option value="${p.id}" ${p.id === state.periodId ? "selected" : ""}>${esc(p.label)}</option>`).join("");
    $("tabs").innerHTML = TABS().map(([id, label]) => `<button data-tab="${esc(id)}" class="${state.tab === id ? "on" : ""}">${esc(label)}</button>`).join("");
    $("tabs").querySelectorAll("[data-tab]").forEach((b) => b.addEventListener("click", () => { state.tab = b.dataset.tab; render(); }));
    const v = $("view");
    if (state.tab === "quality") { v.innerHTML = viewQuality(); return; }
    if (!has) { v.innerHTML = `<p class="empty big">Load the Odoo files above to start.</p>`; return; }
    if (state.tab === "periods") { v.innerHTML = viewPeriods(); return; }
    const p = ps.find((x) => x.id === state.periodId);
    const a = r.analyse(p);
    const title = `<h2>${esc(p.label)}</h2>`;
    const views = { summary: viewSummary, breakdowns: viewBreakdowns, top10: viewTop10, uncoded: viewUncoded, missingcost: viewMissingCost, daily: viewDaily };
    v.innerHTML = title + (state.tab.startsWith("ns:") ? viewNonShrink(a, state.tab.slice(3)) : views[state.tab](a));
  }

  recompute();
})();
