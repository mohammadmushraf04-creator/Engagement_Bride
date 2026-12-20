// The gate: blush satin drapes drawn shut across the arch, daylight glowing through them, held where they meet by a
// gold medallion stamped with the Bismillah. Tapped, the medallion glows and breaks into sparks, the drapes sweep
// apart and tie back to the sides of the arch, and petals drift down from the garland.
import * as THREE from 'three';
import * as T from './textures.js';

export const OPENING = { glow: 0, part: 0.9, petals: 1.3, fly: 2.0 };

const TIE = 0.22;           // tie-back height, as a fraction of the drape's drop
const MEDALLION = { y: 2.1, r: 0.4 };

// A panel of cloth: s runs across it from its outer edge (0) to the middle of the arch (1), h from the floor (0) to
// the rod (1). The right panel's triangles are wound the other way so both face the guest.
function panelGeometry(segX, segY, mirrored) {
  const pos = [], uv = [], idx = [];
  for (let j = 0; j <= segY; j++) {
    for (let i = 0; i <= segX; i++) { pos.push(0, 0, 0); uv.push(i / segX, j / segY); }
  }
  for (let j = 0; j < segY; j++) {
    for (let i = 0; i < segX; i++) {
      const a = j * (segX + 1) + i, b = a + 1, c = a + segX + 1, d = c + 1;
      if (mirrored) idx.push(a, c, b, b, c, d); else idx.push(a, b, c, b, d, c);
    }
  }
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
  g.setAttribute('normal', new THREE.Float32BufferAttribute(new Float32Array(pos.length).fill(0), 3));
  g.setAttribute('uv', new THREE.Float32BufferAttribute(uv, 2));
  g.setIndex(idx);
  g.boundingSphere = new THREE.Sphere(new THREE.Vector3(0, 3.5, 0), 6);
  return g;
}

const DRAPE_GLSL = /* glsl */`
  uniform float uOpen; uniform float uTime; uniform float uSide; uniform float uGlow;
  uniform float uHalfW; uniform float uBottom; uniform float uTop; uniform float uZ;
  varying float vBack; varying float vFold;
  float gFold;
  // where a point of the cloth lies, for the panel's opening u
  vec3 drape(vec2 sh, float u) {
    float s = sh.x, h = sh.y;
    // inner cloth leaves first; the top stays nearer the rod
    float o = clamp(u * 1.35 - (1.0 - s) * 0.35, 0.0, 1.0);
    o = o * o * (3.0 - 2.0 * o) * (1.0 - 0.25 * smoothstep(0.75, 1.0, h));
    float closedX = uHalfW * (1.0 - s) - 0.05 * s;
    // gathered: narrow at the tie-back, swooping wider towards the rod, spreading a little onto the floor
    float gw = h > ${TIE.toFixed(2)}
      ? mix(0.32, 1.45, pow(smoothstep(${TIE.toFixed(2)}, 1.0, h), 1.6))
      : mix(0.32, 0.6, smoothstep(${TIE.toFixed(2)}, 0.0, h));
    float openX = uHalfW + 0.08 - s * gw;
    float x = uSide * mix(closedX, openX, o);
    float y = mix(uBottom, uTop, h);
    // folds: shallow when the cloth hangs flat, deep where it is gathered; a slow breath of air through them
    float amp = mix(0.06, 0.11, o) * (0.75 + 0.25 * sin(h * 3.1 + uSide));
    float folds = sin(s * mix(7.0, 12.0, o) * 6.2832 + uSide * 1.3 + h * 0.6);
    gFold = folds;
    float z = uZ + amp * folds + 0.018 * sin(uTime * 0.8 + h * 2.4 + s * 3.0) * (1.0 - 0.6 * o) + o * 0.05 * (1.0 - s);
    return vec3(x, y, z);
  }
`;

export class Drapes {
  constructor({ scene, world, quality }) {
    this.scene = scene;
    this.world = world;
    this.quality = quality;
    this._opened = false;
    const f = world.room.drapeFrame;
    this.frame = f;
    const high = quality === 'high';

    // the cloth
    this.uniforms = {
      uOpen: { value: 0 }, uTime: { value: 0 }, uGlow: { value: 1 },
      uHalfW: { value: (f.right - f.left) / 2 }, uBottom: { value: f.bottom }, uTop: { value: f.top }, uZ: { value: f.z },
    };
    this.panels = [-1, 1].map((side) => {
      const mat = world.mats.blushSatin.clone();
      mat.side = THREE.DoubleSide;
      const own = { ...this.uniforms, uSide: { value: side }, uOpen: { value: 0 } };
      mat.onBeforeCompile = (sh) => {
        Object.assign(sh.uniforms, own);
        sh.vertexShader = sh.vertexShader
          .replace('#include <common>', `#include <common>\n${DRAPE_GLSL}`)
          .replace('#include <beginnormal_vertex>', /* glsl */`
            vec3 p0 = drape(uv, uOpen);
            vFold = gFold;
            vec3 ps = drape(uv + vec2(0.004, 0.0), uOpen);
            vec3 ph = drape(uv + vec2(0.0, 0.004), uOpen);
            vec3 objectNormal = normalize(cross(ps - p0, ph - p0) * -uSide);
            if (objectNormal.z < 0.0) objectNormal = -objectNormal;
            // daylight shows through the cloth near the doors, and through the thin crests of the folds
            float dc = length(vec2(p0.x, p0.y - 2.6));
            vBack = uGlow * (0.35 + 0.65 * exp(-dc * dc / 7.0)) * (1.0 - 0.6 * clamp(uOpen * 1.5, 0.0, 1.0));`)
          .replace('#include <begin_vertex>', 'vec3 transformed = p0;');
        sh.fragmentShader = sh.fragmentShader
          .replace('#include <common>', '#include <common>\nvarying float vBack; varying float vFold;')
          // satin catches the light on the crests of its folds and falls into shadow in the hollows
          .replace('#include <color_fragment>', '#include <color_fragment>\ndiffuseColor.rgb *= 0.74 + 0.3 * (0.5 + 0.5 * vFold);')
          .replace('#include <emissivemap_fragment>', '#include <emissivemap_fragment>\ntotalEmissiveRadiance += vec3(1.0, 0.82, 0.74) * vBack * (0.38 + 0.22 * (0.5 - 0.5 * vFold));');
      };
      mat.customProgramCacheKey = () => `drape${side}`;
      const mesh = new THREE.Mesh(panelGeometry(high ? 48 : 28, high ? 64 : 40, side > 0), mat);
      mesh.frustumCulled = false;
      scene.add(mesh);
      return { mesh, mat, open: own.uOpen };
    });

    // a swagged valance across the top, under the arch's crown
    this.valance = new THREE.Mesh(this.valanceGeometry(), world.mats.blushSatin);
    scene.add(this.valance);

    // the medallion: a bevelled gold disc wearing the Bismillah of the groom's seal
    this.sealTex = T.sealTextures(high ? 1024 : 512);
    const R = MEDALLION.r;
    const shape = new THREE.Shape();
    shape.absarc(0, 0, R, 0, Math.PI * 2, false);
    const geo = new THREE.ExtrudeGeometry(shape, { depth: R * 0.12, bevelEnabled: true, bevelThickness: R * 0.1, bevelSize: R * 0.08, bevelSegments: 5, curveSegments: 64 });
    const p = geo.attributes.position, u = geo.attributes.uv, Rt = R * 1.1;
    for (let i = 0; i < p.count; i++) u.setXY(i, p.getX(i) / (2 * Rt) + 0.5, p.getY(i) / (2 * Rt) + 0.5);
    this.medalMat = new THREE.MeshPhysicalMaterial({
      map: this.sealTex.color, bumpMap: this.sealTex.height, bumpScale: 2.2, metalness: 0.55, roughness: 0.3,
      clearcoat: 0.6, clearcoatRoughness: 0.2, emissive: '#FFC35A', emissiveMap: this.sealTex.emissive, emissiveIntensity: 0.15,
    });
    this.medallion = new THREE.Mesh(geo, this.medalMat);
    this.medallion.position.set(0, MEDALLION.y, f.z + 0.16);
    scene.add(this.medallion);
    this.haloMat = new THREE.MeshBasicMaterial({
      map: T.glowTexture(256, 'rgba(255, 228, 160, 1)', 'rgba(255, 190, 90, 0)'), transparent: true, opacity: 0.25,
      depthWrite: false, blending: THREE.AdditiveBlending, toneMapped: false, fog: false,
    });
    this.halo = new THREE.Mesh(new THREE.PlaneGeometry(R * 4.2, R * 4.2), this.haloMat);
    this.halo.position.z = -0.02;
    this.medallion.add(this.halo);

    // a warm light in front of the drapes that makes the satin and the gold glint; it stays (switched off) after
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

  // Nothing to fit: the drapes stand in the room, and the camera is placed to frame them.
  layout() {}

  // Screen-space centre and radius of the medallion, for positioning the hint.
  medallionScreen(camera) {
    if (!this.medallion) return null;
    const c = this.medallion.getWorldPosition(new THREE.Vector3());
    const edge = c.clone().add(new THREE.Vector3(MEDALLION.r, 0, 0));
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
    if (this.medallion && !this._opened) {
      this.medalMat.emissiveIntensity = 0.08 + 0.12 * (0.5 + 0.5 * Math.sin(t * 2.2));
      this.medallion.rotation.y = this.tilt.x * 0.25;
      this.medallion.rotation.x = -this.tilt.y * 0.2;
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
    const [L, Rp] = this.panels;
    if (reduced) {
      tl.to(this.medallion.scale, { x: 0.001, y: 0.001, z: 0.001, duration: 0.3 }, 0)
        .to([L.open, Rp.open], { value: 1, duration: 0.8, ease: 'sine.inOut' }, 0.1)
        .to(this.uniforms.uGlow, { value: 0, duration: 0.6 }, 0.1);
      return tl;
    }
    const centre = this.medallion.getWorldPosition(new THREE.Vector3());
    const P = OPENING.part;
    // 1. the medallion is pressed and lights up, warm light gathering round it
    tl.to(this.medallion.rotation, { x: 0, y: 0, duration: 0.4, ease: 'power2.out' }, 0)
      .to(this.medallion.scale, { x: 0.9, y: 0.9, z: 0.7, duration: 0.14, yoyo: true, repeat: 1, ease: 'sine.inOut' }, 0)
      .to(this.medalMat, { emissiveIntensity: 1.8, duration: 0.8, ease: 'power2.out' }, 0.08)
      .to(this.haloMat, { opacity: 1, duration: 0.8, ease: 'power2.out' }, 0.1)
      .to(this.light, { intensity: 9, duration: 0.8, ease: 'power2.out' }, 0.1)
    // 2. it breaks into gold sparks
      .call(() => this.world.burst(centre, { count: 140, speed: 1.4, spread: 1.4, up: 0.35 }), null, P)
      .to(this.medallion.scale, { x: 1.25, y: 1.25, z: 1.25, duration: 0.12, ease: 'power1.out' }, P - 0.05)
      .to(this.medallion.scale, { x: 0.001, y: 0.001, z: 0.001, duration: 0.25, ease: 'power2.in' }, P + 0.07)
      .to(this.haloMat, { opacity: 0, duration: 0.6 }, P + 0.1)
      .to(this.light, { intensity: 0, duration: 1.6, ease: 'power1.in' }, P + 0.2)
    // 3. the drapes sweep apart, swinging a touch past their tie-backs before they settle
      .to(L.open, { value: 1.06, duration: 1.7, ease: 'power2.inOut' }, P)
      .to(Rp.open, { value: 1.06, duration: 1.7, ease: 'power2.inOut' }, P + 0.08)
      .to([L.open, Rp.open], { value: 1, duration: 0.6, ease: 'sine.out' }, P + 1.8)
      .to(this.uniforms.uGlow, { value: 0, duration: 1.4, ease: 'power1.inOut' }, P + 0.2)
    // 4. petals shaken loose from the garland drift down
      .call(() => { this.petals.mesh.visible = true; this.petals.t = 0; }, null, OPENING.petals);
    return tl;
  }

  // The gate is finished with: the medallion goes; the drapes stay, tied back, for the rest of the visit.
  dispose() {
    this._opened = true;
    for (const p of this.panels) p.open.value = 1;
    this.uniforms.uGlow.value = 0;
    this.light.intensity = 0;
    if (this.medallion) {
      this.scene.remove(this.medallion);
      this.medallion.geometry.dispose();
      this.halo.geometry.dispose();
      this.medalMat.dispose();
      this.haloMat.map.dispose(); this.haloMat.dispose();
      for (const t of Object.values(this.sealTex)) t.dispose();
      this.medallion = null;
    }
  }
}
