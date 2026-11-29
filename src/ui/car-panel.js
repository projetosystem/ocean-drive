// Car panel, [Z]: which doors / bonnet / boot to open (each with its own slider) and the suspension
// (how far to lower or raise the body, spring and damping), for the car you are in or next to.
import { nearestOpenable, setPartOpen, WHEELSET, setWheelParams } from '../world/mta-vehicles.js';
import { SUSPENSIONS, SUSP_LIMITS, setSuspensionParams, getSuspension } from '../vehicles/sim.js';

const KEY = 'od.susp', WKEY = 'od.wheels';
const PARTS = [['door_lf', 'Porta dianteira esquerda'], ['door_rf', 'Porta dianteira direita'], ['door_lr', 'Porta traseira esquerda'],
  ['door_rr', 'Porta traseira direita'], ['bonnet', 'Capô'], ['boot', 'Porta-malas']];

export function createCarPanel({ pos, onSuspension, shot = false }) {
  if (shot) return null;
  try { const s = JSON.parse(localStorage.getItem(KEY)); if (s) setSuspensionParams(s); } catch { /* none saved */ }
  try { const w = JSON.parse(localStorage.getItem(WKEY)); if (w) setWheelParams(w); } catch { /* none saved */ }
  onSuspension?.();
  const css = document.createElement('style');
  css.textContent = `
    #carp { position: fixed; right: 18px; top: 50%; transform: translateY(-50%); width: min(340px, calc(100vw - 32px)); max-height: calc(100vh - 32px); overflow: auto; z-index: 41;
      padding: 14px 16px 12px; border-radius: 10px; background: rgba(18, 14, 12, 0.9); border: 1px solid rgba(255, 236, 205, 0.25); backdrop-filter: blur(8px);
      color: #fff4e6; font: 12px/1.45 system-ui, -apple-system, 'Segoe UI', sans-serif; }
    #carp.hidden { display: none; }
    #carp h3 { margin: 0 0 6px; font-size: 11px; font-weight: 600; letter-spacing: 0.16em; text-transform: uppercase; color: rgba(255, 236, 205, 0.75); }
    #carp h4 { margin: 14px 0 6px; font-size: 10px; font-weight: 600; letter-spacing: 0.14em; text-transform: uppercase; color: rgba(246, 214, 154, 0.9); }
    #carp .row { display: flex; align-items: center; gap: 8px; margin: 5px 0; }
    #carp .row label { width: 128px; flex: none; color: rgba(255, 244, 230, 0.85); }
    #carp .row input[type=range] { flex: 1; min-width: 0; accent-color: #f6d69a; }
    #carp .row .n { width: 50px; text-align: right; font-variant-numeric: tabular-nums; color: rgba(255, 244, 230, 0.8); }
    #carp .btns { display: flex; flex-wrap: wrap; gap: 6px; margin-top: 8px; }
    #carp button { padding: 5px 10px; border-radius: 6px; border: 1px solid rgba(255, 236, 205, 0.35); background: #3a2a20; color: #fff4e6; font: inherit; cursor: pointer; }
    #carp button:hover { background: #4d3828; }
    #carp .hint { margin-top: 10px; font-size: 10.5px; color: rgba(255, 244, 230, 0.5); }
    #carp .none { color: rgba(255, 244, 230, 0.55); margin: 4px 0; }`;
  document.head.appendChild(css);
  const el = document.createElement('div');
  el.id = 'carp';
  el.className = 'hidden';
  el.innerHTML = `<h3>Carro · Z</h3>
    <h4>Abrir</h4>
    <div id="carpparts"></div>
    <div class="btns"><button id="carpopen" type="button">Abrir tudo</button><button id="carpclose" type="button">Fechar tudo</button></div>
    <h4>Suspensão</h4>
    <div class="row"><label>Rebaixar</label><input id="carpdrop" type="range" step="1"><span class="n" id="carpdropn"></span></div>
    <div class="row"><label>Mola (dureza)</label><input id="carpk" type="range" step="1"><span class="n" id="carpkn"></span></div>
    <div class="row"><label>Amortecimento</label><input id="carpz" type="range" step="1"><span class="n" id="carpzn"></span></div>
    <div class="btns" id="carppre">${Object.entries(SUSPENSIONS).map(([k, v]) => `<button type="button" data-p="${k}">${v.label}</button>`).join('')}</div>
    <h4>Rodas</h4>
    <div class="row"><label>Para dentro</label><input id="carpoff" type="range" min="-5" max="12" step="1"><span class="n" id="carpoffn"></span></div>
    <div class="row"><label>Cambagem dianteira</label><input id="carpcf" type="range" min="0" max="25" step="1"><span class="n" id="carpcfn"></span></div>
    <div class="row"><label>Cambagem traseira</label><input id="carpcr" type="range" min="0" max="25" step="1"><span class="n" id="carpcrn"></span></div>
    <div class="btns"><button id="carpwreset" type="button">Rodas padrão</button></div>
    <div class="hint">Rebaixar abaixa a carroceria sobre as rodas (negativo = levanta); quanto mais baixo, mais o fundo raspa nas lombadas.<br>Z ou Esc fecha · X capô · G porta-malas</div>`;
  document.body.appendChild(el);
  for (const t of ['keydown', 'keyup']) el.addEventListener(t, (e) => { if (e.code !== 'KeyZ' && e.key !== 'Escape') e.stopPropagation(); });
  const $ = (id) => el.querySelector('#' + id);
  let target = null;

  function suspUi() {
    const s = getSuspension();
    const d = $('carpdrop'), k = $('carpk'), z = $('carpz');
    d.min = SUSP_LIMITS.drop[0] * 100; d.max = SUSP_LIMITS.drop[1] * 100; d.value = Math.round(s.drop * 100);
    k.min = SUSP_LIMITS.K[0]; k.max = SUSP_LIMITS.K[1]; k.value = Math.round(s.K);
    z.min = SUSP_LIMITS.z[0] * 100; z.max = SUSP_LIMITS.z[1] * 100; z.value = Math.round(s.z * 100);
    $('carpdropn').textContent = (s.drop > 0 ? '−' : s.drop < 0 ? '+' : '') + Math.abs(Math.round(s.drop * 100)) + ' cm';
    $('carpkn').textContent = Math.round(s.K);
    $('carpzn').textContent = Math.round(s.z * 100) + '%';
  }
  const apply = () => {
    setSuspensionParams({ drop: $('carpdrop').value / 100, K: +$('carpk').value, z: $('carpz').value / 100 });
    try { localStorage.setItem(KEY, JSON.stringify(getSuspension())); } catch { /* private window */ }
    suspUi(); onSuspension?.();
  };
  for (const id of ['carpdrop', 'carpk', 'carpz']) $(id).addEventListener('input', apply);
  for (const b of el.querySelectorAll('[data-p]')) b.addEventListener('click', () => { setSuspensionParams(SUSPENSIONS[b.dataset.p]); apply(); });

  function wheelUi() {
    $('carpoff').value = Math.round(WHEELSET.off * 100); $('carpcf').value = WHEELSET.camF; $('carpcr').value = WHEELSET.camR;
    $('carpoffn').textContent = Math.round(WHEELSET.off * 100) + ' cm';
    $('carpcfn').textContent = Math.round(WHEELSET.camF) + '°';
    $('carpcrn').textContent = Math.round(WHEELSET.camR) + '°';
  }
  const wapply = () => {
    setWheelParams({ off: $('carpoff').value / 100, camF: +$('carpcf').value, camR: +$('carpcr').value });
    try { localStorage.setItem(WKEY, JSON.stringify(WHEELSET)); } catch { /* private window */ }
    wheelUi(); onSuspension?.();
  };
  for (const id of ['carpoff', 'carpcf', 'carpcr']) $(id).addEventListener('input', wapply);
  $('carpwreset').addEventListener('click', () => { $('carpoff').value = 0; $('carpcf').value = 0; $('carpcr').value = 0; wapply(); });

  function partsUi() {
    const box = $('carpparts');
    box.innerHTML = '';
    if (!target) { box.innerHTML = '<div class="none">Chegue perto de um carro (ou entre nele) para abrir as portas, o capô e o porta-malas. O conversível não abre.</div>'; return; }
    for (const [tag, label] of PARTS) {
      const p = target.parts[tag];
      if (!p) continue;
      const row = document.createElement('div');
      row.className = 'row';
      row.innerHTML = `<label>${label}</label><input type="range" min="0" max="100" step="1" value="${Math.round(p.tgt * 100)}"><span class="n">${Math.round(p.tgt * 100)}%</span>`;
      const r = row.querySelector('input'), n = row.querySelector('.n');
      r.addEventListener('input', () => { setPartOpen(target, tag, r.value / 100); n.textContent = r.value + '%'; });
      box.appendChild(row);
    }
  }
  const all = (f) => { if (!target) return; for (const [tag] of PARTS) setPartOpen(target, tag, f); partsUi(); };
  $('carpopen').addEventListener('click', () => all(1));
  $('carpclose').addEventListener('click', () => all(0));

  const toggle = (on = el.classList.contains('hidden')) => {
    el.classList.toggle('hidden', !on);
    if (on) {
      try { document.exitPointerLock?.(); } catch { /* none */ }
      const p = pos();
      target = nearestOpenable(p.x, p.z, 6);
      partsUi(); suspUi(); wheelUi();
    }
  };
  addEventListener('keydown', (ev) => {
    if (ev.code === 'Escape' && !el.classList.contains('hidden')) { toggle(false); return; }
    const typing = /^(INPUT|TEXTAREA|SELECT)$/.test(ev.target?.tagName ?? '');
    if (ev.code !== 'KeyZ' || ev.repeat || typing || ev.ctrlKey || ev.altKey || ev.metaKey) return;
    toggle();
    ev.preventDefault(); ev.stopImmediatePropagation();
  }, true);
  return { toggle, get open() { return !el.classList.contains('hidden'); } };
}
