// Read-only Odoo JSON-RPC client for the live shrinkage dashboard.
// Credentials come only from Vercel environment variables, never from the browser:
//   ODOO_URL      e.g. https://<your-odoo-host>   (no trailing slash)
//   ODOO_DB       Odoo database name
//   ODOO_LOGIN    login of the Odoo user that owns the API key (read access is enough)
//   ODOO_API_KEY  API key of that user (Odoo: Preferences → Account Security → New API Key)
// Only the read methods search_read, read and read_group are ever called.

const READ_METHODS = new Set(["search_read", "read", "read_group"]);
const REQUIRED = ["ODOO_URL", "ODOO_DB", "ODOO_LOGIN", "ODOO_API_KEY"];

export function missingConfig() {
  return REQUIRED.filter((k) => !process.env[k]);
}

async function rpc(service, method, args) {
  const url = process.env.ODOO_URL.replace(/\/+$/, "") + "/jsonrpc";
  const res = await fetch(url, {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({ jsonrpc: "2.0", method: "call", params: { service, method, args }, id: Date.now() }),
  });
  if (!res.ok) throw new Error(`Odoo HTTP ${res.status}`);
  const body = await res.json();
  if (body.error) {
    const msg = (body.error.data && body.error.data.message) || body.error.message || "Odoo error";
    throw new Error(`Odoo: ${msg}`);
  }
  return body.result;
}

let session = null;
export async function connect() {
  const missing = missingConfig();
  if (missing.length) throw new Error(`Odoo connection not configured. Missing Vercel environment variables: ${missing.join(", ")}`);
  if (session) return session;
  const { ODOO_DB: db, ODOO_LOGIN: login, ODOO_API_KEY: key } = process.env;
  const uid = await rpc("common", "authenticate", [db, login, key, {}]);
  if (!uid) throw new Error("Odoo login failed: check ODOO_LOGIN and ODOO_API_KEY");
  session = {
    call(model, method, args, kwargs = {}) {
      if (!READ_METHODS.has(method)) throw new Error(`Blocked: ${method} is not a read method`);
      return rpc("object", "execute_kw", [db, uid, key, model, method, args, kwargs]);
    },
  };
  return session;
}

/** search_read in pages so large result sets never time out a single call. */
export async function searchReadAll(s, model, domain, fields, pageSize = 5000) {
  const out = [];
  for (let offset = 0; ; offset += pageSize) {
    const page = await s.call(model, "search_read", [domain], { fields, limit: pageSize, offset, order: "id asc" });
    out.push(...page);
    if (page.length < pageSize) return out;
  }
}

/** read() by ids in chunks. */
export async function readByIds(s, model, ids, fields, chunk = 2000) {
  const out = [];
  const list = Array.from(new Set(ids)).filter(Boolean);
  for (let i = 0; i < list.length; i += chunk) out.push(...(await s.call(model, "read", [list.slice(i, i + chunk)], { fields })));
  return out;
}

const cairoDate = new Intl.DateTimeFormat("en-CA", { timeZone: "Africa/Cairo", year: "numeric", month: "2-digit", day: "2-digit" });
/** Odoo datetimes are UTC "YYYY-MM-DD HH:MM:SS"; the business day is the Africa/Cairo calendar date. */
export function toCairoDate(odooUtc) {
  if (!odooUtc) return "";
  return cairoDate.format(new Date(odooUtc.replace(" ", "T") + "Z"));
}
export const todayCairo = () => cairoDate.format(new Date());
