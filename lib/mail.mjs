import { esc, site, unsubToken } from "./util.mjs";

const FROM = () => process.env.FROM_EMAIL || "One Nation Prays <hello@onenationprays.org>";

// Sends up to 100 messages in one Resend batch call. Returns {ok, error?}.
export async function send(msgs) {
  if (!msgs.length) return { ok: true };
  if (msgs.length > 100) throw new Error("send(): max 100 per call");
  if (process.env.ONP_TEST) {
    (globalThis.__sent ??= []).push(...msgs);
    return { ok: true };
  }
  const key = process.env.RESEND_API_KEY;
  if (!key) return { ok: false, error: "RESEND_API_KEY not set" };
  const r = await fetch("https://api.resend.com/emails/batch", {
    method: "POST",
    headers: { Authorization: `Bearer ${key}`, "content-type": "application/json" },
    body: JSON.stringify(
      msgs.map((m) => ({ from: FROM(), to: [m.to], subject: m.subject, html: m.html, text: m.text, headers: m.headers, reply_to: process.env.REPLY_TO || undefined }))
    ),
  });
  if (!r.ok) return { ok: false, error: `${r.status} ${await r.text()}` };
  return { ok: true };
}

const NAVY = "#0E1B2E", GOLD = "#C9A24B", IVORY = "#F4EFE3";

export function shell({ heading, bodyHtml, h }) {
  const unsub = h ? `${site()}/api/unsubscribe?t=${unsubToken(h)}` : null;
  const addr = [process.env.LLC_NAME, process.env.MAILING_ADDRESS].filter(Boolean).map(esc).join(" · ");
  return `<!doctype html><html><body style="margin:0;background:${IVORY};font-family:Helvetica,Arial,sans-serif;color:#1d2a3d">
<table role="presentation" width="100%" cellpadding="0" cellspacing="0"><tr><td align="center" style="padding:24px 12px">
<table role="presentation" width="560" cellpadding="0" cellspacing="0" style="max-width:560px;width:100%;background:#fff;border-radius:8px;overflow:hidden">
<tr><td style="background:${NAVY};padding:22px 28px;color:${GOLD};letter-spacing:3px;font-size:13px;font-weight:bold">ONE NATION PRAYS</td></tr>
<tr><td style="padding:28px">
<h1 style="font-family:Georgia,serif;font-size:26px;line-height:1.25;margin:0 0 16px;color:${NAVY}">${esc(heading)}</h1>
${bodyHtml}
</td></tr>
<tr><td style="padding:18px 28px;background:${IVORY};font-size:12px;color:#5b6573;line-height:1.5">
You are receiving this because you pledged at onenationprays.org. Nonpartisan; all faiths welcome.<br>
Don't see our emails? Check your Junk folder and add support@onenationprays.org to your contacts.<br>
${addr}${unsub ? `<br><a href="${unsub}" style="color:#7A5C12">Unsubscribe</a>` : ""}
</td></tr></table></td></tr></table></body></html>`;
}

export const p = (s) => `<p style="margin:0 0 14px;font-size:16px;line-height:1.55">${s}</p>`;
export const btn = (href, label) =>
  `<p style="margin:20px 0"><a href="${esc(href)}" style="background:${GOLD};color:${NAVY};padding:12px 22px;border-radius:6px;text-decoration:none;font-weight:bold;display:inline-block">${esc(label)}</a></p>`;

// Names come from the official Senate and House lookups, never from a third-party feed,
// so a stale roster can't put the wrong person in front of someone praying by name.
export function repsBlock({ note } = {}) {
  const a = (u, l) => `<a href="${u}" style="color:${NAVY}">${l}</a>`;
  return p(`<strong>Pray for your members of Congress by name.</strong> Find your ` +
    a("https://www.senate.gov/senators/senators-contact.htm", "two senators") + ` and your ` +
    a("https://www.house.gov/representatives/find-your-representative", "representative") + `.`) +
    (note === null ? "" : p(`<span style="font-size:13px;color:#5b6573">${note || "A new Congress is sworn in on January 3, so some seats will change hands that day."}</span>`));
}

export function unsubHeaders(h) {
  const u = `${site()}/api/unsubscribe?t=${unsubToken(h)}`;
  return { "List-Unsubscribe": `<${u}>`, "List-Unsubscribe-Post": "List-Unsubscribe=One-Click" };
}

export const shareUrl = (code) => `${site()}/?ref=${code}`;

export function message(rec, h, { subject, heading, bodyHtml, text }) {
  return { to: rec.email, subject, html: shell({ heading, bodyHtml, h }), text, headers: unsubHeaders(h) };
}
