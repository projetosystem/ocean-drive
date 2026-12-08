// Spectator mode (N): the body stays where it stands, the camera flies free (WASD, Space up, C down,
// Shift fast, wheel = speed) or follows a car (Tab next car, F back to free; mouse orbits, wheel zooms).
import * as THREE from 'three';

const SWALLOW = new Set(['KeyW', 'KeyA', 'KeyS', 'KeyD', 'Space', 'KeyC', 'KeyE', 'KeyQ', 'KeyF', 'Tab', 'ShiftLeft', 'ShiftRight', 'KeyG', 'KeyX']);

export function createSpectator({ camera, canSpectate = () => true, targets = () => [], groundAt = () => 0, shot = false }) {
  if (shot) return { active: false, update() {} };
  const st = { active: false, yaw: 0, pitch: 0, speed: 14, dist: 9, follow: -1, keys: new Set() };
  const pos = new THREE.Vector3(), look = new THREE.Vector3(), eul = new THREE.Euler(0, 0, 0, 'YXZ');
  let fTarget = null;

  const hint = document.createElement('div');
  hint.style.cssText = 'position:fixed;left:50%;bottom:18px;transform:translateX(-50%);z-index:40;padding:7px 14px;border-radius:8px;'
    + 'background:rgba(18,14,12,.78);color:#fff4e6;font:12px/1.4 system-ui,sans-serif;pointer-events:none;display:none;text-align:center;white-space:nowrap;max-width:94vw';
  document.body.appendChild(hint);
  const setHint = () => {
    hint.innerHTML = '<b>MODO ESPECTADOR</b> &nbsp; ' + (st.follow >= 0
      ? '<b>Mouse</b> girar &nbsp; <b>Roda</b> zoom &nbsp; <b>Tab</b> outro carro &nbsp; <b>F</b> câmera livre'
      : '<b>WASD</b> mover &nbsp; <b>Espaço</b>/<b>C</b> subir/descer &nbsp; <b>Shift</b> rápido &nbsp; <b>Roda</b> velocidade (' + Math.round(st.speed) + ' m/s) &nbsp; <b>Tab</b> seguir carro')
      + ' &nbsp; <b>N</b> sair';
  };

  function enter() {
    if (st.active || !canSpectate()) return;
    st.active = true; st.follow = -1; fTarget = null;
    pos.copy(camera.position); pos.y += 1.5;
    eul.setFromQuaternion(camera.quaternion, 'YXZ');
    st.yaw = eul.y; st.pitch = eul.x;
    st.keys.clear();
    hint.style.display = 'block'; setHint();
  }
  function leave() {
    if (!st.active) return;
    st.active = false; st.keys.clear(); fTarget = null;
    hint.style.display = 'none';
  }
  function cycle(dir = 1) {
    const list = targets();
    if (!list.length) return;
    // nearest first when starting; then the next one in the list
    if (st.follow < 0) {
      let bi = 0, bd = 1e12;
      list.forEach((t, i) => { const d = (t.x - pos.x) ** 2 + (t.z - pos.z) ** 2; if (d < bd) { bd = d; bi = i; } });
      st.follow = bi;
    } else st.follow = (st.follow + dir + list.length) % list.length;
    fTarget = list[st.follow];
    st.yaw = Math.atan2(pos.x - fTarget.x, pos.z - fTarget.z); st.pitch = -0.3;
    setHint();
  }

  window.addEventListener('keydown', (e) => {
    if (e.code === 'KeyN' && !e.repeat && !e.ctrlKey && !e.metaKey && !/INPUT|TEXTAREA|SELECT/.test(e.target?.tagName ?? '')) {
      st.active ? leave() : enter();
      return;
    }
    if (!st.active || !SWALLOW.has(e.code)) return;
    e.preventDefault(); e.stopImmediatePropagation();
    if (e.repeat) return;
    st.keys.add(e.code);
    if (e.code === 'Tab') cycle(e.shiftKey ? -1 : 1);
    if (e.code === 'KeyF' && st.follow >= 0) { st.follow = -1; fTarget = null; setHint(); }
  }, true);
  window.addEventListener('keyup', (e) => {
    if (!st.active || !SWALLOW.has(e.code)) return;
    st.keys.delete(e.code); e.stopImmediatePropagation();
  }, true);
  window.addEventListener('blur', () => st.keys.clear());
  window.addEventListener('mousemove', (e) => {
    if (!st.active || !(document.pointerLockElement || e.buttons)) return;
    st.yaw -= e.movementX * 0.0022;
    st.pitch = Math.max(-1.5, Math.min(1.5, st.pitch - e.movementY * 0.0022));
  });
  window.addEventListener('wheel', (e) => {
    if (!st.active) return;
    const k = Math.exp(-e.deltaY * 0.0015);
    if (st.follow >= 0) st.dist = Math.max(3, Math.min(60, st.dist / k));
    else st.speed = Math.max(2, Math.min(300, st.speed * k));
    setHint();
  }, { passive: true });

  return {
    get active() { return st.active; },
    toggle: () => (st.active ? leave() : enter()),
    leave,
    // after the walker / vehicles / avatar have posed the camera: take it over
    update(dt) {
      if (!st.active) return;
      if (st.follow >= 0) {
        const list = targets();
        fTarget = list[st.follow] ?? null;
        if (!fTarget) { st.follow = -1; setHint(); }
      }
      if (fTarget && st.follow >= 0) {
        look.set(fTarget.x, (fTarget.y ?? groundAt(fTarget.x, fTarget.z)) + 1.0, fTarget.z);
        const cp = Math.cos(st.pitch);
        const want = new THREE.Vector3(look.x + Math.sin(st.yaw) * cp * st.dist, look.y - Math.sin(st.pitch) * st.dist, look.z + Math.cos(st.yaw) * cp * st.dist);
        pos.lerp(want, 1 - Math.exp(-8 * dt));
        camera.position.copy(pos);
        camera.lookAt(look);
        return;
      }
      eul.set(st.pitch, st.yaw, 0, 'YXZ');
      camera.quaternion.setFromEuler(eul);
      const k = st.keys, sp = st.speed * (k.has('ShiftLeft') || k.has('ShiftRight') ? 4 : 1) * dt;
      const f = (k.has('KeyW') ? 1 : 0) - (k.has('KeyS') ? 1 : 0), r = (k.has('KeyD') ? 1 : 0) - (k.has('KeyA') ? 1 : 0), u = (k.has('Space') ? 1 : 0) - (k.has('KeyC') ? 1 : 0);
      const dir = new THREE.Vector3(0, 0, -1).applyQuaternion(camera.quaternion);
      const rt = new THREE.Vector3(1, 0, 0).applyQuaternion(camera.quaternion);
      pos.addScaledVector(dir, f * sp).addScaledVector(rt, r * sp);
      pos.y += u * sp;
      pos.y = Math.max(pos.y, groundAt(pos.x, pos.z) + 0.4);
      camera.position.copy(pos);
    },
  };
}
