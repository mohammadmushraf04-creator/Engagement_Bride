// Procedural canvas textures: everything is drawn at load time, so the site ships no image assets.
import * as THREE from 'three';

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

function grain(ctx, w, h, amount, rand, alpha = 0.035) {
  for (let i = 0; i < amount; i++) {
    const v = rand() < 0.5 ? 0 : 255;
    ctx.fillStyle = `rgba(${v},${v},${v},${alpha * rand()})`;
    ctx.fillRect(rand() * w, rand() * h, 1 + rand() * 1.5, 1 + rand() * 1.5);
  }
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

