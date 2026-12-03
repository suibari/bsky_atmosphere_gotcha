// OGP 画像（static/og.png, 1200×630）を作る。カタログの上位カードを 3 枚並べる
// 使い方: node scripts/og/render.mjs   （playwright が必要。CHROME_PATH で実行ファイルを指定できる）
import { readFile, writeFile } from 'node:fs/promises';
import { dirname, resolve } from 'node:path';
import { fileURLToPath, pathToFileURL } from 'node:url';

const here = dirname(fileURLToPath(import.meta.url));
const root = resolve(here, '../..');
const { chromium } = await import(process.env.PLAYWRIGHT_PATH ? pathToFileURL(process.env.PLAYWRIGHT_PATH).href : 'playwright');

const { apps } = JSON.parse(await readFile(resolve(root, 'static/data/apps.json'), 'utf8'));
// アイコンが仮の画像のアプリなど、見栄えのしないものは外す
const SKIP = new Set(['Bluesky', 'Taproot']);
const top = (r) => apps.filter((a) => a.rarity === r && a.icon && a.name.length <= 12 && !SKIP.has(a.name))[0];
const fmt = (n) => new Intl.NumberFormat('ja-JP', { notation: n >= 10000 ? 'compact' : 'standard', maximumFractionDigits: 1 }).format(n);
const picks = [top('SR'), top('SSR'), top('ATR')];

let html = await readFile(resolve(here, 'og.html'), 'utf8');
html = html.replace('__COUNT__', String(apps.length));
picks.forEach((a, i) => {
	html = html.replace(`__N${i + 1}__`, a.name).replace(`__I${i + 1}__`, a.icon).replace(`__U${i + 1}__`, fmt(a.users));
});
const tmp = resolve(here, '.og.tmp.html');
await writeFile(tmp, html);

const browser = await chromium.launch(process.env.CHROME_PATH ? { executablePath: process.env.CHROME_PATH } : {});
const page = await browser.newPage({ viewport: { width: 1200, height: 630 } });
await page.goto(pathToFileURL(tmp).href, { waitUntil: 'networkidle' });
await page.evaluate(() => document.fonts.ready);
await page.screenshot({ path: resolve(root, 'static/og.png') });
await browser.close();
console.log('wrote static/og.png', picks.map((a) => `${a.rarity} ${a.name}`).join(', '));
