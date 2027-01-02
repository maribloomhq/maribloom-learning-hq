/** Group timed words into short caption cards; a card never mixes speakers or crosses a pause. */
export function cards(words) {
  const out = []; let c = null;
  for (const w of words) {
    const len = c ? c.reduce((n, x) => n + x.text.length + 1, 0) : 0;
    if (!c || c.length >= 4 || len + w.text.length > 19 || w.speaker !== c[0].speaker || w.start - c.at(-1).end > 0.35 || /[.!?,;:…।]["')\]]?$/.test(c.at(-1).text)) { c = []; out.push(c); }
    c.push(w);
  }
  return out;
}
