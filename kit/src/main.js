import * as THREE from 'three';
import { OrbitControls } from 'three/addons/controls/OrbitControls.js';
import { maxAniso } from './util.js';
import { buildRoom } from './room.js';
import { buildLight } from './light.js';
import { buildPanel } from './panel.js';

// 部屋の設定ファイルを読む（?room=名前 で切り替え。既定は studio）
const Q = new URLSearchParams(location.search), NAME = /^[\w-]+$/.test(Q.get('room') ?? '') ? Q.get('room') : 'studio';
const cfg = (await import(`../rooms/${NAME}.js`)).default; if (cfg.title) document.title = cfg.title;

let cap = 2, slow = 0, cnt = 0;
const $ = s => document.querySelector(s), q = Q;
const calm = matchMedia('(prefers-reduced-motion: reduce)').matches, mobile = matchMedia('(pointer: coarse)').matches;

const renderer = new THREE.WebGLRenderer({ canvas: $('#view'), antialias: true, powerPreference: 'high-performance' });
renderer.toneMapping = THREE.CustomToneMapping; renderer.shadowMap.enabled = true; renderer.shadowMap.type = THREE.PCFShadowMap; renderer.shadowMap.autoUpdate = false;
maxAniso.value = Math.min(8, renderer.capabilities.getMaxAnisotropy());

const scene = new THREE.Scene(), camera = new THREE.PerspectiveCamera(27, 1, 0.5, 90);
const room = buildRoom(scene, cfg), light = buildLight(scene, renderer, { mobile, room, times: cfg.light?.times }), { W, D } = room.dims, SZ = Math.hypot(W, D) / Math.hypot(6.2, 4.6);

const ctl = new OrbitControls(camera, renderer.domElement);
Object.assign(ctl, { enableDamping: true, dampingFactor: 0.055, rotateSpeed: 0.55, zoomSpeed: 0.8, minDistance: 3.2, maxDistance: 34, minPolarAngle: 0.35, maxPolarAngle: 1.6, autoRotateSpeed: 0.9, panSpeed: 0.7 });
const HOME = { az: cfg.view?.turn ?? 0.71, pol: cfg.view?.tilt ?? 0.9, t: new THREE.Vector3(0, 0.95, 0.05) }; // 最初の視点
const fit = () => { const v = Math.tan(camera.fov * Math.PI / 360); return Math.max(4.35 * SZ / (v * camera.aspect), 3.7 * SZ / v) * 0.95 + 0.4; };
const place = (az, pol, d, t) => { ctl.target.copy(t); camera.position.setFromSphericalCoords(d, pol, az).add(t); };

let fly = null; // 「全体を見る」でなめらかに戻る
function home(instant) {
  const s = new THREE.Spherical().setFromVector3(camera.position.clone().sub(ctl.target));
  if (instant || calm) { place(HOME.az, HOME.pol, fit(), HOME.t); return; }
  fly = { k: 0, d0: s.radius, p0: s.phi, a0: s.theta, t0: ctl.target.clone() }; fly.da = Math.atan2(Math.sin(HOME.az - s.theta), Math.cos(HOME.az - s.theta));
}
function resize() { const w = innerWidth, h = innerHeight; renderer.setPixelRatio(Math.min(devicePixelRatio, +q.get('dpr') || cap)); renderer.setSize(w, h, false); camera.aspect = w / h; camera.updateProjectionMatrix(); }
resize(); home(true); let touched = false;
addEventListener('resize', () => { resize(); if (!touched) home(true); });
ctl.addEventListener('start', () => { fly = null; touched = true; });

/* 時間帯 */
const h = new Date().getHours(), byClock = h >= 5 && h < 10 ? 'asa' : h >= 10 && h < 16 ? 'hiru' : h >= 16 && h < 19 ? 'yuu' : 'yoru';
function setTime(k, instant) {
  light.setTime(k, instant || calm); document.body.classList.toggle('night', k === 'yoru');
  document.querySelectorAll('[data-t]').forEach(b => b.setAttribute('aria-pressed', b.dataset.t === k));
}
document.querySelectorAll('[data-t]').forEach(b => b.addEventListener('click', () => setTime(b.dataset.t)));
$('#home').addEventListener('click', () => { touched = false; ctl.autoRotate = false; $('#spin').setAttribute('aria-pressed', 'false'); home(); });
$('#spin').addEventListener('click', e => { ctl.autoRotate = !ctl.autoRotate; touched = true; fly = null; e.currentTarget.setAttribute('aria-pressed', ctl.autoRotate); });

$('#rain').addEventListener('click', e => { const on = e.currentTarget.getAttribute('aria-pressed') !== 'true'; light.setRain(on, calm); e.currentTarget.setAttribute('aria-pressed', String(on)); });

/* 中身：設定で opens を書いた家具を押すと、日記・やること・お客さんが開く。おともを足す時は、onOpen / onClose に反応をつなぐ */
const panel = buildPanel({ names: cfg.contents });

/* タップ：指の近くにある灯り・レコード・ノートを選ぶ（小さくても押しやすいよう画面上の距離で判定） */
const targets = [...light.lamps.map(l => ({ p: new THREE.Vector3(...l.userData.tap), act: () => (l.userData.on = l.userData.on ? 0 : 1) })), ...room.taps.map(k => ({ p: new THREE.Vector3(...k.p), r: k.r, act: () => { k.act?.(); if (k.opens) panel.open(k.opens); } }))], pv = new THREE.Vector3();
function tapAt(x, y) {
  let best = null, bd = 34; for (const k of targets) { pv.copy(k.p).project(camera); if (pv.z > 1) continue; const d = Math.hypot((pv.x * 0.5 + 0.5) * innerWidth - x, (0.5 - pv.y * 0.5) * innerHeight - y); const near = camera.position.distanceTo(k.p), r = Math.max(34, (k.r ?? 0.17) / near * innerHeight * 2.08); if (d < r && d / r < bd / 34) { best = k; bd = d / r * 34; } }
  if (best) { best.act(); $('#hint').classList.add('gone'); } return !!best;
}
let dn = null;
$('#view').addEventListener('pointerdown', e => { dn = e.isPrimary ? { x: e.clientX, y: e.clientY, t: performance.now() } : null; });
$('#view').addEventListener('pointerup', e => { if (dn && Math.hypot(e.clientX - dn.x, e.clientY - dn.y) < 9 && performance.now() - dn.t < 450) tapAt(e.clientX, e.clientY); dn = null; });
setTimeout(() => $('#hint').classList.add('gone'), 9000);

let last = performance.now(), t = 0, n = 0;
function step(dt) {
  if (!calm) t += dt;
  if (fly) { fly.k = Math.min(1, fly.k + dt / 1.5); const e = fly.k ** 2 * (3 - 2 * fly.k), l = (a, b) => a + (b - a) * e; place(fly.a0 + fly.da * e, l(fly.p0, HOME.pol), l(fly.d0, fit()), fly.t0.clone().lerp(HOME.t, e)); if (fly.k === 1) fly = null; }
  ctl.target.x = Math.max(0.3 - W / 2, Math.min(W / 2 - 0.3, ctl.target.x)); ctl.target.z = Math.max(0.2 - D / 2, Math.min(D / 2 - 0.2, ctl.target.z)); ctl.target.y = Math.max(0.2, Math.min(2, ctl.target.y));
  ctl.update(dt); if (camera.position.y < 0.12) camera.position.y = 0.12;
  room.updateWalls(camera.position, dt); for (const f of room.live) f(t);
  camera.updateMatrixWorld(); light.update(t, dt, renderer.domElement.height * 2.08, camera);
}
function draw() { renderer.shadowMap.needsUpdate = n++ % (mobile ? 2 : 1) === 0; renderer.render(scene, camera); }
// 動きが重い端末では、解像度を少しずつ下げてなめらかさを優先する
function tune(ms) { if (document.hidden || ms > 400) return; slow += ms; if (++cnt < 70) return; const avg = slow / cnt; slow = cnt = 0; if (avg > 27 && cap > 1) { cap = Math.max(1, cap - 0.34); resize(); } }
function loop(now) { tune(now - last); const dt = Math.min((now - last) / 1000, 0.1); last = now; step(dt); draw(); requestAnimationFrame(loop); }

setTime(q.get('t') || byClock, true); room.updateWalls(camera.position, Infinity); step(0.02);
if (q.has('still')) { // 撮影用：1枚ずつ描く
  window.__room = { THREE, scene, camera, renderer, setTime, shot(o = {}) { if (o.time) setTime(o.time, true); t = o.t ?? 3; if (o.az !== undefined) place(o.az, o.pol ?? HOME.pol, (o.zoom ?? 1) * fit(), new THREE.Vector3(...(o.at || HOME.t.toArray()))); ctl.enableDamping = false; ctl.update(); room.updateWalls(camera.position, Infinity); for (const f of room.live) f(t); light.update(t, 0.02, renderer.domElement.height * 2.08, camera); light.update(t, Infinity, renderer.domElement.height * 2.08, camera); n = 0; draw(); return renderer.info.render; } };
} else requestAnimationFrame(x => { last = x; loop(x); });
document.body.classList.add('ready');
