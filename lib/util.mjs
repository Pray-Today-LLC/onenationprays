import crypto from "node:crypto";

export const now = () => (process.env.ONP_NOW ? new Date(process.env.ONP_NOW) : new Date());

export const json = (o, status = 200, headers = {}) =>
  new Response(JSON.stringify(o), {
    status,
    headers: { "content-type": "application/json", "cache-control": "no-store", ...headers },
  });

export const hashEmail = (e) =>
  crypto.createHash("sha256").update(String(e).trim().toLowerCase()).digest("hex").slice(0, 32);

function secret() {
  const s = process.env.TOKEN_SECRET;
  if (!s && !process.env.ONP_TEST) throw new Error("TOKEN_SECRET is not set");
  return s || "test-secret";
}
export const sign = (h) => crypto.createHmac("sha256", secret()).update(h).digest("hex").slice(0, 24);
export const unsubToken = (h) => `${h}.${sign(h)}`;
export function verifyToken(t) {
  const [h, s] = String(t || "").split(".");
  if (!/^[0-9a-f]{32}$/.test(h || "") || !s) return null;
  const a = Buffer.from(sign(h));
  const b = Buffer.from(s);
  return a.length === b.length && crypto.timingSafeEqual(a, b) ? h : null;
}

export const esc = (s) =>
  String(s ?? "").replace(/[&<>"']/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[c]));

export const site = () => (process.env.SITE_URL || "https://onenationprays.org").replace(/\/$/, "");

const ALPHA = "ABCDEFGHJKMNPQRSTUVWXYZ23456789";
export const CODE_RE = /^[A-HJKMNP-Z2-9]{6}$/;
export function newCode() {
  return [...crypto.randomBytes(6)].map((x) => ALPHA[x % ALPHA.length]).join("");
}

export async function pmap(items, n, fn) {
  const out = new Array(items.length);
  let i = 0;
  await Promise.all(
    Array.from({ length: Math.min(n, items.length) }, async () => {
      while (i < items.length) {
        const k = i++;
        out[k] = await fn(items[k], k);
      }
    })
  );
  return out;
}

export const dayKey = (d) => d.toISOString().slice(0, 10);
