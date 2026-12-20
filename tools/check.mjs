// Headless-Chrome checks for the invitation.
//   node check.mjs [check names...] [--desktop] [--viewport=WxH]
// Serves the site from the folder above this one, drives the installed Chrome (WebGL through SwiftShader), and
// prints PASS / FAIL per check. Screenshots go to tools/shots/<W>x<H>/. Exit code 1 if anything fails.
// YouTube and Google Maps are blocked, as some in-app browsers do, so nothing may depend on them.
import http from 'node:http';
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import puppeteer from 'puppeteer-core';

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const CHROME = 'C:/Program Files/Google/Chrome/Application/chrome.exe';
const argv = process.argv.slice(2);
const wanted = argv.filter((a) => !a.startsWith('--'));
const flag = (name) => argv.find((a) => a === `--${name}` || a.startsWith(`--${name}=`));

export const PHONE = { width: 390, height: 844, deviceScaleFactor: 1, isMobile: true, hasTouch: true };
export const DESKTOP = { width: 1440, height: 900, deviceScaleFactor: 1, isMobile: false, hasTouch: false };
export function viewport(w, h) {
  const touch = w < 900 || h > w;
  return { width: w, height: h, deviceScaleFactor: 1, isMobile: touch, hasTouch: touch };
}
let VIEW = flag('desktop') ? DESKTOP : PHONE;
if (flag('viewport')) {
  const [w, h] = flag('viewport').split('=')[1].split('x').map(Number);
  VIEW = viewport(w, h);
}

/* ---------------- static server ---------------- */

const TYPES = {
  '.html': 'text/html; charset=utf-8', '.js': 'text/javascript; charset=utf-8', '.css': 'text/css; charset=utf-8',
  '.svg': 'image/svg+xml', '.jpg': 'image/jpeg', '.png': 'image/png', '.json': 'application/json', '.woff2': 'font/woff2',
};
const server = http.createServer((req, res) => {
  const url = new URL(req.url, 'http://x');
  let file = path.join(ROOT, decodeURIComponent(url.pathname));
  if (!file.startsWith(ROOT)) { res.writeHead(403).end(); return; }
  if (fs.existsSync(file) && fs.statSync(file).isDirectory()) file = path.join(file, 'index.html');
  if (!fs.existsSync(file)) { res.writeHead(404).end('not found'); return; }
  res.writeHead(200, { 'content-type': TYPES[path.extname(file)] || 'application/octet-stream', 'cache-control': 'no-store' });
  fs.createReadStream(file).pipe(res);
});
await new Promise((r) => server.listen(0, '127.0.0.1', r));
const BASE = `http://127.0.0.1:${server.address().port}`;

/* ---------------- browser helpers ---------------- */

const BLOCK = /youtube\.com|youtube-nocookie\.com|ytimg\.com|google\.com\/maps|maps\.google\.com|maps\.gstatic\.com/;
const browser = await puppeteer.launch({
  executablePath: CHROME,
  headless: true,
  args: ['--use-angle=swiftshader', '--enable-unsafe-swiftshader', '--ignore-gpu-blocklist', '--mute-audio', '--no-first-run'],
});
const pages = [];

export async function newPage({ view = VIEW, reduced = false } = {}) {
  const page = await browser.newPage();
  pages.push(page);
  page.view = view;
  await page.setViewport(view);
  if (reduced) await page.emulateMediaFeatures([{ name: 'prefers-reduced-motion', value: 'reduce' }]);
  await page.setRequestInterception(true);
  page.on('request', (r) => (BLOCK.test(r.url()) ? r.abort('blockedbyclient') : r.continue()));
  page.errors = [];
  page.on('pageerror', (e) => page.errors.push(`pageerror: ${e.message}`));
  page.on('console', (m) => {
    // failed loads are reported through 'response' below, so blocked third parties don't count as errors
    if (m.type() === 'error' && !/Failed to load resource/.test(m.text())) page.errors.push(`console: ${m.text()}`);
  });
  page.on('response', (r) => {
    if (r.url().startsWith(BASE) && r.status() >= 400) page.errors.push(`HTTP ${r.status()} ${r.url().slice(BASE.length)}`);
  });
  return page;
}

// Load a page and wait until the loader has gone.
export async function openPage(query = '/', opts = {}) {
  const page = await newPage(opts);
  await page.goto(BASE + query, { waitUntil: 'load', timeout: 60000 });
  await page.waitForFunction(() => !document.body.classList.contains('is-loading'), { timeout: 180000, polling: 250 });
  await page.waitForFunction(() => window.__invite || document.body.classList.contains('flat'), { timeout: 60000, polling: 200 });
  return page;
}

export const sleep = (ms) => new Promise((r) => setTimeout(r, ms));
export const frames = (page, n = 2) => page.evaluate((n) => new Promise((r) => {
  const f = () => (--n > 0 ? requestAnimationFrame(f) : r());
  requestAnimationFrame(f);
}), n);

// Move to station i and wait until the camera has settled there.
export async function arrive(page, i) {
  await page.waitForFunction(() => window.__invite?.state.phase === 'journey', { timeout: 60000, polling: 200 });
  await page.evaluate((i) => window.__invite.goTo(i), i);
  await page.waitForFunction((i) => {
    const s = window.__invite.state;
    return s.p === s.target && s.target === 1 + 2 * i;
  }, { timeout: 120000, polling: 100 }, i);
  await frames(page, 3);
}

// Draw calls and triangles of the last WebGL frame.
export async function budget(page) {
  await frames(page, 2);
  return page.evaluate(() => {
    const r = window.__invite.renderer.info.render;
    return { calls: r.calls, triangles: r.triangles };
  });
}

export async function shot(page, name) {
  const dir = path.join(ROOT, 'tools', 'shots', `${page.view.width}x${page.view.height}`);
  fs.mkdirSync(dir, { recursive: true });
  const file = path.join(dir, `${name}.png`);
  await page.screenshot({ path: file });
  return file;
}

// Tap on touch screens, click elsewhere: an emulated phone does not turn mouse clicks into taps.
export const press = (page, sel) => (page.view.hasTouch ? page.tap(sel) : page.click(sel));

export function expect(cond, msg) { if (!cond) throw new Error(msg); }
const noErrors = (page) => expect(page.errors.length === 0, page.errors.slice(0, 4).join(' | '));

/* ---------------- checks ---------------- */

const CHECKS = {
  async 'no-errors'() {
    const page = await openPage('/');
    await sleep(2000);
    noErrors(page);
  },

  async wording() {
    const page = await openPage('/?flat');
    const r = await page.evaluate(async () => ({
      title: document.title,
      og: document.querySelector('meta[property="og:title"]')?.content,
      hero: [...document.querySelectorAll('.hero-names > span')].map((s) => s.textContent.trim()),
      persons: [...document.querySelectorAll('.st-invite .person')].map((s) => s.textContent.trim()),
      parents: [...document.querySelectorAll('.st-invite .parents:not(.memory-names)')].map((s) => s.textContent.trim()),
      html: document.documentElement.outerHTML,
      cards: await (await fetch('/js/cards.js')).text(),
    }));
    const want = 'Mehfil-e-Mangni of Rumaisa Ali';
    expect(r.title === want, `title is "${r.title}"`);
    expect(r.og === want, `og:title is "${r.og}"`);
    expect(JSON.stringify(r.hero) === JSON.stringify(['Rumaisa Ali', '&', 'Mohammed Owaisuddin']), `welcome names ${JSON.stringify(r.hero)}`);
    expect(JSON.stringify(r.persons) === JSON.stringify(['Rumaisa Ali', 'Mohammed Owaisuddin']), `card names ${JSON.stringify(r.persons)}`);
    expect(r.parents[0]?.includes('Daughter of Mr. & Mrs. Mohammed Asif Ali'), `first parents line "${r.parents[0]}"`);
    expect(r.parents.at(-1)?.includes('Son of Mr. & Mrs. Mohammed Nazeeruddin'), `last parents line "${r.parents.at(-1)}"`);
    for (const bad of ['Danishuddin', 'Ruknuddin', '86886', 'of Mohammed Owaisuddin']) {
      expect(!r.html.includes(bad), `page still says "${bad}"`);
      expect(!r.cards.includes(bad), `js/cards.js still says "${bad}"`);
    }
  },

  async placeholders() {
    const page = await openPage('/?flat');
    const list = await page.evaluate(() => [...document.querySelectorAll('[data-todo]')]
      .map((el) => `${el.dataset.todo}: "${el.textContent.replace(/\s+/g, ' ').trim()}"`));
    console.log(list.length ? `  still to fill in:\n    ${list.join('\n    ')}` : '  no placeholders left');
  },

  async flora() {
    const page = await openPage('/?flat');
    const r = await page.evaluate(async () => {
      const THREE = await import('three');
      const F = await import('/js/flora.js');
      const tri = (g) => (g.index ? g.index.count : g.attributes.position.count) / 3;
      const scene = new THREE.Scene();
      scene.add(new THREE.HemisphereLight('#ffffff', '#887766', 2));
      const field = new F.FlowerField({ scene, quality: 'low', maxRoses: 400, maxLeaves: 400 });
      for (let i = 0; i < 3; i++) {
        field.addBouquet(new THREE.Vector3(i - 1, 0.5, 0), { radius: 0.3, count: 30, palette: [F.PALETTE.blush, F.PALETTE.peach], seed: i + 1 });
      }
      const curve = new THREE.CatmullRomCurve3([new THREE.Vector3(-2, 1.5, 0), new THREE.Vector3(0, 2.2, 0), new THREE.Vector3(2, 1.5, 0)]);
      field.addGarland(curve, { count: 40, thickness: 0.2, palette: [F.PALETTE.ivory, F.PALETTE.apricot], seed: 9 });
      field.finish();
      const canvas = document.createElement('canvas');
      canvas.width = canvas.height = 256;
      const renderer = new THREE.WebGLRenderer({ canvas });
      const cam = new THREE.PerspectiveCamera(50, 1, 0.1, 100);
      cam.position.set(0, 1.2, 6); cam.lookAt(0, 1.2, 0);
      renderer.render(scene, cam);
      const out = {
        low: tri(F.roseGeometry('low')), high: tri(F.roseGeometry('high')), leaf: tri(F.leafGeometry()),
        calls: renderer.info.render.calls, roses: field.roseMesh.count, leaves: field.leafMesh.count,
      };
      renderer.dispose();
      return out;
    });
    console.log(`  rose triangles low ${r.low}, high ${r.high}; leaf ${r.leaf}; ${r.roses} roses, ${r.leaves} leaves in ${r.calls} draw calls`);
    expect(r.low <= 140, `low rose has ${r.low} triangles`);
    expect(r.high <= 360, `high rose has ${r.high} triangles`);
    expect(r.leaf <= 16, `leaf has ${r.leaf} triangles`);
    expect(r.roses === 3 * 30 + 40, `${r.roses} roses placed, expected 130`);
    expect(r.leaves > 0, 'no leaves placed');
    expect(r.calls === 2, `${r.calls} draw calls`);
    noErrors(page);
  },

  async room() {
    const page = await openPage('/?s=hero', { reduced: true });
    await frames(page, 3);
    const r = await page.evaluate(() => ({ door: window.__invite.world?.room?.doorOpen, phase: window.__invite.state.phase }));
    expect(r.door === 0, `doors at the welcome should be shut, doorOpen = ${r.door}`);
    await sleep(2500); // the names and flowers bloom in over a second or two
    await shot(page, 'station-hero');
    noErrors(page);
  },

  async budget() {
    const page = await openPage('/?s=hero', { reduced: true });
    // station order comes from main.js: the 3D renderer reorders the sections in the page
    const keys = await page.evaluate(() => window.__invite.stations.map((s) => s.key));
    const over = [];
    for (let i = 0; i < keys.length; i++) {
      await arrive(page, i);
      const b = await budget(page);
      console.log(`  ${keys[i].padEnd(10)} ${String(b.calls).padStart(3)} calls ${String(b.triangles).padStart(7)} triangles`);
      if (b.calls > 40 || b.triangles > 300000) over.push(`${keys[i]} ${b.calls}/${b.triangles}`);
    }
    expect(!over.length, `over budget (40 calls / 300k triangles): ${over.join(', ')}`);
    noErrors(page);
  },

  async gate() {
    const page = await openPage('/');
    const r = await page.evaluate(() => {
      const cs = getComputedStyle(document.getElementById('gate'));
      return {
        phase: window.__invite.state.phase, opened: window.__invite.gate?.opened,
        sx: parseFloat(cs.getPropertyValue('--sx')), sy: parseFloat(cs.getPropertyValue('--sy')), sr: parseFloat(cs.getPropertyValue('--sr')),
      };
    });
    expect(r.phase === 'sealed', `phase is ${r.phase}`);
    expect(r.opened === false, `gate.opened is ${r.opened}`);
    const v = page.view;
    expect(r.sx > 0 && r.sx < v.width && r.sy > 0 && r.sy < v.height, `medallion hint at ${r.sx},${r.sy} is off screen`);
    expect(r.sr >= 14, `medallion is only ${r.sr}px across its radius`);
    await sleep(1000);
    await shot(page, 'gate');
    noErrors(page);
  },

  async opening() {
    const page = await openPage('/');
    await press(page, '#open-btn');
    const t0 = Date.now();
    for (const [ms, name] of [[500, 'opening-1'], [1500, 'opening-2'], [3000, 'opening-3']]) {
      await sleep(Math.max(0, ms - (Date.now() - t0)));
      await shot(page, name);
    }
    // headless Chrome draws 2–3 frames a second here, and screenshots slow it further, so allow plenty of time
    await page.waitForFunction(() => window.__invite.state.phase === 'journey' && window.__invite.gate.opened, { timeout: 90000, polling: 200 });
    await sleep(2500);
    await shot(page, 'opening-4');
    noErrors(page);
  },

  async 'double-open'() {
    const page = await openPage('/');
    await page.evaluate(() => {
      window.__openings = 0;
      let was = false;
      new MutationObserver(() => {
        const now = document.body.classList.contains('opening');
        if (now && !was) window.__openings++;
        was = now;
      }).observe(document.body, { attributes: true, attributeFilter: ['class'] });
    });
    await press(page, '#open-btn');
    await sleep(100);
    await page.evaluate(() => document.getElementById('open-btn').click());
    await page.evaluate(() => dispatchEvent(new WheelEvent('wheel', { deltaY: 120, cancelable: true })));
    await page.waitForFunction(() => window.__invite.state.phase === 'journey', { timeout: 90000, polling: 100 });
    await sleep(1500);
    const r = await page.evaluate(() => ({ n: window.__openings, target: window.__invite.state.target }));
    expect(r.n === 1, `the opening ran ${r.n} times`);
    expect(r.target === 1, `the extra input moved the camera on to target ${r.target}`);
    noErrors(page);
  },

  async replay() {
    const page = await openPage('/?s=final', { reduced: true });
    await sleep(500);
    await Promise.all([
      page.waitForNavigation({ timeout: 60000 }),
      page.evaluate(() => document.getElementById('replay-btn').click()),
    ]);
    await page.waitForFunction(() => !document.body.classList.contains('is-loading') && window.__invite, { timeout: 180000, polling: 250 });
    const phase = await page.evaluate(() => window.__invite.state.phase);
    expect(phase === 'sealed', `after "Start again" the phase is ${phase}`);
    noErrors(page);
  },

  async passage() {
    const page = await openPage('/?s=hero');
    // the route itself, sampled finely: through the doorway, between the chairs, never through a wall
    const r = await page.evaluate(async () => {
      const { LAYOUT } = await import('/js/layout.js');
      const pts = [];
      for (let p = 1; p <= 3.0001; p += 0.002) pts.push(window.__invite.pathAt(p).toArray());
      return { pts, doors: LAYOUT.doors, room: LAYOUT.room };
    });
    const bad = [];
    for (const [x, y, z] of r.pts) {
      if (Math.abs(z - r.doors.z) < 0.5 && (Math.abs(x) > 1.0 || y < 0.5 || y > r.doors.springY + 0.6)) bad.push(`doorway ${x.toFixed(2)},${y.toFixed(2)},${z.toFixed(2)}`);
      if (z > r.doors.z && z < 0 && (Math.abs(x) > r.room.halfW - 0.5 || y > r.room.height - 0.5 || y < 0.5)) bad.push(`room wall ${x.toFixed(2)},${y.toFixed(2)},${z.toFixed(2)}`);
      if (z > -6.1 && z < -4.9 && Math.abs(x) > 0.3 && y < 2.0) bad.push(`chairs ${x.toFixed(2)},${y.toFixed(2)},${z.toFixed(2)}`);
    }
    expect(r.pts.some(([, , z]) => z < r.doors.z - 1), 'the route never goes out through the doors');
    const clouds = await page.evaluate(() => window.__invite.world.clouds?.puffs ?? 0);
    expect(clouds >= 100, `only ${clouds} cloud puffs in the sky`);
    expect(!bad.length, `route clips: ${bad.slice(0, 3).join('; ')}`);
    // then fly it for real, stopping on the way for pictures
    for (const [k, p] of [[1, 1.45], [2, 1.75], [3, 2.1], [4, 2.5]]) {
      await page.evaluate((p) => { window.__invite.state.target = p; }, p);
      await page.waitForFunction((p) => window.__invite.state.p === p, { timeout: 120000, polling: 100 }, p);
      await frames(page, 2);
      await shot(page, `passage-${k}`);
    }
    await arrive(page, 1);
    const door = await page.evaluate(() => window.__invite.world.room.doorOpen);
    expect(door === 1, `doors not fully open after passing through, doorOpen = ${door}`);
    noErrors(page);
  },

  async 'passage-back'() {
    const page = await openPage('/?s=invite');
    await arrive(page, 0);
    const door = await page.evaluate(() => window.__invite.world.room.doorOpen);
    expect(door === 0, `doors still open back at the welcome, doorOpen = ${door}`);
    await sleep(2500);
    await shot(page, 'passage-back');
    noErrors(page);
  },

  async flat() {
    const page = await openPage('/?flat');
    const heights = await page.evaluate(() => [...document.querySelectorAll('.station')].map((s) => s.offsetHeight));
    expect(await page.evaluate(() => document.body.classList.contains('flat')), 'body is not .flat');
    expect(heights.length === 7 && heights.every((h) => h > 0), `station heights ${heights}`);
    await press(page, '#open-btn');
    await sleep(300);
    expect(await page.evaluate(() => document.body.classList.contains('opened')), 'tapping the gate did not open it');
    await shot(page, 'flat');
    noErrors(page);
  },
};

/* ---------------- runner ---------------- */

const names = wanted.length ? wanted : Object.keys(CHECKS);
let failed = 0;
console.log(`viewport ${VIEW.width}x${VIEW.height}${VIEW.hasTouch ? ' touch' : ''}`);
for (const name of names) {
  const t0 = Date.now();
  try {
    if (!CHECKS[name]) throw new Error('no such check');
    await CHECKS[name]();
    console.log(`PASS ${name} (${((Date.now() - t0) / 1000).toFixed(1)}s)`);
  } catch (e) {
    failed++;
    console.log(`FAIL ${name}: ${e.message.split('\n')[0]}`);
  }
  for (const p of pages.splice(0)) await p.close().catch(() => {});
}
await browser.close();
server.close();
console.log(failed ? `${failed} failed` : 'all passed');
process.exit(failed ? 1 : 0);
