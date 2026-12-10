/*
 * Shrinkage calculation engine. Implements ONLY owner-approved rules from
 * docs/01-shrinkage-process.md and docs/02-code-master-proposal.md §6.
 *
 *  - Adjustment Cost = |Adjustment Qty| × Unit Cost at the time of the move (I).
 *    Missing unit cost -> line flagged "Missing Cost"; no substitution, no cost total for that line.
 *  - Loss / Gain comes ONLY from the Code Master's Adjustment Type for the line's code.
 *  - Gross Loss Cost, Gross Gain Value, Net = Gross Loss − Gross Gain (P2), kept separate.
 *  - Shrinkage Rate = Net / Average Stock Value × 100 (P3).
 *  - Average Stock Value = arithmetic mean of AVAILABLE daily snapshots inside the period
 *    (weekly Sat–Fri W2/P5, monthly calendar month W3b). Missing days flagged, never estimated (W3c).
 *  - Uncoded lines (no code / unknown code / invalid Code Master row) are NOT in Gross Loss/Gain or
 *    the Rate; they are listed in the Uncoded Adjustments view (Code Master rule 5, owner choice).
 *  - RTV / Pull Back lines are never in the Rate or any shrinkage breakdown/view (Q3).
 *  - No target / threshold line (question B is pending).
 */
(function () {
  "use strict";

  // ---- Approved fixed lists (docs/02 §1, §1a, §2) ----------------------------
  const OPERATION_GROUPS = { Vendors: "VEN", Picking: "PCK", Receiving: "RCV", Putaway: "PUT", "Cycle Count": "CYC", Returns: "RET", Inventory: "INV" };
  const DEPARTMENTS = ["Purchasing", "Receiving", "Warehouse Operations", "Inventory Control", "Returns"];
  const ADJ_TYPES = ["Loss", "Gain"];
  const YES_NO = ["Yes", "No"];
  const STATUSES = ["Active", "Inactive"];
  const CODE_MASTER_FIELDS = ["Code ID", "Operation Group", "Code Description", "Detailed Explanation", "How to Use This Code", "Responsible Department", "Adjustment Type", "Approval Required", "Status"];
  const WEEKDAYS = ["Sunday", "Monday", "Tuesday", "Wednesday", "Thursday", "Friday", "Saturday"];

  const MISSING = "⚠ Missing"; // label for a breakdown bucket whose source field is empty (never an invented value)

  // ---- Helpers ---------------------------------------------------------------
  const norm = (s) => String(s == null ? "" : s).trim().replace(/\s+/g, " ").toLowerCase();
  const str = (v) => (v == null ? "" : String(v).trim());
  const DAY = 86400000;

  function keyFromUTC(ms) { return new Date(ms).toISOString().slice(0, 10); }
  function utcFromKey(k) { return Date.UTC(+k.slice(0, 4), +k.slice(5, 7) - 1, +k.slice(8, 10)); }
  function validYMD(y, m, d) {
    const t = Date.UTC(y, m - 1, d);
    const dt = new Date(t);
    return dt.getUTCFullYear() === y && dt.getUTCMonth() === m - 1 && dt.getUTCDate() === d ? t : null;
  }

  /** Returns {key} or {error}. */
  function parseDate(v, date1904, slashOrder) {
    if (v == null || v === "") return { error: "Missing date" };
    if (typeof v === "number") {
      if (v < 1) return { error: "Invalid date" };
      const serial = Math.floor(v) + (date1904 ? 1462 : 0);
      return { key: keyFromUTC((serial - 25569) * DAY) };
    }
    const s = String(v).trim();
    let m = /^(\d{4})-(\d{1,2})-(\d{1,2})(?:[ T].*)?$/.exec(s);
    if (m) { const t = validYMD(+m[1], +m[2], +m[3]); return t == null ? { error: "Invalid date" } : { key: keyFromUTC(t) }; }
    m = /^(\d{1,2})[\/.](\d{1,2})[\/.](\d{4})(?:[ T].*)?$/.exec(s);
    if (m) {
      if (slashOrder !== "DMY" && slashOrder !== "MDY") return { error: "Ambiguous text date (set slashDateOrder in config.js)" };
      const [d, mo] = slashOrder === "DMY" ? [+m[1], +m[2]] : [+m[2], +m[1]];
      const t = validYMD(+m[3], mo, d);
      return t == null ? { error: "Invalid date" } : { key: keyFromUTC(t) };
    }
    return { error: "Unrecognised date" };
  }

  /** Returns a finite number, or null if empty/non-numeric. Never guesses. */
  function parseNum(v) {
    if (v == null || v === "") return null;
    if (typeof v === "number") return Number.isFinite(v) ? v : null;
    if (typeof v === "boolean") return null;
    let s = String(v).trim();
    if (/^-?\d{1,3}(,\d{3})+(\.\d+)?$/.test(s)) s = s.replace(/,/g, ""); // thousands separators only
    if (!/^-?\d+(\.\d+)?$/.test(s)) return null;
    return Number(s);
  }

  function weekStartKey(key) {
    const t = utcFromKey(key);
    const dow = new Date(t).getUTCDay(); // Sat = 6
    return keyFromUTC(t - ((dow + 1) % 7) * DAY);
  }
  function addDays(key, n) { return keyFromUTC(utcFromKey(key) + n * DAY); }
  function monthKey(key) { return key.slice(0, 7); }
  function daysInRange(startKey, endKey) {
    const out = [];
    for (let t = utcFromKey(startKey); t <= utcFromKey(endKey); t += DAY) out.push(keyFromUTC(t));
    return out;
  }
  function monthEnd(mk) { const y = +mk.slice(0, 4), m = +mk.slice(5, 7); return keyFromUTC(Date.UTC(y, m, 0)); }

  /** Locate the mapped columns in a sheet's header row. */
  function mapHeaders(rows, headerRow, columns) {
    const hdr = (rows[headerRow - 1] || []).map(norm);
    const found = {}, missing = [];
    for (const [field, header] of Object.entries(columns)) {
      const idx = header ? hdr.indexOf(norm(header)) : -1;
      if (idx >= 0) found[field] = idx; else missing.push(field);
    }
    return { found, missing, headers: rows[headerRow - 1] || [] };
  }

  function pickSheet(book, sheetName) {
    if (!book || !book.sheets.length) return null;
    if (!sheetName) return book.sheets[0];
    return book.sheets.find((s) => norm(s.name) === norm(sheetName)) || null;
  }

  // ---- Code Master ----------------------------------------------------------
  function loadCodeMaster(book) {
    const res = { codes: new Map(), rows: [], errors: [], fileErrors: [], loaded: !!book };
    if (!book) return res;
    const sheet = book.sheets[0];
    const rows = sheet ? sheet.rows : [];
    if (!rows.length) { res.fileErrors.push("Code Master file is empty (no header row)."); return res; }
    const hdr = rows[0].map(str);
    const idx = {};
    for (const f of CODE_MASTER_FIELDS) {
      const i = hdr.findIndex((h) => norm(h) === norm(f));
      if (i < 0) res.fileErrors.push(`Code Master is missing the required field "${f}".`);
      idx[f] = i;
    }
    const extra = hdr.filter((h) => h && !CODE_MASTER_FIELDS.some((f) => norm(f) === norm(h)));
    if (extra.length) res.fileErrors.push(`Code Master has fields outside the 9 approved fields: ${extra.join(", ")}`);
    if (res.fileErrors.some((e) => e.includes("missing the required field"))) return res;

    const seen = new Map();
    for (let r = 1; r < rows.length; r++) {
      const get = (f) => str(rows[r][idx[f]]);
      if (CODE_MASTER_FIELDS.every((f) => get(f) === "")) continue;
      const row = { rowNumber: r + 1, issues: [], warnings: [] };
      for (const f of CODE_MASTER_FIELDS) row[f] = get(f);
      const id = row["Code ID"];
      const m = /^([A-Z]{3})-([LG])(\d{2})$/.exec(id);
      if (!id) row.issues.push("Code ID is empty");
      else if (!m || m[3] === "00") row.issues.push(`Code ID "${id}" does not match PREFIX-LNN / PREFIX-GNN (NN = 01–99)`);
      if (!(row["Operation Group"] in OPERATION_GROUPS)) row.issues.push(`Operation Group "${row["Operation Group"]}" is not an approved group`);
      else if (m && OPERATION_GROUPS[row["Operation Group"]] !== m[1]) row.issues.push(`Prefix "${m[1]}" does not match Operation Group "${row["Operation Group"]}" (${OPERATION_GROUPS[row["Operation Group"]]})`);
      if (!ADJ_TYPES.includes(row["Adjustment Type"])) row.issues.push(`Adjustment Type "${row["Adjustment Type"]}" must be Loss or Gain`);
      else if (m && (m[2] === "L") !== (row["Adjustment Type"] === "Loss")) row.issues.push(`L/G letter in "${id}" does not match Adjustment Type "${row["Adjustment Type"]}"`);
      if (!DEPARTMENTS.includes(row["Responsible Department"])) row.issues.push(`Responsible Department "${row["Responsible Department"]}" is not one of the five approved departments`);
      if (!YES_NO.includes(row["Approval Required"])) row.issues.push(`Approval Required "${row["Approval Required"]}" must be Yes or No`);
      if (!STATUSES.includes(row["Status"])) row.issues.push(`Status "${row["Status"]}" must be Active or Inactive`);
      for (const f of ["Code Description", "Detailed Explanation", "How to Use This Code"]) if (!row[f]) row.warnings.push(`${f} is empty`);
      if (id) { if (seen.has(id)) { row.issues.push(`Duplicate Code ID "${id}" (also on row ${seen.get(id).rowNumber})`); seen.get(id).issues.push(`Duplicate Code ID "${id}" (also on row ${row.rowNumber})`); } else seen.set(id, row); }
      res.rows.push(row);
    }
    for (const row of res.rows) {
      row.valid = row.issues.length === 0;
      if (row.valid) res.codes.set(row["Code ID"], row);
    }
    return res;
  }

  // ---- Move history ---------------------------------------------------------
  function loadMoves(book, cfg, codeMaster) {
    const res = { lines: [], unplaced: [], fileErrors: [], mapping: null, date1904: !!(book && book.date1904) };
    if (!book) return res;
    const mc = cfg.moves;
    const sheet = pickSheet(book, mc.sheetName);
    if (!sheet) { res.fileErrors.push(`Sheet "${mc.sheetName}" not found in the move history file.`); return res; }
    const rows = sheet.rows;
    const mapping = mapHeaders(rows, mc.headerRow || 1, mc.columns);
    res.mapping = mapping;
    const required = ["date", "sku", "category", "quantity", "unitCost", "shrinkageCode"];
    for (const f of required) if (mapping.missing.includes(f)) res.fileErrors.push(`Required column for "${f}" ("${mc.columns[f] || "not set"}") was not found in the move history file. Every line is flagged as missing this field.`);
    if (mapping.missing.includes("date") || mapping.missing.includes("quantity")) {
      res.fileErrors.push("Without the date and quantity columns no line can be costed or placed in a period.");
    }
    const nsHdr = norm(cfg.nonShrinkage.column);
    const nsIdx = mapping.headers.map(norm).indexOf(nsHdr);
    if (cfg.nonShrinkage.column && nsIdx < 0) res.fileErrors.push(`Non-Shrinkage column "${cfg.nonShrinkage.column}" was not found; RTV / Pull Back lines cannot be recognised.`);
    const nsLookup = new Map();
    for (const [cat, values] of Object.entries(cfg.nonShrinkage.categories || {})) for (const v of values || []) nsLookup.set(norm(v), cat);

    const col = mapping.found;
    const cell = (r, f) => (col[f] == null ? null : rows[r][col[f]]);
    for (let r = (mc.headerRow || 1); r < rows.length; r++) {
      const raw = rows[r];
      if (!raw || raw.every((v) => v == null || v === "")) continue;
      const line = { row: r + 1, flags: [] };
      const d = col.date == null ? { error: "Missing date column" } : parseDate(cell(r, "date"), res.date1904, cfg.slashDateOrder);
      line.dateKey = d.key || null;
      line.dateRaw = cell(r, "date");
      line.reference = str(cell(r, "reference"));
      line.sku = str(cell(r, "sku"));
      line.product = str(cell(r, "product"));
      line.category = str(cell(r, "category"));
      line.codeRaw = str(cell(r, "shrinkageCode"));
      const qty = parseNum(cell(r, "quantity"));
      const uc = parseNum(cell(r, "unitCost"));
      line.qty = qty == null ? null : Math.abs(qty);
      line.qtyRaw = cell(r, "quantity");
      line.unitCost = uc;
      if (!line.sku) line.flags.push("Missing SKU");
      if (!line.category) line.flags.push("Missing Category");
      if (uc == null) line.flags.push("Missing Cost");
      line.missingCost = uc == null;
      line.cost = qty != null && uc != null ? Math.abs(qty) * uc : null;

      // Non-Shrinkage (RTV / Pull Back) first: these never enter shrinkage figures.
      const nsVal = nsIdx >= 0 ? norm(raw[nsIdx]) : "";
      line.nonShrinkage = nsVal && nsLookup.has(nsVal) ? nsLookup.get(nsVal) : null;
      if (!line.nonShrinkage) {
        const cm = codeMaster.codes.get(line.codeRaw);
        if (!line.codeRaw) line.uncodedReason = "No code";
        else if (cm) { line.code = cm; }
        else if (codeMaster.rows.some((x) => x["Code ID"] === line.codeRaw)) line.uncodedReason = "Code Master row is invalid";
        else line.uncodedReason = "Code not in Code Master";
        if (line.code && line.code.Status === "Inactive") line.flags.push("Inactive code");
      }

      if (d.error || qty == null) {
        line.unplacedReason = [d.error, qty == null ? "Missing or non-numeric quantity" : null].filter(Boolean).join("; ");
        res.unplaced.push(line);
        continue;
      }
      res.lines.push(line);
    }
    return res;
  }

  // ---- Snapshots ------------------------------------------------------------
  function loadSnapshots(book, cfg) {
    const res = { byDate: new Map(), invalidDates: new Map(), badRows: [], fileErrors: [], mapping: null, rowCount: new Map() };
    if (!book) return res;
    const sc = cfg.snapshots;
    const sheet = pickSheet(book, sc.sheetName);
    if (!sheet) { res.fileErrors.push(`Sheet "${sc.sheetName}" not found in the snapshot file.`); return res; }
    const rows = sheet.rows;
    const mapping = mapHeaders(rows, sc.headerRow || 1, sc.columns);
    res.mapping = mapping;
    for (const f of mapping.missing) res.fileErrors.push(`Required snapshot column for "${f}" ("${sc.columns[f] || "not set"}") was not found. No snapshots can be read.`);
    if (mapping.missing.length) return res;
    const sums = new Map();
    for (let r = (sc.headerRow || 1); r < rows.length; r++) {
      const raw = rows[r];
      if (!raw || raw.every((v) => v == null || v === "")) continue;
      const d = parseDate(raw[mapping.found.date], book.date1904, cfg.slashDateOrder);
      const v = parseNum(raw[mapping.found.value]);
      if (d.error) { res.badRows.push({ row: r + 1, issue: d.error, value: raw[mapping.found.date] }); continue; }
      res.rowCount.set(d.key, (res.rowCount.get(d.key) || 0) + 1);
      if (v == null) { res.badRows.push({ row: r + 1, issue: "Missing or non-numeric stock value", value: raw[mapping.found.value], date: d.key }); res.invalidDates.set(d.key, "Contains a row with a missing / non-numeric value"); continue; }
      sums.set(d.key, (sums.get(d.key) || 0) + v);
    }
    for (const [k, v] of sums) {
      if (res.invalidDates.has(k)) continue;
      if (sc.rowsPerDate === "single" && res.rowCount.get(k) > 1) { res.invalidDates.set(k, `Duplicate rows for this date (${res.rowCount.get(k)}) while rowsPerDate = "single"`); continue; }
      res.byDate.set(k, v);
    }
    return res;
  }

  // ---- Periods --------------------------------------------------------------
  function periodOf(type, dateKey) {
    if (type === "weekly") { const s = weekStartKey(dateKey); return { id: s, start: s, end: addDays(s, 6) }; }
    const mk = monthKey(dateKey); return { id: mk, start: mk + "-01", end: monthEnd(mk) };
  }
  function periodLabel(type, p) {
    if (type === "weekly") return `Week Sat ${p.start} – Fri ${p.end}`;
    const d = new Date(utcFromKey(p.start));
    return d.toLocaleString("en-GB", { month: "long", year: "numeric", timeZone: "UTC" });
  }
  function listPeriods(type, dateKeys) {
    const map = new Map();
    for (const k of dateKeys) { const p = periodOf(type, k); if (!map.has(p.id)) map.set(p.id, p); }
    return Array.from(map.values()).sort((a, b) => (a.start < b.start ? -1 : 1)).map((p) => ({ ...p, type, label: periodLabel(type, p) }));
  }

  function snapshotStats(period, snaps, cfg) {
    const skip = new Set((cfg.nonSnapshotWeekdays || []).map((w) => WEEKDAYS.findIndex((x) => norm(x) === norm(w))).filter((i) => i >= 0));
    const expected = daysInRange(period.start, period.end).filter((k) => !skip.has(new Date(utcFromKey(k)).getUTCDay()));
    const available = [], missing = [];
    let sum = 0;
    for (const k of expected) {
      if (snaps.byDate.has(k)) { available.push(k); sum += snaps.byDate.get(k); }
      else missing.push({ date: k, reason: snaps.invalidDates.get(k) || "No snapshot" });
    }
    // Snapshots on non-expected weekdays that exist are still "available daily snapshots in the period".
    for (const k of daysInRange(period.start, period.end)) {
      if (skip.has(new Date(utcFromKey(k)).getUTCDay()) && snaps.byDate.has(k)) { available.push(k); sum += snaps.byDate.get(k); }
    }
    const count = available.length;
    return { expected: expected.length, count, missing, average: count ? sum / count : null, complete: missing.length === 0 };
  }

  // ---- Aggregation ----------------------------------------------------------
  function emptyAgg() { return { loss: 0, gain: 0, lines: 0, lossLines: 0, gainLines: 0, missingCost: 0 }; }
  function addTo(agg, line) {
    agg.lines++;
    if (line.missingCost) { agg.missingCost++; return; }
    if (line.code["Adjustment Type"] === "Loss") { agg.loss += line.cost; agg.lossLines++; }
    else { agg.gain += line.cost; agg.gainLines++; }
  }
  function finish(agg) { agg.net = agg.loss - agg.gain; return agg; }

  function groupBy(lines, keyFn, labelFn) {
    const m = new Map();
    for (const l of lines) {
      const k = keyFn(l);
      if (!m.has(k)) m.set(k, { key: k, label: labelFn ? labelFn(l, k) : k, ...emptyAgg() });
      addTo(m.get(k), l);
    }
    return Array.from(m.values()).map(finish).sort((a, b) => b.loss - a.loss || b.net - a.net || String(a.key).localeCompare(String(b.key)));
  }

  const BREAKDOWNS = [
    { id: "group", title: "Operation Group", key: (l) => l.code["Operation Group"] },
    { id: "code", title: "Shrinkage Code", key: (l) => l.code["Code ID"], label: (l, k) => `${k} — ${l.code["Code Description"]}` },
    { id: "dept", title: "Responsible Department", key: (l) => l.code["Responsible Department"] },
    { id: "type", title: "Loss vs Gain", key: (l) => l.code["Adjustment Type"] },
    { id: "sku", title: "Product / SKU", key: (l) => l.sku || MISSING + " SKU", label: (l, k) => (l.sku ? `${k}${l.product ? " — " + l.product : ""}` : k) },
    { id: "category", title: "Product Category", key: (l) => l.category || MISSING + " Category" },
  ];

  function analysePeriod(period, data, cfg) {
    const inP = (l) => l.dateKey >= period.start && l.dateKey <= period.end;
    const all = data.moves.lines.filter(inP);
    const coded = all.filter((l) => !l.nonShrinkage && l.code);
    const uncoded = all.filter((l) => !l.nonShrinkage && !l.code);
    const nonShrink = all.filter((l) => l.nonShrinkage);
    const totals = finish(coded.reduce((a, l) => (addTo(a, l), a), emptyAgg()));
    const snap = snapshotStats(period, data.snapshots, cfg);
    const rate = snap.average && snap.count ? (totals.net / snap.average) * 100 : null;

    const breakdowns = BREAKDOWNS.map((b) => ({ id: b.id, title: b.title, rows: groupBy(coded, b.key, b.label) }));
    const lossLines = coded.filter((l) => l.code["Adjustment Type"] === "Loss");
    const top10Products = groupBy(lossLines, BREAKDOWNS[4].key, BREAKDOWNS[4].label).filter((r) => r.loss > 0).slice(0, 10);
    const top10Codes = groupBy(lossLines, BREAKDOWNS[1].key, BREAKDOWNS[1].label).filter((r) => r.loss > 0).slice(0, 10);

    const uncodedCost = uncoded.reduce((s, l) => s + (l.cost || 0), 0);
    const nonShrinkReports = {};
    for (const cat of Object.keys(cfg.nonShrinkage.categories || {})) {
      const ls = nonShrink.filter((l) => l.nonShrinkage === cat);
      nonShrinkReports[cat] = { lines: ls, count: ls.length, qty: ls.reduce((s, l) => s + l.qty, 0), cost: ls.reduce((s, l) => s + (l.cost || 0), 0), missingCost: ls.filter((l) => l.missingCost).length };
    }

    const daily = daysInRange(period.start, period.end).map((k) => {
      const dl = coded.filter((l) => l.dateKey === k);
      const a = finish(dl.reduce((acc, l) => (addTo(acc, l), acc), emptyAgg()));
      return { date: k, weekday: WEEKDAYS[new Date(utcFromKey(k)).getUTCDay()], ...a,
        uncoded: uncoded.filter((l) => l.dateKey === k).length,
        nonShrink: nonShrink.filter((l) => l.dateKey === k).length,
        snapshot: data.snapshots.byDate.has(k) ? data.snapshots.byDate.get(k) : null,
        snapshotIssue: data.snapshots.invalidDates.get(k) || null };
    });

    return { period, totals, snap, rate, breakdowns, top10Products, top10Codes,
      uncoded, uncodedCost, uncodedMissingCost: uncoded.filter((l) => l.missingCost).length,
      missingCostLines: all.filter((l) => l.missingCost), nonShrinkReports, daily,
      codedCount: coded.length, inactiveCodeLines: coded.filter((l) => l.code.Status === "Inactive").length };
  }

  function run(books, cfg) {
    const codeMaster = loadCodeMaster(books.codeMaster);
    const moves = loadMoves(books.moves, cfg, codeMaster);
    const snapshots = loadSnapshots(books.snapshots, cfg);
    const keys = new Set(moves.lines.map((l) => l.dateKey));
    for (const k of snapshots.byDate.keys()) keys.add(k);
    for (const k of snapshots.invalidDates.keys()) keys.add(k);
    const data = { codeMaster, moves, snapshots };
    const periods = { weekly: listPeriods("weekly", keys), monthly: listPeriods("monthly", keys) };
    return { data, periods, analyse: (p) => analysePeriod(p, data, cfg) };
  }

  window.ShrinkageEngine = { run, parseDate, parseNum, weekStartKey, CODE_MASTER_FIELDS, OPERATION_GROUPS, DEPARTMENTS, MISSING };
})();
