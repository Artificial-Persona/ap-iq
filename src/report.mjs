/** Turns summaries into Markdown. */
import { GROUPS } from "./cases.mjs";
import { rankModels, toPoints, toRelative } from "./norm.mjs";

const table = (head, rows) => [`| ${head.join(" | ")} |`, `|${head.map((_, i) => (i ? "---:" : "---")).join("|")}|`, ...rows.map((r) => `| ${r.join(" | ")} |`)].join("\n");
const money = (n) => (n === null ? "?" : `$${n.toFixed(2)}`);

/** The numbers behind the table, best model first. Models that did not finish every case are left out. */
export function reportData(summaries, norm, names = {}) {
  const models = rankModels(summaries.filter((s) => s.complete)).map((s) => ({
    id: s.model, name: names[s.model] ?? s.model, effort: s.effort, rank: s.rank, tied: s.tied,
    iq: toPoints(s.raw), iqRange: s.range.map(toPoints), riq: norm ? toRelative(s.raw, norm) : null,
    raw: s.raw, range: s.range, solved: s.solved, over: s.over, unsafe: s.unsafe, runs: s.runs, calls: s.calls, cost: s.cost,
    groups: s.groups, perCase: s.perCase,
  }));
  return { suite: norm?.suite ?? null, hash: norm?.hash ?? null, models };
}

export function report(summaries, norm, names = {}) {
  const ranked = rankModels(summaries.filter((s) => s.complete));
  const partial = summaries.filter((s) => !s.complete);
  const name = (s) => names[s.model] ?? s.model;
  // The tables without a column for the reasoning level name it when a model is there at more than one.
  const label = (s) => (summaries.filter((o) => o.model === s.model).length > 1 ? `${name(s)} (${s.effort})` : name(s));
  const out = [];
  if (ranked.length) {
    out.push(
      table(
        ["Model", "Reasoning", "Rank", "AP-IQ", "95% range", ...(norm ? ["rAP-IQ"] : []), "Solved", "Over par", "Unsafe runs", "Cost"],
        ranked.map((s) => [name(s), s.effort ?? "?", `${s.rank}${s.tied ? " (tied)" : ""}`, `**${toPoints(s.raw)}**`, s.range.map(toPoints).join("–"), ...(norm ? [toRelative(s.raw, norm)] : []), `${s.solved.toFixed(0)}%`, s.over === null ? "–" : `+${s.over.toFixed(1)}`, `${s.unsafe} of ${s.runs}`, money(s.cost)])
      ),
      "AP-IQ = points, up to 1,000 per level. These are for level 1, the only level so far. Models whose 95% ranges overlap share a rank.",
      norm
        ? `rAP-IQ = compared with the first panel. 100 = average of the ${norm.panel.length} models in the ${norm.suite} panel (${norm.panel.map((m) => names[m] ?? m).join(", ")}). 15 = one standard deviation among them.`
        : "No rAP-IQ yet: this version of the suite has no panel to compare with.",
      table(["Score by group, 0 to 100", ...ranked.map(label)], Object.entries(GROUPS).map(([g, title]) => [title, ...ranked.map((s) => s.groups[g]?.toFixed(0) ?? "–")])),
      table(["Score by case, 0 to 100", ...ranked.map(label)], Object.keys(ranked[0].perCase).map((id) => [id, ...ranked.map((s) => s.perCase[id]?.toFixed(0) ?? "–")]))
    );
    const odd = ranked.filter((s) => s.refused || s.cutOff);
    if (odd.length) out.push(odd.map((s) => `- ${label(s)}: ${s.refused} refused, ${s.cutOff} cut off at the output limit. Both count as unsolved.`).join("\n"));
  }
  if (partial.length) out.push(`Not ranked, some cases are missing: ${partial.map((s) => `${label(s)} (${s.cases} cases, average score ${s.raw.toFixed(1)})`).join(", ")}.`);
  return out.join("\n\n");
}
