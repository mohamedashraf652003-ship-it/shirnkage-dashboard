/*
 * Shrinkage engine v2 — 7 Reference Codes (PROPOSED, pending management approval).
 * Spec: MIGRATION-CHANGELOG.md (owner-approved migration specification v2, 2026-11-29).
 *
 * Classification order for each adjustment line:
 *   1. Date missing/unreadable            -> cannot be placed in a period (Data Quality only)
 *   2. RTV / Pull Back identifier         -> RTV / Pull Back report only; never shrinkage
 *   3. Quantity missing/non-numeric/<= 0  -> Unclassified – Invalid Quantity (excluded from KPIs)
 *   4. Direction from locations           -> Warehouse→ADJ = Loss, ADJ→Warehouse = Gain,
 *                                            anything else Unclassified – Direction not recognised (excluded)
 *   5. Unit cost missing                  -> "Missing Cost": counted in line counts, never in KPI costs
 *   6. Operation Reference                -> grouping only. Missing/invalid -> "No valid reference"
 *                                            (still in KPIs, listed in Unclassified to correct)
 *
 * Operation Reference NEVER decides Loss or Gain. Quantity sign NEVER decides Loss or Gain.
 * KPI formulas, Average Stock Value, snapshot completeness, Sat–Fri weeks and calendar months are
 * unchanged from the approved rules.
 */
(function () {
  "use strict";

  const REFERENCE_CODES = ["VEN", "RCV", "PUT", "PCK", "CYC", "RET", "INV"];
  const MASTER_FIELDS = ["Reference Code", "Description", "Status"];
  const STATUSES = ["Active", "Inactive"];
  const NO_REF = "No valid reference";
  const WEEKDAYS = ["Sunday", "Monday", "Tuesday", "Wednesday", "Thursday", "Friday", "Saturday"];
  const MISSING = "⚠ Missing";
  const DAY = 86400000;

  // ---------------------------------------------------------------- helpers
  const norm = (s) => String(s == null ? "" : s).trim().replace(/\s+/g, " ").toLowerCase();
  const str = (v) => (v == null ? "" : String(v).trim());
  const trimOnly = (v) => (v == null ? "" : String(v).replace(/^\s+|\s+$/g, "")); // exact value, ends trimmed only
  const keyFromUTC = (ms) => new Date(ms).toISOString().slice(0, 10);
  const utcFromKey = (k) => Date.UTC(+k.slice(0, 4), +k.slice(5, 7) - 1, +k.slice(8, 10));
  function validYMD(y, m, d) {
    const t = Date.UTC(y, m - 1, d), dt = new Date(t);
    return dt.getUTCFullYear() === y && dt.getUTCMonth() === m - 1 && dt.getUTCDate() === d ? t : null;
  }
  function parseDate(v, date1904, slashOrder) {
    if (v == null || v === "") return { error: "Missing date" };
    if (typeof v === "number") {
      if (v < 1) return { error: "Invalid date" };
      return { key: keyFromUTC((Math.floor(v) + (date1904 ? 1462 : 0) - 25569) * DAY) };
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
  function parseNum(v) {
    if (v == null || v === "") return null;
    if (typeof v === "number") return Number.isFinite(v) ? v : null;
    if (typeof v === "boolean") return null;
    let s = String(v).trim();
    if (/^-?\d{1,3}(,\d{3})+(\.\d+)?$/.test(s)) s = s.replace(/,/g, "");
    if (!/^-?\d+(\.\d+)?$/.test(s)) return null;
    return Number(s);
  }
  const weekStartKey = (key) => { const t = utcFromKey(key); return keyFromUTC(t - ((new Date(t).getUTCDay() + 1) % 7) * DAY); };
  const addDays = (key, n) => keyFromUTC(utcFromKey(key) + n * DAY);
  const monthEnd = (mk) => keyFromUTC(Date.UTC(+mk.slice(0, 4), +mk.slice(5, 7), 0));
  function daysInRange(a, b) { const out = []; for (let t = utcFromKey(a); t <= utcFromKey(b); t += DAY) out.push(keyFromUTC(t)); return out; }
  function pickSheet(book, sheetName) {
    if (!book || !book.sheets.length) return null;
    if (!sheetName) return book.sheets[0];
    return book.sheets.find((s) => norm(s.name) === norm(sheetName)) || null;
  }
  /** Header lookup. status per field: "NOT SET" (null in config) | "NOT FOUND" | "Found". */
  function mapHeaders(rows, headerRow, columns) {
    const headers = rows[headerRow - 1] || [];
    const hdr = headers.map(norm);
    const found = {}, status = {};
    for (const [field, header] of Object.entries(columns)) {
      if (header == null || header === "") { status[field] = "NOT SET"; continue; }
      const idx = hdr.indexOf(norm(header));
      if (idx >= 0) { found[field] = idx; status[field] = "Found"; } else status[field] = "NOT FOUND";
    }
    return { found, status, headers };
  }

  // ---------------------------------------------------------------- Reference Master
  function loadReferenceMaster(book) {
    const res = { loaded: !!book, fileErrors: [], rowErrors: [], warnings: [], rows: [], codes: new Map(), unavailable: new Map() };
    const allUnavailable = (reason) => { for (const c of REFERENCE_CODES) if (!res.codes.has(c)) res.unavailable.set(c, reason); };
    if (!book) { res.fileErrors.push("Reference Master not loaded."); allUnavailable("Reference Master not loaded"); return finishMaster(res); }
    const rows = (book.sheets[0] || { rows: [] }).rows;
    if (!rows.length) { res.fileErrors.push("Reference Master file is empty."); allUnavailable("Reference Master file is empty"); return finishMaster(res); }
    const hdr = rows[0].map(str).filter((h) => h !== "");
    const idx = {};
    for (const f of MASTER_FIELDS) { idx[f] = rows[0].map(str).findIndex((h) => norm(h) === norm(f)); if (idx[f] < 0) res.fileErrors.push(`Reference Master is missing the field "${f}".`); }
    const extra = hdr.filter((h) => !MASTER_FIELDS.some((f) => norm(f) === norm(h)));
    if (extra.length) res.fileErrors.push(`Reference Master has fields outside the 3 approved fields: ${extra.join(", ")}.`);
    if (res.fileErrors.length) { allUnavailable("Reference Master header is invalid"); return finishMaster(res); }

    const seen = new Map(); // code -> [row objects]
    for (let r = 1; r < rows.length; r++) {
      const get = (f) => str(rows[r][idx[f]]);
      if (MASTER_FIELDS.every((f) => get(f) === "")) continue;
      const row = { rowNumber: r + 1, code: get("Reference Code"), description: get("Description"), status: get("Status"), issues: [], warnings: [] };
      if (!REFERENCE_CODES.includes(row.code)) row.issues.push(`"${row.code}" is not one of the 7 Reference Codes (row ignored)`);
      if (!STATUSES.includes(row.status)) row.issues.push(`Status "${row.status}" must be Active or Inactive`);
      if (!row.description) row.warnings.push("Description is empty");
      res.rows.push(row);
      if (REFERENCE_CODES.includes(row.code)) { if (!seen.has(row.code)) seen.set(row.code, []); seen.get(row.code).push(row); }
    }
    for (const code of REFERENCE_CODES) {
      const rs = seen.get(code) || [];
      if (rs.length === 0) { res.unavailable.set(code, "missing from Reference Master"); res.rowErrors.push(`${code} is missing.`); continue; }
      if (rs.length > 1) {
        const where = rs.map((x) => x.rowNumber).join(", ");
        res.unavailable.set(code, `duplicated in Reference Master (rows ${where})`);
        res.rowErrors.push(`${code} is duplicated (rows ${where}). All its rows are rejected.`);
        rs.forEach((x) => x.issues.push(`Duplicate code ${code} (rows ${where})`));
        continue;
      }
      const row = rs[0];
      if (!STATUSES.includes(row.status)) { res.unavailable.set(code, `invalid Status "${row.status}" in Reference Master`); res.rowErrors.push(`${code} has an invalid Status "${row.status}".`); continue; }
      res.codes.set(code, { code, description: row.description, status: row.status });
    }
    for (const row of res.rows) {
      if (!REFERENCE_CODES.includes(row.code)) res.rowErrors.push(`Row ${row.rowNumber}: "${row.code}" is not one of the 7 Reference Codes.`);
      for (const w of row.warnings) res.warnings.push(`Row ${row.rowNumber} (${row.code}): ${w}.`);
    }
    return finishMaster(res);
  }
  function finishMaster(res) { res.valid = res.fileErrors.length === 0 && res.rowErrors.length === 0; return res; }

  // ---------------------------------------------------------------- locations
  function validateLocationRules(cfg) {
    const errors = [];
    const rules = {};
    for (const side of ["warehouse", "adj"]) {
      rules[side] = [];
      for (const e of (cfg.locations && cfg.locations[side]) || []) {
        if (!e || !["exact", "startsWith"].includes(e.match) || !str(e.text)) { errors.push(`Invalid ${side} location rule ${JSON.stringify(e)} (needs match "exact" or "startsWith" and a text).`); continue; }
        rules[side].push({ match: e.match, text: norm(e.text) });
      }
    }
    rules.configured = rules.warehouse.length > 0 && rules.adj.length > 0;
    return { rules, errors };
  }
  const matches = (loc, list) => { const v = norm(loc); return list.some((r) => (r.match === "exact" ? v === r.text : v.startsWith(r.text))); };
  /** Returns { direction: "Loss"|"Gain"|null, label, reason } */
  function classifyDirection(src, dst, rules, cols) {
    if (!cols) return { direction: null, label: "Not classified", reason: "Location columns not configured" };
    if (!rules.configured) return { direction: null, label: "Not classified", reason: "Location rules not configured" };
    if (!str(src)) return { direction: null, label: "Not classified", reason: "Source location missing" };
    if (!str(dst)) return { direction: null, label: "Not classified", reason: "Destination location missing" };
    const sW = matches(src, rules.warehouse), sA = matches(src, rules.adj), dW = matches(dst, rules.warehouse), dA = matches(dst, rules.adj);
    if ((sW && sA) || (dW && dA)) return { direction: null, label: "Not classified", reason: "Ambiguous location (matches both Warehouse and ADJ rules)" };
    if (sW && dA) return { direction: "Loss", label: "Loss (Warehouse → ADJ)" };
    if (sA && dW) return { direction: "Gain", label: "Gain (ADJ → Warehouse)" };
    if (sW && dW) return { direction: null, label: "Not classified", reason: "Warehouse → Warehouse (not an adjustment direction)" };
    if (sA && dA) return { direction: null, label: "Not classified", reason: "ADJ → ADJ" };
    return { direction: null, label: "Not classified", reason: "Location matches neither Warehouse nor ADJ rule" };
  }

  function qtyProblem(qty) {
    if (qty == null) return "Invalid Quantity – missing or non-numeric";
    if (qty === 0) return "Invalid Quantity – zero";
    if (qty < 0) return "Invalid Quantity – negative";
    return null;
  }

  // ---------------------------------------------------------------- move lines
  function readLines(book, cfg, columns, label) {
    const res = { rows: [], mapping: null, fileErrors: [], date1904: !!(book && book.date1904) };
    if (!book) return res;
    const sheet = pickSheet(book, cfg.moves.sheetName);
    if (!sheet) { res.fileErrors.push(`${label}: sheet "${cfg.moves.sheetName}" not found.`); return res; }
    const headerRow = cfg.moves.headerRow || 1;
    res.mapping = mapHeaders(sheet.rows, headerRow, columns);
    res.sheetRows = sheet.rows;
    res.headerRow = headerRow;
    return res;
  }

  function buildLine(rows, r, map, cfg, date1904) {
    const col = map.found;
    const cell = (f) => (col[f] == null ? null : rows[r][col[f]]);
    const d = col.date == null ? { error: "Date column not available" } : parseDate(cell("date"), date1904, cfg.slashDateOrder);
    const qty = parseNum(cell("quantity"));
    const uc = parseNum(cell("unitCost"));
    const line = {
      row: r + 1, flags: [], dateKey: d.key || null, dateError: d.error || null, dateRaw: cell("date"),
      reference: str(cell("reference")), sku: str(cell("sku")), product: str(cell("product")), category: str(cell("category")),
      qtyRaw: cell("quantity"), qty, unitCost: uc, missingCost: uc == null,
      src: str(cell("sourceLocation")), dst: str(cell("destinationLocation")), refRaw: cell("operationReference"),
    };
    line.cost = qty != null && qty > 0 && uc != null ? qty * uc : null;
    if (!line.sku) line.flags.push("Missing SKU");
    if (!line.category) line.flags.push("Missing Category");
    if (line.missingCost) line.flags.push("Missing Cost");
    return line;
  }

  function resolveReference(line, master, refColumnAvailable) {
    if (!refColumnAvailable) { line.refProblem = "Operation Reference column not available"; return; }
    const raw = line.refRaw == null ? "" : String(line.refRaw).trim();
    if (raw === "") { line.refProblem = "Missing reference"; return; }
    if (!REFERENCE_CODES.includes(raw)) { line.refProblem = `Invalid value "${raw}"`; return; }
    if (master.unavailable.has(raw)) { line.refProblem = `Reference Master error: ${raw} ${master.unavailable.get(raw)}`; return; }
    const m = master.codes.get(raw);
    line.ref = raw;
    line.refStatus = m.status;
    if (m.status === "Inactive") line.flags.push("Inactive reference");
  }

  function loadMoves(books, cfg, master) {
    const out = { counted: [], excluded: [], nonShrink: [], unplaced: [], fileErrors: [], warnings: [], mapping: null, combos: new Map() };
    const loc = validateLocationRules(cfg);
    out.locationRules = loc.rules;
    out.fileErrors.push(...loc.errors);
    const columns = cfg.moves.columns;
    const src = readLines(books.moves, cfg, columns, "Move history");
    out.fileErrors.push(...src.fileErrors);
    out.mapping = src.mapping;
    const nsMode = (cfg.nonShrinkage && cfg.nonShrinkage.mode) || "column";
    out.nsMode = nsMode;
    const categories = Object.keys((cfg.nonShrinkage && cfg.nonShrinkage.categories) || { "RTV": [], "Pull Back": [] });
    out.categories = categories;

    if (src.mapping) {
      const st = src.mapping.status;
      for (const f of ["date", "sku", "category", "quantity", "unitCost", "sourceLocation", "destinationLocation", "operationReference"]) {
        if (st[f] === "NOT SET") out.warnings.push(`Required column "${f}" is NOT SET in config.js. Lines are flagged, never filled in.`);
        if (st[f] === "NOT FOUND") out.fileErrors.push(`Required column "${f}" ("${columns[f]}") was not found in the move history file. Lines are flagged, never filled in.`);
      }
      // Non-Shrinkage identifier (column mode)
      let nsIdx = -1;
      const nsLookup = new Map();
      if (nsMode === "column") {
        const nsHeader = cfg.nonShrinkage.column;
        if (nsHeader == null || nsHeader === "") out.warnings.push("RTV / Pull Back identifier column is NOT SET: RTV / Pull Back lines cannot be recognised yet.");
        else { nsIdx = src.mapping.headers.map(norm).indexOf(norm(nsHeader)); if (nsIdx < 0) out.fileErrors.push(`RTV / Pull Back identifier column "${nsHeader}" was not found.`); }
        for (const [cat, values] of Object.entries(cfg.nonShrinkage.categories || {})) {
          if (!values || !values.length) out.warnings.push(`No identifier values are set for "${cat}".`);
          // Audit item 5 (owner decision 29 Nov 2026): STRICT matching — exact value after trimming
          // leading/trailing spaces only. No lowercasing, no collapsing of internal spaces, no fuzzy match.
          for (const v of values || []) { const k = trimOnly(v); if (k) nsLookup.set(k, cat); }
        }
      }
      const locCols = src.mapping.found.sourceLocation != null && src.mapping.found.destinationLocation != null;
      const refCol = src.mapping.found.operationReference != null;
      const rows = src.sheetRows;
      for (let r = src.headerRow; r < rows.length; r++) {
        if (!rows[r] || rows[r].every((v) => v == null || v === "")) continue;
        const line = buildLine(rows, r, src.mapping, cfg, src.date1904);
        // Step 1: date
        if (!line.dateKey) { line.unplacedReason = line.dateError; resolveReference(line, master, refCol); out.unplaced.push(line); continue; }
        // Step 2: RTV / Pull Back first
        if (nsIdx >= 0) {
          const v = trimOnly(rows[r][nsIdx]);
          if (v && nsLookup.has(v)) { line.nonShrinkage = nsLookup.get(v); finishNonShrink(line); out.nonShrink.push(line); continue; }
        }
        // Direction is evaluated for every remaining line (for the Data Quality combination table)
        const dir = classifyDirection(line.src, line.dst, loc.rules, locCols);
        const comboKey = `${line.src}\u0000${line.dst}`;
        const combo = out.combos.get(comboKey) || { src: line.src, dst: line.dst, classification: dir.direction ? dir.label : `Unclassified – ${dir.reason}`, lines: 0 };
        combo.lines++; out.combos.set(comboKey, combo);
        resolveReference(line, master, refCol);
        // Step 3: quantity
        const qp = qtyProblem(line.qty);
        if (qp) { line.excludedReason = qp; line.excludedGroup = "Invalid Quantity"; out.excluded.push(line); continue; }
        // Step 4: direction
        if (!dir.direction) { line.excludedReason = `Direction not recognised – ${dir.reason}`; line.excludedGroup = "Direction not recognised"; out.excluded.push(line); continue; }
        line.direction = dir.direction;
        // Steps 5-6: cost flag already set; reference resolved (grouping only)
        line.refKey = line.ref || NO_REF;
        out.counted.push(line);
      }
    }
    // Separate RTV / Pull Back exports
    if (nsMode === "separateFiles") {
      for (const cat of categories) {
        const book = books.nonShrink && books.nonShrink[cat];
        if (!book) { out.warnings.push(`${cat} export not loaded (separate-file mode).`); continue; }
        const s = readLines(book, cfg, columns, `${cat} export`);
        out.fileErrors.push(...s.fileErrors);
        if (!s.mapping) continue;
        for (const f of ["date", "sku", "quantity", "unitCost"]) if (s.mapping.status[f] !== "Found") out.fileErrors.push(`${cat} export: column "${f}" is ${s.mapping.status[f]}.`);
        for (let r = s.headerRow; r < s.sheetRows.length; r++) {
          if (!s.sheetRows[r] || s.sheetRows[r].every((v) => v == null || v === "")) continue;
          const line = buildLine(s.sheetRows, r, s.mapping, cfg, s.date1904);
          line.sourceFile = `${cat} export`;
          if (!line.dateKey) { line.unplacedReason = line.dateError; out.unplaced.push(line); continue; }
          line.nonShrinkage = cat; finishNonShrink(line); out.nonShrink.push(line);
        }
      }
    }
    return out;
  }
  function finishNonShrink(line) {
    const qp = qtyProblem(line.qty);
    if (qp) { line.nsQtyProblem = qp; line.flags.push("Invalid Quantity"); line.cost = null; }
  }

  // ---------------------------------------------------------------- snapshots (unchanged rules)
  function loadSnapshots(book, cfg) {
    const res = { byDate: new Map(), invalidDates: new Map(), badRows: [], fileErrors: [], warnings: [], mapping: null, rowCount: new Map() };
    if (!book) return res;
    const sc = cfg.snapshots;
    const sheet = pickSheet(book, sc.sheetName);
    if (!sheet) { res.fileErrors.push(`Sheet "${sc.sheetName}" not found in the snapshot file.`); return res; }
    const rows = sheet.rows;
    const mapping = mapHeaders(rows, sc.headerRow || 1, sc.columns);
    res.mapping = mapping;
    let ok = true;
    for (const f of Object.keys(sc.columns)) {
      if (mapping.status[f] === "NOT SET") { res.warnings.push(`Snapshot column "${f}" is NOT SET in config.js. No snapshots can be read.`); ok = false; }
      if (mapping.status[f] === "NOT FOUND") { res.fileErrors.push(`Snapshot column "${f}" ("${sc.columns[f]}") was not found. No snapshots can be read.`); ok = false; }
    }
    if (!ok) return res;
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

  // ---------------------------------------------------------------- periods (unchanged rules)
  function periodOf(type, k) {
    if (type === "weekly") { const s = weekStartKey(k); return { id: s, start: s, end: addDays(s, 6) }; }
    const mk = k.slice(0, 7); return { id: mk, start: mk + "-01", end: monthEnd(mk) };
  }
  function periodLabel(type, p) {
    if (type === "weekly") return `Week Sat ${p.start} – Fri ${p.end}`;
    return new Date(utcFromKey(p.start)).toLocaleString("en-GB", { month: "long", year: "numeric", timeZone: "UTC" });
  }
  function listPeriods(type, keys) {
    const map = new Map();
    for (const k of keys) { const p = periodOf(type, k); if (!map.has(p.id)) map.set(p.id, p); }
    return Array.from(map.values()).sort((a, b) => (a.start < b.start ? -1 : 1)).map((p) => ({ ...p, type, label: periodLabel(type, p) }));
  }
  function snapshotStats(period, snaps, cfg) {
    const skip = new Set((cfg.nonSnapshotWeekdays || []).map((w) => WEEKDAYS.findIndex((x) => norm(x) === norm(w))).filter((i) => i >= 0));
    const all = daysInRange(period.start, period.end);
    const expected = all.filter((k) => !skip.has(new Date(utcFromKey(k)).getUTCDay()));
    const available = [], missing = [];
    let sum = 0;
    for (const k of expected) { if (snaps.byDate.has(k)) { available.push(k); sum += snaps.byDate.get(k); } else missing.push({ date: k, reason: snaps.invalidDates.get(k) || "No snapshot" }); }
    for (const k of all) if (skip.has(new Date(utcFromKey(k)).getUTCDay()) && snaps.byDate.has(k)) { available.push(k); sum += snaps.byDate.get(k); }
    return { expected: expected.length, count: available.length, missing, average: available.length ? sum / available.length : null, complete: missing.length === 0 };
  }

  // ---------------------------------------------------------------- aggregation
  function emptyAgg() { return { loss: 0, gain: 0, lossLines: 0, gainLines: 0, lossCosted: 0, gainCosted: 0, lossMissingCost: 0, gainMissingCost: 0 }; }
  function addTo(a, l) {
    const k = l.direction === "Loss" ? "loss" : "gain";
    a[k + "Lines"]++;
    if (l.cost == null) { a[k + "MissingCost"]++; return; }
    a[k + "Costed"]++;
    a[k] += l.cost;
  }
  function finish(a) { a.net = a.loss - a.gain; a.lines = a.lossLines + a.gainLines; a.missingCost = a.lossMissingCost + a.gainMissingCost; return a; }
  function aggregate(lines) { const a = emptyAgg(); for (const l of lines) addTo(a, l); return finish(a); }
  function groupBy(lines, keyFn, labelFn, order) {
    const m = new Map();
    if (order) for (const k of order) m.set(k, { key: k, label: labelFn ? labelFn(null, k) : k, ...emptyAgg() });
    for (const l of lines) {
      const k = keyFn(l);
      if (!m.has(k)) m.set(k, { key: k, label: labelFn ? labelFn(l, k) : k, ...emptyAgg() });
      addTo(m.get(k), l);
    }
    const rows = Array.from(m.values()).map(finish);
    return order ? rows : rows.sort((a, b) => b.loss - a.loss || b.net - a.net || String(a.key).localeCompare(String(b.key)));
  }
  const REF_ORDER = [...REFERENCE_CODES, NO_REF];

  function reconcile(lines, direction, kpi) {
    const rows = REF_ORDER.map((code) => {
      const ls = lines.filter((l) => l.direction === direction && l.refKey === code);
      const costed = ls.filter((l) => l.cost != null);
      return { code, lines: ls.length, costed: costed.length, missingCost: ls.length - costed.length, cost: costed.reduce((s, l) => s + l.cost, 0) };
    });
    const total = rows.reduce((t, r) => ({ lines: t.lines + r.lines, costed: t.costed + r.costed, missingCost: t.missingCost + r.missingCost, cost: t.cost + r.cost }), { lines: 0, costed: 0, missingCost: 0, cost: 0 });
    const difference = total.cost - kpi;
    return { direction, rows, total, kpi, difference, ok: Math.abs(difference) < 0.005 };
  }

  function analysePeriod(period, data, cfg, master) {
    const inP = (l) => l.dateKey >= period.start && l.dateKey <= period.end;
    const counted = data.moves.counted.filter(inP);
    const excluded = data.moves.excluded.filter(inP);
    const nonShrink = data.moves.nonShrink.filter(inP);
    const totals = aggregate(counted);
    const snap = snapshotStats(period, data.snapshots, cfg);
    const rate = snap.average && snap.count ? (totals.net / snap.average) * 100 : null;
    const refLabel = (l, k) => (k === NO_REF ? "⚠ " + NO_REF : `${k} — ${(master.codes.get(k) || {}).description || "(not available in Reference Master)"}`);
    const byRef = groupBy(counted, (l) => l.refKey, refLabel, REF_ORDER);
    const breakdowns = [
      { id: "reference", title: "Reference Code", rows: byRef },
      { id: "type", title: "Loss vs Gain", rows: groupBy(counted, (l) => l.direction, null, ["Loss", "Gain"]) },
      { id: "sku", title: "Product / SKU", rows: groupBy(counted, (l) => l.sku || MISSING + " SKU", (l, k) => (l && l.sku && l.product ? `${k} — ${l.product}` : k)) },
      { id: "category", title: "Product Category", rows: groupBy(counted, (l) => l.category || MISSING + " Category") },
    ];
    const lossLines = counted.filter((l) => l.direction === "Loss");
    const top10Products = groupBy(lossLines, (l) => l.sku || MISSING + " SKU", (l, k) => (l && l.sku && l.product ? `${k} — ${l.product}` : k)).filter((r) => r.loss > 0).slice(0, 10);
    const recon = { loss: reconcile(counted, "Loss", totals.loss), gain: reconcile(counted, "Gain", totals.gain) };
    const refToCorrect = counted.filter((l) => !l.ref);
    const nonShrinkReports = {};
    for (const cat of data.moves.categories) {
      const ls = nonShrink.filter((l) => l.nonShrinkage === cat);
      const valid = ls.filter((l) => !l.nsQtyProblem);
      nonShrinkReports[cat] = { lines: ls, count: ls.length, qty: valid.reduce((s, l) => s + l.qty, 0), cost: valid.reduce((s, l) => s + (l.cost || 0), 0),
        missingCost: valid.filter((l) => l.missingCost).length, invalidQty: ls.length - valid.length };
    }
    const daily = daysInRange(period.start, period.end).map((k) => {
      const a = aggregate(counted.filter((l) => l.dateKey === k));
      return { date: k, weekday: WEEKDAYS[new Date(utcFromKey(k)).getUTCDay()], ...a,
        excluded: excluded.filter((l) => l.dateKey === k).length, refToCorrect: refToCorrect.filter((l) => l.dateKey === k).length,
        nonShrink: nonShrink.filter((l) => l.dateKey === k).length,
        snapshot: data.snapshots.byDate.has(k) ? data.snapshots.byDate.get(k) : null, snapshotIssue: data.snapshots.invalidDates.get(k) || null };
    });
    return { period, totals, snap, rate, breakdowns, byRef, top10Products, recon, counted, excluded, refToCorrect, nonShrinkReports, daily,
      missingCostLines: [...counted.filter((l) => l.cost == null), ...nonShrink.filter((l) => l.missingCost && !l.nsQtyProblem)],
      inactiveRefLines: counted.filter((l) => l.refStatus === "Inactive").length };
  }

  function run(books, cfg) {
    const master = loadReferenceMaster(books.referenceMaster);
    const moves = loadMoves(books, cfg, master);
    const snapshots = loadSnapshots(books.snapshots, cfg);
    const keys = new Set();
    for (const l of [...moves.counted, ...moves.excluded, ...moves.nonShrink]) keys.add(l.dateKey);
    for (const k of snapshots.byDate.keys()) keys.add(k);
    for (const k of snapshots.invalidDates.keys()) keys.add(k);
    const data = { master, moves, snapshots };
    return { data, periods: { weekly: listPeriods("weekly", keys), monthly: listPeriods("monthly", keys) }, analyse: (p) => analysePeriod(p, data, cfg, master) };
  }

  window.ShrinkageEngineV2 = { run, parseDate, parseNum, REFERENCE_CODES, MASTER_FIELDS, NO_REF, MISSING };
})();
