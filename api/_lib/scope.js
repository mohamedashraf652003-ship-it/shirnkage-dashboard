// Live-data scope. Owner decisions of 2026-12-10, recorded in docs/02 §6 (L2, L3).
// Ids were read from Odoo (database ninoskids18) on 2026-12-10; the names are checked on every run,
// so a renamed or reused id stops the dashboard instead of silently reporting the wrong place.
export const WAREHOUSE = { id: 30, name: "MDC", code: "MDC" };                     // L2: Warehouse = MDC only
export const ADJ_LOCATION = { id: 14, name: "Virtual Locations/Inventory adjustment" }; // L3: ADJ = this location only

/** Label used for a location in the dashboard's From / To columns.
 *  Locations of a warehouse get the warehouse code in brackets, e.g. "[MDC] EC/16-3-Y",
 *  because many MDC bins do not start with "MDC/". Other locations keep their Odoo full name. */
export function locationLabel(loc, warehouseCodeById) {
  if (!loc) return "";
  const wh = loc.warehouse_id && warehouseCodeById.get(loc.warehouse_id[0]);
  return wh ? `[${wh}] ${loc.complete_name}` : loc.complete_name;
}
