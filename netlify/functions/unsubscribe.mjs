import { store } from "../../lib/store.mjs";
import { verifyToken, esc } from "../../lib/util.mjs";

export const config = { path: "/api/unsubscribe" };

const page = (msg) =>
  new Response(
    `<!doctype html><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"><title>One Nation Prays</title><body style="font-family:Georgia,serif;background:#0E1B2E;color:#F4EFE3;display:grid;place-items:center;min-height:100vh;margin:0;text-align:center;padding:24px"><div><h1 style="color:#C9A24B">${esc(msg)}</h1><p><a style="color:#E3C277" href="/">Return to One Nation Prays</a></p></div></body>`,
    { headers: { "content-type": "text/html; charset=utf-8" } }
  );

export default async (req) => {
  const t = new URL(req.url).searchParams.get("t");
  const h = verifyToken(t);
  if (!h) return page("That link isn't valid.");
  const pledges = store("pledges");
  const rec = await pledges.get(h, { type: "json" });
  if (!rec) return page("That link isn't valid.");
  if (!rec.unsub) {
    rec.unsub = true;
    rec.unsubAt = new Date().toISOString();
    await pledges.setJSON(h, rec);
  }
  return page("You're unsubscribed. Your pledge still stands.");
};
