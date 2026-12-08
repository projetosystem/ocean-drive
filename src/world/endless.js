// Endless street (F1 "Rua infinita"): beyond the hand-built district (|z| > START) Ocean Drive goes on for
// ever. Chunks of one block (110 m, a cross street in the middle) are generated around the viewer from a
// seeded random per chunk index (so a block looks the same when you come back to it) and recycled from a
// pool as you move: the ground (asphalt, sidewalks, park, sand, sea wall), the hotel row and the towers
// behind it, palms, street lamps, plus pedestrians walking the sidewalks and the park.
import * as THREE from 'three';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';
import { mulberry32 } from '../textures/noise.js';
import { SIDEWALK_W, PARKING, LANES, SIDEWALK_E, PARK, SAND, CURB_HEIGHT, roadHeight, sandHeight } from './layout.js';

const PERIOD = 110, CZ0 = 80;    // the far cross streets: z = 80 + 110 k
const START = 960;               // the hand-built world covers |z| < START
const REACH = 8;                 // chunks drawn each side of the viewer
const HALF = PERIOD / 2;
const centre = (k) => CZ0 + PERIOD * k;
const valid = (k) => { const c = centre(k); return c - HALF >= START - 1 || c + HALF <= -(START - 1); };

const PASTELS = [0xf2e6c9, 0xf4c9c0, 0xc9e6d6, 0xbfd9ec, 0xf6d8b0, 0xfaf5ea, 0xd9cdea, 0xf0b9a4, 0xa9d6cf, 0xf7e08f].map((h) => new THREE.Color(h));
const TOWERS = [0xb9b5ad, 0x9fa9b4, 0xc9bfae, 0x8f9aa3, 0xd5cbbd].map((h) => new THREE.Color(h));

// -- shared geometry ---------------------------------------------------------------------------------------
function paint(g, hex) {
  const c = new THREE.Color(hex), n = g.attributes.position.count, a = new Float32Array(n * 3);
  for (let i = 0; i < n; i++) { a[i * 3] = c.r; a[i * 3 + 1] = c.g; a[i * 3 + 2] = c.b; }
  g.setAttribute('color', new THREE.BufferAttribute(a, 3));
  return g;
}
function box(x0, x1, y0, y1, z0, z1, hex) {
  const g = new THREE.BoxGeometry(x1 - x0, y1 - y0, z1 - z0);
  g.translate((x0 + x1) / 2, (y0 + y1) / 2, (z0 + z1) / 2);
  g.deleteAttribute('uv');
  return paint(g, hex);
}
// a strip across x from x0 to x1 over the chunk's length, its height following h(x)
function ribbon(x0, x1, segs, h, hex, z0 = -HALF, z1 = HALF) {
  const pos = [], idx = [];
  for (let i = 0; i <= segs; i++) {
    const x = x0 + ((x1 - x0) * i) / segs, y = h(x);
    pos.push(x, y, z0, x, y, z1);
    if (i < segs) { const a = i * 2; idx.push(a, a + 1, a + 2, a + 1, a + 3, a + 2); }
  }
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
  g.setAttribute('normal', new THREE.Float32BufferAttribute(pos.map((_, i) => (i % 3 === 1 ? 1 : 0)), 3));
  g.setIndex(idx);
  return paint(g, hex);
}
const LIFT = 0.004;

function groundGeometry() {
  const parts = [];
  const road = (x) => roadHeight(x) + LIFT;
  parts.push(ribbon(PARKING.x0, LANES.x1, 16, road, 0x3a3b3e));
  const sw = CURB_HEIGHT + LIFT;
  parts.push(ribbon(SIDEWALK_W.x0, SIDEWALK_W.x1, 1, () => sw, 0xc9c3b6));
  parts.push(ribbon(SIDEWALK_E.x0, SIDEWALK_E.x1, 1, () => sw, 0xc9c3b6));
  parts.push(ribbon(PARK.x0, SAND.x0 - 0.7, 1, () => sw, 0x6f8a45));
  parts.push(ribbon(PARK.promenadeX - 1.8, PARK.promenadeX + 1.8, 1, () => sw + 0.002, 0xd6cfc0));
  parts.push(ribbon(SAND.x0 - 0.7, SAND.x0, 1, () => sw + 0.002, 0xb8b2a4));
  parts.push(ribbon(SAND.x0, SAND.x0 + 78, 30, (x) => sandHeight(x) + LIFT, 0xe6d3a8));
  // west of the hotel sidewalk: the ground behind the hotels, and the cross street in the middle
  parts.push(ribbon(-140, SIDEWALK_W.x0, 1, () => sw, 0xb9b3a4, -HALF, -9));
  parts.push(ribbon(-140, SIDEWALK_W.x0, 1, () => sw, 0xb9b3a4, 9, HALF));
  parts.push(ribbon(-140, SIDEWALK_W.x0, 1, () => sw + 0.002, 0x3a3b3e, -9, 9));
  // the sea wall
  parts.push(box(SAND.x0 - 0.6, SAND.x0 + 0.1, 0.1, 0.68, -HALF, HALF, 0xc9c0ab));
  // lane markings: the double yellow centre line, the dashed edge lines, zebra crossings at the cross street
  const my = roadHeight(LANES.centerX) + LIFT + 0.002;
  parts.push(box(LANES.centerX - 0.16, LANES.centerX - 0.06, my, my + 0.002, -HALF, HALF, 0xd9a521));
  parts.push(box(LANES.centerX + 0.06, LANES.centerX + 0.16, my, my + 0.002, -HALF, HALF, 0xd9a521));
  for (const ex of [PARKING.x1 - 0.05, LANES.x1 - 0.25]) {
    const ey = roadHeight(ex) + LIFT + 0.002;
    for (let z = -HALF + 2; z < HALF - 4; z += 9) if (Math.abs(z + 1.5) > 14) parts.push(box(ex - 0.06, ex + 0.06, ey, ey + 0.002, z, z + 3, 0xe8e6df));
  }
  for (const zc of [-13, 13]) {
    for (let x = LANES.x0 + 0.4; x < LANES.x1 - 0.2; x += 0.9) {
      const y = roadHeight(x) + LIFT + 0.002;
      parts.push(box(x, x + 0.45, y, y + 0.002, zc - 1.8, zc + 1.8, 0xe8e6df));
    }
  }
  return mergeGeometries(parts);
}

function palmGeometries() {
  const trunk = new THREE.CylinderGeometry(0.17, 0.26, 1, 7, 1, true);
  trunk.translate(0, 0.5, 0);
  const fronds = [];
  for (let i = 0; i < 9; i++) {
    const f = new THREE.BoxGeometry(0.55, 0.05, 3.4);
    f.translate(0, 0, 1.7);
    f.rotateX(0.5 + (i % 3) * 0.12);
    f.rotateY((i / 9) * Math.PI * 2);
    f.deleteAttribute('uv');
    fronds.push(f);
  }
  return { trunk, crown: mergeGeometries(fronds) };
}
function lampGeometry() {
  const pole = new THREE.CylinderGeometry(0.06, 0.09, 5.2, 6);
  pole.translate(0, 2.6, 0);
  const head = new THREE.BoxGeometry(0.9, 0.12, 0.3);
  head.translate(0.4, 5.25, 0);
  pole.deleteAttribute('uv'); head.deleteAttribute('uv');
  return mergeGeometries([pole, head].map((g) => g.index ? g : g));
}

// building facade material: windows from the world position (lit and dark panes, shop fronts at the bottom)
function buildingMaterial() {
  const m = new THREE.MeshStandardMaterial({ color: 0xffffff, roughness: 0.82, metalness: 0 });
  m.onBeforeCompile = (sh) => {
    sh.vertexShader = sh.vertexShader
      .replace('#include <common>', '#include <common>\nvarying vec3 vWP; varying vec3 vWN;')
      .replace('#include <project_vertex>', `#include <project_vertex>
        vec4 wp4 = vec4(transformed, 1.0);
        #ifdef USE_INSTANCING
          wp4 = instanceMatrix * wp4;
        #endif
        vWP = (modelMatrix * wp4).xyz;
        vWN = normalize(mat3(modelMatrix) * objectNormal);`);
    sh.fragmentShader = sh.fragmentShader
      .replace('#include <common>', `#include <common>
        varying vec3 vWP; varying vec3 vWN;
        float h21(vec2 p) { return fract(sin(dot(p, vec2(12.9898, 78.233))) * 43758.5453); }`)
      .replace('#include <color_fragment>', `#include <color_fragment>
        if (abs(vWN.y) < 0.5) {
          bool onX = abs(vWN.x) > 0.5;
          float u = onX ? vWP.z : vWP.x;
          float side = onX ? vWP.x : vWP.z;
          float y = vWP.y - 0.15;
          float shop = step(y, 3.8);
          vec2 cw = mix(vec2(3.2, 3.3), vec2(4.8, 3.8), shop);
          vec2 cell = vec2(u, y) / cw;
          vec2 f = fract(cell), id = floor(cell);
          vec2 lo = mix(vec2(0.2, 0.22), vec2(0.08, 0.12), shop), hi = mix(vec2(0.8, 0.8), vec2(0.92, 0.86), shop);
          float win = step(lo.x, f.x) * step(f.x, hi.x) * step(lo.y, f.y) * step(f.y, hi.y);
          float r = h21(id + vec2(0.0, floor(side) * 3.7));
          vec3 glass = mix(vec3(0.13, 0.18, 0.25), vec3(0.98, 0.82, 0.55), step(0.86, r) * (1.0 - shop));
          glass = mix(glass, vec3(0.30, 0.22, 0.17), shop * step(0.5, r));
          diffuseColor.rgb = mix(diffuseColor.rgb, glass, win);
          // a darker band under every floor
          diffuseColor.rgb *= 1.0 - 0.07 * step(f.y, 0.1);
        }`);
  };
  return m;
}

export function createEndless(scene, { requestShadow = () => {} } = {}) {
  const root = new THREE.Group();
  root.name = 'endless';
  root.visible = false;
  scene.add(root);

  const groundGeo = groundGeometry();
  const groundMat = new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.95, metalness: 0, polygonOffset: true, polygonOffsetFactor: -2, polygonOffsetUnits: -8 });
  const bMat = buildingMaterial();
  const unit = new THREE.BoxGeometry(1, 1, 1);
  unit.deleteAttribute('uv');
  const { trunk, crown } = palmGeometries();
  const trunkMat = new THREE.MeshStandardMaterial({ color: 0x7a6248, roughness: 1 });
  const crownMat = new THREE.MeshStandardMaterial({ color: 0x3f6b2e, roughness: 0.9, side: THREE.DoubleSide });
  const lamp = lampGeometry();
  const lampMat = new THREE.MeshStandardMaterial({ color: 0x3b3f44, roughness: 0.6, metalness: 0.4 });

  const MAXB = 70, MAXP = 24, MAXL = 14;
  const pool = [];
  const mk = () => {
    const g = new THREE.Group();
    const ground = new THREE.Mesh(groundGeo, groundMat); ground.receiveShadow = true;
    const b = new THREE.InstancedMesh(unit, bMat, MAXB); b.castShadow = b.receiveShadow = true; b.frustumCulled = false;
    b.instanceMatrix.setUsage(THREE.DynamicDrawUsage);
    const t = new THREE.InstancedMesh(trunk, trunkMat, MAXP); t.castShadow = true; t.frustumCulled = false;
    const c = new THREE.InstancedMesh(crown, crownMat, MAXP); c.castShadow = true; c.frustumCulled = false;
    const l = new THREE.InstancedMesh(lamp, lampMat, MAXL); l.frustumCulled = false;
    g.add(ground, b, t, c, l);
    g.userData = { k: null, ground, b, t, c, l };
    root.add(g);
    return g;
  };
  for (let i = 0; i < REACH * 2 + 1; i++) pool.push(mk());

  const _m = new THREE.Matrix4(), _q = new THREE.Quaternion(), _p = new THREE.Vector3(), _s = new THREE.Vector3(), _c = new THREE.Color();
  const YAXIS = new THREE.Vector3(0, 1, 0);

  function fill(g, k) {
    const U = g.userData, z0 = centre(k), r = mulberry32(k * 7919 + 13);
    U.k = k;
    g.position.set(0, 0, z0);
    // buildings (instance matrices are chunk-local: x, z about the chunk centre)
    let nb = 0;
    const put = (cx, cy, cz, sx, sy, sz, col) => {
      if (nb >= MAXB) return;
      _p.set(cx, cy, cz); _s.set(sx, sy, sz); _q.identity();
      _m.compose(_p, _q, _s);
      U.b.setMatrixAt(nb, _m); U.b.setColorAt(nb, col);
      nb++;
    };
    for (const [za, zb] of [[-HALF + 1.5, -10.5], [10.5, HALF - 1.5]]) {
      let z = za;
      while (zb - z > 8) {
        let w = 15 + r() * 15;
        if (zb - z - w < 12) w = zb - z;
        const d = 18 + r() * 12, setback = r() * 2.5, h = r() < 0.72 ? 9 + r() * 10 : 22 + r() * 30;
        const front = -31 - setback;
        const col = PASTELS[Math.floor(r() * PASTELS.length)];
        put(front - d / 2, 0.15 + h / 2, z + w / 2, d, h, w - 0.8, col);
        // a roof box now and then
        if (r() < 0.5) put(front - d / 2, 0.15 + h + 0.9, z + w / 2, d * 0.4, 1.8, w * 0.4, TOWERS[Math.floor(r() * TOWERS.length)]);
        z += w;
      }
      // a taller block behind the row
      const bw = 24 + r() * 20, bh = 38 + r() * 55;
      put(-72 - r() * 14, 0.15 + bh / 2, (za + zb) / 2 + (r() - 0.5) * 8, 22 + r() * 8, bh, bw, TOWERS[Math.floor(r() * TOWERS.length)]);
    }
    U.b.count = nb;
    U.b.instanceMatrix.needsUpdate = true;
    if (U.b.instanceColor) U.b.instanceColor.needsUpdate = true;
    // palms along the park (two rows) and the hotel sidewalk, street lamps along both sidewalks
    let np = 0, nl = 0;
    const palm = (x, z, hh) => {
      if (np >= MAXP) return;
      const lean = (r() - 0.5) * 0.15;
      _q.setFromAxisAngle(new THREE.Vector3(0, 0, 1), lean);
      _p.set(x, CURB_HEIGHT, z); _s.set(1, hh, 1);
      _m.compose(_p, _q, _s); U.t.setMatrixAt(np, _m);
      _p.set(x - Math.sin(lean) * hh, CURB_HEIGHT + hh * Math.cos(lean), z);
      _q.setFromAxisAngle(YAXIS, r() * 6.28); _s.set(1, 1, 1);
      _m.compose(_p, _q, _s); U.c.setMatrixAt(np, _m);
      np++;
    };
    for (let z = -HALF + 6; z < HALF; z += 13.75) {
      if (Math.abs(z) > 14) palm(-6.5, z + r() * 2, 7 + r() * 4);
      if (Math.abs(z) > 14 && r() < 0.8) palm(5.5 + r(), z + 6 + r() * 2, 6 + r() * 4);
    }
    for (let z = -HALF + 8; z < HALF; z += 27.5) {
      if (Math.abs(z) < 16 || nl >= MAXL - 1) continue;
      _q.setFromAxisAngle(YAXIS, Math.PI);
      _p.set(SIDEWALK_E.x0 + 0.6, CURB_HEIGHT, z); _s.set(1, 1, 1);
      _m.compose(_p, _q, _s); U.l.setMatrixAt(nl++, _m);
      _q.identity();
      _p.set(SIDEWALK_W.x1 - 0.6, CURB_HEIGHT, z + 13); _m.compose(_p, _q, _s); U.l.setMatrixAt(nl++, _m);
    }
    U.t.count = U.c.count = np; U.l.count = nl;
    U.t.instanceMatrix.needsUpdate = U.c.instanceMatrix.needsUpdate = U.l.instanceMatrix.needsUpdate = true;
  }

  // -- pedestrians: simple figures (torso, head, two legs, two arms) walking the sidewalks and the park --
  const N = 90;
  const P = (() => {
    const mkPart = (geo, n, castShadow = false) => { const m = new THREE.InstancedMesh(geo, new THREE.MeshStandardMaterial({ roughness: 0.85 }), n); m.frustumCulled = false; m.castShadow = castShadow; m.instanceMatrix.setUsage(THREE.DynamicDrawUsage); root.add(m); return m; };
    const torso = new THREE.BoxGeometry(0.42, 0.62, 0.24); torso.translate(0, 1.1, 0);
    const head = new THREE.SphereGeometry(0.12, 8, 6); head.translate(0, 1.55, 0);
    const leg = new THREE.BoxGeometry(0.16, 0.8, 0.18); leg.translate(0, -0.4, 0);
    const arm = new THREE.BoxGeometry(0.1, 0.58, 0.12); arm.translate(0, -0.29, 0);
    const parts = { torso: mkPart(torso, N, true), head: mkPart(head, N), leg: mkPart(leg, N * 2), arm: mkPart(arm, N * 2) };
    const shirts = [0xd94f4f, 0x3f7fd0, 0xf2c14e, 0x4fb286, 0xffffff, 0xe27fb0, 0x333a44, 0xf28c3a].map((h) => new THREE.Color(h));
    const legsC = [0x2d3a55, 0x3b3b3b, 0xc9b99a, 0x1f2a44, 0x6b4a2b].map((h) => new THREE.Color(h));
    const skins = [0xe8b790, 0xc98f63, 0x8a5a3a, 0xf1cfae, 0x6b432a].map((h) => new THREE.Color(h));
    const pick = (a) => a[Math.floor(Math.random() * a.length)];
    const peds = [];
    const lanes = [-28, -26.5, -25, -12.5, -11.3, -2.2, 0.4, 2.2, 7, -5];
    for (let i = 0; i < N; i++) {
      const sh = pick(shirts), lg = pick(legsC), sk = pick(skins);
      parts.torso.setColorAt(i, sh); parts.head.setColorAt(i, sk);
      parts.leg.setColorAt(i * 2, lg); parts.leg.setColorAt(i * 2 + 1, lg);
      parts.arm.setColorAt(i * 2, sh); parts.arm.setColorAt(i * 2 + 1, sh);
      peds.push({ x: lanes[i % lanes.length] + (Math.random() - 0.5) * 0.8, z: 1e6, dir: Math.random() < 0.5 ? 1 : -1, v: 1.1 + Math.random() * 0.7, ph: Math.random() * 6, s: 0.92 + Math.random() * 0.16 });
    }
    for (const m of Object.values(parts)) if (m.instanceColor) m.instanceColor.needsUpdate = true;
    return { parts, peds };
  })();
  const zero = new THREE.Matrix4().makeScale(0, 0, 0);
  const _pp = new THREE.Vector3(), _qq = new THREE.Quaternion(), _ss = new THREE.Vector3(), _mm = new THREE.Matrix4(), _lq = new THREE.Quaternion(), _lp = new THREE.Vector3();
  const XAX = new THREE.Vector3(1, 0, 0);
  function updatePeds(dt, camZ) {
    const { parts, peds } = P;
    for (let i = 0; i < N; i++) {
      const p = peds[i];
      p.z += p.dir * p.v * dt; p.ph += p.v * dt * 4.2;
      // out of range, or inside the hand-built world (its own crowd lives there): re-place near the viewer
      if (Math.abs(p.z - camZ) > 260 || Math.abs(p.z) < 420) {
        const side = Math.random() < 0.5 ? -1 : 1;
        p.z = camZ + (Math.random() * 2 - 1) * 240;
        if (Math.abs(p.z) < 420) { p.z = 1e6; }
        p.dir = side;
      }
      const hidden = p.z > 1e5;
      const yaw = p.dir > 0 ? 0 : Math.PI;   // +z is south: walking toward +z faces +z (model front = +z)
      _qq.setFromAxisAngle(YAXIS, yaw);
      _ss.set(p.s, p.s, p.s);
      const y0 = CURB_HEIGHT + 0.02;
      const swing = Math.sin(p.ph) * 0.55;
      const place = (mesh, idx, ox, oy, oz, rotX) => {
        if (hidden) { mesh.setMatrixAt(idx, zero); return; }
        _lp.set(ox * p.s, oy * p.s, oz).applyQuaternion(_qq);
        _pp.set(p.x + _lp.x, y0 + _lp.y, p.z + _lp.z);
        _lq.setFromAxisAngle(XAX, rotX); _lq.premultiply(_qq);
        _mm.compose(_pp, _lq, _ss);
        mesh.setMatrixAt(idx, _mm);
      };
      place(parts.torso, i, 0, 0, 0, 0);
      place(parts.head, i, 0, 0, 0, 0);
      place(parts.leg, i * 2, -0.11, 0.8, 0, swing);
      place(parts.leg, i * 2 + 1, 0.11, 0.8, 0, -swing);
      place(parts.arm, i * 2, -0.26, 1.38, 0, -swing * 0.8);
      place(parts.arm, i * 2 + 1, 0.26, 1.38, 0, swing * 0.8);
    }
    for (const m of Object.values(parts)) m.instanceMatrix.needsUpdate = true;
  }

  let on = false, lastK = NaN;
  return {
    get on() { return on; },
    setOn(v) {
      on = !!v; root.visible = on; lastK = NaN;
      if (!on) for (const g of pool) g.userData.k = null;
      requestShadow();
    },
    // viewer z (m): keep the pool on the chunks around it
    update(dt, z) {
      if (!on) return;
      const kc = Math.round((z - CZ0) / PERIOD);
      if (kc !== lastK) {
        lastK = kc;
        const want = [];
        for (let k = kc - REACH; k <= kc + REACH; k++) if (valid(k)) want.push(k);
        const have = new Map(pool.filter((g) => g.userData.k !== null && want.includes(g.userData.k)).map((g) => [g.userData.k, g]));
        const free = pool.filter((g) => !have.has(g.userData.k) || g.userData.k === null);
        for (const g of pool) g.visible = false;
        for (const k of want) {
          let g = have.get(k);
          if (!g) { g = free.pop(); if (!g) continue; fill(g, k); }
          g.visible = true;
        }
        requestShadow();
      }
      updatePeds(dt, z);
    },
  };
}
