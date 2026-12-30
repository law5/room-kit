// 家具と小物。すべて原点＝床の中心で作り、room.js 側で配置する
import * as THREE from 'three';
import {
  rng, noise2, noise3, fbm, clamp, lerp, smooth, canvasTex, woodTex, boucleTex, weaveTex,
  fabricMat, sd, sdfGeo, mesh, box, rod, tube, lathe, group, worldUV,
} from './util.js';

const std = (color, roughness = 0.6, metalness = 0, extra = {}) => new THREE.MeshStandardMaterial({ color, roughness, metalness, ...extra });
export const M = {};
// 素材の色違いを作る（布は織り目ごと作り直す）
export const tint = (b, color) => { const f = b.userData.fabric; if (f) return fabricMat({ ...f, color }); const m = b.clone(); m.color.set(color); return m; };
export function initMaterials() {
  const oakT = woodTex(0xd4ad7e, 0x9f774e, { seed: 3, rings: 7 }), paleT = woodTex(0xd6c09c, 0xab9068, { seed: 11, rings: 6 }), walT = woodTex(0x87604f, 0x573b31, { seed: 21, rings: 8 });
  const bou = boucleTex(), wea = weaveTex();
  Object.assign(M, {
    oak: std(0xffffff, 0.62, 0, { map: oakT }),
    pale: std(0xffffff, 0.68, 0, { map: paleT }),
    walnut: std(0xffffff, 0.52, 0, { map: walT }),
    slat: std(0xe6d2c8, 0.62, 0, { map: walT }),
    black: std(0x1b1b1d, 0.5, 0.35),
    blackSoft: std(0x222226, 0.62),
    chrome: std(0xc9ccd0, 0.22, 0.95),
    brass: std(0xb58a4a, 0.35, 0.8),
    ceramic: std(0xe9e4dc, 0.45), ceramicB: std(0xcfc2a4, 0.6), stone: std(0x55565a, 0.85),
    paper: std(0xf6f2e8, 0.9), white: std(0xf0eeea, 0.55), silver: std(0xc4c8ce, 0.35, 0.7),
    terracotta: std(0xa85c46, 0.88), soil: std(0x2c211b, 1), bark: std(0x5e4a3b, 0.95),
    leaf: std(0x7d9068, 0.75, 0, { side: THREE.DoubleSide }), leafS: std(0x5f8058, 0.75, 0, { side: THREE.DoubleSide }),
    shellO: std(0xbd6a4c, 0.6, 0, { side: THREE.DoubleSide }), shellW: std(0xeeebe6, 0.5, 0, { side: THREE.DoubleSide }),
    coffee: std(0x2e1a10, 0.25), book: std(0xffffff, 0.82, 0, { vertexColors: true }),
    green: fabricMat({ color: 0x8d9b86, tex: bou, scale: 2.7, bump: 0.62, shade: 0.24 }),
    cream: fabricMat({ color: 0xdcd6cd, tex: bou, scale: 2.7, bump: 0.62, shade: 0.17 }),
    quilt: fabricMat({ color: 0xa3b09b, tex: bou, scale: 4.5, bump: 0.3, shade: 0.16, vertexColors: true }),
    pouf: fabricMat({ color: 0xc6beb2, tex: wea, scale: 4, bump: 0.5, shade: 0.42 }),
    boxF: fabricMat({ color: 0x77736c, tex: wea, scale: 5, bump: 0.5, shade: 0.4 }),
    rug: fabricMat({ color: 0xded9d0, tex: bou, scale: 4.2, bump: 0.5, shade: 0.16 }),
    sheet: fabricMat({ color: 0xd8d5d0, tex: wea, scale: 6, bump: 0.3, shade: 0.15 }),
    fur: new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.9 }),
    lampGlow: [], // 時間帯で明るさが変わる発光体
  });
  // 灯り用の発光マテリアル
  for (const [k, c, e] of [['globeP', 0xfff4d8, 0xffe9bd], ['globeS', 0xfff4d8, 0xffe9bd], ['paperLamp', 0xf3ecdc, 0xffdfa6], ['shade', 0xf7f3ea, 0xffe6bd], ['bulb', 0xfff2cf, 0xffd993], ['strip', 0xfff0cc, 0xffe0a4]]) {
    M[k] = std(c, 0.6, 0, { emissive: e, emissiveIntensity: 0.5 }); M[k].side = THREE.DoubleSide;
  }
}

/* ---------- やわらかい接地影 ---------- */
let blobT;
export function contact(w, d, o = 0.45, y = 0.004) {
  blobT ??= canvasTex(128, 128, (c, s) => {
    const im = c.createImageData(s, s);
    for (let y = 0; y < s; y++) for (let x = 0; x < s; x++) {
      const u = Math.abs(x / s * 2 - 1), v = Math.abs(y / s * 2 - 1), q = Math.hypot(Math.max(u - 0.5, 0), Math.max(v - 0.5, 0)) / 0.5;
      im.data[(y * s + x) * 4 + 3] = 255 * Math.pow(1 - smooth(0, 1, q), 1.4);
    }
    c.putImageData(im, 0, 0);
  }, { srgb: false, repeat: false });
  const m = new THREE.Mesh(new THREE.PlaneGeometry(w * 1.45, d * 1.45), new THREE.MeshBasicMaterial({ map: blobT, color: 0x1c0f08, transparent: true, opacity: o, depthWrite: false, polygonOffset: true, polygonOffsetFactor: -2, polygonOffsetUnits: -2 }));
  m.rotation.x = -Math.PI / 2; m.position.y = y; m.renderOrder = 1; return m;
}

/* ---------- 本・小物 ---------- */
function paint(g, c) {
  const col = new THREE.Color(c), n = g.attributes.position.count, a = new Float32Array(n * 3);
  for (let i = 0; i < n; i++) { a[i * 3] = col.r; a[i * 3 + 1] = col.g; a[i * 3 + 2] = col.b; }
  g.setAttribute('color', new THREE.BufferAttribute(a, 3)); return g;
}
function oneBook(w, h, d, color) { // 背は +z
  const g = new THREE.Group();
  const cover = mesh(paint(new THREE.BoxGeometry(w, h, d), color), M.book, 0, h / 2, 0);
  const pages = mesh(paint(new THREE.BoxGeometry(w * 0.72, h * 0.012 + h, d * 0.95), 0xe9e2d2), M.book, 0, h / 2, -d * 0.012);
  g.add(cover, pages); return g;
}
const PAL = {
  mono: [0xe4ded2, 0x2a2a2c, 0xbfb6a6, 0x8d8a85, 0xf0ebe0, 0x3b4a46, 0xa7a19a, 0x4d4a48],
  warm: [0x2b2527, 0x8c4636, 0xd9cba9, 0x3e5a45, 0x9a5a44, 0xc9b995, 0x31453a],
  cream: [0xeee6d6, 0xd8cbb2, 0xb59a75, 0xf3eee4, 0xcab99b, 0x8f7552],
};
export function books(len, h, pal, seed) {
  const r = rng(seed), g = new THREE.Group(), P = PAL[pal]; let x = 0;
  while (x < len) {
    const w = 0.022 + r() * 0.022, hh = h * (0.78 + r() * 0.24), b = oneBook(w, hh, 0.15 + r() * 0.03, P[(r() * P.length) | 0]);
    b.position.x = x + w / 2; if (r() > 0.88) b.rotation.z = -0.07; g.add(b); x += w + 0.002;
  }
  return g;
}
export function stack(colors, seed, w = 0.24, d = 0.17) {
  const r = rng(seed), g = new THREE.Group(); let y = 0;
  for (const c of colors) {
    const h = 0.022 + r() * 0.016;
    const b = group(mesh(paint(new THREE.BoxGeometry(w * (0.9 + r() * 0.15), h, d * (0.9 + r() * 0.15)), c), M.book, 0, h / 2, 0), mesh(paint(new THREE.BoxGeometry(w * 0.88, h * 0.7, d * 0.93), 0xe9e2d2), M.book, 0.008, h / 2, 0));
    b.position.y = y; b.rotation.y = (r() - 0.5) * 0.35; g.add(b); y += h;
  }
  g.userData.h = y; return g;
}
export const vase = (s = 1, mat = M.ceramic) => { const m = lathe([[0.001, 0], [0.045, 0.004], [0.072, 0.05], [0.066, 0.1], [0.026, 0.135], [0.023, 0.16], [0.033, 0.175]], mat, 28); m.scale.setScalar(s); m.material.side = THREE.DoubleSide; return m; };
export function frame(w, h, mat) {
  const g = group(box(w, h, 0.016, mat, 0, h / 2, 0), mesh(new THREE.PlaneGeometry(w * 0.82, h * 0.86), M.paper, 0, h / 2, 0.0095));
  g.rotation.x = -0.12; return g;
}
export function smallPlant(seed) {
  const r = rng(seed), g = group(lathe([[0.001, 0], [0.04, 0], [0.052, 0.09], [0.048, 0.092]], M.stone, 20));
  const geo = leafGeo(0.055, 0.03);
  for (let i = 0; i < 26; i++) {
    const a = r() * 6.28, t = 0.2 + r() * 1.0, l = 0.03 + r() * 0.07, m = mesh(geo, M.leafS, Math.cos(a) * l, 0.1 + Math.cos(t) * 0.11 * (0.5 + r()), Math.sin(a) * l);
    m.rotation.set(0, -a, 0.9 - t); g.add(m);
  }
  return g;
}
export function leafGeo(l, w) { // +x 方向に伸びる折れた葉
  const g = new THREE.BufferGeometry(), k = w * 0.28;
  g.setAttribute('position', new THREE.Float32BufferAttribute([0, 0, 0, l * 0.42, k, w / 2, l * 0.42, 0, 0, l, -k * 0.6, 0, l * 0.42, k, -w / 2], 3));
  g.setAttribute('uv', new THREE.Float32BufferAttribute(new Float32Array(10), 2));
  g.setIndex([0, 1, 2, 1, 3, 2, 0, 2, 4, 2, 3, 4]); g.computeVertexNormals(); return g;
}
export function mug(mat = M.ceramic, saucer = false) {
  const g = group(lathe([[0.001, 0.002], [0.026, 0.002], [0.034, 0.012], [0.038, 0.07], [0.035, 0.07], [0.031, 0.02]], mat, 26), mesh(new THREE.CircleGeometry(0.034, 24).rotateX(-Math.PI / 2), M.coffee, 0, 0.058, 0));
  const h = mesh(new THREE.TorusGeometry(0.02, 0.0055, 8, 18, Math.PI * 1.1), mat, 0.036, 0.037, 0); h.rotation.z = -Math.PI / 2 - 0.1; g.add(h);
  if (saucer) { g.children.forEach(c => (c.position.y += 0.012)); g.add(lathe([[0.001, 0], [0.04, 0.001], [0.075, 0.012], [0.074, 0.015], [0.03, 0.008]], mat, 30)); }
  return g;
}

/* ---------- 本棚 ---------- */
export function shelfUnit(seed) { // 幅=x, 奥行=z, 正面=+z
  const g = new THREE.Group(), w = 0.84, d = 0.36, h = 2.0, ys = [0.08, 0.5, 0.92, 1.36, 1.86];
  for (const x of [-w / 2, w / 2]) {
    for (const z of [-d / 2, d / 2]) g.add(rod([x, 0, z], [x, h, z], 0.0125, M.black));
    g.add(rod([x, 0.08, -d / 2], [x, 0.08, d / 2], 0.008, M.black), rod([x, 1.86, -d / 2], [x, 1.86, d / 2], 0.008, M.black));
  }
  for (const y of ys) g.add(box(w + 0.03, 0.032, d + 0.05, M.oak, 0, y, 0, { grain: 'x' }));
  const put = (o, x, y, z = 0) => { o.position.set(x, y + 0.017, z); g.add(o); return o; };
  put(books(0.42, 0.29, 'mono', seed), -0.08, ys[3]); put(smallPlant(seed + 1), -0.28, ys[3], 0.03).scale.setScalar(1.25);
  put(stack([0x35363a, 0xe8e2d6, 0x9b958c], seed + 2, 0.27, 0.19), -0.18, ys[2]); put(mesh(new THREE.SphereGeometry(0.052, 24, 16), M.stone), 0.18, ys[2] + 0.05).userData.keep = 1;
  put(books(0.4, 0.26, 'cream', seed + 4), -0.36, ys[1]); put(vase(1.45), 0.25, ys[1]);
  for (const x of [-0.205, 0.205]) g.add(mesh(new THREE.BoxGeometry(0.38, 0.27, 0.32, 1, 1, 1), M.boxF, x, ys[0] + 0.155, 0));
  g.add(contact(w, d, 0.5)); return g;
}
export function wallShelf(pal, seed, frameMat) { // 壁は -z
  const g = group(box(0.86, 0.035, 0.2, M.oak, 0, 0, 0.1, { grain: 'x' }));
  const b = books(0.2, 0.2, pal, seed); b.position.set(-0.38, 0.018, 0.09);
  const v = vase(0.85, pal === 'warm' ? M.ceramicB : M.ceramic); v.position.set(0.03, 0.018, 0.1);
  const f = frame(0.13, 0.19, frameMat); f.position.set(0.27, 0.018, 0.09); f.rotation.y = 0.15;
  g.add(b, v, f); return g;
}

/* ---------- デスクまわり ---------- */
export function desk() { // 幅=x, 壁側=-z
  const g = new THREE.Group(), w = 1.5, d = 0.62, h = 0.73;
  g.add(box(w, 0.035, d, M.walnut, 0, h, 0, { grain: 'x' }), box(0.42, 0.13, d - 0.08, M.walnut, -w / 2 + 0.25, h - 0.085, 0, { grain: 'x' }));
  for (const x of [-w / 2 + 0.03, w / 2 - 0.03]) {
    for (const z of [-d / 2 + 0.03, d / 2 - 0.03]) g.add(rod([x, 0, z], [x, h, z], 0.011, M.black));
    g.add(rod([x, 0.12, -d / 2 + 0.03], [x, 0.12, d / 2 - 0.03], 0.008, M.black));
  }
  g.add(rod([-w / 2 + 0.03, 0.12, -d / 2 + 0.03], [w / 2 - 0.03, 0.12, -d / 2 + 0.03], 0.008, M.black), contact(w, d, 0.35));
  return g;
}
export function monitor(screenMat) {
  const g = group(box(0.86, 0.5, 0.03, M.blackSoft, 0, 0.36, 0, { r: 0.01 }), mesh(new THREE.PlaneGeometry(0.825, 0.462), screenMat, 0, 0.36, 0.0165, { cast: false, receive: false }),
    box(0.07, 0.16, 0.03, M.black, 0, 0.1, -0.02), box(0.26, 0.014, 0.17, M.black, 0, 0.008, 0));
  return g;
}
export function laptop() {
  const kb = canvasTex(256, 170, (c, w, h) => {
    c.fillStyle = '#c4c8ce'; c.fillRect(0, 0, w, h); c.fillStyle = '#26272b'; c.fillRect(18, 12, 220, 82);
    c.fillStyle = '#3a3c42'; for (let j = 0; j < 5; j++) for (let i = 0; i < 14; i++) c.fillRect(20 + i * 15.5, 15 + j * 15.6, 13, 13); c.fillStyle = '#b2b6bd'; c.fillRect(84, 104, 88, 56);
  }, { repeat: false });
  const sc = canvasTex(320, 200, (c, w, h) => {
    const gr = c.createLinearGradient(0, 0, w, h); gr.addColorStop(0, '#7fa8d8'); gr.addColorStop(0.5, '#c9a7cf'); gr.addColorStop(1, '#f0c9a4'); c.fillStyle = gr; c.fillRect(0, 0, w, h);
    c.fillStyle = '#fbfaf6'; c.fillRect(40, 26, 150, 140); c.fillStyle = '#eceae4'; c.fillRect(40, 26, 150, 14); c.fillStyle = '#7e8a86';
    for (let i = 0; i < 9; i++) c.fillRect(52, 50 + i * 12, 60 + (i * 37 % 60), 4); c.fillStyle = '#2f3b46'; c.fillRect(176, 62, 110, 92); c.fillStyle = '#8fd0b4'; for (let i = 0; i < 6; i++) c.fillRect(186, 74 + i * 12, 30 + (i * 29 % 56), 4);
  }, { repeat: false });
  const top = mesh(new THREE.PlaneGeometry(0.31, 0.205), new THREE.MeshStandardMaterial({ map: kb, roughness: 0.5 }), 0, 0.0085, 0, { cast: false }); top.rotation.x = -Math.PI / 2;
  const lid = group(box(0.32, 0.21, 0.007, M.silver, 0, 0.105, 0, { r: 0.004 }), mesh(new THREE.PlaneGeometry(0.3, 0.19), new THREE.MeshBasicMaterial({ map: sc }), 0, 0.106, 0.0045, { cast: false, receive: false }));
  lid.position.set(0, 0.008, -0.105); lid.rotation.x = -0.3;
  return group(box(0.32, 0.014, 0.215, M.silver, 0, 0.001, 0, { r: 0.006 }), top, lid);
}
export function deskLamp() {
  return group(lathe([[0.001, 0], [0.068, 0], [0.066, 0.018], [0.012, 0.024], [0.001, 0.024]], M.black, 28), rod([0, 0.02, 0], [0, 0.25, 0], 0.008, M.black),
    mesh(new THREE.CylinderGeometry(0.062, 0.1, 0.16, 36, 1, true), M.shade, 0, 0.32, 0, { cast: false }));
}
export function officeChair() { // 正面=+z
  const root = new THREE.Group(), g = new THREE.Group(), L = M.blackSoft; g.userData.live = 1; root.add(g); root.userData.seat = g; // 座面だけ回せる
  g.add(box(0.48, 0.07, 0.46, L, 0, 0.47, 0, { r: 0.03, seg: 3 }));
  for (let i = 0; i < 7; i++) { const b = box(0.45, 0.072, 0.045, L, 0, 0.57 + i * 0.071, -0.215 - i * 0.011, { r: 0.02, seg: 3 }); b.rotation.x = -0.12; g.add(b); }
  for (const s of [-1, 1]) g.add(tube([[s * 0.24, 0.47, 0.1], [s * 0.285, 0.5, 0.12], [s * 0.285, 0.67, 0.1], [s * 0.285, 0.69, 0], [s * 0.27, 0.68, -0.2]], 0.011, M.chrome), box(0.045, 0.024, 0.22, L, s * 0.285, 0.705, 0.0, { r: 0.01 }));
  root.add(rod([0, 0.09, 0], [0, 0.45, 0], 0.024, M.chrome));
  for (let i = 0; i < 5; i++) { const a = i / 5 * 6.283 + 0.314, x = Math.cos(a) * 0.27, z = Math.sin(a) * 0.27; root.add(rod([0, 0.11, 0], [x, 0.062, z], 0.017, M.chrome, 0.011), mesh(new THREE.SphereGeometry(0.028, 14, 10), M.black, x, 0.028, z)); }
  root.add(contact(0.6, 0.6, 0.4)); return root;
}

/* ---------- 格子の間仕切り ---------- */
export function divider(len = 1.5) { // 長さ=x
  const g = new THREE.Group(), h = 2.12, n = 15;
  for (let i = 0; i < n; i++) { const s = box(0.03, h - 0.1, 0.075, M.slat, -len / 2 + 0.05 + i * (len - 0.1) / (n - 1), h / 2, 0, { grain: 'y', r: 0.004, seg: 1 }); g.add(s); }
  g.add(box(len, 0.045, 0.14, M.black, 0, h, 0), box(len + 0.02, 0.04, 0.17, M.black, 0, 0.02, 0));
  for (const s of [-1, 1]) g.add(mesh(new THREE.BoxGeometry(len - 0.02, 0.012, 0.012), M.strip, 0, 0.046, s * 0.07, { cast: false }));
  g.add(contact(len, 0.2, 0.5)); return g;
}

/* ---------- ダイニング ---------- */
export function diningTable() {
  const g = new THREE.Group(), w = 1.6, d = 0.84, h = 0.73;
  g.add(box(w, 0.04, d, M.walnut, 0, h, 0, { grain: 'x', r: 0.012 }));
  for (const x of [-1, 1]) for (const z of [-1, 1]) g.add(rod([x * 0.52, h - 0.02, z * 0.27], [x * 0.68, 0, z * 0.36], 0.026, M.walnut, 0.017));
  g.add(rod([-0.55, h - 0.045, 0], [0.55, h - 0.045, 0], 0.018, M.walnut), contact(w, d, 0.3)); return g;
}
// イームズのシェルチェア（ウッドレッグ）。丸い縁・くびれ・せり上がった両脇までひと続きの座面
const keys = K => t => { let i = 0; while (i < K.length - 2 && t > K[i + 1][0]) i++; const [a, x] = K[i], [b, y] = K[i + 1]; return lerp(x, y, smooth(a, b, t)); };
export function shellChair(mat) { // 正面=+z
  const NT = 52, NS = 28, TH = 0.007, V = THREE.Vector3;
  const prof = new THREE.CatmullRomCurve3([[0.392, 0.236], [0.424, 0.222], [0.442, 0.178], [0.436, 0.09], [0.425, -0.01], [0.436, -0.1], [0.482, -0.17], [0.565, -0.21], [0.675, -0.236], [0.775, -0.262], [0.83, -0.284]].map(([y, z]) => new V(0, y, z)), false, 'centripetal');
  const hw = keys([[0, 0.226], [0.22, 0.238], [0.45, 0.226], [0.58, 0.212], [0.76, 0.214], [1, 0.196]]), lift = keys([[0, -0.004], [0.12, 0.012], [0.36, 0.052], [0.54, 0.09], [0.72, 0.062], [0.9, 0.03], [1, 0.012]]);
  const cap = t => t < 0.11 ? Math.pow(1 - Math.pow(1 - t / 0.11, 2.5), 0.4) : t > 0.8 ? Math.pow(Math.max(1 - Math.pow((t - 0.8) / 0.2, 2.35), 0), 1 / 2.35) : 1;
  const pos = [], nor = [], idx = [], P = [], S = NS + 1;
  for (let i = 0; i <= NT; i++) {
    const t = 0.5 - 0.5 * Math.cos(i / NT * Math.PI), c = prof.getPointAt(t), g = prof.getTangentAt(t), w0 = hw(t), k = cap(t);
    for (let j = 0; j <= NS; j++) { const s = Math.sin((j / NS - 0.5) * Math.PI), x = s * w0 * k, e = lift(t) * Math.pow(Math.abs(x) / w0, 2.5); P.push(new V(x, c.y - g.z * e, c.z + g.y * e)); }
  }
  const at = (i, j) => P[clamp(i, 0, NT) * S + clamp(j, 0, NS)], du = new V(), dv = new V(), N = [];
  for (let i = 0; i <= NT; i++) for (let j = 0; j <= NS; j++) { const ii = clamp(i, 1, NT - 1); du.subVectors(at(ii + 1, j), at(ii - 1, j)); dv.subVectors(at(ii, j + 1), at(ii, j - 1)); N.push(new V().crossVectors(dv, du).normalize()); }
  if (N[10 * S + (NS >> 1)].y < 0) N.forEach(n => n.negate());
  for (const s of [1, -1]) P.forEach((p, i) => { const n = N[i]; pos.push(p.x + n.x * TH / 2 * s, p.y + n.y * TH / 2 * s, p.z + n.z * TH / 2 * s); nor.push(n.x * s, n.y * s, n.z * s); });
  const O = P.length, tri = (a, b, c, o) => { const n = nor.slice(a * 3, a * 3 + 3), A = pos.slice(a * 3, a * 3 + 3), B = pos.slice(b * 3, b * 3 + 3), C = pos.slice(c * 3, c * 3 + 3), u = B.map((v, k) => v - A[k]), v = C.map((q, k) => q - A[k]); const d = (u[1] * v[2] - u[2] * v[1]) * n[0] + (u[2] * v[0] - u[0] * v[2]) * n[1] + (u[0] * v[1] - u[1] * v[0]) * n[2]; d >= 0 ? idx.push(a, b, c) : idx.push(a, c, b); };
  for (const o of [0, O]) for (let i = 0; i < NT; i++) for (let j = 0; j < NS; j++) { const q = o + i * S + j; tri(q, q + 1, q + S + 1); tri(q, q + S + 1, q + S); }
  for (let i = 0; i < NT; i++) for (const j of [0, NS]) { const q = i * S + j; idx.push(q, q + S, q + S + O, q, q + S + O, q + O); }
  const geo = new THREE.BufferGeometry(); geo.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); geo.setAttribute('normal', new THREE.Float32BufferAttribute(nor, 3)); geo.setAttribute('uv', new THREE.Float32BufferAttribute(new Float32Array(pos.length / 3 * 2), 2)); geo.setIndex(idx);
  const g = group(mesh(geo, mat)), T = (x, z) => [x * 0.125, 0.398, z * 0.115 - 0.005], B = (x, z) => [x * 0.218, 0, z * 0.215], mid = (x, z, k) => T(x, z).map((v, i) => lerp(v, B(x, z)[i], k));
  for (const x of [-1, 1]) for (const z of [-1, 1]) g.add(rod(mid(x, z, 0.06), B(x, z), 0.0145, M.pale, 0.0095, 14), rod(T(x, z), mid(x, z, 0.12), 0.0055, M.black), mesh(new THREE.CylinderGeometry(0.017, 0.017, 0.012, 14), M.black, ...T(x, z)));
  for (const [p, q] of [[[-1, -1], [1, -1]], [[-1, 1], [1, 1]], [[-1, -1], [-1, 1]], [[1, -1], [1, 1]]]) g.add(rod(T(...p), mid(...q, 0.5), 0.0036, M.black, 0.0036, 6), rod(T(...q), mid(...p, 0.5), 0.0036, M.black, 0.0036, 6));
  for (const x of [-1, 1]) g.add(rod(T(x, -1), T(x, 1), 0.0045, M.black, 0.0045, 6)); g.add(rod(T(-1, 0), T(1, 0), 0.0045, M.black, 0.0045, 6));
  g.add(contact(0.5, 0.48, 0.35)); return g;
}
export const pageTex = () => (M.page ??= canvasTex(256, 360, (c, w, h) => { c.fillStyle = '#faf6ec'; c.fillRect(0, 0, w, h); c.fillStyle = 'rgba(90,80,70,.38)'; for (let i = 0; i < 17; i++) c.fillRect(30, 40 + i * 17, 120 + (i * 53 % 76), 3); }, { repeat: false }));
export function openBook() {
  const g = new THREE.Group(), mat = new THREE.MeshStandardMaterial({ map: pageTex(), roughness: 0.9, side: THREE.DoubleSide });
  for (const s of [-1, 1]) {
    const geo = new THREE.PlaneGeometry(0.15, 0.21, 12, 1).rotateX(-Math.PI / 2), p = geo.attributes.position;
    for (let i = 0; i < p.count; i++) { const u = clamp((p.getX(i) * s + 0.075) / 0.15); p.setY(i, 0.007 + 0.017 * Math.sin(Math.pow(u, 0.6) * Math.PI) * (1 - u * 0.4)); }
    geo.computeVertexNormals(); g.add(mesh(geo, mat, s * 0.075, 0, 0));
  }
  g.add(box(0.31, 0.006, 0.22, M.ceramicB, 0, 0.003, 0)); return g;
}
export function pendant(drop) { // 原点＝天井
  return group(mesh(new THREE.CylinderGeometry(0.05, 0.05, 0.022, 28), M.brass, 0, -0.011, 0), rod([0, -0.02, 0], [0, -drop, 0], 0.0045, M.brass),
    mesh(new THREE.CylinderGeometry(0.026, 0.036, 0.06, 24), M.brass, 0, -drop - 0.02, 0), mesh(new THREE.SphereGeometry(0.15, 40, 28), M.globeP, 0, -drop - 0.18, 0, { cast: false }));
}

/* ---------- リビング ---------- */
export function boucleChair(mat, wide = 1) { // 正面=+z。包み込むような丸い椅子
  const f = (x0, y, z) => {
    const x = x0 / wide;
    let a = sd.ell(x, y - 0.27, z, 0.41, 0.2, 0.4);
    const ang = Math.atan2(x, -z), k = Math.cos(ang * 0.5), R = 0.3;
    const lift = 0.40 + 0.21 * smooth(-0.35, 1, k), rad = 0.125 + 0.045 * k; // 背が高く、腕へ向かって下がる
    const open = Math.max(Math.abs(ang) - 2.15, 0) * R;
    const ring = Math.hypot(Math.hypot(x, z) - R, (y - lift) * 0.8, open) - rad;
    const wall = Math.max(Math.hypot(Math.hypot(x, z) - R - 0.02, open) - rad * 0.86, y - lift, 0.24 - y);
    a = sd.smin(a, sd.smin(ring, wall, 0.08), 0.1);
    return (a + (noise3(x0 * 11, y * 11, z * 11, 3) - 0.5) * 0.012) * 0.85;
  };
  return group(mesh(sdfGeo(f, [-0.56 * wide, 0.02, -0.56], [0.56 * wide, 0.86, 0.56], 0.034), mat), mesh(new THREE.CylinderGeometry(0.25, 0.27, 0.1, 40), M.walnut, 0, 0.05, 0), contact(0.92 * wide, 0.9, 0.5, 0.031));
}
export function pouf() {
  const f = (x, y, z) => {
    const a = Math.atan2(z, x), r = Math.hypot(x, z), sag = 0.018 * Math.cos(a * 3 + 1) + 0.01 * Math.sin(a * 5);
    let d = sd.smax(sd.ell(x, y - 0.24, z, 0.46 + sag, 0.36, 0.46 + sag), y - 0.44 + 0.03 * (1 - r / 0.4), 0.1); d = sd.smax(d, -y + 0.005, 0.05);
    const seam = Math.min(Math.abs(y - 0.34), 0.05) / 0.05; // 縫い目
    return (d + 0.012 * (1 - seam) + 0.007 * Math.sin(y * 42 + Math.sin(a * 4) * 1.4) * smooth(0.45, 0.2, y)) * 0.8;
  };
  return group(mesh(sdfGeo(f, [-0.54, -0.03, -0.54], [0.54, 0.5, 0.54], 0.032), M.pouf), contact(0.92, 0.92, 0.55, 0.029));
}
export function coffeeTable() { // 長辺=z
  const g = group(box(0.58, 0.05, 1.05, M.oak, 0, 0.375, 0, { grain: 'z', r: 0.02, seg: 3 }));
  for (const x of [-1, 1]) for (const z of [-1, 1]) g.add(box(0.06, 0.35, 0.06, M.oak, x * 0.23, 0.175, z * 0.44, { grain: 'y', r: 0.014 }));
  g.add(contact(0.6, 1.05, 0.28, 0.033)); return g;
}
export function rug(w, d) {
  const geo = new THREE.BoxGeometry(w, 0.022, d, 60, 1, 46), p = geo.attributes.position;
  for (let i = 0; i < p.count; i++) if (p.getY(i) > 0) p.setY(i, 0.012 + (noise2(p.getX(i) * 9, p.getZ(i) * 9) - 0.5) * 0.008);
  geo.computeVertexNormals(); return mesh(geo, M.rug, 0, 0.011, 0, { cast: false });
}
export function sideTable() {
  return group(lathe([[0.001, 0], [0.13, 0], [0.128, 0.014], [0.016, 0.022], [0.001, 0.022]], M.chrome, 36), rod([0, 0.02, 0], [0, 0.55, 0], 0.012, M.chrome),
    lathe([[0.001, 0.55], [0.2, 0.55], [0.208, 0.562], [0.2, 0.57], [0.001, 0.57]], M.silver, 44), mesh(new THREE.CylinderGeometry(0.055, 0.06, 0.06, 28), M.walnut, 0, 0.6, 0),
    mesh(new THREE.SphereGeometry(0.115, 36, 26), M.globeS, 0, 0.73, 0, { cast: false }), contact(0.34, 0.34, 0.4));
}
export function paperLantern() {
  const n = 13, R = 0.2, g = group(mesh(new THREE.CylinderGeometry(0.075, 0.08, 0.05, 28), M.black, 0, 0.025, 0)), pts = [];
  for (let i = 0; i <= n * 6; i++) { const t = i / (n * 6), a = lerp(0.36, Math.PI - 0.36, t); pts.push(new THREE.Vector2(Math.sin(a) * R * (1 + 0.012 * Math.abs(Math.sin(t * n * Math.PI))), R - Math.cos(a) * R + 0.035)); }
  g.add(mesh(new THREE.LatheGeometry(pts, 56), M.paperLamp, 0, 0, 0, { cast: false }));
  const wire = new THREE.MeshStandardMaterial({ color: 0xa79a80, roughness: 0.9 });
  for (let i = 1; i < n; i++) { const a = lerp(0.36, Math.PI - 0.36, i / n), t = mesh(new THREE.TorusGeometry(Math.sin(a) * R * 1.002, 0.0016, 5, 60), wire, 0, R - Math.cos(a) * R + 0.035, 0, { cast: false }); t.rotation.x = Math.PI / 2; g.add(t); }
  return g;
}

/* ---------- ベッド ---------- */
export function bed() { // 枕側=-z
  const g = new THREE.Group(), W = 1.72, L = 2.0;
  g.add(box(W + 0.1, 0.1, L + 0.05, M.pale, 0, 0.12, 0.03, { grain: 'x' }), box(W - 0.2, 0.08, L - 0.2, M.pale, 0, 0.04, 0, { grain: 'x' }), box(W + 0.1, 0.84, 0.05, M.pale, 0, 0.42, -L / 2 - 0.03, { grain: 'x', r: 0.014 }));
  for (let i = 0; i < 4; i++) g.add(box(W + 0.1, 0.012, 0.055, M.pale, 0, 0.174, L / 2 - 0.17 + i * 0.064, { grain: 'x' }));
  g.add(mesh(sdfGeo((x, y, z) => sd.box(x, y - 0.25, z, 0.83, 0.08, 0.96, 0.05), [-0.9, 0.12, -1.02], [0.9, 0.38, 1.02], 0.05), M.sheet));
  const puff = (x, z) => { const a = Math.abs(Math.sin((x + 0.03) / 0.33 * Math.PI)), b = Math.abs(Math.sin((z + 0.1) / 0.33 * Math.PI)); return Math.pow(a * b, 0.45); };
  const wob = (x, z) => (fbm(x * 2.2 + 4, z * 2.2 + 7, 2) - 0.5) * 0.075, seam = (x, z) => lerp(0.72, 1.03, Math.pow(puff(x, z), 0.7));
  const topY = (x, z) => 0.425 + 0.064 * puff(x, z) + wob(x, z);
  g.add(mesh(sdfGeo((x, y, z) => {
    const s = Math.abs(x) > 0.78 || z > 0.9 ? 1 : 0, d = sd.box(x, y - 0.335, z - 0.02, 0.89, 0.09, 0.97, 0.085);
    return (d - 0.064 * puff(x, z) * smooth(0.25, 0.4, y) - 0.014 * s * Math.sin((Math.abs(x) > 0.78 ? z : x) * 6.1 + 1) - wob(x, z)) * 0.72;
  }, [-1.02, 0.18, -1.05], [1.02, 0.62, 1.12], 0.034, (x, y, z) => { const k = lerp(1, seam(x, z), smooth(0.3, 0.42, y)) * lerp(0.8, 1, smooth(0.24, 0.36, y)); return [k, k, k]; }), M.quilt));
  // 格子ステッチのブランケット。布団の起伏に沿わせる
  const tw = 1.42, tl = 0.98, geo = new THREE.PlaneGeometry(tw, tl, 58, 40).rotateX(-Math.PI / 2), p = geo.attributes.position, tc = [];
  for (let i = 0; i < p.count; i++) { const x = p.getX(i), z = p.getZ(i) + 0.24 + (noise2(x * 3 + 9, 4) - 0.5) * 0.05; p.setXYZ(i, x, topY(x, z) + 0.02 + 0.024 * smooth(0, 0.16, Math.min(tw / 2 - Math.abs(x), tl / 2 - Math.abs(p.getZ(i)))) + 0.004 * Math.sin(x * 21 + z * 6), z); const k = lerp(1, seam(x, z), 0.62); tc.push(k, k, k); }
  geo.computeVertexNormals(); geo.setAttribute('color', new THREE.Float32BufferAttribute(tc, 3));
  const tT = canvasTex(1024, 700, (c, w, h) => {
    c.fillStyle = '#e9e2d6'; c.fillRect(0, 0, w, h); c.fillStyle = '#8fa088';
    for (const x of [50, 118, 150]) { c.fillRect(x, 0, x === 118 ? 14 : 30, h); c.fillRect(w - x - (x === 118 ? 14 : 30), 0, x === 118 ? 14 : 30, h); }
    c.globalAlpha = 0.16; for (let y = 0; y < h; y += 5) { c.fillStyle = y % 10 ? '#fff' : '#8c8171'; c.fillRect(0, y, w, 2); }
  }, { repeat: false });
  g.add(mesh(geo, new THREE.MeshStandardMaterial({ map: tT, roughness: 0.95, side: THREE.DoubleSide, vertexColors: true })));
  const fr = [], r = rng(5); // ふさ
  for (const s of [-1, 1]) for (let i = 0; i < 90; i++) {
    const z0 = -tl / 2 + (i + 0.5) / 90 * tl + 0.24 + (noise2(s * tw / 2 * 3 + 9, 4) - 0.5) * 0.05, x = s * tw / 2, y = topY(x, z0) + 0.021, e = 0.032 + r() * 0.014, j = (r() - 0.5) * 0.012;
    fr.push(x, y, z0 - 0.003, x, y, z0 + 0.003, x + s * e, topY(x + s * e, z0) + 0.017, z0 + j);
  }
  const fg = new THREE.BufferGeometry(); fg.setAttribute('position', new THREE.Float32BufferAttribute(fr, 3)); fg.computeVertexNormals();
  g.add(mesh(fg, std(0xe4dccd, 1, 0, { side: THREE.DoubleSide })));
  const pg = sdfGeo((x, y, z) => { const e = Math.max(Math.abs(x) / 0.33, Math.abs(z) / 0.21), t = 0.085 * Math.pow(Math.max(1 - Math.pow(e, 3), 0), 0.5); return (sd.box(x, y, z, 0.33, 0.012 + t, 0.21, 0.012) + (noise2(x * 8, z * 8) - 0.5) * 0.02) * 0.6; }, [-0.38, -0.13, -0.26], [0.38, 0.13, 0.26], 0.028, (x, y) => { const k = lerp(0.78, 1.02, smooth(-0.06, 0.05, y)); return [k, k, k]; });
  for (const s of [-1, 1]) { const m = mesh(pg, M.quilt, s * 0.4, 0.57, -0.76); m.rotation.set(0.36, s * -0.05, 0); g.add(m); }
  g.add(contact(W + 0.1, L + 0.1, 0.55)); return g;
}

/* ---------- 観葉植物（葉は風で揺れる） ---------- */
export function tree(live) {
  const g = group(lathe([[0.001, 0], [0.15, 0], [0.17, 0.02], [0.2, 0.2], [0.195, 0.31], [0.205, 0.33], [0.2, 0.345], [0.18, 0.342], [0.176, 0.28]], M.terracotta, 44), mesh(new THREE.CircleGeometry(0.18, 32).rotateX(-Math.PI / 2), M.soil, 0, 0.3, 0), contact(0.42, 0.42, 0.5));
  M.terracotta.side = THREE.DoubleSide;
  const tip = [0.02, 0.98, 0.01], r = rng(12);
  g.add(tube([[0, 0.28, 0], [0.035, 0.5, 0.01], [-0.02, 0.75, 0.0], tip], 0.016, M.bark, 24, 8));
  const lg = leafGeo(0.082, 0.042), o = new THREE.Object3D(), c = new THREE.Color();
  for (let b = 0; b < 9; b++) {
    const a = b * 2.4 + r() * 0.4, up = 0.2 + r() * 0.42, out = 0.13 + r() * 0.15, br = new THREE.Group(); br.position.set(tip[0], tip[1] - 0.14 * r(), tip[2]);
    const end = [Math.cos(a) * out, up, Math.sin(a) * out], tw = tube([[0, 0, 0], [end[0] * 0.35, up * 0.42, end[2] * 0.35], end], 0.0062, M.bark, 12, 5); tw.userData.live = 1; br.add(tw);
    const n = 78, im = new THREE.InstancedMesh(lg, M.leaf, n); im.castShadow = im.receiveShadow = true;
    for (let i = 0; i < n; i++) {
      const t = 0.35 + r() * 0.75, u = r() * 2 - 1, th = r() * 6.283, q = 0.17 * Math.cbrt(r()), s = Math.sqrt(1 - u * u);
      o.position.set(end[0] * t + Math.cos(th) * s * q, up * t + u * q * 0.9, end[2] * t + Math.sin(th) * s * q); o.rotation.set((r() - 0.5) * 1.3, r() * 6.283, -0.5 + (r() - 0.5) * 1.1); o.scale.setScalar(0.72 + r() * 0.55); o.updateMatrix();
      im.setMatrixAt(i, o.matrix); im.setColorAt(i, c.setHSL(0.24 + r() * 0.05, 0.16 + r() * 0.12, 0.62 + r() * 0.3));
    }
    br.add(im); br.userData.live = 1; g.add(br);
    const ph = r() * 6.28, sp = 0.55 + r() * 0.35;
    live.push(t => { br.rotation.x = Math.sin(t * sp + ph) * 0.022 + Math.sin(t * 1.9 + ph * 2) * 0.006; br.rotation.z = Math.cos(t * sp * 0.8 + ph) * 0.024; });
  }
  return g;
}

/* ---------- 壁のもの（壁は -z） ---------- */
export function sconce() {
  const g = group(mesh(new THREE.CylinderGeometry(0.042, 0.042, 0.02, 24).rotateX(Math.PI / 2), M.black, 0, 0, 0.01), tube([[0, 0, 0.02], [-0.01, 0.045, 0.09], [-0.03, 0.03, 0.17], [-0.035, -0.04, 0.18]], 0.0065, M.black), mesh(new THREE.CylinderGeometry(0.017, 0.02, 0.05, 18), M.black, -0.035, -0.06, 0.18));
  const b = mesh(new THREE.SphereGeometry(0.03, 20, 16), M.bulb, -0.035, -0.112, 0.18, { cast: false }); b.scale.y = 1.35; g.add(b); return g;
}
export function clock(live) {
  const wood = M.walnut, g = group(mesh(new THREE.CylinderGeometry(0.095, 0.095, 0.03, 44).rotateX(Math.PI / 2), wood, 0, 0, 0.05), mesh(new THREE.CircleGeometry(0.075, 40), M.paper, 0, 0, 0.0665));
  for (let i = 0; i < 12; i++) { const a = i / 12 * 6.283, l = i % 2 ? 0.2 : 0.25, x = Math.sin(a), y = Math.cos(a); g.add(rod([x * 0.09, y * 0.09, 0.045], [x * l, y * l, 0.045], 0.0032, M.brass), mesh(new THREE.SphereGeometry(i % 2 ? 0.011 : 0.016, 14, 10), wood, x * l, y * l, 0.045)); }
  const hand = (l, w, z) => { const h = group(mesh(new THREE.BoxGeometry(w, l, 0.002), M.black, 0, l / 2 - 0.008, 0, { cast: false })); h.position.z = z; h.userData.live = 1; g.add(h); return h; };
  const hh = hand(0.042, 0.006, 0.069), mh = hand(0.062, 0.004, 0.071);
  live.push(() => { const d = new Date(), m = d.getMinutes() + d.getSeconds() / 60; mh.rotation.z = -m / 60 * 6.283; hh.rotation.z = -((d.getHours() % 12) + m / 60) / 12 * 6.283; });
  return g;
}

/* ---------- ねこ ---------- */
const K = { w: [0.86, 0.83, 0.78], k: [0.035, 0.033, 0.036], o: [0.62, 0.23, 0.06] };
export function catCurled(live) { // 三毛。丸まって眠る
  const f = (x, y, z) => {
    const a = Math.atan2(z, x), R = Math.hypot(x / 1.12, z);
    let d = Math.hypot(R - 0.082, (y - 0.058) * 1.02) - (0.066 - 0.01 * Math.cos(a - 0.6));
    d = sd.smin(d, sd.ell(x + 0.03, y - 0.055, z + 0.02, 0.1, 0.05, 0.085), 0.04);
    d = sd.smin(d, sd.ell(x - 0.068, y - 0.075, z - 0.075, 0.05, 0.042, 0.047), 0.018);
    d = sd.smin(d, sd.ell(x - 0.098, y - 0.062, z - 0.098, 0.022, 0.018, 0.02), 0.016);
    d = sd.smin(d, sd.cap(x, y, z, [0.03, 0.108, 0.082], [0.022, 0.14, 0.088], 0.017, 0.003), 0.012);
    d = sd.smin(d, sd.cap(x, y, z, [0.082, 0.112, 0.045], [0.086, 0.144, 0.036], 0.017, 0.003), 0.012);
    for (let i = 0; i < 4; i++) { const p = b => [Math.cos(b) * 0.158, 0.026, Math.sin(b) * 0.142]; d = sd.smin(d, sd.cap(x, y, z, p(2.5 - i * 0.42), p(2.08 - i * 0.42), 0.022 - i * 0.002), 0.012); }
    return sd.smax(d, -y, 0.01);
  };
  const col = (x, y, z) => { const n = fbm(x * 13 + 5, z * 13 + y * 9 + 2, 2, 0, 6), m = fbm(x * 12 + 31, z * 12 - y * 8 + 8, 2, 0, 9); return y < 0.03 || n < 0.4 ? K.w : m > 0.5 ? K.k : K.o; };
  const m = mesh(sdfGeo(f, [-0.2, -0.015, -0.19], [0.2, 0.16, 0.19], 0.0085, col), M.fur); m.userData.live = 1;
  live.push(t => { const s = Math.sin(t * 1.5); m.scale.set(1 + s * 0.008, 1 + s * 0.028, 1 + s * 0.008); });
  return group(m);
}
export function catLying(live) { // ハチワレ。前足をそろえてくつろぐ。頭=+z側
  const f = (x, y, z) => {
    const ax = Math.abs(x);
    let d = sd.smin(sd.ell(x, y - 0.062, z + 0.03, 0.072, 0.062, 0.125), sd.ell(x, y - 0.078, z - 0.065, 0.054, 0.06, 0.06), 0.05);
    d = sd.smin(d, sd.ell(ax - 0.046, y - 0.044, z + 0.085, 0.04, 0.046, 0.06), 0.025);
    d = sd.smin(d, sd.ell(x, y - 0.142, z - 0.115, 0.047, 0.042, 0.043), 0.03);
    d = sd.smin(d, sd.ell(x, y - 0.129, z - 0.15, 0.023, 0.017, 0.018), 0.014);
    d = sd.smin(d, sd.cap(ax, y, z, [0.027, 0.17, 0.11], [0.034, 0.204, 0.104], 0.017, 0.003), 0.01);
    d = sd.smin(d, sd.cap(ax, y, z, [0.03, 0.024, 0.05], [0.026, 0.017, 0.168], 0.022, 0.0175), 0.018);
    return sd.smax(d, -y, 0.008);
  };
  const col = (x, y, z) => {
    const ax = Math.abs(x);
    if (y < 0.05 && z > 0.075) return K.w; if (z > 0.09 && y < 0.118) return K.w;
    if (z > 0.12 && ax < 0.005 + Math.max(0, 0.162 - y) * 0.75) return K.w; if (y < 0.03 && z < 0.02 && ax > 0.05) return K.w;
    return K.k;
  };
  const b = mesh(sdfGeo(f, [-0.11, -0.012, -0.18], [0.11, 0.225, 0.205], 0.0082, col), M.fur); b.userData.live = 1;
  const g = group(b), eye = std(0xc9b53a, 0.25), pup = std(0x050505, 0.2), put = (r, m, x, y, z) => g.add(mesh(new THREE.SphereGeometry(r, 14, 10), m, x, y, z, { cast: false }));
  for (const s of [-1, 1]) { put(0.0088, eye, s * 0.0195, 0.149, 0.1495); put(0.0055, pup, s * 0.0205, 0.1495, 0.1545); } put(0.0046, std(0xb77a72, 0.6), 0, 0.136, 0.168);
  // しっぽ：つけ根から順に遅れて揺れる
  let parent = new THREE.Group(); parent.position.set(0.01, 0.03, -0.14); parent.rotation.y = -0.5; parent.userData.live = 1; g.add(parent); const seg = [];
  for (let i = 0; i < 15; i++) { const j = new THREE.Group(); if (i) j.position.z = -0.0135; const s = mesh(new THREE.SphereGeometry(0.0168 - i * 0.0003, 12, 9), M.tail ??= std(0x232225, 0.9)); s.scale.z = 1.25; j.add(s); parent.add(j); seg.push(j); parent = j; }
  live.push(t => { const s = Math.sin(t * 1.25); b.scale.set(1 + s * 0.006, 1 + s * 0.012, 1); seg.forEach((j, i) => { j.rotation.y = 0.12 + Math.sin(t * 0.9 - i * 0.3) * 0.04; j.rotation.x = i < 3 ? -0.03 : i > 9 ? 0.07 + Math.max(0, Math.sin(t * 0.37)) * Math.sin(t * 2.1 - i * 0.35) * 0.05 : 0; }); });
  return g;
}
