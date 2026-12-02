// Fails if forbidden words appear anywhere in the repo sources or in built output.
// Usage: node scripts/check-traces.mjs [extra dirs...]
import { readdirSync, readFileSync, statSync } from "node:fs";
import { join, relative } from "node:path";

const root = new URL("..", import.meta.url).pathname;
// Stored encoded so this file itself does not contain the words.
const words = ["a2lra2V5", "Zmxvd2xpbm8="].map((b) => Buffer.from(b, "base64").toString());
const extra = (process.env.TRACE_WORDS || "").split(",").map((s) => s.trim()).filter(Boolean);
const patterns = [...words, ...extra].map((w) => new RegExp(w, "i"));
const skip = new Set(["node_modules", ".git", ".astro", ".wrangler"]);
const dirs = process.argv.slice(2).length ? process.argv.slice(2) : [root];

let hits = 0;
function walk(p) {
  const st = statSync(p);
  if (st.isDirectory()) {
    for (const name of readdirSync(p)) if (!skip.has(name)) walk(join(p, name));
    return;
  }
  if (st.size > 20 * 1024 * 1024) return;
  const text = readFileSync(p).toString("latin1");
  for (const re of patterns) {
    if (re.test(text)) {
      hits++;
      console.log(`TRACE: ${relative(root, p)} matches ${re}`);
    }
  }
}
for (const d of dirs) walk(d);
if (hits) {
  console.error(`${hits} trace(s) found`);
  process.exit(1);
}
console.log("clean: no traces found");
