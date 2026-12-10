/* Lightweight SVG charts (no libraries). Thin marks, rounded data-ends, recessive grid, hover tooltips. */
(function () {
  "use strict";
  const NS = "http://www.w3.org/2000/svg";
  const esc = (s) => String(s == null ? "" : s).replace(/[&<>"']/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[c]));

  // ---- tooltip ----
  let tip;
  function ensureTip() {
    if (tip) return tip;
    tip = document.createElement("div");
    tip.className = "viz-tip";
    document.body.appendChild(tip);
    document.addEventListener("mousemove", (e) => {
      const t = e.target.closest && e.target.closest("[data-tip]");
      if (!t) { tip.style.opacity = 0; return; }
      tip.innerHTML = t.getAttribute("data-tip");
      tip.style.opacity = 1;
      const w = tip.offsetWidth, h = tip.offsetHeight;
      let x = e.clientX + 14, y = e.clientY - h - 10;
      if (x + w > window.innerWidth - 8) x = e.clientX - w - 14;
      if (y < 8) y = e.clientY + 16;
      tip.style.transform = `translate(${x}px, ${y}px)`;
    });
    return tip;
  }

  function niceMax(v) {
    if (v <= 0) return 1;
    const p = Math.pow(10, Math.floor(Math.log10(v)));
    for (const m of [1, 1.2, 1.5, 2, 2.5, 3, 4, 5, 6, 8, 10]) if (m * p >= v) return m * p;
    return 10 * p;
  }
  function niceRange(min, max) {
    if (min >= 0) return [0, niceMax(max)];
    if (max <= 0) return [-niceMax(-min), 0];
    const step = niceMax(Math.max(max, -min)) / 2;
    return [Math.floor(min / step) * step, Math.ceil(max / step) * step];
  }
  const compact = (v) => {
    const a = Math.abs(v);
    if (a >= 1e6) return (v / 1e6).toLocaleString("en-US", { maximumFractionDigits: 1 }) + "M";
    if (a >= 1e3) return (v / 1e3).toLocaleString("en-US", { maximumFractionDigits: 0 }) + "K";
    return v.toLocaleString("en-US", { maximumFractionDigits: 2 });
  };
  // Bar path with 4px rounded data-end, square at the baseline.
  function barPath(x, y0, w, y1, r = 4) {
    const up = y1 < y0, h = Math.abs(y1 - y0);
    r = Math.min(r, w / 2, h);
    if (h < 0.5) return "";
    if (up) return `M${x},${y0}V${y1 + r}Q${x},${y1} ${x + r},${y1}H${x + w - r}Q${x + w},${y1} ${x + w},${y1 + r}V${y0}Z`;
    return `M${x},${y0}V${y1 - r}Q${x},${y1} ${x + r},${y1}H${x + w - r}Q${x + w},${y1} ${x + w},${y1 - r}V${y0}Z`;
  }
  function hbarPath(x0, y, x1, h, r = 4) {
    const w = x1 - x0;
    r = Math.min(r, h / 2, Math.abs(w));
    if (Math.abs(w) < 0.5) return "";
    return `M${x0},${y}H${x1 - r}Q${x1},${y} ${x1},${y + r}V${y + h - r}Q${x1},${y + h} ${x1 - r},${y + h}H${x0}Z`;
  }
  function legend(series) {
    if (series.length < 2) return "";
    return `<div class="viz-legend">${series.map((s) => `<span><i style="background:${s.color}${s.dashed ? ";height:2px" : ""}"></i>${esc(s.name)}</span>`).join("")}</div>`;
  }

  /** Vertical grouped columns (one value axis). opts: {labels, series:[{name,color,values}], fmt, highlight, onClick, height, line:{name,color,values}} */
  function columns(el, o) {
    ensureTip();
    const W = Math.max(el.clientWidth, 320), H = o.height || 260;
    const m = { l: 56, r: 12, t: 12, b: 34 };
    const all = o.series.flatMap((s) => s.values).concat(o.line ? o.line.values : []);
    const [lo, hi] = niceRange(Math.min(0, ...all), Math.max(0, ...all));
    const y = (v) => m.t + (H - m.t - m.b) * (1 - (v - lo) / (hi - lo));
    const n = o.labels.length, band = (W - m.l - m.r) / n;
    const gap = 2, groupW = Math.min(band * 0.72, 22 * o.series.length + gap * (o.series.length - 1));
    const bw = (groupW - gap * (o.series.length - 1)) / o.series.length;
    let s = `<svg class="viz" viewBox="0 0 ${W} ${H}" width="${W}" height="${H}" xmlns="${NS}">`;
    for (let i = 0; i <= 4; i++) {
      const v = lo + ((hi - lo) * i) / 4, yy = y(v);
      s += `<line x1="${m.l}" x2="${W - m.r}" y1="${yy}" y2="${yy}" class="${v === 0 ? "axis" : "grid"}"/><text x="${m.l - 8}" y="${yy + 4}" class="tick" text-anchor="end">${compact(v)}</text>`;
    }
    const every = Math.ceil(n / Math.floor((W - m.l) / 64));
    o.labels.forEach((lab, i) => {
      const cx = m.l + band * i + band / 2;
      if (o.highlight === i) s += `<rect x="${m.l + band * i + 1}" y="${m.t}" width="${band - 2}" height="${H - m.t - m.b}" class="hl"/>`;
      o.series.forEach((se, j) => {
        const x = cx - groupW / 2 + j * (bw + gap);
        s += `<path d="${barPath(x, y(0), bw, y(se.values[i]))}" fill="${se.color}" ${o.dim && o.dim[i] ? 'opacity="0.45"' : ""}/>`;
      });
      const tipHtml = `<b>${esc(o.tipLabels ? o.tipLabels[i] : lab)}</b>` + o.series.map((se) => `<div><i style="background:${se.color}"></i>${esc(se.name)}: <b>${o.fmt(se.values[i])}</b></div>`).join("") +
        (o.line ? `<div><i style="background:${o.line.color}"></i>${esc(o.line.name)}: <b>${o.fmt(o.line.values[i])}</b></div>` : "") + (o.tipExtra ? o.tipExtra(i) : "");
      s += `<rect x="${m.l + band * i}" y="${m.t}" width="${band}" height="${H - m.t - m.b}" fill="transparent" data-tip="${esc(tipHtml)}" ${o.onClick ? `data-idx="${i}" style="cursor:pointer"` : ""}/>`;
      if (i % every === 0) s += `<text x="${cx}" y="${H - m.b + 18}" class="tick" text-anchor="middle">${esc(lab)}</text>`;
    });
    if (o.line) {
      const pts = o.line.values.map((v, i) => [m.l + band * i + band / 2, y(v)]);
      s += `<polyline points="${pts.map((p) => p.join(",")).join(" ")}" fill="none" stroke="${o.line.color}" stroke-width="2" stroke-dasharray="${o.line.dashed ? "5 4" : ""}" pointer-events="none"/>`;
      s += pts.map((p) => `<circle cx="${p[0]}" cy="${p[1]}" r="4" fill="${o.line.color}" stroke="var(--surface)" stroke-width="2" pointer-events="none"/>`).join("");
    }
    s += "</svg>";
    el.innerHTML = legend([...o.series, ...(o.line ? [o.line] : [])]) + s;
    if (o.onClick) el.querySelectorAll("[data-idx]").forEach((r) => r.addEventListener("click", () => o.onClick(+r.dataset.idx)));
  }

  /** Line chart. opts: {labels, values, color, fmt, hollow:[bool], highlight, onClick, height, zeroLine} */
  function line(el, o) {
    ensureTip();
    const W = Math.max(el.clientWidth, 320), H = o.height || 240;
    const m = { l: 56, r: 16, t: 14, b: 34 };
    const [lo, hi] = niceRange(Math.min(0, ...o.values), Math.max(0, ...o.values));
    const y = (v) => m.t + (H - m.t - m.b) * (1 - (v - lo) / (hi - lo));
    const n = o.labels.length, band = (W - m.l - m.r) / n;
    const X = (i) => m.l + band * i + band / 2;
    let s = `<svg class="viz" viewBox="0 0 ${W} ${H}" width="${W}" height="${H}" xmlns="${NS}">`;
    for (let i = 0; i <= 4; i++) {
      const v = lo + ((hi - lo) * i) / 4, yy = y(v);
      s += `<line x1="${m.l}" x2="${W - m.r}" y1="${yy}" y2="${yy}" class="${Math.abs(v) < 1e-12 ? "axis" : "grid"}"/><text x="${m.l - 8}" y="${yy + 4}" class="tick" text-anchor="end">${o.tickFmt ? o.tickFmt(v) : compact(v)}</text>`;
    }
    const every = Math.ceil(n / Math.floor((W - m.l) / 64));
    o.labels.forEach((lab, i) => {
      if (o.highlight === i) s += `<rect x="${m.l + band * i + 1}" y="${m.t}" width="${band - 2}" height="${H - m.t - m.b}" class="hl"/>`;
      if (i % every === 0) s += `<text x="${X(i)}" y="${H - m.b + 18}" class="tick" text-anchor="middle">${esc(lab)}</text>`;
    });
    const valid = o.values.map((v, i) => (v == null ? null : [X(i), y(v)]));
    let d = "", pen = false;
    valid.forEach((p) => { if (!p) { pen = false; return; } d += (pen ? "L" : "M") + p[0] + "," + p[1]; pen = true; });
    s += `<path d="${d}" fill="none" stroke="${o.color}" stroke-width="2" stroke-linejoin="round"/>`;
    valid.forEach((p, i) => {
      if (!p) return;
      const hollow = o.hollow && o.hollow[i];
      s += `<circle cx="${p[0]}" cy="${p[1]}" r="4.5" fill="${hollow ? "var(--surface)" : o.color}" stroke="${hollow ? o.color : "var(--surface)"}" stroke-width="2"/>`;
    });
    o.labels.forEach((lab, i) => {
      const tipHtml = `<b>${esc(o.tipLabels ? o.tipLabels[i] : lab)}</b><div>${esc(o.name || "Value")}: <b>${o.values[i] == null ? "n/a" : o.fmt(o.values[i])}</b></div>${o.tipExtra ? o.tipExtra(i) : ""}`;
      s += `<rect x="${m.l + band * i}" y="${m.t}" width="${band}" height="${H - m.t - m.b}" fill="transparent" data-tip="${esc(tipHtml)}" ${o.onClick ? `data-idx="${i}" style="cursor:pointer"` : ""}/>`;
    });
    s += "</svg>";
    el.innerHTML = s;
    if (o.onClick) el.querySelectorAll("[data-idx]").forEach((r) => r.addEventListener("click", () => o.onClick(+r.dataset.idx)));
  }

  /** Horizontal bars, one or more series per row. opts: {rows:[{label, sub, values:[]}], series:[{name,color}], fmt, valueLabels} */
  function hbars(el, o) {
    ensureTip();
    const W = Math.max(el.clientWidth, 320);
    const labelW = Math.min(o.labelWidth || 230, W * 0.42);
    const ns = o.series.length, bh = ns > 1 ? 11 : 16, gap = 2, rowH = ns * bh + (ns - 1) * gap + 14;
    const H = Math.max(rowH * o.rows.length + 8, 40);
    const valW = o.valueLabels ? 92 : 12;
    const max = niceMax(Math.max(1e-9, ...o.rows.flatMap((r) => r.values)));
    const x = (v) => labelW + (W - labelW - valW) * (Math.max(v, 0) / max);
    let s = `<svg class="viz" viewBox="0 0 ${W} ${H}" width="${W}" height="${H}" xmlns="${NS}">`;
    s += `<line x1="${labelW}" x2="${labelW}" y1="0" y2="${H - 4}" class="axis"/>`;
    o.rows.forEach((r, i) => {
      const y0 = 4 + i * rowH;
      const cy = y0 + (rowH - 14) / 2;
      s += `<text x="${labelW - 10}" y="${cy + (r.sub ? -1 : 4)}" class="lbl" text-anchor="end">${esc(trunc(r.label, labelW))}</text>`;
      if (r.sub) s += `<text x="${labelW - 10}" y="${cy + 12}" class="sublbl" text-anchor="end">${esc(trunc(r.sub, labelW))}</text>`;
      o.series.forEach((se, j) => {
        const yy = y0 + j * (bh + gap);
        s += `<path d="${hbarPath(labelW, yy, x(r.values[j]), bh)}" fill="${se.color}"/>`;
        if (o.valueLabels && (ns === 1 || o.valueLabels === "all")) s += `<text x="${x(r.values[j]) + 6}" y="${yy + bh / 2 + 4}" class="val">${o.fmt(r.values[j])}</text>`;
      });
      const tipHtml = `<b>${esc(r.label)}</b>${r.sub ? `<div class="muted">${esc(r.sub)}</div>` : ""}` + o.series.map((se, j) => `<div><i style="background:${se.color}"></i>${esc(se.name)}: <b>${o.fmt(r.values[j])}</b></div>`).join("") + (r.extra || "");
      s += `<rect x="0" y="${y0 - 2}" width="${W}" height="${rowH}" fill="transparent" data-tip="${esc(tipHtml)}"/>`;
    });
    s += "</svg>";
    el.innerHTML = legend(o.series) + (o.rows.length ? s : `<p class="empty">${esc(o.empty || "No data for this period.")}</p>`);
  }
  function trunc(t, px) { const max = Math.floor(px / 6.6); t = String(t); return t.length > max ? t.slice(0, max - 1) + "…" : t; }

  /** Calendar strip: one cell per day. opts: {days:[{date, ok, label, tip}]} */
  function calendar(el, o) {
    ensureTip();
    el.innerHTML = `<div class="cal">${o.days.map((d) => `<div class="cal-d ${d.cls}" data-tip="${esc(d.tip)}"><span>${esc(d.label)}</span></div>`).join("")}</div>`;
  }

  window.Charts = { columns, line, hbars, calendar, compact };
})();
