import crypto from "node:crypto";
import { store, listKeys } from "../../lib/store.mjs";
import { pmap } from "../../lib/util.mjs";

export const config = { path: "/api/export" };

const cell = (v) => {
  let s = String(v ?? "");
  if (/^[=+\-@\t\r]/.test(s)) s = "'" + s; // block spreadsheet formula injection
  return /[",\n]/.test(s) ? `"${s.replace(/"/g, '""')}"` : s;
};

export default async (req) => {
  const given = Buffer.from(String(new URL(req.url).searchParams.get("key") || ""));
  const want = Buffer.from(process.env.ADMIN_KEY || "");
  if (!want.length || given.length !== want.length || !crypto.timingSafeEqual(given, want))
    return new Response("Not found", { status: 404 });
  const pledges = store("pledges");
  const keys = await listKeys(store("idx"), "all/");
  const recs = await pmap(keys, 20, (k) => pledges.get(k.slice(4), { type: "json" }));
  const head = ["firstName", "email", "zip", "state", "church", "reminders", "updates", "ref", "code", "createdAt", "unsubscribed"];
  const rows = recs.filter(Boolean).map((r) =>
    [r.firstName, r.email, r.zip, r.state, r.church, r.reminders !== false, r.updates, r.ref, r.code, r.createdAt, r.unsub].map(cell).join(",")
  );
  return new Response([head.join(","), ...rows].join("\n"), {
    headers: { "content-type": "text/csv", "content-disposition": 'attachment; filename="pledges.csv"', "cache-control": "no-store" },
  });
};
