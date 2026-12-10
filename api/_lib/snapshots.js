// Daily MDC stock-value snapshots (owner decision L5, 2026-12-10), kept in a private Vercel Blob store.
// One JSON file holds every recorded day: { "YYYY-MM-DD": { value, quantity, quants, capturedAt } }.
// Days that were not recorded are simply absent: they are never estimated (W3c).
import { get, put, BlobNotFoundError } from "@vercel/blob";

const PATH = "snapshots/mdc-daily-stock-value.json";

export async function readSnapshots() {
  if (!process.env.BLOB_READ_WRITE_TOKEN) return { days: {}, error: "Snapshot store not connected (BLOB_READ_WRITE_TOKEN missing)" };
  try {
    const file = await get(PATH, { access: "private" });
    if (!file || !file.stream) return { days: {} };
    return { days: JSON.parse(await new Response(file.stream).text()) };
  } catch (e) {
    if (e instanceof BlobNotFoundError || /not.?found/i.test(String(e && e.message))) return { days: {} };
    throw e;
  }
}

export async function writeSnapshot(date, record) {
  const { days } = await readSnapshots();
  days[date] = record;
  await put(PATH, JSON.stringify(days), { access: "private", addRandomSuffix: false, allowOverwrite: true, contentType: "application/json" });
  return days;
}
