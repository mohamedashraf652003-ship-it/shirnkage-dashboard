/* Management deck: navigation, scaling, and the two data-driven slides (examples, worked calculation). */
(function () {
  "use strict";
  const slides = Array.from(document.querySelectorAll(".slide"));
  const stage = document.getElementById("stage");
  const esc = (s) => String(s == null ? "" : s).replace(/[&<>"']/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[c]));
  let cur = 0;

  function fit() {
    const s = Math.min(window.innerWidth / 1300, (window.innerHeight - 64) / 740);
    stage.style.transform = `scale(${s})`;
  }
  function go(i) {
    cur = Math.max(0, Math.min(slides.length - 1, i));
    slides.forEach((s, k) => s.classList.toggle("on", k === cur));
    document.getElementById("count").textContent = `${cur + 1} / ${slides.length}`;
    document.getElementById("progress").style.width = `${((cur + 1) / slides.length) * 100}%`;
    history.replaceState(null, "", "#" + (cur + 1));
    renderMenu();
  }
  slides.forEach((s, k) => { const pg = s.querySelector(".pg"); if (pg) pg.textContent = `${k + 1} / ${slides.length}`; });

  const menu = document.getElementById("menu");
  function renderMenu() {
    menu.innerHTML = slides.map((s, k) => `<button data-k="${k}" class="${k === cur ? "cur" : ""}">${k + 1}. ${esc(s.dataset.title)}</button>`).join("");
    menu.querySelectorAll("button").forEach((b) => b.addEventListener("click", () => { go(+b.dataset.k); menu.classList.remove("on"); }));
  }
  document.getElementById("b-prev").onclick = () => go(cur - 1);
  document.getElementById("b-next").onclick = () => go(cur + 1);
  document.getElementById("b-menu").onclick = (e) => { e.stopPropagation(); menu.classList.toggle("on"); };
  document.getElementById("b-full").onclick = toggleFull;
  document.addEventListener("click", (e) => { if (!menu.contains(e.target)) menu.classList.remove("on"); });
  function toggleFull() { if (!document.fullscreenElement) document.documentElement.requestFullscreen().catch(() => {}); else document.exitFullscreen(); }
  document.addEventListener("keydown", (e) => {
    if (["ArrowRight", "PageDown", " "].includes(e.key)) { e.preventDefault(); go(cur + 1); }
    else if (["ArrowLeft", "PageUp"].includes(e.key)) { e.preventDefault(); go(cur - 1); }
    else if (e.key === "Home") go(0);
    else if (e.key === "End") go(slides.length - 1);
    else if (e.key.toLowerCase() === "f") toggleFull();
    else if (e.key.toLowerCase() === "m") menu.classList.toggle("on");
    else if (e.key.toLowerCase() === "d") window.open("dashboard.html", "_blank");
    else if (e.key === "Escape") menu.classList.remove("on");
  });
  window.addEventListener("resize", fit);

  // ---- Slide: operational examples (illustrative scenarios per Reference Code) ----
  const D = window.DemoData;
  let g = "RCV";
  function renderExamples() {
    document.getElementById("gtabs").innerHTML = D.REFERENCES.map(([code, name]) => `<button data-g="${code}" class="${g === code ? "on" : ""}"><b>${code}</b> · ${name}</button>`).join("");
    document.querySelectorAll("#gtabs button").forEach((b) => b.addEventListener("click", (e) => { e.stopPropagation(); g = b.dataset.g; renderExamples(); }));
    const s = D.ILLUSTRATIVE_SCENARIOS[g], name = D.REFERENCES.find((r) => r[0] === g)[1];
    const rows = (list, type) => list.map((x) => `<tr><td><span class="code">${esc(g)}</span></td><td><b>${esc(x)}</b></td><td class="${type === "Loss" ? "t-loss" : "t-gain"}">${type}</td><td><span class="mono">${type === "Loss" ? "Warehouse → ADJ" : "ADJ → Warehouse"}</span></td></tr>`).join("");
    document.getElementById("gex").innerHTML = `
      <div class="box navy" style="margin-bottom:14px"><p style="font-size:15.5px"><b style="color:#fff">${esc(g)} · ${esc(name)}</b> — operation scope (proposed): ${esc(s.scope)}</p></div>
      <table class="ex"><thead><tr><th>Reference</th><th>Illustrative scenario</th><th>Type</th><th>Decided by Odoo direction</th></tr></thead>
      <tbody>${rows(s.loss, "Loss")}${rows(s.gain, "Gain")}</tbody></table>
      <p style="font-size:12.5px;color:var(--muted);margin-top:10px">Illustrative scenarios only, not approved policy. Assign the code of the operational process responsible for the adjustment (R3). The same code is used for Loss and Gain; the user never chooses Loss or Gain, Odoo's Source → Destination decides it.</p>`;
  }
  renderExamples();

  // ---- Slide: worked calculation (live from the demo dataset, engine v2) ----
  const R = D.run();
  const months = R.periods.monthly;
  let pm = months[months.length - 1];
  for (let i = months.length - 1; i >= 0; i--) if (R.analyse(months[i]).snap.complete) { pm = months[i]; break; }
  const a = R.analyse(pm);
  const egp = (v) => (v < 0 ? "−" : "") + "EGP " + Math.abs(v).toLocaleString("en-US", { maximumFractionDigits: 0 });
  const noRefCost = a.refToCorrect.reduce((s, l) => s + (l.cost || 0), 0);
  document.getElementById("we-period").textContent = pm.label;
  document.getElementById("worked").innerHTML = `
    <tr><td>Gross Loss Cost <span style="color:var(--muted)">(${a.totals.lossCosted} costed Loss lines)</span></td><td class="n t-loss">${egp(a.totals.loss)}</td></tr>
    <tr><td>− Gross Gain Value <span style="color:var(--muted)">(${a.totals.gainCosted} costed Gain lines)</span></td><td class="n t-gain">${egp(a.totals.gain)}</td></tr>
    <tr><td><b>= Net Adjustment Cost</b></td><td class="n">${egp(a.totals.net)}</td></tr>
    <tr><td>Average Stock Value <span style="color:var(--muted)">(${a.snap.count} of ${a.snap.expected} daily snapshots)</span></td><td class="n">${egp(a.snap.average)}</td></tr>
    <tr class="tot"><td><b>Shrinkage Rate</b> = ${egp(a.totals.net)} ÷ ${egp(a.snap.average)} × 100</td><td class="n">${a.rate.toFixed(3)}%</td></tr>
    <tr><td style="color:var(--muted)">Included under "No valid reference": ${a.refToCorrect.length} lines (${egp(noRefCost)}) · Excluded: ${a.excluded.length} unclassified lines, RTV ${egp(a.nonShrinkReports.RTV.cost)}, Pull Back ${egp(a.nonShrinkReports["Pull Back"].cost)} · Missing Cost lines: ${a.totals.missingCost}</td><td></td></tr>`;
  fit();
  const h = parseInt(location.hash.slice(1), 10);
  go(Number.isFinite(h) ? h - 1 : 0);
})();
