// Drives one headless Chromium page that draws frames with our own scene code.
import { chromium } from 'playwright-core';
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const here = path.dirname(fileURLToPath(import.meta.url));
const three = path.resolve(here, '../../node_modules/three');
const fonts = path.resolve(here, '../../assets/fonts');
const face = (f, file, range) => `@font-face{font-family:${f};src:url(/fonts/${file}) format("woff2");unicode-range:${range}}`;
const LAT = 'U+0000-00FF,U+0131,U+0152-0153,U+02BB-02DC,U+2000-206F,U+20AC,U+2122', EXT = 'U+0100-02BA,U+1E00-1E9F,U+1EF2-1EFF,U+2020,U+20A0-20AB';
const html = `<!doctype html><meta charset=utf-8><style>${face('Lilita', 'lilita-one-latin-400-normal.woff2', LAT)}${face('Lilita', 'lilita-one-latin-ext-400-normal.woff2', EXT)}${face('Barlow', 'barlow-condensed-latin-700-normal.woff2', LAT)}${face('Barlow', 'barlow-condensed-latin-ext-700-normal.woff2', EXT)}${face('Baloo', 'baloo-2-devanagari-700-normal.woff2', 'U+0900-097F,U+1CD0-1CF9,U+200C-200D,U+20B9,U+A830-A8FF')}</style><script type=importmap>{"imports":{"three":"/three/build/three.module.js","three/addons/":"/three/examples/jsm/"}}</script><script type=module src=/page/engine.js></script>`;

const exe = () => process.env.CHROMIUM_PATH || (fs.existsSync('/opt/pw-browsers/chromium') ? '/opt/pw-browsers/chromium' : '/usr/bin/chromium');

export async function openRenderer() {
  const browser = await chromium.launch({ executablePath: exe(), args: ['--use-angle=swiftshader', '--enable-unsafe-swiftshader', '--disable-dev-shm-usage'] });
  const context = await browser.newContext({ viewport: { width: 64, height: 64 } });
  // The page can only ever load our own files: everything else is refused.
  await context.route('**/*', (r) => {
    const u = new URL(r.request().url());
    if (u.hostname !== 'render.invalid') return r.abort();
    if (u.pathname === '/') return r.fulfill({ contentType: 'text/html', body: html });
    const [root, rel] = u.pathname.startsWith('/three/') ? [three, u.pathname.slice(7)] : u.pathname.startsWith('/fonts/') ? [fonts, u.pathname.slice(7)] : [path.join(here, 'page'), u.pathname.replace(/^\/page\//, '')];
    const file = path.resolve(root, rel);
    if (!file.startsWith(root + path.sep) || !fs.existsSync(file)) return r.fulfill({ status: 404, body: '' });
    return r.fulfill({ contentType: file.endsWith('.js') ? 'text/javascript' : 'font/woff2', body: fs.readFileSync(file) });
  });
  const page = await context.newPage();
  const errors = [];
  page.on('pageerror', (e) => errors.push(e.message));
  await page.goto('http://render.invalid/');
  await page.waitForFunction(() => window.renderFrame, null, { timeout: 30000 }).catch(() => { throw new Error(`Renderer failed to start: ${errors.join('; ') || 'unknown error'}`); });
  return {
    load: (job) => page.evaluate((j) => window.loadScene(j), job),
    frame: async (i, type, q) => Buffer.from(await page.evaluate(([a, b, c]) => window.renderFrame(a, b, c), [i, type, q]), 'base64'),
    close: () => browser.close(),
  };
}
