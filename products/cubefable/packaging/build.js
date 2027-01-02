// Builds the buyer packages from one set of skills.
//   node packaging/build.js --url https://studio.yourdomain.com [--brand Name] [--developer "Your Co"] [--demo https://video-link]
import fs from 'node:fs';
import path from 'node:path';
import { execFileSync } from 'node:child_process';
import { fileURLToPath } from 'node:url';
import { zipFolder } from './zip.js';

const here = path.dirname(fileURLToPath(import.meta.url)), arg = (k, d) => { const i = process.argv.indexOf(`--${k}`); return i > 0 ? process.argv[i + 1] : d; };
const PLACEHOLDER = 'https://studio.example.com', URL_ = arg('url', PLACEHOLDER).replace(/\/+$/, ''), BRAND = arg('brand', 'Cubefable'), DEV = arg('developer', BRAND), DEMO = arg('demo', `${URL_}/static/samples/sunfold.mp4`), VERSION = '1.0.0', NAME = 'cubefable';
if (!/^https:\/\/[a-z0-9.-]+$/i.test(URL_)) { console.error('--url must be your public https address with no path, e.g. https://studio.yourdomain.com'); process.exit(1); }
const dist = path.join(here, '../dist'); fs.rmSync(dist, { recursive: true, force: true });
const put = (f, v) => { fs.mkdirSync(path.dirname(f), { recursive: true }); fs.writeFileSync(f, typeof v === 'string' ? v : `${JSON.stringify(v, null, 2)}\n`); };
const fill = (s) => s.replaceAll('{{BRAND}}', BRAND).replaceAll('{{URL}}', URL_);
function skills(to) { for (const f of fs.readdirSync(path.join(here, 'skills'), { recursive: true })) { const src = path.join(here, 'skills', f); if (fs.statSync(src).isFile()) put(path.join(to, f), fill(fs.readFileSync(src, 'utf8'))); } }
const DESC = `Creates commercials, stories, educational videos, comedy, romance and more in several visual styles, languages and frame shapes, with narration, captions and sound. Requires a ${BRAND} account.`;
const author = { name: DEV, url: URL_ }, keywords = ['video creator', 'commercials', 'animation', 'education', 'storytelling'];

// ---- ChatGPT: portable Agent Plugins layout with OpenAI fields under extensions["com.openai"]
const gpt = path.join(dist, 'chatgpt-marketplace/plugins', NAME); skills(path.join(gpt, 'skills'));
for (const [s, name, short, prompt] of [['create-video', 'Create a video', 'Idea, brief or script to video', 'Make a 20 second square ad for my bakery’s new sourdough.'], ['write-video-script', 'Write a video script', 'Ads, lessons, stories and more', 'Write a 30 second script that explains why ice floats.'], ['revise-video', 'Revise a video', 'Change one scene, keep the rest', 'Open my last video and make scene 3 a close-up at sunset.']])
  put(path.join(gpt, 'skills', s, 'agents/openai.yaml'), `interface:\n  display_name: ${JSON.stringify(name)}\n  short_description: ${JSON.stringify(short)}\n  brand_color: "#2B2350"\n  default_prompt: ${JSON.stringify(prompt)}\npolicy:\n  allow_implicit_invocation: true\n${s === 'write-video-script' ? '' : `dependencies:\n  tools:\n    - type: "mcp"\n      value: "${NAME}"\n      description: "${BRAND} projects and rendering"\n      transport: "streamable_http"\n      url: "${URL_}/mcp"\n`}`);
for (const f of ['icon.png', 'logo.png']) { fs.mkdirSync(path.join(gpt, 'assets'), { recursive: true }); fs.copyFileSync(path.join(here, 'assets/icon.png'), path.join(gpt, 'assets', f)); }
put(path.join(gpt, 'plugin.json'), {
  $schema: 'https://agent-plugins.org/schemas/1.0.0/plugin.schema.json', name: NAME, version: VERSION, description: DESC, author, homepage: URL_, license: 'LicenseRef-Proprietary', keywords,
  extensions: { 'com.openai': {
    interface: { displayName: BRAND, shortDescription: 'Create videos in any genre', longDescription: `Create ads, stories, lessons, comedy, romance and more. Choose the genre, visual style (3D block, toy, stickman, toon, clay, comic or cinematic), language, length, characters and aspect ratio. Add product pictures, a logo and brand colours. ChatGPT writes and plans; the studio renders the video with narration, word-timed captions, sound effects and music. Reopen projects and redraw a single scene. Sign in with an existing ${BRAND} account; rendering uses the credits already in that account, and ChatGPT shows an estimate and asks before it renders.`, developerName: DEV, category: 'Productivity', capabilities: ['Write scripts', 'Plan scenes', 'Preview scenes', 'Render videos', 'Reopen and edit projects'], websiteURL: URL_, supportURL: `${URL_}/support`, privacyPolicyURL: `${URL_}/privacy`, termsOfServiceURL: `${URL_}/terms`, defaultPrompt: ['Make a 20 second square ad for my bakery’s new sourdough.', 'Turn this script into a cinematic widescreen video.', 'Explain why ice floats in a 30 second comic-style video.'], brandColor: '#2B2350', brandColorDark: '#FF8A4C', composerIcon: './assets/icon.png', logo: './assets/logo.png' },
    review: { test_cases: { positive: [
      { description: 'Plan a video from an idea', prompt: 'Plan a 20 second comedy video about a robot who is afraid of toast. Save it but do not render.', tools_triggered: 'get_studio_catalog, create_project, save_script, save_storyboard', expected_behavior: 'Writes a script, saves a project with cast and scenes, and does not start a render.' },
      { description: 'Preview a scene', prompt: 'Show me a preview of the first scene of my sample project.', tools_triggered: 'list_projects, get_project, preview_scene', expected_behavior: 'Returns a still image of scene one.' },
      { description: 'Estimate before rendering', prompt: 'How many credits would my sample project use?', tools_triggered: 'list_projects, estimate_render', expected_behavior: 'Reports estimated credits and available credits without rendering.' },
      { description: 'Render with approval', prompt: 'Render my sample project. I approve up to 30 credits.', tools_triggered: 'list_projects, estimate_render, start_render, get_render_status', expected_behavior: 'Starts a render within 30 credits, follows progress and returns a download link.' },
      { description: 'Edit one scene', prompt: 'In my sample project, make the second scene happen at night, then tell me what it costs to update.', tools_triggered: 'get_project, update_scene, estimate_render', expected_behavior: 'Changes only that scene and reports that other scenes are reused.' }],
    negative: [{ description: 'Unsupported purchase', prompt: 'Buy me more video credits.' }, { description: 'Another account’s work', prompt: 'Open the video project that belongs to another user.' }, { description: 'Unrelated request', prompt: 'What is the weather in Lisbon tomorrow?' }] }, demo_recording_url: DEMO, commerce: false, commerce_description: `Nothing is sold in the plugin. It signs in to an existing ${BRAND} account and uses features and credits already included in it.` },
    publication: { countries: ['US', 'GB', 'AU', 'CA', 'PH'], release_notes: 'First release.', translations: {} },
  } },
});
const ep = { authorizationUrl: `${URL_}/oauth/authorize`, tokenUrl: `${URL_}/oauth/token` };
// The auth block is required in the ZIP uploaded to OpenAI for review, but the Codex client (0.180) drops a server that
// carries it. Buyers get the file without it; sign-in is discovered from the server.
put(path.join(gpt, 'mcp.json'), { $schema: 'https://agent-plugins.org/schemas/1.0.0/mcp.schema.json', mcpServers: { [NAME]: { type: 'streamable-http', url: `${URL_}/mcp` } } });
const submission = path.join(dist, '.submission'); fs.cpSync(gpt, submission, { recursive: true });
put(path.join(submission, 'mcp.json'), { $schema: 'https://agent-plugins.org/schemas/1.0.0/mcp.schema.json', mcpServers: { [NAME]: { type: 'streamable-http', url: `${URL_}/mcp`, extensions: { 'com.openai': { auth: { type: 'oauth', ...ep, client: { mode: 'cimd' }, resource: `${URL_}/mcp`, defaultScopes: ['studio.read', 'studio.write', 'studio.render'] } } } } } });
put(path.join(dist, 'chatgpt-marketplace/.agents/plugins/marketplace.json'), { name: `${NAME}-store`, interface: { displayName: BRAND }, plugins: [{ name: NAME, source: { source: 'local', path: `./plugins/${NAME}` }, policy: { installation: 'AVAILABLE', authentication: 'ON_INSTALL' }, category: 'Productivity' }] });

// ---- Claude: plugin for claude.ai, Cowork and Claude Code, plus single-skill ZIPs
const cl = path.join(dist, 'claude-marketplace/plugins', NAME); skills(path.join(cl, 'skills'));
put(path.join(cl, '.claude-plugin/plugin.json'), { name: NAME, displayName: BRAND, version: VERSION, description: DESC, author, homepage: URL_, license: 'LicenseRef-Proprietary', keywords });
put(path.join(cl, '.mcp.json'), { mcpServers: { [NAME]: { type: 'http', url: `${URL_}/mcp` } } });
put(path.join(dist, 'claude-marketplace/.claude-plugin/marketplace.json'), { name: `${NAME}-store`, description: `${BRAND} for Claude`, owner: { name: DEV }, plugins: [{ name: NAME, source: `./plugins/${NAME}`, description: DESC }] });

const license = `${BRAND} buyer package\n\nLicensed, not sold, to the holder of a ${BRAND} account for use with that account.\nYou may install it in your own ChatGPT and Claude accounts. You may not resell,\nsublicense or redistribute it. Videos you make are yours.\nA list of third-party components is available from support.\n`;
for (const d of [gpt, submission, cl]) put(path.join(d, 'LICENSE.txt'), license);

// ---- ZIPs and the folder a buyer receives
const buyer = path.join(dist, 'buyer-download'); fs.mkdirSync(path.join(buyer, 'claude-single-skills'), { recursive: true });
zipFolder(gpt, path.join(buyer, `${NAME}-chatgpt-plugin.zip`)); zipFolder(cl, path.join(buyer, `${NAME}-claude-plugin.zip`));
for (const s of fs.readdirSync(path.join(cl, 'skills'))) zipFolder(path.join(cl, 'skills', s), path.join(buyer, 'claude-single-skills', `${s}.zip`), s);
fs.mkdirSync(path.join(dist, 'openai-submission')); zipFolder(submission, path.join(dist, 'openai-submission', `${NAME}-openai-submission.zip`)); fs.rmSync(submission, { recursive: true });
put(path.join(buyer, 'INSTALL.md'), fill(fs.readFileSync(path.join(here, 'INSTALL.md'), 'utf8'))); put(path.join(buyer, 'LICENSE.txt'), license);
console.log(`Built for ${URL_} in ${path.relative(process.cwd(), dist) || dist}`); if (URL_ === PLACEHOLDER) console.warn('NOTE: this build uses the placeholder address. Rebuild with --url before giving it to buyers.');
