// Speed bumps (lombadas) across the two lanes of Ocean Drive: a yellow-and-black striped hump
// following the road crown. Positions and height come from world/layout.js (BUMPS), which also
// lifts the ground height under them; setVisible(false) hides the meshes (the F1 panel
// switches the ground part off through layout.setBumps).
import * as THREE from 'three';
import { BUMPS, LANES, roadHeight, bumpHeight } from './layout.js';

export function createBumps(scene) {
  const c = document.createElement('canvas');
  c.width = 128; c.height = 16;
  const g = c.getContext('2d');
  g.fillStyle = '#f2c230'; g.fillRect(0, 0, 128, 16);
  g.fillStyle = '#1b1a18';
  for (let i = -2; i < 10; i++) { g.beginPath(); g.moveTo(i * 16, 16); g.lineTo(i * 16 + 8, 16); g.lineTo(i * 16 + 16, 0); g.lineTo(i * 16 + 8, 0); g.fill(); }
  const tex = new THREE.CanvasTexture(c);
  tex.colorSpace = THREE.SRGBColorSpace; tex.wrapS = tex.wrapT = THREE.RepeatWrapping;
  tex.anisotropy = 4;
  const mat = new THREE.MeshStandardMaterial({ map: tex, roughness: 0.85 });
  const group = new THREE.Group();
  group.name = 'speed-bumps';
  const NX = 14, NZ = 20, W = LANES.x1 - LANES.x0;
  const pos = [], uv = [], idx = [];
  for (let j = 0; j <= NZ; j++) {
    const dz = -BUMPS.len + (2 * BUMPS.len * j) / NZ;
    for (let i = 0; i <= NX; i++) {
      const x = LANES.x0 + (W * i) / NX;
      const h = BUMPS.h * (0.5 + 0.5 * Math.cos((Math.PI * Math.abs(dz)) / BUMPS.len));
      pos.push(x, roadHeight(x) + h + 0.004, dz);
      uv.push(i / NX * 3.5, j / NZ);
    }
  }
  for (let j = 0; j < NZ; j++) for (let i = 0; i < NX; i++) {
    const a = j * (NX + 1) + i, b = a + 1, d = a + NX + 1, e = d + 1;
    idx.push(a, d, b, b, d, e);
  }
  const geo = new THREE.BufferGeometry();
  geo.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
  geo.setAttribute('uv', new THREE.Float32BufferAttribute(uv, 2));
  geo.setIndex(idx);
  geo.computeVertexNormals();
  const proto = new THREE.Mesh(geo, mat);
  proto.receiveShadow = true;
  for (const z of BUMPS.zs) { const m = proto.clone(); m.position.z = z; group.add(m); }
  scene.add(group);
  return {
    group,
    setVisible(on) { group.visible = !!on; },
    heightAt: bumpHeight,
  };
}
