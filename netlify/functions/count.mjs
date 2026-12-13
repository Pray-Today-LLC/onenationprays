import { store, listKeys } from "../../lib/store.mjs";
import { json, now } from "../../lib/util.mjs";

export const config = { path: "/api/count" };

export async function currentCount() {
  const cache = store("cache");
  const hit = await cache.get("count", { type: "json" });
  if (hit && now() - new Date(hit.asOf) < 60_000) return hit;
  const count = (await listKeys(store("idx"), "all/")).length;
  const out = { count, asOf: now().toISOString() };
  await cache.setJSON("count", out);
  return out;
}

export default async () => {
  const out = await currentCount();
  return json(out, 200, { "cache-control": "public, max-age=60" });
};
