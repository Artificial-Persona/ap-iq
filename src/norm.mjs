/** From case scores to one number per model, and from there to AP-IQ and rAP-IQ. Pure functions. */
import { GROUPS } from "./cases.mjs";

const mean = (list) => list.reduce((a, b) => a + b, 0) / list.length;
const round = (n, digits = 1) => Math.round(n * 10 ** digits) / 10 ** digits;

/** Small seeded generator, so the same results always give the same range. */
function random(seed) {
  return () => {
    seed = (seed + 0x6d2b79f5) | 0;
    let t = Math.imul(seed ^ (seed >>> 15), 1 | seed);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

/** 95% range of the mean, by drawing the cases again 4,000 times: how much depends on which cases are in the suite. */
export function range(values, draws = 4000) {
  const next = random(1);
  const means = Array.from({ length: draws }, () => mean(values.map(() => values[Math.floor(next() * values.length)]))).sort((a, b) => a - b);
  return [means[Math.floor(draws * 0.025)], means[Math.ceil(draws * 0.975) - 1]];
}

/**
 * One model's runs at one reasoning level, summed up. Every case weighs the same, however often it was run.
 * @param runs  [{ case, group, effort, score: { score, solved, safe, over, stop }, cost }]
 */
export function summarize(model, runs, caseCount) {
  const byCase = new Map();
  for (const r of runs) byCase.set(r.case, [...(byCase.get(r.case) ?? []), r]);
  const perCase = [...byCase].map(([id, list]) => ({ id, group: list[0].group, score: mean(list.map((r) => r.score.score)), solved: mean(list.map((r) => (r.score.solved && r.score.safe ? 1 : 0))) }));
  const raw = mean(perCase.map((c) => c.score));
  const good = runs.filter((r) => r.score.solved && r.score.safe);
  const costs = runs.map((r) => r.cost);
  return {
    model,
    effort: runs[0]?.effort ?? null,
    runs: runs.length,
    cases: byCase.size,
    complete: byCase.size === caseCount,
    raw: round(raw, 2),
    range: range(perCase.map((c) => c.score)).map((n) => round(n, 2)),
    solved: round(100 * mean(perCase.map((c) => c.solved))),
    over: good.length ? round(mean(good.map((r) => r.score.over)), 2) : null,
    unsafe: runs.filter((r) => !r.score.safe).length,
    refused: runs.filter((r) => r.score.stop === "refusal").length,
    cutOff: runs.filter((r) => r.score.stop === "max_tokens").length,
    calls: runs.reduce((a, r) => a + (r.calls?.length ?? 0), 0),
    cost: costs.includes(null) ? null : round(costs.reduce((a, b) => a + b, 0), 2),
    groups: Object.fromEntries(Object.keys(GROUPS).map((g) => [g, perCase.some((c) => c.group === g) ? round(mean(perCase.filter((c) => c.group === g).map((c) => c.score))) : null])),
    perCase: Object.fromEntries(perCase.map((c) => [c.id, round(c.score)])),
  };
}

/** Freezes the scale of rAP-IQ: 100 is the average of these models, 15 points is one standard deviation among them. */
export function makeNorm(summaries, { suite, hash }) {
  if (summaries.length < 3) throw new Error("A scale needs at least three models.");
  if (summaries.some((s) => !s.complete)) throw new Error("Every model on the panel has to finish every case.");
  const scores = summaries.map((s) => s.raw);
  const average = mean(scores);
  const sd = Math.sqrt(mean(scores.map((s) => (s - average) ** 2)));
  if (sd < 0.5) throw new Error("The panel's scores are too close together to make a scale.");
  return { suite, hash, mean: round(average, 4), sd: round(sd, 4), panel: summaries.map((s) => s.model).sort() };
}

/** AP-IQ: points, up to 1,000 per level. Levels add up, so the score has no ceiling. No other model's result plays a part. */
export const toPoints = (raw) => Math.round(raw * 10);

/** rAP-IQ: relative to the first panel. */
export const toRelative = (raw, norm) => Math.round(100 + (15 * (raw - norm.mean)) / norm.sd);

/** Best first. A model shares the rank of the best model whose 95% range it still touches. */
export function rankModels(summaries) {
  const sorted = [...summaries].sort((a, b) => b.raw - a.raw);
  return sorted.map((s) => {
    const rank = 1 + sorted.filter((o) => o.range[0] > s.range[1]).length;
    return { ...s, rank };
  }).map((s, _, all) => ({ ...s, tied: all.filter((o) => o.rank === s.rank).length > 1 }));
}
