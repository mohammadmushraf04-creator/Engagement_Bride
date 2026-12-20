// Procedural canvas textures: everything is drawn at load time, so the site ships no image assets.
import * as THREE from 'three';

export const BISMILLAH = '\uFDFD';
export const ARABIC_FONT = '"Markazi Text", "Amiri", serif';

export function canvas(w, h) {
  const c = document.createElement('canvas');
  c.width = Math.round(w);
  c.height = Math.round(h);
  return c;
}

export function toTexture(c, { srgb = true, repeat = false, aniso = 4 } = {}) {
  const t = new THREE.CanvasTexture(c);
  if (srgb) t.colorSpace = THREE.SRGBColorSpace;
  if (repeat) t.wrapS = t.wrapT = THREE.RepeatWrapping;
  t.anisotropy = aniso;
  return t;
}

export function rng(seed = 7) {
  let s = seed % 2147483647;
  if (s <= 0) s += 2147483646;
  return () => (s = (s * 16807) % 2147483647) / 2147483647;
}

function blurInto(c, px) {
  const tmp = canvas(c.width, c.height);
  const t = tmp.getContext('2d');
  t.filter = `blur(${px}px)`;
  t.drawImage(c, 0, 0);
  const ctx = c.getContext('2d');
  ctx.clearRect(0, 0, c.width, c.height);
  ctx.drawImage(tmp, 0, 0);
}

function grain(ctx, w, h, amount, rand, alpha = 0.035) {
  for (let i = 0; i < amount; i++) {
    const v = rand() < 0.5 ? 0 : 255;
    ctx.fillStyle = `rgba(${v},${v},${v},${alpha * rand()})`;
    ctx.fillRect(rand() * w, rand() * h, 1 + rand() * 1.5, 1 + rand() * 1.5);
  }
}

/* ------------------------------------------------------------------ */
/* Wax seal stamped with the Bismillah                                  */
/* ------------------------------------------------------------------ */

function goldGradient(ctx, x0, y0, x1, y1) {
  const g = ctx.createLinearGradient(x0, y0, x1, y1);
  g.addColorStop(0, '#6A4A15');
  g.addColorStop(0.3, '#A57D33');
  g.addColorStop(0.5, '#D9B969');
  g.addColorStop(0.68, '#94702B');
  g.addColorStop(1, '#634513');
  return g;
}

function drawStar8(ctx, x, y, r) {
  ctx.beginPath();
  for (let i = 0; i < 16; i++) {
    const a = (i / 16) * Math.PI * 2 - Math.PI / 2;
    const rr = i % 2 ? r * 0.46 : r;
    ctx.lineTo(x + Math.cos(a) * rr, y + Math.sin(a) * rr);
  }
  ctx.closePath();
}

export function fitBismillah(ctx, maxW, maxH, weight = 500) {
  let size = 100;
  ctx.font = `${weight} ${size}px ${ARABIC_FONT}`;
  const m = ctx.measureText(BISMILLAH);
  const w = m.width || 1;
  const h = (m.actualBoundingBoxAscent + m.actualBoundingBoxDescent) || size * 0.6;
  size = Math.min((maxW / w) * 100, (maxH / h) * 100);
  ctx.font = `${weight} ${size}px ${ARABIC_FONT}`;
  const m2 = ctx.measureText(BISMILLAH);
  return { size, asc: m2.actualBoundingBoxAscent, desc: m2.actualBoundingBoxDescent, width: m2.width };
}

export function sealTextures(px = 1024) {
  const c = px / 2;
  const mk = () => { const cv = canvas(px, px); return [cv, cv.getContext('2d')]; };
  const [col, g] = mk();
  const [hgt, h] = mk();
  const [emi, e] = mk();

  // solid gold wax body
  const wax = g.createRadialGradient(c * 0.78, c * 0.7, c * 0.05, c, c, c * 1.02);
  wax.addColorStop(0, '#E4BF68'); wax.addColorStop(0.45, '#D5A94D'); wax.addColorStop(0.8, '#C29236'); wax.addColorStop(1, '#97691F');
  g.fillStyle = wax; g.fillRect(0, 0, px, px);
  h.fillStyle = '#7a7a7a'; h.fillRect(0, 0, px, px);
  e.fillStyle = '#000'; e.fillRect(0, 0, px, px);

  // pressed outer channel with a raised rim around it
  const ring = (ctx, r, w, style) => { ctx.lineWidth = w; ctx.strokeStyle = style; ctx.beginPath(); ctx.arc(c, c, r, 0, Math.PI * 2); ctx.stroke(); };
  ring(g, c * 0.8, c * 0.05, 'rgba(110, 72, 18, 0.38)');
  ring(g, c * 0.792, c * 0.012, 'rgba(255, 240, 190, 0.8)');
  ring(h, c * 0.8, c * 0.05, '#2a2a2a');
  ring(g, c * 0.862, c * 0.045, 'rgba(255, 236, 170, 0.3)');
  ring(h, c * 0.862, c * 0.045, '#d0d0d0');

  // raised gold lettering and ornaments, lit from above with a soft shadow below
  const lit = (y0, y1) => {
    const gr = g.createLinearGradient(0, y0, 0, y1);
    gr.addColorStop(0, '#FFF6D8'); gr.addColorStop(0.45, '#F2D07A'); gr.addColorStop(1, '#A8782A');
    return gr;
  };
  const raised = (draw, y0, y1) => {
    g.save();
    g.shadowColor = 'rgba(70, 42, 6, 0.7)'; g.shadowOffsetY = c * 0.012; g.shadowBlur = c * 0.014;
    g.fillStyle = g.strokeStyle = lit(y0, y1); draw(g);
    g.restore();
    h.fillStyle = h.strokeStyle = '#fff'; draw(h);
    e.fillStyle = e.strokeStyle = '#fff'; draw(e);
  };

  // inner raised ring
  raised((ctx) => ring(ctx, c * 0.742, c * 0.02, ctx.strokeStyle), c * 0.25, c * 1.75);

  // Bismillah in two lines of classical script, as on a stamped gold seal
  const L1 = 'بســم الله', L2 = 'الرحمن الرحيم', step = 0.74, tall = 1.16;
  const sealFont = (s) => '700 ' + s + 'px "Amiri", "Markazi Text", serif';
  g.font = sealFont(100);
  const tw = Math.max(g.measureText(L1).width, g.measureText(L2).width);
  const ta = g.measureText(L1).actualBoundingBoxAscent, td = g.measureText(L2).actualBoundingBoxDescent;
  const size = Math.min(c * 0.95 / tw, c * 0.85 / ((ta + 100 * step + td) * tall)) * 100, k = size / 100;
  const blockH = (ta + 100 * step + td) * k * tall;
  for (const ctx of [g, h, e]) { ctx.font = sealFont(size); ctx.textAlign = 'center'; ctx.direction = 'rtl'; ctx.lineJoin = 'round'; }
  // the two lines, stretched a little taller like Thuluth lettering
  const words = (ctx, dy = 0, stroke = false) => {
    ctx.save(); ctx.translate(c, c - blockH / 2 + dy); ctx.scale(1, tall);
    const y1 = ta * k, y2 = y1 + size * step;
    if (stroke) { ctx.strokeText(L1, 0, y1); ctx.strokeText(L2, 0, y2); } else { ctx.fillText(L1, 0, y1); ctx.fillText(L2, 0, y2); }
    ctx.restore();
  };
  // a darker pressed edge around the letters, then the raised lettering on top
  g.save(); g.strokeStyle = 'rgba(96, 62, 14, 0.55)'; g.lineWidth = c * 0.014; words(g, c * 0.006, true); g.restore();
  raised((ctx) => words(ctx), c - blockH / 2, c + blockH / 2);

  // four ornaments at the top, bottom and sides, as on a stamped seal
  const ornament = (ctx, x, y, r) => {
    ctx.beginPath();
    for (let k = 0; k < 4; k++) {
      const ca = Math.cos(k * Math.PI / 2), sa = Math.sin(k * Math.PI / 2);
      const mx = x + ca * r * 0.45, my = y + sa * r * 0.45, nx = -sa * r * 0.34, ny = ca * r * 0.34;
      ctx.moveTo(x, y);
      ctx.quadraticCurveTo(mx + nx, my + ny, x + ca * r, y + sa * r);
      ctx.quadraticCurveTo(mx - nx, my - ny, x, y);
    }
    ctx.fill();
    for (let k = 0; k < 4; k++) {
      const a = Math.PI / 4 + k * Math.PI / 2;
      ctx.beginPath(); ctx.arc(x + Math.cos(a) * r * 0.46, y + Math.sin(a) * r * 0.46, r * 0.12, 0, Math.PI * 2); ctx.fill();
    }
  };
  raised((ctx) => {
    ornament(ctx, c, c - c * 0.65, c * 0.085); ornament(ctx, c, c + c * 0.65, c * 0.085);
    ornament(ctx, c - c * 0.665, c, c * 0.07); ornament(ctx, c + c * 0.665, c, c * 0.07);
  }, c * 0.3, c * 1.7);
  blurInto(hgt, c * 0.006);

  return {
    color: toTexture(col, { aniso: 8 }),
    height: toTexture(hgt, { srgb: false, aniso: 8 }),
    emissive: toTexture(emi, { aniso: 8 }),
  };
}

/* ------------------------------------------------------------------ */
/* The arch room                                                        */
/* ------------------------------------------------------------------ */

// The painted band round the arch, from the reference photo: maroon quatrefoils and black eight-point stars on
// ivory, between thin dark rules. One tile is 1.1 m of band; u runs along the band, v across it (0 = the opening).
export function archBandTexture(px = 256) {
  const W = px * 2, H = px;
  const c = canvas(W, H);
  const g = c.getContext('2d');
  g.fillStyle = '#F4EBDC'; g.fillRect(0, 0, W, H);
  const rule = (y, w, col) => { g.fillStyle = col; g.fillRect(0, y - w / 2, W, w); };
  rule(H * 0.05, H * 0.022, '#1E1A1A'); rule(H * 0.1, H * 0.012, '#7A1E25');
  rule(H * 0.95, H * 0.022, '#1E1A1A'); rule(H * 0.9, H * 0.012, '#7A1E25');
  const cy = H / 2, R = H * 0.3;
  const petal = (x, y, ang, len, wid) => {
    g.save(); g.translate(x, y); g.rotate(ang);
    g.beginPath(); g.moveTo(0, 0);
    g.quadraticCurveTo(wid, len * 0.5, 0, len); g.quadraticCurveTo(-wid, len * 0.5, 0, 0);
    g.fill(); g.stroke(); g.restore();
  };
  for (let k = 0; k < 4; k++) {
    const x = (k + 0.5) * (W / 4);
    for (const dx of [0, W, -W]) {
      if (k % 2 === 0) {
        // quatrefoil: four maroon petals in an X, outlined in black, with a black heart
        g.fillStyle = '#7A1E25'; g.strokeStyle = '#1E1A1A'; g.lineWidth = H * 0.018;
        for (let i = 0; i < 4; i++) petal(x + dx, cy, Math.PI / 4 + (i * Math.PI) / 2, R * 1.05, R * 0.5);
        g.fillStyle = '#1E1A1A'; g.beginPath(); g.arc(x + dx, cy, R * 0.16, 0, Math.PI * 2); g.fill();
        g.fillStyle = '#F4EBDC'; g.beginPath(); g.arc(x + dx, cy, R * 0.07, 0, Math.PI * 2); g.fill();
      } else {
        // eight-point star: two black squares, an ivory heart and a maroon dot
        g.fillStyle = '#1E1A1A';
        for (const rot of [0, Math.PI / 4]) {
          g.save(); g.translate(x + dx, cy); g.rotate(rot); g.fillRect(-R * 0.62, -R * 0.62, R * 1.24, R * 1.24); g.restore();
        }
        g.fillStyle = '#F4EBDC'; g.beginPath(); g.arc(x + dx, cy, R * 0.45, 0, Math.PI * 2); g.fill();
        g.fillStyle = '#7A1E25'; g.beginPath(); g.arc(x + dx, cy, R * 0.22, 0, Math.PI * 2); g.fill();
      }
    }
    // small black diamonds against the rules, between the motifs
    const xd = k * (W / 4);
    g.fillStyle = '#1E1A1A';
    for (const yy of [H * 0.17, H * 0.83]) {
      g.beginPath(); g.moveTo(xd, yy - H * 0.05); g.lineTo(xd + H * 0.05, yy); g.lineTo(xd, yy + H * 0.05); g.lineTo(xd - H * 0.05, yy); g.closePath(); g.fill();
    }
  }
  grain(g, W, H, W * H * 0.002, rng(5), 0.05);
  const t = toTexture(c, { repeat: true, aniso: 8 });
  return t;
}

// Soft mottled plaster, near white so vertex colours set the tint. Tiles; one tile is about 3 m.
export function plasterTexture(size = 512) {
  const c = canvas(size, size);
  const g = c.getContext('2d');
  const rand = rng(23);
  g.fillStyle = '#F2EEE8'; g.fillRect(0, 0, size, size);
  for (let i = 0; i < 900; i++) {
    const x = rand() * size, y = rand() * size, r = size * (0.02 + rand() * 0.08);
    const v = 225 + Math.round(rand() * 30);
    g.fillStyle = `rgba(${v},${v - 4},${v - 10},0.08)`;
    for (const dx of [-size, 0, size]) for (const dy of [-size, 0, size]) { g.beginPath(); g.arc(x + dx, y + dy, r, 0, Math.PI * 2); g.fill(); }
  }
  grain(g, size, size, size * size * 0.01, rand, 0.03);
  return toTexture(c, { repeat: true });
}

// Light oak planks running away from the guest. One tile is 2 m square: 10 planks, joints staggered.
export function woodFloorTexture(size = 1024) {
  const c = canvas(size, size);
  const g = c.getContext('2d');
  const rand = rng(31);
  const n = 10, pw = size / n;
  for (let i = 0; i < n; i++) {
    const tones = ['#D7B48A', '#CFAA7E', '#DDBC94', '#C9A275', '#D3AF84'];
    let y = -rand() * size;
    while (y < size) {
      const len = size * (0.45 + rand() * 0.5);
      g.fillStyle = tones[Math.floor(rand() * tones.length)];
      g.fillRect(i * pw, y, pw, len);
      // grain
      g.strokeStyle = 'rgba(120, 80, 40, 0.12)'; g.lineWidth = 1;
      for (let k = 0; k < 6; k++) {
        const x = i * pw + rand() * pw;
        g.beginPath(); g.moveTo(x, y); g.bezierCurveTo(x + 4, y + len * 0.3, x - 4, y + len * 0.6, x + 2, y + len); g.stroke();
      }
      g.fillStyle = 'rgba(90, 60, 30, 0.35)'; g.fillRect(i * pw, y, pw, 2);
      y += len;
    }
    g.fillStyle = 'rgba(90, 60, 30, 0.3)'; g.fillRect(i * pw, 0, 2, size);
  }
  return toTexture(c, { repeat: true, aniso: 8 });
}

export function glowTexture(size = 256, inner = 'rgba(255, 236, 190, 1)', outer = 'rgba(255, 200, 110, 0)') {
  const c = canvas(size, size);
  const g = c.getContext('2d');
  const gr = g.createRadialGradient(size / 2, size / 2, 0, size / 2, size / 2, size / 2);
  gr.addColorStop(0, inner);
  gr.addColorStop(0.25, 'rgba(255, 222, 160, 0.55)');
  gr.addColorStop(0.6, 'rgba(255, 205, 130, 0.14)');
  gr.addColorStop(1, outer);
  g.fillStyle = gr; g.fillRect(0, 0, size, size);
  return toTexture(c);
}

export function petalTexture(size = 128) {
  const c = canvas(size, size);
  const g = c.getContext('2d');
  const gr = g.createRadialGradient(size * 0.5, size * 0.62, size * 0.05, size * 0.5, size * 0.5, size * 0.5);
  gr.addColorStop(0, '#FFFFFF'); gr.addColorStop(0.7, '#FBF1EA'); gr.addColorStop(1, '#F0DCCF');
  g.fillStyle = gr;
  g.beginPath();
  g.moveTo(size * 0.5, size * 0.96);
  g.bezierCurveTo(size * 0.05, size * 0.7, size * 0.1, size * 0.12, size * 0.5, size * 0.06);
  g.bezierCurveTo(size * 0.9, size * 0.12, size * 0.95, size * 0.7, size * 0.5, size * 0.96);
  g.fill();
  g.strokeStyle = 'rgba(214, 180, 160, 0.35)'; g.lineWidth = size * 0.012;
  g.beginPath(); g.moveTo(size * 0.5, size * 0.9); g.lineTo(size * 0.5, size * 0.3); g.stroke();
  return toTexture(c);
}

