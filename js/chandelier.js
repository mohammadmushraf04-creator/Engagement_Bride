// Crystal chandeliers: a gold stem, two tiers of curved arms holding candle lights, strands and swags of crystal, and
// a great drop at the bottom. All the chandeliers in a room share four draw calls: gold, crystal, the lights, and
// their glow.
import * as THREE from 'three';
import { mergeGeometries } from 'three/addons/BufferGeometryUtils.js';
import { glowTexture } from './textures.js';
import { taperTube } from './throne.js';

const V = (x, y, z) => new THREE.Vector3(x, y, z);
const clean = (g) => {
  const n = g.index ? g.toNonIndexed() : g;
  for (const k of Object.keys(n.attributes)) if (!['position', 'normal'].includes(k)) n.deleteAttribute(k);
  return n;
};

// One chandelier at the origin, hanging from y = top, `s` times the base size (1.4 m across, 1.5 m tall).
function oneChandelier(high, s, top) {
  const gold = [], lights = [], crystals = [], glows = [];
  const seg = high ? 16 : 10, rad = high ? 6 : 5;
  // stem: a turned column of urns and knops
  const prof = [[0, 0], [0.05, 0.02], [0.07, 0.08], [0.04, 0.16], [0.09, 0.3], [0.12, 0.42], [0.08, 0.5], [0.05, 0.56], [0.06, 0.7], [0.1, 0.86],
    [0.07, 0.96], [0.04, 1.06], [0.05, 1.18], [0.03, 1.26], [0.0, 1.3]].map(([r, y]) => new THREE.Vector2(r * s, y * s));
  gold.push(new THREE.LatheGeometry(prof, high ? 16 : 10));
  // the rod up to the ceiling
  if (top > 1.3 * s) gold.push(new THREE.CylinderGeometry(0.014, 0.014, top - 1.3 * s, 6).translate(0, (top + 1.3 * s) / 2, 0));
  gold.push(new THREE.CylinderGeometry(0.12, 0.06, 0.06, 12).translate(0, top - 0.03, 0)); // ceiling rose

  const tiers = [{ y: 0.4, r: 0.66, n: high ? 8 : 6, dip: 0.2 }, { y: 0.8, r: 0.38, n: high ? 6 : 5, dip: 0.12 }];
  const cups = [];
  for (const tier of tiers) {
    for (let i = 0; i < tier.n; i++) {
      const a = (i / tier.n) * Math.PI * 2 + (tier.y > 0.5 ? Math.PI / tier.n : 0);
      const c = Math.cos(a), sn = Math.sin(a);
      const arm = new THREE.CatmullRomCurve3([
        V(c * 0.08, tier.y, sn * 0.08), V(c * tier.r * 0.45, tier.y - tier.dip, sn * tier.r * 0.45),
        V(c * tier.r * 0.85, tier.y - tier.dip * 0.6, sn * tier.r * 0.85), V(c * tier.r, tier.y + 0.08, sn * tier.r),
      ].map((p) => p.multiplyScalar(s)), false, 'centripetal');
      gold.push(taperTube(arm, seg, rad - 1, (t) => s * (0.016 - 0.005 * t)));
      const cup = V(c * tier.r, tier.y + 0.1, sn * tier.r).multiplyScalar(s);
      cups.push({ p: cup, tier });
      // a bobeche (drip pan) and a candle sleeve
      gold.push(new THREE.CylinderGeometry(0.06 * s, 0.03 * s, 0.025 * s, 10).translate(cup.x, cup.y, cup.z));
      gold.push(new THREE.CylinderGeometry(0.022 * s, 0.022 * s, 0.09 * s, 8).translate(cup.x, cup.y + 0.055 * s, cup.z));
      // the light: a little flame-shaped bulb, and its glow
      const bulb = new THREE.SphereGeometry(0.024 * s, 8, 6);
      bulb.scale(1, 1.6, 1);
      lights.push(bulb.translate(cup.x, cup.y + 0.13 * s, cup.z));
      glows.push(cup.x, cup.y + 0.13 * s, cup.z);
      // a short strand of crystal under the drip pan
      for (let k = 0; k < 3; k++) crystals.push([cup.x, cup.y - (0.05 + k * 0.045) * s, cup.z, k === 2 ? 0.03 : 0.018]);
    }
  }
  // swags of crystal beads between the lower tier's cups, and strands from the stem
  const lower = cups.filter((c) => c.tier === tiers[0]);
  for (let i = 0; i < lower.length; i++) {
    const a = lower[i].p, b = lower[(i + 1) % lower.length].p;
    const n = high ? 11 : 7;
    for (let k = 1; k < n; k++) {
      const t = k / n;
      const p = a.clone().lerp(b, t);
      p.y -= Math.sin(t * Math.PI) * 0.16 * s + 0.02 * s;
      crystals.push([p.x, p.y, p.z, 0.014]);
    }
  }
  for (let i = 0; i < (high ? 10 : 6); i++) {
    const a = (i / (high ? 10 : 6)) * Math.PI * 2;
    for (let k = 0; k < 5; k++) {
      const r = (0.12 + k * 0.05) * s;
      crystals.push([Math.cos(a) * r, (1.1 - k * 0.09) * s, Math.sin(a) * r, 0.013]);
    }
  }
  // the great drop and a ring of drops at the bottom of the stem
  crystals.push([0, -0.1 * s, 0, 0.06]);
  for (let i = 0; i < 8; i++) {
    const a = (i / 8) * Math.PI * 2;
    crystals.push([Math.cos(a) * 0.09 * s, 0.0, Math.sin(a) * 0.09 * s, 0.025]);
  }
  return { gold, lights, crystals: crystals.map(([x, y, z, r]) => [x, y, z, r * s]), glows };
}

/** Chandeliers at `places` ([x, y, z, scale, ceiling height]); `ceiling` is the height for those that give none. */
export function buildChandeliers({ quality = 'low', places, ceiling, gold }) {
  const high = quality === 'high';
  const group = new THREE.Group();
  group.name = 'chandeliers';
  const goldGeos = [], lightGeos = [], glowPos = [], crystalList = [];
  for (const [x, y, z, s = 1, top = ceiling] of places) {
    const c = oneChandelier(high, s, top - y);
    const m = new THREE.Matrix4().makeTranslation(x, y, z);
    for (const g of c.gold) goldGeos.push(clean(g).applyMatrix4(m));
    for (const g of c.lights) lightGeos.push(clean(g).applyMatrix4(m));
    for (let i = 0; i < c.glows.length; i += 3) glowPos.push(c.glows[i] + x, c.glows[i + 1] + y, c.glows[i + 2] + z);
    for (const [cx, cy, cz, r] of c.crystals) crystalList.push([cx + x, cy + y, cz + z, r]);
    const marker = new THREE.Object3D();
    marker.name = 'chandelier';
    marker.position.set(x, y, z);
    group.add(marker);
    if (high) {
      const l = new THREE.PointLight('#FFD9A8', 5 * s, 9, 1.8);
      l.position.set(x, y + 0.5 * s, z);
      group.add(l);
    }
  }
  const goldMesh = new THREE.Mesh(mergeGeometries(goldGeos), gold);
  goldMesh.name = 'chandelier gold';
  const lightMesh = new THREE.Mesh(mergeGeometries(lightGeos), new THREE.MeshBasicMaterial({ color: '#FFF1D6', toneMapped: false }));
  lightMesh.name = 'chandelier lights';
  // cut crystal: faceted, nearly white, catching the room's light
  const drop = new THREE.OctahedronGeometry(1, 0);
  drop.scale(0.8, 1.35, 0.8);
  const crystalMat = new THREE.MeshStandardMaterial({
    color: '#FFFFFF', metalness: 0.15, roughness: 0.04, envMapIntensity: 3.2, flatShading: true,
    emissive: new THREE.Color('#FFF3E0'), emissiveIntensity: 0.22,
  });
  const crystals = new THREE.InstancedMesh(drop, crystalMat, crystalList.length);
  crystals.name = 'chandelier crystal';
  const mat = new THREE.Matrix4(), q = new THREE.Quaternion(), sc = new THREE.Vector3(), Y = new THREE.Vector3(0, 1, 0);
  crystalList.forEach(([x, y, z, r], i) => {
    mat.compose(new THREE.Vector3(x, y, z), q.setFromAxisAngle(Y, i * 0.7), sc.setScalar(r));
    crystals.setMatrixAt(i, mat);
  });
  crystals.computeBoundingSphere();
  const glowGeo = new THREE.BufferGeometry();
  glowGeo.setAttribute('position', new THREE.Float32BufferAttribute(glowPos, 3));
  const glow = new THREE.Points(glowGeo, new THREE.PointsMaterial({
    map: glowTexture(128, 'rgba(255, 236, 200, 1)', 'rgba(255, 180, 110, 0)'), size: high ? 0.42 : 0.36, transparent: true,
    depthWrite: false, blending: THREE.AdditiveBlending, toneMapped: false,
  }));
  glow.name = 'chandelier glow';
  group.add(goldMesh, lightMesh, crystals, glow);
  return group;
}
