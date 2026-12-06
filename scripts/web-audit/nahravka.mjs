#!/usr/bin/env node
/**
 * Záznam z aplikace Vividbooks pro web: snímek (PNG/JPG) nebo smyčka (MP4 + náhled JPG).
 * Agent si tak sám pořídí skutečné záběry aplikace místo zástupných obrázků.
 *
 *   node scripts/web-audit/nahravka.mjs scenar.json
 *
 * Scénář (JSON):
 * {
 *   "url": "https://nove.vividbooks.com/…",
 *   "out": "public/videa/matematika-1-minihra",   // bez přípony; vznikne .mp4 + .jpg (nebo jen .jpg u snímku)
 *   "mode": "video" | "snimek",
 *   "viewport": [1280, 800],
 *   "login": true,                // použít přihlášený profil (PROFIL nebo ~/Dev/vividbooks-video/scratch/profil)
 *   "crop": "css selektor",       // volitelně oříznout na prvek (např. plátno nástěnky)
 *   "maxSec": 12,                 // délka smyčky
 *   "scale": 2,                   // jen snímek: hustota pixelů (ostřejší text), výchozí 1 s profilem / 2 bez
 *   "steps": [                    // kroky před/během záznamu
 *     { "wait": 1500 },
 *     { "click": "text=Řešení" }, // Playwright selektor (text=…, css, role=button[name="…"])
 *     { "clickAt": [640, 400] },
 *     { "hover": "css" },
 *     { "scroll": 600 },
 *     { "type": ["css", "text"] },
 *     { "key": "ArrowRight" },
 *     { "eval": "@schovat-rusive" },  // JS bez kliku (pojmenované skripty v "skripty")
 *     { "click_if": "text=Rozumím" },  // klikne, jen když prvek je vidět
 *     { "evalClick": "(() => { …; return [x, y]; })()" },  // správná odpověď spočítaná na stránce
 *     { "start": true }           // od tohoto kroku se nahrává (výchozí: od začátku)
 *   ]
 * }
 *
 * Pravidla: nikdy se nepřihlašuje sám (profil vytváří Vítek), nic neukládá ani neodesílá v aplikaci,
 * neklikne na Smazat/Odeslat/Uložit. Výstup ukaž Vítkovi, než ho dáš na web.
 */
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { execFileSync } from 'node:child_process';
import { createRequire } from 'node:module';

const scenarioPath = process.argv[2];
if (!scenarioPath) {
  console.error('Použití: node scripts/web-audit/nahravka.mjs scenar.json');
  process.exit(1);
}
const sc = JSON.parse(fs.readFileSync(scenarioPath, 'utf8'));
const [W, H] = sc.viewport || [1280, 800];
const MODE = sc.mode || 'video';
const out = path.resolve(sc.out);
fs.mkdirSync(path.dirname(out), { recursive: true });

function loadPlaywright() {
  const dev = path.join(os.homedir(), 'Dev');
  const cands = [process.env.PLAYWRIGHT_MODULE, path.join(dev, 'vividbooks-video/node_modules/playwright')];
  for (const d of fs.existsSync(dev) ? fs.readdirSync(dev) : []) cands.push(path.join(dev, d, 'node_modules/playwright'));
  for (const c of cands.filter(Boolean)) if (fs.existsSync(path.join(c, 'package.json'))) return createRequire(import.meta.url)(c);
  throw new Error('Playwright nenalezen — nastav PLAYWRIGHT_MODULE.');
}
const { chromium } = loadPlaywright();

const FORBIDDEN = /smazat|odstranit|odeslat|uložit|zaplatit|objednat|koupit/i;
const ctxStart = Date.now();
const recDir = fs.mkdtempSync(path.join(os.tmpdir(), 'nahravka-rec-'));
const recordVideo = MODE === 'video' ? { dir: recDir, size: { width: W, height: H } } : undefined;
let ctx;
if (sc.login) {
  const profil = process.env.PROFIL || path.join(os.homedir(), 'Dev/vividbooks-video/scratch/profil');
  if (!fs.existsSync(profil)) throw new Error(`Přihlášený profil ${profil} neexistuje — požádej Vítka o přihlášení (vividbooks-video/scratch/login.mjs).`);
  ctx = await chromium.launchPersistentContext(profil, {
    headless: true, channel: 'chrome', viewport: { width: W, height: H }, deviceScaleFactor: MODE === 'video' ? 1 : (sc.scale || 1), ...(recordVideo ? { recordVideo } : {}),
  });
} else {
  const browser = await chromium.launch({ channel: 'chrome' }).catch(() => chromium.launch());
  ctx = await browser.newContext({ viewport: { width: W, height: H }, deviceScaleFactor: MODE === 'video' ? 1 : 2, locale: 'cs-CZ', ...(recordVideo ? { recordVideo } : {}) });
}
const page = ctx.pages()[0] || (await ctx.newPage());
await page.goto(sc.url, { waitUntil: 'networkidle', timeout: 60000 }).catch(() => {});
await page.getByRole('button', { name: /Pouze nezbytné|Odmítnout/ }).click({ timeout: 1500 }).catch(() => {});
await page.waitForTimeout(1500);

// Playwright nahrává celou relaci (recordVideo); začátek smyčky = čas kroku {start}, jinak po načtení.
const pageStart = Date.now();
let recFrom = null;
let recStartWall = null;
const startRec = async () => { if (recFrom == null) { recFrom = (Date.now() - pageStart) / 1000; recStartWall = Date.now(); } };
const cdp = true;
// pojmenované skripty: "evalClick": "@jmeno" → sc.skripty.jmeno
const pick = (v) => (v && String(v).startsWith('@') ? sc.skripty?.[String(v).slice(1)] : v);
const steps = (sc.steps || []).map((st) => ({ ...st, ...(st.evalClick ? { evalClick: pick(st.evalClick) } : {}), ...(st.eval ? { eval: pick(st.eval) } : {}) }));
if (!steps.some((s) => s.start)) await startRec();

const t0 = Date.now();
for (const s of steps) {
  if (MODE === 'video' && sc.maxSec && recFrom != null && (Date.now() - pageStart) / 1000 - recFrom > sc.maxSec) break;
  if (s.start) await startRec();
  if (s.wait) await page.waitForTimeout(s.wait);
  if (s.click) {
    if (FORBIDDEN.test(s.click)) throw new Error(`Zakázaný klik: ${s.click}`);
    const loc = page.locator(s.click).first();
    const b = await loc.boundingBox().catch(() => null);
    if (b) await page.mouse.move(b.x + b.width / 2, b.y + b.height / 2, { steps: 20 });
    await loc.click({ timeout: 15000 });
  }
  // eval: JS na stránce bez kliknutí (např. schovat upozornění, která do záběru nepatří)
  if (s.eval) await page.evaluate(s.eval).catch(() => {});
  if (s.click_if) { const l = page.locator(s.click_if).first(); if (await l.isVisible().catch(() => false)) await l.click().catch(() => {}); }
  // evalClick: JS na stránce vrátí [x, y] (např. přečte zadání hry a najde správnou odpověď)
  if (s.evalClick) {
    const xy = await page.evaluate(s.evalClick).catch(() => null);
    if (Array.isArray(xy)) { await page.mouse.move(xy[0], xy[1], { steps: 20 }); await page.waitForTimeout(250); await page.mouse.click(xy[0], xy[1]); }
  }
  if (s.clickAt) { await page.mouse.move(s.clickAt[0], s.clickAt[1], { steps: 20 }); await page.mouse.click(s.clickAt[0], s.clickAt[1]); }
  if (s.hover) await page.locator(s.hover).first().hover({ timeout: 15000 });
  if (s.scroll) await page.mouse.wheel(0, s.scroll);
  if (s.type) await page.locator(s.type[0]).first().fill(s.type[1]);
  if (s.key) await page.keyboard.press(s.key);
  if (s.drag) { const [x1, y1, x2, y2] = s.drag; await page.mouse.move(x1, y1); await page.mouse.down(); await page.mouse.move(x2, y2, { steps: 30 }); await page.mouse.up(); }
}

// oříznutí na prvek
let clip = null;
if (sc.crop) {
  const b = await page.locator(sc.crop).first().boundingBox().catch(() => null);
  if (b) clip = { x: Math.max(0, b.x), y: Math.max(0, b.y), width: Math.min(W, b.width), height: Math.min(H, b.height) };
}

if (MODE === 'snimek') {
  await page.screenshot({ path: `${out}.jpg`, type: 'jpeg', quality: 88, ...(clip ? { clip } : {}) });
  console.log(`snímek → ${out}.jpg`);
} else {
  const rest = (sc.maxSec || 8) * 1000 - (Date.now() - pageStart - (recFrom ?? 0) * 1000);
  if (rest > 0) await page.waitForTimeout(rest);
  const video = page.video();
  const endWall = Date.now();
  await ctx.close();
  const raw = await video.path();
  // délka surového záznamu → začátek smyčky počítáme od konce (spolehlivější než od startu prohlížeče)
  const rawDur = Number(execFileSync('ffprobe', ['-v', 'error', '-show_entries', 'format=duration', '-of', 'csv=p=0', raw]).toString().trim());
  const dur = Math.max(1, (endWall - (recStartWall ?? pageStart)) / 1000);
  const offset = Math.max(0, rawDur - dur);
  const crop = clip ? `,crop=${Math.round(clip.width)}:${Math.round(clip.height)}:${Math.round(clip.x)}:${Math.round(clip.y)}` : '';
  execFileSync('ffmpeg', ['-y', '-loglevel', 'error', '-i', raw, '-ss', offset.toFixed(2), '-t', dur.toFixed(2),
    '-vf', `fps=30${crop}`, '-c:v', 'libx264', '-pix_fmt', 'yuv420p', '-crf', '24', '-preset', 'slow', '-movflags', '+faststart', '-an', `${out}.mp4`]);
  execFileSync('ffmpeg', ['-y', '-loglevel', 'error', '-i', `${out}.mp4`, '-frames:v', '1', '-q:v', '3', `${out}.jpg`]);
  const mb = (fs.statSync(`${out}.mp4`).size / 1e6).toFixed(1);
  console.log(`video → ${out}.mp4 (${mb} MB, ${dur.toFixed(1)} s) + náhled ${out}.jpg`);
  process.exit(0);
}
await ctx.close();
