// Narration. Every provider returns { pcm: Float32Array @24kHz mono, words: [{text,start,end}] }.
import fs from 'node:fs';
import path from 'node:path';
import crypto from 'node:crypto';
import { spawn } from 'node:child_process';
import ort from 'onnxruntime-node';
import { phonemize } from 'phonemizer';
import ESpeak from 'espeak-ng';
import { config } from '../config.js';
import { voices, voiceIn, LANGUAGES } from '../catalog.js';

export const RATE = 24000;
let session, vocab;
const styles = new Map();
async function model() {
  if (!session) {
    const file = path.join(config.modelDir, 'onnx/model_quantized.onnx');
    if (!fs.existsSync(file)) throw new Error('Narration voices are not installed. Run: npm run setup:voices');
    vocab = JSON.parse(fs.readFileSync(path.join(config.modelDir, 'tokenizer.json'))).model.vocab;
    session = ort.InferenceSession.create(file);
  }
  return session;
}

const ONES = 'zero one two three four five six seven eight nine ten eleven twelve thirteen fourteen fifteen sixteen seventeen eighteen nineteen'.split(' ');
const TENS = ',,twenty,thirty,forty,fifty,sixty,seventy,eighty,ninety'.split(',');
function say(n) {
  if (n < 20) return ONES[n];
  if (n < 100) return TENS[Math.floor(n / 10)] + (n % 10 ? ` ${ONES[n % 10]}` : '');
  if (n < 1000) return `${ONES[Math.floor(n / 100)]} hundred${n % 100 ? ` ${say(n % 100)}` : ''}`;
  for (const [u, w] of [[1e9, 'billion'], [1e6, 'million'], [1e3, 'thousand']]) if (n >= u) return `${say(Math.floor(n / u))} ${w}${n % u ? ` ${say(n % u)}` : ''}`;
}
const ABBR = { 'mr.': 'mister', 'mrs.': 'missus', 'ms.': 'miz', 'dr.': 'doctor', 'st.': 'saint', 'vs.': 'versus', 'etc.': 'et cetera', '&': 'and', '%': 'percent', '+': 'plus', '=': 'equals' };
/** How one displayed word is spoken. Captions keep the original spelling. */
export function spoken(word) {
  const low = word.toLowerCase().replace(/^["'(“‘]+/, '');
  if (ABBR[low]) return ABBR[low];
  return word.replace(/\$(\d[\d,]*)(\.\d+)?/g, (_, a, b) => `${a}${b ?? ''} dollars`).replace(/(\d)%/g, '$1 percent')
    .replace(/\b(\d{1,2}):(\d\d)\b/g, (_, h, m) => `${say(+h)} ${m === '00' ? "o'clock" : +m < 10 ? `oh ${say(+m)}` : say(+m)}`)
    .replace(/\d[\d,]*(\.\d+)?/g, (m) => { const [i, f] = m.replace(/,/g, '').split('.'); const n = +i; if (i.length > 12) return [...i].map((d) => ONES[d]).join(' '); const year = !f && !m.includes(',') && n >= 1100 && n < 2000 && n % 100 > 9; return (year ? `${say(Math.floor(n / 100))} ${say(n % 100)}` : say(n)) + (f ? ` point ${[...f].map((d) => ONES[d]).join(' ')}` : ''); });
}
const fix = (p) => p.replace(/ʲ/g, 'j').replace(/r/g, 'ɹ').replace(/x/g, 'k').replace(/ɬ/g, 'l').replace(/[\u0303\u0329]/g, '');
const lone = new Map();
async function phones(text, lang) { const k = lang + text; if (!lone.has(k)) lone.set(k, lang === 'fil' ? tagalog(text) : lang.startsWith('en') ? fix((await phonemize(text, lang)).join(' ')).trim() : (await foreign([text], lang))[0]); return lone.get(k); }
/** Filipino is spelled close to how it sounds, so a few rules cover it. Stress falls on the second-last syllable unless listed. */
const FINAL = new Set('ako ikaw kayo kami anak po opo hindi ngayon ulan'.split(' '));
export function tagalog(text) {
  return text.toLowerCase().normalize('NFC').split(/\s+/).filter(Boolean).map((w) => {
    if (w === 'ng') return 'nɐŋ'; if (w === 'mga') return 'mɐˈŋa';
    const syl = w.replace(/ng/g, 'ŋ').replace(/[^a-zñŋ]/g, '').match(/[^aeiou]*[aeiou](?:[^aeiou]+$|[^aeiou](?=[^aeiou]))?/g) ?? [w], hit = syl.length === 1 ? -1 : FINAL.has(w) ? syl.length - 1 : syl.length - 2;
    const ipa = (s) => s.replace(/ts/g, 'ʧ').replace(/dy/g, 'ʤ').replace(/sy/g, 'ʃ').replace(/ñ/g, 'nj').replace(/r/g, 'ɾ').replace(/g/g, 'ɡ').replace(/y/g, 'j').replace(/c/g, 'k');
    return syl.map((s, i) => (i === hit ? 'ˈ' : '') + ipa(s)).join('');
  }).join(' ');
}
const TIES = { 'a‍ɪ': 'I', 'a‍ʊ': 'W', 'd‍z': 'ʣ', 'd‍ʒ': 'ʤ', 'e‍ɪ': 'A', 'o‍ʊ': 'O', 's‍s': 'S', 't‍s': 'ʦ', 't‍ʃ': 'ʧ', 'ɔ‍ɪ': 'Y' };
/** Other languages: several phrases in one run of the speech engine, one result per phrase. */
async function foreign(list, lang) {
  const quiet = { arguments: ['--phonout', 'out', '-q', '-b', '1', '--ipa=3', '-v', LANGUAGES[lang].espeak, '-f', 'in'], print() {}, printErr() {}, preRun: [(m) => m.FS.writeFile('in', list.join('\n\n'))] };
  const raw = (await ESpeak(quiet)).FS.readFile('out', { encoding: 'utf8' });
  const rows = raw.replace(/\([a-z-]+\)/g, '').replace(/.‍./gu, (m) => TIES[m] ?? m).replace(/[‍\u0329-]/g, '').split('\n').map((x) => x.trim()).filter(Boolean);
  if (rows.length === list.length) return rows;
  if (list.length === 1) return [rows.join(' ')];
  return Promise.all(list.map(async (x) => (await foreign([x], lang))[0]));
}

async function local(text, voiceId, speed, other) {
  const sess = await model(), lang = other ?? (voiceId[0] === 'b' ? 'en-gb' : 'en-us');
  if (!styles.has(voiceId)) { // one voice, or a weighted blend such as "am_michael:0.6+am_fenrir:0.4"
    let mixed; for (const part of voiceId.split('+')) { const [id, w = '1'] = part.split(':'), b = fs.readFileSync(path.join(config.modelDir, `voices/${id}.bin`)), s = new Float32Array(b.buffer.slice(b.byteOffset, b.byteOffset + b.length)); mixed ??= new Float32Array(s.length); for (let i = 0; i < s.length; i++) mixed[i] += s[i] * Number(w); }
    styles.set(voiceId, mixed);
  }
  const shown = text.trim().split(/\s+/).filter(Boolean);
  // Split into chunks at punctuation so pauses are voiced and word timing cannot drift across them.
  const chunks = []; let cur = { words: [], end: '' };
  for (const w of shown) {
    if (!/[\p{L}\p{N}&%+=]/u.test(w)) { if (cur.words.length) { cur.end = /[—–-]/.test(w) ? '—' : w[0]; chunks.push(cur); cur = { words: [], end: '' }; } else if (chunks.length) chunks.at(-1).end = '—'; continue; }
    cur.words.push(w);
    const m = ABBR[w.toLowerCase()] ? null : w.match(/(\.\.\.|[.,!?;:…—।])["'”’)\]]*$/);
    if (m) { cur.end = m[1] === '...' ? '…' : m[1] === '।' ? '.' : m[1]; chunks.push(cur); cur = { words: [], end: '' }; }
  }
  if (cur.words.length) chunks.push(cur);
  if (!chunks.length) throw new Error('A line has no speakable words.');
  let str = ''; const spans = [];
  for (const c of chunks) {
    const clean = (w) => (other ? w.replace(/’/g, "'").replace(/[^\p{L}\p{M}\p{N}'%€$£.,-]/gu, ' ').replace(/[.,-]+$/, '') : spoken(w).replace(/[^\p{L}\p{N}' ]/gu, ' ')).trim();
    const p = await phones(c.words.map(clean).join(' '), lang), groups = p.split(/\s+/), base = str.length;
    str += p;
    const own = groups.length === c.words.length ? c.words.map(() => null) : other && other !== 'fil' ? await foreign(c.words.map(clean), lang) : await Promise.all(c.words.map(async (w) => phones(clean(w), lang)));
    const counts = own.map((o) => (o === null ? 1 : o.split(/\s+/).length));
    if (counts.reduce((a, b) => a + b, 0) === groups.length) { let q = base, g = 0; c.words.forEach((w, i) => { const n = groups.slice(g, (g += counts[i])).join(' ').length; spans.push([w, q, q + n]); q += n + 1; }); }
    else { const L = own.map((o) => Math.max(1, o.length)), sum = L.reduce((a, b) => a + b, 0); let q = base; c.words.forEach((w, i) => { const n = (L[i] / sum) * p.length; spans.push([w, q, q + n]); q += n; }); } // the phonemiser sometimes fuses words ("of the")
    str += `${c.end || ''} `;
  }
  str = str.trim();
  const ids = [0], at = []; // at[i] = token index for character i
  for (const ch of str) { at.push(ids.length); if (vocab[ch] !== undefined) ids.push(vocab[ch]); for (let k = 1; k < ch.length; k++) at.push(ids.length); }
  ids.push(0);
  if (ids.length > 510) throw new Error('A single line is too long to narrate. Split it into two lines.');
  const n = Math.min(ids.length - 2, 509), style = styles.get(voiceId).slice(n * 256, n * 256 + 256);
  const res = await sess.run({ input_ids: new ort.Tensor('int64', BigInt64Array.from(ids.map(BigInt)), [1, ids.length]), style: new ort.Tensor('float32', style, [1, 256]), speed: new ort.Tensor('float32', [speed], [1]) });
  const raw = res.waveform.data, dur = Array.from(res.durations.data, Number), sum = dur.reduce((a, b) => a + b, 0), sec = raw.length / RATE / sum;
  const edge = [0]; for (const d of dur) edge.push(edge.at(-1) + d * sec);
  const time = (c) => { const lo = Math.floor(c), f = c - lo, t = (k) => edge[k >= at.length ? ids.length - 1 : at[k]]; return t(lo) * (1 - f) + t(Math.min(lo + 1, at.length)) * f; };
  return { pcm: Float32Array.from(raw), words: spans.map(([w, a, b]) => ({ text: w, start: time(a), end: time(b) })) };
}

/** A short reason a person can act on. */
export function voiceProblem(status, body) {
  const why = /quota|credit|payment_required/i.test(body) || status === 402 ? 'Not enough ElevenLabs credits for this narration.' : status === 429 ? 'ElevenLabs is busy or the plan limit was reached. Try again in a few minutes.' : status === 404 || /voice_not_found/.test(body) ? 'ElevenLabs does not know this voice_id, or it is not in the account.' : status === 401 || status === 403 ? 'ElevenLabs refused the key. Check ELEVENLABS_API_KEY.' : status >= 500 ? 'ElevenLabs has a problem right now. Try again later.' : 'ElevenLabs could not make this narration.';
  return `${why} (Premium voice service returned HTTP ${status}.)`;
}
async function elevenlabs(text, voiceId, speed) {
  const res = await fetch(`https://api.elevenlabs.io/v1/text-to-speech/${encodeURIComponent(voiceId)}/with-timestamps?output_format=pcm_24000`, {
    method: 'POST', headers: { 'xi-api-key': config.elevenLabsKey, 'content-type': 'application/json' }, signal: AbortSignal.timeout(60000),
    body: JSON.stringify({ text, model_id: config.elevenLabsModel, voice_settings: { stability: 0.45, similarity_boost: 0.8, speed } }),
  });
  if (!res.ok) throw new Error(voiceProblem(res.status, await res.text().catch(() => '')));
  const d = await res.json(), b = Buffer.from(d.audio_base64, 'base64'), pcm = new Float32Array(b.length >> 1);
  for (let i = 0; i < pcm.length; i++) pcm[i] = b.readInt16LE(i * 2) / 32768;
  const A = d.alignment, words = []; let w = null;
  A.characters.forEach((c, i) => { if (/\s/.test(c)) { w = null; return; } if (!w) words.push((w = { text: '', start: A.character_start_times_seconds[i], end: 0 })); w.text += c; w.end = A.character_end_times_seconds[i]; });
  return { pcm, words: mergePunctuation(words) };
}
const mergePunctuation = (words) => words.reduce((o, w) => { if (o.length && !/[\p{L}\p{N}]/u.test(w.text)) o.at(-1).text += ` ${w.text}`; else o.push(w); return o; }, []);

/** Trim silence at both ends and level the voice so characters sit at one loudness. */
function tidy({ pcm, words }) {
  const th = 0.006; let a = 0, b = pcm.length - 1;
  while (a < b && Math.abs(pcm[a]) < th) a++; while (b > a && Math.abs(pcm[b]) < th) b--;
  a = Math.max(0, a - RATE * 0.03) | 0; b = Math.min(pcm.length, b + RATE * 0.08) | 0;
  const out = pcm.slice(a, b), off = a / RATE, dur = out.length / RATE; let e = 0, n = 0;
  for (const v of out) if (Math.abs(v) > 0.01) { e += v * v; n++; }
  const g = Math.min(6, 0.13 / Math.sqrt(e / Math.max(1, n) || 1e-6)); for (let i = 0; i < out.length; i++) out[i] = Math.tanh(out[i] * g * 1.05) / 1.05;
  let prev = 0; const ws = words.map((w) => { const s = Math.min(dur, Math.max(prev, w.start - off)), x = Math.min(dur, Math.max(s + 0.04, w.end - off)); prev = s; return { text: w.text, start: +s.toFixed(3), end: +x.toFixed(3) }; });
  return { pcm: out, words: ws };
}

const keyOf = (v, text, speed) => crypto.createHash('sha256').update(JSON.stringify(['t3', v.lang, text, v.provider, v.id, speed, v.pace, v.pitch, v.fx && FX[v.fx], v.provider === 'elevenlabs' ? config.elevenLabsModel : ''])).digest('hex').slice(0, 40);
const FX = {
  studio: 'bass=g=3:f=130,equalizer=f=3200:t=q:w=1:g=3,acompressor=threshold=0.1:ratio=3:attack=5:release=80:makeup=1.6',
  cavern: 'bass=g=5:f=90,aecho=0.8:0.7:70|140|230:0.4|0.28|0.18',
  whisper: 'highpass=f=220,treble=g=5:f=5000,aecho=0.8:0.6:45|95:0.3|0.2',
  trailer: 'bass=g=6:f=100,acompressor=threshold=0.08:ratio=5:attack=4:release=90:makeup=2,aecho=0.85:0.6:90|180:0.25|0.15',
  arena: 'highpass=f=140,acompressor=threshold=0.06:ratio=6:makeup=2,aecho=0.8:0.7:110|220:0.35|0.2',
  radio: 'highpass=f=420,lowpass=f=2900,acrusher=bits=7:mix=0.45:mode=log:aa=1,vibrato=f=3.2:d=0.12,tremolo=f=7:d=0.25',
  robot: "afftfilt=real='hypot(re,im)*sin(0)':imag='hypot(re,im)*cos(0)':win_size=512:overlap=0.75,highpass=f=120,treble=g=4:f=3500",
  aged: 'vibrato=f=5.2:d=0.16,tremolo=f=5:d=0.2,aecho=0.9:0.5:60:0.2',
  mature: 'vibrato=f=4.6:d=0.05,equalizer=f=2800:t=q:w=1:g=-2,bass=g=2:f=180',
  gravel: 'bass=g=4:f=120,tremolo=f=32:d=0.4,acompressor=threshold=0.1:ratio=3:makeup=1.5',
};
/** Pitch and effects for styled voices. Length stays the same, so word timings stay right. */
async function styled({ pcm, words }, { pitch = 1, fx }) {
  const len = pcm.length + Math.round(RATE * (/aecho/.test(FX[fx] ?? '') ? 0.14 : 0));
  const af = ['apad=pad_dur=0.4', ...(pitch === 1 ? [] : [`asetrate=${Math.round(RATE * pitch)}`, `aresample=${RATE}`, `atempo=${(1 / pitch).toFixed(5)}`]), ...(fx ? [FX[fx]] : [])].join(',');
  const p = spawn(config.ffmpeg, ['-v', 'error', '-f', 'f32le', '-ar', String(RATE), '-ac', '1', '-i', '-', '-af', af, '-f', 'f32le', '-ar', String(RATE), '-ac', '1', '-']), got = []; let err = '';
  p.stdout.on('data', (d) => got.push(d)); p.stderr.on('data', (d) => (err += d)); p.stdin.on('error', () => {});
  const done = new Promise((ok, no) => { p.on('error', no); p.on('close', (c) => (c ? no(new Error(`Voice effect failed: ${err.slice(-300)}`)) : ok())); });
  p.stdin.end(Buffer.from(pcm.buffer, pcm.byteOffset, pcm.byteLength)); await done;
  const b = Buffer.concat(got), all = new Float32Array(b.buffer.slice(b.byteOffset, b.byteOffset + (b.length & ~3))), out = new Float32Array(len); out.set(all.subarray(0, len));
  let e = 0, n = 0; for (const v of out) if (Math.abs(v) > 0.01) { e += v * v; n++; }
  const g = Math.min(8, 0.13 / Math.sqrt(e / Math.max(1, n) || 1e-6)), fade = RATE * 0.05; // same loudness as every other voice
  for (let i = 0; i < len; i++) out[i] = (Math.tanh(out[i] * g * 1.05) / 1.05) * Math.min(1, (len - i) / fade);
  return { pcm: out, words };
}

export async function speak({ text, voice, speed, language }, cacheDir) {
  const v = voiceIn(voice, voices(config)[voice], language); if (!v) throw new Error(`Unknown voice "${voice}".`);
  const key = keyOf(v, text, speed), file = path.join(cacheDir, `${key}.json`), raw = path.join(cacheDir, `${key}.f32`);
  if (fs.existsSync(file) && fs.existsSync(raw)) { const b = fs.readFileSync(raw); return { key, cached: true, provider: v.provider, pcm: new Float32Array(b.buffer.slice(b.byteOffset, b.byteOffset + b.length)), ...JSON.parse(fs.readFileSync(file)) }; }
  let r = tidy(await (v.provider === 'local' ? local : elevenlabs)(text, v.id, speed * (v.pace ?? 1), v.lang));
  if (v.pitch || v.fx) r = await styled(r, v);
  fs.mkdirSync(cacheDir, { recursive: true }); fs.writeFileSync(raw, Buffer.from(r.pcm.buffer)); fs.writeFileSync(file, JSON.stringify({ words: r.words }));
  return { key, cached: false, provider: v.provider, ...r };
}
/** True when this exact narration already exists, so it will not be charged again. */
export function isSpoken({ text, voice, speed, language }, cacheDir) {
  const v = voiceIn(voice, voices(config)[voice], language); if (!v) return false;
  const key = keyOf(v, text, speed);
  return fs.existsSync(path.join(cacheDir, `${key}.json`));
}
