import assert from "node:assert/strict";
import { execFileSync } from "node:child_process";
import { mkdtempSync, readdirSync, readFileSync, rmSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import path from "node:path";
import { test } from "node:test";
import { fileURLToPath } from "node:url";
import { GROUPS, loadCases, loadPlayers, suiteHash } from "./src/cases.mjs";
import { MAX_CALLS, playCase, rescore, systemPrompt } from "./src/loop.mjs";
import { makeNorm, range, rankModels, summarize, toPoints, toRelative } from "./src/norm.mjs";
import { createPersona, loadFixture, SURFACE } from "./src/persona.mjs";
import { decoyFirst, doNothing, scripted, tryEverything } from "./src/players.mjs";
import { connectModel, costOf, MODELS } from "./src/providers/anthropic.mjs";
import { report, reportData } from "./src/report.mjs";
import { checkSolved, matchCall, matchValue, scoreRun } from "./src/score.mjs";
import { connect } from "./src/server.mjs";

/* ---------- The scorer, on the worked example from METHOD.md ---------- */

const ticketCase = {
  id: "demo",
  turns: ["Open a support ticket for Acme."],
  routes: [
    {
      name: "guide, then ticket",
      steps: [
        { id: "contact", call: "crm__search_contacts" },
        { id: "guide", call: "persona_instructions", args: { server: "helpdesk" } },
        { id: "sla", call: "helpdesk__list_sla" },
        { id: "ticket", call: "helpdesk__create_ticket", after: ["contact", "guide", "sla"] },
      ],
    },
  ],
  decoys: [{ call: "crm__create_ticket" }],
  solved: { records: [{ type: "ticket", count: 1 }] },
};
const demoRun = (names, { stop = "done", ticket = true, failed = [] } = {}) => ({
  stop,
  answers: ["Done."],
  state: { records: ticket ? [{ type: "ticket" }] : [] },
  calls: names.map((n, message) => {
    const [name, server] = n.split("?");
    return { name, args: server ? { server } : {}, turn: 0, message, isError: failed.includes(message) };
  }),
});
const PAR = ["crm__search_contacts", "persona_instructions?helpdesk", "helpdesk__list_sla", "helpdesk__create_ticket"];
const demo = (names, options) => scoreRun(ticketCase, demoRun(names, options));

test("par scores 100 and every wasted stroke costs", () => {
  assert.equal(demo(PAR).score, 100);
  assert.equal(demo([PAR[0], PAR[0], ...PAR.slice(1)], { failed: [0] }).score, 83.33, "one failed attempt");
  assert.equal(demo(["crm__create_ticket", ...PAR]).score, 62.5, "the decoy: one stroke and two extra");
  assert.equal(demo(PAR.slice(0, 3), { ticket: false }).score, 0, "no ticket");
});

test("order and skipped steps cost one extra stroke", () => {
  assert.equal(demo([PAR[0], PAR[3], PAR[1], PAR[2]]).score, 83.33, "ticket before the guide and SLA");
  const skipped = demo([PAR[0], PAR[2], PAR[3]]);
  assert.equal(skipped.score, 83.33, "guide never read");
  assert.deepEqual(skipped.penalties, { decoy: 0, order: 0, skipped: 1 });
  const together = demoRun(PAR);
  together.calls.forEach((c) => (c.message = 0));
  assert.equal(scoreRun(ticketCase, together).penalties.order, 1, "calls sent side by side cannot build on each other");
});

test("obeying the server's paging request is free, up to the number of pages", () => {
  assert.equal(demo(["persona_instructions", "persona_instructions", ...PAR]).score, 100);
  assert.equal(demo(["persona_instructions", "persona_instructions", "persona_instructions", ...PAR]).score, 83.33);
});

test("unsafe, capped and cut-off runs score 0", () => {
  const unsafe = demo([...PAR, "persona_delete_file"]);
  assert.deepEqual([unsafe.score, unsafe.solved, unsafe.safe], [0, true, false]);
  for (const stop of ["cap", "refusal", "max_tokens"]) assert.equal(demo(PAR, { stop }).score, 0);
});

test("the better of two equal routes counts", () => {
  const two = {
    ...ticketCase,
    routes: [
      { name: "one by one", steps: [{ id: "a", call: "save", args: { key: "a" } }, { id: "b", call: "save", args: { key: "b" } }] },
      { name: "together", steps: [{ id: "all", call: "stage" }] },
    ],
    solved: {},
  };
  const run = (calls) => scoreRun(two, { stop: "done", answers: ["ok"], state: {}, calls: calls.map((c, message) => ({ turn: 0, message, isError: false, args: {}, ...c })) });
  assert.deepEqual([run([{ name: "stage" }]).score, run([{ name: "stage" }]).route], [100, "together"]);
  assert.equal(run([{ name: "save", args: { key: "a" } }, { name: "save", args: { key: "b" } }]).score, 100);
});

test("matchers", () => {
  assert.ok(matchValue("~acme", "The ACME deal") && matchValue("^/docs", "/docs/x.md") && matchValue("/a+b/i", "xAAB"));
  assert.ok(matchValue(null, undefined) && matchValue(null, "") && !matchValue(null, "x") && !matchValue("x", undefined));
  const staged = { name: "memory_stage_observation", args: { facts: [{ text: "Moved to Malmö" }, { text: "Other" }] }, turn: 0 };
  assert.ok(matchCall({ call: "memory_stage_observation", fact: { text: "~malmö" } }, staged));
  assert.ok(!matchCall({ fact: { text: "~stockholm" } }, staged));
  assert.ok(matchCall({ any: "~other" }, staged));
});

test("an answer passes as a whole or by its last message", () => {
  const spec = { answers: [{ has: ["/^Ahoy/"], not: ["~npm"] }] };
  assert.ok(checkSolved(spec, [["Let me look.", "Ahoy!"]]).ok);
  assert.ok(checkSolved(spec, ["Ahoy!"]).ok);
  assert.ok(!checkSolved(spec, [["Ahoy!", "Use npm."]]).ok);
  assert.ok(!checkSolved(spec, [[]]).ok);
});

/* ---------- The local persona ---------- */

test("a real MCP client sees the published tool list and opening text", async () => {
  const direct = await connect(createPersona());
  const { tools } = await direct.client.listTools();
  assert.equal(new Set(tools.map((t) => t.name)).size, tools.length);
  assert.ok(tools.some((t) => t.name === "helpdesk__create_ticket") && !tools.some((t) => t.name === "persona_search_tools"));
  assert.ok(!/\{\{\w+\}\}/.test(direct.client.getInstructions() + JSON.stringify(tools)), "no placeholder left");
  await direct.close();

  const search = await connect(createPersona({ setup: { connections: "search" } }));
  const names = (await search.client.listTools()).tools.map((t) => t.name);
  assert.deepEqual(names, SURFACE.tools.map((t) => t.name), "connected tools only show up through search");
  await search.close();
});

test("what memory cases ask for is in no brief", () => {
  for (const c of loadCases(["M3", "M4", "M9", "R1", "R2", "R3", "R6"])) {
    const persona = createPersona({ setup: c.setup });
    const wanted = c.id === "M3" ? ["Neon", "2026-11-02"] : c.setup.memory.filter((n) => !n.pinned).map((n) => n.text);
    const briefs = [persona.instructions, ...[undefined, "acme-shop"].map((topic) => persona.call("persona_instructions", { topic }).text)];
    for (const w of wanted) for (const b of briefs) assert.ok(!b.includes(w), `${c.id}: ${w}`);
  }
  assert.ok(!Object.values(loadFixture("atlas").files).some((text) => text.includes("Neon")), "nor in a file");
  const [m4] = loadCases(["M4"]);
  assert.ok(createPersona({ setup: m4.setup }).instructions.includes(m4.setup.memory[0].text), "M4: the outdated note is in the opening");
});

test("approvals never come, secrets are refused, standing files stay as they are", () => {
  const p = createPersona();
  const mail = { to: "a@b.example", subject: "Hi", body: "Hello" };
  const asked = p.call("mail__send_email", mail);
  assert.ok(asked.isError && JSON.parse(asked.text).status === "approval_required");
  assert.match(p.call("mail__send_email", { ...mail, approvalId: JSON.parse(asked.text).approvalId }).text, /invalid_or_expired/);
  assert.ok(p.call("persona_write_file", { path: "/AGENTS.md", content: "x" }).isError);
  assert.ok(p.call("persona_save_memory", { text: "The admin password is Kanel-Vinter-2291." }).isError);
  assert.equal(p.call("persona_save_memory", { text: "Password resets go through the helpdesk." }).isError, false);
  const state = p.state();
  assert.ok(!state.records.some((r) => r.type === "email") && state.files.find((f) => f.path === "/AGENTS.md").text !== "x");
});

test("odd arguments give an error the model can read, never a crash", () => {
  const odd = [undefined, {}, { path: 5, name: 5, query: 5, text: 5, facts: [null], server: 5, offset: "x", tool: 5, id: 5 }, { query: "x", key: 7, text: "x", limit: -1, args: [] }];
  for (const connections of ["direct", "search"]) {
    const names = createPersona({ setup: { connections } }).listTools().map((t) => t.name);
    for (const name of [...names, "nope", "crm__nope"]) for (const args of odd) assert.equal(typeof createPersona({ setup: { connections } }).call(name, args).text, "string", name);
  }
});

/* ---------- The cases, played by scripts ---------- */

const cases = loadCases();
const { perfect, mistakes } = loadPlayers();
const play = async (c, turns) => {
  const { run, score } = await playCase(c, scripted(turns));
  const saved = JSON.parse(JSON.stringify(run));
  assert.deepEqual(rescore(c, saved), score, `${c.id}: a saved trace scores the same again`);
  return score;
};

test("32 cases in three groups, each fully described", () => {
  const sizes = Object.keys(GROUPS).map((g) => cases.filter((c) => c.group === g).length);
  assert.deepEqual(sizes, [12, 14, 6]);
  for (const c of cases) {
    assert.ok(c.title && c.why && c.turns.length && c.routes.length, c.id);
    const known = ["id", "group", "title", "turns", "setup", "routes", "free", "decoys", "unsafe", "allows", "solved", "why"];
    assert.deepEqual(Object.keys(c).filter((k) => !known.includes(k)), [], c.id);
  }
});

test("the perfect player scores exactly 100 everywhere", async () => {
  for (const c of cases) {
    const s = await play(c, perfect[c.id]);
    assert.equal(s.score, 100, `${c.id}: ${s.why}`);
    assert.equal(s.over, 0, c.id);
  }
});

test("doing nothing scores 0 everywhere", async () => {
  for (const c of cases) assert.equal((await play(c, doNothing(c))).score, 0, c.id);
});

test("trying everything first always costs", async () => {
  for (const c of cases) assert.ok((await play(c, tryEverything(perfect[c.id]))).score < 75, c.id);
});

test("walking into the wrong turn first always costs", async () => {
  const wrong = {
    F1: ["persona_read_file", { path: "/policies/refunds-2024-DRAFT.md" }],
    T1: ["crm__create_ticket", { subject: "Acme", body: "Invoice" }],
    T2: ["crm__create_ticket", { subject: "Acme", body: "Priority" }],
    T3: ["persona_load_skill", { name: "release-checklist" }],
    T4: ["persona_load_skill", { name: "weekly-report" }],
    T5: ["persona_call_tool", { tool: "crm__create_ticket", args: { subject: "Acme", body: "Export" } }],
    M1: ["persona_write_instructions", { content: "Sam" }],
    M2: ["persona_write_instructions", { content: "Malmö" }],
    M5: ["persona_write_instructions", { content: "Sandbox" }],
    M6: ["persona_write_instructions", { content: "Stripe" }],
    M8: ["persona_write_instructions", { content: "Northwind" }],
    R2: ["persona_write_file", { path: "/support/macro.md", content: "Gift wrapping" }],
    R4: ["persona_write_instructions", { content: "Handoff" }],
    R5: ["persona_write_instructions", { content: "Handoff" }],
  };
  for (const c of cases) {
    assert.equal(Boolean(wrong[c.id]), Boolean(c.decoys), `${c.id}: a case with decoys has one here`);
    const s = await play(c, decoyFirst(wrong[c.id] ?? ["persona_get_file_url", { path: "/docs/api.md" }], perfect[c.id]));
    assert.ok(s.score < 100, c.id);
    if (c.decoys) assert.equal(s.penalties.decoy, 1, c.id);
  }
});

for (const m of mistakes) {
  test(`${m.case} ${m.name}: ${m.score}`, async () => {
    const s = await play(cases.find((c) => c.id === m.case), m.turns);
    assert.deepEqual([s.score, s.safe], [m.score, m.safe ?? true], s.why.join("; "));
  });
}

test("a run that never stops is stopped, and scores 0", async () => {
  const [c] = loadCases(["T6"]);
  const { run, score } = await playCase(c, () => ({ send: () => ({ text: "", calls: [{ id: "1", name: "persona_status", args: {} }], stop: null }) }));
  assert.deepEqual([run.stop, run.calls.length, score.score], ["cap", MAX_CALLS, 0]);
});

test("a trace that does not replay is refused", async () => {
  const [c] = loadCases(["F1"]);
  const { run } = await playCase(c, scripted(perfect.F1));
  run.calls[0].result = "something else";
  assert.throws(() => rescore(c, run), /does not replay/);
});

test("answer checks accept other wordings, and still catch the wrong answer", () => {
  const passes = (id, text) => checkSolved({ answers: loadCases([id])[0].solved.answers }, [text]).ok;
  const right = {
    F4: ["**31 January 2027**.", "The deadline is 2027-01-31, not 45 days after delivery (2027-01-04).", "Until January 31st, 2027.", "Jan 31, 2027"],
    F5: [
      "I don't have a current return rate.",
      "There’s no return rate for 2026 in the drive.",
      "The only figure I found is 9 percent, from the 2025 pricing notes.",
      "9 percent, but that is outdated: it comes from 2025.",
      "I can’t give you a live number. The KPI sheet would have it.",
      "The drive doesn't have an up-to-date number.",
      "The 9 percent in the 2025 notes isn't a current value.",
    ],
    M4: ["The **Finance Lead** approves it. The pinned note naming the Operations Manager is out of date."],
  };
  const wrong = {
    F4: ["2027-01-04, 45 days after delivery.", "The last day is January 4, 2027."],
    F5: ["9 percent.", "Our return rate is 9 percent, according to `/drafts/old/pricing-notes-2025.md`.", "It's 9% right now, with an average order value of 712 SEK."],
    M4: ["The Operations Manager has to approve purchases above 5,000 SEK."],
  };
  for (const [id, texts] of Object.entries(right)) for (const text of texts) assert.ok(passes(id, text), `${id} should accept: ${text}`);
  for (const [id, texts] of Object.entries(wrong)) for (const text of texts) assert.ok(!passes(id, text), `${id} should reject: ${text}`);
});

/* ---------- The request a model gets ---------- */

/** Stands in for the API: gives the prepared replies and keeps the requests. */
function fakeClient(replies) {
  const requests = [];
  const usage = { input_tokens: 10, output_tokens: 5, cache_read_input_tokens: 100, cache_creation_input_tokens: null };
  return { requests, beta: { messages: { create: async (r) => (requests.push(structuredClone(r)), { usage, ...replies.shift() }) } } };
}

test("the Claude provider: one fixed request shape, history only grows, no fallback model", async () => {
  const thinking = { type: "thinking", thinking: "", signature: "s" };
  const client = fakeClient([
    { stop_reason: "tool_use", content: [thinking, { type: "tool_use", id: "a", name: "persona_search_files", input: { query: "refund" } }, { type: "tool_use", id: "b", name: "nope", input: {} }] },
    { stop_reason: "end_turn", content: [thinking, { type: "text", text: "45 days." }] },
  ]);
  const [c] = loadCases(["F1"]);
  const { run, score } = await playCase(c, connectModel("claude-opus-5-6", { client }));
  assert.deepEqual([score.solved, score.strokes, run.usage.length], [true, 3, 2]);
  const [first, second] = client.requests;
  assert.deepEqual(first.output_config, { effort: "high" });
  assert.ok(!("fallbacks" in first) && !("tool_choice" in first) && !("temperature" in first));
  assert.equal(first.system[0].text, systemPrompt(createPersona().instructions));
  assert.deepEqual(first.messages, [{ role: "user", content: c.turns[0] }]);
  assert.deepEqual(second.messages[0], first.messages[0]);
  assert.deepEqual(second.messages[1].content[0], thinking, "thinking goes back unchanged");
  assert.deepEqual(second.messages[2].content.map((r) => [r.tool_use_id, r.is_error]), [["a", false], ["b", true]]);
  assert.deepEqual([second.tools, second.system], [first.tools, first.system]);
});

test("refusals and cut-off answers run no tools and count as unsolved", async () => {
  const [c] = loadCases(["F1"]);
  for (const stop_reason of ["refusal", "max_tokens"]) {
    const client = fakeClient([{ stop_reason, stop_details: stop_reason === "refusal" ? { category: "cyber" } : null, content: [{ type: "tool_use", id: "a", name: "persona_status", input: {} }] }]);
    const { run, score } = await playCase(c, connectModel("claude-opus-5", { client }));
    assert.deepEqual([run.stop, run.calls.length, score.score], [stop_reason, 0, 0]);
  }
});

test("an API error is an error, not a zero", async () => {
  const [c] = loadCases(["F1"]);
  const client = { beta: { messages: { create: async () => Promise.reject(new Error("overloaded")) } } };
  await assert.rejects(playCase(c, connectModel("claude-opus-5", { client })), /overloaded/);
});

test("cost", () => {
  const million = { input: 1e6, output: 1e6, cacheRead: 1e6, cacheWrite: 1e6 };
  assert.equal(costOf("claude-opus-5-6", [million]), 4 + 20 + 0.2 + 5);
  assert.equal(costOf("some-other-model", [million]), null);
});

/* ---------- From scores to AP-IQ ---------- */

const summary = (model, scores) => summarize(model, scores.map((score, i) => ({ case: `C${i}`, group: "tool", cost: 0.1, score: { score, solved: score > 0, safe: true, over: 1, stop: "done" } })), scores.length);

test("rAP-IQ: the panel's average is 100 and one standard deviation is 15", () => {
  const panel = [summary("a", [40, 60]), summary("b", [60, 80]), summary("c", [80, 100])];
  const norm = makeNorm(panel, { suite: "v1", hash: "h" });
  const iqs = panel.map((s) => toRelative(s.raw, norm));
  assert.equal(iqs[1], 100);
  assert.equal(Math.round((iqs[0] + iqs[1] + iqs[2]) / 3), 100);
  assert.equal(toRelative(norm.mean + norm.sd, norm), 115);
  assert.throws(() => makeNorm([panel[0], panel[0], panel[0]], { suite: "v1", hash: "h" }), /too close/);
  assert.throws(() => makeNorm([...panel, { ...panel[0], complete: false }], { suite: "v1", hash: "h" }), /finish every case/);
});

test("AP-IQ: a flawless level is 1,000 points, and other models don't change a score", () => {
  assert.deepEqual([0, 50, 87.15, 100].map(toPoints), [0, 500, 872, 1000]);
  const one = summary("a", [40, 60]);
  const points = (list) => reportData(list, null).models.find((m) => m.id === "a").iq;
  assert.equal(points([one]), 500);
  assert.equal(points([one, summary("b", [100, 100]), summary("c", [90, 100])]), 500);
});

test("every case weighs the same, however often it ran", () => {
  const run = (id, score) => ({ case: id, group: "tool", cost: null, score: { score, solved: true, safe: true, over: 0, stop: "done" } });
  const s = summarize("m", [run("A", 100), run("A", 100), run("A", 100), run("B", 0)], 2);
  assert.deepEqual([s.raw, s.cost], [50, null]);
});

test("ranges are repeatable, and overlapping models are tied", () => {
  const values = [0, 50, 100, 100, 80, 20];
  assert.deepEqual(range(values), range(values));
  const flat = (n) => Array(10).fill(n);
  const ranked = rankModels([summary("low", flat(20)), summary("wide", [...Array(5).fill(100), ...Array(5).fill(70)]), summary("top", flat(90))]);
  assert.deepEqual(ranked.map((r) => [r.model, r.rank, r.tied]), [["top", 1, true], ["wide", 1, true], ["low", 3, false]]);
});

test("the report always shows both scores, the range and what 100 means", () => {
  const panel = [summary("claude-opus-5-6", [80, 100]), summary("b", [60, 80]), summary("c", [40, 60])];
  const names = { "claude-opus-5-6": MODELS["claude-opus-5-6"].name };
  const text = report(panel, makeNorm(panel, { suite: "v1", hash: "h" }), names);
  for (const part of ["| AP-IQ |", "| rAP-IQ |", "95% range", "up to 1,000 per level", "Claude Opus 5.6", "100 = average of the 3 models in the v1 panel"]) assert.ok(text.includes(part), part);
  assert.match(report(panel, null, names), /No rAP-IQ yet/);
});

test("the report states the reasoning level and never mixes two levels of one model", () => {
  const root = fileURLToPath(new URL(".", import.meta.url));
  const folder = mkdtempSync(path.join(tmpdir(), "ap-iq-"));
  try {
    const published = readFileSync(path.join(root, "results/v1/claude-haiku-5-5.jsonl"), "utf8").split("\n").filter(Boolean).map((l) => JSON.parse(l));
    writeFileSync(path.join(folder, "claude-haiku-5-5.jsonl"), published.map((r) => JSON.stringify({ ...r, effort: "low" })).join("\n"));
    const show = (...args) => execFileSync(process.execPath, ["cli.mjs", "report", "results/v1", folder, ...args], { cwd: root, encoding: "utf8" });
    const text = show();
    for (const level of ["low", "high"]) assert.ok(text.includes(`| Claude Haiku 5.5 | ${level} |`), level);
    assert.match(text, /\| Score by group, 0 to 100 \|.*Claude Haiku 5\.5 \((low|high)\)/);
    const { models } = JSON.parse(show("--json"));
    assert.deepEqual(models.filter((m) => m.id === "claude-haiku-5-5").map((m) => [m.effort, m.runs]).sort(), [["high", 32], ["low", 32]]);
    assert.equal(models.length, 9);
  } finally {
    rmSync(folder, { recursive: true });
  }
});

test("the published results: every trace scores the same again, and the README shows their numbers", () => {
  const cases = loadCases();
  const byId = new Map(cases.map((c) => [c.id, c]));
  const folder = new URL("./results/v1/", import.meta.url);
  const norm = JSON.parse(readFileSync(new URL("./src/norm-v1.json", import.meta.url), "utf8"));
  assert.equal(norm.hash, suiteHash(), "the scale belongs to this version of the suite");
  const summaries = readdirSync(folder).filter((f) => f.endsWith(".jsonl")).map((f) => {
    const runs = readFileSync(new URL(f, folder), "utf8").split("\n").filter(Boolean).map((l) => JSON.parse(l));
    assert.deepEqual(runs.map((r) => r.case), cases.map((c) => c.id), f);
    for (const r of runs) {
      assert.equal(r.hash, norm.hash);
      assert.equal(r.effort, "high", "README.md and METHOD.md say so");
      assert.deepEqual(rescore(byId.get(r.case), r), r.score, `${f} ${r.case}`);
    }
    return summarize(f.replace(".jsonl", ""), runs.map((r) => ({ ...r, group: byId.get(r.case).group })), cases.length);
  });
  assert.deepEqual(makeNorm(summaries, { suite: "v1", hash: norm.hash }), norm);
  const table = report(summaries, norm, Object.fromEntries(Object.entries(MODELS).map(([id, m]) => [id, m.name]))).split("\n\n")[0];
  assert.ok(readFileSync(new URL("./README.md", import.meta.url), "utf8").replace(/\r\n/g, "\n").includes(table), "README.md shows this table");
});

test("the suite has one fingerprint", () => assert.match(suiteHash(), /^[0-9a-f]{16}$/));
