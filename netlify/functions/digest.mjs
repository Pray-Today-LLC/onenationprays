// Daily report to the organizer + self-healing (retries failed ZIP lookups).
import { store, listKeys } from "../../lib/store.mjs";
import { now, dayKey, esc } from "../../lib/util.mjs";
import { send } from "../../lib/mail.mjs";
import { enrich } from "./pledge.mjs";

export const config = { schedule: "0 13 * * *" }; // 13:00 UTC = 7am Central

const tally = (keys, pos) => {
  const m = {};
  for (const k of keys) { const s = k.split("/")[pos]; m[s] = (m[s] || 0) + 1; }
  return Object.entries(m).sort((a, b) => b[1] - a[1]);
};

export async function buildDigest() {
  const idx = store("idx"), pledges = store("pledges");

  // 1. Retry rep lookups that failed earlier (bounded per run)
  const pending = (await listKeys(idx, "norep/")).slice(0, 40);
  for (const k of pending) await enrich(k.slice(6));

  // 2. Stats from index keys only (cheap)
  const total = (await listKeys(idx, "all/")).length;
  const today = now();
  const yday = new Date(today.getTime() - 86400_000);
  const nToday = (await listKeys(idx, `day/${dayKey(today)}/`)).length;
  const nYday = (await listKeys(idx, `day/${dayKey(yday)}/`)).length;
  const states = tally(await listKeys(idx, "state/"), 1).slice(0, 8);
  const refKeys = await listKeys(idx, "ref/");
  const refs = tally(refKeys, 1).slice(0, 5);
  const codes = store("codes");
  const refNames = [];
  for (const [code, n] of refs) {
    const c = await codes.get(code, { type: "json" });
    const r = c && (await pledges.get(c.h, { type: "json" }));
    refNames.push(`${r ? r.firstName : code} (${code}): ${n}`);
  }
  const stillMissing = (await listKeys(idx, "norep/")).length;

  const lines = [
    `Total pledges: ${total}`,
    `Yesterday (UTC): ${nYday} · Today so far: ${nToday}`,
    `Referred by a friend's link: ${refKeys.length} (${total ? Math.round((refKeys.length / total) * 100) : 0}% of pledges)`,
    `Top states: ${states.map(([s, n]) => `${s} ${n}`).join(", ") || "n/a"}`,
    `Top referrers: ${refNames.join("; ") || "none yet"}`,
    `ZIP lookups still failing: ${stillMissing}`,
  ];
  return { total, lines };
}

export default async () => {
  const { total, lines } = await buildDigest();
  const to = process.env.ADMIN_EMAIL;
  if (!to) return;
  const html = `<p style="font-family:Helvetica,Arial,sans-serif;font-size:15px;line-height:1.6">${lines.map(esc).join("<br>")}</p>`;
  await send([{ to, subject: `One Nation Prays daily: ${total} pledges`, html, text: lines.join("\n"), headers: {} }]);
};
