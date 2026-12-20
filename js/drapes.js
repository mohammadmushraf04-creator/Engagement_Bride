// The gate: a blush satin curtain hung across the arch, daylight glowing through it, and beside it a gold rope with a
// tassel, like the curtain of an old cinema hall. Pulled, the rope tugs down, the curtain rises on its cords in
// scalloped swags and gathers up under the arch's crown, and petals drift down from the garland.
import * as THREE from 'three';
import { mergeGeometries } from 'three/addons/BufferGeometryUtils.js';
import * as T from './textures.js';

// When things happen after the tap, in seconds: the rope is pulled at 0, the curtain begins to rise at `rise`.
export const OPENING = { rise: 0.35, petals: 1.3, fly: 2.0 };

// The festoon: six columns between seven cords. Hanging, the hem dips a little between the cords; raised, the cords
// lift it LIFT metres and each column swags lower in its middle.
const FESTOON = { cols: 6, lift: 5.5, sag0: 0.15, sag1: 0.55 };
// The pull rope hangs at the right of the opening from a pulley hidden behind the arch, its tassel at hand height.
const ROPE = { x: 2.62, top: 6.3, z: -0.36, knot: 1.75 };

const smoothstep = (a, b, x) => { const t = Math.min(1, Math.max(0, (x - a) / (b - a))); return t * t * (3 - 2 * t); };
const f2 = (v) => v.toFixed(2);

// The curtain's cloth: u runs across it from left to right, v from the hem (0) up to the rod (1).
function curtainGeometry(segX, segY) {
  const g = new THREE.PlaneGeometry(1, 1, segX, segY);
  g.boundingSphere = new THREE.Sphere(new THREE.Vector3(0, 3.7, -0.6), 6);
  return g;
}

const CURTAIN_GLSL = /* glsl */`
  uniform float uRise; uniform float uTime; uniform float uGlow;
  uniform float uLeft; uniform float uRight; uniform float uBottom; uniform float uTop; uniform float uZ;
  varying float vBack; varying float vFold;
  float gFold;
  // the hem's height across the curtain, for how far it has risen
  float hemAt(float u, float r) {
    float c = fract(u * ${f2(FESTOON.cols)});
    float sc = sin(3.14159265 * c); sc *= sc;
    float lift = mix(${f2(FESTOON.sag0)}, ${f2(FESTOON.lift)}, r);
    float sag = mix(${f2(FESTOON.sag0)}, ${f2(FESTOON.sag1)}, smoothstep(0.0, 0.35, r));
    return uBottom + lift - sag * sc;
  }
  vec3 drape(vec2 uv, float r) {
    float u = uv.x, v = uv.y;
    float hem = hemAt(u, r);
    // the cloth between the hem and the rod, gathered evenly as the hem rises
    float y = mix(hem, uTop, v);
    float k = (uTop - hem) / (uTop - uBottom), gat = 1.0 - k;
    float c = fract(u * ${f2(FESTOON.cols)});
    float x = mix(uLeft, uRight, u) - (uRight - uLeft) / ${f2(FESTOON.cols)} * 0.05 * gat * sin(6.2832 * c);
    // pleats down the length of the cloth, wandering a little as they fall
    float ph = u * ${f2(FESTOON.cols * 3)} * 6.2832 + 0.6 * sin(v * 5.0 + u * 9.0);
    float folds = 0.75 * sin(ph) + 0.25 * sin(ph * 2.1 + 1.7);
    // ruching: soft horizontal swags that dip in the middle of each column, faint while the curtain hangs and deep
    // as it bunches up
    float ruche = sin(v * 6.2832 * 11.0 + 1.6 * sin(3.14159265 * c) * gat);
    float rAmp = 0.012 + 0.07 * gat * (0.4 + 0.6 * sin(3.14159265 * c));
    // each column bellies forward in its middle as it swags, most of all near the hem
    float belly = 0.28 * gat * sin(3.14159265 * c) * (1.0 - v);
    gFold = clamp(folds * k + ruche * gat * 1.3, -1.0, 1.0);
    float z = uZ + 0.08 * (0.6 + 0.4 * k) * folds + rAmp * ruche + belly + 0.015 * sin(uTime * 0.8 + v * 2.4 + u * 3.0) * k;
    return vec3(x, y, z);
  }
`;

// The pull rope, in its own frame: hanging from y = 0 down to its knot, two strands twisted together, then the
// tassel: a knot, a ball, a cap and a full skirt of threads.
function ropeGeometry(high) {
  const parts = [];
  const len = ROPE.top - ROPE.knot, pitch = 0.13, r = 0.017;
  const n = Math.round((len / pitch) * (high ? 12 : 8));
  for (const ph of [0, Math.PI]) {
    const pts = [];
    for (let i = 0; i <= n; i++) {
      const y = -(i / n) * len, a = (y / pitch) * Math.PI * 2 + ph;
      pts.push(new THREE.Vector3(Math.cos(a) * r, y, Math.sin(a) * r));
    }
    parts.push(new THREE.TubeGeometry(new THREE.CatmullRomCurve3(pts), n, 0.022, high ? 7 : 5, false));
  }
  const y = -len;
  parts.push(new THREE.SphereGeometry(0.08, 16, 12).translate(0, y - 0.04, 0));
  parts.push(new THREE.CylinderGeometry(0.026, 0.026, 0.12, 8).translate(0, y - 0.16, 0));
  parts.push(new THREE.SphereGeometry(0.075, 16, 12).scale(1, 1.25, 1).translate(0, y - 0.29, 0));
  parts.push(new THREE.CylinderGeometry(0.068, 0.058, 0.06, 16).translate(0, y - 0.385, 0));
  const skirt = new THREE.CylinderGeometry(0.065, 0.17, 0.55, high ? 40 : 24, 4, true);
  const sp = skirt.attributes.position;
  for (let i = 0; i < sp.count; i++) {
    const px = sp.getX(i), py = sp.getY(i), pz = sp.getZ(i);
    const a = Math.atan2(pz, px), k = 1 + 0.1 * Math.sin(a * 18) * (0.275 - py) / 0.55;
    sp.setXYZ(i, px * k, py, pz * k);
  }
  skirt.computeVertexNormals();
  parts.push(skirt.translate(0, y - 0.69, 0));
  parts.push(new THREE.TorusGeometry(0.16, 0.016, 6, 32).rotateX(Math.PI / 2).translate(0, y - 0.95, 0));
  // the pulley it runs over, behind the arch
  parts.push(new THREE.TorusGeometry(0.07, 0.02, 8, 20).rotateY(Math.PI / 2).translate(0, 0.07, 0));
  const clean = parts.map((g) => {
    const m = g.index ? g.toNonIndexed() : g;
    for (const k of Object.keys(m.attributes)) if (k !== 'position' && k !== 'normal') m.deleteAttribute(k);
    return m;
  });
  return mergeGeometries(clean);
}

export class Drapes {
  constructor({ scene, world, quality }) {
    this.scene = scene;
    this.world = world;
    this.quality = quality;
    this._opened = false;
    const f = world.room.drapeFrame;
    this.frame = f;
    const high = quality === 'high';

    // the curtain
    this.uniforms = {
      uRise: { value: 0 }, uTime: { value: 0 }, uGlow: { value: 1 },
      uLeft: { value: f.left }, uRight: { value: f.right }, uBottom: { value: f.bottom }, uTop: { value: f.top }, uZ: { value: f.z },
    };
    const mat = world.mats.blushSatin.clone();
    mat.side = THREE.DoubleSide;
    mat.onBeforeCompile = (sh) => {
      Object.assign(sh.uniforms, this.uniforms);
      sh.vertexShader = sh.vertexShader
        .replace('#include <common>', `#include <common>\n${CURTAIN_GLSL}`)
        .replace('#include <beginnormal_vertex>', /* glsl */`
          vec2 cuv = uv;
          vec3 p0 = drape(cuv, uRise);
          vFold = gFold;
          vec3 ps = drape(cuv + vec2(0.003, 0.0), uRise);
          vec3 ph = drape(cuv + vec2(0.0, 0.003), uRise);
          vec3 objectNormal = normalize(cross(ps - p0, ph - p0));
          if (objectNormal.z < 0.0) objectNormal = -objectNormal;
          // daylight shows through the cloth near the doors, and through the thin crests of the folds
          float dc = length(vec2(p0.x, p0.y - 2.6));
          vBack = uGlow * (0.35 + 0.65 * exp(-dc * dc / 7.0)) * (1.0 - 0.6 * clamp(uRise * 1.5, 0.0, 1.0));`)
        .replace('#include <begin_vertex>', 'vec3 transformed = p0;');
      sh.fragmentShader = sh.fragmentShader
        .replace('#include <common>', '#include <common>\nvarying float vBack; varying float vFold;')
        // satin catches the light on the crests of its folds and falls into shadow in the hollows
        .replace('#include <color_fragment>', '#include <color_fragment>\ndiffuseColor.rgb *= 0.6 + 0.44 * (0.5 + 0.5 * vFold);')
        .replace('#include <emissivemap_fragment>', '#include <emissivemap_fragment>\ntotalEmissiveRadiance += vec3(1.0, 0.82, 0.74) * vBack * (0.2 + 0.32 * (0.5 + 0.5 * vFold));');
    };
    mat.customProgramCacheKey = () => 'festoon';
    this.curtain = new THREE.Mesh(curtainGeometry(high ? 108 : 72, high ? 80 : 48), mat);
    this.curtain.name = 'curtain';
    this.curtain.frustumCulled = false;
    scene.add(this.curtain);

    // a swagged valance across the top, under the arch's crown
    this.valance = new THREE.Mesh(this.valanceGeometry(), world.mats.blushSatin);
    scene.add(this.valance);

    // the pull rope: a pivot at its pulley (pulled down when tapped), and inside it a frame that sways
    this.rope = new THREE.Group();
    this.rope.name = 'pull rope';
    this.rope.position.set(ROPE.x, ROPE.top, ROPE.z);
    this.sway = new THREE.Group();
    this.sway.add(new THREE.Mesh(ropeGeometry(high), world.mats.gold));
    this.rope.add(this.sway);
    scene.add(this.rope);

    // a warm light in front of the curtain that makes the satin and the gold glint; it stays (switched off) after
    // opening, because changing the number of lights would make every material recompile at once
    this.light = new THREE.PointLight('#FFE2C8', 4, 9, 1.4);
    this.light.position.set(0, 2.8, 2.2);
    scene.add(this.light);

    this.petals = this.makePetals(high ? 70 : 40);
    this.tilt = new THREE.Vector2();
  }

  valanceGeometry() {
    const f = this.frame, segX = 72, segY = 8;
    const g = new THREE.PlaneGeometry(1, 1, segX, segY);
    const p = g.attributes.position;
    for (let i = 0; i < p.count; i++) {
      const u = p.getX(i) + 0.5, v = 0.5 - p.getY(i); // v: 0 at the rod, 1 at the hem
      const x = f.left + u * (f.right - f.left);
      // three swags hanging from the rod, each dipping lowest in its middle
      const dip = Math.pow(Math.sin(((x - f.left) / (f.right - f.left)) * Math.PI * 3), 2);
      const drop = 0.55 + 0.75 * dip;
      const y = f.top - v * drop;
      const z = f.z + 0.12 + 0.1 * Math.sin(v * Math.PI) * (0.5 + dip) + 0.025 * Math.sin(v * 22 + u * 6);
      p.setXYZ(i, x, y, z);
    }
    g.computeVertexNormals();
    return g;
  }

  makePetals(n) {
    const geo = new THREE.PlaneGeometry(0.1, 0.12);
    const mat = new THREE.MeshStandardMaterial({ map: T.petalTexture(), transparent: true, alphaTest: 0.2, side: THREE.DoubleSide, roughness: 0.7, depthWrite: false });
    const mesh = new THREE.InstancedMesh(geo, mat, n);
    mesh.frustumCulled = false;
    mesh.visible = false;
    const rand = T.rng(5);
    const cols = ['#F7CDB8', '#F9DCD6', '#FFFFFF', '#F4A97E'];
    const state = [];
    for (let i = 0; i < n; i++) {
      state.push({ p: new THREE.Vector3(), v: new THREE.Vector3(), r: new THREE.Euler(), w: new THREE.Vector3(rand() * 3, rand() * 2, rand() * 3), ph: rand() * 6.3, delay: rand() * 1.4, k: rand() });
      mesh.setColorAt(i, new THREE.Color(cols[i % cols.length]));
    }
    this.scene.add(mesh);
    return { mesh, state, t: -1 };
  }

  get opened() { return this._opened; }

  // Nothing to fit: the curtain hangs in the room, and the camera is placed to frame it.
  layout() {}

  /** The lowest point of the curtain's hem, in metres, as it hangs now (the middle of a swag). */
  hemY() {
    const r = this.uniforms.uRise.value;
    const lift = FESTOON.sag0 + (FESTOON.lift - FESTOON.sag0) * r;
    const sag = FESTOON.sag0 + (FESTOON.sag1 - FESTOON.sag0) * smoothstep(0, 0.35, r);
    return this.frame.bottom + lift - sag;
  }

  // Screen-space centre and radius of the tassel, for positioning the hint.
  handleScreen(camera) {
    const c = new THREE.Vector3(ROPE.x, ROPE.knot - 0.55, ROPE.z);
    const edge = c.clone().add(new THREE.Vector3(0.2, 0, 0));
    c.project(camera); edge.project(camera);
    return {
      x: (c.x * 0.5 + 0.5) * innerWidth,
      y: (-c.y * 0.5 + 0.5) * innerHeight,
      r: Math.max(14, Math.abs((edge.x - c.x) * 0.5 * innerWidth)),
    };
  }

  update(t, dt, pointer) {
    this.uniforms.uTime.value = t;
    const k = 1 - Math.exp(-dt * 4);
    this.tilt.x += (pointer.x - this.tilt.x) * k;
    this.tilt.y += (pointer.y - this.tilt.y) * k;
    // the rope stirs in the air, and leans a little away from the pointer
    this.sway.rotation.z = 0.012 * Math.sin(t * 1.1) - this.tilt.x * 0.015;
    this.sway.rotation.x = 0.008 * Math.sin(t * 0.8 + 1.0);
    if (!this._opened) {
      this.light.position.x = this.tilt.x * 2.2;
      this.light.position.y = 2.8 + this.tilt.y * 1.2;
    }
    // petals from the garland
    const P = this.petals;
    if (P.t >= 0) {
      P.t += dt;
      const curve = this.world.room.garlandCurve, m = new THREE.Matrix4(), q = new THREE.Quaternion(), one = new THREE.Vector3(1, 1, 1);
      let alive = false;
      P.state.forEach((s, i) => {
        const age = P.t - s.delay;
        if (age < 0) { s.p.set(0, -50, 0); } else {
          if (!s.born) { s.born = true; curve.getPointAt(s.k, s.p); s.p.z += 0.15; s.v.set((Math.random() - 0.5) * 0.3, -0.25, 0.25 + Math.random() * 0.3); }
          s.p.addScaledVector(s.v, dt);
          s.p.x += Math.sin(t * 2 + s.ph) * dt * 0.25;
          s.r.x += s.w.x * dt; s.r.y += s.w.y * dt; s.r.z += s.w.z * dt;
          if (s.p.y > 0.05) alive = true; else s.p.y = 0.04;
        }
        q.setFromEuler(s.r);
        m.compose(s.p, q, one);
        P.mesh.setMatrixAt(i, m);
      });
      P.mesh.instanceMatrix.needsUpdate = true;
      if (!alive && P.t > 3) { P.t = -1; }
    }
  }

  open({ reduced = false } = {}) {
    this._opened = true;
    const gsap = window.gsap;
    const tl = gsap.timeline();
    const U = this.uniforms;
    if (reduced) {
      tl.to(U.uRise, { value: 1, duration: 0.8, ease: 'sine.inOut' }, 0)
        .to(U.uGlow, { value: 0, duration: 0.6 }, 0)
        .to(this.light, { intensity: 0, duration: 0.6 }, 0);
      return tl;
    }
    const R = OPENING.rise;
    // 1. the rope is pulled down, then springs back and swings as the cords take the weight
    tl.to(this.rope.position, { y: ROPE.top - 0.32, duration: 0.28, ease: 'power2.in' }, 0)
      .to(this.rope.position, { y: ROPE.top, duration: 1.1, ease: 'elastic.out(1, 0.45)' }, 0.3)
      .to(this.rope.rotation, { z: 0.05, duration: 0.35, yoyo: true, repeat: 3, ease: 'sine.inOut' }, 0.3)
    // 2. the curtain rises on its cords, swagging as it goes, and the daylight through it fades
      .to(U.uRise, { value: 1, duration: 2.6, ease: 'power2.inOut' }, R)
      .to(U.uGlow, { value: 0, duration: 1.6, ease: 'power1.inOut' }, R + 0.2)
      .to(this.light, { intensity: 0, duration: 1.6, ease: 'power1.in' }, R + 0.4)
    // 3. petals shaken loose from the garland drift down
      .call(() => { this.petals.mesh.visible = true; this.petals.t = 0; }, null, OPENING.petals);
    return tl;
  }

  // The gate is finished with: the curtain stays up in its swags, and the rope by the arch, for the rest of the visit.
  dispose() {
    this._opened = true;
    this.uniforms.uRise.value = 1;
    this.uniforms.uGlow.value = 0;
    this.light.intensity = 0;
    this.rope.position.y = ROPE.top;
    this.rope.rotation.set(0, 0, 0);
  }
}
