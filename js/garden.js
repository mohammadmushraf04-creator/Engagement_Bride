// The heaven garden: a lawn floating on the clouds, a white aisle strewn with petals, banquet tables laid on both
// sides, bouquets on gold pedestals, a rose arch behind each card, a great rose arch behind the dua, a white domed
// gazebo at the end, and blossom trees, some of them on little islands drifting in the distance.
// Everything solid is merged per material and every flower is an instance, so the whole garden is about a dozen
// draw calls. It is hidden while the French doors are shut.
import * as THREE from 'three';
import { mergeGeometries } from 'three/addons/BufferGeometryUtils.js';
import * as T from './textures.js';
import { LAYOUT } from './layout.js';
import { FlowerField, PALETTE } from './flora.js';

const COL = {
  cloth: '#FFFDF9', runner: '#F2C4BE', porcelain: '#FFFFFF', charger: '#E2C68C', ivory: '#FBF5EA', marble: '#FDFBF7',
  candle: '#FFF8EC', trunk: '#8C6F66', grass: '#A9BC8C', rock: '#EBD9D2', rockDeep: '#D7BFC0', domeIn: '#FBE7E2',
};
const BLOSSOM = ['#F7C6CF', '#FBE3E8', '#FFFFFF', '#F2B5C0', '#FAD4C8'];
const TAN = Math.tan(THREE.MathUtils.degToRad(25)); // the camera's half field of view, vertically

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
// A rod from a to b.
function rod(a, b, r, seg = 6) {
  const d = new THREE.Vector3().subVectors(b, a);
  const g = new THREE.CylinderGeometry(r, r, d.length(), seg, 1, true);
  g.applyQuaternion(new THREE.Quaternion().setFromUnitVectors(new THREE.Vector3(0, 1, 0), d.clone().normalize()));
  g.translate((a.x + b.x) / 2, (a.y + b.y) / 2, (a.z + b.z) / 2);
  return g;
}

// The same surface seen from inside: winding reversed and normals turned inwards.
function inward(geo) {
  const g = geo.index ? geo.toNonIndexed() : geo;
  const p = g.attributes.position, n = g.attributes.normal;
  for (let i = 0; i < p.count; i += 3) {
    for (const a of [p, n]) {
      const x = a.getX(i + 1), y = a.getY(i + 1), z = a.getZ(i + 1);
      a.setXYZ(i + 1, a.getX(i + 2), a.getY(i + 2), a.getZ(i + 2));
      a.setXYZ(i + 2, x, y, z);
    }
  }
  for (let i = 0; i < n.count; i++) n.setXYZ(i, -n.getX(i), -n.getY(i), -n.getZ(i));
  return g;
}

/* ---------------- the lawn ---------------- */

const LAWN_GLSL = {
  head: /* glsl */`
    varying vec3 vWP;
    varying float vCamDist;
    float gHash(vec2 p) { return fract(sin(dot(p, vec2(127.1, 311.7))) * 43758.5453); }
    float gNoise(vec2 p) {
      vec2 i = floor(p), f = fract(p);
      vec2 u = f * f * (3.0 - 2.0 * f);
      return mix(mix(gHash(i), gHash(i + vec2(1, 0)), u.x), mix(gHash(i + vec2(0, 1)), gHash(i + vec2(1, 1)), u.x), u.y);
    }
    float gFbm(vec2 p) { float s = 0.0, a = 0.5; for (int i = 0; i < 4; i++) { s += a * gNoise(p); p *= 2.03; a *= 0.5; } return s; }
    vec3 toLin(vec3 c) { return pow(c, vec3(2.2)); }`,
  colour: /* glsl */`
    {
      float n = gFbm(vWP.xz * 0.22);
      float m = gFbm(vWP.xz * 1.7 + 7.0);
      vec3 g = mix(vec3(0.55, 0.66, 0.47), vec3(0.74, 0.80, 0.60), n);
      g = mix(g, vec3(0.86, 0.88, 0.70), smoothstep(0.58, 0.82, m) * 0.45);
      // tiny daisies and blush blooms in the grass, fading out with distance before they can shimmer
      vec2 cell = floor(vWP.xz * 7.0);
      float h = gHash(cell);
      vec2 inCell = fract(vWP.xz * 7.0) - 0.5;
      float dot_ = smoothstep(0.22, 0.12, length(inCell)) * (1.0 - smoothstep(6.0, 16.0, vCamDist));
      if (h > 0.965) g = mix(g, vec3(1.0, 0.97, 0.93), dot_);
      else if (h > 0.94) g = mix(g, vec3(0.98, 0.78, 0.80), dot_);
      // the rim rolls down into cloud
      g = mix(g, vec3(0.98, 0.95, 0.94), smoothstep(-0.05, -0.7, vWP.y));
      diffuseColor.rgb = toLin(g);
    }`,
};

function lawn(quality) {
  const G = LAYOUT.garden;
  const halfW = G.halfW + 1, z0 = G.z0 + 3, z1 = G.z1 - 3, r = 6;
  const s = new THREE.Shape();
  s.moveTo(-halfW + r, z1);
  s.lineTo(halfW - r, z1); s.quadraticCurveTo(halfW, z1, halfW, z1 + r);
  s.lineTo(halfW, z0 - r); s.quadraticCurveTo(halfW, z0, halfW - r, z0);
  s.lineTo(-halfW + r, z0); s.quadraticCurveTo(-halfW, z0, -halfW, z0 - r);
  s.lineTo(-halfW, z1 + r); s.quadraticCurveTo(-halfW, z1, -halfW + r, z1);
  const geo = new THREE.ExtrudeGeometry(s, {
    depth: 0.9, bevelEnabled: true, bevelThickness: 0.55, bevelSize: 0.9, bevelSegments: quality === 'high' ? 5 : 3, curveSegments: 8,
  });
  geo.rotateX(Math.PI / 2);
  geo.computeBoundingBox();
  geo.translate(0, G.y - geo.boundingBox.max.y, 0);
  const mat = new THREE.MeshStandardMaterial({ color: COL.grass, roughness: 0.95, envMapIntensity: 0.35 });
  mat.onBeforeCompile = (sh) => {
    sh.vertexShader = sh.vertexShader
      .replace('#include <common>', '#include <common>\nvarying vec3 vWP;\nvarying float vCamDist;')
      .replace('#include <project_vertex>', '#include <project_vertex>\nvWP = (modelMatrix * vec4(transformed, 1.0)).xyz;\nvCamDist = -mvPosition.z;');
    sh.fragmentShader = sh.fragmentShader
      .replace('#include <common>', `#include <common>\n${LAWN_GLSL.head}`)
      .replace('#include <color_fragment>', `#include <color_fragment>\n${LAWN_GLSL.colour}`);
  };
  const mesh = new THREE.Mesh(geo, mat);
  mesh.name = 'lawn';
  mesh.receiveShadow = true;
  return mesh;
}

/* ---------------- pieces ---------------- */

// A chiavari chair, its seat at the origin's height 0.45, facing +z. Frame and cushion are separate meshes.
function chairGeometry(high) {
  const f = [];
  const seg = high ? 6 : 4;
  const W = 0.4, D = 0.4, seat = 0.45, top = 0.92;
  for (const x of [-W / 2, W / 2]) {
    f.push(rod(new THREE.Vector3(x, 0, D / 2), new THREE.Vector3(x * 0.96, seat, D / 2 - 0.02), 0.014, seg));
    f.push(rod(new THREE.Vector3(x, 0, -D / 2), new THREE.Vector3(x * 0.96, top, -D / 2 - 0.04), 0.014, seg));
  }
  f.push(at(new THREE.BoxGeometry(W, 0.04, D), 0, seat - 0.02, 0));
  for (const y of [top - 0.02, 0.72, 0.56]) f.push(at(new THREE.BoxGeometry(W * 0.95, 0.025, 0.022), 0, y, -D / 2 - 0.035 * (y / top)));
  if (high) for (const x of [-0.1, 0, 0.1]) f.push(at(new THREE.BoxGeometry(0.016, top - 0.58, 0.016), x, (top + 0.56) / 2, -D / 2 - 0.03));
  for (const y of [0.16, 0.3]) f.push(at(new THREE.BoxGeometry(W * 0.95, 0.014, 0.014), 0, y, D / 2 - 0.01), at(new THREE.BoxGeometry(W * 0.95, 0.014, 0.014), 0, y, -D / 2 + 0.01));
  const frame = mergeGeometries(f.map((g) => (g.index ? g.toNonIndexed() : g)).map((g) => { for (const k of Object.keys(g.attributes)) if (k !== 'position' && k !== 'normal') g.deleteAttribute(k); return g; }));
  const cushion = at(new THREE.BoxGeometry(W * 0.92, 0.05, D * 0.92), 0, seat + 0.02, 0);
  return { frame, cushion };
}

// The outline of an arch, from the foot of one post, over the top and down the other, in the arch's own plane.
function archCurve(halfW, spring) {
  const pts = [new THREE.Vector3(-halfW, 0, 0), new THREE.Vector3(-halfW, spring * 0.5, 0), new THREE.Vector3(-halfW, spring, 0)];
  for (let i = 1; i < 8; i++) {
    const a = Math.PI - (i / 8) * Math.PI;
    pts.push(new THREE.Vector3(Math.cos(a) * halfW, spring + Math.sin(a) * halfW, 0));
  }
  pts.push(new THREE.Vector3(halfW, spring, 0), new THREE.Vector3(halfW, spring * 0.5, 0), new THREE.Vector3(halfW, 0, 0));
  return new THREE.CatmullRomCurve3(pts, false, 'centripetal');
}

/* ---------------- the garden ---------------- */

export function buildGarden({ scene, mats, quality, stations }) {
  const high = quality === 'high';
  const G = LAYOUT.garden;
  const group = new THREE.Group();
  group.name = 'garden';
  scene.add(group);
  const rand = T.rng(2027);
  // the garden's own flowers, so they can be hidden with it and culled from the room
  const flowers = new FlowerField({ scene: group, quality, maxRoses: high ? 2900 : 1400, maxLeaves: high ? 1500 : 760 });
  const pal = [PALETTE.blush, PALETTE.peach, PALETTE.apricot, PALETTE.ivory, PALETTE.white, PALETTE.blush];
  const palSoft = [PALETTE.blush, PALETTE.ivory, PALETTE.white, PALETTE.apricot];

  const soft = [];   // cloths, porcelain, the gazebo: vertex-coloured, matte
  const gold = [];   // pedestals, candle holders, arch frames, the aisle's borders
  const earth = [];  // trunks and the little islands, vertex-coloured
  const blossoms = []; // [x, y, z, scale, colour]

  group.add(lawn(quality));

  /* the aisle: a white runner from the head of the garden to the gazebo steps, with gold edges and petals */
  const aisle = { z0: G.z0 - 2, z1: -117.6, half: 1.1 };
  const runner = new THREE.Mesh(
    at(new THREE.PlaneGeometry(aisle.half * 2, aisle.z0 - aisle.z1), 0, G.y + 0.012, (aisle.z0 + aisle.z1) / 2, -Math.PI / 2),
    new THREE.MeshStandardMaterial({ color: '#FFFDF8', roughness: 0.9, envMapIntensity: 0.4, polygonOffset: true, polygonOffsetFactor: -1 }),
  );
  runner.name = 'aisle';
  runner.receiveShadow = true;
  group.add(runner);
  for (const s of [-1, 1]) gold.push(at(new THREE.BoxGeometry(0.05, 0.012, aisle.z0 - aisle.z1), s * (aisle.half - 0.02), G.y + 0.016, (aisle.z0 + aisle.z1) / 2));

  const petalN = high ? 520 : 260;
  const petals = new THREE.InstancedMesh(
    at(new THREE.PlaneGeometry(0.085, 0.1), 0, 0, 0, -Math.PI / 2),
    new THREE.MeshStandardMaterial({ map: T.petalTexture(), alphaTest: 0.35, side: THREE.DoubleSide, roughness: 0.75 }),
    petalN,
  );
  petals.name = 'aisle petals';
  {
    const m = new THREE.Matrix4(), q = new THREE.Quaternion(), e = new THREE.Euler(), sc = new THREE.Vector3();
    const onRug = Math.round(petalN * 0.18);
    for (let i = 0; i < petalN; i++) {
      let x = (rand() - 0.5) * aisle.half * 2.3, z = aisle.z1 + rand() * (aisle.z0 - aisle.z1), y = G.y;
      if (i < onRug) {
        // the last of them scattered over the gazebo's rug
        const a = rand() * Math.PI * 2, r = Math.sqrt(rand()) * 2.4;
        x = Math.cos(a) * r; z = -122 + Math.sin(a) * r; y = G.y + 0.26;
      }
      e.set((rand() - 0.5) * 0.3, rand() * 6.28, (rand() - 0.5) * 0.3);
      m.compose(new THREE.Vector3(x, y + 0.02 + rand() * 0.006, z), q.setFromEuler(e), sc.setScalar(0.8 + rand() * 0.6));
      petals.setMatrixAt(i, m);
      petals.setColorAt(i, new THREE.Color(['#F4B9B5', '#FFFFFF', '#F7CDB8', '#F2C4BE'][i % 4]));
    }
  }
  group.add(petals);

  /* banquet tables down both sides, white cloths, gold chairs, roses on every table */
  const rows = high ? [5.9, 8.3] : [6.0];
  const tables = [];
  for (let z = -52; z > -110; z -= 8.5) for (const x of rows) for (const s of [-1, 1]) tables.push([s * x, z - 3]);
  const chairs = [];
  const L = 5.4, TW = 0.95;
  for (const [cx, cz] of tables) {
    soft.push(prep(at(new THREE.BoxGeometry(TW, 0.74, L), cx, G.y + 0.37, cz), COL.cloth));
    soft.push(prep(at(new THREE.BoxGeometry(TW + 0.06, 0.03, L + 0.06), cx, G.y + 0.745, cz), COL.cloth));
    soft.push(prep(at(new THREE.BoxGeometry(0.38, 0.012, L - 0.2), cx, G.y + 0.765, cz), COL.runner));
    const n = 7;
    for (let k = 0; k < n; k++) {
      const z = cz - L / 2 + (k + 0.5) * (L / n);
      for (const side of [-1, 1]) {
        const x = cx + side * 0.3;
        soft.push(prep(at(new THREE.CircleGeometry(0.15, high ? 16 : 10), x, G.y + 0.765, z, -Math.PI / 2), COL.charger));
        soft.push(prep(at(new THREE.CircleGeometry(0.115, high ? 16 : 10), x, G.y + 0.772, z, -Math.PI / 2), COL.porcelain));
        chairs.push([cx + side * 0.75, z, side > 0 ? -Math.PI / 2 : Math.PI / 2]);
      }
    }
    for (const dz of [-L / 3, L / 3]) {
      flowers.addBouquet(new THREE.Vector3(cx, G.y + 0.86, cz + dz), { radius: 0.2, count: high ? 14 : 8, palette: pal, height: 0.75, seed: Math.round(cz * 10 + cx) });
      gold.push(at(new THREE.CylinderGeometry(0.06, 0.09, 0.1, 10), cx, G.y + 0.81, cz + dz));
    }
    for (const dz of [-L / 6, 0, L / 6]) {
      gold.push(at(new THREE.CylinderGeometry(0.03, 0.045, 0.06, 8), cx, G.y + 0.79, cz + dz));
      soft.push(prep(at(new THREE.CylinderGeometry(0.018, 0.018, 0.16 + (dz === 0 ? 0.08 : 0), 6), cx, G.y + 0.9 + (dz === 0 ? 0.04 : 0), cz + dz), COL.candle));
    }
  }
  const chairGeo = chairGeometry(high);
  const chairFrame = new THREE.InstancedMesh(chairGeo.frame, mats.gold, chairs.length);
  const chairCushion = new THREE.InstancedMesh(chairGeo.cushion, new THREE.MeshStandardMaterial({ color: COL.ivory, roughness: 0.8 }), chairs.length);
  chairFrame.name = 'chairs'; chairCushion.name = 'cushions';
  {
    const m = new THREE.Matrix4(), q = new THREE.Quaternion(), one = new THREE.Vector3(1, 1, 1), Y = new THREE.Vector3(0, 1, 0);
    chairs.forEach(([x, z, ry], i) => {
      m.compose(new THREE.Vector3(x, G.y, z), q.setFromAxisAngle(Y, ry + (rand() - 0.5) * 0.06), one);
      chairFrame.setMatrixAt(i, m); chairCushion.setMatrixAt(i, m);
    });
  }
  chairFrame.castShadow = high;
  group.add(chairFrame, chairCushion);

  /* bouquets on gold pedestals lining the aisle, between the stations */
  const pedestal = (x, z, h = 1.0) => {
    gold.push(at(new THREE.LatheGeometry([[0, 0], [0.24, 0], [0.24, 0.05], [0.14, 0.1], [0.07, 0.2], [0.06, h - 0.25], [0.12, h - 0.12], [0.22, h - 0.02], [0.2, h], [0, h]]
      .map(([a, b]) => new THREE.Vector2(a, b)), high ? 18 : 12), x, G.y, z));
  };
  for (const z of [-55, -69, -83, -97, -111]) for (const s of [-1, 1]) {
    const x = s * 1.6;
    pedestal(x, z);
    flowers.addBouquet(new THREE.Vector3(x, G.y + 1.16, z), { radius: 0.36, count: high ? 26 : 15, palette: pal, height: 0.8, seed: Math.round(-z * 3 + s) });
  }

  /* a rose arch behind every card that asks for one, sized for the largest the card can be */
  const archAt = (centre, yaw, halfW, spring, { count, thickness, seed, feet = 16 }) => {
    const curve = archCurve(halfW, spring);
    const rot = new THREE.Matrix4().makeRotationY(yaw).setPosition(centre);
    const tube = new THREE.TubeGeometry(curve, high ? 64 : 40, 0.035, high ? 6 : 4, false);
    tube.applyMatrix4(rot);
    gold.push(tube);
    const world = new THREE.CatmullRomCurve3(curve.points.map((p) => p.clone().applyMatrix4(rot)), false, 'centripetal');
    const face = new THREE.Vector3(Math.sin(yaw), 0, Math.cos(yaw));
    flowers.addGarland(world, { count, thickness, palette: pal, seed, face });
    // a fuller cluster where the arch turns, on one side, and flowers banked at both feet
    const corner = curve.getPointAt(0.3).applyMatrix4(rot).addScaledVector(face, 0.08);
    flowers.addBouquet(corner, { radius: thickness * 1.3, count: Math.round(count * 0.2), palette: pal, seed: seed + 1, height: 1 });
    for (const s of [-1, 1]) {
      const foot = new THREE.Vector3(s * halfW, G.y + 0.22, 0).applyMatrix4(rot);
      flowers.addBouquet(foot, { radius: 0.42, count: feet, palette: pal, height: 0.75, seed: seed + 2 + s });
    }
  };
  for (const s of stations) {
    if (s.frame !== 'arch') continue;
    const face = new THREE.Vector3(Math.sin(s.yaw), 0, Math.cos(s.yaw));
    const centre = new THREE.Vector3(s.pos[0], G.y, s.pos[2]).addScaledVector(face, -0.45);
    const halfW = s.maxW / 2 + 0.35;
    const top = s.pos[1] + (s.fillH * 2 * s.dist * TAN) / 2 + 0.35;
    archAt(centre, s.yaw, halfW, Math.max(1.6, top - halfW), { count: high ? 150 : 78, thickness: 0.34, seed: Math.round(-s.pos[2]) });
  }
  const dua = stations.find((s) => s.key === 'dua');
  if (dua) {
    // the great arch, half as thick again, with the dua held in its opening
    const centre = new THREE.Vector3(dua.pos[0], G.y, dua.pos[2] - 0.6);
    archAt(centre, 0, 2.3, 3.0, { count: high ? 240 : 140, thickness: 0.55, seed: 104, feet: high ? 34 : 22 });
  }

  /* the gazebo at the end: a stepped round floor, eight columns, a ring beam and a white dome with a gold finial */
  const gz = { x: 0, z: -122, r: 3.4, h: 4.25 };
  const seg = high ? 32 : 20;
  soft.push(prep(at(new THREE.CylinderGeometry(gz.r + 0.75, gz.r + 0.8, 0.12, seg), gz.x, G.y + 0.06, gz.z), COL.marble));
  soft.push(prep(at(new THREE.CylinderGeometry(gz.r + 0.42, gz.r + 0.45, 0.13, seg), gz.x, G.y + 0.185, gz.z), COL.marble));
  const floorY = G.y + 0.25;
  for (let i = 0; i < 8; i++) {
    const a = (i + 0.5) * (Math.PI / 4);
    const x = gz.x + Math.sin(a) * gz.r, z = gz.z + Math.cos(a) * gz.r;
    soft.push(prep(at(new THREE.CylinderGeometry(0.13, 0.15, gz.h - 0.3, high ? 14 : 8), x, floorY + 0.15 + (gz.h - 0.3) / 2, z), COL.marble));
    soft.push(prep(at(new THREE.BoxGeometry(0.4, 0.15, 0.4), x, floorY + 0.075, z), COL.marble));
    soft.push(prep(at(new THREE.CylinderGeometry(0.22, 0.14, 0.16, high ? 14 : 8), x, floorY + gz.h - 0.08, z), COL.marble));
    gold.push(at(new THREE.TorusGeometry(0.15, 0.018, 4, high ? 16 : 10), x, floorY + gz.h - 0.18, z, Math.PI / 2));
    // swags of roses between the columns, except across the front where the guest looks in
    const b = a + Math.PI / 4;
    if (i === 7) continue;
    const x2 = gz.x + Math.sin(b) * gz.r, z2 = gz.z + Math.cos(b) * gz.r;
    const y = floorY + gz.h - 0.25;
    const out = new THREE.Vector3((x + x2) / 2 - gz.x, 0, (z + z2) / 2 - gz.z).normalize();
    const mid = new THREE.Vector3((x + x2) / 2, y - 0.45, (z + z2) / 2).addScaledVector(out, 0.15);
    const swag = new THREE.CatmullRomCurve3([new THREE.Vector3(x, y, z), mid, new THREE.Vector3(x2, y, z2)]);
    flowers.addGarland(swag, { count: high ? 22 : 13, thickness: 0.22, palette: palSoft, seed: 300 + i, face: out });
  }
  const beamY = floorY + gz.h;
  soft.push(prep(at(new THREE.CylinderGeometry(gz.r + 0.3, gz.r + 0.3, 0.42, seg, 1, true), gz.x, beamY + 0.21, gz.z), COL.marble));
  soft.push(prep(at(new THREE.CylinderGeometry(gz.r + 0.42, gz.r + 0.42, 0.08, seg), gz.x, beamY + 0.46, gz.z), COL.marble));
  const dome = new THREE.SphereGeometry(gz.r + 0.25, seg, high ? 12 : 8, 0, Math.PI * 2, 0, Math.PI / 2);
  dome.scale(1, 0.78, 1);
  soft.push(prep(at(dome, gz.x, beamY + 0.5, gz.z), COL.marble));
  // inside, a blush dome with gold ribs, and a ring of roses hanging over the last card like a chandelier
  const inner = new THREE.SphereGeometry(gz.r + 0.12, seg, high ? 12 : 8, 0, Math.PI * 2, 0, Math.PI / 2);
  inner.scale(1, 0.76, 1);
  const innerDome = prep(at(inward(inner), gz.x, beamY + 0.5, gz.z), COL.domeIn);
  {
    // no sun reaches in here: paler towards the crown, so the dome glows rather than sits in shade
    const p = innerDome.attributes.position, c = innerDome.attributes.color;
    const rim = new THREE.Color(COL.domeIn), crown = new THREE.Color('#FFFFFF'), tmp = new THREE.Color();
    for (let i = 0; i < p.count; i++) {
      tmp.copy(rim).lerp(crown, Math.min(1, (p.getY(i) - beamY - 0.5) / ((gz.r + 0.12) * 0.76)));
      c.setXYZ(i, tmp.r, tmp.g, tmp.b);
    }
  }
  soft.push(innerDome);
  // a round blush rug on the gazebo floor
  soft.push(prep(at(new THREE.CylinderGeometry(2.5, 2.5, 0.012, seg), gz.x, floorY + 0.006, gz.z), '#F7DAD4'));
  soft.push(prep(at(new THREE.TorusGeometry(2.42, 0.02, 3, seg), gz.x, floorY + 0.013, gz.z, Math.PI / 2), COL.charger));
  soft.push(prep(at(inward(new THREE.CylinderGeometry(gz.r + 0.12, gz.r + 0.12, 0.52, seg, 1, true)), gz.x, beamY + 0.24, gz.z), COL.domeIn));
  for (let k = 0; k < 8; k++) {
    const rib = new THREE.TorusGeometry(gz.r + 0.08, 0.025, 4, high ? 16 : 10, Math.PI / 2);
    rib.scale(1, 0.76, 1);
    gold.push(at(rib, gz.x, beamY + 0.5, gz.z, 0, (k + 0.5) * (Math.PI / 4)));
  }
  const ch = { x: gz.x, y: beamY - 0.4, z: gz.z - 0.6, r: 0.8 };
  gold.push(at(new THREE.TorusGeometry(ch.r, 0.022, 5, high ? 40 : 24), ch.x, ch.y, ch.z, Math.PI / 2));
  const apex = new THREE.Vector3(gz.x, beamY + 0.5 + (gz.r + 0.12) * 0.76, gz.z);
  for (let k = 0; k < 4; k++) {
    const a = (k / 4) * Math.PI * 2 + Math.PI / 4;
    gold.push(rod(new THREE.Vector3(ch.x + Math.cos(a) * ch.r, ch.y, ch.z + Math.sin(a) * ch.r), apex, 0.008, 4));
  }
  const ring = new THREE.CatmullRomCurve3(Array.from({ length: 12 }, (_, k) => {
    const a = (k / 12) * Math.PI * 2;
    return new THREE.Vector3(ch.x + Math.cos(a) * ch.r, ch.y, ch.z + Math.sin(a) * ch.r);
  }), true);
  flowers.addGarland(ring, { count: high ? 60 : 36, thickness: 0.2, palette: palSoft, seed: 500, face: new THREE.Vector3(0, -1, 0) });
  for (let k = 0; k < 8; k++) {
    const a = (k / 8) * Math.PI * 2;
    const x = ch.x + Math.cos(a) * ch.r, z = ch.z + Math.sin(a) * ch.r;
    const drop = new THREE.LineCurve3(new THREE.Vector3(x, ch.y - 0.05, z), new THREE.Vector3(x, ch.y - 0.55 - (k % 2) * 0.2, z));
    flowers.addGarland(drop, { count: high ? 7 : 4, thickness: 0.06, palette: palSoft, seed: 510 + k, face: new THREE.Vector3(Math.cos(a), 0, Math.sin(a)), size: 0.11 });
  }
  gold.push(at(new THREE.SphereGeometry(0.26, 12, 8), gz.x, beamY + 0.5 + (gz.r + 0.25) * 0.78 + 0.1, gz.z));
  gold.push(at(new THREE.ConeGeometry(0.07, 0.7, 8), gz.x, beamY + 0.5 + (gz.r + 0.25) * 0.78 + 0.62, gz.z));
  // roses banked round the gazebo's foot, either side of its open front
  for (const s of [-1, 1]) {
    flowers.addBouquet(new THREE.Vector3(gz.x + s * 2.3, floorY + 0.2, gz.z + 3.3), { radius: 0.5, count: high ? 30 : 18, palette: pal, height: 0.7, seed: 400 + s });
  }

  /* blossom trees: a trunk with three boughs, and a crown of soft clusters */
  const tree = (x, y, z, s, seed) => {
    const r = T.rng(seed);
    const base = new THREE.Vector3(x, y, z);
    const top = base.clone().add(new THREE.Vector3(0, 2.2 * s, 0));
    earth.push(prep(rod(base, top, 0.14 * s, 6), COL.trunk));
    for (let b = 0; b < 3; b++) {
      const a = (b / 3) * Math.PI * 2 + r();
      const tip = top.clone().add(new THREE.Vector3(Math.cos(a) * 1.3 * s, (0.9 + r() * 0.5) * s, Math.sin(a) * 1.3 * s));
      earth.push(prep(rod(top, tip, 0.07 * s, 5), COL.trunk));
    }
    const n = high ? 40 : 24;
    for (let i = 0; i < n; i++) {
      const u = r() * Math.PI * 2, v = Math.acos(1 - r() * 1.3);
      const rad = 1.7 * s * (0.6 + r() * 0.4);
      blossoms.push([top.x + Math.sin(v) * Math.cos(u) * rad, top.y + 0.9 * s + Math.cos(v) * rad * 0.7, top.z + Math.sin(v) * Math.sin(u) * rad,
        (0.45 + r() * 0.35) * s, BLOSSOM[Math.floor(r() * BLOSSOM.length)]]);
    }
  };
  for (const [x, z, s] of [[-10, -60, 1.1], [10.2, -72, 1.0], [-10.3, -88, 1.2], [10, -100, 1.1], [-9.6, -112, 1.0], [9.8, -124, 1.15], [-5.6, -130, 1.0], [5.8, -131.5, 0.9]]) {
    tree(x, G.y, z, s, Math.round(-z * 7 + x));
  }
  // hydrangea-like hedges of blossom along the lawn's long edges
  for (let z = G.z0 - 4; z > G.z1 + 2; z -= high ? 1.4 : 2.2) {
    for (const s of [-1, 1]) {
      blossoms.push([s * (G.halfW + 0.2 + rand() * 0.4), G.y + 0.3, z + rand(), 0.4 + rand() * 0.25, BLOSSOM[Math.floor(rand() * BLOSSOM.length)]]);
    }
  }

  /* little islands drifting in the distance, each with a tree or two */
  const islands = [[-26, 3, -66, 4], [25, 6, -90, 3.2], [-21, 9, -114, 2.6], [31, 1.5, -128, 5], [-8, 13, -152, 3]];
  islands.forEach(([x, y, z, R], k) => {
    const prof = [[0, 0.16], [R * 0.98, 0.12], [R * 1.04, -0.08], [R * 0.86, -R * 0.28], [R * 0.52, -R * 0.62], [R * 0.2, -R * 0.95], [0, -R * 1.1]];
    const g = new THREE.LatheGeometry(prof.map(([a, b]) => new THREE.Vector2(a, b)), high ? 18 : 12);
    // grass on top, rose-beige rock below
    const ng = g.toNonIndexed();
    const c = new Float32Array(ng.attributes.position.count * 3);
    const grass = new THREE.Color(COL.grass), rock = new THREE.Color(COL.rock), deep = new THREE.Color(COL.rockDeep), tmp = new THREE.Color();
    for (let i = 0; i < ng.attributes.position.count; i++) {
      const yy = ng.attributes.position.getY(i);
      if (yy > 0.05) tmp.copy(grass); else tmp.copy(rock).lerp(deep, Math.min(1, -yy / R));
      c[i * 3] = tmp.r; c[i * 3 + 1] = tmp.g; c[i * 3 + 2] = tmp.b;
    }
    ng.setAttribute('color', new THREE.BufferAttribute(c, 3));
    ng.deleteAttribute('uv');
    ng.setAttribute('uv', new THREE.Float32BufferAttribute(new Float32Array(ng.attributes.position.count * 2), 2));
    ng.translate(x, y, z);
    earth.push(ng);
    tree(x + R * 0.15, y + 0.1, z, R * 0.32, 900 + k);
    if (R > 3.5) tree(x - R * 0.45, y + 0.1, z + R * 0.3, R * 0.22, 950 + k);
  });

  /* merge and add */
  const softMesh = new THREE.Mesh(mergeGeometries(soft), new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.62, envMapIntensity: 0.55 }));
  softMesh.name = 'garden linen and marble';
  softMesh.castShadow = high; softMesh.receiveShadow = true;
  const goldMesh = new THREE.Mesh(mergeGeometries(gold.map((g) => {
    const n = g.index ? g.toNonIndexed() : g;
    for (const k of Object.keys(n.attributes)) if (k !== 'position' && k !== 'normal') n.deleteAttribute(k);
    return n;
  })), mats.gold);
  goldMesh.name = 'garden gold';
  goldMesh.castShadow = high;
  const earthMesh = new THREE.Mesh(mergeGeometries(earth), new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.9, envMapIntensity: 0.4 }));
  earthMesh.name = 'trees and islands';
  group.add(softMesh, goldMesh, earthMesh);

  const puff = new THREE.IcosahedronGeometry(1, 0);
  // smooth normals, so each cluster reads as a soft ball of blossom rather than a cut gem
  {
    const p = puff.attributes.position, n = puff.attributes.normal, v = new THREE.Vector3();
    for (let i = 0; i < p.count; i++) { v.fromBufferAttribute(p, i).normalize(); n.setXYZ(i, v.x, v.y, v.z); }
  }
  const bloom = new THREE.InstancedMesh(puff, new THREE.MeshStandardMaterial({ roughness: 0.85, envMapIntensity: 0.5 }), blossoms.length);
  bloom.name = 'blossom';
  {
    const m = new THREE.Matrix4(), q = new THREE.Quaternion(), e = new THREE.Euler(), sc = new THREE.Vector3(), c = new THREE.Color();
    blossoms.forEach(([x, y, z, s, col], i) => {
      m.compose(new THREE.Vector3(x, y, z), q.setFromEuler(e.set(rand() * 3, rand() * 3, rand() * 3)), sc.set(s, s * 0.85, s));
      bloom.setMatrixAt(i, m);
      bloom.setColorAt(i, c.set(col));
    });
  }
  bloom.castShadow = high;
  group.add(bloom);

  flowers.finish();
  for (const m of [petals, chairFrame, chairCushion, bloom]) { m.computeBoundingSphere(); }

  return {
    group,
    flowers,
    update(t, dt, camera) {
      // nothing of the garden is drawn until the camera is up the stage and the French doors are opening; from the
      // welcome it would only be drawn behind the hall's back wall
      group.visible = camera.position.z < LAYOUT.doors.z + 6;
    },
  };
}
