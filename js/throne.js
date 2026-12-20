// The royal chairs: a pair of thrones with carved gold frames (curved legs, a scalloped apron, scrolled arms and a
// tall crested back with a crown on top) and tufted dusty-rose velvet. Everything gold is merged into one mesh and all the
// velvet into another, for both thrones together, so the pair costs two draw calls.
import * as THREE from 'three';
import { mergeGeometries } from 'three/addons/BufferGeometryUtils.js';
import { tuftedVelvetTextures } from './interior.js';

// A tube along `curve` whose radius follows radius(t), t from 0 to 1. Built like THREE.TubeGeometry.
export function taperTube(curve, segs, radial, radius, closed = false) {
  const frames = curve.computeFrenetFrames(segs, closed);
  const pos = [], nor = [], uv = [], idx = [];
  const P = new THREE.Vector3(), N = new THREE.Vector3();
  for (let i = 0; i <= segs; i++) {
    const t = i / segs;
    curve.getPointAt(closed && i === segs ? 0 : t, P);
    const r = radius(t);
    for (let j = 0; j <= radial; j++) {
      const v = (j / radial) * Math.PI * 2;
      const sin = Math.sin(v), cos = -Math.cos(v);
      N.set(0, 0, 0).addScaledVector(frames.normals[i], cos).addScaledVector(frames.binormals[i], sin).normalize();
      nor.push(N.x, N.y, N.z);
      pos.push(P.x + r * N.x, P.y + r * N.y, P.z + r * N.z);
      uv.push(t * 6, j / radial);
    }
  }
  for (let i = 1; i <= segs; i++) {
    for (let j = 1; j <= radial; j++) {
      const a = (radial + 1) * (i - 1) + (j - 1), b = (radial + 1) * i + (j - 1);
      const c = (radial + 1) * i + j, d = (radial + 1) * (i - 1) + j;
      idx.push(a, b, d, b, c, d);
    }
  }
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
  g.setAttribute('normal', new THREE.Float32BufferAttribute(nor, 3));
  g.setAttribute('uv', new THREE.Float32BufferAttribute(uv, 2));
  g.setIndex(idx);
  return g;
}

const V = (x, y, z) => new THREE.Vector3(x, y, z);
const curve = (pts) => new THREE.CatmullRomCurve3(pts.map((p) => V(...p)), false, 'centripetal');
// a flat spiral (a carved volute) starting at `at`, curling in the plane spanned by u and v
function volute(at, u, v, r0, turns, n = 14) {
  const pts = [];
  for (let i = 0; i <= n; i++) {
    const a = (i / n) * turns * Math.PI * 2;
    const r = r0 * Math.pow(0.55, a / (Math.PI * 2));
    pts.push(at.clone().addScaledVector(u, Math.cos(a) * r - r0).addScaledVector(v, Math.sin(a) * r));
  }
  return new THREE.CatmullRomCurve3(pts, false, 'centripetal');
}
const clean = (g) => {
  const n = g.index ? g.toNonIndexed() : g;
  for (const k of Object.keys(n.attributes)) if (!['position', 'normal', 'uv'].includes(k)) n.deleteAttribute(k);
  if (!n.attributes.uv) n.setAttribute('uv', new THREE.Float32BufferAttribute(new Float32Array(n.attributes.position.count * 2), 2));
  return n;
};
function roundedRect(w, h, r) {
  const s = new THREE.Shape();
  s.moveTo(-w / 2 + r, -h / 2);
  s.lineTo(w / 2 - r, -h / 2); s.quadraticCurveTo(w / 2, -h / 2, w / 2, -h / 2 + r);
  s.lineTo(w / 2, h / 2 - r); s.quadraticCurveTo(w / 2, h / 2, w / 2 - r, h / 2);
  s.lineTo(-w / 2 + r, h / 2); s.quadraticCurveTo(-w / 2, h / 2, -w / 2, h / 2 - r);
  s.lineTo(-w / 2, -h / 2 + r); s.quadraticCurveTo(-w / 2, -h / 2, -w / 2 + r, -h / 2);
  return s;
}

const SEAT = { w: 0.74, d: 0.6, y: 0.47 };
const BACK = { base: 0.55, z: -0.27, tilt: -0.1 };

// The outline of the back, from its bottom left corner up over the crest and down to its bottom right, in the back's
// own plane (x across, y up from the seat).
function backOutline() {
  const half = [[0.33, 0.0], [0.345, 0.25], [0.335, 0.62], [0.3, 0.86], [0.24, 0.96], [0.17, 0.97], [0.12, 1.03], [0.06, 1.13]];
  return [
    ...half.map(([x, y]) => new THREE.Vector2(-x, y)),
    new THREE.Vector2(0, 1.16),
    ...half.slice().reverse().map(([x, y]) => new THREE.Vector2(x, y)),
  ];
}

function throneParts(quality) {
  const high = quality === 'high';
  const seg = high ? 28 : 16, rad = high ? 8 : 6;
  const gold = [], velvet = [];
  const back = new THREE.Matrix4().makeRotationX(BACK.tilt).premultiply(new THREE.Matrix4().makeTranslation(0, BACK.base, BACK.z));

  /* legs: cabriole, swelling at the knee and narrowing to the ankle above a scrolled foot */
  for (const sx of [-1, 1]) {
    for (const sz of [-1, 1]) {
      const x = sx * (SEAT.w / 2 - 0.04), z = sz * (SEAT.d / 2 - 0.04);
      const out = sz > 0 ? 1 : 0.6;
      const leg = curve([[x, SEAT.y - 0.02, z], [x + sx * 0.05 * out, SEAT.y - 0.13, z + sz * 0.06 * out], [x - sx * 0.01, SEAT.y - 0.33, z - sz * 0.01], [x + sx * 0.025, 0.04, z + sz * 0.035]]);
      gold.push(taperTube(leg, seg, rad, (t) => 0.024 + 0.022 * Math.sin(Math.min(1, t * 1.6) * Math.PI) * (1 - t * 0.3)));
      const foot = new THREE.SphereGeometry(0.034, rad + 2, 6);
      foot.scale(1, 0.7, 1.25);
      foot.translate(x + sx * 0.025, 0.026, z + sz * 0.045);
      gold.push(foot);
    }
  }

  /* the seat rail, and a scalloped apron across the front with a carved shell in the middle */
  const rail = new THREE.CatmullRomCurve3([
    V(-SEAT.w / 2, SEAT.y, SEAT.d / 2), V(SEAT.w / 2, SEAT.y, SEAT.d / 2), V(SEAT.w / 2, SEAT.y, -SEAT.d / 2), V(-SEAT.w / 2, SEAT.y, -SEAT.d / 2),
  ], true, 'catmullrom', 0.05);
  gold.push(taperTube(rail, high ? 64 : 36, rad, () => 0.03, true));
  const apron = new THREE.Shape();
  const aw = SEAT.w - 0.04;
  apron.moveTo(-aw / 2, 0);
  apron.lineTo(aw / 2, 0);
  apron.lineTo(aw / 2, -0.08);
  apron.bezierCurveTo(aw * 0.36, -0.05, aw * 0.28, -0.12, aw * 0.16, -0.09);
  apron.bezierCurveTo(aw * 0.1, -0.08, aw * 0.08, -0.15, 0, -0.17);
  apron.bezierCurveTo(-aw * 0.08, -0.15, -aw * 0.1, -0.08, -aw * 0.16, -0.09);
  apron.bezierCurveTo(-aw * 0.28, -0.12, -aw * 0.36, -0.05, -aw / 2, -0.08);
  apron.closePath();
  const apronGeo = new THREE.ExtrudeGeometry(apron, { depth: 0.025, bevelEnabled: true, bevelThickness: 0.008, bevelSize: 0.008, bevelSegments: 2, curveSegments: high ? 12 : 6 });
  gold.push(apronGeo.clone().translate(0, SEAT.y - 0.015, SEAT.d / 2 - 0.02));
  for (const sx of [-1, 1]) {
    const side = apronGeo.clone().scale(0.78, 0.7, 1).rotateY(sx * Math.PI / 2).translate(sx * (SEAT.w / 2 - 0.02), SEAT.y - 0.015, 0);
    gold.push(side);
  }
  // the shell: a fan of ribs under the apron's dip
  for (let i = -3; i <= 3; i++) {
    const a = i * 0.32;
    const rib = new THREE.ConeGeometry(0.014, 0.085, 5);
    rib.translate(0, -0.0425, 0); rib.rotateZ(Math.PI + a); rib.translate(0, SEAT.y - 0.105, SEAT.d / 2 + 0.012);
    gold.push(rib);
  }

  /* the seat cushion, tufted */
  const cushion = new THREE.ExtrudeGeometry(roundedRect(SEAT.w - 0.08, SEAT.d - 0.06, 0.07), {
    depth: 0.05, bevelEnabled: true, bevelThickness: 0.035, bevelSize: 0.03, bevelSegments: high ? 4 : 2, curveSegments: high ? 8 : 4,
  });
  cushion.rotateX(-Math.PI / 2);
  cushion.translate(0, SEAT.y + 0.04, 0.01);
  velvet.push(cushion);

  /* the back: a gold frame round a tufted panel, a carved crest of scrolls and a crown on top */
  const outline = backOutline();
  const frameCurve = new THREE.CatmullRomCurve3(outline.map((p) => V(p.x, p.y, 0)), true, 'centripetal');
  const frame = taperTube(frameCurve, high ? 120 : 64, rad, (t) => 0.03 + 0.008 * Math.cos(t * Math.PI * 2), true);
  frame.applyMatrix4(back);
  gold.push(frame);
  const panelShape = new THREE.Shape(outline.map((p) => new THREE.Vector2(p.x * 0.88, 0.05 + p.y * 0.9)));
  const panel = new THREE.ExtrudeGeometry(panelShape, { depth: 0.04, bevelEnabled: true, bevelThickness: 0.035, bevelSize: 0.025, bevelSegments: high ? 4 : 2, curveSegments: 6 });
  panel.translate(0, 0, -0.045);
  panel.applyMatrix4(back);
  velvet.push(panel);
  // the back of the back, so it reads as a solid piece from the sides
  const rear = new THREE.ShapeGeometry(new THREE.Shape(outline));
  rear.rotateY(Math.PI);
  rear.translate(0, 0, -0.06);
  rear.applyMatrix4(back);
  gold.push(rear);
  // scrolls at the shoulders and either side of the crown
  const ux = V(1, 0, 0), uy = V(0, 1, 0);
  for (const sx of [-1, 1]) {
    const a = volute(V(sx * 0.24, 0.98, 0.03), ux.clone().multiplyScalar(-sx), uy, 0.06, 1.3);
    const b = volute(V(sx * 0.1, 1.1, 0.03), ux.clone().multiplyScalar(sx), uy.clone().negate(), 0.045, 1.2);
    for (const c of [a, b]) {
      const g = taperTube(c, high ? 24 : 14, rad - 2, (t) => 0.016 * (1 - t * 0.6));
      g.applyMatrix4(back);
      gold.push(g);
    }
    // a carved leaf running down each side of the frame
    const leaf = curve([[sx * 0.345, 0.3, 0.03], [sx * 0.37, 0.45, 0.04], [sx * 0.35, 0.6, 0.035]]);
    const lg = taperTube(leaf, 10, rad - 2, (t) => 0.02 * Math.sin(t * Math.PI));
    lg.applyMatrix4(back);
    gold.push(lg);
  }
  // the crown: a band, five points with pearls and an orb
  const crown = [];
  const cy = 1.19;
  crown.push(new THREE.CylinderGeometry(0.07, 0.06, 0.05, rad * 2, 1, true).translate(0, cy, 0.02));
  crown.push(new THREE.TorusGeometry(0.068, 0.008, 4, rad * 2).rotateX(Math.PI / 2).translate(0, cy - 0.024, 0.02));
  for (let i = 0; i < 5; i++) {
    const a = (i / 5) * Math.PI * 2;
    const x = Math.sin(a) * 0.066, z = 0.02 + Math.cos(a) * 0.066;
    crown.push(new THREE.ConeGeometry(0.016, 0.07, 5).translate(x, cy + 0.06, z));
    crown.push(new THREE.SphereGeometry(0.011, 6, 4).translate(x, cy + 0.1, z));
  }
  crown.push(new THREE.SphereGeometry(0.03, 10, 8).translate(0, cy + 0.085, 0.02));
  crown.push(new THREE.ConeGeometry(0.012, 0.06, 5).translate(0, cy + 0.14, 0.02));
  for (const g of crown) { g.applyMatrix4(back); gold.push(g); }

  /* arms: from the back, forward over the seat, ending in a scroll above a curved support */
  for (const sx of [-1, 1]) {
    const x = sx * (SEAT.w / 2 + 0.01);
    const arm = curve([[sx * 0.33, 0.86, -0.2], [x + sx * 0.02, 0.8, -0.05], [x + sx * 0.03, 0.77, 0.16], [x + sx * 0.02, 0.76, 0.27]]);
    gold.push(taperTube(arm, seg, rad, (t) => 0.026 + 0.006 * Math.sin(t * Math.PI)));
    const scroll = volute(V(x + sx * 0.02, 0.76, 0.27), V(0, 0, -1), V(0, -1, 0), 0.05, 1.4);
    gold.push(taperTube(scroll, high ? 22 : 12, rad, (t) => 0.026 * (1 - t * 0.55)));
    const post = curve([[x - sx * 0.01, SEAT.y, SEAT.d / 2 - 0.03], [x + sx * 0.03, 0.58, 0.29], [x + sx * 0.01, 0.66, 0.25], [x + sx * 0.02, 0.72, 0.27]]);
    gold.push(taperTube(post, 14, rad, (t) => 0.024 - 0.006 * Math.sin(t * Math.PI)));
    const pad = new THREE.ExtrudeGeometry(roundedRect(0.07, 0.3, 0.03), { depth: 0.012, bevelEnabled: true, bevelThickness: 0.02, bevelSize: 0.012, bevelSegments: 2, curveSegments: 3 });
    pad.rotateX(-Math.PI / 2);
    pad.translate(x + sx * 0.022, 0.8, 0.03);
    velvet.push(pad);
  }

  return { gold: gold.map(clean), velvet: velvet.map(clean) };
}

/** Thrones at each of `places` ([x, y, z, yaw]); `gold` is the shared gold material. */
export function buildThrones({ quality = 'low', places, gold }) {
  const group = new THREE.Group();
  group.name = 'thrones';
  const parts = throneParts(quality);
  const goldGeos = [], velvetGeos = [];
  for (const [x, y, z, yaw = 0] of places) {
    const m = new THREE.Matrix4().makeRotationY(yaw).setPosition(x, y, z);
    for (const g of parts.gold) goldGeos.push(g.clone().applyMatrix4(m));
    for (const g of parts.velvet) velvetGeos.push(g.clone().applyMatrix4(m));
    const marker = new THREE.Object3D();
    marker.name = 'throne';
    marker.position.set(x, y, z);
    group.add(marker);
  }
  const tex = tuftedVelvetTextures(quality === 'high' ? 512 : 256);
  const velvetMat = new THREE.MeshPhysicalMaterial({
    color: '#C97B86', map: tex.map, normalMap: tex.normal, normalScale: new THREE.Vector2(1.1, 1.1),
    roughness: 0.8, sheen: 1, sheenColor: new THREE.Color('#FFD6DC'), sheenRoughness: 0.4, envMapIntensity: 0.6,
  });
  const goldMesh = new THREE.Mesh(mergeGeometries(goldGeos), gold);
  goldMesh.name = 'throne gold';
  const velvetMesh = new THREE.Mesh(mergeGeometries(velvetGeos), velvetMat);
  velvetMesh.name = 'throne velvet';
  goldMesh.castShadow = velvetMesh.castShadow = quality === 'high';
  group.add(goldMesh, velvetMesh);
  return group;
}
