// Copies public/ -> dist/ and fills {{PLACEHOLDERS}} from environment variables.
// On the production deploy it FAILS if any placeholder is still unfilled, so the site can't launch with blanks.
import fs from "node:fs";
import path from "node:path";

const VARS = ["LLC_NAME", "CONTACT_EMAIL", "MAILING_ADDRESS", "EFFECTIVE_DATE"];
const src = "public", out = "dist";
const checkOnly = process.argv.includes("--check");
const strict = process.env.CONTEXT === "production" || process.argv.includes("--strict");

const files = [];
(function walk(d) {
  for (const f of fs.readdirSync(d, { withFileTypes: true })) {
    const p = path.join(d, f.name);
    f.isDirectory() ? walk(p) : files.push(p);
  }
})(src);

const unresolved = new Set();
if (!checkOnly) fs.rmSync(out, { recursive: true, force: true });
for (const f of files) {
  const rel = path.relative(src, f);
  if (!/\.(html|css|js|txt|xml|svg|webmanifest)$/.test(f)) {
    if (!checkOnly) { fs.mkdirSync(path.dirname(path.join(out, rel)), { recursive: true }); fs.copyFileSync(f, path.join(out, rel)); }
    continue;
  }
  let t = fs.readFileSync(f, "utf8");
  t = t.replace(/\{\{([A-Z_]+)\}\}/g, (m, k) => {
    if (VARS.includes(k) && process.env[k]) return process.env[k];
    unresolved.add(k);
    return m;
  });
  if (!checkOnly) { fs.mkdirSync(path.dirname(path.join(out, rel)), { recursive: true }); fs.writeFileSync(path.join(out, rel), t); }
}
if (unresolved.size) {
  const msg = `Unfilled placeholders: ${[...unresolved].join(", ")} (set as environment variables)`;
  if (strict || checkOnly) { console.error("ERROR: " + msg); if (strict) process.exit(1); }
  else console.warn("WARN: " + msg);
} else console.log("All placeholders filled.");
