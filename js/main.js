import * as THREE from 'three';
import { Stage, clamp } from './stage.js';
import { loadPack } from './pack.js';
import { Car } from './car.js';
import { setPaint, setTrim, PAINTS, mat, ghost, G } from './materials.js';
import { Sound } from './audio.js';
import { $, h, Calls, hud, panel } from './ui.js';
import { OF, BY, nodesOf } from './parts.js';
const TABS = [['showroom', 'Showroom'], ['anatomy', 'Anatomy'], ['engine', 'Engine'], ['multiair', 'MultiAir'], ['gearbox', 'Gearbox'], ['exhaust', 'Exhaust'], ['chassis', 'Chassis'], ['softtop', 'Soft top'], ['wind', 'Wind'], ['launch', 'Launch'], ['drive', 'Drive'], ['manual', 'Manual']];
const msg = t => $('#loadmsg').textContent = t, store = { get: k => { try { return localStorage.getItem('124.' + k); } catch { return null; } }, set: (k, v) => { try { localStorage.setItem('124.' + k, v); } catch { /* private window */ } } };
async function boot() {
  if (!document.createElement('canvas').getContext('webgl2')) { msg('This browser has no WebGL 2, which the 3D view needs.'); return; }
  await document.fonts.load('700 20px Archivo').catch(() => { });
  const pack = await loadPack('assets/car.bin.gz', p => $('#loadbar').style.setProperty('--p', (3 + p * 82) + '%')); msg('Bolting it together'); await new Promise(r => setTimeout(r, 20));
  const stage = new Stage($('#stage')), car = new Car(pack, stage), snd = new Sound(), calls = new Calls(stage); $('#loadbar').style.setProperty('--p', '94%');
  const ctx = { stage, car, snd, calls, store, paint: PAINTS.find(p => p.id === store.get('paint')) || PAINTS[0], heritage: store.get('top') === '1', veleno: store.get('veleno') === '1', monza: true, look: 'day', sel: null, awake: 2, wake: (t = .6) => ctx.awake = Math.max(ctx.awake, t), mode: null };
  setPaint(ctx.paint, ctx.heritage); setTrim(ctx.paint, ctx.veleno);
  /* ---- highlight ---- */
  const hl = []; ctx.light = ids => { hl.splice(0).forEach(m => m.removeFromParent()); if (!ids) return; const g = ghost('hl', 0xff2a4a, 1.6, .10, 1.0); g.polygonOffset = true; g.polygonOffsetFactor = -1; g.side = 0; for (const n of ids) for (const m of car.meshes(n)) { const q = new THREE.Mesh(m.geometry, g); q.renderOrder = 9; q.userData.nomirror = true; (m.parent || car.root).add(q); hl.push(q); } ctx.wake(); };
  /* ---- look, sound ---- */
  ctx.setLook = n => { ctx.look = n; stage.look(n); $('#look').textContent = n === 'night' ? 'Day' : 'Night'; $('meta[name=theme-color]').content = n === 'night' ? '#141316' : '#d6d2ca'; if (ctx.mode && ctx.mode.look) ctx.mode.look(n); ctx.wake(); };
  $('#look').onclick = () => { ctx.userLook = ctx.look === 'night' ? 'day' : 'night'; ctx.setLook(ctx.userLook); }; $('#snd').onclick = async () => { if (!snd.on && !snd.ctx) $('#snd').textContent = 'Loading sound'; const v = await snd.enable(!snd.on); $('#snd').textContent = v ? 'Sound on' : 'Sound off'; $('#snd').setAttribute('aria-pressed', v); }; $('#cine').onclick = () => { const v = document.body.classList.toggle('cine'); $('#cine').textContent = v ? 'Show text' : 'Hide text'; $('#cine').setAttribute('aria-pressed', v); };
  $('#fold').onclick = () => { const s = $('#page').classList.toggle('shut'); document.body.classList.toggle('shut', s); $('#fold').setAttribute('aria-expanded', !s); place(); };
  const place = ctx.place = () => { const m = innerWidth <= 900, shut = $('#page').classList.contains('shut'); stage.offset = m ? [0, shut ? .03 : .24] : [document.body.classList.contains('cine') ? 0 : Math.min(.17, 230 / innerWidth), 0]; stage.view(); ctx.wake(); }; addEventListener('resize', place);
  /* ---- modes, loaded when first opened ---- */
  const nav = $('#tabs'), cache = {}; for (const [k, t] of TABS) nav.append(h('button', { type: 'button', id: 't-' + k, onclick: () => { location.hash = k; } }, t));
  let token = 0; ctx.go = async k => { if (!TABS.some(t => t[0] === k)) k = 'showroom'; const my = ++token; for (const b of nav.children) b.setAttribute('aria-current', b.id === 't-' + k); $('#t-' + k).scrollIntoView({ block: 'nearest', inline: 'center' }); let m = cache[k]; if (!m) { try { m = cache[k] = (await import(`./modes/${k}.js`)).default(ctx); } catch (e) { console.error(e); panel(h('h2', {}, 'This chapter did not load'), h('p', {}, 'Check the connection, then pick the tab again.')); return; } } if (my !== token) return;
    if (ctx.mode) ctx.mode.leave && ctx.mode.leave(); ctx.light(null); calls.set(null); hud(); snd.quiet(); car.explode(0); stage.free = false; stage.ctl.enabled = true; stage.ctl.minDistance = .25; stage.ctl.maxDistance = 16; ctx.mode = m; ctx.name = k; const want = m.night ? 'night' : (ctx.userLook || 'day'); if (ctx.look !== want || stage.lookName === 'out') ctx.setLook(want); m.enter(); place(); ctx.wake(2); };
  addEventListener('hashchange', () => ctx.go(location.hash.slice(1)));
  /* ---- pointer: tap to pick ---- */
  const ray = new THREE.Raycaster(), el = stage.r.domElement; let dn = null; ctx.ray = e => { const p = new THREE.Vector2(e.clientX / stage.w * 2 - 1, -(e.clientY / stage.h) * 2 + 1); stage.cam.updateMatrixWorld(); ray.setFromCamera(p, stage.cam); return ray; };
  el.addEventListener('pointerdown', e => dn = [e.clientX, e.clientY, performance.now()]); el.addEventListener('pointerup', e => { if (dn && Math.hypot(e.clientX - dn[0], e.clientY - dn[1]) < 6 && performance.now() - dn[2] < 450 && ctx.mode && ctx.mode.pick) { const hit = car.pick(ctx.ray(e), ctx.mode.pickable); ctx.mode.pick(hit && OF[hit.id], hit); } dn = null; }); for (const t of ['pointerdown', 'wheel', 'pointermove', 'touchmove']) el.addEventListener(t, () => ctx.wake(.8), { passive: true }); addEventListener('keydown', () => ctx.wake(.8)); $('#page').addEventListener('input', () => ctx.wake(.8)); $('#page').addEventListener('click', () => ctx.wake(1));
  /* ---- frame loop: sleeps when nothing moves, drops resolution before it drops frames ---- */
  let last = performance.now(), acc = 0, n = 0, slow = 0; window.READY = false; const frame = t => { requestAnimationFrame(frame); const raw = (t - last) / 1000; last = t; if (document.hidden) return; const dt = Math.min(.05, Math.max(.001, raw)); G.uTime.value += dt; const m = ctx.mode; if (car.update(dt) || stage.fly || (m && m.live && m.live())) ctx.wake(.4); if (m && m.tick) m.tick(dt); ctx.awake -= dt; if (ctx.awake <= 0) { n = acc = 0; return; } stage.update(dt); stage.render(); calls.tick(); acc += raw; if (++n >= 40) { const f = acc / n; n = acc = 0; if (f > .030 && stage.q > .5) { if (++slow > 1) { stage.q = Math.max(.5, stage.q - .15); stage.resize(); place(); slow = 0; } } else slow = 0; } };
  window.atlas = ctx; await ctx.go(location.hash.slice(1) || 'showroom'); place(); msg('Warming the lights'); await new Promise(r => setTimeout(r, 0)); stage.update(0); stage.render(); $('#load').classList.add('done'); setTimeout(() => $('#load').remove(), 700); requestAnimationFrame(frame); setTimeout(() => window.READY = true, 100);
}
boot().catch(e => { console.error(e); msg('Something went wrong while loading. Reload to try again.'); });
