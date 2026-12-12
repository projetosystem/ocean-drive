// Vehicles converted from the MTA pack (public/models/mta/*.glb, see CHANGELOG.md for the
// credit and licence note): textured cars, a motorbike and a quad bike with their wheels as
// separate nodes. tools: dff2glb (vehicle.py). The files are glTF in metres, nose at +z, the
// car's left at +x, the origin at the middle of the wheelbase with the tyres on y = 0, and
// carry `extras` on the root: length, wheelbase, track, wheelR, wheels (the wheel nodes).
// Materials: role `paint` (body colour, set per instance), `paint2` (dark trim), `glass`,
// `lamp`, and the textured rest.
//
// A car is built from a file into an instance (root, wheel nodes, the driver's anchor) and,
// for the player, wrapped in a view with the interface vehicles/index.js drives (the same as
// the hero's and the fleet cars'): apply(v), lod(dist), eye(out), eyeQuat(out), attachDriver.
import * as THREE from 'three';
import { GLTFLoader } from 'three/addons/loaders/GLTFLoader.js';
import { LOD } from './lod.js';
import { rideDrop } from '../vehicles/sim.js';

const BASE = 'models/mta/';
const FLIP_Y = new THREE.Quaternion().setFromAxisAngle(new THREE.Vector3(0, 1, 0), Math.PI);

// which file a parked body kind / paint draws: the lighter models only (the whole pack is in
// public/models/mta; the heavy ones, i8 and saveiro-cross, are for close-ups)
export const FLEET_POOL = {
  hatch: ['carro-golf'],
  sedan: ['carro-lancer'],
  wagon: ['carro-lancer'],
  coupe: ['carro-silvia', 'carro-toyota-supra', 'carro-gtr', 'carro-shelby'],
  suv: ['carro-vapid', 'carro-suburban'],
  crossover: ['carro-suburban'],   // (no model of their own: the nearest body, scaled to the kind's length)
  pickup: ['carro-suburban'],
};
// the heavy ones stay out of the fleet and the traffic; they can only be spawned from the F1 panel
export const SPAWN_EXTRA = [{ kind: 'coupe', mta: 'carro-bmw-i8' }, { kind: 'pickup', mta: 'carro-saveiro-cross' }];
export const MOTO_FILE = 'moto-kawasaki';
export const QUAD_FILE = 'quadriciclo';
export const modelFor = (kind, color = 0) => {
  const pool = FLEET_POOL[kind];
  if (!pool || !pool.length) return null;   // no MTA model for this kind: the generic body stays
  return pool[Math.abs(color | 0) % pool.length];
};

const cache = new Map();   // name -> Promise<gltf | null>
export const loaded = new Map();   // name -> gltf (once it is in)
// a few vertices of the converted files carry zero-length normals: normalised in the shader that
// is NaN, and one NaN pixel in the HDR buffer smears through the bloom blur into a black screen
// (the Golf, up close). Those normals get the face-up direction.
function fixNormals(g) {
  const seen = new Set();
  g.scene.traverse((o) => {
    const a = o.isMesh && o.geometry.attributes.normal;
    if (!a || seen.has(o.geometry)) return;
    seen.add(o.geometry);
    for (let i = 0; i < a.count; i++) {
      const x = a.getX(i), y = a.getY(i), z = a.getZ(i);
      const l = x * x + y * y + z * z;
      if (!(l > 0.25) || !Number.isFinite(l)) a.setXYZ(i, 0, 1, 0);
    }
    a.needsUpdate = true;
  });
}

export function loadMta(name) {
  if (new URLSearchParams(location.search).has('shot')) return Promise.resolve(null);
  if (!cache.has(name)) {
    cache.set(name, new GLTFLoader().loadAsync(`${BASE}${name}.glb`)
      .then((g) => { fixNormals(g); g.userData.mtaName = name; loaded.set(name, g); return g; })
      .catch((e) => { console.warn('mta: ' + name + ' failed', e); return null; }));
  }
  return cache.get(name);
}

// one instance: clones the file's scene (geometry and textures are shared), its own paint
export function instantiate(gltf, { color = 0xb9bcbf, length = null, env = null, shadows = true } = {}) {
  const src = gltf.scene.children[0] ?? gltf.scene;
  const info = src.userData ?? {};
  const model = src.clone(true);
  const s = length && info.length ? length / info.length : 1;
  model.scale.setScalar(s);
  const root = new THREE.Group();
  root.add(model);
  const paint = new THREE.MeshPhysicalMaterial({ color, roughness: 0.32, metalness: 0.35, clearcoat: 1, clearcoatRoughness: 0.06, envMap: env, envMapIntensity: 1 });
  const trim = new THREE.MeshStandardMaterial({ color: 0x1a1b1d, roughness: 0.55, metalness: 0.1 });
  const glass = new THREE.MeshStandardMaterial({ color: 0x0d1319, roughness: 0.05, metalness: 0, transparent: true, opacity: 0.42, depthWrite: false, envMap: env, envMapIntensity: 1 });
  const swapped = new Map();
  model.traverse((o) => {
    if (!o.isMesh) return;
    let m = swapped.get(o.material);
    if (!m) {
      const role = o.material.userData?.role;
      if (role === 'paint') m = paint;
      else if (role === 'paint2' || role === 'paint3' || role === 'paint4') m = trim;
      else if (role === 'glass') m = glass;
      else {
        m = o.material;
        m.roughness = role === 'lamp' ? 0.25 : 0.62;
        m.metalness = 0.05;
        if (m.map) m.map.anisotropy = 4;
        if (env && !m.envMap) { m.envMap = env; m.envMapIntensity = 0.6; }
        m.side = THREE.FrontSide === m.side ? m.side : THREE.DoubleSide;
      }
      swapped.set(o.material, m);
    }
    o.material = m;
    o.castShadow = shadows && m !== glass;
    o.receiveShadow = false;   // (self-shadowing on these low-poly bodies drew stair-step acne across the paint)
    if (m === glass) o.renderOrder = 2;
  });
  const wheels = {};
  for (const tag of ['FL', 'FR', 'RL', 'RR', 'F', 'R']) {
    const w = model.getObjectByName('wheel_' + tag);
    if (w) wheels[tag] = w;
  }
  // (a file whose wheel dummy sits well off the wheel's radius - the Saveiro's front 6 cm low, rear 6 cm
  // high - gets the wheels set to the radius, so all four touch the road)
  for (const w of Object.values(wheels)) {
    const r = info.wheelR;
    if (r && Math.abs(w.position.y - r) > 0.05) w.position.y = r;
  }
  const driver = model.getObjectByName('driver');
  // the openable parts (doors, bonnet, boot): nodes part_<tag> hinged on their own origin
  const parts = {};
  for (const t of Object.keys(OPEN_ANGLE)) { const n = model.getObjectByName('part_' + t); if (n) parts[t] = { node: n, cur: 0, tgt: 0 }; }
  const scissor = /i8/.test(gltf.userData?.mtaName ?? src.name ?? '');
  const box = new THREE.Box3().setFromObject(model);
  const I = { root, model, wheels, driver, paint, parts, scissor, scale: s, info, len: (info.length ?? 4.5) * s, wheelR: (info.wheelR ?? 0.34) * s,
    zc: (box.max.z + box.min.z) / 2, top: box.max.y, width: (info.width ?? 1.9) * s };
  if (Object.keys(parts).length) OPENABLE.add(I);
  return I;
}

// ---------------------------------------------------------------------------
// doors, bonnet and boot: Z doors, X bonnet, G boot (vehicles/index.js), on the car the player is
// in or standing next to. Each part is a node hinged on its own origin (the converted models carry
// them separately); the angle eases toward its target.
const OPEN_ANGLE = {   // [axis, radians]: left doors swing out toward +x, right toward -x
  door_lf: ['y', -1.15], door_rf: ['y', 1.15], door_lr: ['y', -1.0], door_rr: ['y', 1.0],
  bonnet: ['x', -0.95], boot: ['x', 0.95],
};
const OPENABLE = new Set();
const tmpW = new THREE.Vector3();
let partsRaf = 0, partsT = 0;
const ease = (x) => x * x * (3 - 2 * x);
function stepParts(now) {
  partsRaf = 0;
  const dt = Math.min(0.25, (now - partsT) / 1000 || 0.016);
  partsT = now;
  let busy = false;
  for (const I of OPENABLE) {
    for (const [t, p] of Object.entries(I.parts)) {
      if (p.cur === p.tgt) continue;
      p.cur += Math.sign(p.tgt - p.cur) * Math.min(Math.abs(p.tgt - p.cur), dt / 0.55);
      if (Math.abs(p.tgt - p.cur) < 1e-3) p.cur = p.tgt;
      const [axis, ang] = I.scissor && t.startsWith('door') ? ['x', 1.05] : OPEN_ANGLE[t];
      p.node.rotation.set(0, 0, 0);
      p.node.rotation[axis] = ang * ease(p.cur);
      if (p.cur !== p.tgt) busy = true;
    }
  }
  if (busy) partsRaf = requestAnimationFrame(stepParts);
}
// the nearest openable car within maxD of (x, z) that is in the scene: kind = 'doors' | 'bonnet' | 'boot'.
// Returns what it did ('open' / 'close') or null when no such car / part is near
export function nearestOpenable(x, z, maxD = 6) {
  let best = null, bd = maxD;
  for (const I of OPENABLE) {
    let vis = !!I.root.parent;
    for (let o = I.root; o && vis; o = o.parent) vis = o.visible;
    if (!vis) continue;
    I.root.getWorldPosition(tmpW);
    const d = Math.hypot(tmpW.x - x, tmpW.z - z);
    if (d < bd) { bd = d; best = I; }
  }
  return best;
}
// the car panel: set one part of an instance to a fraction open (0..1)
export function setPartOpen(I, tag, f) {
  const p = I?.parts?.[tag];
  if (!p) return;
  p.tgt = Math.min(1, Math.max(0, f));
  if (!partsRaf) { partsT = performance.now(); partsRaf = requestAnimationFrame(stepParts); }
}
// getting in / out: the front door nearest to (sx, sz) of the car at (cx, cz) swings open, stays `holdMs`, shuts
// (a door the player had already opened stays open). Returns false when the car has no doors.
const _dp = new THREE.Vector3();
export function swingDoor(cx, cz, sx, sz, holdMs = 1500) {
  const I = nearestOpenable(cx, cz, 4);
  if (!I) return false;
  let tag = null, bd = 1e9;
  for (const t of ['door_lf', 'door_rf']) {
    const p = I.parts[t]; if (!p) continue;
    p.node.getWorldPosition(_dp);
    const d = Math.hypot(_dp.x - sx, _dp.z - sz);
    if (d < bd) { bd = d; tag = t; }
  }
  if (!tag) return false;
  const was = I.parts[tag].tgt;
  setPartOpen(I, tag, 1);
  if (was === 0) setTimeout(() => { if (I.parts?.[tag]) setPartOpen(I, tag, 0); }, holdMs);
  return true;
}
export function toggleCarParts(kind, x, z, maxD = 6) {
  const best = nearestOpenable(x, z, maxD);
  if (!best) return null;
  const tags = kind === 'doors' ? ['door_lf', 'door_rf', 'door_lr', 'door_rr'] : [kind];
  const have = tags.filter((t) => best.parts[t]);
  if (!have.length) return null;
  const open = have.some((t) => best.parts[t].tgt === 0);
  for (const t of have) best.parts[t].tgt = open ? 1 : 0;
  if (!partsRaf) { partsT = performance.now(); partsRaf = requestAnimationFrame(stepParts); }
  return open ? 'open' : 'close';
}
function closeParts(I) {
  for (const [t, p] of Object.entries(I.parts ?? {})) { p.cur = p.tgt = 0; p.node.rotation.set(0, 0, 0); }
}

const tmpA = new THREE.Vector3();
export function seatAnchor(I) {
  const d = I.driver ? I.driver.position : tmpA.set(0.4, 0.5, 0);
  return new THREE.Vector3(Math.abs(d.x), d.y, d.z);
}
// the player's view of a car instance (the interface of cars-glb.js makeDrivable)
// wheel setup (car panel): `off` m the wheels move in toward the body, camber = degrees the top leans in
export const WHEELSET = { off: 0, camF: 0, camR: 0 };
export function setWheelParams(o = {}) {
  for (const k of ['off', 'camF', 'camR']) if (Number.isFinite(o[k])) WHEELSET[k] = o[k];
}
const _qa = new THREE.Quaternion(), _qb = new THREE.Quaternion(), _qc = new THREE.Quaternion();
const _AX = new THREE.Vector3(1, 0, 0), _AY = new THREE.Vector3(0, 1, 0), _AZ = new THREE.Vector3(0, 0, 1);
export function carView(scene, I, kind) {
  const eye = new THREE.Object3D();
  const pelvis = new THREE.Object3D();
  // (the model's driver anchor is the hips, in the model's own scale; the converted files put it on
  // the right, the steering wheel is on the left: the seat is mirrored. The eye 0.62 m above and a
  // little back; the anchor un-scaled so the seated body keeps its size)
  const sd = seatAnchor(I);
  pelvis.position.copy(sd).multiplyScalar(1);
  pelvis.scale.setScalar(1 / I.scale);
  eye.position.set(sd.x, sd.y + 0.62 / I.scale, sd.z - 0.05 / I.scale);
  I.model.add(pelvis, eye);
  const rig = { pelvis, eye, gripL: null, gripR: null, wheel: null, wheelAngle: 0, t: 0, body: null, update: null, chase: false };
  const wheels = [I.wheels.FL, I.wheels.FR, I.wheels.RL, I.wheels.RR];
  scene.add(I.root);
  const view = {
    kind, mta: true, root: I.root, rig,
    apply(v) {
      const g = I.root;
      g.visible = true;
      // the sprung body tips about its middle: a low nose / sill would sink into the road, so it is
      // lifted by what would go under (up to 10 cm), and rests on the asphalt
      const lift = Math.min(0.1, Math.max(0, Math.abs(v.pitch) * I.len * 0.5 - 0.04, Math.abs(v.roll) * 0.95 - 0.06));
      g.position.set(v.x, v.bodyY + lift, v.z);
      g.rotation.set(-v.pitch, v.yaw + Math.PI, -v.roll, 'YXZ');
      // (the suspension's ride height: the body and its panels move, the wheels stay on the ground)
      const drop = rideDrop();
      I.model.position.y = -(v.visSink ?? 0) - drop;
      for (const w of wheels) if (w) {
        w._y0 ??= w.position.y; w._x0 ??= w.position.x;
        w.position.y = w._y0 + drop / I.scale;
        w.position.x = w._x0 - Math.sign(w._x0) * WHEELSET.off / I.scale;
      }
      const dd = v.steer, ad = Math.abs(dd), S = v.spec;
      let inner = dd, outer = dd;
      if (ad > 1e-4) {
        const R = S.wheelbase / Math.tan(ad);
        inner = Math.sign(dd) * Math.atan(S.wheelbase / Math.max(0.5, R - S.track / 2));
        outer = Math.sign(dd) * Math.atan(S.wheelbase / (R + S.track / 2));
      }
      const angFL = dd > 0 ? outer : inner, angFR = dd > 0 ? inner : outer;
      // steer (y) * camber (z, top leans toward the body) * spin (x)
      const pose = (w, steer, cam) => {
        if (!w) return;
        const c = Math.sign(w._x0 ?? w.position.x) * cam * Math.PI / 180;
        _qa.setFromAxisAngle(_AY, steer);
        _qb.setFromAxisAngle(_AZ, c);
        _qc.setFromAxisAngle(_AX, v.wheelRot);
        w.quaternion.copy(_qa).multiply(_qb).multiply(_qc);
      };
      pose(wheels[0], -angFL, WHEELSET.camF);
      pose(wheels[1], -angFR, WHEELSET.camF);
      pose(wheels[2], 0, WHEELSET.camR);
      pose(wheels[3], 0, WHEELSET.camR);
      rig.wheelAngle = (v.steer / S.steerMax) * 0.75 * 2 * Math.PI;
      if (rig.body) {
        rig.body.visible = !!v.ridden && !rig.hidden;
        if (v.ridden && rig.update) { rig.t = v.t; g.updateMatrixWorld(true); rig.update(rig, v); }
      }
    },
    lod(dist) { I.root.visible = dist < LOD.cars; },
    eye: (out) => eye.getWorldPosition(out),
    eyeQuat: (out) => I.root.getWorldQuaternion(out).multiply(FLIP_Y),
    setView(mode) { rig.chase = mode === 'chase'; },
    attachDriver(body, { update = null } = {}) {
      pelvis.add(body);
      rig.body = body; rig.update = update;
      body.visible = false;
      return () => { pelvis.remove(body); rig.body = rig.update = null; };
    },
    dispose() { scene.remove(I.root); OPENABLE.delete(I); },
  };
  return view;
}

// ---------------------------------------------------------------------------
// the rideables that replace the procedural bike / ATV: the same fields vehicles/index.js
// poses (see pose3 there), built from the MTA motorbike and quad
let _blobTex = null;
function shadowBlob(w, l) {
  if (!_blobTex) {
    const c = document.createElement('canvas');
    c.width = c.height = 64;
    const x = c.getContext('2d');
    const g = x.createRadialGradient(32, 32, 2, 32, 32, 31);
    g.addColorStop(0, 'rgba(0,0,0,0.55)'); g.addColorStop(1, 'rgba(0,0,0,0)');
    x.fillStyle = g; x.fillRect(0, 0, 64, 64);
    _blobTex = new THREE.CanvasTexture(c);
  }
  const m = new THREE.Mesh(new THREE.PlaneGeometry(w, l).rotateX(-Math.PI / 2),
    new THREE.MeshBasicMaterial({ map: _blobTex, transparent: true, depthWrite: false, polygonOffset: true, polygonOffsetFactor: -2, polygonOffsetUnits: -2 }));
  m.renderOrder = 1; m.castShadow = false;
  return m;
}

// MTA models face +z; the rideables' sim faces -z, so the model turns half a lap in its group
export function buildMotoBike(gltf, env) {
  const I = instantiate(gltf, { color: 0x1e7a3c, length: 1.94, env });
  const root = new THREE.Group(), tilt = new THREE.Group();
  root.add(tilt);
  tilt.add(I.root);
  I.root.rotation.y = Math.PI;
  I.root.position.y = 0;
  const steer = new THREE.Object3D();
  tilt.add(steer);
  const shadow = shadowBlob(1.0, 2.6);
  return {
    root, tilt, steer, wheelF: I.wheels.F ?? new THREE.Object3D(), wheelR: I.wheels.R ?? new THREE.Object3D(),
    crank: new THREE.Object3D(), pedals: [], kick: new THREE.Object3D(), shadow, mat: { userData: { u: {} } }, R: I.wheelR,
    spin: -1,   // (the wheel nodes sit in a half-turned group)
    mta: true, inst: I,
  };
}

export function buildMotoQuad(gltf, env) {
  const I = instantiate(gltf, { color: 0xc92b22, length: 2.18, env });
  const root = new THREE.Group(), tilt = new THREE.Group();
  root.add(tilt);
  tilt.add(I.root);
  I.root.rotation.y = Math.PI;
  const steer = new THREE.Object3D();
  tilt.add(steer);
  // the sim's wheel list: FL FR RL RR with x, z in the sim frame (the nose at -z), a `hold`
  // that carries the wheel's height / steering and the `mesh` that spins
  const wheels = ['FL', 'FR', 'RL', 'RR'].map((tag) => {
    const node = I.wheels[tag];
    const k = I.scale;
    const hold = new THREE.Group();
    hold.position.copy(node.position).multiplyScalar(k);   // (in the unscaled, half-turned root)
    const x = -node.position.x * k, z = -node.position.z * k;
    node.position.set(0, 0, 0);
    node.scale.multiplyScalar(k);
    hold.add(node);
    I.root.add(hold);
    return { hold, mesh: node, x, z };
  });
  const shadow = shadowBlob(1.6, 2.8);
  const u = { uLights: { value: 0 }, uBeaconA: { value: 0 }, uBeaconB: { value: 0 } };
  return { root, tilt, steer, wheels, shadow, mat: { userData: { u } }, R: I.wheelR, spin: -1, mta: true, inst: I };
}

// ---------------------------------------------------------------------------
// the parked fleet (world/cars-glb.js buildFleet): near the viewer each parked car is drawn
// from its MTA model instead of the batched generic body; far away the batch stays. A car
// driven off (fleet.take) loses its instance, and the view the player drives is made from
// the same file (makeView).
export function createMtaFleet(scene, fleet, { env, seat, near = 62 }) {
  const NEAR2 = near * near, active = new Map();   // car -> instance
  const free = [];                                 // pool per model name
  const take = (c) => {
    const name = modelFor(c.kind, c.color);
    const gltf = name && loaded.get(name);
    if (!gltf) { if (name) loadMta(name); return null; }
    const pool = free.filter((f) => f.name === name);
    let I = pool[0];
    if (I) free.splice(free.indexOf(I), 1);
    else {
      I = instantiate(gltf, { color: c.color, length: c.L, env });
      I.name = name;
    }
    I.paint.color.setHex(c.color);
    closeParts(I);
    return I;
  };
  const hideBatch = (c, hide) => {
    if (hide) { c.override = true; for (const pt of c.parts) pt.bm.setVisibleAt(pt.id, false); }
    else { c.override = false; c.vis = false; c.lod = -1; }   // (the fleet's own update shows it again)
  };
  function drop(c) {
    const I = active.get(c);
    if (!I) return;
    scene.remove(I.root);
    free.push(I);
    active.delete(c);
    hideBatch(c, false);
  }
  const take0 = fleet.take, release0 = fleet.release;
  fleet.take = (c) => { drop(c); take0(c); };
  fleet.release = (c) => release0(c);
  const sin = Math.sin, cos = Math.cos;
  return {
    update(p) {
      for (const c of fleet.cars) {
        const d2 = (c.x - p.x) ** 2 + (c.z - p.z) ** 2;
        if (c.taken || d2 > NEAR2 * 1.2) { if (active.has(c)) drop(c); continue; }
        if (active.has(c) || d2 > NEAR2) continue;
        const I = take(c);
        if (!I) continue;
        const R = c.pose.yaw + Math.PI;
        // (the model's centre where the generic body's centre was)
        seat(I.root, c.x - I.zc * sin(R), c.z - I.zc * cos(R), R);
        I.root.visible = true;
        scene.add(I.root);
        active.set(c, I);
        hideBatch(c, true);
      }
    },
    makeView(kind, color, model = null) {
      const name = model ?? modelFor(kind, color);
      const gltf = name && loaded.get(name);
      if (!gltf) { if (name) loadMta(name); return null; }
      const I = instantiate(gltf, { color: color ?? 0xb9bcbf, length: lengthOf(kind), env });
      I.name = name;
      const view = carView(scene, I, kind);
      view.model = name;   // (the sound system keeps one layout per model)
      return view;
    },
    preload(kinds = Object.keys(FLEET_POOL)) { for (const k of kinds) for (const n of FLEET_POOL[k]) loadMta(n); },
  };
}
const LENGTH = { hatch: 4.2, sedan: 4.8, wagon: 4.86, coupe: 5.05, crossover: 4.45, suv: 4.72, pickup: 5.36 };
const lengthOf = (kind) => LENGTH[kind] ?? 4.8;

// a still, parked instance of one of the game's own models (null until its file has loaded)
const PARK_KINDS = Object.keys(FLEET_POOL);
const PARK_PAINTS = [0xb9bcbf, 0xe4e4e0, 0x1c1d1f, 0x1f2c44, 0x4a4d52, 0x8a1e1e, 0xb8a98a, 0xa6a9ac, 0x2e3033, 0xc9a227, 0x2f6b4f];
let _pl = 0;
// (a few models at a time, so decoding them never lands in one frame)
export function preloadParked() { const all = PARK_KINDS.flatMap((k) => FLEET_POOL[k]); const t = setInterval(() => { for (let i = 0; i < 2 && _pl < all.length; i++) loadMta(all[_pl++]); if (_pl >= all.length) clearInterval(t); }, 1500); }
export function makeParkedCar(rnd, env = null) {
  const kind = PARK_KINDS[Math.floor(rnd() * PARK_KINDS.length)];
  const pool = FLEET_POOL[kind];
  const name = pool[Math.floor(rnd() * pool.length)];
  const gltf = loaded.get(name);
  if (!gltf) { loadMta(name); return null; }
  const color = PARK_PAINTS[Math.floor(rnd() * PARK_PAINTS.length)];
  const I = instantiate(gltf, { color, length: lengthOf(kind), env });
  I.name = name;
  return I;
}
