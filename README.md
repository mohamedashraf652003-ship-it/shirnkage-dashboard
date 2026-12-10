# Warehouse Shrinkage Dashboard — Live (Odoo · MDC)

**Open:** https://shirnkage-dashboard.vercel.app (sign in with Vercel; the site is protected)

The dashboard reads Odoo live and read-only, and reports warehouse **MDC** shrinkage weekly (Sat–Fri) and monthly.
It has the same screens and rules as the former demo dashboard, which is now removed. The rules are in `docs/02-code-master-proposal.md` §6 (L1–L5).
Reference Code system: **PROPOSED, pending management approval (M1)**.

| What | Source in Odoo (`ninoskids18`) |
|------|------------------------------|
| Loss | done move: MDC location → `Virtual Locations/Inventory adjustment` |
| Gain | done move: `Virtual Locations/Inventory adjustment` → MDC location |
| Unit cost | the move's valuation layers, \|Σ value\| ÷ \|Σ qty\|. No layer → **Missing Cost** (never estimated) |
| SKU / Product / Category | product internal reference, name, category |
| Average Stock Value | daily MDC stock-value snapshots, recorded every evening from 2026-12-10. Days before that are missing and never estimated, so the Rate shows n/a until snapshots exist |
| Operation Reference | not in Odoo, so every line shows under "No valid reference" (L4) |
| RTV / Pull Back | NOT SET until Q8 is decided |

Every logic or mapping change is recorded in [MIGRATION-CHANGELOG.md](MIGRATION-CHANGELOG.md).

## One-time setup in Vercel (Project → Settings → Environment Variables)

| Variable | Value |
|----------|-------|
| `ODOO_URL` | Odoo address, e.g. `https://your-odoo-host` (no trailing slash) |
| `ODOO_DB` | `ninoskids18` |
| `ODOO_LOGIN` | login of a **read-only** Odoo user |
| `ODOO_API_KEY` | that user's API key (Odoo → My Profile → Account Security → New API Key) |
| `CRON_SECRET` | already set; protects the snapshot job |
| `BLOB_READ_WRITE_TOKEN` | set by the connected Blob store |

After adding the variables, redeploy (Deployments → ⋯ → Redeploy). Then run the snapshot job once:
Settings → Cron Jobs → `/api/snapshot` → **Run**.

## Using the dashboard

- **Weekly / Monthly**, the period dropdown, and ‹ › (or the ← → keys).
- **↻ Refresh data** reads Odoo again. Otherwise the data is cached for up to 2 minutes.
- Tabs:
  - Executive overview
  - Loss vs Gain
  - Loss & Gain by Reference Code
  - Products & categories
  - Top 10 Loss Products
  - Daily follow-up
  - RTV / Pull Back reports
  - Unclassified adjustments
  - Data quality
- Data loaded: from the 1st of the month two months ago. Add `?from=YYYY-MM-DD` to `api/data` to read further back.
- Long line tables show the first 500 lines. Their totals always use every line.

## Folders

| Path | Purpose |
|------|---------|
| `index.html`, `assets/` | Live dashboard |
| `api/` | Vercel Functions: `data.js` (live feed), `snapshot.js` (daily cron), `_lib/` |
| `engine/` | `engine-v2.js` (rules engine, unchanged), `config.js` (former upload mapping, NOT SET) |
| `tests/engine-v2.test.html` | 48 engine checks: open it from a local copy in Edge or Chrome |
| `docs/` | Process, decisions log (§6 = source of truth), Reference Master |
| `templates/`, `sample_data/`, `tools/` | Kept from the file-based version |
| `archive/` | Frozen copies, including `v2-demo-and-upload-2026-12-10/` (presentation, demo, upload dashboard) |
