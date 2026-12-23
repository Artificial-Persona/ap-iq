#!/usr/bin/env node
import { appendFileSync, existsSync, mkdirSync, readdirSync, readFileSync, writeFileSync } from "node:fs";
import path from "node:path";
import { fileURLToPath, pathToFileURL } from "node:url";
import { parseArgs } from "node:util";
import { loadCases, SUITE, suiteHash } from "./src/cases.mjs";
import { playCase, rescore } from "./src/loop.mjs";
import { makeNorm, summarize } from "./src/norm.mjs";
import { report, reportData } from "./src/report.mjs";

const HELP = `AP-IQ: right tool, right time, fewest tries.

  node cli.mjs run --model claude-opus-5-6            every case once, traces in runs/
  node cli.mjs run --model claude-opus-5-6 --cases T1 one case
  node cli.mjs score runs                             score saved traces again (no key needed)
  node cli.mjs report runs                            table for one or more folders of traces
  node cli.mjs report results/v1 runs                 your model next to the published ones
  node cli.mjs serve [--case T1]                      the local persona as an MCP server on stdio

run options
  --model <id>       repeat for several models
  --cases <ids>      for example T1,F3 (default: all)
  --repeats <n>      runs per case (default 1, as in the v1 results; more is steadier)
  --effort <level>   reasoning level: low, medium, high, xhigh or max (default high, as published).
                     Every result shows it. Use another --out folder for each level.
  --budget <usd>     start no new run after spending this much, per call of this command (default 5)
  --parallel <n>     runs at the same time (default 4)
  --out <folder>     where traces go (default runs). Runs already there are not repeated.
  --provider <file>  another vendor, see src/providers/anthropic.mjs

report --json prints the same numbers as data.

"run" calls a paid API with your own credentials. Everything else is free and offline.`;

const ROOT = path.dirname(fileURLToPath(import.meta.url));
const NORM = path.join(ROOT, `src/norm-${SUITE}.json`);
const fail = (message) => {
  console.error(message);
  process.exit(1);
};

const lines = (file) => (existsSync(file) ? readFileSync(file, "utf8").split("\n").filter(Boolean).map((l) => JSON.parse(l)) : []);
/** All traces in the given folders or files, one list per model and reasoning level. */
function loadRuns(places) {
  const files = places.flatMap((p) => (p.endsWith(".jsonl") ? [p] : existsSync(p) ? readdirSync(p).filter((f) => f.endsWith(".jsonl") && !f.endsWith(".errors.jsonl")).map((f) => path.join(p, f)) : fail(`No such folder: ${p}`)));
  const models = new Map();
  for (const run of files.flatMap(lines)) {
    const key = JSON.stringify([run.model, run.effort]);
    models.set(key, [...(models.get(key) ?? []), run]);
  }
  if (!models.size) fail(`No traces in ${places.join(", ")}.`);
  return [...models.values()];
}

const { values, positionals } = (() => {
  try {
    return parseArgs({
      allowPositionals: true,
      options: {
        model: { type: "string", multiple: true }, cases: { type: "string" }, case: { type: "string" }, repeats: { type: "string", default: "1" },
        effort: { type: "string", default: "high" }, budget: { type: "string", default: "5" }, parallel: { type: "string", default: "4" },
        out: { type: "string", default: "runs" }, provider: { type: "string" }, freeze: { type: "boolean" }, json: { type: "boolean" }, help: { type: "boolean", short: "h" },
      },
    });
  } catch (err) {
    return fail(err.message);
  }
})();
const [command, ...places] = positionals;
const number = (name) => {
  const n = Number(values[name]);
  return n > 0 ? n : fail(`--${name} has to be a number above 0.`);
};

async function run() {
  if (!values.model?.length) fail("Name a model: --model claude-opus-5-6");
  const provider = await import(values.provider ? pathToFileURL(path.resolve(values.provider)).href : "./src/providers/anthropic.mjs");
  const cases = loadCases(values.cases?.split(",").map((s) => s.trim()));
  const [repeats, budget, parallel, hash] = [number("repeats"), number("budget"), number("parallel"), suiteHash()];
  mkdirSync(values.out, { recursive: true });
  let spent = 0;
  let failed = 0;
  let inARow = 0;
  let halted = null;

  for (const model of values.model) {
    const file = path.join(values.out, `${model}.jsonl`);
    const known = lines(file);
    if (known.some((r) => r.hash !== hash || r.effort !== values.effort)) fail(`${file} holds runs of another suite version or effort. Use another --out folder.`);
    const done = new Set(known.map((r) => `${r.case}#${r.repeat}`));
    const todo = Array.from({ length: repeats }, (_, i) => cases.map((c) => ({ c, repeat: i + 1 }))).flat().filter(({ c, repeat }) => !done.has(`${c.id}#${repeat}`));
    const open = provider.connectModel(model, { effort: values.effort });
    console.log(`${model}: ${todo.length} runs to do${done.size ? `, ${done.size} already saved` : ""}`);

    const one = async ({ c, repeat }) => {
      if (halted) return;
      if (spent >= budget) return void (halted = `Budget of $${budget} reached. Run the same command again to go on.`);
      try {
        const { run: trace, score } = await playCase(c, open);
        const cost = provider.costOf(model, trace.usage);
        spent += cost ?? 0;
        inARow = 0;
        appendFileSync(file, JSON.stringify({ suite: SUITE, hash, model, effort: values.effort, repeat, at: new Date().toISOString(), ...trace, cost, score }) + "\n");
        console.log(`  ${c.id.padEnd(3)} #${repeat}  ${String(Math.round(score.score)).padStart(3)}  par ${score.par}, ${score.strokes} strokes${cost === null ? "" : `, $${cost.toFixed(3)}`}${score.why.length ? `  (${score.why.join("; ")})` : ""}`);
      } catch (err) {
        // A failed request says nothing about the model, so it never becomes a zero.
        appendFileSync(path.join(values.out, `${model}.errors.jsonl`), JSON.stringify({ case: c.id, repeat, at: new Date().toISOString(), error: err.message }) + "\n");
        console.error(`  ${c.id.padEnd(3)} #${repeat}  no result: ${err.message}`);
        failed++;
        if (++inARow === 3) halted = "Stopped after three errors in a row.";
      }
    };
    // The first run fills the prompt cache for the others.
    if (todo.length) await one(todo.shift());
    await Promise.all(Array.from({ length: parallel }, async () => {
      while (todo.length && !halted) await one(todo.shift());
    }));
    if (halted) break;
  }
  console.log([`Spent about $${spent.toFixed(2)} at list prices.`, failed && `${failed} without a result: run the same command again to repeat them.`, halted].filter(Boolean).join(" "));
  if (failed) process.exitCode = 1;
}

function score() {
  let wrong = 0;
  let count = 0;
  for (const runs of loadRuns(places.length ? places : [values.out])) {
    for (const r of runs) {
      count++;
      const [c] = loadCases([r.case]);
      const again = rescore(c, r);
      if (JSON.stringify(again) === JSON.stringify(r.score)) continue;
      wrong++;
      console.log(`${r.model} ${r.case} #${r.repeat}: saved ${r.score.score}, now ${again.score}`);
    }
  }
  console.log(`${count} traces scored again, ${wrong} differ.`);
  if (wrong) process.exit(1);
}

async function show() {
  const { MODELS } = await import("./src/providers/anthropic.mjs");
  const cases = new Map(loadCases().map((c) => [c.id, c.group]));
  const models = loadRuns(places.length ? places : [values.out]);
  const hash = suiteHash();
  if (models.flat().some((r) => r.hash !== hash)) fail("These traces come from another version of the suite, so their scores don't compare.");
  const order = [...cases.keys()];
  const summaries = models.map((runs) => summarize(runs[0].model, runs.map((r) => ({ ...r, group: cases.get(r.case) })).sort((a, b) => order.indexOf(a.case) - order.indexOf(b.case)), cases.size));
  if (values.freeze) {
    if (existsSync(NORM)) fail(`${path.basename(NORM)} exists. A scale is frozen once per suite version.`);
    writeFileSync(NORM, JSON.stringify(makeNorm(summaries, { suite: SUITE, hash }), null, 2) + "\n");
  }
  const norm = existsSync(NORM) ? JSON.parse(readFileSync(NORM, "utf8")) : null;
  const names = Object.fromEntries(Object.entries(MODELS).map(([id, m]) => [id, m.name]));
  console.log(values.json ? JSON.stringify({ ...reportData(summaries, norm, names), cases: loadCases().map(({ id, group, title }) => ({ id, group, title })) }, null, 2) : report(summaries, norm, names));
}

async function serve() {
  const [{ StdioServerTransport }, { mcpServer }, { createPersona }] = await Promise.all([import("@modelcontextprotocol/sdk/server/stdio.js"), import("./src/server.mjs"), import("./src/persona.mjs")]);
  await mcpServer(createPersona({ setup: values.case ? loadCases([values.case])[0].setup : {} })).connect(new StdioServerTransport());
}

const commands = { run, score, report: show, serve };
if (values.help || !command) console.log(HELP);
else if (!commands[command]) fail(`Unknown command "${command}".\n\n${HELP}`);
else await Promise.resolve(commands[command]()).catch((err) => fail(err.message));
