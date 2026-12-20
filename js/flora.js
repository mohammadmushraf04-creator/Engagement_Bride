// Roses and leaves in 3D, made in code. Every rose in a field is one instance of a single mesh and every leaf one
// instance of another, so a whole field of flowers (the room's, or the garden's) costs two draw calls.
import * as THREE from 'three';
import { rng } from './textures.js';

export const PALETTE = {
  blush: '#F2C4BE',
  peach: '#F4A97E',
  apricot: '#F7C59F',
  ivory: '#FBF3E6',
  white: '#FFFFFF',
  deep: '#E8939E',
  leaf: '#8FA37E',
};

// Petal rings from the bud outwards. Each ring: petal count; radius at the base and at the top; how much the petal
// bulges outward at mid-height; its height; how far its tip curls back (reflex); how far it twists round the
// centre from base to tip (the swirl of a rose's heart); and how dark it is (the heart sits in its own shadow).
const RINGS = {
  low: [
    { n: 3, r0: 0, r1: 0.05, bulge: 0.075, h: 0.3, reflex: 0, twist: 0.9, shade: 0.8 },
    { n: 4, r0: 0.04, r1: 0.19, bulge: 0.07, h: 0.32, reflex: 0.06, twist: 0.45, shade: 0.88 },
    { n: 4, r0: 0.08, r1: 0.36, bulge: 0.06, h: 0.26, reflex: 0.16, twist: 0.25, shade: 0.97 },
  ],
  high: [
    { n: 3, r0: 0, r1: 0.05, bulge: 0.075, h: 0.3, reflex: 0, twist: 0.9, shade: 0.8 },
    { n: 5, r0: 0.04, r1: 0.19, bulge: 0.07, h: 0.32, reflex: 0.06, twist: 0.45, shade: 0.88 },
    { n: 6, r0: 0.08, r1: 0.37, bulge: 0.06, h: 0.26, reflex: 0.16, twist: 0.25, shade: 0.97 },
  ],
};
const GRID = { low: [2, 3], high: [3, 4] }; // quads across, quads along each petal

/** A rose about one unit across, opening towards +Y. */
export function roseGeometry(quality = 'low') {
  const rings = RINGS[quality] || RINGS.low;
  const [cols, rows] = GRID[quality] || GRID.low;
  const pos = [], col = [], idx = [];
  const rand = rng(11);
  rings.forEach((ring) => {
    const span = ((Math.PI * 2) / ring.n) * 1.3; // petals overlap their neighbours
    const start = rand() * Math.PI * 2;
    for (let p = 0; p < ring.n; p++) {
      const centre = start + (p / ring.n) * Math.PI * 2;
      const stagger = (p % 2) * 0.012; // alternate petals sit a little further out, so their edges show
      const base = pos.length / 3;
      for (let j = 0; j <= rows; j++) {
        const v0 = j / rows;
        for (let i = 0; i <= cols; i++) {
          const u = i / cols - 0.5;
          // round the petal's top: its corners stop short of the middle
          const v = v0 * (1 - 0.12 * (2 * u) * (2 * u) * v0 * v0);
          const curl = Math.max(0, v - 0.55);
          const rad = ring.r0 + (ring.r1 - ring.r0) * v + ring.bulge * Math.sin(Math.PI * v) + ring.reflex * curl * curl * 6 + stagger;
          const y = ring.h * v - ring.reflex * curl * curl * 2.4;
          const a = centre + u * span * (0.5 + 0.5 * Math.sin(Math.PI * 0.5 * Math.min(1, v * 1.25))) + ring.twist * v;
          pos.push(Math.cos(a) * rad, y, Math.sin(a) * rad);
          const k = ring.shade * (0.78 + 0.22 * v);
          col.push(k, k, k);
        }
      }
      for (let j = 0; j < rows; j++) {
        for (let i = 0; i < cols; i++) {
          const a = base + j * (cols + 1) + i, b = a + 1, c = a + cols + 1, d = c + 1;
          idx.push(a, c, b, b, c, d);
        }
      }
    }
  });
  // a small disc closing the bloom's base, so nothing shows through its heart
  const hub = pos.length / 3;
  pos.push(0, 0.012, 0); col.push(0.7, 0.7, 0.7);
  for (let i = 0; i < 6; i++) {
    const a = (i / 6) * Math.PI * 2;
    pos.push(Math.cos(a) * 0.16, 0.012, Math.sin(a) * 0.16); col.push(0.72, 0.72, 0.72);
    idx.push(hub, hub + 1 + ((i + 1) % 6), hub + 1 + i);
  }
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
  g.setAttribute('color', new THREE.Float32BufferAttribute(col, 3));
  g.setIndex(idx);
  g.translate(0, -0.12, 0);
  g.computeVertexNormals();
  g.computeBoundingSphere();
  return g;
}

/** A leaf one unit long, growing from the origin along +X, folded along its midrib and drooping at the tip. */
export function leafGeometry() {
  const cols = 2, rows = 4;
  const pos = [], col = [], idx = [];
  for (let j = 0; j <= rows; j++) {
    const v = j / rows;
    const w = 0.2 * Math.sin(Math.PI * Math.min(1, v * 0.92 + 0.04)) * (v < 0.1 ? 0.6 : 1);
    for (let i = 0; i <= cols; i++) {
      const u = (i / cols) * 2 - 1;
      pos.push(v, Math.abs(u) * w * 0.35 - 0.22 * v * v, u * w);
      const k = 0.78 + 0.22 * v;
      col.push(k, k, k);
    }
  }
  for (let j = 0; j < rows; j++) {
    for (let i = 0; i < cols; i++) {
      const a = j * (cols + 1) + i, b = a + 1, c = a + cols + 1, d = c + 1;
      idx.push(a, c, b, b, c, d);
    }
  }
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
  g.setAttribute('color', new THREE.Float32BufferAttribute(col, 3));
  g.setIndex(idx);
  g.computeVertexNormals();
  return g;
}

const Y = new THREE.Vector3(0, 1, 0);
const X = new THREE.Vector3(1, 0, 0);

export class FlowerField {
  constructor({ scene, quality = 'low', maxRoses = 1500, maxLeaves = 1200 }) {
    const roseMat = new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.72, side: THREE.DoubleSide, envMapIntensity: 0.6 });
    const leafMat = new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.6, side: THREE.DoubleSide, envMapIntensity: 0.5 });
    this.roseMesh = new THREE.InstancedMesh(roseGeometry(quality), roseMat, maxRoses);
    this.leafMesh = new THREE.InstancedMesh(leafGeometry(), leafMat, maxLeaves);
    for (const m of [this.roseMesh, this.leafMesh]) {
      m.count = 0;
      m.instanceMatrix.setUsage(THREE.StaticDrawUsage);
      scene.add(m);
    }
    this.roseMesh.receiveShadow = true;
    this.max = { roses: maxRoses, leaves: maxLeaves };
    this._m = new THREE.Matrix4();
    this._q = new THREE.Quaternion();
    this._q2 = new THREE.Quaternion();
    this._s = new THREE.Vector3();
    this._c = new THREE.Color();
    this._warned = false;
  }

  _put(mesh, max, pos, quat, scale, color) {
    if (mesh.count >= max) {
      if (!this._warned) { console.warn('FlowerField is full; some flowers were left out'); this._warned = true; }
      return;
    }
    this._m.compose(pos, quat, this._s.setScalar(scale));
    mesh.setMatrixAt(mesh.count, this._m);
    mesh.setColorAt(mesh.count, this._c.set(color));
    mesh.count++;
  }

  /** One rose at pos, opening towards `up`, turned by `spin` about that axis. */
  addRose(pos, { scale = 0.12, color = PALETTE.blush, up = Y, spin = 0 } = {}) {
    this._q.setFromUnitVectors(Y, this._s.copy(up).normalize());
    this._q2.setFromAxisAngle(Y, spin);
    this._q.multiply(this._q2);
    this._put(this.roseMesh, this.max.roses, pos, this._q, scale, color);
  }

  /** One leaf at pos, pointing along `dir`. */
  addLeaf(pos, { scale = 0.1, dir = X, roll = 0, color = PALETTE.leaf } = {}) {
    this._q.setFromUnitVectors(X, this._s.copy(dir).normalize());
    this._q2.setFromAxisAngle(X, roll);
    this._q.multiply(this._q2);
    this._put(this.leafMesh, this.max.leaves, pos, this._q, scale, color);
  }

  /** A domed cluster of `count` roses, `radius` across its widest, with leaves tucked round its rim. */
  addBouquet(center, { radius = 0.3, count = 20, palette = [PALETTE.blush], dome = true, height = 0.8, seed = 1, leaves = true } = {}) {
    const rand = rng(seed * 7919 + 3);
    const cap = dome ? 0.82 : 0.25; // how far down the sphere the roses reach
    const size = Math.sqrt((2 * Math.PI * radius * radius * cap) / count) * 1.2;
    const p = new THREE.Vector3(), n = new THREE.Vector3();
    for (let i = 0; i < count; i++) {
      const t = (i + 0.5) / count;
      const polar = Math.acos(1 - t * cap);
      const az = i * 2.39996 + rand() * 0.3;
      n.set(Math.sin(polar) * Math.cos(az), Math.cos(polar), Math.sin(polar) * Math.sin(az));
      p.set(n.x * radius, n.y * radius * height, n.z * radius).add(center);
      const c = palette[Math.floor(rand() * palette.length)];
      this.addRose(p, { scale: size * (0.85 + rand() * 0.3), color: c, up: n, spin: rand() * 6.28 });
    }
    if (!leaves) return;
    const nl = Math.max(4, Math.round(count / 3));
    for (let i = 0; i < nl; i++) {
      const az = (i / nl) * Math.PI * 2 + rand() * 0.4;
      const out = new THREE.Vector3(Math.cos(az), -0.35 - rand() * 0.4, Math.sin(az));
      p.set(Math.cos(az) * radius * 0.82, -radius * height * 0.1, Math.sin(az) * radius * 0.82).add(center);
      this.addLeaf(p, { scale: radius * (0.7 + rand() * 0.3), dir: out, roll: rand() * 0.6 - 0.3 });
    }
  }

  /** Roses and leaves strung along a curve, mostly facing `face`. */
  addGarland(curve, { count = 60, thickness = 0.2, palette = [PALETTE.blush], seed = 1, face = new THREE.Vector3(0, 0, 1), size } = {}) {
    const rand = rng(seed * 104729 + 5);
    const len = curve.getLength();
    const s = size ?? Math.max(thickness * 0.55, (len / count) * 1.5);
    const p = new THREE.Vector3(), tan = new THREE.Vector3(), side = new THREE.Vector3(), up = new THREE.Vector3();
    for (let i = 0; i < count; i++) {
      const t = Math.min(1, Math.max(0, (i + rand()) / count));
      curve.getPointAt(t, p);
      curve.getTangentAt(t, tan);
      side.crossVectors(tan, face).normalize();
      p.addScaledVector(side, (rand() - 0.5) * thickness).addScaledVector(face, (rand() - 0.3) * thickness * 0.4);
      up.copy(face).addScaledVector(side, (rand() - 0.5) * 1.2).addScaledVector(tan, (rand() - 0.5) * 0.6);
      this.addRose(p, { scale: s * (0.8 + rand() * 0.4), color: palette[Math.floor(rand() * palette.length)], up, spin: rand() * 6.28 });
      if (rand() < 0.7) {
        const dir = tan.clone().multiplyScalar(rand() < 0.5 ? 1 : -1).addScaledVector(side, (rand() - 0.5) * 1.4);
        this.addLeaf(p.clone().addScaledVector(face, -thickness * 0.2), { scale: s * 1.3, dir, roll: rand() * 1.2 - 0.6 });
      }
    }
  }

  /** Upload what was placed. Call once, after the last flower. */
  finish() {
    for (const m of [this.roseMesh, this.leafMesh]) {
      m.instanceMatrix.needsUpdate = true;
      if (m.instanceColor) m.instanceColor.needsUpdate = true;
      // the field is culled as a whole when it is out of view: the room's flowers, seen from the garden
      m.computeBoundingSphere();
      m.frustumCulled = true;
    }
  }
}
