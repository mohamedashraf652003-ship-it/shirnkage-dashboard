/* Presentation-mode dashboard on the embedded DEMO dataset. All figures come from dashboard/engine.js. */
(function () {
  "use strict";
  const D = window.DemoData;
  const C = window.Charts;
  const R = D.run();
  const $ = (id) => document.getElementById(id);
  const esc = (s) => String(s == null ? "" : s).replace(/[&<>"']/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[c]));
  const COLORS = { loss: "#e34948", gain: "#2a78d6", net: "#0b0b0b", rtv: "#6250d6", pb: "#1baf7a", seq: "#2a78d6" };

  // ---- formatting (EGP everywhere) ----
  const egp = (v, dp = 0) => (v == null ? "—" : (v < 0 ? "−" : "") + "EGP " + Math.abs(v).toLocaleString("en-US", { minimumFractionDigits: dp, maximumFractionDigits: dp }));
  const egpC = (v) => (v < 0 ? "−" : "") + "EGP " + C.compact(Math.abs(v));
  const n0 = (v) => (v == null ? "—" : v.toLocaleString("en-US", { maximumFractionDigits: 0 }));
  const pct = (v, dp = 3) => (v == null ? "n/a" : v.toLocaleString("en-US", { minimumFractionDigits: dp, maximumFractionDigits: dp }) + "%");
  const MONTHS = ["Jan", "Feb", "Mar", "Apr", "May", "Jun", "Jul", "Aug", "Sep", "Oct", "Nov", "Dec"];
  const dm = (k) => `${+k.slice(8, 10)} ${MONTHS[+k.slice(5, 7) - 1]}`;
  const shortLabel = (p) => (p.type === "weekly" ? `${dm(p.start)}–${dm(p.end)}` : `${MONTHS[+p.start.slice(5, 7) - 1]} ${p.start.slice(0, 4)}`);
  const longLabel = (p) => (p.type === "weekly" ? `Week Sat ${dm(p.start)} – Fri ${dm(p.end)} ${p.end.slice(0, 4)}` : p.label);

  // ---- state & cache ----
  const cache = new Map();
  const analyse = (p) => { if (!cache.has(p.type + p.id)) cache.set(p.type + p.id, R.analyse(p)); return cache.get(p.type + p.id); };
  const periods = (t) => R.periods[t];
  const latestComplete = (t) => { const ps = periods(t); for (let i = ps.length - 1; i >= 0; i--) if (analyse(ps[i]).snap.complete) return ps[i].id; return ps[ps.length - 1].id; };
  const state = { ptype: "weekly", pid: null, tab: "overview", skuQuery: "" };
  state.pid = latestComplete("weekly");
  const cur = () => periods(state.ptype).find((p) => p.id === state.pid);
  const idx = () => periods(state.ptype).findIndex((p) => p.id === state.pid);

  // ---- filters ----
  document.querySelectorAll("[data-ptype]").forEach((b) => b.addEventListener("click", () => {
    if (state.ptype === b.dataset.ptype) return;
    // keep the same point in time when switching period type
    const ref = cur().end > R.data.moves.lines[R.data.moves.lines.length - 1].dateKey ? cur().start : cur().end;
    state.ptype = b.dataset.ptype;
    const hit = periods(state.ptype).find((p) => ref >= p.start && ref <= p.end);
    state.pid = hit ? hit.id : latestComplete(state.ptype);
    render();
  }));
  $("period").addEventListener("change", (e) => { state.pid = e.target.value; render(); });
  $("prev").addEventListener("click", () => { const i = idx(); if (i > 0) { state.pid = periods(state.ptype)[i - 1].id; render(); } });
  $("next").addEventListener("click", () => { const i = idx(); const ps = periods(state.ptype); if (i < ps.length - 1) { state.pid = ps[i + 1].id; render(); } });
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
    if (mode === "pp") {
      const d = curV - prevV;
      return `<div class="kd"><b class="${d > 0 ? "up" : "down"}">${d > 0 ? "▲" : "▼"} ${pct(Math.abs(d))} pts</b> vs previous ${word}</div>`;
    }
    if (prevV === 0) return `<div class="kd">Previous ${word}: ${egp(prevV)}</div>`;
    const d = ((curV - prevV) / Math.abs(prevV)) * 100;
    const cls = mode === "neutral" ? "" : d > 0 ? "up" : "down";
    return `<div class="kd"><b class="${cls}">${d > 0 ? "▲" : "▼"} ${Math.abs(d).toFixed(1)}%</b> vs previous ${word} (${egp(prevV)})</div>`;
  }
  const kpi = (label, value, sub, extra = "", cls = "", dot = "") =>
    `<div class="kpi ${cls}"><div class="kl">${dot ? `<i style="background:${dot}"></i>` : ""}${esc(label)}</div><div class="kv">${value}</div><div class="ks">${sub}</div>${extra}</div>`;
  const kvMoney = (v) => `${v < 0 ? "−" : ""}${n0(Math.abs(v))}<small>EGP</small>`;
  const card = (title, sub, body, cls = "") => `<section class="card ${cls}"><h2>${esc(title)}</h2>${sub ? `<p class="cs">${sub}</p>` : ""}${body}</section>`;
  const chartSlot = (id) => `<div class="chart" id="${id}"></div>`;
  const statusPill = (a) => a.snap.complete
    ? `<span class="pill good">✓ Complete · ${a.snap.count}/${a.snap.expected} snapshots</span>`
    : `<span class="pill warn">⚠ Incomplete · ${a.snap.count}/${a.snap.expected} snapshots</span>`;
  const codeCell = (id, desc) => `<span class="code">${esc(id)}</span> ${esc(desc || "")}`;
  const ILLUS = `<span class="illus-chip">Illustrative draft codes – not approved</span>`;

  function table(cols, rows, opts = {}) {
    const head = cols.map((c) => `<th class="${c.n ? "n" : ""}">${c.h}</th>`).join("");
    const body = rows.length ? rows.map((r) => `<tr>${cols.map((c) => `<td class="${c.n ? "n" : ""} ${c.cls ? c.cls(r) : ""}">${c.f(r)}</td>`).join("")}</tr>`).join("")
      : `<tr><td colspan="${cols.length}" class="empty">${esc(opts.empty || "No rows for this period.")}</td></tr>`;
    const foot = opts.total && rows.length ? `<tfoot><tr>${cols.map((c, i) => `<td class="${c.n ? "n" : ""}">${i === 0 ? "Total" : c.t ? c.t(rows) : ""}</td>`).join("")}</tr></tfoot>` : "";
    return `<div class="${opts.scroll ? "tscroll" : ""}"><table class="t"><thead><tr>${head}</tr></thead><tbody>${body}</tbody>${foot}</table></div>`;
  }
  const sum = (k) => (rows) => egp(rows.reduce((s, r) => s + (r[k] || 0), 0));
  const measureCols = [
    { h: "Gross Loss Cost", n: true, f: (r) => egp(r.loss), cls: () => "loss", t: sum("loss") },
    { h: "Gross Gain Value", n: true, f: (r) => egp(r.gain), cls: () => "gain", t: sum("gain") },
    { h: "Net Adjustment Cost", n: true, f: (r) => `<b>${egp(r.net)}</b>`, t: sum("net") },
    { h: "Lines", n: true, f: (r) => n0(r.lines), t: (rows) => n0(rows.reduce((s, r) => s + r.lines, 0)) },
  ];
  const lineCols = (extra = []) => [
    { h: "Date", f: (l) => (l.dateKey ? dm(l.dateKey) + " " + l.dateKey.slice(0, 4) : `<span class="muted">${esc(l.dateRaw || "missing")}</span>`) },
    { h: "Reference", f: (l) => `<span class="mono">${esc(l.reference)}</span>` },
    { h: "SKU", f: (l) => `<span class="mono">${esc(l.sku)}</span>` },
    { h: "Product", f: (l) => esc(l.product) },
    { h: "Category", f: (l) => (l.category ? esc(l.category) : `<span class="pill warn">⚠ Missing</span>`) },
    { h: "Qty", n: true, f: (l) => n0(l.qty) },
    { h: "Unit cost", n: true, f: (l) => (l.unitCost == null ? `<span class="pill bad">✕ Missing Cost</span>` : egp(l.unitCost, 2)) },
    { h: "Adjustment cost", n: true, f: (l) => (l.cost == null ? "—" : egp(l.cost, 2)) },
    ...extra,
  ];

  // ---- notices for the selected period ----
  function notices(a) {
    const out = [];
    if (!a.snap.complete) out.push(`<div class="notice warn">⚠ <div><b>Incomplete period.</b> ${a.snap.missing.length} of ${a.snap.expected} daily stock snapshots are missing (${a.snap.missing.map((m) => dm(m.date)).join(", ")}). Average Stock Value uses the ${a.snap.count} available snapshots only – nothing is estimated.</div></div>`);
    if (a.uncoded.length) out.push(`<div class="notice info">ℹ <div><b>${a.uncoded.length} uncoded adjustment lines</b> (${egp(a.uncodedCost)}) are excluded from the Shrinkage Rate until a valid code is assigned. <a href="#" data-goto="uncoded">Review Uncoded Adjustments ›</a></div></div>`);
    return out.join("");
  }

  // ---- tabs ----
  const TABS = [
    ["overview", "Executive overview"], ["lossgain", "Loss vs Gain"], ["operations", "Operations & departments"], ["products", "Products & categories"],
    ["top10", "Top 10 losses"], ["daily", "Daily follow-up"], ["rtv", "RTV report"], ["pullback", "Pull Back report"], ["uncoded", "Uncoded adjustments"], ["quality", "Data quality"],
  ];
  document.addEventListener("click", (e) => { const g = e.target.closest("[data-goto]"); if (g) { e.preventDefault(); state.tab = g.dataset.goto; render(); window.scrollTo(0, 0); } });

  function render() {
    const ps = periods(state.ptype), p = cur(), a = analyse(p), i = idx();
    const prev = i > 0 ? analyse(ps[i - 1]) : null;
    document.querySelectorAll("[data-ptype]").forEach((b) => b.classList.toggle("on", b.dataset.ptype === state.ptype));
    $("period").innerHTML = ps.map((x) => `<option value="${x.id}" ${x.id === state.pid ? "selected" : ""}>${esc(longLabel(x))}${analyse(x).snap.complete ? "" : "  (incomplete)"}</option>`).join("");
    $("prev").disabled = i <= 0; $("next").disabled = i >= ps.length - 1;
    $("pstatus").innerHTML = statusPill(a);
    $("tabs").innerHTML = TABS.map(([id, l]) => `<button data-tab="${id}" class="${state.tab === id ? "on" : ""}">${l}${id === "uncoded" && a.uncoded.length ? `<span class="count">${a.uncoded.length}</span>` : ""}</button>`).join("");
    $("tabs").querySelectorAll("[data-tab]").forEach((b) => b.addEventListener("click", () => { state.tab = b.dataset.tab; render(); }));
    const head = (title, sub) => `<div class="h"><h1>${esc(title)}</h1><span class="sub">${esc(longLabel(p))}${sub ? " · " + sub : ""}</span><span class="demo-chip">DEMO DATA</span></div>`;
    const v = $("view");
    const views = { overview, lossgain, operations, products, top10, daily, rtv: nonShrink("RTV", COLORS.rtv), pullback: nonShrink("Pull Back", COLORS.pb), uncoded, quality };
    v.innerHTML = "";
    views[state.tab](v, p, a, prev, head);
  }

  // ---- views ----
  function trendSeries() {
    const ps = periods(state.ptype);
    return { ps, as: ps.map(analyse), labels: ps.map(shortLabel), tipLabels: ps.map(longLabel), hi: idx() };
  }
  const selectPeriod = (k) => { state.pid = periods(state.ptype)[k].id; render(); };

  function overview(v, p, a, prev, head) {
    const t = a.totals, s = a.snap;
    v.innerHTML = head("Executive overview") + notices(a) + `
      <div class="kpis">
        ${kpi("Gross Loss Cost", kvMoney(t.loss), `${n0(t.lossLines)} loss lines`, delta(t.loss, prev && prev.totals.loss), "", COLORS.loss)}
        ${kpi("Gross Gain Value", kvMoney(t.gain), `${n0(t.gainLines)} gain lines`, delta(t.gain, prev && prev.totals.gain, "neutral"), "", COLORS.gain)}
        ${kpi("Net Adjustment Cost", kvMoney(t.net), "Gross Loss − Gross Gain", delta(t.net, prev && prev.totals.net))}
        ${kpi("Average Stock Value", s.average == null ? "—" : kvMoney(s.average), `Mean of ${s.count} daily snapshots`, `<div class="kd">${statusPill(a)}</div>`)}
        ${kpi("Shrinkage Rate", pct(a.rate), "Net ÷ Average Stock Value × 100", delta(a.rate, prev && prev.rate, "pp"), "hero")}
      </div>
      <div class="grid2">
        ${card("Shrinkage Rate trend", `${state.ptype === "weekly" ? "Weekly (Sat–Fri)" : "Monthly"} · hollow points = incomplete snapshot period · click a point to select the period`, chartSlot("c-rate"))}
        ${card("Gross Loss vs Gross Gain", "Per period, EGP · line = Net Adjustment Cost · click a period to select it", chartSlot("c-lg"))}
      </div>
      <div class="grid2">
        ${card("Operation Groups", "Gross Loss Cost and Gross Gain Value, EGP, selected period", chartSlot("c-grp"))}
        ${card("Responsible Departments", "Gross Loss Cost and Gross Gain Value, EGP, selected period", chartSlot("c-dep"))}
      </div>
      <div class="grid3">
        ${card("Top 5 Loss Codes", `By Gross Loss Cost, selected period · ${ILLUS}`, chartSlot("c-top5"))}
        ${card("Control status", "Selected period", `
          <table class="t"><tbody>
            <tr><td>Snapshot completeness</td><td class="n">${statusPill(a)}</td></tr>
            <tr><td>Uncoded adjustment lines</td><td class="n">${a.uncoded.length ? `<span class="pill info">ℹ ${a.uncoded.length} lines · ${egp(a.uncodedCost)}</span>` : `<span class="pill good">✓ None</span>`}</td></tr>
            <tr><td>Missing Cost lines</td><td class="n">${a.missingCostLines.length ? `<span class="pill bad">✕ ${a.missingCostLines.length} lines</span>` : `<span class="pill good">✓ None</span>`}</td></tr>
            <tr><td>RTV (separate report)</td><td class="n">${egp(a.nonShrinkReports.RTV.cost)} · ${a.nonShrinkReports.RTV.count} lines</td></tr>
            <tr><td>Pull Back (separate report)</td><td class="n">${egp(a.nonShrinkReports["Pull Back"].cost)} · ${a.nonShrinkReports["Pull Back"].count} lines</td></tr>
          </tbody></table>`)}
      </div>`;
    const T = trendSeries();
    C.line($("c-rate"), { labels: T.labels, tipLabels: T.tipLabels, values: T.as.map((x) => x.rate), color: COLORS.net, name: "Shrinkage Rate", fmt: (x) => pct(x), tickFmt: (x) => pct(x, 2), hollow: T.as.map((x) => !x.snap.complete), highlight: T.hi, onClick: selectPeriod,
      tipExtra: (k) => `<div class="muted">${T.as[k].snap.count}/${T.as[k].snap.expected} snapshots${T.as[k].snap.complete ? "" : " · incomplete"}</div>` });
    C.columns($("c-lg"), { labels: T.labels, tipLabels: T.tipLabels, series: [{ name: "Gross Loss Cost", color: COLORS.loss, values: T.as.map((x) => x.totals.loss) }, { name: "Gross Gain Value", color: COLORS.gain, values: T.as.map((x) => x.totals.gain) }],
      line: { name: "Net Adjustment Cost", color: COLORS.net, values: T.as.map((x) => x.totals.net) }, fmt: (x) => egp(x), highlight: T.hi, onClick: selectPeriod });
    groupBars($("c-grp"), a, "group");
    groupBars($("c-dep"), a, "dept");
    const top5 = a.top10Codes.slice(0, 5);
    C.hbars($("c-top5"), { rows: top5.map((r) => ({ label: r.key, sub: r.label.split(" — ")[1], values: [r.loss], extra: `<div class="muted">${r.lossLines} loss lines</div>` })), series: [{ name: "Gross Loss Cost", color: COLORS.loss }], fmt: (x) => egp(x), valueLabels: true, labelWidth: 300 });
  }

  // Always show every approved operation group / department, including those with no activity.
  function padded(a, id) {
    const rows = a.breakdowns.find((b) => b.id === id).rows.slice();
    const list = id === "group" ? Object.keys(window.ShrinkageEngine.OPERATION_GROUPS) : id === "dept" ? window.ShrinkageEngine.DEPARTMENTS : [];
    for (const k of list) if (!rows.some((r) => r.key === k)) rows.push({ key: k, label: k, loss: 0, gain: 0, net: 0, lines: 0, lossLines: 0, gainLines: 0, missingCost: 0 });
    return rows.sort((x, y) => y.loss - x.loss || y.gain - x.gain);
  }
  function groupBars(el, a, id) {
    const rows = padded(a, id);
    C.hbars(el, { rows: rows.map((r) => ({ label: r.label, values: [r.loss, r.gain], extra: `<div>Net: <b>${egp(r.net)}</b></div><div class="muted">${r.lines} lines</div>` })),
      series: [{ name: "Gross Loss Cost", color: COLORS.loss }, { name: "Gross Gain Value", color: COLORS.gain }], fmt: (x) => egp(x), valueLabels: "all", labelWidth: 170 });
  }

  function lossgain(v, p, a, prev, head) {
    const t = a.totals;
    const type = a.breakdowns.find((b) => b.id === "type").rows;
    const T = trendSeries();
    v.innerHTML = head("Loss vs Gain") + notices(a) + `
      <div class="kpis k4">
        ${kpi("Gross Loss Cost", kvMoney(t.loss), `${n0(t.lossLines)} loss lines`, delta(t.loss, prev && prev.totals.loss), "", COLORS.loss)}
        ${kpi("Gross Gain Value", kvMoney(t.gain), `${n0(t.gainLines)} gain lines`, delta(t.gain, prev && prev.totals.gain, "neutral"), "", COLORS.gain)}
        ${kpi("Net Adjustment Cost", kvMoney(t.net), "Gross Loss − Gross Gain", delta(t.net, prev && prev.totals.net))}
        ${kpi("Gain offset", t.loss ? pct((t.gain / t.loss) * 100, 1) : "—", "Gross Gain as a share of Gross Loss")}
      </div>
      ${card("Gross Loss vs Gross Gain by period", "EGP · line = Net Adjustment Cost · click a period to select it", chartSlot("c-lg"))}
      <div class="grid2">
        ${card("Daily Loss vs Gain", "Selected period, EGP", chartSlot("c-daily"))}
        ${card("Loss vs Gain breakdown", "Selected period", table([{ h: "Adjustment type", f: (r) => `<b>${esc(r.label)}</b>` }, ...measureCols], type, { total: true }))}
      </div>
      ${card("All periods", "Gross Loss, Gross Gain and Net kept as separate measures", table([
        { h: "Period", f: (x) => esc(longLabel(x.p)) },
        { h: "Gross Loss Cost", n: true, cls: () => "loss", f: (x) => egp(x.a.totals.loss) },
        { h: "Gross Gain Value", n: true, cls: () => "gain", f: (x) => egp(x.a.totals.gain) },
        { h: "Net Adjustment Cost", n: true, f: (x) => `<b>${egp(x.a.totals.net)}</b>` },
        { h: "Average Stock Value", n: true, f: (x) => egp(x.a.snap.average) },
        { h: "Shrinkage Rate", n: true, f: (x) => pct(x.a.rate) },
        { h: "Snapshots", n: true, f: (x) => (x.a.snap.complete ? `${x.a.snap.count}/${x.a.snap.expected}` : `<span class="pill warn">⚠ ${x.a.snap.count}/${x.a.snap.expected}</span>`) },
      ], T.ps.map((x, k) => ({ p: x, a: T.as[k] }))))}`;
    C.columns($("c-lg"), { labels: T.labels, tipLabels: T.tipLabels, series: [{ name: "Gross Loss Cost", color: COLORS.loss, values: T.as.map((x) => x.totals.loss) }, { name: "Gross Gain Value", color: COLORS.gain, values: T.as.map((x) => x.totals.gain) }],
      line: { name: "Net Adjustment Cost", color: COLORS.net, values: T.as.map((x) => x.totals.net) }, fmt: (x) => egp(x), highlight: T.hi, onClick: selectPeriod, height: 280 });
    C.columns($("c-daily"), { labels: a.daily.map((d) => dm(d.date)), tipLabels: a.daily.map((d) => `${d.weekday} ${dm(d.date)}`), series: [{ name: "Gross Loss Cost", color: COLORS.loss, values: a.daily.map((d) => d.loss) }, { name: "Gross Gain Value", color: COLORS.gain, values: a.daily.map((d) => d.gain) }], fmt: (x) => egp(x) });
  }

  function operations(v, p, a, prev, head) {
    const grp = padded(a, "group"), dep = padded(a, "dept"), codes = a.breakdowns.find((b) => b.id === "code").rows;
    const share = (r) => (a.totals.loss ? pct((r.loss / a.totals.loss) * 100, 1) : "—");
    v.innerHTML = head("Operations & departments") + notices(a) + `
      <div class="grid2">
        ${card("Operation Groups", "Seven approved warehouse operation groups", chartSlot("c-grp") + table([{ h: "Operation Group", f: (r) => `<b>${esc(r.label)}</b>` }, ...measureCols, { h: "Share of loss", n: true, f: share }], grp, { total: true }))}
        ${card("Responsible Departments", "Five approved departments", chartSlot("c-dep") + table([{ h: "Department", f: (r) => `<b>${esc(r.label)}</b>` }, ...measureCols, { h: "Share of loss", n: true, f: share }], dep, { total: true }))}
      </div>
      ${card("Shrinkage Code breakdown", `Every code used in the period · ${ILLUS}`, table([
        { h: "Code", f: (r) => codeCell(r.key, r.label.split(" — ")[1]) },
        { h: "Operation Group", f: (r) => esc(R.data.codeMaster.codes.get(r.key)["Operation Group"]) },
        { h: "Department", f: (r) => esc(R.data.codeMaster.codes.get(r.key)["Responsible Department"]) },
        { h: "Type", f: (r) => { const t = R.data.codeMaster.codes.get(r.key)["Adjustment Type"]; return `<span class="${t === "Loss" ? "loss" : "gain"}">${t}</span>`; } },
        ...measureCols], codes, { total: true, scroll: true }))}`;
    groupBars($("c-grp"), a, "group");
    groupBars($("c-dep"), a, "dept");
  }

  function products(v, p, a, prev, head) {
    const cat = a.breakdowns.find((b) => b.id === "category").rows, sku = a.breakdowns.find((b) => b.id === "sku").rows;
    v.innerHTML = head("Products & categories") + notices(a) + `
      ${card("Product Categories", "Gross Loss Cost and Gross Gain Value, EGP", chartSlot("c-cat") + table([{ h: "Product Category", f: (r) => (r.key.startsWith("⚠") ? `<span class="pill warn">⚠ Missing category</span>` : `<b>${esc(r.label)}</b>`) }, ...measureCols], cat, { total: true }))}
      ${card("Product / SKU", `All SKUs with coded adjustments in the period (${sku.length}) <input class="searchbox" id="skuq" placeholder="Search SKU or product…" value="${esc(state.skuQuery)}">`, `<div id="skut"></div>`)}`;
    C.hbars($("c-cat"), { rows: cat.map((r) => ({ label: r.label, values: [r.loss, r.gain], extra: `<div>Net: <b>${egp(r.net)}</b></div>` })), series: [{ name: "Gross Loss Cost", color: COLORS.loss }, { name: "Gross Gain Value", color: COLORS.gain }], fmt: (x) => egp(x), valueLabels: "all", labelWidth: 170 });
    const draw = () => {
      const q = state.skuQuery.toLowerCase();
      const rows = sku.filter((r) => !q || r.label.toLowerCase().includes(q));
      $("skut").innerHTML = table([{ h: "SKU / Product", f: (r) => { const [s, ...nm] = r.label.split(" — "); return `<span class="mono">${esc(s)}</span> ${esc(nm.join(" — "))}`; } }, ...measureCols], rows, { total: true, scroll: true, empty: "No SKU matches the search." });
    };
    draw();
    $("skuq").addEventListener("input", (e) => { state.skuQuery = e.target.value; draw(); });
  }

  function top10(v, p, a, prev, head) {
    const share = (r) => (a.totals.loss ? pct((r.loss / a.totals.loss) * 100, 1) : "—");
    const tp = a.top10Products, tc = a.top10Codes;
    const cover = (rows) => (a.totals.loss ? pct((rows.reduce((s, r) => s + r.loss, 0) / a.totals.loss) * 100, 1) : "—");
    v.innerHTML = head("Top 10 losses", "ranked by Gross Loss Cost") + notices(a) + `
      <div class="grid2">
        ${card("Top 10 Loss Products", `Together ${cover(tp)} of Gross Loss Cost`, chartSlot("c-tp") + table([{ h: "#", n: true, f: (r) => tp.indexOf(r) + 1 }, { h: "SKU / Product", f: (r) => { const [s, ...nm] = r.label.split(" — "); return `<span class="mono">${esc(s)}</span><br><span class="muted">${esc(nm.join(" — "))}</span>`; } }, { h: "Gross Loss Cost", n: true, cls: () => "loss", f: (r) => egp(r.loss) }, { h: "Loss lines", n: true, f: (r) => r.lossLines }, { h: "Share", n: true, f: share }], tp))}
        ${card("Top 10 Loss Codes", `Together ${cover(tc)} of Gross Loss Cost · ${ILLUS}`, chartSlot("c-tc") + table([{ h: "#", n: true, f: (r) => tc.indexOf(r) + 1 }, { h: "Code", f: (r) => codeCell(r.key, r.label.split(" — ")[1]) }, { h: "Department", f: (r) => esc(R.data.codeMaster.codes.get(r.key)["Responsible Department"]) }, { h: "Gross Loss Cost", n: true, cls: () => "loss", f: (r) => egp(r.loss) }, { h: "Share", n: true, f: share }], tc))}
      </div>`;
    C.hbars($("c-tp"), { rows: tp.map((r) => { const [s, ...nm] = r.label.split(" — "); return { label: nm.join(" — "), sub: s, values: [r.loss] }; }), series: [{ name: "Gross Loss Cost", color: COLORS.loss }], fmt: (x) => egp(x), valueLabels: true, labelWidth: 250 });
    C.hbars($("c-tc"), { rows: tc.map((r) => ({ label: r.key, sub: r.label.split(" — ")[1], values: [r.loss] })), series: [{ name: "Gross Loss Cost", color: COLORS.loss }], fmt: (x) => egp(x), valueLabels: true, labelWidth: 250 });
  }

  function daily(v, p, a, prev, head) {
    v.innerHTML = head("Daily follow-up", "measures only – the Shrinkage Rate is reported weekly and monthly") + notices(a) + `
      ${card("Daily Gross Loss vs Gross Gain", "EGP · line = Net Adjustment Cost", chartSlot("c-d"))}
      <div class="grid3">
        ${card("Daily detail", "", table([
          { h: "Date", f: (d) => `<b>${d.weekday.slice(0, 3)} ${dm(d.date)}</b>` },
          ...measureCols,
          { h: "Uncoded", n: true, f: (d) => (d.uncoded ? `<span class="pill info">${d.uncoded}</span>` : "0"), t: (rows) => n0(rows.reduce((s, r) => s + r.uncoded, 0)) },
          { h: "RTV / PB lines", n: true, f: (d) => d.nonShrink, t: (rows) => n0(rows.reduce((s, r) => s + r.nonShrink, 0)) },
          { h: "Stock snapshot", n: true, f: (d) => (d.snapshot == null ? `<span class="pill warn">⚠ Missing</span>` : egp(d.snapshot)) },
        ], a.daily, { total: true, scroll: true }))}
        ${card("Snapshot calendar", "Daily stock valuation snapshots in this period", chartSlot("c-cal") + `<p class="cs" style="margin-top:10px">${statusPill(a)}</p><p class="cs">Average Stock Value = <b>${egp(a.snap.average)}</b> (arithmetic mean of the available snapshots).</p>`)}
      </div>`;
    C.columns($("c-d"), { labels: a.daily.map((d) => dm(d.date)), tipLabels: a.daily.map((d) => `${d.weekday} ${dm(d.date)}`), series: [{ name: "Gross Loss Cost", color: COLORS.loss, values: a.daily.map((d) => d.loss) }, { name: "Gross Gain Value", color: COLORS.gain, values: a.daily.map((d) => d.gain) }], line: { name: "Net Adjustment Cost", color: COLORS.net, values: a.daily.map((d) => d.net) }, fmt: (x) => egp(x), height: 280 });
    C.calendar($("c-cal"), { days: a.daily.map((d) => ({ label: d.date.slice(8), cls: d.snapshot == null ? (d.date > lastDataDay() ? "out" : "miss") : "ok", tip: `<b>${d.weekday} ${dm(d.date)}</b><div>${d.snapshot == null ? "No snapshot – excluded, not estimated" : "Stock value: " + egp(d.snapshot)}</div>` })) });
  }
  const lastDataDay = () => { let m = ""; for (const k of R.data.snapshots.byDate.keys()) if (k > m) m = k; return m; };

  function nonShrink(cat, color) {
    return (v, p, a, prev, head) => {
      const r = a.nonShrinkReports[cat];
      const T = trendSeries();
      v.innerHTML = head(`${cat} report`, "Non-Shrinkage Category") + `
        <div class="notice info">ℹ <div><b>${cat} is a Non-Shrinkage Category.</b> It is reported here only and is <b>excluded</b> from the Shrinkage Rate and from every shrinkage breakdown and Top 10 view.</div></div>
        <div class="kpis k4">
          ${kpi(`${cat} cost`, kvMoney(r.cost), "Costed lines only", "", "", color)}
          ${kpi("Lines", n0(r.count), `${cat} movements in the period`)}
          ${kpi("Quantity", n0(r.qty), "Units")}
          ${kpi("Missing Cost lines", n0(r.missingCost), r.missingCost ? `<span class="pill bad">✕ cost not available – not substituted</span>` : `<span class="pill good">✓ all lines costed</span>`)}
        </div>
        ${card(`${cat} cost by period`, "EGP · click a period to select it", chartSlot("c-ns"))}
        ${card(`${cat} lines`, `${r.count} lines in the selected period`, table(lineCols(), r.lines, { scroll: true, empty: `No ${cat} lines in this period.` }))}`;
      C.columns($("c-ns"), { labels: T.labels, tipLabels: T.tipLabels, series: [{ name: `${cat} cost`, color, values: T.as.map((x) => x.nonShrinkReports[cat].cost) }], fmt: (x) => egp(x), highlight: T.hi, onClick: selectPeriod,
        tipExtra: (k) => `<div class="muted">${T.as[k].nonShrinkReports[cat].count} lines · ${n0(T.as[k].nonShrinkReports[cat].qty)} units</div>` });
    };
  }

  function uncoded(v, p, a, prev, head) {
    const byReason = new Map();
    for (const l of a.uncoded) { const r = byReason.get(l.uncodedReason) || { reason: l.uncodedReason, lines: 0, cost: 0 }; r.lines++; r.cost += l.cost || 0; byReason.set(l.uncodedReason, r); }
    const reasons = Array.from(byReason.values()).sort((x, y) => y.cost - x.cost);
    const allShrinkLines = a.codedCount + a.uncoded.length;
    v.innerHTML = head("Uncoded adjustments") + `
      <div class="notice warn">⚠ <div><b>Adjustments without a valid, approved Shrinkage Code.</b> They are never assigned a code automatically and are not included in Gross Loss, Gross Gain, Net or the Shrinkage Rate. Each line should be corrected at source with the right code.</div></div>
      <div class="kpis k4">
        ${kpi("Uncoded lines", n0(a.uncoded.length), `${allShrinkLines ? pct((a.uncoded.length / allShrinkLines) * 100, 1) : "—"} of adjustment lines`)}
        ${kpi("Uncoded cost (known)", kvMoney(a.uncodedCost), "Not in the Shrinkage Rate")}
        ${kpi("Uncoded with Missing Cost", n0(a.uncodedMissingCost), "Cost not available")}
        ${kpi("Coding compliance", allShrinkLines ? pct((a.codedCount / allShrinkLines) * 100, 1) : "—", "Lines with a valid code", "", "hero")}
      </div>
      <div class="grid3">
        ${card("Uncoded lines", "", table(lineCols([{ h: "Code in source", f: (l) => (l.codeRaw ? `<span class="mono">${esc(l.codeRaw)}</span>` : `<span class="muted">(blank)</span>`) }, { h: "Reason", f: (l) => `<span class="pill ${l.uncodedReason === "No code" ? "warn" : "bad"}">${esc(l.uncodedReason)}</span>` }]), a.uncoded, { scroll: true, empty: "No uncoded adjustments in this period." }))}
        ${card("By reason", "Known cost, EGP", chartSlot("c-r") + table([{ h: "Reason", f: (r) => esc(r.reason) }, { h: "Lines", n: true, f: (r) => r.lines }, { h: "Known cost", n: true, f: (r) => egp(r.cost) }], reasons, { empty: "None." }))}
      </div>`;
    C.hbars($("c-r"), { rows: reasons.map((r) => ({ label: r.reason, values: [r.cost], extra: `<div class="muted">${r.lines} lines</div>` })), series: [{ name: "Known cost", color: COLORS.seq }], fmt: (x) => egp(x), valueLabels: true, labelWidth: 170, empty: "No uncoded adjustments in this period." });
  }

  function quality(v, p, a, prev, head) {
    const d = R.data;
    const allLines = d.moves.lines;
    const snapDays = (() => { const out = []; let first = "9999", last = ""; for (const k of d.snapshots.byDate.keys()) { if (k < first) first = k; if (k > last) last = k; } for (let t = Date.parse(first + "T00:00:00Z"); t <= Date.parse(last + "T00:00:00Z"); t += 86400000) out.push(new Date(t).toISOString().slice(0, 10)); return out; })();
    const missingDays = snapDays.filter((k) => !d.snapshots.byDate.has(k));
    const flags = new Map();
    for (const l of [...allLines, ...d.moves.unplaced]) for (const f of l.flags) flags.set(f, (flags.get(f) || 0) + 1);
    const uncodedAll = allLines.filter((l) => !l.nonShrinkage && !l.code).length;
    const shrinkAll = allLines.filter((l) => !l.nonShrinkage).length;
    const score = (ok, total) => (total ? (ok / total) * 100 : 100);
    const tile = (label, value, sub, good) => `<div class="kpi"><div class="kl">${esc(label)}</div><div class="kv">${value}</div><div class="ks">${sub}</div><div class="kd">${good ? `<span class="pill good">✓ Within control</span>` : `<span class="pill warn">⚠ Needs follow-up</span>`}</div></div>`;
    const ps = periods(state.ptype);
    v.innerHTML = `<div class="h"><h1>Data quality</h1><span class="sub">Whole demo dataset · ${dm(snapDays[0])} – ${dm(snapDays[snapDays.length - 1])} ${snapDays[0].slice(0, 4)}</span><span class="demo-chip">DEMO DATA</span></div>
      <div class="dq">
        ${tile("Snapshot completeness", pct(score(snapDays.length - missingDays.length, snapDays.length), 1), `${snapDays.length - missingDays.length} of ${snapDays.length} days · ${missingDays.length} missing`, missingDays.length === 0)}
        ${tile("Coding compliance", pct(score(shrinkAll - uncodedAll, shrinkAll), 1), `${n0(uncodedAll)} uncoded of ${n0(shrinkAll)} adjustment lines`, uncodedAll === 0)}
        ${tile("Cost availability", pct(score(allLines.length - (flags.get("Missing Cost") || 0), allLines.length), 1), `${flags.get("Missing Cost") || 0} lines with Missing Cost`, !(flags.get("Missing Cost")))}
        ${tile("Lines placed in a period", pct(score(allLines.length, allLines.length + d.moves.unplaced.length), 2), `${d.moves.unplaced.length} line(s) without a usable date`, d.moves.unplaced.length === 0)}
      </div>
      ${card("Daily snapshot calendar", "Every day of the demo dataset · red = missing snapshot (never estimated; the period is marked incomplete)", chartSlot("c-cal"))}
      <div class="grid2">
        ${card(`Period completeness – ${state.ptype}`, "Snapshots used vs expected per period", table([
          { h: "Period", f: (x) => esc(longLabel(x)) },
          { h: "Snapshots", n: true, f: (x) => `${analyse(x).snap.count}/${analyse(x).snap.expected}` },
          { h: "Status", f: (x) => statusPill(analyse(x)) },
          { h: "Missing Cost", n: true, f: (x) => analyse(x).missingCostLines.length },
          { h: "Uncoded", n: true, f: (x) => analyse(x).uncoded.length },
        ], ps, { scroll: true }))}
        ${card("Data checks", "Flags are shown, never filled in", table([{ h: "Check", f: (r) => esc(r[0]) }, { h: "Result", n: true, f: (r) => r[1] }], [
          ["Required columns present", `<span class="pill good">✓ All 8 + 2 found</span>`],
          ["Lines with Missing Cost (flagged, no substitute cost)", flags.get("Missing Cost") ? `<span class="pill bad">✕ ${flags.get("Missing Cost")}</span>` : `<span class="pill good">✓ 0</span>`],
          ["Lines with missing Product Category", flags.get("Missing Category") ? `<span class="pill warn">⚠ ${flags.get("Missing Category")}</span>` : `<span class="pill good">✓ 0</span>`],
          ["Lines with no usable date (excluded from all periods)", d.moves.unplaced.length ? `<span class="pill warn">⚠ ${d.moves.unplaced.length}</span>` : `<span class="pill good">✓ 0</span>`],
          ["Codes not found in the Code Master", `<span class="pill bad">✕ ${allLines.filter((l) => l.uncodedReason === "Code not in Code Master").length}</span>`],
          ["Adjustments with no code", `<span class="pill warn">⚠ ${allLines.filter((l) => l.uncodedReason === "No code").length}</span>`],
          ["Code Master rows validated (9 fields, format, lists)", `<span class="pill good">✓ ${d.codeMaster.codes.size} valid</span>`],
          ["Missing daily snapshots", missingDays.length ? `<span class="pill warn">⚠ ${missingDays.map(dm).join(", ")}</span>` : `<span class="pill good">✓ 0</span>`],
        ]))}
      </div>
      ${card("Lines that cannot be placed in a period", "Excluded from every report until corrected at source", table(lineCols([{ h: "Problem", f: (l) => `<span class="pill warn">⚠ ${esc(l.unplacedReason)}</span>` }]), d.moves.unplaced, { empty: "None." }))}
      <div class="notice info">ℹ <div>The demo Code Master contains the <b>illustrative draft codes</b> from <code>docs/03-code-master-draft.md</code> (under owner review, Q7a). They are <b>not approved</b>. The real Code Master (<code>docs/code-master-template.csv</code>) is not used in Presentation mode.</div></div>`;
    C.calendar($("c-cal"), { days: snapDays.map((k) => ({ label: dm(k), cls: d.snapshots.byDate.has(k) ? "ok" : "miss", tip: `<b>${k}</b><div>${d.snapshots.byDate.has(k) ? "Stock value: " + egp(d.snapshots.byDate.get(k)) : "Missing snapshot – not estimated"}</div>` })) });
  }

  render();
})();
