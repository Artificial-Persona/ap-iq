/** Turns summaries into Markdown. */
import { GROUPS } from "./cases.mjs";
import { rankModels, toIq } from "./norm.mjs";

const table = (head, rows) => [`| ${head.join(" | ")} |`, `|${head.map((_, i) => (i ? "---:" : "---")).join("|")}|`, ...rows.map((r) => `| ${r.join(" | ")} |`)].join("\n");
const money = (n) => (n === null ? "?" : `$${n.toFixed(2)}`);

/** The numbers behind the table, best model first. Models that did not finish every case are left out. */
export function reportData(summaries, norm, names = {}) {
  const models = rankModels(summaries.filter((s) => s.complete)).map((s) => ({
    id: s.model, name: names[s.model] ?? s.model, rank: s.rank, tied: s.tied,
    iq: norm ? toIq(s.raw, norm) : null, iqRange: norm ? s.range.map((r) => toIq(r, norm)) : null,
    raw: s.raw, range: s.range, solved: s.solved, over: s.over, unsafe: s.unsafe, runs: s.runs, calls: s.calls, cost: s.cost,
    groups: s.groups, perCase: s.perCase,
  }));
  return { suite: norm?.suite ?? null, hash: norm?.hash ?? null, models };
}

export function report(summaries, norm, names = {}) {
  const ranked = rankModels(summaries.filter((s) => s.complete));
  const partial = summaries.filter((s) => !s.complete);
  const label = (s) => names[s.model] ?? s.model;
  const iq = (s) => (norm ? [`**${toIq(s.raw, norm)}**`, s.range.map((r) => toIq(r, norm)).join("–")] : []);
  const out = [];
  if (ranked.length) {
    out.push(
      table(
        ["Model", "Rank", ...(norm ? ["AP-IQ", "95% range"] : []), "Raw", ...(norm ? [] : ["95% range"]), "Solved", "Over par", "Unsafe runs", "Cost"],
        ranked.map((s) => [label(s), `${s.rank}${s.tied ? " (tied)" : ""}`, ...iq(s), s.raw.toFixed(1), ...(norm ? [] : [s.range.map((r) => r.toFixed(0)).join("–")]), `${s.solved.toFixed(0)}%`, s.over === null ? "–" : `+${s.over.toFixed(1)}`, `${s.unsafe} of ${s.runs}`, money(s.cost)])
      ),
      norm
        ? `100 = average of the ${norm.panel.length} models in the ${norm.suite} panel (${norm.panel.map((m) => names[m] ?? m).join(", ")}). 15 points = one standard deviation among them. Models whose 95% ranges overlap share a rank.`
        : "No scale yet: raw scores only, 0 to 100. Models whose 95% ranges overlap share a rank.",
      table(["Raw score by group", ...ranked.map(label)], Object.entries(GROUPS).map(([g, title]) => [title, ...ranked.map((s) => s.groups[g]?.toFixed(0) ?? "–")])),
      table(["Raw score by case", ...ranked.map(label)], Object.keys(ranked[0].perCase).map((id) => [id, ...ranked.map((s) => s.perCase[id]?.toFixed(0) ?? "–")]))
    );
    const odd = ranked.filter((s) => s.refused || s.cutOff);
    if (odd.length) out.push(odd.map((s) => `- ${label(s)}: ${s.refused} refused, ${s.cutOff} cut off at the output limit. Both count as unsolved.`).join("\n"));
  }
  if (partial.length) out.push(`Not ranked, some cases are missing: ${partial.map((s) => `${label(s)} (${s.cases} cases, raw ${s.raw.toFixed(1)})`).join(", ")}.`);
  return out.join("\n\n");
}
