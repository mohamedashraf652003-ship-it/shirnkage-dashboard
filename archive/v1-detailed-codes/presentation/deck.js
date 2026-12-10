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

  // ---- Slide: operational examples (illustrative draft scenarios) ----
  const D = window.DemoData;
  const GROUPS = [["VEN", "Vendors"], ["RCV", "Receiving"], ["PUT", "Putaway"], ["PCK", "Picking"], ["CYC", "Cycle Count"], ["RET", "Returns"], ["INV", "Inventory"]];
  let g = "RCV";
  function renderExamples() {
    document.getElementById("gtabs").innerHTML = GROUPS.map(([px, name]) => `<button data-g="${px}" class="${g === px ? "on" : ""}"><b>${px}</b> · ${name}</button>`).join("");
    document.querySelectorAll("#gtabs button").forEach((b) => b.addEventListener("click", (e) => { e.stopPropagation(); g = b.dataset.g; renderExamples(); }));
    const rows = D.ILLUSTRATIVE_CODES.filter((c) => c[0].startsWith(g + "-"));
    const sec = (type) => rows.filter((c) => c[6] === type).map((c) => `<tr><td><span class="code">${esc(c[0])}</span></td><td><b>${esc(c[2])}</b><br>${esc(c[3])}</td><td>${esc(c[4])}</td><td>${esc(c[5])}</td></tr>`).join("");
    const head = (type, cls) => `<tr><th colspan="4" class="${cls}" style="padding-top:12px">${type} scenarios</th></tr><tr><th>Example ID</th><th>Scenario</th><th>When to record it</th><th>Responsible Dept.</th></tr>`;
    document.getElementById("gex").innerHTML = `<table class="ex">${head("Loss", "t-loss")}${sec("Loss")}${head("Gain", "t-gain")}${sec("Gain")}</table>`;
  }
  renderExamples();

  // ---- Slide: worked calculation (live from the demo dataset) ----
  const R = D.run();
  const months = R.periods.monthly;
  let pm = months[months.length - 1];
  for (let i = months.length - 1; i >= 0; i--) if (R.analyse(months[i]).snap.complete) { pm = months[i]; break; }
  const a = R.analyse(pm);
  const egp = (v) => (v < 0 ? "−" : "") + "EGP " + Math.abs(v).toLocaleString("en-US", { maximumFractionDigits: 0 });
  document.getElementById("we-period").textContent = pm.label;
  document.getElementById("worked").innerHTML = `
    <tr><td>Gross Loss Cost <span style="color:var(--muted)">(${a.totals.lossLines} loss lines)</span></td><td class="n t-loss">${egp(a.totals.loss)}</td></tr>
    <tr><td>− Gross Gain Value <span style="color:var(--muted)">(${a.totals.gainLines} gain lines)</span></td><td class="n t-gain">${egp(a.totals.gain)}</td></tr>
    <tr><td><b>= Net Adjustment Cost</b></td><td class="n">${egp(a.totals.net)}</td></tr>
    <tr><td>Average Stock Value <span style="color:var(--muted)">(${a.snap.count} of ${a.snap.expected} daily snapshots)</span></td><td class="n">${egp(a.snap.average)}</td></tr>
    <tr class="tot"><td><b>Shrinkage Rate</b> = ${egp(a.totals.net)} ÷ ${egp(a.snap.average)} × 100</td><td class="n">${a.rate.toFixed(3)}%</td></tr>
    <tr><td style="color:var(--muted)">Excluded: RTV ${egp(a.nonShrinkReports.RTV.cost)} · Pull Back ${egp(a.nonShrinkReports["Pull Back"].cost)} · Uncoded ${egp(a.uncodedCost)}</td><td></td></tr>`;

  fit();
  const h = parseInt(location.hash.slice(1), 10);
  go(Number.isFinite(h) ? h - 1 : 0);
})();
