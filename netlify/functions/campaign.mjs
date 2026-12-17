// Hourly sender for scheduled campaign emails (see lib/campaigns.mjs). Idempotent: a "sent" marker is written per person per campaign.
import { store, listKeys } from "../../lib/store.mjs";
import { now, pmap } from "../../lib/util.mjs";
import { send } from "../../lib/mail.mjs";
import { campaigns } from "../../lib/campaigns.mjs";
import { currentCount } from "./count.mjs";

export const config = { schedule: "0 * * * *" };

export async function runCampaigns({ budgetMs = 24_000 } = {}) {
  const started = Date.now();
  const t = now();
  const report = [];
  for (const c of campaigns) {
    if (t < new Date(c.sendAt) || t >= new Date(c.expireAt)) continue;
    const idx = store("idx"), pledges = store("pledges"), sent = store("sent");
    const all = (await listKeys(idx, "all/")).map((k) => k.slice(4));
    const done = new Set((await listKeys(sent, `${c.id}/`)).map((k) => k.slice(c.id.length + 1)));
    const todo = all.filter((h) => !done.has(h));
    const ctx = { count: (await currentCount()).count };
    let n = 0, failed = 0;
    for (let i = 0; i < todo.length; i += 100) {
      if (Date.now() - started > budgetMs) break; // continue next hour
      const chunk = todo.slice(i, i + 100);
      const recs = await pmap(chunk, 20, (h) => pledges.get(h, { type: "json" }));
      const batch = [], hs = [];
      recs.forEach((r, j) => {
        if (!r) return;
        if (r.unsub || r.reminders === false) { hs.push(chunk[j]); return; } // unsubscribed or opted out of reminders: mark so we skip next time, send nothing
        batch.push(c.build(r, chunk[j], ctx));
        hs.push(chunk[j]);
      });
      const res = await send(batch);
      if (!res.ok) { failed += batch.length; console.error("campaign send failed", c.id, res.error); break; }
      await pmap(hs, 20, (h) => sent.set(`${c.id}/${h}`, "1"));
      n += batch.length;
    }
    report.push({ id: c.id, sent: n, failed, remaining: Math.max(0, todo.length - n) });
  }
  return report;
}

export default async () => {
  const report = await runCampaigns();
  if (report.length) console.log("campaign report", JSON.stringify(report));
};
