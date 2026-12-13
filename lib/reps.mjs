// ZIP -> members of Congress. Uses the free whoismyrepresentative.com JSON feed.
// A ZIP can span more than one district, so every member returned is kept.
// Returns null on any failure so the caller can retry later (digest job retries).
const clean = (s) => String(s || "").replace(/\s+/g, " ").trim();

export async function lookupReps(zip, fetchImpl = fetch) {
  const url = `https://whoismyrepresentative.com/getall_mems.php?zip=${encodeURIComponent(zip)}&output=json`;
  const ctl = new AbortController();
  const t = setTimeout(() => ctl.abort(), 6000);
  try {
    const r = await fetchImpl(url, { signal: ctl.signal, headers: { accept: "application/json" } });
    if (!r.ok) return null;
    const j = await r.json();
    const rows = Array.isArray(j?.results) ? j.results : [];
    const reps = rows
      .map((x) => {
        const d = clean(x.district);
        const house = /^\d+$/.test(d) || /at.?large/i.test(d);
        return {
          name: clean(x.name),
          chamber: house ? "House" : "Senate",
          state: clean(x.state).toUpperCase().slice(0, 2),
          district: house ? d : "",
        };
      })
      .filter((x) => x.name && x.state);
    if (!reps.length) return null;
    const tally = {};
    for (const x of reps) tally[x.state] = (tally[x.state] || 0) + 1;
    const state = Object.entries(tally).sort((a, b) => b[1] - a[1])[0][0];
    return { reps, state, at: new Date().toISOString() };
  } catch {
    return null;
  } finally {
    clearTimeout(t);
  }
}

export const repLine = (r) =>
  r.chamber === "Senate" ? `Sen. ${r.name} (${r.state})` : `Rep. ${r.name} (${r.state}${r.district ? "-" + r.district : ""})`;
