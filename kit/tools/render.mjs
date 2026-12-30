// 画面を開かずに部屋を描いて PNG にする（見た目の確認用）
//   node tools/render.mjs studio                → out/studio.png（朝昼夕夜・雨・4方向の一覧）
//   node tools/render.mjs studio '[{"at":[-0.2,0.7,0.9],"zoom":0.3}]' 900 700  → 好きな向き・寄りで1枚ずつ
// 1枚ごとの指定：time(asa/hiru/yuu/yoru) rain(1) turn(向き) tilt(見下ろす角度) zoom(小さいほど寄る) at([左右,高さ,奥行き]) off([消す灯りの番号]) t(秒)
// 画面のない環境では xvfb-run -a node tools/render.mjs … のように実行する
import fs from 'node:fs'; import { loadRoom, realCanvas, ROOT, R } from './boot.mjs';
const { createCanvas, loadImage, createGL } = await realCanvas(), [, , name = 'studio', list, W, H] = process.argv, w = +(W ?? (list ? 720 : 480)), h = +(H ?? (list ? 600 : 460)), SS = 2;
globalThis.document = { createElement: () => createCanvas(1, 1), createElementNS: () => ({ style: {} }) };
const THREE = await import('three'), { buildRoom } = await import(R + 'src/room.js'), { buildLight } = await import(R + 'src/light.js'), cfg = await loadRoom(name);
const images = new Map(); for (const o of cfg.items ?? []) if (o.image) { const im = await loadImage(ROOT + o.image.replace(/^\.?\//, '')), c = createCanvas(im.width, im.height); c.getContext('2d').drawImage(im, 0, 0); const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; images.set(o.image, t); }
const gl = createGL(w * SS, h * SS, { antialias: false, preserveDrawingBuffer: true }, { contextType: 'webgl2' }); if (!gl) { console.error('WebGL を用意できませんでした。xvfb-run -a を前につけて試してください'); process.exit(1); }
const canvas = { width: w * SS, height: h * SS, style: {}, addEventListener() {}, removeEventListener() {}, getContext: () => gl }; let errs = 0; console.error = (...a) => { errs++; console.log('エラー:', a.join(' ').slice(0, 1200)); };
const renderer = new THREE.WebGLRenderer({ canvas, context: gl }); renderer.setSize(w * SS, h * SS, false); renderer.toneMapping = THREE.CustomToneMapping; renderer.shadowMap.enabled = true; renderer.shadowMap.type = THREE.PCFShadowMap;
const scene = new THREE.Scene(), cam = new THREE.PerspectiveCamera(27, w / h, 0.5, 90), room = buildRoom(scene, cfg, { texture: s => images.get(s) }), light = buildLight(scene, renderer, { mobile: true, room, times: cfg.light?.times });
const az = cfg.view?.turn ?? 0.71, pol = cfg.view?.tilt ?? 0.9, SZ = Math.hypot(room.dims.W, room.dims.D) / Math.hypot(6.2, 4.6), v = Math.tan(27 * Math.PI / 360), fit = Math.max(4.35 * SZ / (v * cam.aspect), 3.7 * SZ / v) * 0.95 + 0.4;
const shots = list ? JSON.parse(list) : [{ time: 'asa' }, {}, { time: 'yuu' }, { time: 'yoru' }, { rain: 1 }, { time: 'yoru', rain: 1 }, { turn: az + Math.PI / 2 }, { turn: az + Math.PI }, { turn: az - Math.PI / 2 }].map(o => ({ zoom: 0.86, ...o })), done = [];
for (const o of shots) {
  const t = o.t ?? 3, at = new THREE.Vector3(...(o.at ?? [0, 0.95, 0.05])); cam.position.setFromSphericalCoords((o.zoom ?? 1) * fit, o.tilt ?? pol, o.turn ?? az).add(at); cam.lookAt(at); cam.updateMatrixWorld();
  light.setTime(o.time ?? 'hiru', true); light.setRain(!!o.rain, true); light.lamps.forEach((l, k) => (l.userData.on = o.off?.includes(k) ? 0 : 1)); room.updateWalls(cam.position, Infinity); for (const f of room.live) f(t);
  light.update(t, 0.02, h * SS * 2.08, cam); light.update(t, Infinity, h * SS * 2.08, cam); renderer.render(scene, cam);
  const px = new Uint8Array(w * h * SS * SS * 4), c = createCanvas(w, h), x = c.getContext('2d'), im = x.createImageData(w, h); gl.readPixels(0, 0, w * SS, h * SS, gl.RGBA, gl.UNSIGNED_BYTE, px);
  for (let y = 0; y < h; y++) for (let q = 0; q < w; q++) for (let k = 0; k < 4; k++) { let s = 0; for (let a = 0; a < SS; a++) for (let b = 0; b < SS; b++) s += px[(((h - 1 - y) * SS + a) * w * SS + q * SS + b) * 4 + k]; im.data[(y * w + q) * 4 + k] = k < 3 ? s / SS / SS : 255; }
  x.putImageData(im, 0, 0); done.push(c);
}
fs.mkdirSync(ROOT + 'out', { recursive: true });
if (list) done.forEach((c, i) => { fs.writeFileSync(`${ROOT}out/${name}_${i}.png`, c.toBuffer('image/png')); console.log(`out/${name}_${i}.png`); });
else { const s = createCanvas(w * 3, h * 3), x = s.getContext('2d'); done.forEach((c, i) => x.drawImage(c, (i % 3) * w, Math.floor(i / 3) * h)); fs.writeFileSync(`${ROOT}out/${name}.png`, s.toBuffer('image/png')); console.log(`out/${name}.png（上段: 朝・昼・夕方 / 中段: 夜・雨・雨の夜 / 下段: ほかの3方向から）`); }
console.log(`描画 ${renderer.info.render.calls} 回、三角形 ${renderer.info.render.triangles} 個、エラー ${errs} 件`); process.exit(errs ? 1 : 0);
