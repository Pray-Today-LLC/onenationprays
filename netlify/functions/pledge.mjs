import { store, listKeys } from "../../lib/store.mjs";
import { json, hashEmail, newCode, CODE_RE, now, dayKey } from "../../lib/util.mjs";
import { lookupReps } from "../../lib/reps.mjs";
import { send, shell, p, btn, repsBlock, shareUrl, message } from "../../lib/mail.mjs";
import { esc } from "../../lib/util.mjs";

export const config = { path: "/api/pledge" };

const EMAIL_RE = /^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/;

export async function enrich(h, { fetchImpl } = {}) {
  const pledges = store("pledges"), idx = store("idx");
  const rec = await pledges.get(h, { type: "json" });
  if (!rec) return null;
  const rp = await lookupReps(rec.zip, fetchImpl);
  if (rp) {
    rec.reps = rp.reps; rec.state = rp.state; rec.repsAt = rp.at;
    await pledges.setJSON(h, rec);
    await idx.set(`state/${rp.state}/${h}`, "1");
    await idx.delete(`norep/${h}`);
  } else {
    await idx.set(`norep/${h}`, "1");
  }
  return rec;
}

export async function confirmEmail(h) {
  const rec = await store("pledges").get(h, { type: "json" });
  if (!rec || rec.unsub) return;
  const url = shareUrl(rec.code);
  await send([
    message(rec, h, {
      subject: "You're in: pray with us on January 3",
      heading: "Thank you for praying with us",
      bodyHtml:
        p(`Hi ${esc(rec.firstName)}, you're pledged to pray for our country on <strong>Sunday, January 3, 2027</strong>, the day the new Congress convenes at noon ET. Pray at noon ET or any time that day, in your own words and tradition.`) +
        repsBlock(rec) +
        p(`The most helpful thing you can do now is invite one friend or family member:`) +
        btn(url, "Share your link") + p(`<a href="${esc(url)}">${esc(url)}</a>`) +
        p(rec.reminders === false ? `You chose not to receive reminders, so this is the only email we'll send about this campaign. Unsubscribe below if you'd like to be removed.` : `We'll send a few reminders (a week ahead, the morning of, and a thank-you). Unsubscribe anytime below.`),
      text: `You're pledged to pray for our country on Sunday, January 3, 2027, when the new Congress convenes at noon ET. Invite a friend: ${url}`,
    }),
  ]);
}

export default async (req, ctx) => {
  if (req.method !== "POST") return json({ error: "method_not_allowed" }, 405);
  let b;
  try { b = await req.json(); } catch { return json({ error: "bad_request" }, 400); }

  if (b.website) return json({ ok: true, code: "AAAAAA" }); // honeypot: pretend success

  const firstName = String(b.firstName || "").trim().slice(0, 60);
  const email = String(b.email || "").trim().toLowerCase().slice(0, 254);
  const zip = String(b.zip || "").trim();
  const church = String(b.church || "").trim().slice(0, 100);
  const ref = CODE_RE.test(String(b.ref || "").toUpperCase()) ? String(b.ref).toUpperCase() : null;
  if (!firstName) return json({ error: "Please enter your first name." }, 400);
  if (!EMAIL_RE.test(email)) return json({ error: "Please enter a valid email address." }, 400);
  if (!/^\d{5}$/.test(zip)) return json({ error: "Please enter a 5-digit ZIP code." }, 400);

  const pledges = store("pledges"), codes = store("codes"), idx = store("idx"), rl = store("ratelimit");

  // Simple per-IP limit: 60 pledges per hour (high enough for a whole congregation on one church wifi network)
  const ip = ctx?.ip || req.headers.get("x-nf-client-connection-ip") || "unknown";
  const rk = `${ip}/${now().toISOString().slice(0, 13)}`;
  const used = Number((await rl.get(rk)) || 0);
  if (used >= 60) return json({ error: "Too many pledges from this network. Please try again later." }, 429);
  await rl.set(rk, used + 1);

  const h = hashEmail(email);
  const existing = await pledges.get(h, { type: "json" });
  if (existing) return json({ ok: true, code: existing.code, existing: true });

  let code = newCode();
  while (await codes.get(code)) code = newCode();

  const rec = {
    firstName, email, zip, church, code,
    reminders: b.consent === true,
    updates: b.updates === true,
    ref, createdAt: now().toISOString(), unsub: false,
  };
  await pledges.setJSON(h, rec);
  await codes.setJSON(code, { h });
  await idx.set(`all/${h}`, "1");
  await idx.set(`day/${dayKey(now())}/${h}`, "1");
  if (ref) {
    const r = await codes.get(ref, { type: "json" });
    if (r && r.h !== h) await idx.set(`ref/${ref}/${h}`, "1");
  }

  const bg = (async () => {
    await enrich(h);
    await confirmEmail(h);
  })().catch((e) => console.error("pledge background error", e));
  if (ctx?.waitUntil) ctx.waitUntil(bg); else await bg;

  return json({ ok: true, code });
};
