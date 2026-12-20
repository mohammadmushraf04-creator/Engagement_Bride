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
  // At a frame or two a second (a large window in software WebGL) the page can report a card's on-screen box from
  // before the move for a moment after it: wait until the box holds still.
  const key = await page.evaluate((i) => window.__invite.stations[i].key, i);
  let last = '';
  for (let k = 0; k < 20; k++) {
    const box = await page.evaluate((key) => {
      const b = document.querySelector(`.station[data-key="${key}"]`).getBoundingClientRect();
      return [b.left, b.top, b.right, b.bottom].map(Math.round).join(',');
    }, key);
    if (box === last) break;
    last = box;
    await sleep(800);
    await frames(page, 2);
  }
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

  // the bride's own look: vellum cards in rose-wine ink with painted roses, none of the groom's gold-brown inks,
  // every line readable against its card, rosebuds for the navigation, and none of the groom's pieces left
  async look() {
    const page = await openPage('/?s=invite', { reduced: true });
    const r = await page.evaluate(() => {
      const GROOM = ['rgb(139, 106, 46)', 'rgb(122, 90, 36)', 'rgb(110, 91, 69)', 'rgb(75, 58, 40)'];
      const parse = (c) => {
        const m = c && c.match(/rgba?\(([^)]+)\)/);
        if (!m) return null;
        const [r, g, b, a = 1] = m[1].split(/[\s,/]+/).filter(Boolean).map(Number);
        return { r, g, b, a };
      };
      const lum = ({ r, g, b }) => {
        const f = (v) => { v /= 255; return v <= 0.03928 ? v / 12.92 : ((v + 0.055) / 1.055) ** 2.4; };
        return 0.2126 * f(r) + 0.7152 * f(g) + 0.0722 * f(b);
      };
      const over = (t, u) => ({ r: t.r * t.a + u.r * (1 - t.a), g: t.g * t.a + u.g * (1 - t.a), b: t.b * t.a + u.b * (1 - t.a), a: 1 });
      const contrast = (a, b) => { const [x, y] = [lum(a), lum(b)].sort((p, q) => q - p); return (x + 0.05) / (y + 0.05); };
      // the colour behind an element: the backgrounds of it and its ancestors in the card, laid over white; the
      // welcome's text stands on the 3D sign's blush board instead
      const bgOf = (el, station) => {
        let base = station.dataset.key === 'hero' ? { r: 251, g: 233, b: 229, a: 1 } : { r: 255, g: 255, b: 255, a: 1 };
        const chain = [];
        for (let e = el; e && e !== station.parentElement; e = e.parentElement) chain.unshift(e);
        for (const e of chain) { const c = parse(getComputedStyle(e).backgroundColor); if (c && c.a > 0) base = over(c, base); }
        return base;
      };
      const bad = [], low = [], missing = [];
      for (const station of document.querySelectorAll('.station')) {
        const key = station.dataset.key;
        const card = station.querySelector('.vellum');
        if (key !== 'hero' && (!card || !getComputedStyle(card).backgroundImage.includes('url('))) missing.push(key);
        if (card && GROOM.includes(getComputedStyle(card).backgroundColor)) bad.push(`${key} card background`);
        for (const el of station.querySelectorAll('*')) {
          const own = [...el.childNodes].some((n) => n.nodeType === 3 && n.textContent.trim());
          if (!own || el.closest('.visually-hidden, iframe')) continue;
          const cs = getComputedStyle(el);
          if (GROOM.includes(cs.color)) bad.push(`${key} ${el.className || el.tagName}: ${cs.color}`);
          const fg = parse(cs.color), bg = bgOf(el, station);
          const big = el.matches('h1, h2, .script-title, .person, .hero-names, .hero-names *, .hero-title, .ameen *') || parseFloat(cs.fontSize) >= 24;
          const need = big ? 3 : 4.5, got = contrast(fg, bg);
          if (got < need) low.push(`${key} "${el.textContent.trim().slice(0, 24)}" ${got.toFixed(2)} < ${need}`);
        }
      }
      return {
        bad, low, missing,
        buds: document.querySelectorAll('#beads button svg.rosebud').length,
        buttons: document.querySelectorAll('#beads button').length,
        leftovers: ['.hero-veil', '.butterfly', '.wreath', '.flower-toss', '.corners', '.arch-frame'].filter((s) => document.querySelector(s)),
        ink: getComputedStyle(document.documentElement).getPropertyValue('--rose-ink').trim().toUpperCase(),
      };
    });
    expect(!r.bad.length, `the groom's inks are still used: ${r.bad.slice(0, 4).join('; ')}`);
    expect(!r.low.length, `text too faint to read: ${r.low.slice(0, 4).join('; ')}`);
    expect(!r.missing.length, `cards without their painted roses: ${r.missing.join(', ')}`);
    expect(r.buttons > 0 && r.buds === r.buttons, `${r.buds} of ${r.buttons} navigation buttons are rosebuds`);
    expect(!r.leftovers.length, `pieces of the groom's look are left: ${r.leftovers.join(', ')}`);
    expect(r.ink === '#5C1F2E', `--rose-ink is "${r.ink}"`);
    noErrors(page);
  },

  // the grand room: royal thrones, crystal chandeliers and a marble floor, inside the phone's budget
  async grand() {
    const page = await openPage('/?s=hero', { reduced: true });
    await frames(page, 3);
    const r = await page.evaluate(() => {
      const { scene } = window.__invite;
      const named = (n) => { const out = []; scene.traverse((o) => { if (o.name === n) out.push(o); }); return out; };
      const gold = scene.getObjectByName('throne gold');
      let h = 0;
      if (gold) { gold.geometry.computeBoundingBox(); const b = gold.geometry.boundingBox; h = b.max.y - b.min.y; }
      return { thrones: named('throne').length, chandeliers: named('chandelier').length, marble: !!scene.getObjectByName('marble floor'), h };
    });
    expect(r.thrones === 2, `${r.thrones} thrones`);
    expect(r.h >= 1.6, `the thrones are only ${r.h.toFixed(2)} m tall`);
    expect(r.chandeliers >= 2, `${r.chandeliers} chandeliers`);
    expect(r.marble, 'no marble floor');
    const b = await budget(page);
    console.log(`  hero ${b.calls} calls, ${b.triangles} triangles`);
    expect(b.calls <= 40 && b.triangles <= 300000, `over budget at the welcome: ${b.calls} calls, ${b.triangles} triangles`);
    await sleep(2500);
    await shot(page, 'grand');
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
      const { scene, gate } = window.__invite;
      return {
        phase: window.__invite.state.phase, opened: gate?.opened,
        sx: parseFloat(cs.getPropertyValue('--sx')), sy: parseFloat(cs.getPropertyValue('--sy')), sr: parseFloat(cs.getPropertyValue('--sr')),
        rope: !!scene.getObjectByName('pull rope'), medallion: !!scene.getObjectByName('medallion'), hem: gate?.hemY?.(),
      };
    });
    expect(r.phase === 'sealed', `phase is ${r.phase}`);
    expect(r.opened === false, `gate.opened is ${r.opened}`);
    // the curtain hangs to the floor, and a gold rope with a tassel hangs ready to raise it
    expect(r.rope, 'no pull rope');
    expect(!r.medallion, 'the Bismillah medallion is still on the curtain');
    expect(typeof r.hem === 'number' && r.hem <= 0.35, `the curtain's hem is at ${r.hem} m, not down by the floor`);
    const v = page.view;
    expect(r.sx > 0 && r.sx < v.width && r.sy > 0 && r.sy < v.height, `the rope's hint at ${r.sx},${r.sy} is off screen`);
    expect(r.sr >= 14, `the tassel is only ${r.sr}px across its radius`);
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
    // the curtain has risen into its swags, well clear of the camera's way through the arch
    const hem = await page.evaluate(() => window.__invite.gate.hemY());
    expect(hem >= 4.8, `the curtain's hem is only ${hem.toFixed(2)} m up after opening`);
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

  async journey() {
    // every card in the garden stands on a gold easel, except the dua, which hangs in its great rose arch
    const STANDS = ['invite', 'date', 'countdown', 'venue', 'final'];
    const page = await openPage('/?s=hero', { reduced: true });
    const keys = await page.evaluate(() => window.__invite.stations.map((s) => s.key));
    const problems = [];
    // the way through the garden never brushes past anything solid (the room's part is the passage check's)
    await arrive(page, 1);
    const clips = await page.evaluate(async () => {
      const THREE = await import('three');
      const { scene, pathAt, stations } = window.__invite;
      const shown = (o) => { for (let p = o.parent; p; p = p.parent) if (!p.visible) return false; return true; };
      const solid = [];
      scene.traverse((o) => {
        if (o.isMesh && !o.material.transparent && (o.visible || o.name.startsWith('easel')) && shown(o)) solid.push(o);
      });
      const ray = new THREE.Raycaster();
      ray.far = 0.4;
      const dirs = [[1, 0, 0], [-1, 0, 0], [0, 1, 0], [0, -1, 0], [0, 0, 1], [0, 0, -1]].map((d) => new THREE.Vector3(...d));
      const out = [];
      const last = 1 + 2 * (stations.length - 1);
      for (let p = 3; p <= last + 1e-6 && out.length < 4; p += 0.02) {
        const at = pathAt(p);
        for (const d of dirs) {
          ray.set(at, d);
          const hit = ray.intersectObjects(solid, false)[0];
          if (hit) { out.push(`p ${p.toFixed(2)} (${at.toArray().map((v) => v.toFixed(1))}) near ${hit.object.name || hit.object.geometry.type}`); break; }
        }
      }
      return out;
    });
    if (clips.length) problems.push(`the camera brushes past geometry: ${clips.join('; ')}`);
    for (let i = 0; i < keys.length; i++) {
      await arrive(page, i);
      await sleep(1200); // fade-ins and blooms
      const r = await page.evaluate(async (key, mustStand) => {
        const THREE = await import('three');
        const { LAYOUT } = await import('/js/layout.js');
        const { camera, scene, stations } = window.__invite;
        const op = [...document.querySelectorAll('.station')].map((el) => ({ key: el.dataset.key, o: parseFloat(el.style.opacity || '0') }));
        const el = document.querySelector(`.station[data-key="${key}"]`);
        const st = stations.find((s) => s.key === key);
        const rect = el.getBoundingClientRect();
        // the card's plane in the scene
        const anchor = new THREE.Vector3(...st.pos);
        const normal = new THREE.Vector3(Math.sin(st.yaw), 0, Math.cos(st.yaw));
        const plane = new THREE.Plane().setFromNormalAndCoplanarPoint(normal, anchor);
        const solid = [];
        scene.traverseVisible((o) => { if (o.isMesh && !o.material.transparent && o.material.visible !== false) solid.push(o); });
        const ray = new THREE.Raycaster();
        const toPlane = (sx, sy) => {
          ray.setFromCamera(new THREE.Vector2((sx / innerWidth) * 2 - 1, -(sy / innerHeight) * 2 + 1), camera);
          const hit = new THREE.Vector3();
          return ray.ray.intersectPlane(plane, hit) ? hit : null;
        };
        // nothing solid between the camera and the card, sampled across its face
        const blocked = [];
        for (const fx of [0.12, 0.5, 0.88]) for (const fy of [0.12, 0.5, 0.88]) {
          const sx = rect.left + rect.width * fx, sy = rect.top + rect.height * fy;
          const onCard = toPlane(sx, sy);
          if (!onCard) continue;
          const d = onCard.distanceTo(camera.position);
          const hit = ray.intersectObjects(solid, false).find((h) => h.distance < d - 0.05);
          if (hit) blocked.push(`${fx},${fy} by ${hit.object.name || hit.object.geometry.type}`);
        }
        // a card with a stand rests on something solid just under its bottom edge, and there is ground beneath it
        let stands = null, ground = null;
        if (mustStand) {
          // from just inside the card's lower edge (the edge itself slants on a turned card) straight down
          const foot = toPlane(rect.left + rect.width / 2, rect.bottom - 1);
          ray.set(foot.clone().addScaledVector(normal, 0.02).add(new THREE.Vector3(0, 0.15, 0)), new THREE.Vector3(0, -1, 0));
          ray.far = 0.4;
          stands = ray.intersectObjects(solid, false).length > 0;
          ray.set(new THREE.Vector3(anchor.x, LAYOUT.garden.y + 0.6, anchor.z).addScaledVector(normal, 1.2), new THREE.Vector3(0, -1, 0));
          ray.far = 1.2;
          ground = ray.intersectObjects(solid, false).length > 0;
        }
        return { op, blocked, stands, ground };
      }, keys[i], STANDS.includes(keys[i]));
      const me = r.op.find((o) => o.key === keys[i]);
      if (me.o !== 1) problems.push(`${keys[i]} opacity ${me.o}`);
      const others = r.op.filter((o) => o.key !== keys[i] && o.o > 0.05).map((o) => o.key);
      if (others.length) problems.push(`at ${keys[i]} also showing ${others.join(',')}`);
      if (r.blocked.length) problems.push(`${keys[i]} hidden behind geometry at ${r.blocked.slice(0, 2).join('; ')}`);
      if (r.stands === false) problems.push(`${keys[i]} has nothing to stand on`);
      if (r.ground === false) problems.push(`${keys[i]} has no ground under it`);
      await shot(page, `station-${keys[i]}`);
    }
    expect(!problems.length, problems.slice(0, 4).join(' | '));
    noErrors(page);
  },

  async fit() {
    const sizes = [[390, 844], [360, 640], [375, 667], [820, 1180], [1440, 900], [1920, 1080]];
    const problems = [];
    for (const [w, h] of sizes) {
      const page = await openPage('/?s=hero', { reduced: true, view: viewport(w, h) });
      const keys = await page.evaluate(() => window.__invite.stations.map((s) => s.key));
      for (let i = 0; i < keys.length; i++) {
        await arrive(page, i);
        const r = await page.evaluate((key) => {
          const b = document.querySelector(`.station[data-key="${key}"]`).getBoundingClientRect();
          return { l: b.left, t: b.top, r: b.right, b: b.bottom };
        }, keys[i]);
        const m = 8;
        if (r.l < m || r.t < m || r.r > w - m || r.b > h - m) {
          problems.push(`${w}x${h} ${keys[i]} at ${Math.round(r.l)},${Math.round(r.t)}–${Math.round(r.r)},${Math.round(r.b)}`);
        }
      }
      noErrors(page);
      await page.close();
    }
    expect(!problems.length, `cards off screen: ${problems.slice(0, 5).join('; ')}`);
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
