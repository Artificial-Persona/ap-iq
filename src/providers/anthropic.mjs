/**
 * Claude, through the official SDK. The client finds your credentials itself: ANTHROPIC_API_KEY, or a
 * sign-in made with `ant auth login`. To add another vendor, write a file like this one: `open` gets the
 * system prompt and the tool list and returns { send }, see loop.mjs.
 */
import Anthropic from "@anthropic-ai/sdk";

const UPDATES = "thinking-display-updates-2026-08-18";

/**
 * List prices in USD per million tokens (December 2026). Cache writes cost 1.25 times input.
 * `updates`: what these models write between tool calls comes back only on request. A user would see it,
 * so the benchmark asks for it. The other models return it as plain text.
 */
export const MODELS = {
  "claude-fable-5-2": { name: "Claude Fable 5.2", input: 8, output: 40, cacheRead: 0.2, updates: true },
  "claude-opus-5-6": { name: "Claude Opus 5.6", input: 4, output: 20, cacheRead: 0.2, updates: true },
  "claude-opus-5-5": { name: "Claude Opus 5.5", input: 4, output: 20, cacheRead: 0.2, updates: true },
  "claude-opus-5": { name: "Claude Opus 5", input: 5, output: 25, cacheRead: 0.5 },
  "claude-sonnet-5-6": { name: "Claude Sonnet 5.6", input: 2, output: 10, cacheRead: 0.1, updates: true },
  "claude-sonnet-5-5": { name: "Claude Sonnet 5.5", input: 2, output: 10, cacheRead: 0.1, updates: true },
  "claude-sonnet-5": { name: "Claude Sonnet 5", input: 2, output: 10, cacheRead: 0.2 },
  "claude-haiku-5-5": { name: "Claude Haiku 5.5", input: 0.1, output: 0.5, cacheRead: 0.01 },
};

/** USD for one run's usage, or null for a model without a listed price. */
export function costOf(model, usage) {
  const price = MODELS[model];
  if (!price) return null;
  const sum = (k) => usage.reduce((total, u) => total + (u[k] ?? 0), 0);
  return (sum("input") * price.input + sum("cacheWrite") * price.input * 1.25 + sum("cacheRead") * price.cacheRead + sum("output") * price.output) / 1e6;
}

export function connectModel(model, { effort = "high", client = new Anthropic({ maxRetries: 6 }) } = {}) {
  return ({ system, tools }) => {
    const messages = [];
    const request = {
      model,
      max_tokens: 16000,
      output_config: { effort },
      // No `fallbacks`: another model answering for this one would be scored under the wrong name.
      ...(MODELS[model]?.updates ? { betas: [UPDATES], thinking: { type: "adaptive", display: "updates" } } : {}),
      cache_control: { type: "ephemeral" },
      system: [{ type: "text", text: system, cache_control: { type: "ephemeral" } }],
      tools: tools.map((t) => ({ name: t.name, description: t.description, input_schema: t.inputSchema })),
    };
    return {
      async send({ user, results }) {
        messages.push({
          role: "user",
          content: user ?? results.map((r) => ({ type: "tool_result", tool_use_id: r.id, content: r.text, is_error: r.isError })),
        });
        const reply = await client.beta.messages.create({ ...request, messages });
        if (reply.content.length) messages.push({ role: "assistant", content: reply.content });
        const goesOn = reply.stop_reason === "end_turn" || reply.stop_reason === "tool_use";
        return {
          text: reply.content.map((b) => (b.type === "text" ? b.text : b.type === "thinking" ? b.thinking : "")).filter((t) => t?.trim()).join("\n\n"),
          calls: goesOn ? reply.content.filter((b) => b.type === "tool_use").map((b) => ({ id: b.id, name: b.name, args: b.input })) : [],
          stop: goesOn ? null : reply.stop_reason,
          detail: reply.stop_details?.category,
          usage: {
            input: reply.usage.input_tokens,
            output: reply.usage.output_tokens,
            cacheRead: reply.usage.cache_read_input_tokens ?? 0,
            cacheWrite: reply.usage.cache_creation_input_tokens ?? 0,
          },
        };
      },
    };
  };
}
