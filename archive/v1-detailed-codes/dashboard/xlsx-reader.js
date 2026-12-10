/*
 * Minimal offline XLSX / CSV reader — no third-party libraries.
 * Uses the browser's built-in DecompressionStream to unzip .xlsx files.
 * Returns plain rows (arrays of cell values). Dates stay as Excel serial
 * numbers; the engine converts them only for columns mapped as dates.
 */
(function () {
  "use strict";

  async function inflateRaw(u8) {
    if (typeof DecompressionStream === "undefined") {
      throw new Error("This browser cannot unzip XLSX files. Please use a current Edge or Chrome.");
    }
    const stream = new Blob([u8]).stream().pipeThrough(new DecompressionStream("deflate-raw"));
    return new Uint8Array(await new Response(stream).arrayBuffer());
  }

  function readZipDirectory(buf) {
    const u8 = new Uint8Array(buf);
    const dv = new DataView(buf);
    let eocd = -1;
    for (let i = u8.length - 22; i >= Math.max(0, u8.length - 65557); i--) {
      if (dv.getUint32(i, true) === 0x06054b50) { eocd = i; break; }
    }
    if (eocd < 0) throw new Error("Not a valid XLSX file (zip directory not found).");
    const count = dv.getUint16(eocd + 10, true);
    let p = dv.getUint32(eocd + 16, true);
    if (p === 0xffffffff) throw new Error("ZIP64 XLSX files are not supported.");
    const td = new TextDecoder();
    const entries = new Map();
    for (let n = 0; n < count; n++) {
      if (dv.getUint32(p, true) !== 0x02014b50) throw new Error("Corrupt XLSX file (bad zip directory).");
      const method = dv.getUint16(p + 10, true);
      const csize = dv.getUint32(p + 20, true);
      const nlen = dv.getUint16(p + 28, true);
      const elen = dv.getUint16(p + 30, true);
      const clen = dv.getUint16(p + 32, true);
      const lho = dv.getUint32(p + 42, true);
      const name = td.decode(u8.subarray(p + 46, p + 46 + nlen));
      const lnlen = dv.getUint16(lho + 26, true);
      const lelen = dv.getUint16(lho + 28, true);
      const start = lho + 30 + lnlen + lelen;
      entries.set(name.replace(/^\//, ""), { method, data: u8.subarray(start, start + csize) });
      p += 46 + nlen + elen + clen;
    }
    return entries;
  }

  async function entryText(entries, name) {
    const e = entries.get(name.replace(/^\//, ""));
    if (!e) return null;
    let bytes;
    if (e.method === 0) bytes = e.data;
    else if (e.method === 8) bytes = await inflateRaw(e.data);
    else throw new Error("Unsupported compression in XLSX entry " + name);
    return new TextDecoder("utf-8").decode(bytes);
  }

  function parseXml(text) {
    const doc = new DOMParser().parseFromString(text, "application/xml");
    if (doc.getElementsByTagName("parsererror").length) throw new Error("Could not parse XML inside the XLSX file.");
    return doc;
  }
  const byTag = (node, tag) => Array.from(node.getElementsByTagNameNS("*", tag));
  const childByTag = (node, tag) => Array.from(node.children).filter((c) => c.localName === tag);

  function colIndex(ref) {
    const m = /^([A-Z]+)/.exec(ref || "");
    if (!m) return -1;
    let n = 0;
    for (const ch of m[1]) n = n * 26 + (ch.charCodeAt(0) - 64);
    return n - 1;
  }

  function relId(el) {
    for (const a of Array.from(el.attributes)) {
      if (a.localName === "id" && a.namespaceURI && a.namespaceURI.indexOf("relationships") >= 0) return a.value;
    }
    return el.getAttribute("r:id");
  }

  /** Read an .xlsx file. Returns { sheets: [{name, rows}], date1904 } */
  async function readXlsx(arrayBuffer) {
    const entries = readZipDirectory(arrayBuffer);
    const wbText = await entryText(entries, "xl/workbook.xml");
    if (!wbText) throw new Error("Not an Excel workbook (xl/workbook.xml missing).");
    const wb = parseXml(wbText);
    const wbPr = byTag(wb, "workbookPr")[0];
    const date1904 = !!(wbPr && /^(1|true)$/i.test(wbPr.getAttribute("date1904") || ""));

    const relsText = await entryText(entries, "xl/_rels/workbook.xml.rels");
    const targets = {};
    if (relsText) {
      for (const r of byTag(parseXml(relsText), "Relationship")) {
        let t = r.getAttribute("Target") || "";
        t = t.startsWith("/") ? t.slice(1) : "xl/" + t;
        targets[r.getAttribute("Id")] = t;
      }
    }

    const sst = [];
    const sstText = await entryText(entries, "xl/sharedStrings.xml");
    if (sstText) {
      for (const si of byTag(parseXml(sstText), "si")) {
        // Concatenate text runs, ignoring phonetic hints (rPh)
        let s = "";
        for (const t of byTag(si, "t")) {
          if (t.parentNode && t.parentNode.localName === "rPh") continue;
          s += t.textContent;
        }
        sst.push(s);
      }
    }

    const sheets = [];
    for (const sh of byTag(wb, "sheet")) {
      const target = targets[relId(sh)];
      const text = target ? await entryText(entries, target) : null;
      if (!text) continue;
      sheets.push({ name: sh.getAttribute("name"), rows: parseSheet(parseXml(text), sst) });
    }
    return { sheets, date1904 };
  }

  function parseSheet(doc, sst) {
    const rows = [];
    for (const row of byTag(doc, "row")) {
      const rAttr = parseInt(row.getAttribute("r"), 10);
      const rIdx = Number.isFinite(rAttr) ? rAttr - 1 : rows.length;
      const cells = [];
      let next = 0;
      for (const c of childByTag(row, "c")) {
        let ci = colIndex(c.getAttribute("r"));
        if (ci < 0) ci = next;
        next = ci + 1;
        const t = c.getAttribute("t") || "n";
        const v = childByTag(c, "v")[0];
        let val = null;
        if (t === "s") val = v ? sst[parseInt(v.textContent, 10)] : null;
        else if (t === "inlineStr") { const is = childByTag(c, "is")[0]; val = is ? byTag(is, "t").map((x) => x.textContent).join("") : null; }
        else if (t === "str") val = v ? v.textContent : null;
        else if (t === "b") val = v ? v.textContent === "1" : null;
        else if (t === "e") val = null; // Excel error cell (#N/A etc.) — treated as empty, flagged by engine
        else if (v && v.textContent !== "") { const num = Number(v.textContent); val = Number.isFinite(num) ? num : v.textContent; }
        cells[ci] = val;
      }
      for (let i = 0; i < cells.length; i++) if (cells[i] === undefined) cells[i] = null;
      rows[rIdx] = cells;
    }
    for (let i = 0; i < rows.length; i++) if (!rows[i]) rows[i] = [];
    return rows;
  }

  /** RFC-4180 CSV parser. Returns rows (arrays of strings). */
  function readCsv(text) {
    text = text.replace(/^﻿/, "");
    const rows = [];
    let row = [], field = "", q = false;
    for (let i = 0; i < text.length; i++) {
      const ch = text[i];
      if (q) {
        if (ch === '"') { if (text[i + 1] === '"') { field += '"'; i++; } else q = false; }
        else field += ch;
      } else if (ch === '"') q = true;
      else if (ch === ",") { row.push(field); field = ""; }
      else if (ch === "\n" || ch === "\r") {
        if (ch === "\r" && text[i + 1] === "\n") i++;
        row.push(field); rows.push(row); row = []; field = "";
      } else field += ch;
    }
    if (field !== "" || row.length) { row.push(field); rows.push(row); }
    return rows.filter((r) => r.some((c) => c !== ""));
  }

  /** Read a File object (.xlsx or .csv). Returns { sheets, date1904 }. */
  async function readFile(file) {
    const name = (file.name || "").toLowerCase();
    if (name.endsWith(".csv")) {
      return { sheets: [{ name: file.name, rows: readCsv(await file.text()) }], date1904: false };
    }
    if (name.endsWith(".xls")) throw new Error("Old .xls format is not supported. Export from Odoo as .xlsx.");
    return readXlsx(await file.arrayBuffer());
  }

  window.SheetReader = { readFile, readXlsx, readCsv };
})();
