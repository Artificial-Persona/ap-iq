import { createHash } from "node:crypto";
import { readdirSync, readFileSync } from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";

const ROOT = fileURLToPath(new URL("..", import.meta.url));
/** Raised whenever a case, a par, a penalty, the fixture or the tool list changes. Scores compare only within a version. */
export const SUITE = "v1";
export const GROUPS = { tool: "Right tool", time: "Right time", relay: "Relay" };

const json = (file) => JSON.parse(readFileSync(path.join(ROOT, file), "utf8"));

export function loadCases(ids) {
  const order = Object.keys(GROUPS);
  const all = readdirSync(path.join(ROOT, "cases"))
    .map((f) => json(`cases/${f}`))
    .sort((a, b) => order.indexOf(a.group) - order.indexOf(b.group) || a.id.localeCompare(b.id));
  if (!ids?.length) return all;
  return ids.map((id) => all.find((c) => c.id.toLowerCase() === id.toLowerCase()) ?? raise(`Unknown case "${id}". Cases: ${all.map((c) => c.id).join(", ")}`));
}
const raise = (message) => {
  throw new Error(message);
};

export const loadPlayers = () => ({ perfect: json("players/perfect.json"), mistakes: json("players/mistakes.json") });

/** One hash over everything that decides a score, whatever the line endings of the checkout. */
export function suiteHash() {
  const files = [];
  const walk = (dir) => {
    for (const e of readdirSync(path.join(ROOT, dir), { withFileTypes: true })) e.isDirectory() ? walk(`${dir}/${e.name}`) : files.push(`${dir}/${e.name}`);
  };
  ["cases", "fixtures"].forEach(walk);
  files.push(...["score", "persona", "services", "search", "loop"].map((f) => `src/${f}.mjs`), "src/surface.json");
  const h = createHash("sha256");
  for (const f of files.sort()) h.update(`${f}\n${readFileSync(path.join(ROOT, f), "utf8").replace(/\r\n?/g, "\n")}\n`);
  return h.digest("hex").slice(0, 16);
}
