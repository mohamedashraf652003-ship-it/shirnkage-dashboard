/* Live dashboard (v2 – 7 Reference Codes, PROPOSED) on Odoo data for warehouse MDC.
   Built from the archived demo dashboard (archive/v2-demo-and-upload-2026-12-10/presentation/demo-dashboard.js):
   same views and layout. All figures come from engine/engine-v2.js; nothing is calculated or estimated here. */
(function () {
  "use strict";
  const L = window.LiveData;
  const E = window.ShrinkageEngineV2;
  const C = window.Charts;
  const $ = (id) => document.getElementById(id);
  const escHtml = (s) => String(s == null ? "" : s).replace(/[&<>"']/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[c]));
  $("refresh").addEventListener("click", () => { sessionStorage.setItem("shrink-refresh", "1"); location.reload(); });
  (async function boot() {
    const refresh = sessionStorage.getItem("shrink-refresh") === "1";
    sessionStorage.removeItem("shrink-refresh");
    try {
      const live = await L.load(refresh);
      start(live.R, live.source, live.snapshots);
    } catch (e) {
      $("srcchip").textContent = "Not connected";
      $("view").innerHTML = `<div class="loading err"><b>Live data could not be loaded.</b><br>${escHtml(e.message || e)}<br><br>
        The Odoo connection is set in Vercel → Project → Settings → Environment Variables: <code>ODOO_URL</code>, <code>ODOO_DB</code>, <code>ODOO_LOGIN</code>, <code>ODOO_API_KEY</code>. Nothing is shown until real data loads; no demo or estimated figures are ever used.</div>`;
    }
  })();

  function start(R, SOURCE, SNAPFEED) {
  const MAX_LINES = 500;
  const $ = (id) => document.getElementById(id);
  const esc = (s) => String(s == null ? "" : s).replace(/[&<>"']/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[c]));
  const COLORS = { loss: "#e34948", gain: "#2a78d6", net: "#0b0b0b", rtv: "#6250d6", pb: "#1baf7a", seq: "#2a78d6" };
  const REF_NAME = Object.fromEntries(Array.from(R.data.master.codes.values()).map((c) => [c.code, c.description]));
  const hhmm = (iso) => new Date(iso).toLocaleString("en-GB", { timeZone: "Africa/Cairo", day: "numeric", month: "short", hour: "2-digit", minute: "2-digit" });
  $("srcchip").textContent = `Odoo ${SOURCE.database || ""} · read ${hhmm(SOURCE.generatedAt)} (Cairo)`;
  if (!R.periods.weekly.length) {
    $("view").innerHTML = `<div class="loading">No MDC ⇄ Inventory adjustment moves and no snapshots since ${escHtml(SOURCE.from)}.</div>`;
    return;
  }

  // ---- formatting (EGP everywhere) ----
  const egp = (v, dp = 0) => (v == null ? "—" : (v < 0 ? "−" : "") + "EGP " + Math.abs(v).toLocaleString("en-US", { minimumFractionDigits: dp, maximumFractionDigits: dp }));
  const n0 = (v) => (v == null ? "—" : v.toLocaleString("en-US", { maximumFractionDigits: 0 }));
  const pct = (v, dp = 3) => (v == null ? "n/a" : v.toLocaleString("en-US", { minimumFractionDigits: dp, maximumFractionDigits: dp }) + "%");
  const MONTHS = ["Jan", "Feb", "Mar", "Apr", "May", "Jun", "Jul", "Aug", "Sep", "Oct", "Nov", "Dec"];
  const dm = (k) => `${+k.slice(8, 10)} ${MONTHS[+k.slice(5, 7) - 1]}`;
  const shortLabel = (p) => (p.type === "weekly" ? `${dm(p.start)}–${dm(p.end)}` : `${MONTHS[+p.start.slice(5, 7) - 1]} ${p.start.slice(0, 4)}`);
  const longLabel = (p) => (p.type === "weekly" ? `Week Sat ${dm(p.start)} – Fri ${dm(p.end)} ${p.end.slice(0, 4)}` : p.label);
  const refLabel = (k) => (k === E.NO_REF ? "⚠ No valid reference" : `${k} · ${REF_NAME[k]}`);

  // ---- state & cache ----
  const cache = new Map();
  const analyse = (p) => { if (!cache.has(p.type + p.id)) cache.set(p.type + p.id, R.analyse(p)); return cache.get(p.type + p.id); };
  const periods = (t) => R.periods[t];
  const latestComplete = (t) => { const ps = periods(t); for (let i = ps.length - 1; i >= 0; i--) if (analyse(ps[i]).snap.complete) return ps[i].id; return ps[ps.length - 1].id; };
  const state = { ptype: "weekly", pid: latestComplete("weekly"), tab: "overview", skuQuery: "" };
  const cur = () => periods(state.ptype).find((p) => p.id === state.pid);
  const idx = () => periods(state.ptype).findIndex((p) => p.id === state.pid);
  const lastLineDay = (() => { let m = ""; for (const l of R.data.moves.counted) if (l.dateKey > m) m = l.dateKey; return m; })();

  // ---- filters ----
  document.querySelectorAll("[data-ptype]").forEach((b) => b.addEventListener("click", () => {
    if (state.ptype === b.dataset.ptype) return;
    const ref = cur().end > lastLineDay ? cur().start : cur().end;
    state.ptype = b.dataset.ptype;
    const hit = periods(state.ptype).find((p) => ref >= p.start && ref <= p.end);
    state.pid = hit ? hit.id : latestComplete(state.ptype);
    render();
  }));
  $("period").addEventListener("change", (e) => { state.pid = e.target.value; render(); });
  $("prev").addEventListener("click", () => { const i = idx(); if (i > 0) { state.pid = periods(state.ptype)[i - 1].id; render(); } });
  $("next").addEventListener("click", () => { const i = idx(), ps = periods(state.ptype); if (i < ps.length - 1) { state.pid = ps[i + 1].id; render(); } });
  document.addEventListener("keydown", (e) => {
    if (e.target.tagName === "INPUT" || e.target.tagName === "SELECT") return;
    if (e.key === "ArrowLeft") $("prev").click();
    if (e.key === "ArrowRight") $("next").click();
  });
  let rt; window.addEventListener("resize", () => { clearTimeout(rt); rt = setTimeout(render, 150); });

  // ---- building blocks ----
  function delta(curV, prevV, mode) {
    if (prevV == null || curV == null) return `<div class="kd">No previous period to compare</div>`;
    const word = state.ptype === "weekly" ? "week" : "month";
    if (mode === "pp") { const d = curV - prevV; return `<div class="kd"><b class="${d > 0 ? "up" : "down"}">${d > 0 ? "▲" : "▼"} ${pct(Math.abs(d))} pts</b> vs previous ${word}</div>`; }
    if (prevV === 0) return `<div class="kd">Previous ${word}: ${egp(prevV)}</div>`;
    const d = ((curV - prevV) / Math.abs(prevV)) * 100;
    return `<div class="kd"><b class="${mode === "neutral" ? "" : d > 0 ? "up" : "down"}">${d > 0 ? "▲" : "▼"} ${Math.abs(d).toFixed(1)}%</b> vs previous ${word} (${egp(prevV)})</div>`;
  }
  const kpi = (label, value, sub, extra = "", cls = "", dot = "") => `<div class="kpi ${cls}"><div class="kl">${dot ? `<i style="background:${dot}"></i>` : ""}${esc(label)}</div><div class="kv">${value}</div><div class="ks">${sub}</div>${extra}</div>`;
  const kvMoney = (v) => `${v < 0 ? "−" : ""}${n0(Math.abs(v))}<small>EGP</small>`;
  const card = (title, sub, body, cls = "") => `<section class="card ${cls}"><h2>${esc(title)}</h2>${sub ? `<p class="cs">${sub}</p>` : ""}${body}</section>`;
  const chartSlot = (id) => `<div class="chart" id="${id}"></div>`;
  const statusPill = (a) => (a.snap.complete ? `<span class="pill good">✓ Complete · ${a.snap.count}/${a.snap.expected} snapshots</span>` : `<span class="pill warn">⚠ Incomplete · ${a.snap.count}/${a.snap.expected} snapshots</span>`);
  const reconPill = (a) => (a.recon.loss.ok && a.recon.gain.ok ? `<span class="pill good">✓ Reconciled</span>` : `<span class="pill bad">✕ Reconciliation failed</span>`);
  const refCell = (k) => (k === E.NO_REF ? `<span class="pill warn">⚠ No valid reference</span>` : `<span class="code">${esc(k)}</span> ${esc(REF_NAME[k])}`);
  const PROP = `<span class="illus-chip">Reference Codes: PROPOSED – pending approval</span>`;

  function table(cols, rows, opts = {}) {
    const head = cols.map((c) => `<th class="${c.n ? "n" : ""}">${c.h}</th>`).join("");
    const shown = opts.cap && rows.length > opts.cap ? rows.slice(0, opts.cap) : rows;
    const body = rows.length ? shown.map((r) => `<tr>${cols.map((c) => `<td class="${c.n ? "n" : ""} ${c.cls ? c.cls(r) : ""}">${c.f(r)}</td>`).join("")}</tr>`).join("")
      : `<tr><td colspan="${cols.length}" class="empty">${esc(opts.empty || "No rows for this period.")}</td></tr>`;
    const foot = opts.total && rows.length ? `<tfoot><tr>${cols.map((c, i) => `<td class="${c.n ? "n" : ""}">${i === 0 ? "Total" : c.t ? c.t(rows) : ""}</td>`).join("")}</tr></tfoot>` : "";
    const capNote = shown.length < rows.length ? `<p class="capnote">Showing the first ${n0(shown.length)} of ${n0(rows.length)} rows. Totals and KPIs always use every row.</p>` : "";
    return `<div class="${opts.scroll ? "tscroll" : ""}"><table class="t"><thead><tr>${head}</tr></thead><tbody>${body}</tbody>${foot}</table></div>${capNote}`;
  }
  const sum = (k) => (rows) => egp(rows.reduce((s, r) => s + (r[k] || 0), 0));
  const cnt = (k) => (rows) => n0(rows.reduce((s, r) => s + (r[k] || 0), 0));
  const measureCols = [
    { h: "Gross Loss Cost", n: true, f: (r) => egp(r.loss), cls: () => "loss", t: sum("loss") },
    { h: "Gross Gain Value", n: true, f: (r) => egp(r.gain), cls: () => "gain", t: sum("gain") },
    { h: "Net Adjustment Cost", n: true, f: (r) => `<b>${egp(r.net)}</b>`, t: sum("net") },
    { h: "Loss lines", n: true, f: (r) => n0(r.lossLines), t: cnt("lossLines") },
    { h: "Gain lines", n: true, f: (r) => n0(r.gainLines), t: cnt("gainLines") },
    { h: "Missing Cost", n: true, f: (r) => n0(r.missingCost), t: cnt("missingCost") },
  ];
  const lineCols = (extra = []) => [
    { h: "Date", f: (l) => (l.dateKey ? dm(l.dateKey) + " " + l.dateKey.slice(0, 4) : `<span class="muted">${esc(l.dateRaw || "missing")}</span>`) },
    { h: "Reference", f: (l) => `<span class="mono">${esc(l.reference)}</span>` },
    { h: "SKU / Product", f: (l) => `<span class="mono">${esc(l.sku)}</span><br><span class="muted">${esc(l.product)}</span>` },
    { h: "Category", f: (l) => (l.category ? esc(l.category) : `<span class="pill warn">⚠ Missing</span>`) },
    { h: "From → To", f: (l) => `<span class="mono">${esc(l.src || "—")}</span> → <span class="mono">${esc(l.dst || "—")}</span>` },
    { h: "Qty", n: true, f: (l) => (l.qty == null ? `<span class="muted">${esc(l.qtyRaw == null ? "blank" : l.qtyRaw)}</span>` : n0(l.qty)) },
    { h: "Unit cost", n: true, f: (l) => (l.unitCost == null ? `<span class="pill bad">✕ Missing Cost</span>` : egp(l.unitCost, 2)) },
    { h: "Cost", n: true, f: (l) => (l.cost == null ? "—" : egp(l.cost, 2)) },
    { h: "Operation Reference", f: (l) => (l.refRaw == null || l.refRaw === "" ? `<span class="muted">(blank)</span>` : `<span class="mono">${esc(l.refRaw)}</span>`) },
    ...extra,
  ];
  function reconTable(rc) {
    const name = rc.direction === "Loss" ? "Gross Loss Cost" : "Gross Gain Value";
    return table([
      { h: "Reference Code", f: (r) => refCell(r.code) },
      { h: `${rc.direction} lines`, n: true, f: (r) => n0(r.lines), t: () => n0(rc.total.lines) },
      { h: "Costed", n: true, f: (r) => n0(r.costed), t: () => n0(rc.total.costed) },
      { h: "Missing Cost (not in cost)", n: true, f: (r) => n0(r.missingCost), t: () => n0(rc.total.missingCost) },
      { h: `${rc.direction} cost`, n: true, cls: () => (rc.direction === "Loss" ? "loss" : "gain"), f: (r) => egp(r.cost, 2), t: () => egp(rc.total.cost, 2) },
    ], rc.rows, { total: true }) + `<p class="cs" style="margin-top:8px">${rc.ok ? `<span class="pill good">✓ Σ cost = ${name} (${egp(rc.kpi, 2)})</span>` : `<span class="pill bad">✕ Difference ${egp(rc.difference, 2)}</span>`} Line counts are shown apart from costs; Missing Cost lines are kept out of the cost reconciliation.</p>`;
  }

  function notices(a) {
    const out = [];
    if (!a.snap.complete) out.push(`<div class="notice warn">⚠ <div><b>Incomplete period.</b> ${a.snap.missing.length} of ${a.snap.expected} daily stock snapshots are missing (${a.snap.missing.map((m) => dm(m.date)).join(", ")}). Average Stock Value uses the ${a.snap.count} available snapshots only – nothing is estimated.</div></div>`);
    if (a.refToCorrect.length || a.excluded.length) out.push(`<div class="notice info">ℹ <div>${a.refToCorrect.length ? `<b>${a.refToCorrect.length} lines with no valid Operation Reference</b> are counted in the KPIs under "No valid reference". ` : ""}${a.excluded.length ? `<b>${a.excluded.length} lines are excluded</b> (direction not recognised or invalid quantity). ` : ""}<a href="#" data-goto="unclassified">Review Unclassified Adjustments ›</a></div></div>`);
    return out.join("");
  }

  const TABS = [
    ["overview", "Executive overview"], ["lossgain", "Loss vs Gain"], ["reference", "Loss & Gain by Reference Code"], ["products", "Products & categories"],
    ["top10", "Top 10 Loss Products"], ["daily", "Daily follow-up"], ["rtv", "RTV report"], ["pullback", "Pull Back report"], ["unclassified", "Unclassified adjustments"], ["quality", "Data quality"],
  ];
  document.addEventListener("click", (e) => { const g = e.target.closest("[data-goto]"); if (g) { e.preventDefault(); state.tab = g.dataset.goto; render(); window.scrollTo(0, 0); } });

  function render() {
    const ps = periods(state.ptype), p = cur(), a = analyse(p), i = idx();
    const prev = i > 0 ? analyse(ps[i - 1]) : null;
    document.querySelectorAll("[data-ptype]").forEach((b) => b.classList.toggle("on", b.dataset.ptype === state.ptype));
    $("period").innerHTML = ps.map((x) => `<option value="${x.id}" ${x.id === state.pid ? "selected" : ""}>${esc(longLabel(x))}${analyse(x).snap.complete ? "" : "  (incomplete)"}</option>`).join("");
    $("prev").disabled = i <= 0; $("next").disabled = i >= ps.length - 1;
    $("pstatus").innerHTML = statusPill(a);
    const unclN = a.refToCorrect.length + a.excluded.length;
    $("tabs").innerHTML = TABS.map(([id, l]) => `<button data-tab="${id}" class="${state.tab === id ? "on" : ""}">${l}${id === "unclassified" && unclN ? `<span class="count">${unclN}</span>` : ""}</button>`).join("");
    $("tabs").querySelectorAll("[data-tab]").forEach((b) => b.addEventListener("click", () => { state.tab = b.dataset.tab; render(); }));
    const head = (title, sub) => `<div class="h"><h1>${esc(title)}</h1><span class="sub">${esc(longLabel(p))}${sub ? " · " + sub : ""}</span><span class="live-chip">LIVE · MDC</span></div>`;
    const views = { overview, lossgain, reference, products, top10, daily, rtv: nonShrink("RTV", COLORS.rtv), pullback: nonShrink("Pull Back", COLORS.pb), unclassified, quality };
    const v = $("view");
    v.innerHTML = "";
    views[state.tab](v, p, a, prev, head);
  }

  const trendSeries = () => { const ps = periods(state.ptype); return { ps, as: ps.map(analyse), labels: ps.map(shortLabel), tipLabels: ps.map(longLabel), hi: idx() }; };
  const selectPeriod = (k) => { state.pid = periods(state.ptype)[k].id; render(); };
  const lgColumns = (el, T, h) => C.columns(el, { labels: T.labels, tipLabels: T.tipLabels, series: [{ name: "Gross Loss Cost", color: COLORS.loss, values: T.as.map((x) => x.totals.loss) }, { name: "Gross Gain Value", color: COLORS.gain, values: T.as.map((x) => x.totals.gain) }],
    line: { name: "Net Adjustment Cost", color: COLORS.net, values: T.as.map((x) => x.totals.net) }, fmt: (x) => egp(x), highlight: T.hi, onClick: selectPeriod, height: h });
  function refBars(el, a, dir) {
    const k = dir === "Loss" ? "loss" : "gain";
    const rows = a.byRef.slice().sort((x, y) => y[k] - x[k]);
    C.hbars(el, { rows: rows.map((r) => ({ label: refLabel(r.key), values: [r[k]], extra: `<div class="muted">${r[k + "Lines"]} ${dir.toLowerCase()} lines · ${r[k + "MissingCost"]} Missing Cost</div>` })),
      series: [{ name: dir === "Loss" ? "Gross Loss Cost" : "Gross Gain Value", color: dir === "Loss" ? COLORS.loss : COLORS.gain }], fmt: (x) => egp(x), valueLabels: true, labelWidth: 190 });
  }

  // ---- views ----
  function overview(v, p, a, prev, head) {
    const t = a.totals, s = a.snap;
    const ns = a.nonShrinkReports;
    v.innerHTML = head("Executive overview") + notices(a) + `
      <div class="kpis">
        ${kpi("Gross Loss Cost", kvMoney(t.loss), `${n0(t.lossCosted)} costed loss lines`, delta(t.loss, prev && prev.totals.loss), "", COLORS.loss)}
        ${kpi("Gross Gain Value", kvMoney(t.gain), `${n0(t.gainCosted)} costed gain lines`, delta(t.gain, prev && prev.totals.gain, "neutral"), "", COLORS.gain)}
        ${kpi("Net Adjustment Cost", kvMoney(t.net), "Gross Loss − Gross Gain", delta(t.net, prev && prev.totals.net))}
        ${kpi("Average Stock Value", s.average == null ? "—" : kvMoney(s.average), `Mean of ${s.count} daily snapshots`, `<div class="kd">${statusPill(a)}</div>`)}
        ${kpi("Shrinkage Rate", pct(a.rate), "Net ÷ Average Stock Value × 100", delta(a.rate, prev && prev.rate, "pp"), "hero")}
      </div>
      <div class="grid2">
        ${card("Shrinkage Rate trend", `${state.ptype === "weekly" ? "Weekly (Sat–Fri)" : "Monthly"} · hollow points = incomplete snapshot period · click a point to select it`, chartSlot("c-rate"))}
        ${card("Gross Loss vs Gross Gain", "Per period, EGP · line = Net Adjustment Cost · click a period to select it", chartSlot("c-lg"))}
      </div>
      <div class="grid2">
        ${card("Loss by Reference Code", `Gross Loss Cost, selected period · ${PROP}`, chartSlot("c-rl"))}
        ${card("Gain by Reference Code", `Gross Gain Value, selected period · ${PROP}`, chartSlot("c-rg"))}
      </div>
      <div class="grid3">
        ${card("How Loss and Gain are decided", "", `<table class="t"><tbody>
            <tr><td><span class="mono">Warehouse → ADJ</span></td><td class="loss"><b>Loss</b></td><td class="n">${n0(t.lossLines)} lines</td></tr>
            <tr><td><span class="mono">ADJ → Warehouse</span></td><td class="gain"><b>Gain</b></td><td class="n">${n0(t.gainLines)} lines</td></tr>
            <tr><td>Any other direction / invalid quantity</td><td>Unclassified – excluded</td><td class="n">${n0(a.excluded.length)} lines</td></tr>
          </tbody></table><p class="cs" style="margin-top:10px">Decided automatically from the Odoo source and destination locations. The Operation Reference only groups the lines; it never decides Loss or Gain.</p>`)}
        ${card("Control status", "Selected period", `<table class="t"><tbody>
            <tr><td>Snapshot completeness</td><td class="n">${statusPill(a)}</td></tr>
            <tr><td>Reconciliation (Loss and Gain)</td><td class="n">${reconPill(a)}</td></tr>
            <tr><td>No valid reference (counted)</td><td class="n">${a.refToCorrect.length ? `<span class="pill info">ℹ ${a.refToCorrect.length} lines</span>` : `<span class="pill good">✓ None</span>`}</td></tr>
            <tr><td>Excluded (unclassified)</td><td class="n">${a.excluded.length ? `<span class="pill warn">⚠ ${a.excluded.length} lines</span>` : `<span class="pill good">✓ None</span>`}</td></tr>
            <tr><td>Missing Cost lines</td><td class="n">${a.missingCostLines.length ? `<span class="pill bad">✕ ${a.missingCostLines.length}</span>` : `<span class="pill good">✓ None</span>`}</td></tr>
            <tr><td>RTV · Pull Back (separate)</td><td class="n">${egp(ns.RTV.cost)} · ${egp(ns["Pull Back"].cost)}</td></tr>
          </tbody></table>`)}
      </div>`;
    const T = trendSeries();
    C.line($("c-rate"), { labels: T.labels, tipLabels: T.tipLabels, values: T.as.map((x) => x.rate), color: COLORS.net, name: "Shrinkage Rate", fmt: (x) => pct(x), tickFmt: (x) => pct(x, 2), hollow: T.as.map((x) => !x.snap.complete), highlight: T.hi, onClick: selectPeriod,
      tipExtra: (k) => `<div class="muted">${T.as[k].snap.count}/${T.as[k].snap.expected} snapshots${T.as[k].snap.complete ? "" : " · incomplete"}</div>` });
    lgColumns($("c-lg"), T);
    refBars($("c-rl"), a, "Loss");
    refBars($("c-rg"), a, "Gain");
  }

  function lossgain(v, p, a, prev, head) {
    const t = a.totals, T = trendSeries();
    v.innerHTML = head("Loss vs Gain", "direction from Odoo locations") + notices(a) + `
      <div class="kpis k3">
        ${kpi("Gross Loss Cost", kvMoney(t.loss), `${n0(t.lossLines)} loss lines (${n0(t.lossMissingCost)} Missing Cost)`, delta(t.loss, prev && prev.totals.loss), "", COLORS.loss)}
        ${kpi("Gross Gain Value", kvMoney(t.gain), `${n0(t.gainLines)} gain lines (${n0(t.gainMissingCost)} Missing Cost)`, delta(t.gain, prev && prev.totals.gain, "neutral"), "", COLORS.gain)}
        ${kpi("Net Adjustment Cost", kvMoney(t.net), "Gross Loss − Gross Gain", delta(t.net, prev && prev.totals.net))}
      </div>
      ${card("Gross Loss vs Gross Gain by period", "EGP · line = Net Adjustment Cost · click a period to select it", chartSlot("c-lg"))}
      <div class="grid2">
        ${card("Daily Loss vs Gain", "Selected period, EGP", chartSlot("c-daily"))}
        ${card("Loss vs Gain breakdown", "Warehouse → ADJ = Loss · ADJ → Warehouse = Gain", table([{ h: "Type", f: (r) => `<b>${esc(r.label)}</b>` }, ...measureCols], a.breakdowns.find((b) => b.id === "type").rows, { total: true }))}
      </div>
      ${card("All periods", "Gross Loss, Gross Gain and Net kept as separate measures", table([
        { h: "Period", f: (x) => esc(longLabel(x.p)) },
        { h: "Gross Loss Cost", n: true, cls: () => "loss", f: (x) => egp(x.a.totals.loss) },
        { h: "Gross Gain Value", n: true, cls: () => "gain", f: (x) => egp(x.a.totals.gain) },
        { h: "Net Adjustment Cost", n: true, f: (x) => `<b>${egp(x.a.totals.net)}</b>` },
        { h: "Average Stock Value", n: true, f: (x) => egp(x.a.snap.average) },
        { h: "Shrinkage Rate", n: true, f: (x) => pct(x.a.rate) },
        { h: "Snapshots", n: true, f: (x) => (x.a.snap.complete ? `${x.a.snap.count}/${x.a.snap.expected}` : `<span class="pill warn">⚠ ${x.a.snap.count}/${x.a.snap.expected}</span>`) },
        { h: "Reconciled", n: true, f: (x) => reconPill(x.a) },
      ], T.ps.map((x, k) => ({ p: x, a: T.as[k] }))))}`;
    lgColumns($("c-lg"), T, 280);
    C.columns($("c-daily"), { labels: a.daily.map((d) => dm(d.date)), tipLabels: a.daily.map((d) => `${d.weekday} ${dm(d.date)}`), series: [{ name: "Gross Loss Cost", color: COLORS.loss, values: a.daily.map((d) => d.loss) }, { name: "Gross Gain Value", color: COLORS.gain, values: a.daily.map((d) => d.gain) }], fmt: (x) => egp(x) });
  }

  function reference(v, p, a, prev, head) {
    const share = (r, k, tot) => (tot ? pct((r[k] / tot) * 100, 1) : "—");
    const lossRows = a.byRef.slice().sort((x, y) => y.loss - x.loss), gainRows = a.byRef.slice().sort((x, y) => y.gain - x.gain);
    v.innerHTML = head("Loss & Gain by Reference Code") + `<div class="notice info">ℹ <div><b>${esc(L.PROPOSED)}.</b> The 7 Reference Codes group adjustments by the operation responsible. They never decide Loss or Gain. Lines without a valid reference stay in the KPIs under "No valid reference".</div></div>` + notices(a) + `
      <div class="grid2">
        ${card("Loss by Reference Code", "Gross Loss Cost, EGP", chartSlot("c-rl") + table([{ h: "Reference Code", f: (r) => refCell(r.key) }, { h: "Gross Loss Cost", n: true, cls: () => "loss", f: (r) => egp(r.loss), t: sum("loss") }, { h: "Loss lines", n: true, f: (r) => n0(r.lossLines), t: cnt("lossLines") }, { h: "Missing Cost", n: true, f: (r) => n0(r.lossMissingCost), t: cnt("lossMissingCost") }, { h: "Share", n: true, f: (r) => share(r, "loss", a.totals.loss) }], lossRows, { total: true }))}
        ${card("Gain by Reference Code", "Gross Gain Value, EGP", chartSlot("c-rg") + table([{ h: "Reference Code", f: (r) => refCell(r.key) }, { h: "Gross Gain Value", n: true, cls: () => "gain", f: (r) => egp(r.gain), t: sum("gain") }, { h: "Gain lines", n: true, f: (r) => n0(r.gainLines), t: cnt("gainLines") }, { h: "Missing Cost", n: true, f: (r) => n0(r.gainMissingCost), t: cnt("gainMissingCost") }, { h: "Share", n: true, f: (r) => share(r, "gain", a.totals.gain) }], gainRows, { total: true }))}
      </div>
      ${card("Reference Code breakdown", "Loss, Gain and Net by reference", table([{ h: "Reference Code", f: (r) => refCell(r.key) }, ...measureCols], a.byRef, { total: true }))}
      <div class="grid2">
        ${card("Reconciliation – Loss", "7 codes + No valid reference = Gross Loss Cost", reconTable(a.recon.loss))}
        ${card("Reconciliation – Gain", "7 codes + No valid reference = Gross Gain Value", reconTable(a.recon.gain))}
      </div>`;
    refBars($("c-rl"), a, "Loss");
    refBars($("c-rg"), a, "Gain");
  }

  function products(v, p, a, prev, head) {
    const cat = a.breakdowns.find((b) => b.id === "category").rows, sku = a.breakdowns.find((b) => b.id === "sku").rows;
    v.innerHTML = head("Products & categories") + notices(a) + `
      ${card("Product Categories", "Gross Loss Cost and Gross Gain Value, EGP", chartSlot("c-cat") + table([{ h: "Product Category", f: (r) => (r.key.startsWith("⚠") ? `<span class="pill warn">⚠ Missing category</span>` : `<b>${esc(r.label)}</b>`) }, ...measureCols], cat, { total: true }))}
      ${card("Product / SKU", `All SKUs with Loss/Gain lines in the period (${sku.length}) <input class="searchbox" id="skuq" placeholder="Search SKU or product…" value="${esc(state.skuQuery)}">`, `<div id="skut"></div>`)}`;
    C.hbars($("c-cat"), { rows: cat.map((r) => ({ label: r.label, values: [r.loss, r.gain], extra: `<div>Net: <b>${egp(r.net)}</b></div>` })), series: [{ name: "Gross Loss Cost", color: COLORS.loss }, { name: "Gross Gain Value", color: COLORS.gain }], fmt: (x) => egp(x), valueLabels: "all", labelWidth: 170 });
    const draw = () => {
      const q = state.skuQuery.toLowerCase();
      const rows = sku.filter((r) => !q || r.label.toLowerCase().includes(q));
      $("skut").innerHTML = table([{ h: "SKU / Product", f: (r) => { const [s, ...nm] = r.label.split(" — "); return `<span class="mono">${esc(s)}</span> ${esc(nm.join(" — "))}`; } }, ...measureCols], rows, { total: true, scroll: true, cap: MAX_LINES, empty: "No SKU matches the search." });
    };
    draw();
    $("skuq").addEventListener("input", (e) => { state.skuQuery = e.target.value; draw(); });
  }

  function top10(v, p, a, prev, head) {
    const tp = a.top10Products, share = (r) => (a.totals.loss ? pct((r.loss / a.totals.loss) * 100, 1) : "—");
    const cover = a.totals.loss ? pct((tp.reduce((s, r) => s + r.loss, 0) / a.totals.loss) * 100, 1) : "—";
    v.innerHTML = head("Top 10 Loss Products", "ranked by Gross Loss Cost") + notices(a) + `
      <div class="grid2">
        ${card("Top 10 Loss Products", `Together ${cover} of Gross Loss Cost`, chartSlot("c-tp"))}
        ${card("Ranking", "", table([{ h: "#", n: true, f: (r) => tp.indexOf(r) + 1 }, { h: "SKU / Product", f: (r) => { const [s, ...nm] = r.label.split(" — "); return `<span class="mono">${esc(s)}</span><br><span class="muted">${esc(nm.join(" — "))}</span>`; } }, { h: "Gross Loss Cost", n: true, cls: () => "loss", f: (r) => egp(r.loss) }, { h: "Loss lines", n: true, f: (r) => r.lossLines }, { h: "Share", n: true, f: share }], tp))}
      </div>`;
    C.hbars($("c-tp"), { rows: tp.map((r) => { const [s, ...nm] = r.label.split(" — "); return { label: nm.join(" — ") || s, sub: s, values: [r.loss] }; }), series: [{ name: "Gross Loss Cost", color: COLORS.loss }], fmt: (x) => egp(x), valueLabels: true, labelWidth: 250 });
  }

  function daily(v, p, a, prev, head) {
    v.innerHTML = head("Daily follow-up", "measures only – the Shrinkage Rate is reported weekly and monthly") + notices(a) + `
      ${card("Daily Gross Loss vs Gross Gain", "EGP · line = Net Adjustment Cost", chartSlot("c-d"))}
      <div class="grid3">
        ${card("Daily detail", "", table([
          { h: "Date", f: (d) => `<b>${d.weekday.slice(0, 3)} ${dm(d.date)}</b>` }, ...measureCols,
          { h: "No valid ref.", n: true, f: (d) => (d.refToCorrect ? `<span class="pill info">${d.refToCorrect}</span>` : "0"), t: cnt("refToCorrect") },
          { h: "Excluded", n: true, f: (d) => (d.excluded ? `<span class="pill warn">${d.excluded}</span>` : "0"), t: cnt("excluded") },
          { h: "RTV / PB", n: true, f: (d) => d.nonShrink, t: cnt("nonShrink") },
          { h: "Stock snapshot", n: true, f: (d) => (d.snapshot == null ? `<span class="pill warn">⚠ Missing</span>` : egp(d.snapshot)) },
        ], a.daily, { total: true, scroll: true }))}
        ${card("Snapshot calendar", "Daily stock valuation snapshots in this period", chartSlot("c-cal") + `<p class="cs" style="margin-top:10px">${statusPill(a)}</p><p class="cs">Average Stock Value = <b>${egp(a.snap.average)}</b> (arithmetic mean of the available snapshots).</p>`)}
      </div>`;
    C.columns($("c-d"), { labels: a.daily.map((d) => dm(d.date)), tipLabels: a.daily.map((d) => `${d.weekday} ${dm(d.date)}`), series: [{ name: "Gross Loss Cost", color: COLORS.loss, values: a.daily.map((d) => d.loss) }, { name: "Gross Gain Value", color: COLORS.gain, values: a.daily.map((d) => d.gain) }], line: { name: "Net Adjustment Cost", color: COLORS.net, values: a.daily.map((d) => d.net) }, fmt: (x) => egp(x), height: 280 });
    C.calendar($("c-cal"), { days: a.daily.map((d) => ({ label: d.date.slice(8), cls: d.snapshot == null ? (d.date > lastSnapDay() ? "out" : "miss") : "ok", tip: `<b>${d.weekday} ${dm(d.date)}</b><div>${d.snapshot == null ? "No snapshot – excluded, not estimated" : "Stock value: " + egp(d.snapshot)}</div>` })) });
  }
  const lastSnapDay = () => { let m = ""; for (const k of R.data.snapshots.byDate.keys()) if (k > m) m = k; return m; };

  function nonShrink(cat, color) {
    return (v, p, a, prev, head) => {
      const r = a.nonShrinkReports[cat], T = trendSeries();
      v.innerHTML = head(`${cat} report`, "Non-Shrinkage Category") + `
        <div class="notice info">ℹ <div><b>${cat} is a Non-Shrinkage Category.</b> It is identified <b>before</b> shrinkage classification, reported here only, and <b>excluded</b> from the Shrinkage Rate and every shrinkage view.</div></div>
        <div class="notice warn">⚠ <div><b>Identifier NOT SET (Q8 pending).</b> No Odoo field or value is configured for ${cat} yet, so no line can be reported here. In Odoo, RTV and Pull Back are transfers (e.g. <code>RTV/Stock</code>, <code>MDC-PULL/…</code>) that do not pass through Inventory adjustment.</div></div>
        <div class="kpis">
          ${kpi(`${cat} cost`, kvMoney(r.cost), "Costed, valid-quantity lines", "", "", color)}
          ${kpi("Lines", n0(r.count), `${cat} movements in the period`)}
          ${kpi("Quantity", n0(r.qty), "Units (valid lines)")}
          ${kpi("Missing Cost lines", n0(r.missingCost), r.missingCost ? `<span class="pill bad">✕ not substituted</span>` : `<span class="pill good">✓ all costed</span>`)}
          ${kpi("Invalid Quantity lines", n0(r.invalidQty), r.invalidQty ? `<span class="pill warn">⚠ not in cost</span>` : `<span class="pill good">✓ none</span>`)}
        </div>
        ${card(`${cat} cost by period`, "EGP · click a period to select it", chartSlot("c-ns"))}
        ${card(`${cat} lines`, `${r.count} lines in the selected period`, table(lineCols(), r.lines, { scroll: true, cap: MAX_LINES, empty: `No ${cat} lines in this period.` }))}`;
      C.columns($("c-ns"), { labels: T.labels, tipLabels: T.tipLabels, series: [{ name: `${cat} cost`, color, values: T.as.map((x) => x.nonShrinkReports[cat].cost) }], fmt: (x) => egp(x), highlight: T.hi, onClick: selectPeriod,
        tipExtra: (k) => `<div class="muted">${T.as[k].nonShrinkReports[cat].count} lines · ${n0(T.as[k].nonShrinkReports[cat].qty)} units</div>` });
    };
  }

  function unclassified(v, p, a, prev, head) {
    const group = (lines, key) => { const m = new Map(); for (const l of lines) { const k = l[key]; const r = m.get(k) || { reason: k, lines: 0, cost: 0 }; r.lines++; r.cost += l.cost || 0; m.set(k, r); } return Array.from(m.values()).sort((x, y) => y.lines - x.lines); };
    const exR = group(a.excluded, "excludedReason"), refR = group(a.refToCorrect, "refProblem");
    v.innerHTML = head("Unclassified adjustments") + `
      <div class="notice warn">⚠ <div>Nothing here is corrected or assigned automatically. <b>A · Excluded from KPIs:</b> the Loss/Gain direction could not be recognised or the quantity is invalid. <b>B · Counted in KPIs, reference to correct:</b> the direction is valid, but the Operation Reference is missing or invalid.</div></div>
      <div class="kpis k3">
        ${kpi("A · Excluded lines", n0(a.excluded.length), "Not in any KPI")}
        ${kpi("B · No valid reference", n0(a.refToCorrect.length), `Counted in KPIs · ${egp(a.refToCorrect.reduce((s, l) => s + (l.cost || 0), 0))}`)}
        ${kpi("Lines with a valid reference", n0(a.counted.length - a.refToCorrect.length), `of ${n0(a.counted.length)} Loss/Gain lines`)}
      </div>
      <div class="grid2">
        ${card("A · Excluded from KPIs – by reason", "", table([{ h: "Reason", f: (r) => `<span class="pill warn">${esc(r.reason)}</span>` }, { h: "Lines", n: true, f: (r) => r.lines }], exR, { empty: "None in this period." }))}
        ${card("B · Counted in KPIs, reference to correct – by reason", "", table([{ h: "Reason", f: (r) => `<span class="pill info">${esc(r.reason)}</span>` }, { h: "Lines", n: true, f: (r) => r.lines }, { h: "Cost in KPIs", n: true, f: (r) => egp(r.cost) }], refR, { empty: "None in this period." }))}
      </div>
      ${card("A · Excluded lines", "", table(lineCols([{ h: "Reason", f: (l) => `<span class="pill warn">${esc(l.excludedReason)}</span>` }]), a.excluded, { scroll: true, cap: MAX_LINES, empty: "None in this period." }))}
      ${card("B · Lines to correct (counted under “No valid reference”)", "", table(lineCols([{ h: "Direction", f: (l) => `<span class="${l.direction === "Loss" ? "loss" : "gain"}">${l.direction}</span>` }, { h: "Problem", f: (l) => `<span class="pill info">${esc(l.refProblem)}</span>` }]), a.refToCorrect, { scroll: true, cap: MAX_LINES, empty: "None in this period." }))}`;
  }

  function quality(v, p, a, prev, head) {
    const d = R.data, m = d.master;
    const snapDays = (() => { const out = []; let first = "9999", last = ""; for (const k of d.snapshots.byDate.keys()) { if (k < first) first = k; if (k > last) last = k; } if (!last) return out; for (let t = Date.parse(first + "T00:00:00Z"); t <= Date.parse(last + "T00:00:00Z"); t += 86400000) out.push(new Date(t).toISOString().slice(0, 10)); return out; })();
    const missingDays = snapDays.filter((k) => !d.snapshots.byDate.has(k));
    const counted = d.moves.counted;
    const missingCost = counted.filter((l) => l.cost == null).length;
    const noRef = counted.filter((l) => !l.ref).length;
    const invQty = d.moves.excluded.filter((l) => l.excludedGroup === "Invalid Quantity").length;
    const noDir = d.moves.excluded.filter((l) => l.excludedGroup === "Direction not recognised").length;
    // Audit item 9 (owner decision 29 Nov 2026): neutral counts only — no "within control" judgement or threshold.
    const tile = (label, value, sub, flagged, unit) => `<div class="kpi"><div class="kl">${esc(label)}</div><div class="kv">${value}</div><div class="ks">${sub}</div><div class="kd">${n0(flagged)} ${esc(unit)} flagged</div></div>`;
    const ps = periods(state.ptype);
    const pill = (n, cls = "warn") => (n ? `<span class="pill ${cls}">${cls === "bad" ? "✕" : "⚠"} ${n}</span>` : `<span class="pill good">✓ 0</span>`);
    v.innerHTML = `<div class="h"><h1>Data quality</h1><span class="sub">Whole loaded dataset · moves since ${esc(SOURCE.from)} · ${snapDays.length ? `snapshots ${dm(snapDays[0])} – ${dm(snapDays[snapDays.length - 1])} ${snapDays[0].slice(0, 4)}` : "no snapshot recorded yet"}</span><span class="live-chip">LIVE · MDC</span></div>
      <div class="dq">
        ${tile("Snapshot completeness", n0(snapDays.length - missingDays.length), `of ${snapDays.length} days available · ${missingDays.length} missing`, missingDays.length, missingDays.length === 1 ? "day" : "days")}
        ${tile("No valid reference", n0(noRef), `of ${n0(counted.length)} Loss/Gain lines (counted in KPIs)`, noRef, noRef === 1 ? "line" : "lines")}
        ${tile("Direction recognised", n0(counted.length), `Loss/Gain lines · ${n0(noDir)} direction not recognised · ${n0(invQty)} invalid quantity`, d.moves.excluded.length, d.moves.excluded.length === 1 ? "line" : "lines")}
        ${tile("Cost availability", n0(counted.length - missingCost), `of ${n0(counted.length)} Loss/Gain lines costed · ${n0(missingCost)} with Missing Cost`, missingCost, missingCost === 1 ? "line" : "lines")}
      </div>
      ${card("Daily snapshot calendar", "From the first to the last recorded MDC snapshot · red = missing snapshot (never estimated; the period is marked incomplete)" + (SNAPFEED.error ? ` · <span class="pill bad">✕ ${esc(SNAPFEED.error)}</span>` : ""), snapDays.length ? chartSlot("c-cal") : `<p class="cs">No daily snapshot has been recorded yet. The daily snapshot job (api/snapshot, every evening) records MDC stock value from the day it was started; earlier days stay missing and are never estimated.</p>`)}
      <div class="grid2">
        ${card("Source → Destination combinations", "Every direction found and how it was classified (whole dataset, RTV / Pull Back excluded)", table([
          { h: "From", f: (r) => `<span class="mono">${esc(r.src || "—")}</span>` }, { h: "To", f: (r) => `<span class="mono">${esc(r.dst || "—")}</span>` },
          { h: "Classification", f: (r) => (r.classification.startsWith("Loss") ? `<span class="loss"><b>${esc(r.classification)}</b></span>` : r.classification.startsWith("Gain") ? `<span class="gain"><b>${esc(r.classification)}</b></span>` : `<span class="pill warn">${esc(r.classification)}</span>`) },
          { h: "Lines", n: true, f: (r) => n0(r.lines) }], Array.from(d.moves.combos.values()).sort((x, y) => y.lines - x.lines), { scroll: true }))}
        ${card("Data checks", "Flags are shown, never filled in", table([{ h: "Check", f: (r) => esc(r[0]) }, { h: "Result", n: true, f: (r) => r[1] }], [
          ["Reference Master: all 7 codes exactly once, valid Status", m.valid ? `<span class="pill good">✓ Valid (${m.codes.size} codes)</span>` : `<span class="pill bad">✕ Master Validation error</span>`],
          ["Lines with Missing Cost (counted, never in cost)", pill(missingCost, "bad")],
          ["Lines with no valid reference (counted in KPIs)", pill(noRef)],
          ["Lines using an Inactive reference", pill(counted.filter((l) => l.refStatus === "Inactive").length)],
          ["Excluded – direction not recognised", pill(noDir)],
          ["Excluded – invalid quantity (zero / negative / missing)", pill(invQty)],
          ["Lines with missing SKU (counted, never filled in)", pill(counted.filter((l) => !l.sku).length)],
          ["Lines with missing Product Category (counted, never filled in)", pill(counted.filter((l) => !l.category).length)],
          ["Lines with no usable date", pill(d.moves.unplaced.length)],
          ["Missing daily snapshots", missingDays.length ? `<span class="pill warn">⚠ ${missingDays.map(dm).join(", ")}</span>` : `<span class="pill good">✓ 0</span>`],
        ]))}
      </div>
      ${card(`Period completeness and reconciliation – ${state.ptype}`, "", table([
        { h: "Period", f: (x) => esc(longLabel(x)) },
        { h: "Snapshots", n: true, f: (x) => `${analyse(x).snap.count}/${analyse(x).snap.expected}` },
        { h: "Status", f: (x) => statusPill(analyse(x)) },
        { h: "Loss lines", n: true, f: (x) => n0(analyse(x).totals.lossLines) },
        { h: "Gain lines", n: true, f: (x) => n0(analyse(x).totals.gainLines) },
        { h: "Missing Cost", n: true, f: (x) => analyse(x).totals.missingCost },
        { h: "No valid ref.", n: true, f: (x) => analyse(x).refToCorrect.length },
        { h: "Excluded", n: true, f: (x) => analyse(x).excluded.length },
        { h: "Reconciliation", f: (x) => reconPill(analyse(x)) },
      ], ps, { scroll: true }))}
      ${card("Lines that cannot be placed in a period", "Excluded from every report until corrected at source", table(lineCols([{ h: "Problem", f: (l) => `<span class="pill warn">⚠ ${esc(l.unplacedReason)}</span>` }]), d.moves.unplaced, { cap: MAX_LINES, empty: "None." }))}
      <div class="notice info">ℹ <div><b>Live mapping (owner decisions 10 Dec 2026):</b> Warehouse = locations of the Odoo warehouse <code>MDC</code> (shown as <code>[MDC] …</code>) · ADJ = <code>${esc(SOURCE.adjLocation)}</code> only · Unit cost = cost booked by Odoo at the time of the move (stock valuation layer) · Operation Reference: not in Odoo, so every line is under "No valid reference" until references are decided · ${n0(SOURCE.moveCount)} Odoo moves loaded since ${esc(SOURCE.from)}.</div></div>`;
    if (snapDays.length) C.calendar($("c-cal"), { days: snapDays.map((k) => ({ label: dm(k), cls: d.snapshots.byDate.has(k) ? "ok" : "miss", tip: `<b>${k}</b><div>${d.snapshots.byDate.has(k) ? "Stock value: " + egp(d.snapshots.byDate.get(k)) : "Missing snapshot – not estimated"}</div>` })) });
  }

  render();
  }
})();
