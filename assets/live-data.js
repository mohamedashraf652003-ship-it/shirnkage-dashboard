/* Loads the live feed (api/data) and the official Reference Master (docs/reference-master-template.csv),
   then runs the unchanged rules engine v2 on them. Nothing is calculated here. */
(function () {
  "use strict";
  function parseCsv(text) {
    return text.replace(/^﻿/, "").split(/\r?\n/).filter((l) => l.trim() !== "").map((l) => l.split(","));
  }
  async function getJson(url) {
    const res = await fetch(url, { credentials: "same-origin", cache: "no-store" });
    let body = null;
    try { body = await res.json(); } catch (e) { /* not JSON */ }
    if (!res.ok) throw new Error((body && body.error) || `${url} answered HTTP ${res.status}`);
    return body;
  }
  async function load(refresh) {
    const [feed, masterText] = await Promise.all([
      getJson("api/data" + (refresh ? "?refresh=1" : "")),
      fetch("docs/reference-master-template.csv", { cache: "no-store" }).then((r) => { if (!r.ok) throw new Error("Reference Master file not found"); return r.text(); }),
    ]);
    const books = {
      moves: { sheets: [{ name: "Odoo moves (live)", rows: feed.moves.rows }], date1904: false },
      snapshots: { sheets: [{ name: "MDC daily snapshots", rows: feed.snapshots.rows }], date1904: false },
      referenceMaster: { sheets: [{ name: "Reference Master", rows: parseCsv(masterText) }], date1904: false },
      nonShrink: {},
    };
    return { R: window.ShrinkageEngineV2.run(books, window.LIVE_CONFIG), source: feed.source, snapshots: feed.snapshots };
  }
  window.LiveData = {
    PROPOSED: "Reference Code system – PROPOSED, pending management approval",
    CONFIG: window.LIVE_CONFIG,
    load,
  };
})();
