// Endless street (F1 "Rua infinita"): beyond the hand-built district (|z| > START) Ocean Drive goes on for
// ever. Chunks of one block (110 m, a cross street in the middle) are generated around the viewer from a
// seeded random per chunk index (so a block looks the same when you come back to it) and recycled from a
// pool as you move: the ground (asphalt, sidewalks, park, sand, sea wall), the hotel row and the towers
// behind it, palms, street lamps, plus pedestrians walking the sidewalks and the park.
import * as THREE from 'three';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';
import { makeParkedCar, preloadParked } from './mta-vehicles.js';
import { createPerson } from './mixamo.js';
import { outfit } from './crowd.js';
import { mulberry32 } from '../textures/noise.js';
import { SIDEWALK_W, PARKING, LANES, SIDEWALK_E, PARK, SAND, CURB_HEIGHT, roadHeight, sandHeight } from './layout.js';

// A tile is the hand-built district's repeating run (hotel blocks -292..292, cross streets at z = +-79, +-190,
// +-300), 600 m long; tile n is that run moved by 600 n. Tile 0 is the real world; the others are clones of
// its hotels (same models, LOD and all) on top of a generated ground, palms and lamps.
const PERIOD = 600;
const HALF = PERIOD / 2;
const CROSS_AT = [-300, -190, -79, 79, 190, 300];   // cross streets inside a tile (the +-300 ones are shared with the neighbours)
const SLOTS = 5;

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
  // (every strip runs the tile's whole 600 m; the cross streets are added at the end)
  const road = (x) => roadHeight(x) + LIFT;
  parts.push(ribbon(PARKING.x0, LANES.x1, 16, road, 0x3a3b3e));
  const sw = CURB_HEIGHT + LIFT;
  parts.push(ribbon(SIDEWALK_W.x0, SIDEWALK_W.x1, 1, () => sw, 0xc9c3b6));
  parts.push(ribbon(SIDEWALK_E.x0, SIDEWALK_E.x1, 1, () => sw, 0xc9c3b6));
  parts.push(ribbon(PARK.x0, SAND.x0 - 0.7, 1, () => sw, 0x6f8a45));
  parts.push(ribbon(PARK.promenadeX - 1.8, PARK.promenadeX + 1.8, 1, () => sw + 0.002, 0xd6cfc0));
  parts.push(ribbon(SAND.x0 - 0.7, SAND.x0, 1, () => sw + 0.002, 0xb8b2a4));
  parts.push(ribbon(SAND.x0, SAND.x0 + 78, 30, (x) => sandHeight(x) + LIFT, 0xe6d3a8));
  // west of the hotel sidewalk: the ground behind the hotels
  parts.push(ribbon(-140, SIDEWALK_W.x0, 1, () => sw, 0xb9b3a4));
  // the sea wall
  parts.push(box(SAND.x0 - 0.6, SAND.x0 + 0.1, 0.1, 0.68, -HALF, HALF, 0xc9c0ab));
  // lane markings: the double yellow centre line, the dashed edge lines, zebra crossings at the cross street
  const my = roadHeight(LANES.centerX) + LIFT + 0.002;
  parts.push(box(LANES.centerX - 0.16, LANES.centerX - 0.06, my, my + 0.002, -HALF, HALF, 0xd9a521));
  parts.push(box(LANES.centerX + 0.06, LANES.centerX + 0.16, my, my + 0.002, -HALF, HALF, 0xd9a521));
  for (const ex of [PARKING.x1 - 0.05, LANES.x1 - 0.25]) {
    const ey = roadHeight(ex) + LIFT + 0.002;
    for (let z = -HALF + 2; z < HALF - 4; z += 9) if (!CROSS_AT.some((c) => Math.abs(z + 1.5 - c) < 14)) parts.push(box(ex - 0.06, ex + 0.06, ey, ey + 0.002, z, z + 3, 0xe8e6df));
  }
  for (const c of CROSS_AT) {
    // the cross street (west of the hotel sidewalk) and its zebra crossings over Ocean Drive
    parts.push(ribbon(-140, SIDEWALK_W.x0, 1, () => sw + 0.002, 0x3a3b3e, c - 9, c + 9));
    for (const zc of [c - 13, c + 13]) {
      for (let x = LANES.x0 + 0.4; x < LANES.x1 - 0.2; x += 0.9) {
        const y = roadHeight(x) + LIFT + 0.002;
        parts.push(box(x, x + 0.45, y, y + 0.002, zc - 1.8, zc + 1.8, 0xe8e6df));
      }
    }
  }
  // buildings filling the blocks west of the hotels (behind them and along both sides of every cross street),
  // closed by a wall at the far end, so the side streets no longer open onto empty ground
  {
    const r = mulberry32(4242);
    const cols = [0xe8d9bd, 0xd9c2a0, 0xcfd8d4, 0xe6b8a2, 0xc9c3d6, 0xf0e4c8, 0xb9c6c9, 0xe3cf9a];
    const sorted = [...CROSS_AT].sort((a, b) => a - b);
    const win = (x0, x1, z0, z1, h, onX) => {
      // rows of dark window panes on a facade
      for (let y = 3; y < h - 1.5; y += 3.2) {
        if (onX) for (let z = z0 + 1.5; z < z1 - 1.5; z += 3.4) parts.push(box(x0 - 0.04, x0, y, y + 1.5, z, z + 1.7, 0x2c3a46));
        else for (let x = x0 + 1.5; x < x1 - 1.5; x += 3.4) parts.push(box(x, x + 1.7, y, y + 1.5, z0 - 0.04, z0, 0x2c3a46));
      }
    };
    for (let i = 0; i < sorted.length - 1; i++) {
      const za = sorted[i] + 9, zb = sorted[i + 1] - 9;
      for (let z = za; z < zb - 4;) {
        const d = Math.min(zb - z, 16 + r() * 14);
        if (zb - (z + d) < 8) { z = z; }
        const z1 = zb - (z + d) < 8 ? zb : z + d;
        for (let x = -57; x > -140; ) {
          const w = Math.min(x + 140, 18 + r() * 16);
          const x0 = x - w, h = 10 + r() * 26, c = cols[Math.floor(r() * cols.length)];
          parts.push(box(x0, x, 0, h, z, z1, c));
          parts.push(box(x0 - 0.3, x + 0.3, h, h + 0.5, z - 0.3, z1 + 0.3, 0x8a8d90));   // parapet
          if (z === za) win(x0, x, z, z1, h, false);
          if (z1 === zb) win(x0, x, z1 + 0.04, z1, h, false);
          x = x0;
        }
        z = z1;
      }
    }
    // end wall across the cross streets and past the last blocks
    parts.push(box(-152, -140, 0, 34, -HALF, HALF, 0xcfc4ae));
    for (const c of CROSS_AT) parts.push(box(-152, -140, 0, 34, c - 9, c + 9, 0xcfc4ae));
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

export function createEndless(scene, { requestShadow = () => {}, hotels = null, lod = null, people = null, colliders = [] } = {}) {
  const root = new THREE.Group();
  root.name = 'endless';
  root.visible = false;
  scene.add(root);

  const groundGeo = groundGeometry();
  const groundMat = new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.95, metalness: 0, polygonOffset: true, polygonOffsetFactor: -2, polygonOffsetUnits: -8 });
  const { trunk, crown } = palmGeometries();
  const trunkMat = new THREE.MeshStandardMaterial({ color: 0x7a6248, roughness: 1 });
  const crownMat = new THREE.MeshStandardMaterial({ color: 0x3f6b2e, roughness: 0.9, side: THREE.DoubleSide });
  const lamp = lampGeometry();
  const lampMat = new THREE.MeshStandardMaterial({ color: 0x3b3f44, roughness: 0.6, metalness: 0.4 });

  const MAXP = 110, MAXL = 50;
  const pool = [];
  // the hotel blocks that repeat: the real hotel groups centred inside the tile (z -300 .. 300)
  let hotelSrc = null;
  const sources = () => {
    if (hotelSrc) return hotelSrc;
    hotelSrc = [];
    // children come as (base, detail) pairs per block: decide by the base's centre, for both
    const B = new THREE.Box3(), kids = hotels?.children ?? [];
    for (let i = 0; i + 1 < kids.length; i += 2) {
      B.makeEmpty(); B.setFromObject(kids[i]);
      if (!isFinite(B.min.z)) continue;
      if (Math.abs((B.min.z + B.max.z) / 2) < 300) hotelSrc.push(kids[i], kids[i + 1]);
    }
    return hotelSrc;
  };
  const mk = () => {
    const g = new THREE.Group();
    const ground = new THREE.Mesh(groundGeo, groundMat); ground.receiveShadow = true; ground.frustumCulled = false;
    const t = new THREE.InstancedMesh(trunk, trunkMat, MAXP); t.castShadow = true; t.frustumCulled = false;
    const c = new THREE.InstancedMesh(crown, crownMat, MAXP); c.castShadow = true; c.frustumCulled = false;
    const l = new THREE.InstancedMesh(lamp, lampMat, MAXL); l.frustumCulled = false;
    g.add(ground, t, c, l);
    const lodItems = [];
    for (const src of sources()) {
      const cl = src.clone(true);
      cl.visible = true;
      g.add(cl);
      if (lod) lodItems.push(...lod.cloneLod(src, cl));
    }
    g.userData = { n: null, lodItems, t, c, l, col: [], parked: false, pr: mulberry32(900 + pool.length * 31) };
    root.add(g);
    return g;
  };

  // parked cars: the game's own models along the kerb of each tile slot (they need their files loaded, so retried)
  function ensureParked(g) {
    const U = g.userData;
    if (U.parked) return;
    const r = U.pr;
    const spots = U.spots ?? (U.spots = (() => {
      const out = [];
      for (let z = -HALF + 20; z < HALF - 20; z += 15) if (r() < 0.4 && !CROSS_AT.some((c) => Math.abs(z - c) < 17)) out.push(z + (r() - 0.5) * 4);
      return out;
    })());
    U.cars = U.cars ?? [];
    if (U.cars.length < spots.length) {   // one car per call: instancing a model is not free
      const I = makeParkedCar(r, scene.environment);
      if (!I) { U.parked = false; return; }
      const z = spots[U.cars.length], x = -22.75 + (r() - 0.5) * 0.3;
      I.root.position.set(x, roadHeight(x), z - (I.zc ?? 0));
      I.root.rotation.y = (r() - 0.5) * 0.06;
      I.root.visible = !carsOff;
      g.add(I.root);
      U.cars.push(I);
      U.col.push({ x, z: z - 1.3, r: 1.0, car: true }, { x, z: z + 1.3, r: 1.0, car: true });
    }
    U.parked = U.cars.length >= spots.length;
  }

  const _m = new THREE.Matrix4(), _q = new THREE.Quaternion(), _p = new THREE.Vector3(), _s = new THREE.Vector3();
  const YAXIS = new THREE.Vector3(0, 1, 0), ZAXIS = new THREE.Vector3(0, 0, 1);

  function fill(g, n) {
    const U = g.userData, r = mulberry32(n * 7919 + 13);
    U.n = n;
    g.position.set(0, 0, PERIOD * n);
    for (const it of U.lodItems) it.off = PERIOD * n;
    // palms along the park (two rows), street lamps along both sidewalks (tile-local z)
    let np = 0, nl = 0;
    U.col.length = 0;
    const nearCross = (z, d = 14) => CROSS_AT.some((c) => Math.abs(z - c) < d);
    const palm = (x, z, hh) => {
      if (np >= MAXP) return;
      const lean = (r() - 0.5) * 0.15;
      _q.setFromAxisAngle(ZAXIS, lean);
      _p.set(x, CURB_HEIGHT, z); _s.set(1, hh, 1);
      _m.compose(_p, _q, _s); U.t.setMatrixAt(np, _m);
      _p.set(x - Math.sin(lean) * hh, CURB_HEIGHT + hh * Math.cos(lean), z);
      _q.setFromAxisAngle(YAXIS, r() * 6.28); _s.set(1, 1, 1);
      _m.compose(_p, _q, _s); U.c.setMatrixAt(np, _m);
      np++;
      U.col.push({ x, z, r: 0.35 });
    };
    for (let z = -HALF + 6; z < HALF; z += 13.75) {
      if (nearCross(z)) continue;
      palm(-6.5, z + r() * 2, 7 + r() * 4);
      if (r() < 0.8) palm(5.5 + r(), z + 6 + r() * 2, 6 + r() * 4);
    }
    for (let z = -HALF + 8; z < HALF; z += 27.5) {
      if (nearCross(z, 16) || nl >= MAXL - 1) continue;
      _q.setFromAxisAngle(YAXIS, Math.PI);
      _p.set(SIDEWALK_E.x0 + 0.6, CURB_HEIGHT, z); _s.set(1, 1, 1);
      _m.compose(_p, _q, _s); U.l.setMatrixAt(nl++, _m); U.col.push({ x: SIDEWALK_E.x0 + 0.6, z, r: 0.25 });
      if (!nearCross(z + 13, 16)) {
        _q.identity();
        _p.set(SIDEWALK_W.x1 - 0.6, CURB_HEIGHT, z + 13); _m.compose(_p, _q, _s); U.l.setMatrixAt(nl++, _m); U.col.push({ x: SIDEWALK_W.x1 - 0.6, z: z + 13, r: 0.25 });
      }
    }
    U.t.count = U.c.count = np; U.l.count = nl;
    U.t.instanceMatrix.needsUpdate = U.c.instanceMatrix.needsUpdate = U.l.instanceMatrix.needsUpdate = true;
  }

  // -- pedestrians: simple figures (torso, head, two legs, two arms) walking the sidewalks and the park --
  const N = people?.chars ? 0 : 90;   // blocky fallback only without the game's characters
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
    updateSkinned(dt, camZ);
    if (!N) return;
    const { parts, peds } = P;
    for (const m of Object.values(parts)) m.visible = !npcOff;
    if (npcOff) return;
    for (let i = 0; i < N; i++) {
      const p = peds[i];
      p.z += p.dir * p.v * dt; p.ph += p.v * dt * 4.2;
      // out of range, or inside the hand-built world (its own crowd lives there): re-place near the viewer
      if (Math.abs(p.z - camZ) > 260 || Math.abs(p.z) < 320) {
        const side = Math.random() < 0.5 ? -1 : 1;
        p.z = camZ + (Math.random() * 2 - 1) * 240;
        if (Math.abs(p.z) < 320) { p.z = 1e6; }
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

  // -- the game's own people (Mixamo skinned characters, same outfits as the crowd) --
  const SK = [];
  const SKN = 26, SK_FAR = 120, SK_SHADOW = 40;
  const _rnd = mulberry32(777);
  function makeSkinned() {
    if (SK.length || !people?.chars) return;
    const names = Object.keys(people.chars);
    const lanes = [-28, -26.5, -25, -12.5, -11.3, -2.2, 0.4, 2.2, 7, -5];
    for (let i = 0; i < SKN; i++) {
      const name = names[i % names.length], asset = people.chars[name];
      const P = createPerson(asset, { tints: outfit(_rnd) });
      const clip = asset.fem ? 'walk_casual_f' : 'walk_casual_m';
      const a = P.action(clip) ?? P.action('walk_casual_m') ?? P.action('walk_casual_f');
      if (!a) continue;
      a.play(); a.time = _rnd() * a.getClip().duration;
      P.root.visible = false;
      root.add(P.root); if (P.shadow) root.add(P.shadow);
      SK.push({ P, a, cs: P.speedOf(a.getClip().name) || 1.3, x: lanes[i % lanes.length] + (_rnd() - 0.5) * 0.8, z: 1e6, dir: _rnd() < 0.5 ? 1 : -1, v: 1.0 + _rnd() * 0.5, fr: i });
    }
  }
  let skFrame = 0, npcOff = false, carsOff = false;
  function updateSkinned(dt, camZ) {
    if (!SK.length) return;
    if (npcOff) { for (const p of SK) if (p.P.visible) p.P.setVisible(false); return; }
    skFrame++;
    for (const p of SK) {
      p.z += p.dir * p.v * dt;
      if (Math.abs(p.z - camZ) > 260 || Math.abs(p.z) < 320) {
        p.z = camZ + (Math.random() * 2 - 1) * 240;
        if (Math.abs(p.z) < 320) p.z = 1e6;
        p.dir = Math.random() < 0.5 ? 1 : -1;
      }
      const hidden = p.z > 1e5;
      const d = Math.abs(p.z - camZ);
      const vis = !hidden && d < SK_FAR * 2;
      if (p.P.visible !== vis) p.P.setVisible(vis);
      if (!vis) continue;
      const r = p.P.root;
      r.position.set(p.x, CURB_HEIGHT, p.z);
      r.rotation.y = p.dir > 0 ? 0 : Math.PI;
      p.P.setLevel(d < 50 ? 0 : 1);
      if (p.P.shadow) { p.P.shadow.visible = d < SK_SHADOW; if (p.P.shadow.visible) p.P.shadow.position.set(p.x, CURB_HEIGHT + 0.01, p.z); }
      p.a.timeScale = Math.min(1.4, Math.max(0.6, p.v / p.cs));
      const every = d < 40 ? 1 : d < 100 ? 2 : 4;
      if ((skFrame + p.fr) % every === 0) p.P.mixer.update(dt * every);
    }
  }

  // the real hotels past the district's own (|z| > 300) are replaced by the tiles' clones while this is on
  const realFar = [];
  function realFarHotels(hide) {
    if (!hotels) return;
    if (!realFar.length) {
      const B = new THREE.Box3(), kids = hotels.children;
      for (let i = 0; i + 1 < kids.length; i += 2) {
        B.makeEmpty(); B.setFromObject(kids[i]);
        if (isFinite(B.min.z) && Math.abs((B.min.z + B.max.z) / 2) >= 300) realFar.push(kids[i], kids[i + 1]);
      }
    }
    for (const c of realFar) c.visible = !hide;
  }

  // live circle colliders (palms, lamps, parked cars) for the tiles near the viewer
  function refreshColliders(c) {
    let k = 0;
    for (const g of pool) {
      if (!g.visible || g.userData.n == null) continue;
      const off = PERIOD * g.userData.n;
      if (Math.abs(off - c.z) > PERIOD) continue;
      for (const q of g.userData.col) {
        if (q.car && carsOff) continue;
        const wz = q.z + off;
        if (Math.abs(wz - c.z) > 45 || (c.x !== undefined && Math.abs(q.x - c.x) > 45)) continue;
        if (k >= colliders.length) break;
        const o = colliders[k++]; o.x = q.x; o.z = wz; o.r = q.r;
      }
    }
    for (; k < colliders.length; k++) colliders[k].r = 0;
  }

  let on = false, lastK = NaN, skTick = 0;
  return {
    get on() { return on; },
    get pool() { return pool; },
    setNpcsHidden(h) { npcOff = !!h; },
    setCarsHidden(h) {
      carsOff = !!h;
      for (const g of pool) for (const I of g.userData.cars ?? []) I.root.visible = !carsOff;
    },
    setOn(v) {
      on = !!v; root.visible = on; lastK = NaN;
      if (on) { makeSkinned(); preloadParked(); }
      if (on && !pool.length) for (let i = 0; i < SLOTS; i++) pool.push(mk());
      if (!on) { for (const g of pool) g.userData.n = null; for (const q of colliders) q.r = 0; }
      realFarHotels(on);
      lod?.invalidate();
      requestShadow();
    },
    // viewer z (m): keep the tile slots on the tiles around it
    update(dt, z, camPos = null) {
      if (!on) return;
      const kc = Math.round(z / PERIOD);
      if (kc !== lastK) {
        lastK = kc;
        const want = [];
        for (let n = kc - 2; n <= kc + 2; n++) if (n !== 0) want.push(n);
        const have = new Map(pool.filter((g) => want.includes(g.userData.n)).map((g) => [g.userData.n, g]));
        const free = pool.filter((g) => !have.has(g.userData.n));
        for (const g of pool) g.visible = false;
        for (const n of want) {
          let g = have.get(n);
          if (!g) { g = free.pop(); if (!g) continue; fill(g, n); }
          g.visible = true;
        }
        lod?.invalidate();
        requestShadow();
      }
      if ((skTick++ & 3) === 0) for (const g of pool) if (g.visible) ensureParked(g);
      updatePeds(dt, z);
      refreshColliders(camPos ?? { x: 0, z });
    },
  };
}
