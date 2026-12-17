// Admin-only: email yourself a preview of the scheduled campaign emails (week-out, day-of, thank-you).
// Sends ONLY to ADMIN_EMAIL (no address can be supplied in the link), so it cannot be used to email anyone else.
// Usage: /api/testsend?key=ADMIN_KEY            (sends all three)
//        /api/testsend?key=ADMIN_KEY&which=day-of
// The unsubscribe link inside a preview is real: don't click it if ADMIN_EMAIL is also a pledge you want to keep.
import crypto from "node:crypto";
import { send } from "../../lib/mail.mjs";
import { campaigns } from "../../lib/campaigns.mjs";
import { hashEmail } from "../../lib/util.mjs";
import { currentCount } from "./count.mjs";

export const config = { path: "/api/testsend" };

const text = (s, status = 200) =>
  new Response(s, { status, headers: { "content-type": "text/plain; charset=utf-8", "cache-control": "no-store" } });

export default async (req) => {
  const u = new URL(req.url);
  const given = Buffer.from(String(u.searchParams.get("key") || ""));
  const want = Buffer.from(process.env.ADMIN_KEY || "");
  if (!want.length || given.length !== want.length || !crypto.timingSafeEqual(given, want))
    return new Response("Not found", { status: 404 });

  const to = String(process.env.ADMIN_EMAIL || "").trim().toLowerCase();
  if (!to.includes("@")) return text("ADMIN_EMAIL is not set in Netlify, so there is nowhere to send previews.", 400);

  const which = String(u.searchParams.get("which") || "all");
  const list = campaigns.filter((c) => which === "all" || c.id === which);
  if (!list.length) return text(`Unknown email "${which}". Use week-out, day-of, thank-you, or leave it off for all three.`, 400);

  const h = hashEmail(to);
  const rec = { firstName: "Friend", email: to, zip: "68102", code: "PREVIW", reminders: true, unsub: false };
  const ctx = { count: (await currentCount()).count };
  const msgs = list.map((c) => {
    const m = c.build(rec, h, ctx);
    return { ...m, subject: `[PREVIEW] ${m.subject}` };
  });
  const res = await send(msgs);
  if (!res.ok) return text(`Send failed: ${res.error || "unknown error"}`, 502);
  return text(`Sent ${msgs.length} preview email(s) to ${to}:\n` + msgs.map((m) => `- ${m.subject}`).join("\n") + "\nCheck your inbox and Junk folder.");
};
