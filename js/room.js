// The arch room, modelled on the reference photo: a wide arch with a painted band opens onto a stage with two carved
// chairs, flowers and wall lamps, and arched French doors at the back glow with daylight. Static parts are merged
// by material and tinted with vertex colours, so the whole room is about a dozen draw calls.
import * as THREE from 'three';
import { mergeGeometries } from 'three/addons/BufferGeometryUtils.js';
import * as T from './textures.js';
import { LAYOUT } from './layout.js';
import { PALETTE } from './flora.js';

const COL = {
  archWall: '#F3E8D3', roomWall: '#ECD9B0', ceiling: '#F8F1E4', soffit: '#EEDFC4',
  ivory: '#F7F0E4', gold: '#C9A04E', blush: '#EDB9B1', cloth: '#B5485B', bronze: '#4A3B2E', candle: '#FFF8EC',
  carpet: '#FBF8F3',
};
const smoothstep = (a, b, x) => { const t = Math.min(1, Math.max(0, (x - a) / (b - a))); return t * t * (3 - 2 * t); };

// Ready a geometry for merging: non-indexed, with a flat vertex colour and UVs.
function prep(geo, color) {
  const g = geo.index ? geo.toNonIndexed() : geo;
  if (!g.attributes.uv) g.setAttribute('uv', new THREE.Float32BufferAttribute(new Float32Array(g.attributes.position.count * 2), 2));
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

// Every plaster surface: the arch wall (front face, soffit and back), the stage room and the front room.
function plasterGeometry() {
  const A = LAYOUT.arch, R = LAYOUT.room, D = LAYOUT.doors;
  const parts = [];
  const shape = new THREE.Shape();
  shape.moveTo(-A.wallHalfW, 0); shape.lineTo(A.wallHalfW, 0); shape.lineTo(A.wallHalfW, A.wallH); shape.lineTo(-A.wallHalfW, A.wallH); shape.closePath();
  shape.holes.push(new THREE.Path(archPath(A.halfW, A.springY, 0)));
  const archWall = new THREE.ExtrudeGeometry(shape, { depth: A.depth, bevelEnabled: false, curveSegments: 48 });
  archWall.translate(0, 0, -A.depth / 2);
  parts.push(prep(archWall, COL.archWall));

  // stage room: side walls, back wall round the door opening, ceiling
  const len = -R.back - A.depth / 2;
  parts.push(wall(len, R.height, COL.roomWall, (g) => at(g, -R.halfW, R.height / 2, R.back + len / 2, 0, Math.PI / 2)));
  parts.push(wall(len, R.height, COL.roomWall, (g) => at(g, R.halfW, R.height / 2, R.back + len / 2, 0, -Math.PI / 2)));
  parts.push(wall(R.halfW * 2, len, COL.ceiling, (g) => at(g, 0, R.height, R.back + len / 2, Math.PI / 2)));
  const back = new THREE.Shape();
  back.moveTo(-R.halfW, 0); back.lineTo(R.halfW, 0); back.lineTo(R.halfW, R.height); back.lineTo(-R.halfW, R.height); back.closePath();
  back.holes.push(new THREE.Path(archPath(D.halfW, D.springY, D.sill, 24)));
  const backGeo = new THREE.ShapeGeometry(back, 24);
  backGeo.translate(0, 0, R.back);
  parts.push(prep(backGeo, COL.roomWall));
  // the door's reveal: a short tunnel through the back wall's thickness
  const reveal = archPath(D.halfW, D.springY, D.sill, 24);
  const rv = [];
  for (let i = 1; i < reveal.length; i++) {
    const a = reveal[i - 1], b = reveal[i];
    rv.push(a.x, a.y, R.back, b.x, b.y, R.back, a.x, a.y, R.back - 0.35, b.x, b.y, R.back, b.x, b.y, R.back - 0.35, a.x, a.y, R.back - 0.35);
  }
  const revealGeo = new THREE.BufferGeometry();
  revealGeo.setAttribute('position', new THREE.Float32BufferAttribute(rv, 3));
  revealGeo.computeVertexNormals();
  parts.push(prep(revealGeo, COL.soffit));

  // front room: side walls and ceiling, deep enough for the camera's widest framing
  const fl = R.front;
  parts.push(wall(fl, R.frontHeight, COL.archWall, (g) => at(g, -A.wallHalfW, R.frontHeight / 2, fl / 2, 0, Math.PI / 2)));
  parts.push(wall(fl, R.frontHeight, COL.archWall, (g) => at(g, A.wallHalfW, R.frontHeight / 2, fl / 2, 0, -Math.PI / 2)));
  parts.push(wall(A.wallHalfW * 2, fl, COL.ceiling, (g) => at(g, 0, R.frontHeight, fl / 2, Math.PI / 2)));
  // a cornice line where the arch wall meets the ceiling
  parts.push(prep(at(new THREE.BoxGeometry(A.wallHalfW * 2, 0.22, 0.3), 0, A.wallH - 0.11, A.depth / 2 + 0.15), COL.soffit));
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

// A carved chair: ivory frame, blush cushions, gold crest and trim. One geometry, coloured per vertex; instanced twice.
function chairGeometry() {
  const p = [];
  const W = 0.68, Dp = 0.58, seatY = 0.5;
  for (const [x, z] of [[-1, 1], [1, 1], [-1, -1], [1, -1]]) {
    p.push(prep(at(new THREE.CylinderGeometry(0.03, 0.022, seatY, 8), x * (W / 2 - 0.05), seatY / 2, z * (Dp / 2 - 0.05)), COL.ivory));
  }
  p.push(prep(at(new THREE.BoxGeometry(W, 0.09, Dp), 0, seatY, 0), COL.ivory));
  p.push(prep(at(new THREE.BoxGeometry(W + 0.01, 0.025, 0.02), 0, seatY - 0.02, Dp / 2 + 0.005), COL.gold));
  p.push(prep(at(new THREE.BoxGeometry(W - 0.08, 0.09, Dp - 0.06), 0, seatY + 0.085, 0.01), COL.blush));
  // the back: a tall panel with a scalloped crest
  const back = (w, y0, y1, crest) => {
    const s = new THREE.Shape();
    s.moveTo(-w / 2, y0); s.lineTo(w / 2, y0); s.lineTo(w / 2, y1);
    s.bezierCurveTo(w / 2, y1 + crest * 0.6, w * 0.18, y1 + crest * 0.3, 0, y1 + crest);
    s.bezierCurveTo(-w * 0.18, y1 + crest * 0.3, -w / 2, y1 + crest * 0.6, -w / 2, y1);
    s.closePath();
    return s;
  };
  p.push(prep(at(new THREE.ExtrudeGeometry(back(W, seatY, 1.32, 0.22), { depth: 0.07, bevelEnabled: false, curveSegments: 10 }), 0, 0, -Dp / 2 - 0.02), COL.ivory));
  p.push(prep(at(new THREE.ExtrudeGeometry(back(W - 0.14, seatY + 0.12, 1.26, 0.14), { depth: 0.04, bevelEnabled: false, curveSegments: 10 }), 0, 0, -Dp / 2 + 0.04), COL.blush));
  p.push(prep(at(new THREE.SphereGeometry(0.05, 10, 8), 0, 1.56, -Dp / 2 + 0.02), COL.gold));
  p.push(prep(at(new THREE.TorusGeometry(0.075, 0.012, 6, 16), 0, 1.47, -Dp / 2 + 0.06), COL.gold));
  // arms
  for (const s of [-1, 1]) {
    p.push(prep(at(new THREE.BoxGeometry(0.06, 0.06, Dp * 0.9), s * (W / 2 - 0.02), seatY + 0.26, -0.02), COL.ivory));
    p.push(prep(at(new THREE.CylinderGeometry(0.022, 0.022, 0.26, 8), s * (W / 2 - 0.02), seatY + 0.13, Dp / 2 - 0.08), COL.ivory));
    p.push(prep(at(new THREE.SphereGeometry(0.035, 8, 6), s * (W / 2 - 0.02), seatY + 0.29, Dp * 0.43), COL.gold));
  }
  const g = mergeGeometries(p);
  g.scale(1.15, 1.15, 1.15);
  return g;
}

// The low table with its cloth and the engagement trays (gold, with sweets and gifts).
function tableGeometry() {
  const p = [];
  p.push(prep(at(new THREE.BoxGeometry(1.3, 0.74, 0.72), 0, 0.37, 0), COL.cloth));
  p.push(prep(at(new THREE.BoxGeometry(1.34, 0.05, 0.76), 0, 0.745, 0), '#C4596B'));
  const trays = [[-0.38, 0.05, 0.19, '#F2C4BE'], [0.0, -0.08, 0.22, '#FBF3E6'], [0.4, 0.06, 0.18, '#F4A97E']];
  for (const [x, z, r, top] of trays) {
    p.push(prep(at(new THREE.CylinderGeometry(r, r * 0.9, 0.035, 20), x, 0.79, z), COL.gold));
    p.push(prep(at(new THREE.TorusGeometry(r, 0.012, 6, 24), x, 0.805, z, Math.PI / 2), COL.gold));
    p.push(prep(at(new THREE.SphereGeometry(r * 0.75, 14, 8, 0, Math.PI * 2, 0, Math.PI / 2), x, 0.81, z), top));
  }
  // a tall gold vase between the trays
  p.push(prep(at(new THREE.LatheGeometry([[0, 0], [0.08, 0], [0.1, 0.06], [0.06, 0.2], [0.05, 0.3], [0.08, 0.36], [0, 0.36]].map(([x, y]) => new THREE.Vector2(x, y)), 14), 0.05, 0.77, 0.22), COL.gold));
  return mergeGeometries(p);
}

// Gold furniture: the plinths and urns under the flower stands, the tall pedestal, and the wall lamps.
function furnitureGeometry() {
  const p = [];
  const urn = (x, y, z, s) => p.push(prep(at(new THREE.LatheGeometry(
    [[0, 0], [0.32, 0], [0.34, 0.05], [0.22, 0.12], [0.2, 0.3], [0.36, 0.52], [0.4, 0.56], [0, 0.56]].map(([a, b]) => new THREE.Vector2(a * s, b * s)), 20), x, y, z), COL.gold));
  for (const s of [-1, 1]) {
    p.push(prep(at(new THREE.BoxGeometry(1.0, 0.3, 0.8), s * 3.25, 0.15, 0.85), COL.ivory));
    urn(s * 3.25, 0.3, 0.85, 1.0);
  }
  // tall pedestal on the right of the stage, balancing the table
  p.push(prep(at(new THREE.CylinderGeometry(0.16, 0.24, 1.1, 16), 2.3, 0.67, -4.4), COL.gold));
  p.push(prep(at(new THREE.CylinderGeometry(0.3, 0.3, 0.04, 20), 2.3, 1.24, -4.4), COL.gold));
  // wall lamps on the back wall: back plate, arm, three candles in cups
  for (const s of [-1, 1]) {
    const x = s * 3.0, y = 3.0, z = LAYOUT.room.back + 0.03;
    p.push(prep(at(new THREE.CylinderGeometry(0.1, 0.1, 0.03, 20), x, y, z + 0.015, Math.PI / 2), COL.gold));
    p.push(prep(at(new THREE.TorusGeometry(0.2, 0.014, 6, 16, Math.PI), x, y - 0.02, z + 0.2, 0, Math.PI / 2), COL.gold));
    for (const dx of [-0.2, 0, 0.2]) {
      const cz = z + 0.2 + (dx === 0 ? 0.2 : 0);
      p.push(prep(at(new THREE.CylinderGeometry(0.05, 0.03, 0.05, 10), x + dx, y + (dx === 0 ? 0.08 : 0.0), cz), COL.gold));
      p.push(prep(at(new THREE.CylinderGeometry(0.022, 0.022, 0.18, 8), x + dx, y + 0.11 + (dx === 0 ? 0.08 : 0.0), cz), COL.candle));
    }
  }
  return mergeGeometries(p);
}

function doorFrameGeometry() {
  const D = LAYOUT.doors, R = LAYOUT.room;
  const p = [];
  const z = R.back - 0.02;
  // casing round the opening and the fanlight's sunburst over the doors
  const path = archPath(D.halfW + 0.05, D.springY, D.sill, 24);
  for (let i = 1; i < path.length; i++) {
    const a = path[i - 1], b = path[i];
    const len = a.distanceTo(b);
    const g = new THREE.BoxGeometry(len + 0.02, 0.1, 0.08);
    g.rotateZ(Math.atan2(b.y - a.y, b.x - a.x));
    g.translate((a.x + b.x) / 2, (a.y + b.y) / 2, z);
    p.push(prep(g, COL.bronze));
  }
  p.push(prep(at(new THREE.BoxGeometry(D.halfW * 2, 0.06, 0.06), 0, D.springY, z - 0.1), COL.bronze));
  for (let i = 1; i < 6; i++) {
    const a = Math.PI - (i / 6) * Math.PI;
    const g = new THREE.BoxGeometry(D.halfW, 0.03, 0.03);
    g.translate(D.halfW / 2, 0, 0); g.rotateZ(a); g.translate(0, D.springY, z - 0.1);
    p.push(prep(g, COL.bronze));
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

/* ---------------- the room ---------------- */

export function buildRoom({ scene, mats, flowers, quality }) {
  const high = quality === 'high';
  const group = new THREE.Group();
  scene.add(group);
  const A = LAYOUT.arch, R = LAYOUT.room, D = LAYOUT.doors, S = LAYOUT.stage;

  const plasterMap = T.plasterTexture(high ? 512 : 256);
  plasterMap.repeat.set(0.33, 0.33);
  const plaster = new THREE.Mesh(plasterGeometry(), new THREE.MeshStandardMaterial({ vertexColors: true, map: plasterMap, roughness: 0.92, envMapIntensity: 0.4, side: THREE.DoubleSide }));
  const bandMap = T.archBandTexture(high ? 256 : 128);
  const band = new THREE.Mesh(bandGeometry(), new THREE.MeshStandardMaterial({ map: bandMap, roughness: 0.75, envMapIntensity: 0.4 }));
  const woodMap = T.woodFloorTexture(high ? 1024 : 512);
  const floor = new THREE.Mesh(floorGeometry(), new THREE.MeshStandardMaterial({ vertexColors: true, map: woodMap, roughness: 0.42, envMapIntensity: 0.6 }));
  const stage = new THREE.Mesh(
    prep(at(new THREE.BoxGeometry(S.halfW * 2, S.h, S.z0 - S.z1), 0, S.h / 2, (S.z0 + S.z1) / 2), COL.carpet),
    new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.95, envMapIntensity: 0.3 }),
  );
  const vc = new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.5, metalness: 0.25, envMapIntensity: 0.9 });
  const furniture = new THREE.Mesh(furnitureGeometry(), new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.32, metalness: 0.85, envMapIntensity: 1.1 }));
  const table = new THREE.Mesh(tableGeometry(), vc);
  table.position.set(-2.2, S.h, -4.3);
  table.rotation.y = 0.18;
  const chairs = new THREE.InstancedMesh(chairGeometry(), vc, 2);
  const m = new THREE.Matrix4();
  [-0.78, 0.78].forEach((x, i) => { chairs.setMatrixAt(i, m.makeTranslation(x, S.h, -5.5)); });
  const frame = new THREE.Mesh(doorFrameGeometry(), vc);
  group.add(plaster, band, floor, stage, furniture, table, chairs, frame);
  if (high) for (const o of [stage, furniture, table, chairs]) { o.castShadow = true; o.receiveShadow = true; }
  if (high) { floor.receiveShadow = true; plaster.receiveShadow = true; }

  // French doors: two leaves hinged at the sides of the opening, swinging outwards into the light
  const leafH = D.springY - D.sill;
  const leafGeo = leafGeometry(D.halfW, leafH);
  const doors = [-1, 1].map((s) => {
    const pivot = new THREE.Group();
    pivot.position.set(s * D.halfW, D.sill, D.z - 0.06);
    const leaf = new THREE.Mesh(leafGeo, vc);
    if (s > 0) leaf.scale.x = -1; // the right leaf extends back towards the middle
    pivot.add(leaf);
    group.add(pivot);
    return pivot;
  });

  // daylight beyond the doors: a soft glow that blooms the opening
  const glowMat = new THREE.MeshBasicMaterial({
    map: T.glowTexture(256, 'rgba(255, 250, 240, 1)', 'rgba(255, 240, 225, 0)'), transparent: true, opacity: 0.85,
    depthWrite: false, blending: THREE.AdditiveBlending, toneMapped: false, fog: false,
  });
  const glow = new THREE.Mesh(new THREE.PlaneGeometry(7, 7), glowMat);
  glow.position.set(0, 2.4, D.z - 0.6);
  group.add(glow);

  // candle flames, and the warm light they throw (the number of lights never changes after this)
  const flamePos = [];
  for (const s of [-1, 1]) for (const dx of [-0.2, 0, 0.2]) flamePos.push(s * 3.0 + dx, 3.0 + 0.24 + (dx === 0 ? 0.08 : 0), R.back + 0.23 + (dx === 0 ? 0.2 : 0));
  const flameGeo = new THREE.BufferGeometry();
  flameGeo.setAttribute('position', new THREE.Float32BufferAttribute(flamePos, 3));
  const flames = new THREE.Points(flameGeo, new THREE.PointsMaterial({
    map: T.glowTexture(128, 'rgba(255, 240, 200, 1)', 'rgba(255, 170, 80, 0)'), size: 0.22, transparent: true,
    depthWrite: false, blending: THREE.AdditiveBlending, toneMapped: false,
  }));
  group.add(flames);
  for (const s of [-1, 1]) {
    const l = new THREE.PointLight('#FFC88C', 3.5, 7.5, 1.6);
    l.position.set(s * 3.0, 3.35, R.back + 0.5);
    group.add(l);
  }

  // flowers: a garland across the top of the opening, two great floor arrangements at the arch's feet, and a
  // bouquet on the pedestal
  const pal = [PALETTE.peach, PALETTE.apricot, PALETTE.ivory, PALETTE.blush, PALETTE.peach, PALETTE.white];
  const garlandCurve = new THREE.CatmullRomCurve3([
    [-2.72, 4.5], [-2.62, 5.35], [-1.9, 5.62], [-0.9, 5.5], [0, 5.42], [0.9, 5.5], [1.9, 5.62], [2.62, 5.35], [2.72, 4.5],
  ].map(([x, y]) => new THREE.Vector3(x, y, -0.48)), false, 'centripetal');
  flowers.addGarland(garlandCurve, { count: high ? 150 : 95, thickness: 0.32, palette: pal, seed: 4, face: new THREE.Vector3(0, -0.25, 1) });
  for (const s of [-1, 1]) {
    flowers.addBouquet(new THREE.Vector3(s * 3.25, 0.95, 0.85), { radius: 0.78, count: high ? 90 : 60, palette: pal, height: 0.72, seed: s > 0 ? 7 : 8 });
  }
  flowers.addBouquet(new THREE.Vector3(2.3, 1.36, -4.4), { radius: 0.42, count: high ? 34 : 24, palette: pal, seed: 12 });
  flowers.addBouquet(new THREE.Vector3(-2.15, 1.12, -4.08), { radius: 0.18, count: 9, palette: [PALETTE.blush, PALETTE.ivory], seed: 13, leaves: false });

  let doorOpen = 0;
  return {
    group,
    doors,
    garlandCurve,
    drapeFrame: { left: -A.halfW, right: A.halfW, top: 7.35, bottom: S.h, z: -0.62 }, // the rod hides behind the arch's crown
    get doorOpen() { return doorOpen; },
    update(t, dt, camera) {
      // the doors open as the guest walks up to them, and close again if they turn back
      const o = smoothstep(2, -6, camera.position.z);
      if (o !== doorOpen) {
        doorOpen = o;
        const ease = o * o * (3 - 2 * o);
        doors[0].rotation.y = ease * 1.75;
        doors[1].rotation.y = -ease * 1.75;
      }
      glowMat.opacity = 0.7 + 0.08 * Math.sin(t * 0.9);
    },
  };
}
