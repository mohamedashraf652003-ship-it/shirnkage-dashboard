// Daily snapshot of the MDC stock value (Vercel Cron, see vercel.json). Owner decision L5, 2026-12-10.
// Value = Σ Odoo stock.quant.value for internal locations of the MDC warehouse at the time of the run.
// The record is stored under today's Africa/Cairo date. Nothing is estimated for days without a run.
import { connect, searchReadAll, todayCairo } from "./_lib/odoo.js";
import { WAREHOUSE } from "./_lib/scope.js";
import { writeSnapshot } from "./_lib/snapshots.js";

export default async function handler(req, res) {
  const secret = process.env.CRON_SECRET;
  if (!secret || req.headers.authorization !== `Bearer ${secret}`) return res.status(401).json({ ok: false, error: "Unauthorized" });
  try {
    const s = await connect();
    const [wh] = await s.call("stock.warehouse", "read", [[WAREHOUSE.id]], { fields: ["name"] });
    if (!wh || wh.name !== WAREHOUSE.name) throw new Error(`Warehouse id ${WAREHOUSE.id} is not "${WAREHOUSE.name}" any more`);
    const quants = await searchReadAll(s, "stock.quant", [["location_id.warehouse_id", "=", WAREHOUSE.id], ["location_id.usage", "=", "internal"]], ["quantity", "value"]);
    let value = 0, quantity = 0;
    for (const q of quants) { value += q.value || 0; quantity += q.quantity || 0; }
    const date = todayCairo();
    const record = { value: Math.round(value * 100) / 100, quantity, quants: quants.length, capturedAt: new Date().toISOString() };
    await writeSnapshot(date, record);
    return res.status(200).json({ ok: true, date, ...record });
  } catch (e) {
    return res.status(500).json({ ok: false, error: String(e.message || e) });
  }
}
