// Small quality rules for every video, whatever the topic or brand.
import { UserError } from './db.js';
export const MAX_SHOT = 2.8; // seconds: every shot stays under 3
/** Prices are written P50: no peso sign, apostrophe or space. */
export const price = (s) => s.replace(/(^|[^\p{L}\p{N}])(?:₱|PHP|P)\s?['’‘`]?\s?(?=\d)/gu, '$1P');
export const tidyPrices = (v) => (typeof v === 'string' ? price(v) : Array.isArray(v) ? v.map(tidyPrices) : v && typeof v === 'object' ? Object.fromEntries(Object.entries(v).map(([k, x]) => [k, tidyPrices(x)])) : v);
/** Something happens in the first second: a sound, words already arriving, and a fast camera unless the request chose one. */
export function quickStart(s, chosen) {
  if (!chosen) { s.camera.move = 'rush_in'; if (!s.sfx.some((x) => x.name === 'whoosh')) s.sfx.unshift({ name: 'whoosh', at: 0, volume: 0.5 }); }
  for (const c of s.characters ?? []) if (c.forehead && c.action !== 'yawn_shock') c.forehead.at = Math.min(c.forehead.at, 0.35);
  s.sfx = [{ name: 'impact', at: 0.1, volume: 0.6 }, ...s.sfx.map((x) => (x.name === 'ding' ? { ...x, at: Math.min(x.at, 0.35) } : x))].slice(0, 6);
}
const ASKS = /[?？]|\bpaa?no\s+kung\b|\bpa['’]no\s+kung\b|\bwhat\s+if\b|\bano\s+(kaya|kung)\b|\bkaya\s+(mo|n['’]?yo|ninyo)\s+ba\b/i;
/** Only when the request or its preset sets avoid_questions: results are shown, and the one question waits for the ending. */
export function noQuestions(b) {
  const bad = [], look = (where, s) => { const hit = s?.match(ASKS); if (hit) bad.push(`${where} asks a question ("${hit[0]}")`); };
  look('title_card.text', b.title_card?.text); look('title_card.say', b.title_card?.say); b.scenes.forEach((s, i) => { look(`scenes.${i}.say`, s.say); look(`scenes.${i}.text`, s.text); });
  if (bad.length) throw new UserError(`avoid_questions is on (show, don't ask): ${bad.slice(0, 6).join('; ')}. Tell the result in the present tense and keep the only question in "ending", or send "avoid_questions": false.`);
}
