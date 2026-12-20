// The rose-garden vellum the cards are made of: a soft paper grain, and watercolour roses for two corners of each card.
// They are painted once into canvases and handed to the stylesheet as custom properties holding image URLs, so every
// card wears them as plain background images (SVG filters would be redrawn on every frame inside the 3D cards).

// A small seeded random number generator, so the painting comes out the same every visit.
function rng(seed) {
  let s = seed >>> 0;
  return () => {
    s = (s + 0x6d2b79f5) >>> 0;
    let t = s;
    t = Math.imul(t ^ (t >>> 15), t | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

const ROSE = [
  { petal: [236, 160, 160], deep: [176, 82, 98] },  // dusty rose
  { petal: [246, 196, 176], deep: [214, 128, 106] }, // peach
  { petal: [250, 222, 216], deep: [214, 150, 150] }, // blush
];
const rgba = ([r, g, b], a) => `rgba(${r},${g},${b},${a})`;

// A wash of colour with a darker, wetter edge, the way watercolour dries.
function wash(g, path, color, alpha) {
  g.save();
  g.fillStyle = rgba(color, alpha);
  g.fill(path);
  g.strokeStyle = rgba(color, alpha * 1.3);
  g.lineWidth = 1.2;
  g.stroke(path);
  g.restore();
}

// An open rose seen from above: rings of cupped petals, each with a soft bulging outer edge and a darker line where
// it cups, the rings a little off-centre from one another, round a tight spiral heart.
function rose(g, cx, cy, r, tone, rand) {
  const glow = g.createRadialGradient(cx, cy, r * 0.1, cx, cy, r * 1.25);
  glow.addColorStop(0, rgba(tone.petal, 0.35)); glow.addColorStop(1, rgba(tone.petal, 0));
  g.fillStyle = glow; g.beginPath(); g.arc(cx, cy, r * 1.25, 0, Math.PI * 2); g.fill();
  for (const [k, n] of [[1, 6], [0.76, 5], [0.54, 4], [0.34, 3]]) {
    const ox = cx + (rand() - 0.5) * r * 0.12, oy = cy + (rand() - 0.5) * r * 0.12;
    const off = rand() * Math.PI * 2, span = ((Math.PI * 2) / n) * 1.3;
    for (let i = 0; i < n; i++) {
      const a0 = off + (i / n) * Math.PI * 2 + (rand() - 0.5) * 0.3, a1 = a0 + span;
      const R = r * k * (0.9 + rand() * 0.2), am = (a0 + a1) / 2;
      const P = (a, d) => [ox + Math.cos(a) * R * d, oy + Math.sin(a) * R * d];
      const [x0, y0] = P(a0, 0.8), [x1, y1] = P(a1, 0.8);
      const [c0x, c0y] = P(a0 + span * 0.2, 1.18 + rand() * 0.1), [c1x, c1y] = P(a1 - span * 0.2, 1.18 + rand() * 0.1);
      const [mx, my] = P(am, 0.42);
      const petal = new Path2D();
      petal.moveTo(x0, y0); petal.bezierCurveTo(c0x, c0y, c1x, c1y, x1, y1); petal.quadraticCurveTo(mx, my, x0, y0);
      const gr = g.createRadialGradient(ox, oy, R * 0.3, ox, oy, R * 1.1);
      gr.addColorStop(0, rgba(tone.deep, 0.42)); gr.addColorStop(0.55, rgba(tone.petal, 0.5)); gr.addColorStop(1, rgba(tone.petal, 0.3));
      g.fillStyle = gr; g.fill(petal);
      // the cup's edge, where the petal turns: a darker stroke along its inner curve only
      g.strokeStyle = rgba(tone.deep, 0.38); g.lineWidth = Math.max(0.8, r * 0.035);
      g.beginPath(); g.moveTo(x1, y1); g.quadraticCurveTo(mx, my, x0, y0); g.stroke();
    }
  }
  // the heart: a spiral of short, darker strokes
  g.save();
  g.lineCap = 'round';
  for (let i = 0; i < 6; i++) {
    const t = i / 6, rr = r * (0.2 - t * 0.16), a = i * 2.1 + rand() * 0.4;
    g.strokeStyle = rgba(tone.deep, 0.5 + t * 0.35);
    g.lineWidth = Math.max(1, r * 0.055 * (1 - t * 0.5));
    g.beginPath(); g.arc(cx, cy, rr, a, a + 1.9 + rand() * 0.6); g.stroke();
  }
  g.restore();
}

// A closed bud on its stem, with its green sepals.
function bud(g, x, y, r, angle, tone) {
  g.save();
  g.translate(x, y); g.rotate(angle);
  g.strokeStyle = 'rgba(110,138,98,0.7)'; g.lineWidth = Math.max(1, r * 0.12);
  g.beginPath(); g.moveTo(0, r * 0.6); g.quadraticCurveTo(r * 0.3, r * 1.6, -r * 0.1, r * 2.6); g.stroke();
  const p = new Path2D();
  p.moveTo(0, -r); p.bezierCurveTo(r * 0.9, -r * 0.4, r * 0.6, r * 0.7, 0, r * 0.7); p.bezierCurveTo(-r * 0.6, r * 0.7, -r * 0.9, -r * 0.4, 0, -r);
  wash(g, p, tone.petal, 0.55);
  g.strokeStyle = rgba(tone.deep, 0.6); g.lineWidth = Math.max(1, r * 0.1);
  g.beginPath(); g.moveTo(-r * 0.3, -r * 0.2); g.quadraticCurveTo(0, r * 0.2, r * 0.35, -r * 0.35); g.stroke();
  for (const s of [-1, 1]) {
    const q = new Path2D();
    q.moveTo(0, r * 0.75); q.quadraticCurveTo(s * r * 0.9, r * 0.4, s * r * 0.5, -r * 0.2); q.quadraticCurveTo(s * r * 0.2, r * 0.3, 0, r * 0.75);
    wash(g, q, [126, 148, 113], 0.6);
  }
  g.restore();
}

// A leaf: a pointed oval washed in sage, with its midrib.
function leaf(g, x, y, len, angle, rand) {
  g.save();
  g.translate(x, y); g.rotate(angle);
  const w = len * (0.32 + rand() * 0.08);
  const p = new Path2D();
  p.moveTo(0, 0); p.quadraticCurveTo(len * 0.45, -w, len, 0); p.quadraticCurveTo(len * 0.45, w, 0, 0);
  const tone = rand() < 0.5 ? [126, 148, 113] : [150, 170, 132];
  wash(g, p, tone, 0.5);
  g.strokeStyle = 'rgba(96,118,86,0.45)'; g.lineWidth = Math.max(1, len * 0.025);
  g.beginPath(); g.moveTo(len * 0.05, 0); g.quadraticCurveTo(len * 0.5, -w * 0.12, len * 0.92, 0); g.stroke();
  g.restore();
}

// A spray of roses for the top left corner of a card: one open rose, two smaller ones, buds, leaves, and a scatter
// of tiny white flowers. `size` is the canvas's side in pixels.
function corner(size, seed) {
  const c = document.createElement('canvas');
  c.width = c.height = size;
  const g = c.getContext('2d');
  const rand = rng(seed);
  const u = size / 100;
  // leaves first, reaching out along both edges
  for (const [x, y, len, a] of [[30, 22, 30, -0.15], [24, 30, 30, 1.7], [44, 14, 26, 0.25], [14, 46, 26, 1.35], [52, 26, 20, 0.7], [26, 52, 20, 0.9], [62, 10, 18, -0.1], [10, 62, 18, 1.65]]) {
    leaf(g, x * u, y * u, len * u, a + (rand() - 0.5) * 0.2, rand);
  }
  bud(g, 70 * u, 9 * u, 4.2 * u, 1.9, ROSE[0]);
  bud(g, 9 * u, 70 * u, 4.2 * u, -0.3, ROSE[1]);
  rose(g, 44 * u, 32 * u, 12 * u, ROSE[2], rand);
  rose(g, 32 * u, 45 * u, 11 * u, ROSE[1], rand);
  rose(g, 23 * u, 23 * u, 18 * u, ROSE[0], rand);
  // baby's breath
  for (let i = 0; i < 36; i++) {
    const a = rand() * Math.PI / 2, d = (28 + rand() * 30) * u;
    const x = Math.cos(a) * d + 6 * u, y = Math.sin(a) * d + 6 * u;
    g.fillStyle = `rgba(255,255,255,${0.75 + rand() * 0.25})`;
    g.beginPath(); g.arc(x, y, (0.7 + rand() * 0.8) * u, 0, Math.PI * 2); g.fill();
    g.strokeStyle = 'rgba(200,170,170,0.35)'; g.lineWidth = 0.6; g.stroke();
  }
  return c;
}

// The same spray turned to sit in the bottom right corner.
function turned(src) {
  const c = document.createElement('canvas');
  c.width = src.width; c.height = src.height;
  const g = c.getContext('2d');
  g.translate(c.width, c.height); g.rotate(Math.PI);
  g.drawImage(src, 0, 0);
  return c;
}

// Vellum's grain: long, faint fibres on a translucent blush ground.
function grain(size) {
  const c = document.createElement('canvas');
  c.width = c.height = size;
  const g = c.getContext('2d');
  const rand = rng(11);
  for (let i = 0; i < 260; i++) {
    const x = rand() * size, y = rand() * size, len = 6 + rand() * 22, a = rand() * Math.PI;
    g.strokeStyle = rand() < 0.5 ? `rgba(255,255,255,${0.1 + rand() * 0.12})` : `rgba(183,110,121,${0.02 + rand() * 0.025})`;
    g.lineWidth = 0.5 + rand() * 0.6;
    g.beginPath(); g.moveTo(x, y); g.lineTo(x + Math.cos(a) * len, y + Math.sin(a) * len); g.stroke();
  }
  return c;
}

/** Paints the vellum once and sets --vellum-grain, --roses-tl and --roses-br on the page's root element. */
export function paintVellum() {
  const style = document.documentElement.style;
  style.setProperty('--roses-tl', `url(${corner(240, 7).toDataURL('image/png')})`);
  style.setProperty('--roses-br', `url(${turned(corner(240, 19)).toDataURL('image/png')})`);
  style.setProperty('--vellum-grain', `url(${grain(160).toDataURL('image/png')})`);
}
