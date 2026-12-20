// The arch room, modelled on the reference photo and made grand: a wide arch with a painted band, framed by fluted
// pilasters, opens onto a stage in a panelled hall with a coffered ceiling, crystal chandeliers and a marble floor.
// On the stage stand a pair of royal thrones under a hanging welcome sign in flowers, with a dressed table, a flower
// pedestal, candelabras and wall lamps, and arched French doors at the back glow with daylight. Static parts are
// merged by material and tinted with vertex colours, so the room stays within the phone's budget of draw calls.
import * as THREE from 'three';
import { mergeGeometries } from 'three/addons/BufferGeometryUtils.js';
import * as T from './textures.js';
import { LAYOUT } from './layout.js';
import { PALETTE } from './flora.js';
import { marbleTexture, panelledWallTexture, backWallUV, sideWallUV, cofferTexture, flutingTexture, frontWallTexture, frontWallUV, FRONT_PLAIN } from './interior.js';
import { buildThrones, taperTube } from './throne.js';
import { buildChandeliers } from './chandelier.js';

const COL = {
  archWall: '#F3E8D3', soffit: '#EEDFC4', ivory: '#F7F0E4', gold: '#C9A04E', blush: '#EDB9B1', bronze: '#4A3B2E',
  candle: '#FFF8EC', carpet: '#FBF8F3', cloth: '#FFFDF9', overlay: '#F4CFC8', pilaster: '#F8EFEA', ringBox: '#8E2E3F',
};
// the front room: a runner up the middle to the arch, and flower stands either side of it
const AISLE = { halfW: 1.2, stands: [4.5, 8.5, 12.5], standX: 1.75 };
// the welcome sign that hangs above the thrones; the hero card's text sits on it (see main.js)
const SIGN = { x: 0, y: 4.45, z: -6.5, w: 4.0, h: 2.6 };
// a texel of the fluting with no flute in it, for parts that share the pilasters' mesh but are plain
const FLAT = [0.02, 0.5];
const smoothstep = (a, b, x) => { const t = Math.min(1, Math.max(0, (x - a) / (b - a))); return t * t * (3 - 2 * t); };

// Ready a geometry for merging: non-indexed, with a flat vertex colour and UVs.
function prep(geo, color, uvAt) {
  const g = geo.index ? geo.toNonIndexed() : geo;
  if (!g.attributes.uv) g.setAttribute('uv', new THREE.Float32BufferAttribute(new Float32Array(g.attributes.position.count * 2), 2));
  if (uvAt) { const uv = g.attributes.uv; for (let i = 0; i < uv.count; i++) uv.setXY(i, uvAt[0], uvAt[1]); }
  const c = new THREE.Color(color);
  const arr = new Float32Array(g.attributes.position.count * 3);
  for (let i = 0; i < arr.length; i += 3) { arr[i] = c.r; arr[i + 1] = c.g; arr[i + 2] = c.b; }
  g.setAttribute('color', new THREE.BufferAttribute(arr, 3));
  for (const k of Object.keys(g.attributes)) if (!['position', 'normal', 'uv', 'color'].includes(k)) g.deleteAttribute(k);
  return g;
}
const at = (geo, x, y, z, rx = 0, ry = 0, rz = 0) => {
  geo.rotateX(rx); geo.rotateY(ry); geo.rotateZ(rz);
  geo.translate(x, y, z);
  return geo;
};
// A plane given in metres whose UVs are in metres too, so tiling textures keep their scale.
function wall(w, h, color, place) {
  const g = new THREE.PlaneGeometry(w, h);
  const uv = g.attributes.uv;
  for (let i = 0; i < uv.count; i++) uv.setXY(i, uv.getX(i) * w, uv.getY(i) * h);
  place(g);
  return prep(g, color);
}
// Gold parts carry only positions and normals.
const bare = (g) => {
  const n = g.index ? g.toNonIndexed() : g;
  for (const k of Object.keys(n.attributes)) if (k !== 'position' && k !== 'normal') n.deleteAttribute(k);
  return n;
};
const lathe = (pts, seg, s = 1) => new THREE.LatheGeometry(pts.map(([a, b]) => new THREE.Vector2(a * s, b * s)), seg);

// The outline of an arched opening: up one side, over a semicircle, down the other.
function archPath(halfW, springY, base, segments = 48) {
  const pts = [new THREE.Vector2(-halfW, base), new THREE.Vector2(-halfW, springY)];
  for (let i = 1; i < segments; i++) {
    const a = Math.PI - (i / segments) * Math.PI;
    pts.push(new THREE.Vector2(Math.cos(a) * halfW, springY + Math.sin(a) * halfW));
  }
  pts.push(new THREE.Vector2(halfW, springY), new THREE.Vector2(halfW, base));
  return pts;
}

/* ---------------- pieces ---------------- */

// The painted band, a strip following the opening from the floor, over the arch, and back down.
function bandGeometry() {
  const { halfW, springY, band, depth } = LAYOUT.arch;
  const z = depth / 2 + 0.004, gap = 0.05, tile = 1.1;
  const path = [];
  const post = (x, n) => { for (let i = 0; i <= 8; i++) path.push({ p: new THREE.Vector2(x, (springY * (n > 0 ? 8 - i : i)) / 8), n: new THREE.Vector2(Math.sign(x), 0) }); };
  post(-halfW, -1);
  for (let i = 1; i < 64; i++) {
    const a = Math.PI - (i / 64) * Math.PI;
    const n = new THREE.Vector2(Math.cos(a), Math.sin(a));
    path.push({ p: new THREE.Vector2(n.x * halfW, springY + n.y * halfW), n });
  }
  post(halfW, 1);
  const pos = [], uv = [], idx = [];
  let u = 0;
  path.forEach(({ p, n }, i) => {
    if (i) u += p.distanceTo(path[i - 1].p) / tile;
    const a = p.clone().addScaledVector(n, gap), b = p.clone().addScaledVector(n, gap + band);
    pos.push(a.x, a.y, z, b.x, b.y, z);
    uv.push(u, 0, u, 1);
    if (i) { const k = i * 2; idx.push(k - 2, k, k - 1, k, k + 1, k - 1); }
  });
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
  g.setAttribute('uv', new THREE.Float32BufferAttribute(uv, 2));
  g.setIndex(idx);
  g.computeVertexNormals();
  return g;
}

// Plaster: the arch wall (front face, soffit and back), the door's reveal and the front room's side walls. The arch
// wall wears the panelled front-wall texture, mapped in metres; the rest takes its plain paint.
function plasterGeometry() {
  const A = LAYOUT.arch, R = LAYOUT.room, D = LAYOUT.doors;
  const parts = [];
  const shape = new THREE.Shape();
  shape.moveTo(-A.wallHalfW, 0); shape.lineTo(A.wallHalfW, 0); shape.lineTo(A.wallHalfW, A.wallH); shape.lineTo(-A.wallHalfW, A.wallH); shape.closePath();
  shape.holes.push(new THREE.Path(archPath(A.halfW, A.springY, 0)));
  const archWall = new THREE.ExtrudeGeometry(shape, { depth: A.depth, bevelEnabled: false, curveSegments: 48 });
  archWall.translate(0, 0, -A.depth / 2);
  {
    const p = archWall.attributes.position, uv = archWall.attributes.uv;
    for (let i = 0; i < p.count; i++) uv.setXY(i, ...frontWallUV(p.getX(i), p.getY(i), A));
  }
  parts.push(prep(archWall, '#FFFFFF'));
  const reveal = archPath(D.halfW, D.springY, D.sill, 24);
  const rv = [];
  for (let i = 1; i < reveal.length; i++) {
    const a = reveal[i - 1], b = reveal[i];
    rv.push(a.x, a.y, R.back, b.x, b.y, R.back, a.x, a.y, R.back - 0.35, b.x, b.y, R.back, b.x, b.y, R.back - 0.35, a.x, a.y, R.back - 0.35);
  }
  const revealGeo = new THREE.BufferGeometry();
  revealGeo.setAttribute('position', new THREE.Float32BufferAttribute(rv, 3));
  revealGeo.computeVertexNormals();
  parts.push(prep(revealGeo, COL.soffit, FRONT_PLAIN));
  const fl = R.front;
  for (const s of [-1, 1]) {
    const g = new THREE.PlaneGeometry(fl, R.frontHeight);
    at(g, s * A.wallHalfW, R.frontHeight / 2, fl / 2, 0, -s * Math.PI / 2);
    parts.push(prep(g, '#FFFFFF', FRONT_PLAIN));
  }
  return mergeGeometries(parts);
}

// The hall behind the arch: its side walls and the back wall round the doors, mapped onto the panelled atlas.
function hallGeometry() {
  const A = LAYOUT.arch, R = LAYOUT.room, D = LAYOUT.doors;
  const opts = { halfW: R.halfW, height: R.height };
  const parts = [];
  const len = -R.back - A.depth / 2;
  for (const s of [-1, 1]) {
    const g = new THREE.PlaneGeometry(len, R.height, 1, 1);
    at(g, s * R.halfW, R.height / 2, R.back + len / 2, 0, -s * Math.PI / 2);
    const p = g.attributes.position, uv = g.attributes.uv;
    for (let i = 0; i < p.count; i++) uv.setXY(i, ...sideWallUV(p.getZ(i) - R.back, p.getY(i), opts));
    parts.push(prep(g, '#FFFFFF'));
  }
  const back = new THREE.Shape();
  back.moveTo(-R.halfW, 0); back.lineTo(R.halfW, 0); back.lineTo(R.halfW, R.height); back.lineTo(-R.halfW, R.height); back.closePath();
  back.holes.push(new THREE.Path(archPath(D.halfW, D.springY, D.sill, 24)));
  const backGeo = new THREE.ShapeGeometry(back, 24);
  const p = backGeo.attributes.position, uv = backGeo.attributes.uv;
  for (let i = 0; i < p.count; i++) uv.setXY(i, ...backWallUV(p.getX(i), p.getY(i), opts));
  backGeo.translate(0, 0, R.back);
  parts.push(prep(backGeo, '#FFFFFF'));
  return mergeGeometries(parts);
}

// Coffered ceilings over the hall and the front room. UVs count coffers, 1.25 m each.
function ceilingGeometry() {
  const A = LAYOUT.arch, R = LAYOUT.room;
  const parts = [];
  const len = -R.back - A.depth / 2;
  const ceil = (w, d, y, z) => {
    const g = new THREE.PlaneGeometry(w, d, 1, 1);
    at(g, 0, y, z, Math.PI / 2);
    const p = g.attributes.position, uv = g.attributes.uv;
    for (let i = 0; i < p.count; i++) uv.setXY(i, (p.getX(i) + w / 2) / 1.25, (p.getZ(i) - z + d / 2) / 1.25);
    return prep(g, '#FFFFFF');
  };
  parts.push(ceil(R.halfW * 2, len, R.height, R.back + len / 2));
  parts.push(ceil(A.wallHalfW * 2, R.front, R.frontHeight, R.front / 2));
  return mergeGeometries(parts);
}

// Fluted pilasters with plain bases, and the hall's cornice. Bases and cornice sample the flat edge of the fluting.
function pilasterGeometry() {
  const A = LAYOUT.arch, R = LAYOUT.room;
  const parts = [];
  const pilaster = (x, z, y0, y1, w, d, face) => {
    const shaft = new THREE.BoxGeometry(w, y1 - y0, d);
    parts.push(prep(at(shaft, x, (y0 + y1) / 2, z + face * d / 2), COL.pilaster));
    parts.push(prep(at(new THREE.BoxGeometry(w + 0.14, 0.42, d + 0.08), x, 0.21, z + face * (d + 0.08) / 2), COL.pilaster, FLAT));
    parts.push(prep(at(new THREE.BoxGeometry(w + 0.08, 0.08, d + 0.05), x, 0.46, z + face * (d + 0.05) / 2), '#F1E2D9', FLAT));
  };
  for (const s of [-1, 1]) {
    pilaster(s * 4.45, A.depth / 2, 0.5, A.wallH - 0.9, 0.62, 0.14, 1);
    pilaster(s * 8.7, A.depth / 2, 0.5, A.wallH - 0.9, 0.62, 0.14, 1);
    pilaster(s * 1.98, R.back, 0.5, R.height - 0.95, 0.42, 0.1, 1);
    pilaster(s * 4.72, R.back, 0.5, R.height - 0.95, 0.42, 0.1, 1);
  }
  // the hall's cornice: a deep moulded band where the walls meet the ceiling
  const len = -R.back - A.depth / 2;
  for (const [h, d, y] of [[0.34, 0.2, R.height - 0.17], [0.1, 0.32, R.height - 0.4]]) {
    for (const s of [-1, 1]) parts.push(prep(at(new THREE.BoxGeometry(d, h, len), s * (R.halfW - d / 2), y, R.back + len / 2), '#F6ECE5', FLAT));
    parts.push(prep(at(new THREE.BoxGeometry(R.halfW * 2, h, d), 0, y, R.back + d / 2), '#F6ECE5', FLAT));
  }
  // the front room's cornice along the arch wall
  parts.push(prep(at(new THREE.BoxGeometry(A.wallHalfW * 2, 0.3, 0.34), 0, A.wallH - 0.15, A.depth / 2 + 0.17), '#F6ECE5', FLAT));
  parts.push(prep(at(new THREE.BoxGeometry(A.wallHalfW * 2, 0.1, 0.46), 0, A.wallH - 0.42, A.depth / 2 + 0.23), '#F6ECE5', FLAT));
  return mergeGeometries(parts);
}

function floorGeometry() {
  const R = LAYOUT.room, A = LAYOUT.arch;
  const parts = [
    wall(A.wallHalfW * 2, R.front, '#FFFFFF', (g) => at(g, 0, 0, R.front / 2, -Math.PI / 2)),
    wall(R.halfW * 2, -R.back, '#FFFFFF', (g) => at(g, 0, 0, R.back / 2, -Math.PI / 2)),
  ];
  for (const p of parts) { const uv = p.attributes.uv; for (let i = 0; i < uv.count; i++) uv.setXY(i, uv.getX(i) / 2, uv.getY(i) / 2); }
  return mergeGeometries(parts);
}

// Cloth and candles: the round table's floor-length cloth with a blush overlay, the ring box, candles everywhere.
function clothGeometry(candles) {
  const S = LAYOUT.stage;
  const A = LAYOUT.arch, R = LAYOUT.room;
  const p = [];
  // the runner up the front room to the arch: blush, with a fine ivory border
  const z0 = A.depth / 2 + 0.02, z1 = R.front - 1;
  for (const [w, y, c] of [[AISLE.halfW * 2, 0.005, '#EFCFC8'], [AISLE.halfW * 2 - 0.16, 0.006, '#FBF1EC'], [AISLE.halfW * 2 - 0.24, 0.007, '#F2D4CD']]) {
    p.push(prep(at(new THREE.PlaneGeometry(w, z1 - z0), 0, y, (z0 + z1) / 2, -Math.PI / 2), c));
  }
  // the stage, carpeted in ivory
  p.push(prep(at(new THREE.BoxGeometry(S.halfW * 2, S.h, S.z0 - S.z1), 0, S.h / 2, (S.z0 + S.z1) / 2), COL.carpet));
  const tx = -2.2, tz = -4.3, ty = S.h;
  // a floor-length cloth, flared and softly pleated at the hem
  const cloth = new THREE.CylinderGeometry(0.5, 0.58, 0.76, 40, 4, true);
  const cp = cloth.attributes.position;
  for (let i = 0; i < cp.count; i++) {
    const x = cp.getX(i), y = cp.getY(i), z = cp.getZ(i);
    const a = Math.atan2(z, x), k = (0.38 - y) / 0.76;
    const r = 1 + 0.035 * Math.sin(a * 14) * k;
    cp.setXYZ(i, x * r, y, z * r);
  }
  cloth.computeVertexNormals();
  p.push(prep(at(cloth, tx, ty + 0.38, tz), COL.cloth));
  p.push(prep(at(new THREE.CylinderGeometry(0.5, 0.5, 0.02, 40), tx, ty + 0.77, tz), COL.cloth));
  // the overlay: a blush square laid corner-on, its points hanging down
  const ov = new THREE.CylinderGeometry(0.62, 0.66, 0.3, 4, 1, true);
  p.push(prep(at(ov, tx, ty + 0.64, tz, 0, Math.PI / 4 + 0.18), COL.overlay));
  p.push(prep(at(new THREE.CylinderGeometry(0.51, 0.51, 0.012, 4), tx, ty + 0.785, tz, 0, Math.PI / 4 + 0.18), COL.overlay));
  // a velvet ring box, open
  p.push(prep(at(new THREE.BoxGeometry(0.1, 0.06, 0.09), tx + 0.05, ty + 0.82, tz + 0.18), COL.ringBox));
  p.push(prep(at(new THREE.BoxGeometry(0.1, 0.07, 0.015), tx + 0.05, ty + 0.875, tz + 0.13, -0.5), COL.ringBox));
  for (const [x, y, z, h] of candles) p.push(prep(at(new THREE.CylinderGeometry(0.022, 0.024, h, 10), x, y + h / 2, z), COL.candle));
  return mergeGeometries(p);
}

// Gold: plinths' urns, the flower pedestal, wall sconces, flower stands, candelabras, pilaster capitals, the stage's
// and the runner's trim, the table's trays, and the welcome sign's frame and chains.
function goldGeometry(candles, lamps, high) {
  const A = LAYOUT.arch, R = LAYOUT.room, S = LAYOUT.stage;
  const p = [];
  const seg = high ? 20 : 12;
  const urn = (x, y, z, s) => p.push(lathe([[0, 0], [0.32, 0], [0.34, 0.05], [0.22, 0.12], [0.2, 0.3], [0.36, 0.52], [0.4, 0.56], [0, 0.56]], seg, s).translate(x, y, z));
  for (const s of [-1, 1]) urn(s * 3.25, 0.3, 0.85, 1.0);
  // the flower pedestal: a fluted column on a stepped foot
  p.push(lathe([[0, 0], [0.3, 0], [0.3, 0.06], [0.24, 0.1], [0.2, 0.16], [0.15, 0.2], [0.13, 0.9], [0.17, 0.96], [0.26, 1.04], [0.32, 1.1], [0.32, 1.13], [0, 1.13]], seg)
    .translate(2.3, S.h, -4.4));
  // wall sconces: an oval back plate, three curving arms out to drip pans (their candles are in `candles`), a finial
  for (const [x, y, z, s] of lamps) {
    p.push(new THREE.CylinderGeometry(0.08 * s, 0.08 * s, 0.025, seg).rotateX(Math.PI / 2).scale(1, 1.7, 1).translate(x, y - 0.12 * s, z + 0.012));
    p.push(new THREE.SphereGeometry(0.035 * s, 10, 8).translate(x, y - 0.3 * s, z + 0.04 * s));
    for (const [cx, cy, cz] of lampCups(x, y, z, s)) {
      const arm = new THREE.CatmullRomCurve3([
        new THREE.Vector3(x, y - 0.14 * s, z + 0.02), new THREE.Vector3((x + cx) / 2, y - 0.22 * s, (z + cz) / 2 + 0.02 * s),
        new THREE.Vector3(cx, y - 0.12 * s, cz), new THREE.Vector3(cx, cy - 0.03 * s, cz),
      ], false, 'centripetal');
      p.push(bare(taperTube(arm, 12, 5, (t) => (0.014 - 0.004 * t) * s)));
      p.push(new THREE.CylinderGeometry(0.065 * s, 0.06 * s, 0.01 * s, 12).translate(cx, cy - 0.022 * s, cz));
    }
  }
  // flower stands along the aisle: a slender turned column with a dish on top
  for (const z of AISLE.stands) {
    for (const s of [-1, 1]) {
      p.push(lathe([[0, 0], [0.2, 0], [0.2, 0.03], [0.12, 0.07], [0.07, 0.14], [0.045, 0.3], [0.065, 0.36], [0.04, 0.42], [0.035, 1.0], [0.06, 1.05],
        [0.16, 1.12], [0.21, 1.18], [0.21, 1.2], [0, 1.2]], seg).translate(s * AISLE.standX, 0, z));
    }
  }
  // the runner's gold edges
  for (const s of [-1, 1]) p.push(new THREE.BoxGeometry(0.04, 0.01, R.front - 1 - A.depth / 2).translate(s * AISLE.halfW, 0.008, (R.front - 1 + A.depth / 2) / 2));
  // candelabras: five lights on curving arms above a turned stem
  for (const s of [-1, 1]) {
    const x = s * 2.6, z = -2.0, y0 = S.h;
    p.push(lathe([[0, 0], [0.22, 0], [0.22, 0.04], [0.12, 0.1], [0.06, 0.2], [0.045, 0.6], [0.08, 0.68], [0.045, 0.76], [0.04, 1.3], [0.07, 1.36], [0.05, 1.42], [0, 1.42]], seg).translate(x, y0, z));
    for (let i = 0; i < 4; i++) {
      const a = (i / 4) * Math.PI * 2 + Math.PI / 4;
      const arm = new THREE.CatmullRomCurve3([
        new THREE.Vector3(0, 1.3, 0), new THREE.Vector3(Math.cos(a) * 0.18, 1.22, Math.sin(a) * 0.18),
        new THREE.Vector3(Math.cos(a) * 0.32, 1.32, Math.sin(a) * 0.32), new THREE.Vector3(Math.cos(a) * 0.34, 1.46, Math.sin(a) * 0.34),
      ].map((v) => v.add(new THREE.Vector3(x, y0, z))), false, 'centripetal');
      p.push(bare(taperTube(arm, 12, 5, () => 0.016)));
      p.push(new THREE.CylinderGeometry(0.05, 0.025, 0.04, 10).translate(x + Math.cos(a) * 0.34, y0 + 1.48, z + Math.sin(a) * 0.34));
    }
    p.push(new THREE.CylinderGeometry(0.05, 0.025, 0.04, 10).translate(x, y0 + 1.44, z));
  }
  // capitals on every pilaster: an abacus over a flared bell with two scrolls
  const capital = (x, z, y, w, face) => {
    p.push(new THREE.BoxGeometry(w + 0.16, 0.06, 0.22).translate(x, y + 0.36, z + face * 0.11));
    p.push(new THREE.CylinderGeometry(w * 0.62, w * 0.42, 0.3, 4, 1).rotateY(Math.PI / 4).scale(1, 1, 0.35).translate(x, y + 0.18, z + face * 0.07));
    for (const sx of [-1, 1]) p.push(new THREE.TorusGeometry(0.06, 0.018, 5, 10).translate(x + sx * (w / 2 + 0.02), y + 0.26, z + face * 0.14));
    p.push(new THREE.BoxGeometry(w + 0.04, 0.04, 0.17).translate(x, y - 0.02, z + face * 0.085));
  };
  for (const s of [-1, 1]) {
    capital(s * 4.45, A.depth / 2, A.wallH - 0.9, 0.62, 1);
    capital(s * 8.7, A.depth / 2, A.wallH - 0.9, 0.62, 1);
    capital(s * 1.98, R.back, R.height - 0.95, 0.42, 1);
    capital(s * 4.72, R.back, R.height - 0.95, 0.42, 1);
  }
  // the stage's gold edge
  p.push(new THREE.BoxGeometry(S.halfW * 2 + 0.04, 0.04, 0.04).translate(0, S.h - 0.01, S.z0 + 0.01));
  for (const s of [-1, 1]) p.push(new THREE.BoxGeometry(0.04, 0.04, S.z0 - S.z1).translate(s * (S.halfW + 0.01), S.h - 0.01, (S.z0 + S.z1) / 2));
  // trays on the table: sweets, henna and gifts
  const tx = -2.2, tz = -4.3, ty = S.h + 0.79;
  for (const [dx, dz, r] of [[-0.22, -0.08, 0.16], [0.2, -0.12, 0.14]]) {
    p.push(new THREE.CylinderGeometry(r, r * 0.92, 0.03, seg).translate(tx + dx, ty + 0.01, tz + dz));
    p.push(new THREE.TorusGeometry(r, 0.01, 5, seg).rotateX(Math.PI / 2).translate(tx + dx, ty + 0.025, tz + dz));
  }
  // the welcome sign: a gold frame round the board, and two chains up to the ceiling
  const sign = roundedRectCurve(SIGN.w, SIGN.h, 0.16);
  const frame = bare(taperTube(sign, high ? 120 : 70, high ? 8 : 6, () => 0.035, true));
  p.push(frame.translate(SIGN.x, SIGN.y, SIGN.z + 0.03));
  for (const sx of [-1, 1]) {
    const x = SIGN.x + sx * (SIGN.w / 2 - 0.35);
    p.push(new THREE.CylinderGeometry(0.008, 0.008, R.height - (SIGN.y + SIGN.h / 2), 5).translate(x, (R.height + SIGN.y + SIGN.h / 2) / 2, SIGN.z));
    p.push(new THREE.TorusGeometry(0.03, 0.008, 4, 10).translate(x, SIGN.y + SIGN.h / 2 + 0.02, SIGN.z));
  }
  // candle cups for the table's candles
  for (const [x, y, z] of candles) p.push(new THREE.CylinderGeometry(0.04, 0.03, 0.03, 10).translate(x, y - 0.01, z));
  return mergeGeometries(p.map(bare));
}

// Where a sconce's three candles stand: either side, and one further out and higher in the middle.
function lampCups(x, y, z, s) {
  return [-1, 0, 1].map((k) => [x + k * 0.22 * s, y + (k === 0 ? 0.06 : 0) * s, z + (k === 0 ? 0.3 : 0.2) * s]);
}

function roundedRectCurve(w, h, r) {
  const pts = [];
  const corner = (cx, cy, a0) => { for (let i = 0; i <= 4; i++) { const a = a0 + (i / 4) * (Math.PI / 2); pts.push(new THREE.Vector3(cx + Math.cos(a) * r, cy + Math.sin(a) * r, 0)); } };
  corner(w / 2 - r, h / 2 - r, 0);
  corner(-w / 2 + r, h / 2 - r, Math.PI / 2);
  corner(-w / 2 + r, -h / 2 + r, Math.PI);
  corner(w / 2 - r, -h / 2 + r, Math.PI * 1.5);
  return new THREE.CatmullRomCurve3(pts, true, 'centripetal');
}

function doorFrameGeometry() {
  const D = LAYOUT.doors, R = LAYOUT.room;
  const p = [];
  const z = R.back - 0.02;
  const path = archPath(D.halfW + 0.05, D.springY, D.sill, 24);
  for (let i = 1; i < path.length; i++) {
    const a = path[i - 1], b = path[i];
    const len = a.distanceTo(b);
    const g = new THREE.BoxGeometry(len + 0.02, 0.1, 0.08);
    g.rotateZ(Math.atan2(b.y - a.y, b.x - a.x));
    g.translate((a.x + b.x) / 2, (a.y + b.y) / 2, z);
    p.push(prep(g, COL.bronze, FLAT));
  }
  p.push(prep(at(new THREE.BoxGeometry(D.halfW * 2, 0.06, 0.06), 0, D.springY, z - 0.1), COL.bronze, FLAT));
  for (let i = 1; i < 6; i++) {
    const a = Math.PI - (i / 6) * Math.PI;
    const g = new THREE.BoxGeometry(D.halfW, 0.03, 0.03);
    g.translate(D.halfW / 2, 0, 0); g.rotateZ(a); g.translate(0, D.springY, z - 0.1);
    p.push(prep(g, COL.bronze, FLAT));
  }
  return mergeGeometries(p);
}

// One leaf of the French doors, hinged at x = 0 and extending along +x: frame, glazing bars.
function leafGeometry(w, h) {
  const p = [];
  const bar = (x, y, bw, bh) => p.push(prep(at(new THREE.BoxGeometry(bw, bh, 0.05), x, y, 0), COL.bronze));
  bar(0.035, h / 2, 0.07, h); bar(w - 0.035, h / 2, 0.07, h);
  bar(w / 2, 0.05, w, 0.1); bar(w / 2, h - 0.035, w, 0.07);
  bar(w / 2, h * 0.3, w, 0.05);
  for (const k of [0.52, 0.74]) bar(w / 2, h * k, w, 0.03);
  bar(w / 2, h * 0.65, 0.03, h * 0.7);
  return mergeGeometries(p);
}

// Sheer chiffon dressing the back wall: a panel at each side tied back low, and three swags across the top.
function sheerGeometry(high) {
  const R = LAYOUT.room;
  const z = R.back + 0.14;
  const parts = [];
  const nx = high ? 36 : 20, ny = high ? 40 : 22;
  for (const s of [-1, 1]) {
    const g = new THREE.PlaneGeometry(1, 1, nx, ny);
    const p = g.attributes.position;
    for (let i = 0; i < p.count; i++) {
      const u = p.getX(i) + 0.5, v = p.getY(i) + 0.5; // u across from the wall's corner, v up
      const top = 7.7, tie = 1.35;
      const y = v * top;
      // the panel's width narrows to the tie-back and opens out above and below it
      const gather = y > tie ? 0.25 + 0.75 * Math.pow((y - tie) / (top - tie), 1.4) : 0.25 + 0.4 * ((tie - y) / tie);
      const x0 = R.halfW - 0.05, w = 1.7 * gather;
      const x = s * (x0 - u * w);
      const fold = Math.sin(u * (high ? 16 : 11) * Math.PI + s) * 0.06 * (1.2 - gather * 0.6);
      p.setXYZ(i, x, Math.max(0.02, y), z + fold + 0.05 * (1 - gather));
    }
    g.computeVertexNormals();
    parts.push(prep(g, '#F6D8D2'));
  }
  for (let k = 0; k < 3; k++) {
    const w = (R.halfW * 2) / 3, x0 = -R.halfW + k * w;
    const g = new THREE.PlaneGeometry(1, 1, nx, 6);
    const p = g.attributes.position;
    for (let i = 0; i < p.count; i++) {
      const u = p.getX(i) + 0.5, v = p.getY(i) + 0.5;
      const sag = Math.sin(u * Math.PI) * 0.75;
      const y = 7.75 - sag * (1 - v * 0.85) - (1 - v) * 0.12;
      p.setXYZ(i, x0 + u * w, y, z + 0.08 + Math.sin(u * Math.PI) * 0.18 * (1 - v) + Math.sin(v * 9 + u * 3) * 0.02);
    }
    g.computeVertexNormals();
    parts.push(prep(g, '#F3CEC7'));
  }
  return mergeGeometries(parts);
}

/* ---------------- the room ---------------- */

export function buildRoom({ scene, mats, flowers, quality }) {
  const high = quality === 'high';
  const group = new THREE.Group();
  scene.add(group);
  const A = LAYOUT.arch, R = LAYOUT.room, D = LAYOUT.doors, S = LAYOUT.stage;
  const rand = T.rng(321);

  const plaster = new THREE.Mesh(plasterGeometry(), new THREE.MeshStandardMaterial({
    vertexColors: true, map: frontWallTexture(high ? 72 : 40, { ...A, archHalfW: A.halfW }), roughness: 0.8, envMapIntensity: 0.45, side: THREE.DoubleSide,
  }));
  plaster.name = 'front wall';
  const hall = new THREE.Mesh(hallGeometry(), new THREE.MeshStandardMaterial({
    vertexColors: true, map: panelledWallTexture(high ? 96 : 56, { halfW: R.halfW, height: R.height, doorHalfW: D.halfW }), roughness: 0.78, envMapIntensity: 0.45,
  }));
  hall.name = 'panelled walls';
  const cofferMap = cofferTexture(high ? 256 : 128);
  const ceiling = new THREE.Mesh(ceilingGeometry(), new THREE.MeshStandardMaterial({ vertexColors: true, map: cofferMap, roughness: 0.85, envMapIntensity: 0.4, side: THREE.DoubleSide }));
  ceiling.name = 'coffered ceiling';
  const pilasters = new THREE.Mesh(mergeGeometries([pilasterGeometry(), doorFrameGeometry()]), new THREE.MeshStandardMaterial({ vertexColors: true, map: flutingTexture(), roughness: 0.6, envMapIntensity: 0.5 }));
  pilasters.name = 'pilasters';
  const bandMap = T.archBandTexture(high ? 256 : 128);
  const band = new THREE.Mesh(bandGeometry(), new THREE.MeshStandardMaterial({ map: bandMap, roughness: 0.75, envMapIntensity: 0.4 }));
  const floor = new THREE.Mesh(floorGeometry(), new THREE.MeshStandardMaterial({
    vertexColors: true, map: marbleTexture(high ? 1024 : 512), roughness: 0.14, metalness: 0.0, envMapIntensity: 0.85,
  }));
  floor.name = 'marble floor';
  const vc = new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.5, metalness: 0.25, envMapIntensity: 0.9 });

  // candles on the candelabras and the table, and their flames
  const candles = [];
  for (const s of [-1, 1]) {
    const x = s * 2.6, z = -2.0, y = S.h + 1.47;
    candles.push([x, y, z, 0.22]);
    for (let i = 0; i < 4; i++) {
      const a = (i / 4) * Math.PI * 2 + Math.PI / 4;
      candles.push([x + Math.cos(a) * 0.34, y + 0.03, z + Math.sin(a) * 0.34, 0.16]);
    }
  }
  for (const [dx, dz] of [[0.3, 0.2], [-0.05, -0.3]]) candles.push([-2.2 + dx, S.h + 0.81, -4.3 + dz, 0.12]);
  // sconces: two on the hall's back wall, two on the front wall between its pilasters ([x, y, z, scale])
  const lamps = [[-3.3, 3.0, R.back + 0.03, 1], [3.3, 3.0, R.back + 0.03, 1], [-6.575, 3.4, A.depth / 2 + 0.02, 1.4], [6.575, 3.4, A.depth / 2 + 0.02, 1.4]];
  for (const [x, y, z, s] of lamps) for (const [cx, cy, cz] of lampCups(x, y, z, s)) candles.push([cx, cy, cz, 0.14 * s]);
  const cloth = new THREE.Mesh(clothGeometry(candles), new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.8, envMapIntensity: 0.5 }));
  cloth.name = 'stage, cloth and candles';
  const gold = new THREE.Mesh(goldGeometry(candles, lamps, high), mats.gold);
  gold.name = 'room gold';

  // the welcome sign's board: blush acrylic with a soft sheen (a mirror shine would wash out the names on it)
  const signShape = new THREE.Shape();
  {
    const w = SIGN.w, h = SIGN.h, r = 0.16;
    signShape.moveTo(-w / 2 + r, -h / 2);
    signShape.lineTo(w / 2 - r, -h / 2); signShape.quadraticCurveTo(w / 2, -h / 2, w / 2, -h / 2 + r);
    signShape.lineTo(w / 2, h / 2 - r); signShape.quadraticCurveTo(w / 2, h / 2, w / 2 - r, h / 2);
    signShape.lineTo(-w / 2 + r, h / 2); signShape.quadraticCurveTo(-w / 2, h / 2, -w / 2, h / 2 - r);
    signShape.lineTo(-w / 2, -h / 2 + r); signShape.quadraticCurveTo(-w / 2, -h / 2, -w / 2 + r, -h / 2);
  }
  const board = new THREE.Mesh(
    new THREE.ExtrudeGeometry(signShape, { depth: 0.03, bevelEnabled: true, bevelThickness: 0.01, bevelSize: 0.01, bevelSegments: 2, curveSegments: 6 }),
    new THREE.MeshPhysicalMaterial({ color: '#FBE9E5', roughness: 0.4, metalness: 0, clearcoat: 0.5, clearcoatRoughness: 0.3, envMapIntensity: 0.55 }),
  );
  board.name = 'welcome sign';
  board.position.set(SIGN.x, SIGN.y, SIGN.z);

  const sheer = new THREE.Mesh(sheerGeometry(high), new THREE.MeshStandardMaterial({
    vertexColors: true, transparent: true, opacity: 0.8, side: THREE.DoubleSide, roughness: 0.7, envMapIntensity: 0.4, depthWrite: false,
  }));
  sheer.name = 'sheer drapes';

  group.add(plaster, hall, ceiling, pilasters, band, floor, cloth, gold, board, sheer);
  if (high) {
    for (const o of [cloth, gold, board]) { o.castShadow = true; o.receiveShadow = true; }
    floor.receiveShadow = true; hall.receiveShadow = true;
  }

  // the royal thrones, turned a touch towards each other
  const thrones = buildThrones({ quality, places: [[-0.8, S.h, -5.5, 0.1], [0.8, S.h, -5.5, -0.1]], gold: mats.gold });
  group.add(thrones);

  // crystal chandeliers over the stage, either side of the welcome sign
  const chandeliers = buildChandeliers({ quality, gold: mats.gold, ceiling: R.height, places: [[-2.5, 5.4, -4.0, 0.85], [2.5, 5.4, -4.0, 0.85]] });
  group.add(chandeliers);

  // soft shadows on the floor under everything that stands on it
  const blobs = [];
  const blob = (x, y, z, w, d) => blobs.push(at(new THREE.PlaneGeometry(w, d), x, y + 0.004, z, -Math.PI / 2));
  for (const s of [-1, 1]) {
    blob(s * 0.8, S.h, -5.55, 1.05, 0.95);
    blob(s * 2.6, S.h, -2.0, 0.7, 0.7);
    blob(s * 3.25, 0, 0.85, 1.4, 1.2);
  }
  blob(-2.2, S.h, -4.3, 1.5, 1.5);
  for (const z of AISLE.stands) for (const s of [-1, 1]) blob(s * AISLE.standX, 0.006, z, 0.75, 0.75);
  blob(2.3, S.h, -4.4, 0.9, 0.9);
  const shadowTex = T.glowTexture(128, 'rgba(70, 40, 30, 0.5)', 'rgba(70, 40, 30, 0)');
  const shadows = new THREE.Mesh(mergeGeometries(blobs.map(bare)), new THREE.MeshBasicMaterial({
    map: shadowTex, transparent: true, depthWrite: false, polygonOffset: true, polygonOffsetFactor: -2, toneMapped: false,
  }));
  shadows.name = 'contact shadows';
  group.add(shadows);

  // French doors: two leaves hinged at the sides of the opening, swinging outwards into the light
  const leafH = D.springY - D.sill;
  // One draw call for both: a leaf is symmetric about its own middle, so the right one is the same leaf shifted to
  // the left of its hinge rather than mirrored.
  const doors = new THREE.InstancedMesh(leafGeometry(D.halfW, leafH), vc, 2);
  doors.name = 'french doors';
  doors.frustumCulled = false;
  const swing = (angle) => {
    const m = new THREE.Matrix4(), r = new THREE.Matrix4(), t = new THREE.Matrix4();
    [-1, 1].forEach((s, i) => {
      m.makeTranslation(s * D.halfW, D.sill, D.z - 0.06).multiply(r.makeRotationY(-s * angle)).multiply(t.makeTranslation(s > 0 ? -D.halfW : 0, 0, 0));
      doors.setMatrixAt(i, m);
    });
    doors.instanceMatrix.needsUpdate = true;
  };
  swing(0);
  group.add(doors);

  // daylight beyond the doors, and soft shafts of it falling into the hall
  const glowMat = new THREE.MeshBasicMaterial({
    map: T.glowTexture(256, 'rgba(255, 250, 240, 1)', 'rgba(255, 240, 225, 0)'), transparent: true, opacity: 0.85,
    depthWrite: false, blending: THREE.AdditiveBlending, toneMapped: false, fog: false,
  });
  const glow = new THREE.Mesh(new THREE.PlaneGeometry(7, 7), glowMat);
  glow.position.set(0, 2.4, D.z - 0.6);
  group.add(glow);
  const shaftCanvas = T.canvas(64, 128);
  {
    const g = shaftCanvas.getContext('2d');
    const v = g.createLinearGradient(0, 0, 0, 128);
    v.addColorStop(0, 'rgba(255,246,228,0.9)'); v.addColorStop(1, 'rgba(255,246,228,0)');
    g.fillStyle = v; g.fillRect(0, 0, 64, 128);
    g.globalCompositeOperation = 'destination-in';
    const h = g.createLinearGradient(0, 0, 64, 0);
    h.addColorStop(0, 'rgba(0,0,0,0)'); h.addColorStop(0.5, 'rgba(0,0,0,1)'); h.addColorStop(1, 'rgba(0,0,0,0)');
    g.fillStyle = h; g.fillRect(0, 0, 64, 128);
  }
  const shafts = [];
  for (const [x, w, tilt] of [[-0.55, 0.9, 0.08], [0.1, 1.2, 0], [0.6, 0.8, -0.06]]) {
    const g = new THREE.PlaneGeometry(w, 5.2);
    g.translate(0, -2.6, 0);
    g.rotateX(-0.95); g.rotateZ(tilt);
    g.translate(x, D.springY + 0.4, D.z + 0.1);
    shafts.push(g);
  }
  const shaftMat = new THREE.MeshBasicMaterial({
    map: T.toTexture(shaftCanvas), transparent: true, opacity: 0.16, depthWrite: false, blending: THREE.AdditiveBlending,
    side: THREE.DoubleSide, toneMapped: false, fog: false,
  });
  const shaft = new THREE.Mesh(mergeGeometries(shafts), shaftMat);
  shaft.name = 'light shafts';
  if (high) group.add(shaft); // too faint to be worth a draw call on a phone

  // candle flames, and the warm light the wall lamps throw (the number of lights never changes after this)
  const flamePos = [];
  for (const [x, y, z, h] of candles) flamePos.push(x, y + h + 0.04, z);
  const flameGeo = new THREE.BufferGeometry();
  flameGeo.setAttribute('position', new THREE.Float32BufferAttribute(flamePos, 3));
  const flames = new THREE.Points(flameGeo, new THREE.PointsMaterial({
    map: T.glowTexture(128, 'rgba(255, 240, 200, 1)', 'rgba(255, 170, 80, 0)'), size: 0.2, transparent: true,
    depthWrite: false, blending: THREE.AdditiveBlending, toneMapped: false,
  }));
  group.add(flames);
  for (const s of [-1, 1]) {
    const l = new THREE.PointLight('#FFC88C', 3.2, 7.5, 1.6);
    l.position.set(s * 3.3, 3.35, R.back + 0.5);
    group.add(l);
  }
  if (high) {
    // a soft stage light from above the arch, so the thrones and the table cast real shadows
    const spot = new THREE.SpotLight('#FFF0DE', 26, 18, 0.55, 0.7, 1.3);
    spot.position.set(0, 7.6, 1.2);
    spot.target.position.set(0, 0.6, -5.4);
    spot.castShadow = true;
    spot.shadow.mapSize.set(1024, 1024);
    spot.shadow.bias = -0.0005;
    spot.shadow.normalBias = 0.02;
    group.add(spot, spot.target);
  }

  // flowers: a garland across the top of the opening, two great floor arrangements at the arch's feet, the pedestal's
  // bouquet, a posy on the table, and sprays on the welcome sign; hydrangea and baby's breath among the roses
  const pal = [PALETTE.peach, PALETTE.apricot, PALETTE.ivory, PALETTE.blush, PALETTE.peach, PALETTE.white];
  const puffs = [], breath = [];
  const filler = (c, r, h, n, seed) => {
    const fr = T.rng(seed);
    for (let i = 0; i < n; i++) {
      const u = fr() * Math.PI * 2, v = Math.acos(1 - fr() * 0.85);
      const p = new THREE.Vector3(Math.sin(v) * Math.cos(u) * r, Math.cos(v) * r * h, Math.sin(v) * Math.sin(u) * r).add(c);
      if (i % 2 === 0) puffs.push([p.x, p.y, p.z, 0.05 + fr() * 0.035, ['#FFFFFF', '#F7E3E8', '#EEF0F6', '#FBEFE6'][(i / 2) % 4]]);
      else breath.push(p.x * 1 + (fr() - 0.5) * r * 0.3, p.y + fr() * r * 0.15, p.z + (fr() - 0.5) * r * 0.3);
    }
  };
  const garlandCurve = new THREE.CatmullRomCurve3([
    [-2.72, 4.5], [-2.62, 5.35], [-1.9, 5.62], [-0.9, 5.5], [0, 5.42], [0.9, 5.5], [1.9, 5.62], [2.62, 5.35], [2.72, 4.5],
  ].map(([x, y]) => new THREE.Vector3(x, y, -0.48)), false, 'centripetal');
  flowers.addGarland(garlandCurve, { count: high ? 160 : 100, thickness: 0.34, palette: pal, seed: 4, face: new THREE.Vector3(0, -0.25, 1) });
  for (let i = 0; i < (high ? 70 : 40); i++) {
    const p = garlandCurve.getPointAt(rand());
    if (i % 3 === 0) puffs.push([p.x + (rand() - 0.5) * 0.3, p.y + (rand() - 0.5) * 0.3, p.z + 0.08, 0.045 + rand() * 0.03, ['#FFFFFF', '#F7E3E8', '#EEF0F6'][(i / 3) % 3]]);
    else breath.push(p.x + (rand() - 0.5) * 0.4, p.y + (rand() - 0.5) * 0.35, p.z + 0.1 + rand() * 0.1);
  }
  for (const s of [-1, 1]) {
    const c = new THREE.Vector3(s * 3.25, 0.95, 0.85);
    flowers.addBouquet(c, { radius: 0.8, count: high ? 96 : 64, palette: pal, height: 0.74, seed: s > 0 ? 7 : 8 });
    filler(c, 0.84, 0.76, high ? 90 : 54, s > 0 ? 70 : 80);
  }
  const ped = new THREE.Vector3(2.3, S.h + 1.36, -4.4);
  flowers.addBouquet(ped, { radius: 0.45, count: high ? 38 : 26, palette: pal, seed: 12 });
  filler(ped, 0.47, 1, high ? 40 : 24, 120);
  // a bouquet on each flower stand along the aisle
  AISLE.stands.forEach((z, i) => {
    for (const s of [-1, 1]) {
      const c = new THREE.Vector3(s * AISLE.standX, 1.38, z);
      flowers.addBouquet(c, { radius: 0.34, count: high ? 22 : 14, palette: pal, height: 0.62, seed: 40 + i * 2 + (s > 0 ? 1 : 0) });
      filler(c, 0.36, 0.64, high ? 24 : 14, 140 + i * 2 + (s > 0 ? 1 : 0));
    }
  });
  flowers.addBouquet(new THREE.Vector3(-2.35, S.h + 0.9, -4.42), { radius: 0.16, count: 9, palette: [PALETTE.blush, PALETTE.ivory], seed: 13, leaves: false });
  // sprays on the sign: up its top left corner and along its bottom right
  const spray = (pts, seed) => {
    const curve = new THREE.CatmullRomCurve3(pts.map(([x, y]) => new THREE.Vector3(SIGN.x + x, SIGN.y + y, SIGN.z + 0.12)), false, 'centripetal');
    flowers.addGarland(curve, { count: high ? 52 : 34, thickness: 0.32, palette: pal, seed, face: new THREE.Vector3(0, 0, 1) });
    for (let i = 0; i < (high ? 26 : 16); i++) {
      const p = curve.getPointAt(rand());
      if (i % 2) puffs.push([p.x + (rand() - 0.5) * 0.25, p.y + (rand() - 0.5) * 0.25, p.z + 0.06, 0.04 + rand() * 0.025, '#FFFFFF']);
      else breath.push(p.x + (rand() - 0.5) * 0.35, p.y + (rand() - 0.5) * 0.3, p.z + 0.1);
    }
  };
  spray([[-1.52, 0.41], [-1.94, 1.22], [-1.27, 1.37], [-0.55, 1.3]], 21);
  spray([[1.88, -0.23], [1.96, -1.25], [1.21, -1.35], [0.48, -1.3]], 22);

  // a hydrangea head: a ball of florets, its surface knobbly; the bumps are a function of position, so the corners the
  // faces share move together and the ball stays closed
  const puffGeo = new THREE.IcosahedronGeometry(1, high ? 2 : 1);
  {
    const p = puffGeo.attributes.position, v = new THREE.Vector3();
    for (let i = 0; i < p.count; i++) {
      v.fromBufferAttribute(p, i).normalize();
      const k = 0.86 + 0.14 * Math.sin(v.x * 7.1 + v.y * 3.3) * Math.sin(v.y * 6.3 + v.z * 5.7) + 0.06 * Math.sin(v.z * 11 + v.x * 4);
      p.setXYZ(i, v.x * k, v.y * k, v.z * k);
    }
    puffGeo.computeVertexNormals();
  }
  const hydrangea = new THREE.InstancedMesh(puffGeo, new THREE.MeshStandardMaterial({ roughness: 0.9, envMapIntensity: 0.5, flatShading: true }), puffs.length);
  hydrangea.name = 'hydrangea';
  {
    const m = new THREE.Matrix4(), q = new THREE.Quaternion(), e = new THREE.Euler(), sc = new THREE.Vector3(), c = new THREE.Color();
    puffs.forEach(([x, y, z, r, col], i) => {
      m.compose(new THREE.Vector3(x, y, z), q.setFromEuler(e.set(rand() * 3, rand() * 3, rand() * 3)), sc.set(r, r * 0.85, r));
      hydrangea.setMatrixAt(i, m);
      hydrangea.setColorAt(i, c.set(col));
    });
  }
  hydrangea.computeBoundingSphere();
  const breathGeo = new THREE.BufferGeometry();
  breathGeo.setAttribute('position', new THREE.Float32BufferAttribute(breath, 3));
  const babysBreath = new THREE.Points(breathGeo, new THREE.PointsMaterial({ color: '#FFFFFF', size: high ? 0.028 : 0.032, sizeAttenuation: true }));
  babysBreath.name = "baby's breath";
  group.add(hydrangea, babysBreath);

  let doorOpen = 0;
  return {
    group,
    doors,
    garlandCurve,
    drapeFrame: { left: -A.halfW, right: A.halfW, top: 7.35, bottom: S.h, z: -0.62 }, // the rod hides behind the arch's crown
    // where the welcome card's text sits: just in front of the sign's board
    signFrame: { pos: [SIGN.x, SIGN.y, SIGN.z + 0.05], maxW: SIGN.w - 0.4 },
    get doorOpen() { return doorOpen; },
    update(t, dt, camera) {
      // the doors open as the guest walks up to them, and close again if they turn back
      const o = smoothstep(-0.5, -6.5, camera.position.z);
      if (o !== doorOpen) {
        doorOpen = o;
        const ease = o * o * (3 - 2 * o);
        swing(ease * 1.75);
      }
      glowMat.opacity = 0.7 + 0.08 * Math.sin(t * 0.9);
      shaftMat.opacity = 0.13 + 0.03 * Math.sin(t * 0.6);
    },
  };
}
