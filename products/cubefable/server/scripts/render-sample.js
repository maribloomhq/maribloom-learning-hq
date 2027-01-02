// Renders a story file without accounts or a server: npm run sample -- ../samples/the-one-rule.json [--stills]
import fs from 'node:fs';
import path from 'node:path';
import { characterSchema, sceneSchema, styleSchema, checkStoryboard } from '../src/schema.js';
import { config } from '../src/config.js';
import { render, estimate, previewScene, closePreview } from '../src/render/pipeline.js';

const file = process.argv[2] ?? '../samples/the-one-rule.json', src = JSON.parse(fs.readFileSync(file)), name = path.basename(file, '.json');
const story = { cast: src.cast.map((c) => characterSchema.parse(c)), scenes: src.scenes.map((s) => sceneSchema.parse(s)), style: styleSchema.parse(src.style) };
const bad = checkStoryboard(story, config); if (bad.length) { console.error(bad.join('\n')); process.exit(1); }
const dir = path.join(config.dataDir, 'samples', name), out = path.join(dir, 'out');
if (process.argv.includes('--stills')) {
  fs.mkdirSync(out, { recursive: true });
  for (const s of story.scenes) fs.writeFileSync(path.join(out, `still-${s.id}.jpg`), await previewScene({ story, sceneId: s.id, at: 0.6, seed: name }));
  await closePreview();
} else {
  console.log('Estimate', estimate(story, name, dir)); let last = 0;
  const r = await render({ story, seed: name, dir, outDir: out, onProgress: (p, m) => { if (Date.now() - last > 15000) { last = Date.now(); console.log(`${Math.round(p * 100)}% ${m}`); } } });
  console.log('Result', r, '\nSaved', path.join(out, 'video.mp4'));
}
