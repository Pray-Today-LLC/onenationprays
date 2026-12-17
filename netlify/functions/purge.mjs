// Admin-only: remove specific pledge records (for clearing test pledges before launch).
// Safe by design: exact email addresses only (no wildcards), at most 10 per call, and a dry run unless &confirm=yes.
// Usage: /api/purge?key=ADMIN_KEY&emails=a@x.com,b@y.com           (shows what would be removed)
//        /api/purge?key=ADMIN_KEY&emails=a@x.com,b@y.com&confirm=yes (removes them)
import crypto from "node:crypto";
import { store, listKeys } from "../../lib/store.mjs";
import { hashEmail, dayKey } from "../../lib/util.mjs";

export const config = { path: "/api/purge" };

const text = (s, status = 200) =>
  new Response(s, { status, headers: { "content-type": "text/plain; charset=utf-8", "cache-control": "no-store" } });

export default async (req) => {
  const u = new URL(req.url);
  const given = Buffer.from(String(u.searchParams.get("key") || ""));
  const want = Buffer.from(process.env.ADMIN_KEY || "");
  if (!want.length || given.length !== want.length || !crypto.timingSafeEqual(given, want))
    return new Response("Not found", { status: 404 });

  const emails = [...new Set(String(u.searchParams.get("emails") || "").split(",").map((e) => e.trim().toLowerCase()).filter(Boolean))];
  if (!emails.length) return text("Add &emails=one@example.com,two@example.com", 400);
  if (emails.length > 10) return text("At most 10 emails per call.", 400);
  if (emails.some((e) => /[*%?]/.test(e) || !e.includes("@"))) return text("Exact email addresses only.", 400);
  const confirm = u.searchParams.get("confirm") === "yes";

  const pledges = store("pledges"), codes = store("codes"), idx = store("idx"), sent = store("sent"), cache = store("cache");
  const out = [confirm ? "REMOVING:" : "DRY RUN (nothing removed). Add &confirm=yes to remove:"];
  let removed = 0;
  for (const email of emails) {
    const h = hashEmail(email);
    const rec = await pledges.get(h, { type: "json" });
    if (!rec) { out.push(`- ${email}: no pledge found`); continue; }
    out.push(`- ${email}: ${rec.firstName}, ZIP ${rec.zip}, pledged ${rec.createdAt}${rec.unsub ? " (unsubscribed)" : ""}`);
    if (!confirm) continue;
    await pledges.delete(h);
    if (rec.code) {
      await codes.delete(rec.code);
      for (const k of await listKeys(idx, `ref/${rec.code}/`)) await idx.delete(k); // people this record referred
    }
    await idx.delete(`all/${h}`);
    await idx.delete(`day/${dayKey(new Date(rec.createdAt))}/${h}`);
    await idx.delete(`norep/${h}`);
    if (rec.state) await idx.delete(`state/${rec.state}/${h}`);
    if (rec.ref) await idx.delete(`ref/${rec.ref}/${h}`);
    for (const k of await listKeys(sent, "")) if (k.endsWith(`/${h}`)) await sent.delete(k);
    removed++;
  }
  if (confirm) { await cache.delete("count"); out.push(`Removed ${removed}.`); }
  return text(out.join("\n"));
};
