// Downloads the included narration model (Kokoro-82M v1.0, Apache-2.0) at a pinned revision and verifies it.
import fs from 'node:fs';
import path from 'node:path';
import crypto from 'node:crypto';
import { VOICES, LANGUAGES } from '../src/catalog.js';
import { config } from '../src/config.js';

const REV = 'dd4401a9add81ac692d20e240d22ec9dda82cc29';
const BASE = `https://huggingface.co/onnx-community/Kokoro-82M-v1.0-ONNX-timestamped/resolve/${REV}/`;
const lockFile = new URL('./voices.lock.json', import.meta.url);
const lock = fs.existsSync(lockFile) ? JSON.parse(fs.readFileSync(lockFile)) : {};
const files = ['tokenizer.json', 'onnx/model_quantized.onnx', ...new Set([...Object.values(VOICES).flatMap((v) => v.id.split('+').map((p) => p.split(':')[0])), ...Object.values(LANGUAGES).flatMap((l) => [l.f, l.m]).filter(Boolean)].map((v) => `voices/${v}.bin`))];
const sha = (b) => crypto.createHash('sha256').update(b).digest('hex');
const record = process.argv.includes('--record');
await Promise.all(files.map(async (f) => {
  const dest = path.join(config.modelDir, f);
  if (fs.existsSync(dest) && lock[f] === sha(fs.readFileSync(dest))) return;
  const res = await fetch(BASE + f);
  if (!res.ok) throw new Error(`Could not download ${f}: HTTP ${res.status}`);
  const buf = Buffer.from(await res.arrayBuffer()), h = sha(buf);
  if (record) lock[f] = h; else if (lock[f] !== h) throw new Error(`Checksum mismatch for ${f}; refusing to use it.`);
  fs.mkdirSync(path.dirname(dest), { recursive: true });
  fs.writeFileSync(dest, buf);
  console.log('ready', f, `${(buf.length / 1e6).toFixed(1)} MB`);
}));
if (record) fs.writeFileSync(lockFile, JSON.stringify(Object.fromEntries(Object.entries(lock).sort()), null, 2) + '\n');
console.log('Voices ready in', config.modelDir);
