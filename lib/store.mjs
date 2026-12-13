// Thin wrapper over Netlify Blobs. With ONP_TEST=1 it uses an in-memory store so logic can be tested offline.
import { getStore } from "@netlify/blobs";

const mem = new Map();
function memStore(name) {
  if (!mem.has(name)) mem.set(name, new Map());
  const m = mem.get(name);
  return {
    async get(k, opts) {
      if (!m.has(k)) return null;
      const v = m.get(k);
      return opts?.type === "json" ? JSON.parse(v) : v;
    },
    async setJSON(k, v) { m.set(k, JSON.stringify(v)); },
    async set(k, v) { m.set(k, String(v)); },
    async delete(k) { m.delete(k); },
    list({ prefix = "" } = {}) {
      const blobs = [...m.keys()].filter((k) => k.startsWith(prefix)).map((key) => ({ key }));
      return (async function* () { yield { blobs }; })();
    },
  };
}

export function store(name) {
  return process.env.ONP_TEST ? memStore(name) : getStore({ name, consistency: "strong" });
}

export async function listKeys(s, prefix) {
  const out = [];
  for await (const page of s.list({ prefix, paginate: true })) for (const b of page.blobs) out.push(b.key);
  return out;
}
export const resetMem = () => mem.clear();
