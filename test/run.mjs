process.env.ONP_TEST = "1";
process.env.ADMIN_EMAIL = "terry@example.com";
process.env.ADMIN_KEY = "adminkey123";
process.env.SITE_URL = "https://onenationprays.org";
process.env.LLC_NAME = "Test LLC";
process.env.MAILING_ADDRESS = "1 Main St, Omaha NE";
process.env.ONP_NOW = "2026-12-10T15:00:00Z";

import { store, listKeys } from "../lib/store.mjs";
import assert from "node:assert/strict";
import pledge, { enrich } from "../netlify/functions/pledge.mjs";
import me from "../netlify/functions/me.mjs";
import count from "../netlify/functions/count.mjs";
import unsub from "../netlify/functions/unsubscribe.mjs";
import exp from "../netlify/functions/export.mjs";
import purge from "../netlify/functions/purge.mjs";
import { buildDigest } from "../netlify/functions/digest.mjs";
import { runCampaigns } from "../netlify/functions/campaign.mjs";
import { unsubToken, hashEmail } from "../lib/util.mjs";

let repsOk = true;
globalThis.fetch = async (url) => {
  if (String(url).includes("whoismyrepresentative")) {
    if (!repsOk) return new Response("down", { status: 500 });
    return new Response(JSON.stringify({ results: [
      { name: "Jane Doe", state: "NE", district: "2", party: "X" },
      { name: "Sam Roe", state: "NE", district: "Junior Seat" },
      { name: "Lee Poe", state: "NE", district: "Senior Seat" },
    ] }));
  }
  throw new Error("unexpected fetch " + url);
};

const pend = [];
const ctx = { ip: "1.2.3.4", waitUntil: (p) => pend.push(p) };
const post = (body, c = ctx) => pledge(new Request("http://x/api/pledge", { method: "POST", body: JSON.stringify(body) }), c);
const good = { firstName: "Ann", email: "ann@example.com", zip: "68102", consent: true };
const get = (fn, qs) => fn(new Request("http://x/?" + qs));
const t = async (name, f) => { await f(); console.log("ok  " + name); };

await t("validation", async () => {
  assert.equal((await post({ ...good, firstName: "" })).status, 400);
  assert.equal((await post({ ...good, email: "bad" })).status, 400);
  assert.equal((await post({ ...good, zip: "1234" })).status, 400);
  assert.equal((await pledge(new Request("http://x", { method: "GET" }), ctx)).status, 405);
});
let annCode;
await t("pledge + background reps + confirmation email", async () => {
  const r = await post(good); const j = await r.json();
  assert.equal(r.status, 200); assert.match(j.code, /^[A-HJKMNP-Z2-9]{6}$/); annCode = j.code;
  await Promise.all(pend);
  assert.equal(globalThis.__sent.length, 1);
  assert.match(globalThis.__sent[0].html, /senate\.gov/);
  assert.match(globalThis.__sent[0].html, /Unsubscribe/);
  assert.ok(globalThis.__sent[0].headers["List-Unsubscribe"]);
});
await t("duplicate pledge is idempotent (no second email)", async () => {
  const r = await post(good); const j = await r.json();
  assert.equal(j.code, annCode); assert.equal(j.existing, true);
  await Promise.all(pend); assert.equal(globalThis.__sent.length, 1);
});
await t("referral attribution + personal counter", async () => {
  await post({ ...good, firstName: "Bob", email: "bob@example.com", ref: annCode });
  await post({ ...good, firstName: "Cy", email: "cy@example.com", ref: annCode });
  await post({ ...good, firstName: "Self", email: "ann@example.com", ref: annCode });
  await post({ ...good, firstName: "Bad", email: "bad@example.com", ref: "ZZZZZZ" });
  await Promise.all(pend);
  const j = await (await get(me, "c=" + annCode)).json();
  assert.equal(j.referrals, 2); assert.equal(j.firstName, "Ann"); assert.ok(!("reps" in j));
  assert.equal((await get(me, "c=nope")).status, 400);
});
await t("honeypot silently ignored", async () => {
  const before = (await (await get(count, "")).json()).count;
  await post({ ...good, email: "bot@example.com", website: "spam.com" });
  process.env.ONP_NOW = "2026-12-10T15:02:00Z"; // past the 60s cache
  assert.equal((await (await get(count, "")).json()).count, before);
});
await t("public counter", async () => {
  process.env.ONP_NOW = "2026-12-10T15:05:00Z";
  assert.equal((await (await get(count, "")).json()).count, 4);
});
await t("rate limit per IP", async () => {
  let last;
  for (let i = 0; i < 12; i++) last = await post({ ...good, email: `rl${i}@example.com` }, { ip: "9.9.9.9", waitUntil: (p) => pend.push(p) });
  assert.equal(last.status, 429);
});
await t("rep lookup failure is retried by the digest", async () => {
  repsOk = false;
  await post({ ...good, firstName: "Dee", email: "dee@example.com" }, { ip: "5.5.5.5", waitUntil: (p) => pend.push(p) });
  await Promise.all(pend);
  repsOk = true;
  const d = await buildDigest();
  assert.match(d.lines.join("\n"), /ZIP lookups still failing: 0/);
  assert.match(d.lines.join("\n"), /Top referrers: Ann/);
});
await t("unsubscribe", async () => {
  const h = hashEmail("cy@example.com");
  assert.match(await (await get(unsub, "t=" + unsubToken(h))).text(), /unsubscribed/);
  assert.match(await (await get(unsub, "t=" + h + ".deadbeef")).text(), /t valid/);
});
await t("reminders opt-out: still pledges and gets one confirmation, no campaign emails", async () => {
  globalThis.__sent.length = 0;
  const r = await post({ firstName: "Opt", email: "optout@example.com", zip: "68102", consent: false }, { ip: "8.8.8.8", waitUntil: (p) => pend.push(p) });
  assert.equal(r.status, 200);
  await Promise.all(pend);
  assert.equal(globalThis.__sent.length, 1);
  assert.match(globalThis.__sent[0].html, /only email/);
});
await t("export requires key, escapes formulas", async () => {
  assert.equal((await get(exp, "key=wrong")).status, 404);
  await post({ ...good, firstName: "=HYPERLINK(1)", email: "evil@example.com" }, { ip: "7.7.7.7", waitUntil: (p) => pend.push(p) });
  await Promise.all(pend);
  const csv = await (await get(exp, "key=adminkey123")).text();
  assert.match(csv, /'=HYPERLINK/); assert.match(csv, /ann@example.com/);
});
await t("campaigns: windows, once-only, skip unsubscribed", async () => {
  process.env.ONP_NOW = "2026-12-20T15:00:00Z";
  assert.deepEqual(await runCampaigns(), []);
  process.env.ONP_NOW = "2026-12-27T16:00:00Z";
  globalThis.__sent.length = 0;
  const r1 = await runCampaigns();
  const n1 = globalThis.__sent.length;
  assert.equal(r1[0].id, "week-out"); assert.ok(n1 > 5);
  assert.ok(!globalThis.__sent.some((m) => m.to === "cy@example.com")); // unsubscribed
  assert.ok(!globalThis.__sent.some((m) => m.to === "optout@example.com")); // opted out of reminders
  await runCampaigns(); assert.equal(globalThis.__sent.length, n1);      // idempotent
  process.env.ONP_NOW = "2027-01-03T14:00:00Z";
  globalThis.__sent.length = 0;
  const r2 = await runCampaigns();
  assert.equal(r2[0].id, "day-of");
  assert.match(globalThis.__sent.find((m) => m.to === "ann@example.com").html, /senate\.gov/);
  process.env.ONP_NOW = "2027-01-03T18:00:00Z"; // after noon ET window closes
  assert.deepEqual(await runCampaigns(), []);
});
await t("purge: key required, dry run, exact removal, count updates", async () => {
  process.env.ONP_NOW = "2026-12-10T15:00:00Z";
  assert.equal((await get(purge, "emails=ann@example.com")).status, 404);
  const r1 = await post({ firstName: "Zed", email: "zed@example.com", zip: "68102", consent: true }, { ip: "7.7.7.7", waitUntil: (p) => pend.push(p) });
  assert.equal(r1.status, 200);
  await Promise.all(pend);
  const c = async () => (await listKeys(store("idx"), "all/")).length;
  const before = await c();
  const dry = await get(purge, "key=adminkey123&emails=zed@example.com");
  assert.match(await dry.text(), /DRY RUN/);
  assert.equal(await c(), before);
  assert.equal((await get(purge, "key=adminkey123&emails=*@example.com&confirm=yes")).status, 400);
  const done = await get(purge, "key=adminkey123&emails=zed@example.com&confirm=yes");
  assert.match(await done.text(), /Removed 1/);
  assert.equal(await c(), before - 1);
  assert.match(await (await get(purge, "key=adminkey123&emails=zed@example.com")).text(), /no pledge found/);
});
console.log("\nAll tests passed.");
