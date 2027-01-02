// Writes samples/studio-request.schema.json from the checks the API really uses. Run after changing the request: node packaging/request-schema.mjs
import fs from 'node:fs';
import { z } from '../server/node_modules/zod/index.js';
import { briefSchema, CAST } from '../server/src/brief.js';
import { characterSchema } from '../server/src/schema.js';
import { BRAND_PRESETS } from '../server/src/brand-presets.js';
const s = z.toJSONSchema(briefSchema, { io: 'input' }), c = z.toJSONSchema(characterSchema, { io: 'input' }), p = s.properties;
const { voice, role, ...look } = c.properties; delete p.characters.default; p.preset = { enum: Object.keys(BRAND_PRESETS), default: 'none' };
p.characters.items = { anyOf: [{ type: 'string', description: `Ready-made: ${Object.keys(CAST).join(', ')}. Any other name gets a plain look` }, { type: 'object', anyOf: [{ required: ['name'] }, { required: ['id'] }], properties: { ...look, voice_id: { type: 'string', description: 'ElevenLabs voice for the scenes where this character is the speaker. Left out: the narrator voice' } }, additionalProperties: false }] };
p.style = { enum: ['blocky', ...p.look.enum], description: 'Another name for look. blocky = toy' }; p.look = { enum: p.style.enum, default: 'stickman' };
p.title_card = { anyOf: [{ type: 'string', maxLength: 80 }, ...p.title_card.anyOf] }; p.ending = { anyOf: [{ const: 'none' }, ...p.ending.anyOf] };
fs.writeFileSync(new URL('../samples/studio-request.schema.json', import.meta.url), `${JSON.stringify({ title: 'POST /studio', ...s }, null, 2)}\n`);
