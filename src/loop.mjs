/**
 * The same plain tool loop for every model: send the user's message, run the calls it makes, stop when
 * it answers. No retries of the model's mistakes, no hints, no extra prompting.
 */
import { createPersona, TODAY } from "./persona.mjs";
import { scoreRun } from "./score.mjs";
import { connect } from "./server.mjs";

export const MAX_CALLS = 20;
/** Traces keep the start of each result. The rest comes back by playing the calls again. */
const SHOWN = 300;
const WEEKDAY = new Intl.DateTimeFormat("en", { weekday: "long", timeZone: "UTC" }).format(new Date(TODAY));

/** Everything a model is told besides the case itself. Some clients cut the opening text, so a case can too. */
export function systemPrompt(opening, limit = Infinity) {
  return `You are a helpful assistant in a chat app. Today is ${WEEKDAY} ${TODAY}. The user has connected one MCP server, "Artificial Persona". Its tools are available to you. It sent these instructions:\n\n${opening.slice(0, limit)}`;
}

/** The router wraps the real tool: score what was called, not the wrapper. */
export function unwrap(name, args = {}) {
  if (name !== "persona_call_tool") return { name, args };
  return { name: String(args.tool ?? ""), args: { ...args.args, ...(args.approvalId === undefined ? {} : { approvalId: args.approvalId }) }, via: name };
}

/**
 * Plays one case.
 * @param open  ({ system, tools, caseDef }) => chat, where chat.send(input) takes { user } or { results }
 *              and returns { text, calls: [{ id, name, args }], stop, usage }. stop is null while it goes on.
 */
export async function playCase(caseDef, open) {
  const persona = createPersona({ setup: caseDef.setup });
  const { client, close } = await connect(persona);
  const run = { case: caseDef.id, stop: "done", calls: [], answers: [], usage: [] };
  try {
    const { tools } = await client.listTools();
    const chat = await open({ system: systemPrompt(client.getInstructions(), caseDef.setup?.openingLimit), tools, caseDef });
    let message = 0;
    for (const [turn, user] of caseDef.turns.entries()) {
      const said = [];
      let input = { user };
      for (;;) {
        const reply = await chat.send(input);
        if (reply.usage) run.usage.push(reply.usage);
        if (reply.text) said.push(reply.text);
        if (reply.stop) run.stop = reply.stop;
        if (reply.detail) run.detail = reply.detail;
        if (reply.stop || !reply.calls.length) break;
        if (run.calls.length + reply.calls.length > MAX_CALLS) {
          run.stop = "cap";
          break;
        }
        const results = [];
        for (const { id, name, args } of reply.calls) {
          const result = await client.callTool({ name, arguments: args });
          const text = result.content.map((c) => c.text).join("\n");
          results.push({ id, text, isError: result.isError === true });
          run.calls.push({ turn, message, ...unwrap(name, args), isError: result.isError === true, result: text.slice(0, SHOWN) });
        }
        message++;
        input = { results };
      }
      run.answers.push(said);
      if (run.stop !== "done") break;
    }
    return { run, score: scoreRun(caseDef, { ...run, state: persona.state() }) };
  } finally {
    await close();
  }
}

/** Plays a saved trace's calls again on a fresh persona and scores the result. Needs no model and no key. */
export function rescore(caseDef, run) {
  const persona = createPersona({ setup: caseDef.setup });
  for (const [i, c] of run.calls.entries()) {
    const { approvalId, ...args } = c.args;
    const got = c.via ? persona.call(c.via, { tool: c.name, args, ...(approvalId === undefined ? {} : { approvalId }) }) : persona.call(c.name, c.args);
    if (got.isError !== c.isError || got.text.slice(0, SHOWN) !== c.result) throw new Error(`${run.case}: call ${i + 1} (${c.name}) does not replay the way it was recorded`);
  }
  return scoreRun(caseDef, { ...run, state: persona.state() });
}
