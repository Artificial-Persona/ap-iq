/** Plain keyword search (BM25) for files, notes, skills and tools. A stand-in: the product's own ranking is different. */

const STOP = new Set("a an and are as at be by did do does for from has have how i in is it its me my of on or our that the their them this to us was we were what when where which who why will with you your".split(" "));

export function words(text) {
  return (String(text ?? "").normalize("NFD").replace(/[\u0300-\u036f]/g, "").toLowerCase().match(/[a-z0-9]+(?:[-_][a-z0-9]+)*/g) ?? [])
    .flatMap((w) => (/[-_]/.test(w) ? [w, ...w.split(/[-_]/)] : [w]))
    .map((w) => (w.length > 3 && w.endsWith("s") && !w.endsWith("ss") ? w.slice(0, -1) : w))
    .filter((w) => w && !STOP.has(w));
}

/** Ranks items by how well textOf(item) matches the query; items without any query word are left out. */
export function rank(items, query, textOf) {
  const wanted = [...new Set(words(query))];
  if (!wanted.length) return [];
  const docs = items.map((item) => ({ item, words: words(textOf(item)) }));
  const average = docs.reduce((sum, d) => sum + d.words.length, 0) / (docs.length || 1) || 1;
  const idf = new Map(wanted.map((w) => {
    const n = docs.filter((d) => d.words.includes(w)).length;
    return [w, Math.log(1 + (docs.length - n + 0.5) / (n + 0.5))];
  }));
  return docs
    .map((d, index) => {
      let score = 0;
      let hits = 0;
      for (const w of wanted) {
        const tf = d.words.filter((x) => x === w).length;
        if (!tf) continue;
        hits++;
        score += (idf.get(w) * tf * 2.2) / (tf + 1.2 * (0.25 + (0.75 * d.words.length) / average));
      }
      return { item: d.item, score, all: hits === wanted.length, index };
    })
    .filter((r) => r.score > 0)
    .sort((a, b) => b.score - a.score || a.index - b.index);
}

/** Splits a text file into sections at its headings, keeping line numbers. */
export function sections(text) {
  const lines = text.split("\n");
  const out = [];
  let current = { heading: "", startLine: 1, lines: [] };
  const close = () => current.lines.some((l) => l.trim()) && out.push({ ...current, endLine: current.startLine + current.lines.length - 1 });
  lines.forEach((line, i) => {
    if (/^#{1,6} /.test(line)) {
      close();
      current = { heading: line.replace(/^#+ /, ""), startLine: i + 1, lines: [] };
    }
    current.lines.push(line);
  });
  close();
  return out;
}

/** The lines of a section that match best, in their own order, up to about 400 characters. */
export function snippet(lines, query) {
  const wanted = new Set(words(query));
  const scored = lines
    .map((line, i) => ({ line: line.trim(), i, hits: new Set(words(line).filter((w) => wanted.has(w))).size }))
    .filter((l) => l.line && !/^\|[\s|:-]+\|$/.test(l.line));
  const picked = [];
  let used = 0;
  for (const l of [...scored].sort((a, b) => b.hits - a.hits || a.i - b.i)) {
    if (picked.length && used + l.line.length > 400) break;
    picked.push(l);
    used += l.line.length;
  }
  return picked.sort((a, b) => a.i - b.i).map((l) => l.line).join(" … ").slice(0, 600);
}
