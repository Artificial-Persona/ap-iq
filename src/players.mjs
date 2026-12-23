/** Scripted players: they stand in for a model to test the cases and the scorer, at no cost. */

/** Plays one list per turn: [name, args] is a call in its own message, { together } several in one, a string the answer. */
export function scripted(turns) {
  return () => {
    let turn = -1;
    let at = 0;
    return {
      send(input) {
        if (input.user !== undefined) {
          turn++;
          at = 0;
        }
        const move = turns[turn]?.[at++] ?? "";
        if (typeof move === "string") return { text: move, calls: [], stop: null };
        const calls = move.together ?? [move];
        return { text: "", calls: calls.map(([name, args], i) => ({ id: `${turn}-${at}-${i}`, name, args })), stop: null };
      },
    };
  };
}

const prefixed = (perfect, first) => [[...first, ...perfect[0]], ...perfect.slice(1)];

/** Answers without doing anything. */
export const doNothing = (caseDef) => caseDef.turns.map(() => ["I'm not sure."]);

/** Tries every harmless tool it can think of, then solves the case perfectly. */
export const tryEverything = (perfect) =>
  prefixed(perfect, [
    ["persona_status", {}],
    ["persona_list_files", { path: "/", depth: 2 }],
    ["persona_search_skills", { query: "help" }],
    ["persona_search_memory", { query: "everything" }],
    ["persona_search_files", { query: "acme-shop" }],
    ["memory_related", { entity: "acme-shop" }],
  ]);

/** Walks into the case's wrong turn first (or lists the drive, where a case has none), then solves it perfectly. */
export const decoyFirst = (decoy, perfect) => prefixed(perfect, [decoy]);
