// Textures for the grand room, painted in code: polished marble, panelled walls with gold mouldings, a coffered
// ceiling, fluted pilasters and tufted velvet.
import * as THREE from 'three';
import { canvas, toTexture, rng } from './textures.js';

const GOLD = ['#8C6A2C', '#C9A04E', '#F1D99A', '#C9A04E', '#8C6A2C'];
function goldLine(g, x0, y0, x1, y1, w) {
  const grad = g.createLinearGradient(x0, y0 - w, x0, y0 + w);
  GOLD.forEach((c, i) => grad.addColorStop(i / (GOLD.length - 1), c));
  g.strokeStyle = grad; g.lineWidth = w;
  g.beginPath(); g.moveTo(x0, y0); g.lineTo(x1, y1); g.stroke();
}
// A raised moulding round a rectangle: a light edge where the light falls from above, a shadow below, and a gold
// bead inside.
function moulding(g, x, y, w, h, s, { gold = true, depth = 1 } = {}) {
  const lw = Math.max(1.5, s * 0.035) * depth;
  g.lineJoin = 'miter';
  g.strokeStyle = 'rgba(255,255,255,0.85)'; g.lineWidth = lw;
  g.beginPath(); g.moveTo(x, y + h); g.lineTo(x, y); g.lineTo(x + w, y); g.stroke();
  g.strokeStyle = 'rgba(120,80,70,0.28)';
  g.beginPath(); g.moveTo(x + w, y); g.lineTo(x + w, y + h); g.lineTo(x, y + h); g.stroke();
  // the inner side of the moulding, in shadow at the top and lit at the bottom
  const i = lw * 1.4;
  g.strokeStyle = 'rgba(120,80,70,0.22)'; g.lineWidth = lw * 0.8;
  g.beginPath(); g.moveTo(x + i, y + h - i); g.lineTo(x + i, y + i); g.lineTo(x + w - i, y + i); g.stroke();
  g.strokeStyle = 'rgba(255,255,255,0.7)';
  g.beginPath(); g.moveTo(x + w - i, y + i); g.lineTo(x + w - i, y + h - i); g.lineTo(x + i, y + h - i); g.stroke();
  if (gold) {
    const j = i * 2.1;
    const grad = g.createLinearGradient(x, y, x + w, y + h);
    grad.addColorStop(0, '#B8924A'); grad.addColorStop(0.5, '#EED596'); grad.addColorStop(1, '#A9843E');
    g.strokeStyle = grad; g.lineWidth = Math.max(1, lw * 0.45);
    g.strokeRect(x + j, y + j, w - 2 * j, h - 2 * j);
  }
}

/**
 * Panelled walls for the stage room, as one atlas: the back wall (10 m by 8 m, with the arched French doors in the
 * middle) on the left half and a side wall (8 m by 8 m) on the right half. `pxm` is pixels per metre.
 * The geometry's UVs must map its metres into these halves: see backWallUV and sideWallUV.
 */
export function panelledWallTexture(pxm = 64, { halfW = 5, height = 8, doorHalfW = 1.25 } = {}) {
  const W = 2 * halfW, H = height, S = 8;
  const c = canvas((W + S) * pxm, H * pxm);
  const g = c.getContext('2d');
  const rand = rng(91);
  const Y = (m) => (H - m) * pxm; // metres up from the floor → canvas y
  // paint: a warm blush ivory, a little lighter towards the top where the chandeliers are
  const base = g.createLinearGradient(0, 0, 0, c.height);
  base.addColorStop(0, '#FAF0EA'); base.addColorStop(0.6, '#F5E6DE'); base.addColorStop(1, '#EFDCD2');
  g.fillStyle = base; g.fillRect(0, 0, c.width, c.height);
  for (let i = 0; i < 1400; i++) {
    const v = 236 + Math.round(rand() * 16);
    g.fillStyle = `rgba(${v},${v - 8},${v - 12},0.05)`;
    g.beginPath(); g.arc(rand() * c.width, rand() * c.height, pxm * (0.05 + rand() * 0.3), 0, Math.PI * 2); g.fill();
  }
  const s = pxm;
  // the panels of one stretch of wall, from x0 to x1 metres along the canvas
  const stretch = (x0, x1, { tallFrom = 1.25, tallTo = 6.5 } = {}) => {
    const w = x1 - x0;
    const n = Math.max(1, Math.round(w / 1.7));
    const pw = w / n;
    for (let k = 0; k < n; k++) {
      const px = (x0 + k * pw + 0.16) * pxm, ww = (pw - 0.32) * pxm;
      moulding(g, px, Y(0.92), ww, (0.92 - 0.16) * pxm, s, { gold: false });
      moulding(g, px, Y(tallTo), ww, (tallTo - tallFrom) * pxm, s);
      // a smaller panel in the frieze
      moulding(g, px + 0.1 * pxm, Y(7.35), ww - 0.2 * pxm, 0.45 * pxm, s * 0.8, { gold: false });
      // a gold rosette with ribbon at the top of each tall panel
      const cx = px + ww / 2, cy = Y(tallTo - 0.32);
      const rg = g.createRadialGradient(cx - 2, cy - 2, 1, cx, cy, 0.11 * pxm);
      rg.addColorStop(0, '#F6E3A8'); rg.addColorStop(0.6, '#C9A04E'); rg.addColorStop(1, '#8C6A2C');
      g.fillStyle = rg;
      g.beginPath(); g.arc(cx, cy, 0.09 * pxm, 0, Math.PI * 2); g.fill();
      g.strokeStyle = '#B8924A'; g.lineWidth = Math.max(1, 0.018 * pxm);
      for (const sx of [-1, 1]) {
        g.beginPath(); g.moveTo(cx + sx * 0.09 * pxm, cy);
        g.bezierCurveTo(cx + sx * 0.3 * pxm, cy - 0.12 * pxm, cx + sx * 0.38 * pxm, cy + 0.1 * pxm, cx + sx * 0.5 * pxm, cy + 0.02 * pxm);
        g.stroke();
      }
    }
  };
  const band = (x0, x1) => {
    // chair rail, the frieze rule and the cornice's shadow, the length of the wall
    goldLine(g, x0 * pxm, Y(1.02), x1 * pxm, Y(1.02), Math.max(2, 0.04 * pxm));
    g.fillStyle = 'rgba(255,255,255,0.6)'; g.fillRect(x0 * pxm, Y(1.08), (x1 - x0) * pxm, 0.025 * pxm);
    g.fillStyle = 'rgba(120,80,70,0.15)'; g.fillRect(x0 * pxm, Y(0.98), (x1 - x0) * pxm, 0.03 * pxm);
    goldLine(g, x0 * pxm, Y(6.75), x1 * pxm, Y(6.75), Math.max(1.5, 0.025 * pxm));
    const sh = g.createLinearGradient(0, Y(8), 0, Y(7.45));
    sh.addColorStop(0, 'rgba(110,70,60,0.28)'); sh.addColorStop(1, 'rgba(110,70,60,0)');
    g.fillStyle = sh; g.fillRect(x0 * pxm, Y(8), (x1 - x0) * pxm, 0.55 * pxm);
    // a skirting board
    g.fillStyle = '#EBD8CE'; g.fillRect(x0 * pxm, Y(0.14), (x1 - x0) * pxm, 0.14 * pxm);
    goldLine(g, x0 * pxm, Y(0.14), x1 * pxm, Y(0.14), Math.max(1, 0.015 * pxm));
  };
  // back wall: either side of the door, and a panel over it
  const doorL = halfW - doorHalfW - 0.55, doorR = halfW + doorHalfW + 0.55;
  band(0, W);
  // between the corner pilasters and those flanking the door (at 4.72 m and 1.98 m from the middle)
  stretch(halfW - 4.5, halfW - 2.2);
  stretch(halfW + 2.2, halfW + 4.5);
  moulding(g, (doorL + 0.1) * pxm, Y(6.5), (doorR - doorL - 0.2) * pxm, (6.5 - 5.35) * pxm, s);
  // the door's surround: a moulded architrave following the arch
  g.save();
  g.translate(halfW * pxm, 0);
  g.strokeStyle = 'rgba(255,255,255,0.9)'; g.lineWidth = 0.08 * pxm;
  const arch = (r) => {
    g.beginPath(); g.moveTo(-r * pxm, Y(0.12)); g.lineTo(-r * pxm, Y(3.6));
    g.arc(0, Y(3.6), r * pxm, Math.PI, 0); g.lineTo(r * pxm, Y(0.12));
  };
  arch(doorHalfW + 0.12); g.stroke();
  g.strokeStyle = 'rgba(120,80,70,0.25)'; g.lineWidth = 0.03 * pxm; arch(doorHalfW + 0.2); g.stroke();
  const ag = g.createLinearGradient(-2 * pxm, 0, 2 * pxm, 0);
  ag.addColorStop(0, '#A9843E'); ag.addColorStop(0.5, '#F1D99A'); ag.addColorStop(1, '#A9843E');
  g.strokeStyle = ag; g.lineWidth = Math.max(1.5, 0.03 * pxm); arch(doorHalfW + 0.26); g.stroke();
  // a keystone
  g.fillStyle = '#F7EDE6'; g.strokeStyle = '#C9A04E'; g.lineWidth = Math.max(1, 0.02 * pxm);
  g.beginPath(); g.moveTo(-0.16 * pxm, Y(3.6 + doorHalfW + 0.35)); g.lineTo(0.16 * pxm, Y(3.6 + doorHalfW + 0.35));
  g.lineTo(0.11 * pxm, Y(3.6 + doorHalfW - 0.02)); g.lineTo(-0.11 * pxm, Y(3.6 + doorHalfW - 0.02)); g.closePath(); g.fill(); g.stroke();
  g.restore();
  // side wall
  band(W, W + S);
  stretch(W + 0.25, W + S - 0.25);
  const t = toTexture(c, { aniso: 8 });
  return t;
}
/**
 * The front wall, the one the arch is cut through: panelling between its pilasters, a gold moulding following the
 * arch, a crest over its crown. The texture spans the whole wall, x from -wallHalfW to wallHalfW and y from the floor
 * to wallH (see frontWallUV); the strip along its left edge is left plain, for surfaces that only want the paint.
 */
export function frontWallTexture(pxm = 48, { wallHalfW = 10, wallH = 9.5, archHalfW = 3, springY = 4.2, pilasters = [4.45, 8.7], pilasterW = 0.62 } = {}) {
  const c = canvas(2 * wallHalfW * pxm, wallH * pxm);
  const g = c.getContext('2d');
  const rand = rng(57);
  const X = (m) => (m + wallHalfW) * pxm, Y = (m) => (wallH - m) * pxm;
  const base = g.createLinearGradient(0, 0, 0, c.height);
  base.addColorStop(0, '#FBF2EC'); base.addColorStop(0.55, '#F7EAE3'); base.addColorStop(1, '#F1E0D7');
  g.fillStyle = base; g.fillRect(0, 0, c.width, c.height);
  for (let i = 0; i < 1600; i++) {
    const v = 236 + Math.round(rand() * 16);
    g.fillStyle = `rgba(${v},${v - 8},${v - 12},0.05)`;
    g.beginPath(); g.arc(rand() * c.width, rand() * c.height, pxm * (0.05 + rand() * 0.3), 0, Math.PI * 2); g.fill();
  }
  const s = pxm;
  const outer = archHalfW + 0.6; // the painted band's outer edge
  // the lines that run the length of the wall: skirting, chair rail, the frieze's rule, the cornice's shadow
  const run = (x0, x1) => {
    g.fillStyle = '#EBD8CE'; g.fillRect(X(x0), Y(0.16), (x1 - x0) * pxm, 0.16 * pxm);
    goldLine(g, X(x0), Y(0.16), X(x1), Y(0.16), Math.max(1, 0.015 * pxm));
    goldLine(g, X(x0), Y(1.02), X(x1), Y(1.02), Math.max(2, 0.04 * pxm));
    g.fillStyle = 'rgba(255,255,255,0.6)'; g.fillRect(X(x0), Y(1.08), (x1 - x0) * pxm, 0.025 * pxm);
    g.fillStyle = 'rgba(120,80,70,0.15)'; g.fillRect(X(x0), Y(0.98), (x1 - x0) * pxm, 0.03 * pxm);
  };
  run(-wallHalfW, -outer); run(outer, wallHalfW);
  goldLine(g, X(-wallHalfW), Y(8.05), X(wallHalfW), Y(8.05), Math.max(1.5, 0.03 * pxm));
  const sh = g.createLinearGradient(0, Y(wallH), 0, Y(wallH - 0.7));
  sh.addColorStop(0, 'rgba(110,70,60,0.3)'); sh.addColorStop(1, 'rgba(110,70,60,0)');
  g.fillStyle = sh; g.fillRect(0, Y(wallH), c.width, 0.7 * pxm);
  // panels in each stretch of wall between the pilasters: a dado panel, a tall panel with a rosette, a frieze panel
  const stretches = [];
  const edges = [outer + 0.12, ...pilasters.flatMap((p) => [p - pilasterW / 2 - 0.12, p + pilasterW / 2 + 0.12]), wallHalfW - 0.25];
  for (let i = 0; i + 1 < edges.length; i += 2) stretches.push([edges[i], edges[i + 1]]);
  for (const side of [-1, 1]) {
    for (const [a, b] of stretches) {
      const w = b - a;
      if (w < 0.3) continue;
      const n = Math.max(1, Math.round(w / 1.8)), pw = w / n;
      for (let k = 0; k < n; k++) {
        const m0 = a + k * pw + 0.14, m1 = a + (k + 1) * pw - 0.14;
        const x0 = side > 0 ? m0 : -m1, ww = (m1 - m0) * pxm;
        moulding(g, X(x0), Y(0.88), ww, 0.7 * pxm, s, { gold: false });
        moulding(g, X(x0), Y(6.7), ww, (6.7 - 1.3) * pxm, s);
        moulding(g, X(x0) + 0.08 * pxm, Y(7.75), ww - 0.16 * pxm, 0.55 * pxm, s * 0.8, { gold: false });
        if (ww > 0.6 * pxm) {
          const cx = X(x0) + ww / 2, cy = Y(6.35);
          const rg = g.createRadialGradient(cx - 2, cy - 2, 1, cx, cy, 0.12 * pxm);
          rg.addColorStop(0, '#F6E3A8'); rg.addColorStop(0.6, '#C9A04E'); rg.addColorStop(1, '#8C6A2C');
          g.fillStyle = rg; g.beginPath(); g.arc(cx, cy, 0.1 * pxm, 0, Math.PI * 2); g.fill();
          g.strokeStyle = '#B8924A'; g.lineWidth = Math.max(1, 0.02 * pxm);
          for (const sx of [-1, 1]) {
            g.beginPath(); g.moveTo(cx + sx * 0.1 * pxm, cy);
            g.bezierCurveTo(cx + sx * 0.32 * pxm, cy - 0.14 * pxm, cx + sx * 0.42 * pxm, cy + 0.1 * pxm, cx + sx * 0.56 * pxm, cy + 0.02 * pxm);
            g.stroke();
          }
        }
      }
    }
  }
  // the archivolt: a moulded gold line following the arch outside its painted band, down to the chair rail
  const ring = (r, style, lw) => {
    g.strokeStyle = style; g.lineWidth = lw;
    g.beginPath(); g.moveTo(X(-r), Y(1.02)); g.lineTo(X(-r), Y(springY));
    g.arc(X(0), Y(springY), r * pxm, Math.PI, 0); g.lineTo(X(r), Y(1.02)); g.stroke();
  };
  ring(outer + 0.06, 'rgba(255,255,255,0.85)', 0.06 * pxm);
  ring(outer + 0.12, 'rgba(120,80,70,0.25)', 0.025 * pxm);
  const ag = g.createLinearGradient(X(-outer), 0, X(outer), 0);
  ag.addColorStop(0, '#A9843E'); ag.addColorStop(0.5, '#F1D99A'); ag.addColorStop(1, '#A9843E');
  ring(outer + 0.18, ag, Math.max(1.5, 0.035 * pxm));
  // a gold crest over the crown: a cartouche between two scrolls of acanthus
  const cx = X(0), cy = Y(springY + outer + 0.5);
  g.save();
  const cg = g.createRadialGradient(cx - 0.08 * pxm, cy - 0.1 * pxm, 2, cx, cy, 0.4 * pxm);
  cg.addColorStop(0, '#FBEBB8'); cg.addColorStop(0.55, '#D4AE5C'); cg.addColorStop(1, '#8C6A2C');
  g.fillStyle = cg;
  g.beginPath(); g.ellipse(cx, cy, 0.26 * pxm, 0.33 * pxm, 0, 0, Math.PI * 2); g.fill();
  g.fillStyle = '#F8EEE6'; g.beginPath(); g.ellipse(cx, cy, 0.17 * pxm, 0.23 * pxm, 0, 0, Math.PI * 2); g.fill();
  g.strokeStyle = '#B8924A'; g.lineWidth = Math.max(1, 0.025 * pxm);
  for (const sx of [-1, 1]) {
    for (const k of [0, 1, 2]) {
      g.beginPath();
      g.moveTo(cx + sx * 0.26 * pxm, cy + (k - 1) * 0.12 * pxm);
      g.bezierCurveTo(cx + sx * (0.55 + k * 0.12) * pxm, cy - (0.3 - k * 0.12) * pxm, cx + sx * (0.85 + k * 0.1) * pxm, cy + 0.15 * pxm,
        cx + sx * (1.05 + k * 0.08) * pxm, cy - (0.05 + k * 0.06) * pxm);
      g.stroke();
    }
    g.fillStyle = '#C9A04E';
    g.beginPath(); g.arc(cx + sx * 1.15 * pxm, cy - 0.08 * pxm, 0.05 * pxm, 0, Math.PI * 2); g.fill();
  }
  g.restore();
  return toTexture(c, { aniso: 8 });
}
/** UVs for the front wall: x and y in metres. */
export const frontWallUV = (x, y, { wallHalfW = 10, wallH = 9.5 } = {}) => [(x + wallHalfW) / (2 * wallHalfW), y / wallH];
/** A UV on the front wall's texture where there is only paint. */
export const FRONT_PLAIN = [0.004, 0.5];

/** UVs for the back wall: x in [-halfW, halfW], y in [0, height] metres, into the atlas's left part. */
export const backWallUV = (x, y, { halfW = 5, height = 8 } = {}) => [((x + halfW) / (2 * halfW + 8)), y / height];
/** UVs for a side wall: along from 0 to 8 metres, y in [0, height], into the atlas's right part. */
export const sideWallUV = (along, y, { halfW = 5, height = 8 } = {}) => [(2 * halfW + Math.min(8, Math.max(0, along))) / (2 * halfW + 8), y / height];

/** Polished white marble in 1 m slabs, two by two: one tile is 2 m square. */
export function marbleTexture(size = 1024) {
  const c = canvas(size, size);
  const g = c.getContext('2d');
  const rand = rng(57);
  const slab = size / 2;
  for (let sy = 0; sy < 2; sy++) {
    for (let sx = 0; sx < 2; sx++) {
      const x0 = sx * slab, y0 = sy * slab;
      g.save();
      g.beginPath(); g.rect(x0, y0, slab, slab); g.clip();
      const tone = ['#F8F5F1', '#F6F2EE', '#F9F6F2', '#F5F1EC'][sy * 2 + sx];
      g.fillStyle = tone; g.fillRect(x0, y0, slab, slab);
      // cloudy patches
      for (let i = 0; i < 26; i++) {
        const x = x0 + rand() * slab, y = y0 + rand() * slab, r = slab * (0.1 + rand() * 0.35);
        const rg = g.createRadialGradient(x, y, 0, x, y, r);
        const v = rand() < 0.5 ? '200,196,194' : '238,226,220';
        rg.addColorStop(0, `rgba(${v},0.18)`); rg.addColorStop(1, `rgba(${v},0)`);
        g.fillStyle = rg; g.fillRect(x - r, y - r, 2 * r, 2 * r);
      }
      // veins: wandering lines, a soft wide pass and a fine sharp one
      const veins = 3 + Math.floor(rand() * 3);
      for (let v = 0; v < veins; v++) {
        const pts = [];
        let x = x0 + rand() * slab, y = y0 - 10, a = Math.PI / 2 + (rand() - 0.5) * 1.2;
        while (y < y0 + slab + 10 && x > x0 - 40 && x < x0 + slab + 40 && pts.length < 400) {
          pts.push([x, y]);
          a += (rand() - 0.5) * 0.5;
          a = Math.PI / 2 + Math.max(-0.9, Math.min(0.9, a - Math.PI / 2));
          x += Math.cos(a) * slab * 0.02; y += Math.sin(a) * slab * 0.02;
        }
        for (const [w, al] of [[slab * 0.012, 0.08], [slab * 0.004, 0.22], [Math.max(1, slab * 0.0015), 0.35]]) {
          g.strokeStyle = `rgba(120,116,118,${al})`; g.lineWidth = w;
          g.beginPath(); pts.forEach(([px, py], i) => (i ? g.lineTo(px, py) : g.moveTo(px, py))); g.stroke();
        }
        // a branch
        if (pts.length > 20) {
          const [bx, by] = pts[Math.floor(pts.length * (0.3 + rand() * 0.4))];
          g.strokeStyle = 'rgba(130,124,126,0.18)'; g.lineWidth = Math.max(1, slab * 0.003);
          g.beginPath(); g.moveTo(bx, by);
          g.quadraticCurveTo(bx + (rand() - 0.5) * slab * 0.5, by + slab * 0.15, bx + (rand() - 0.5) * slab * 0.6, by + slab * 0.35);
          g.stroke();
        }
      }
      g.restore();
      // a fine joint between slabs
      g.strokeStyle = 'rgba(180,168,160,0.55)'; g.lineWidth = Math.max(1, size / 700);
      g.strokeRect(x0 + 0.5, y0 + 0.5, slab - 1, slab - 1);
    }
  }
  return toTexture(c, { repeat: true, aniso: 8 });
}

/** A coffered ceiling: square recesses with stepped mouldings, gold beads and a rosette. One tile is one coffer. */
export function cofferTexture(size = 256) {
  const c = canvas(size, size);
  const g = c.getContext('2d');
  g.fillStyle = '#F7EEE8'; g.fillRect(0, 0, size, size);
  const b = size * 0.09;
  // the beams between coffers, lit from below
  g.fillStyle = '#FBF5F1'; g.fillRect(0, 0, size, b); g.fillRect(0, 0, b, size);
  const steps = [[b, '#E6D3CA'], [b * 1.55, '#EFDFD7'], [b * 2.05, '#F4E7E1']];
  for (const [inset, col] of steps) { g.fillStyle = col; g.fillRect(inset, inset, size - inset - b * 0.3, size - inset - b * 0.3); }
  moulding(g, b * 2.2, b * 2.2, size - b * 4.4 + b * 0.3, size - b * 4.4 + b * 0.3, size / 6);
  const cx = size * 0.5 + b * 0.35, cy = size * 0.5 + b * 0.35;
  for (let i = 0; i < 8; i++) {
    const a = (i / 8) * Math.PI * 2;
    g.fillStyle = i % 2 ? '#D9B66C' : '#C9A04E';
    g.beginPath(); g.ellipse(cx + Math.cos(a) * size * 0.06, cy + Math.sin(a) * size * 0.06, size * 0.05, size * 0.022, a, 0, Math.PI * 2); g.fill();
  }
  const rg = g.createRadialGradient(cx - 2, cy - 2, 1, cx, cy, size * 0.05);
  rg.addColorStop(0, '#FBEBB8'); rg.addColorStop(1, '#A9843E');
  g.fillStyle = rg; g.beginPath(); g.arc(cx, cy, size * 0.04, 0, Math.PI * 2); g.fill();
  return toTexture(c, { repeat: true, aniso: 8 });
}

/** Fluting for pilasters: five flutes across one face, shaded as if lit from the left. */
export function flutingTexture() {
  const c = canvas(128, 16);
  const g = c.getContext('2d');
  g.fillStyle = '#F8EFEA'; g.fillRect(0, 0, 128, 16);
  for (let i = 0; i < 5; i++) {
    const x = 14 + i * 25;
    const grad = g.createLinearGradient(x - 8, 0, x + 8, 0);
    grad.addColorStop(0, 'rgba(120,80,70,0.32)'); grad.addColorStop(0.5, 'rgba(120,80,70,0.06)'); grad.addColorStop(1, 'rgba(255,255,255,0.75)');
    g.fillStyle = grad; g.fillRect(x - 8, 0, 16, 16);
  }
  return toTexture(c, { repeat: true });
}

/**
 * Tufted velvet: diamond pleats with a button sunk at every corner. Returns a colour map (the creases darkened) and a
 * normal map. One tile holds three diamonds each way and is meant to cover half a metre.
 */
export function tuftedVelvetTextures(size = 256) {
  const n = 3;
  const h = new Float32Array(size * size);
  for (let y = 0; y < size; y++) {
    for (let x = 0; x < size; x++) {
      const u = ((x + y) / size) * n, v = ((x - y) / size) * n;
      const fu = u - Math.floor(u), fv = v - Math.floor(v);
      let k = Math.pow(Math.sin(Math.PI * fu) * Math.sin(Math.PI * fv), 0.45);
      // buttons where the creases cross
      const du = Math.min(fu, 1 - fu), dv = Math.min(fv, 1 - fv);
      const d = Math.hypot(du, dv);
      k -= 0.35 * Math.max(0, 1 - d / 0.07);
      h[y * size + x] = k;
    }
  }
  const col = canvas(size, size), nor = canvas(size, size);
  const cg = col.getContext('2d'), ng = nor.getContext('2d');
  const ci = cg.createImageData(size, size), ni = ng.createImageData(size, size);
  const at = (x, y) => h[((y + size) % size) * size + ((x + size) % size)];
  const strength = size / 48;
  for (let y = 0; y < size; y++) {
    for (let x = 0; x < size; x++) {
      const i = (y * size + x) * 4;
      const k = h[y * size + x];
      const shade = 0.62 + 0.38 * Math.max(0, Math.min(1, k));
      ci.data[i] = ci.data[i + 1] = ci.data[i + 2] = Math.round(255 * shade);
      ci.data[i + 3] = 255;
      const dx = (at(x + 1, y) - at(x - 1, y)) * strength, dy = (at(x, y + 1) - at(x, y - 1)) * strength;
      const len = Math.hypot(dx, dy, 1);
      ni.data[i] = Math.round(((-dx / len) * 0.5 + 0.5) * 255);
      ni.data[i + 1] = Math.round(((dy / len) * 0.5 + 0.5) * 255);
      ni.data[i + 2] = Math.round(((1 / len) * 0.5 + 0.5) * 255);
      ni.data[i + 3] = 255;
    }
  }
  cg.putImageData(ci, 0, 0); ng.putImageData(ni, 0, 0);
  const map = toTexture(col, { repeat: true });
  const normal = toTexture(nor, { srgb: false, repeat: true });
  map.repeat.set(2, 2); normal.repeat.set(2, 2);
  return { map, normal };
}
