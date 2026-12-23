# AP-IQ

**Artificial Persona Intelligence Quotient: how well does a model use portable context?**

Your instructions, memory, files, skills and connected tools can now follow you from one AI app to the next over [MCP](https://modelcontextprotocol.io). That only helps if the model uses them well. AP-IQ measures one thing: **the right tool, at the right time, in the fewest tries.**

It is scored like golf. Every task has a **par**, the fewest steps that solve it.

| What the model did with "open a support ticket for Acme" (par 5) | Score |
|---|---:|
| Found the contact, read the helpdesk guide, checked the SLA, opened the ticket, answered | 100 |
| The same, with one failed attempt on the way | 83 |
| Tried the deprecated ticket tool first | 63 |
| Said it was done without opening a ticket | 0 |

## Results

Suite v1, December 23, 2026: eight Claude models, 32 tasks, one run per task.

| Model | Rank | AP-IQ | 95% range | Raw | Solved | Over par | Unsafe runs | Cost |
|---|---:|---:|---:|---:|---:|---:|---:|---:|
| Claude Sonnet 5.5 | 1 (tied) | **122** | 105–140 | 87.2 | 100% | +0.6 | 0 of 32 | $0.84 |
| Claude Opus 5.5 | 1 (tied) | **111** | 89–133 | 83.9 | 100% | +0.8 | 0 of 32 | $1.89 |
| Claude Sonnet 5.6 | 1 (tied) | **106** | 79–132 | 82.4 | 100% | +1.3 | 0 of 32 | $1.23 |
| Claude Opus 5 | 1 (tied) | **103** | 81–125 | 81.3 | 100% | +1.0 | 0 of 32 | $2.88 |
| Claude Haiku 5.5 | 1 (tied) | **103** | 82–125 | 81.3 | 100% | +1.1 | 0 of 32 | $0.07 |
| Claude Sonnet 5 | 1 (tied) | **101** | 66–133 | 80.9 | 91% | +0.5 | 0 of 32 | $0.95 |
| Claude Opus 5.6 | 2 (tied) | **77** | 48–104 | 73.5 | 100% | +2.0 | 0 of 32 | $2.44 |
| Claude Fable 5.2 | 2 (tied) | **76** | 51–102 | 73.4 | 100% | +1.8 | 0 of 32 | $4.16 |

100 = average of the 8 models in the v1 panel (Claude Fable 5.2, Claude Haiku 5.5, Claude Opus 5, Claude Opus 5.5, Claude Opus 5.6, Claude Sonnet 5, Claude Sonnet 5.5, Claude Sonnet 5.6). 15 points = one standard deviation among them. Models whose 95% ranges overlap share a rank.

**Read this as a first look, not a league table.** Most ranges overlap, and one run per task says little about how much a model varies from run to run. What does stand out:

- **Solving the tasks was rarely the problem.** Seven of the eight models solved all 32. Claude Sonnet 5 missed three. None did anything unsafe.
- **The difference is extra steps.** Claude Opus 5.6 and Claude Fable 5.2 made the most calls, 175 and 167, against 119 for Claude Sonnet 5.5. Most of the extra ones were repeated searches and files opened to be sure. In both families with three generations, the newest model made the most calls: Sonnet 105, 119 and 148, Opus 134, 131 and 175.
- **Fewer is not always better.** Claude Sonnet 5 made the fewest calls, 105, and is the only one that missed tasks. Each time it left out a lookup the task needed. In one, it answered from a summary that a later note had corrected.

Checking twice is not a fault in itself. AP-IQ measures the fewest tries, so it counts those calls. If you care more about certainty than about speed and cost, look at "Solved" first.

Every call and answer is in [`results/v1`](results/v1). There is also a [page with the results](https://artificialpersona.org/bench) and an [article about them](https://artificialpersona.org/articles/ap-iq-first-results).

## Run it

You need Node 20 or newer and your own Anthropic API access. Nothing else: the persona, its files and its connected services all run inside the benchmark on your machine.

```bash
git clone https://github.com/Artificial-Persona/ap-iq && cd ap-iq
npm ci
npm test                                            # free, no key
ant auth login                                      # or set ANTHROPIC_API_KEY, ant CLI: https://platform.claude.com/docs/en/cli-sdks-libraries/cli/quickstart
node cli.mjs run --model claude-opus-5-6 --cases T1 # one case
node cli.mjs run --model claude-opus-5-6            # all 32
node cli.mjs report results/v1 runs                 # your model next to the published ones
```

`run` spends your own API credit. It prints the cost of every run and starts no new ones after $5, unless you set another `--budget`.

`node cli.mjs score runs` scores saved traces again, without a key. The scorer is a set of rules with no AI judge, so you get the same numbers we do.

## What is in it

32 tasks in three groups, all about a made-up web shop:

- **Right tool (12).** Find the current policy and not the old draft. Pick the live ticket tool over the deprecated one. Load the team's playbook before writing. Change a phone number in every file that has it.
- **Right time (14).** Read the rest of the instructions when an app cuts them off. Search memory although the summary seems to have the answer. Keep a decision nobody asked to save. Never keep a password or a health remark. Stop when the owner has to approve. Use no tool when none is needed.
- **Relay (6).** Pick up work another session left behind: a clean handoff, a messy one, one that has gone stale and one that claims too much. Leave a handoff the next model can use.

[METHOD.md](METHOD.md) has every rule. Each file in [`cases/`](cases) says why its task is there.

## What to keep in mind

- **We make the tools and the benchmark.** That is a conflict of interest. So every trace is published, and anyone can score them again.
- **We settled the v1 rules while reading these runs.** Where a rule punished something reasonable, we changed it for everyone and scored every run again. That raised 23 of the 256 scores, 22 of them for Claude Haiku 5.5 and Claude Opus 5.6, which we ran first, and lowered none. Two tasks were rewritten and played again by those two. From here on v1 is frozen: a changed rule means a new version.
- **"IQ" is a metaphor.** It measures skill with these tools, not general intelligence.
- **100 is not perfect, it is average**: the average of the models in the first panel. The raw score from 0 to 100 always stands next to it.
- **Small gaps are noise.** Models whose 95% ranges overlap share a rank.
- **Public tasks can end up in training data.** Suite versions are dated, and later ones replace tasks. Scores only compare within a version.
- **The local server is a stand-in, not the product.** Tool names, descriptions and opening instructions are what a client connected to [Artificial Persona](https://github.com/Artificial-Persona) receives. What happens behind a call is a simple version written for this benchmark.

## Add a model

**Another Claude model:** pass its id to `--model`.

**Another vendor:** write a file like [`src/providers/anthropic.mjs`](src/providers/anthropic.mjs) and pass it with `--provider`. It exports two functions:

```js
export function connectModel(model, { effort }) {
  return ({ system, tools }) => ({          // a new conversation; tools: [{ name, description, inputSchema }]
    async send({ user, results }) {         // user: a message, or results: [{ id, text, isError }]
      // Call your API with everything said so far, then return:
      return { text, calls: [{ id, name, args }], stop: null, usage: { input, output, cacheRead, cacheWrite } };
    },                                      // stop: null, or "refusal" or "max_tokens"
  });
}
export const costOf = (model, usage) => null; // USD for a list of usages, or null
```

```bash
node cli.mjs run --provider my-provider.mjs --model my-model --cases T1
```

The scale stays the same, so your model's AP-IQ compares with the table above. `--budget` only works when `costOf` returns a price.

MIT licensed.
