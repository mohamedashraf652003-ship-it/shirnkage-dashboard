// Live data feed for the dashboard (owner decision L1, 2026-12-10). Read-only.
// Returns the MDC ⇄ Inventory adjustment moves and the recorded daily snapshots as plain rows.
// The browser runs engine/engine-v2.js on them, so every KPI and classification rule is unchanged.
//
// One row per done stock.move between an MDC location and the ADJ location, dated from ?from= (YYYY-MM-DD,
// default: the 1st of the month two months ago, Africa/Cairo calendar).
// Unit Cost = |Σ value| ÷ |Σ quantity| of the move's stock.valuation.layer records: the cost Odoo booked
// at the time of the move (decision I). A move with no valuation layer gets no unit cost → "Missing Cost".
// Operation Reference is empty: Odoo has no such field (R3; owner decision L4).
import { connect, searchReadAll, readByIds, toCairoDate, todayCairo } from "./_lib/odoo.js";
import { WAREHOUSE, ADJ_LOCATION, locationLabel } from "./_lib/scope.js";
import { readSnapshots } from "./_lib/snapshots.js";

export const HEADERS = ["Date", "Reference", "SKU", "Product", "Product Category", "Quantity", "Unit Cost", "From", "To", "Operation Reference", "Odoo Move ID"];
const CACHE_MS = 120000;
const cache = new Map();

function defaultFrom() {
  const t = todayCairo();
  const d = new Date(Date.UTC(+t.slice(0, 4), +t.slice(5, 7) - 1 - 2, 1));
  return d.toISOString().slice(0, 10);
}

export async function buildFeed(from) {
  const s = await connect();
  const [wh] = await s.call("stock.warehouse", "read", [[WAREHOUSE.id]], { fields: ["name", "code"] });
  const [adj] = await s.call("stock.location", "read", [[ADJ_LOCATION.id]], { fields: ["complete_name", "usage"] });
  if (!wh || wh.name !== WAREHOUSE.name) throw new Error(`Warehouse id ${WAREHOUSE.id} is not "${WAREHOUSE.name}" any more`);
  if (!adj || adj.complete_name !== ADJ_LOCATION.name) throw new Error(`Location id ${ADJ_LOCATION.id} is not "${ADJ_LOCATION.name}" any more`);

  // Cairo midnight of `from`, expressed in UTC for Odoo (Cairo is UTC+2 or UTC+3; take the earlier bound and filter by Cairo date below).
  const fromUtc = new Date(Date.parse(from + "T00:00:00Z") - 3 * 3600000).toISOString().slice(0, 19).replace("T", " ");
  const domain = [["state", "=", "done"], ["date", ">=", fromUtc], "|",
    "&", ["location_id.warehouse_id", "=", WAREHOUSE.id], ["location_dest_id", "=", ADJ_LOCATION.id],
    "&", ["location_id", "=", ADJ_LOCATION.id], ["location_dest_id.warehouse_id", "=", WAREHOUSE.id]];
  const moves = (await searchReadAll(s, "stock.move", domain, ["date", "reference", "product_id", "quantity", "location_id", "location_dest_id"]))
    .filter((m) => toCairoDate(m.date) >= from);

  const ids = moves.map((m) => m.id);
  const layers = [];
  for (let i = 0; i < ids.length; i += 5000) layers.push(...(await searchReadAll(s, "stock.valuation.layer", [["stock_move_id", "in", ids.slice(i, i + 5000)]], ["stock_move_id", "quantity", "value"])));
  const val = new Map();
  for (const l of layers) {
    const k = l.stock_move_id[0], v = val.get(k) || { q: 0, v: 0 };
    v.q += l.quantity || 0; v.v += l.value || 0; val.set(k, v);
  }

  const products = new Map((await readByIds(s, "product.product", moves.map((m) => m.product_id && m.product_id[0]), ["default_code", "name", "categ_id"])).map((p) => [p.id, p]));
  const locIds = moves.flatMap((m) => [m.location_id && m.location_id[0], m.location_dest_id && m.location_dest_id[0]]);
  const locations = new Map((await readByIds(s, "stock.location", locIds, ["complete_name", "warehouse_id"])).map((l) => [l.id, l]));
  const whIds = Array.from(locations.values()).map((l) => l.warehouse_id && l.warehouse_id[0]);
  const whCode = new Map((await readByIds(s, "stock.warehouse", whIds, ["code"])).map((w) => [w.id, w.code]));

  const rows = [HEADERS];
  for (const m of moves) {
    const p = products.get(m.product_id && m.product_id[0]) || {};
    const v = val.get(m.id);
    const unitCost = v && Math.abs(v.q) > 0 ? Math.abs(v.v) / Math.abs(v.q) : null;
    rows.push([
      toCairoDate(m.date), m.reference || "", p.default_code || "", p.name || "", p.categ_id ? p.categ_id[1] : "",
      m.quantity, unitCost,
      locationLabel(locations.get(m.location_id && m.location_id[0]), whCode),
      locationLabel(locations.get(m.location_dest_id && m.location_dest_id[0]), whCode),
      "", m.id,
    ]);
  }

  const snaps = await readSnapshots();
  const snapRows = [["Date", "Stock Value"], ...Object.keys(snaps.days).sort().map((d) => [d, snaps.days[d].value])];
  return {
    source: { database: process.env.ODOO_DB, warehouse: WAREHOUSE.name, adjLocation: ADJ_LOCATION.name, from, generatedAt: new Date().toISOString(), moveCount: moves.length, layerCount: layers.length },
    moves: { rows },
    snapshots: { rows: snapRows, error: snaps.error || null, meta: snaps.days },
  };
}

export default async function handler(req, res) {
  const q = new URL(req.url, "http://x").searchParams;
  const from = /^\d{4}-\d{2}-\d{2}$/.test(q.get("from") || "") ? q.get("from") : defaultFrom();
  res.setHeader("Cache-Control", "private, no-store");
  try {
    const hit = cache.get(from);
    if (hit && Date.now() - hit.at < CACHE_MS && q.get("refresh") !== "1") return res.status(200).json(hit.data);
    const data = await buildFeed(from);
    cache.set(from, { at: Date.now(), data });
    return res.status(200).json(data);
  } catch (e) {
    return res.status(500).json({ error: String(e.message || e) });
  }
}
