// The world: a pastel sky, the light, shared materials and flowers, then the arch room (and, beyond its doors,
// the clouds and the garden). Petals and gold dust drift round the camera wherever it is.
import * as THREE from 'three';
import * as T from './textures.js';
import { LAYOUT } from './layout.js';
import { FlowerField } from './flora.js';
import { buildRoom } from './room.js';
import { buildClouds } from './clouds.js';
import { buildGarden } from './garden.js';

export { LAYOUT };

const SKY = { zenith: '#C9DCF0', horizon: '#F7DCD2', sun: '#FFE6B8', fog: '#F6E4DC' };
export const SUN_DIR = new THREE.Vector3(-0.25, 0.32, -1).normalize();

function skyMaterial() {
  return new THREE.ShaderMaterial({
    side: THREE.BackSide,
    depthWrite: false,
    fog: false,
    uniforms: {
      zenith: { value: new THREE.Color(SKY.zenith) },
      horizon: { value: new THREE.Color(SKY.horizon) },
      sunCol: { value: new THREE.Color(SKY.sun) },
      sunDir: { value: SUN_DIR.clone() },
    },
    vertexShader: /* glsl */`
      varying vec3 vDir;
      void main() {
        vDir = normalize(position);
        vec4 p = projectionMatrix * modelViewMatrix * vec4(position, 1.0);
        gl_Position = p.xyww;
      }`,
    fragmentShader: /* glsl */`
      uniform vec3 zenith; uniform vec3 horizon; uniform vec3 sunCol; uniform vec3 sunDir;
      varying vec3 vDir;
      void main() {
        vec3 d = normalize(vDir);
        float h = clamp(d.y, -0.3, 1.0);
        vec3 col = mix(horizon, zenith, smoothstep(0.02, 0.6, h));
        // a band of warm blush just above the horizon, and a lilac haze below it, over the sea of clouds
        col = mix(col, vec3(0.99, 0.86, 0.8), exp(-pow((h - 0.06) * 9.0, 2.0)) * 0.45);
        col = mix(col, vec3(0.93, 0.86, 0.9), smoothstep(0.0, -0.3, h));
        float s = max(dot(d, sunDir), 0.0);
        col += sunCol * (pow(s, 5.0) * 0.4 + pow(s, 60.0) * 0.5 + pow(s, 900.0) * 1.2);
        gl_FragColor = vec4(col, 1.0);
        #include <tonemapping_fragment>
        #include <colorspace_fragment>
      }`,
  });
}

export function buildWorld({ scene, renderer, quality, stations }) {
  const high = quality === 'high';
  const updaters = [];

  scene.fog = new THREE.Fog(SKY.fog, 60, 320);
  const sky = new THREE.Mesh(new THREE.SphereGeometry(400, 32, 16), skyMaterial());
  sky.frustumCulled = false;
  sky.renderOrder = -10;
  scene.add(sky);

  // environment for metals and satin: the same sky, with a few warm panels for highlights
  const pmrem = new THREE.PMREMGenerator(renderer);
  const envScene = new THREE.Scene();
  envScene.add(new THREE.Mesh(new THREE.SphereGeometry(50, 32, 16), skyMaterial()));
  const panel = new THREE.MeshBasicMaterial({ color: new THREE.Color(4, 3.4, 2.8) });
  for (const [x, y, z, s] of [[0, 18, -30, 18], [-30, 10, 10, 10], [26, 14, 6, 8]]) {
    const m = new THREE.Mesh(new THREE.PlaneGeometry(s, s * 0.6), panel);
    m.position.set(x, y, z); m.lookAt(0, 0, 0);
    envScene.add(m);
  }
  const floorEnv = new THREE.Mesh(new THREE.PlaneGeometry(200, 200), new THREE.MeshBasicMaterial({ color: '#D8C0A8' }));
  floorEnv.rotation.x = -Math.PI / 2; floorEnv.position.y = -4;
  envScene.add(floorEnv);
  scene.environment = pmrem.fromScene(envScene, 0.02).texture;
  pmrem.dispose();

  // light: a soft sky, a low golden sun beyond the garden, and a gentle fill from behind the guest
  const hemi = new THREE.HemisphereLight('#FFF8F2', '#E6CFC2', 1.7);
  scene.add(hemi);
  const sun = new THREE.DirectionalLight('#FFE8D0', 2.0);
  const sunOffset = SUN_DIR.clone().multiplyScalar(60);
  sun.position.copy(sunOffset);
  scene.add(sun, sun.target);
  const fill = new THREE.DirectionalLight('#FFF4EC', 1.0);
  fill.position.set(4, 9, 30);
  scene.add(fill);
  if (high) {
    sun.castShadow = true;
    sun.shadow.mapSize.set(2048, 2048);
    const sc = sun.shadow.camera;
    sc.left = -22; sc.right = 22; sc.top = 22; sc.bottom = -22; sc.near = 1; sc.far = 140;
    sun.shadow.bias = -0.0004;
    sun.shadow.normalBias = 0.03;
  }

  const mats = {
    gold: new THREE.MeshStandardMaterial({ color: '#D9B46A', metalness: 1, roughness: 0.26, envMapIntensity: 1.25 }),
    ivory: new THREE.MeshStandardMaterial({ color: '#FBF3E6', roughness: 0.55, envMapIntensity: 0.6 }),
    blushSatin: new THREE.MeshPhysicalMaterial({
      color: '#F2C4BE', roughness: 0.55, sheen: 1, sheenColor: new THREE.Color('#FFE3DC'), sheenRoughness: 0.35, envMapIntensity: 0.7,
    }),
  };

  const flowers = new FlowerField({ scene, quality, maxRoses: high ? 3200 : 2000, maxLeaves: high ? 2000 : 1300 });
  const room = buildRoom({ scene, mats, flowers, quality });
  updaters.push((t, dt, camera) => room.update(t, dt, camera));
  const clouds = buildClouds({ scene, quality });
  updaters.push((t, dt, camera) => clouds.update(t, dt, camera));
  flowers.finish();
  const garden = buildGarden({ scene, mats, quality, stations });
  updaters.push((t, dt, camera) => garden.update(t, dt, camera));

  /* drifting petals and gold dust around the camera */
  const glowMap = T.glowTexture();
  const petalCount = high ? 140 : 70;
  const petalGeo = new THREE.PlaneGeometry(0.11, 0.13);
  const petalMat = new THREE.MeshStandardMaterial({ map: T.petalTexture(), transparent: true, alphaTest: 0.2, side: THREE.DoubleSide, roughness: 0.7, depthWrite: false });
  const petals = new THREE.InstancedMesh(petalGeo, petalMat, petalCount);
  petals.frustumCulled = false;
  const pState = [];
  const box = { x: 7, y: 6.5, z: 14 };
  const rand = T.rng(77);
  for (let i = 0; i < petalCount; i++) {
    pState.push({
      p: new THREE.Vector3((rand() - 0.5) * box.x * 2, rand() * box.y, -rand() * box.z * 2 + box.z * 0.4),
      v: new THREE.Vector3((rand() - 0.5) * 0.15, -0.18 - rand() * 0.2, (rand() - 0.5) * 0.1),
      r: new THREE.Euler(rand() * 6, rand() * 6, rand() * 6),
      w: new THREE.Vector3(rand() * 1.5, rand() * 1.2, rand() * 1.8),
      ph: rand() * 6.28,
    });
    petals.setColorAt(i, new THREE.Color(['#FFFFFF', '#F9DCD6', '#F7CDB8', '#FFF1E6'][i % 4]));
  }
  scene.add(petals);

  const dustCount = high ? 520 : 260;
  const dustGeo = new THREE.BufferGeometry();
  const dustPos = new Float32Array(dustCount * 3);
  for (let i = 0; i < dustCount; i++) {
    dustPos[i * 3] = (rand() - 0.5) * 16; dustPos[i * 3 + 1] = rand() * 7; dustPos[i * 3 + 2] = (rand() - 0.5) * 30;
  }
  dustGeo.setAttribute('position', new THREE.BufferAttribute(dustPos, 3));
  const dust = new THREE.Points(dustGeo, new THREE.PointsMaterial({
    map: glowMap, size: 0.07, transparent: true, opacity: 0.85, depthWrite: false,
    blending: THREE.AdditiveBlending, color: '#FFD98E',
  }));
  dust.frustumCulled = false;
  scene.add(dust);

  // bursts of gold sparks (the medallion breaking, the date revealed)
  const sparkMax = 260;
  const sparkGeo = new THREE.BufferGeometry();
  const sparkPos = new Float32Array(sparkMax * 3).fill(9999);
  sparkGeo.setAttribute('position', new THREE.BufferAttribute(sparkPos, 3));
  const sparkMat = new THREE.PointsMaterial({
    map: glowMap, size: 0.12, transparent: true, depthWrite: false,
    blending: THREE.AdditiveBlending, color: '#FFD27A',
  });
  const sparks = new THREE.Points(sparkGeo, sparkMat);
  sparks.frustumCulled = false;
  scene.add(sparks);
  const sparkState = Array.from({ length: sparkMax }, () => ({ life: 0, v: new THREE.Vector3(), p: new THREE.Vector3() }));
  let sparkCursor = 0;

  function burst(origin, { count = 120, speed = 1.6, spread = 1, up = 0.4 } = {}) {
    for (let i = 0; i < count; i++) {
      const s = sparkState[sparkCursor];
      sparkCursor = (sparkCursor + 1) % sparkMax;
      s.p.copy(origin);
      const a = rand() * Math.PI * 2, b = (rand() - 0.5) * Math.PI * spread;
      const sp = speed * (0.35 + rand() * 0.9);
      s.v.set(Math.cos(a) * Math.cos(b) * sp, Math.sin(b) * sp + up, Math.sin(a) * Math.cos(b) * sp * 0.6);
      s.life = 1.2 + rand() * 1.4;
    }
  }

  const tmpM = new THREE.Matrix4(), tmpQ = new THREE.Quaternion(), tmpS = new THREE.Vector3(1, 1, 1);
  const fwd = new THREE.Vector3();
  updaters.push((t, dt, camera) => {
    camera.getWorldDirection(fwd);
    const cx = camera.position.x, cz = camera.position.z;
    const centreZ = cz + fwd.z * box.z * 0.6;
    for (let i = 0; i < petalCount; i++) {
      const s = pState[i];
      s.p.addScaledVector(s.v, dt);
      s.p.x += Math.sin(t * 0.8 + s.ph) * dt * 0.12;
      s.r.x += s.w.x * dt; s.r.y += s.w.y * dt; s.r.z += s.w.z * dt;
      if (s.p.y < 0.05) { s.p.y = box.y; }
      if (s.p.x - cx > box.x) s.p.x -= box.x * 2; else if (s.p.x - cx < -box.x) s.p.x += box.x * 2;
      if (s.p.z - centreZ > box.z) s.p.z -= box.z * 2; else if (s.p.z - centreZ < -box.z) s.p.z += box.z * 2;
      tmpQ.setFromEuler(s.r);
      tmpM.compose(s.p, tmpQ, tmpS);
      petals.setMatrixAt(i, tmpM);
    }
    petals.instanceMatrix.needsUpdate = true;

    for (let i = 0; i < dustCount; i++) {
      let x = dustPos[i * 3], y = dustPos[i * 3 + 1], z = dustPos[i * 3 + 2];
      y += dt * 0.06 * (0.5 + (i % 7) / 7);
      x += Math.sin(t * 0.3 + i) * dt * 0.03;
      if (y > 7) y = 0.2;
      if (x - cx > 8) x -= 16; else if (x - cx < -8) x += 16;
      if (z - centreZ > 15) z -= 30; else if (z - centreZ < -15) z += 30;
      dustPos[i * 3] = x; dustPos[i * 3 + 1] = y; dustPos[i * 3 + 2] = z;
    }
    dustGeo.attributes.position.needsUpdate = true;

    let live = false;
    for (let i = 0; i < sparkMax; i++) {
      const s = sparkState[i];
      if (s.life <= 0) { sparkPos[i * 3 + 1] = 9999; continue; }
      live = true;
      s.life -= dt;
      s.v.multiplyScalar(1 - dt * 0.9);
      s.v.y -= dt * 0.25;
      s.p.addScaledVector(s.v, dt);
      sparkPos[i * 3] = s.p.x; sparkPos[i * 3 + 1] = s.p.y; sparkPos[i * 3 + 2] = s.p.z;
    }
    if (live) sparkGeo.attributes.position.needsUpdate = true;

    // keep the sun's shadow frustum around the camera
    sun.target.position.set(cx + fwd.x * 10, 0, cz + fwd.z * 10);
    sun.position.copy(sun.target.position).add(sunOffset);
  });

  return {
    mats,
    flowers,
    room,
    clouds,
    garden,
    burst,
    update(t, dt, camera) { for (const u of updaters) u(t, dt, camera); },
  };
}
