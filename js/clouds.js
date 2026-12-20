// Clouds: a sea of them far below the garden, banks the camera flies through beyond the French doors, a soft rim
// hiding the garden's underside, and great towers on the horizon. The puffs are camera-facing cards drawn in one
// call; each fades as the camera comes near, so flying through them is a soft whiteout, not a wall.
import * as THREE from 'three';
import * as T from './textures.js';
import { LAYOUT } from './layout.js';

// Four puff shapes in a 2×2 atlas. RGB carries baked shading (lit tops, soft shadowed bellies), alpha the density.
function puffAtlas(size = 512) {
  const c = T.canvas(size, size);
  const g = c.getContext('2d');
  const half = size / 2;
  const rand = T.rng(19);
  for (let k = 0; k < 4; k++) {
    const ox = (k % 2) * half, oy = Math.floor(k / 2) * half;
    // density: many overlapping soft balls, heavier towards a flattish base
    const n = 26 + k * 6;
    for (let i = 0; i < n; i++) {
      // kept well inside the cell, so no puff is cut off by the edge of its card
      const a = rand() * Math.PI * 2, d = Math.sqrt(rand()) * 0.2;
      const x = ox + half * (0.5 + Math.cos(a) * d * 1.2);
      const y = oy + half * (0.56 + Math.sin(a) * d * 0.7 - rand() * 0.08);
      const r = half * (0.1 + rand() * 0.1);
      // shading: lighter where the ball's top is, darker under it
      const gr = g.createRadialGradient(x, y - r * 0.35, r * 0.1, x, y, r);
      const lit = 0.78 + 0.22 * (1 - (y - oy) / half);
      const v = Math.round(255 * lit);
      gr.addColorStop(0, `rgba(${v},${v},${v},0.55)`);
      gr.addColorStop(0.6, `rgba(${v - 30},${v - 30},${v - 30},0.35)`);
      gr.addColorStop(1, `rgba(${v - 60},${v - 60},${v - 60},0)`);
      g.fillStyle = gr;
      g.beginPath(); g.arc(x, y, r, 0, Math.PI * 2); g.fill();
    }
  }
  const t = T.toTexture(c, { srgb: false });
  t.generateMipmaps = true;
  return t;
}

const PUFF_VERT = /* glsl */`
  attribute vec4 aPuff;   // xyz centre, w size
  attribute vec2 aInfo;   // atlas cell, tint (0 shadowed lilac … 1 sunlit)
  varying vec2 vUv; varying vec2 vLocal; varying float vFade; varying float vTint; varying float vDist;
  uniform float uNear;
  void main() {
    vec3 right = vec3(viewMatrix[0][0], viewMatrix[1][0], viewMatrix[2][0]);
    vec3 up = vec3(viewMatrix[0][1], viewMatrix[1][1], viewMatrix[2][1]);
    vec3 world = aPuff.xyz + (right * position.x + up * position.y * 0.62) * aPuff.w;
    float cell = aInfo.x;
    vUv = (uv + vec2(mod(cell, 2.0), floor(cell / 2.0))) * 0.5;
    vLocal = uv - 0.5;
    vTint = aInfo.y;
    vec4 mv = viewMatrix * vec4(world, 1.0);
    vDist = -mv.z;
    float dc = length(aPuff.xyz - cameraPosition);
    // fade out as the camera comes within reach of the puff, and if it is behind
    vFade = smoothstep(uNear, uNear + aPuff.w * 0.6, dc - aPuff.w * 0.25);
    gl_Position = projectionMatrix * mv;
  }`;
const PUFF_FRAG = /* glsl */`
  uniform sampler2D uMap; uniform vec3 uLit; uniform vec3 uShade; uniform vec3 uFog; uniform float uFar;
  varying vec2 vUv; varying vec2 vLocal; varying float vFade; varying float vTint; varying float vDist;
  void main() {
    vec4 t = texture2D(uMap, vUv);
    float a = t.a * vFade * smoothstep(0.5, 0.36, length(vLocal));
    if (a < 0.01) discard;
    vec3 col = mix(uShade, uLit, clamp(t.r * (0.75 + 0.35 * vTint), 0.0, 1.0));
    col = mix(col, uFog, smoothstep(uFar * 0.35, uFar, vDist) * 0.7);
    gl_FragColor = vec4(col, a);
    #include <tonemapping_fragment>
    #include <colorspace_fragment>
  }`;

const SEA_FRAG = /* glsl */`
  uniform float uTime; uniform vec3 uLit; uniform vec3 uShade; uniform vec3 uFog;
  varying vec3 vWorld; varying float vDist;
  float hash(vec2 p) { return fract(sin(dot(p, vec2(127.1, 311.7))) * 43758.5453); }
  float noise(vec2 p) {
    vec2 i = floor(p), f = fract(p); f = f * f * (3.0 - 2.0 * f);
    return mix(mix(hash(i), hash(i + vec2(1, 0)), f.x), mix(hash(i + vec2(0, 1)), hash(i + vec2(1, 1)), f.x), f.y);
  }
  float fbm(vec2 p) { float v = 0.0, a = 0.5; for (int i = 0; i < 5; i++) { v += a * noise(p); p *= 2.03; a *= 0.5; } return v; }
  void main() {
    vec2 p = vWorld.xz * 0.035 + vec2(uTime * 0.004, uTime * 0.002);
    float n = fbm(p);
    // billows: bright rounded tops, lilac hollows between them
    float b = smoothstep(0.32, 0.78, n + 0.15 * fbm(p * 3.0 + 4.0));
    vec3 col = mix(uShade, uLit, b);
    col = mix(col, uFog, smoothstep(40.0, 330.0, vDist));
    gl_FragColor = vec4(col, 1.0);
    #include <tonemapping_fragment>
    #include <colorspace_fragment>
  }`;

export function buildClouds({ scene, quality }) {
  const high = quality === 'high';
  const rand = T.rng(321);
  const lit = new THREE.Color('#FFFDF9'), shade = new THREE.Color('#EED9DF'), fog = new THREE.Color('#F6E4DC');
  const updaters = [];

  /* the sea of clouds */
  const sea = new THREE.Mesh(
    new THREE.PlaneGeometry(900, 900, 1, 1),
    new THREE.ShaderMaterial({
      uniforms: { uTime: { value: 0 }, uLit: { value: lit }, uShade: { value: shade }, uFog: { value: fog } },
      vertexShader: /* glsl */`
        varying vec3 vWorld; varying float vDist;
        void main() {
          vec4 w = modelMatrix * vec4(position, 1.0);
          vWorld = w.xyz;
          vec4 mv = viewMatrix * w;
          vDist = -mv.z;
          gl_Position = projectionMatrix * mv;
        }`,
      fragmentShader: SEA_FRAG,
    }),
  );
  sea.rotation.x = -Math.PI / 2;
  sea.position.set(0, LAYOUT.cloudSeaY, -150);
  sea.renderOrder = -5;
  scene.add(sea);
  updaters.push((t) => { sea.material.uniforms.uTime.value = t; });

  /* puffs */
  const puffs = [];
  const add = (x, y, z, size, tint = 0.6) => puffs.push([x, y, z, size, Math.floor(rand() * 4), tint]);
  // 1. the bank beyond the French doors, round the camera's way up and over
  const route = LAYOUT.passage.map((v) => new THREE.Vector3(...v.cam));
  const bank = new THREE.CatmullRomCurve3(route.slice(1));
  const nb = high ? 80 : 54;
  for (let i = 0; i < nb; i++) {
    // thickest just beyond the doors, thinning out as the camera climbs, gone before the garden
    const p = bank.getPointAt(Math.min(0.92, Math.pow(rand(), 1.4)));
    const a = rand() * Math.PI * 2;
    // a few right on the way, for a moment of white; the rest stand off it, with sky between them
    const d = i % 6 === 0 ? rand() * 1.5 : 3 + rand() * 8;
    add(p.x + Math.cos(a) * d * 1.5, p.y + Math.sin(a) * d * 0.6 - 0.8, p.z + (rand() - 0.5) * 4, 3 + rand() * 5, 0.5 + rand() * 0.5);
  }
  // 2. a soft rim round the garden island, hiding its underside
  const G = LAYOUT.garden;
  const nr = high ? 70 : 46;
  for (let i = 0; i < nr; i++) {
    const t = i / nr;
    let x, z;
    const per = 2 * (G.halfW * 2) + 2 * (G.z0 - G.z1);
    let d = t * per;
    if (d < G.halfW * 2) { x = -G.halfW + d; z = G.z0; } else if ((d -= G.halfW * 2) < G.z0 - G.z1) { x = G.halfW; z = G.z0 - d; } else if ((d -= G.z0 - G.z1) < G.halfW * 2) { x = G.halfW - d; z = G.z1; } else { d -= G.halfW * 2; x = -G.halfW; z = G.z1 + d; }
    add(x * 1.08 + (rand() - 0.5) * 2, G.y - 1.6 - rand() * 1.5, z + (rand() - 0.5) * 3, 5 + rand() * 4, 0.5 + rand() * 0.4);
  }
  // 3. puffs lying on the sea, and towers on the horizon
  const ns = high ? 70 : 44;
  for (let i = 0; i < ns; i++) add((rand() - 0.5) * 160, LAYOUT.cloudSeaY + 1 + rand() * 2, 10 - rand() * 220, 8 + rand() * 10, 0.3 + rand() * 0.6);
  const nh = high ? 46 : 30;
  for (let i = 0; i < nh; i++) {
    const a = -Math.PI / 2 + (rand() - 0.5) * Math.PI * 1.5, r = 130 + rand() * 150;
    const x = Math.cos(a) * r, z = -70 + Math.sin(a) * r;
    // towers stack two or three puffs
    const s = 22 + rand() * 26, lift = rand() * 10;
    add(x, lift, z, s, 0.5);
    add(x + (rand() - 0.5) * s * 0.4, lift + s * 0.35, z, s * 0.75, 0.85);
    if (rand() < 0.5) add(x + (rand() - 0.5) * s * 0.3, lift + s * 0.62, z, s * 0.5, 1);
  }

  const count = puffs.length;
  const geo = new THREE.InstancedBufferGeometry();
  const quad = new THREE.PlaneGeometry(1, 1);
  geo.index = quad.index;
  geo.setAttribute('position', quad.attributes.position);
  geo.setAttribute('uv', quad.attributes.uv);
  const aPuff = new THREE.InstancedBufferAttribute(new Float32Array(count * 4), 4);
  const aInfo = new THREE.InstancedBufferAttribute(new Float32Array(count * 2), 2);
  aPuff.setUsage(THREE.DynamicDrawUsage); aInfo.setUsage(THREE.DynamicDrawUsage);
  geo.setAttribute('aPuff', aPuff);
  geo.setAttribute('aInfo', aInfo);
  geo.instanceCount = count;
  const mat = new THREE.ShaderMaterial({
    uniforms: { uMap: { value: puffAtlas(high ? 512 : 256) }, uLit: { value: lit }, uShade: { value: shade }, uFog: { value: fog }, uFar: { value: 330 }, uNear: { value: 2.5 } },
    vertexShader: PUFF_VERT, fragmentShader: PUFF_FRAG,
    transparent: true, depthWrite: false,
  });
  const mesh = new THREE.Mesh(geo, mat);
  mesh.frustumCulled = false;
  scene.add(mesh);

  // Transparent cards must be drawn back to front. Re-sort when the camera has moved on a little.
  const order = puffs.map((_, i) => i);
  const dist = new Float32Array(count);
  const last = new THREE.Vector3(1e9, 0, 0);
  const write = () => {
    for (let k = 0; k < count; k++) {
      const p = puffs[order[k]];
      aPuff.setXYZW(k, p[0], p[1], p[2], p[3]);
      aInfo.setXY(k, p[4], p[5]);
    }
    aPuff.needsUpdate = true; aInfo.needsUpdate = true;
  };
  updaters.push((t, dt, camera) => {
    if (camera.position.distanceToSquared(last) < 1) return;
    last.copy(camera.position);
    const c = camera.position;
    for (let i = 0; i < count; i++) { const p = puffs[i]; dist[i] = (p[0] - c.x) ** 2 + (p[1] - c.y) ** 2 + (p[2] - c.z) ** 2; }
    order.sort((a, b) => dist[b] - dist[a]);
    write();
  });

  return {
    puffs: count,
    update(t, dt, camera) { for (const u of updaters) u(t, dt, camera); },
  };
}
