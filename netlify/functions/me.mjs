import { store, listKeys } from "../../lib/store.mjs";
import { json, CODE_RE } from "../../lib/util.mjs";

export const config = { path: "/api/me" };

export default async (req) => {
  const code = String(new URL(req.url).searchParams.get("c") || "").toUpperCase();
  if (!CODE_RE.test(code)) return json({ error: "bad_code" }, 400);
  const c = await store("codes").get(code, { type: "json" });
  if (!c) return json({ error: "not_found" }, 404);
  const rec = await store("pledges").get(c.h, { type: "json" });
  if (!rec) return json({ error: "not_found" }, 404);
  const referrals = (await listKeys(store("idx"), `ref/${code}/`)).length;
  return json({ firstName: rec.firstName, referrals, state: rec.state || null });
};
