// 部屋の骨格（床・壁・天井・窓・空）を、設定ファイルの内容から組み立てる
import * as THREE from 'three';
import { rng, fbm, noise2, clamp, lerp, hex, canvasTex, pixelTex, woodTex, mesh, box, group, bake, worldUV } from './util.js';
import { sky, GN } from './shared.js';
import * as F from './furniture.js';
import * as L from './life.js';
import { makeItem } from './catalog.js';
import { KINDS } from './content.js';
const { M } = F;

// 壁の呼び名：最初の視点から見て 左・奥・右・手前（内部では A・B・C・D）
export const WALLS = { left: 'A', back: 'B', right: 'C', front: 'D' };
const T = 0.14;
export const wallUp = { value: new THREE.Vector4(1, 1, 0, 0) }; // A,B,C,D の立ち上がり具合

/* 部屋の隅ほど間接光が弱くなる、ごく軽い陰り */
function cornerShade(mat, { W, D, H }) {
  mat.onBeforeCompile = s => {
    s.uniforms.uUp = wallUp;
    s.vertexShader = s.vertexShader.replace('#include <common>', '#include <common>\nvarying vec3 vWp; varying vec3 vWn;')
      .replace('#include <fog_vertex>', '#include <fog_vertex>\nvWp=(modelMatrix*vec4(transformed,1.)).xyz; vWn=normalize(mat3(modelMatrix)*objectNormal);');
    s.fragmentShader = s.fragmentShader.replace('#include <common>', `#include <common>
      varying vec3 vWp; varying vec3 vWn; uniform vec4 uUp;
      float ao1(float d,float k){ return 1. - .42*k*exp(-max(d,0.)*3.4); }`)
      .replace('#include <aomap_fragment>', `
      { vec3 k = 1.-abs(vWn); float o = ao1(vWp.y,k.y)*ao1(${H.toFixed(2)}-vWp.y,k.y*.6*step(abs(vWn.y),.5));
        o *= ao1(vWp.x+${(W / 2).toFixed(2)},k.x*uUp.x)*ao1(${(W / 2).toFixed(2)}-vWp.x,k.x*uUp.z)*ao1(vWp.z+${(D / 2).toFixed(2)},k.z*uUp.y)*ao1(${(D / 2).toFixed(2)}-vWp.z,k.z*uUp.w);
        reflectedLight.indirectDiffuse *= o; reflectedLight.directDiffuse *= mix(1.,o,.35); }`);
  };
  return mat;
}

function concreteTex() {
  const pits = []; const r = rng(77);
  for (let i = 0; i < 95; i++) pits.push([r(), r(), 0.0008 + r() * r() * 0.0032, 0.6 + r() * 1.3]);
  return canvasTex(1024, 1024, (c, w, h) => {
    const im = c.createImageData(w, h);
    for (let y = 0, i = 0; y < h; y++) for (let x = 0; x < w; x++, i += 4) {
      const u = x / w, v = y / h;
      const n = fbm(u * 4, v * 4, 4, 4, 3) - 0.5, m = fbm(u * 2, v * 7, 3, 1, 8) - 0.5, g = noise2(u * 300, v * 300, 300, 300, 5) - 0.5;
      const q = 189 + n * 54 + m * 26 + g * 13;
      im.data[i] = q * 1.0; im.data[i + 1] = q * 0.985; im.data[i + 2] = q * 0.962; im.data[i + 3] = 255;
    }
    c.putImageData(im, 0, 0);
    for (const [x, y, s, e] of pits) { c.fillStyle = 'rgba(48,45,43,.62)'; c.beginPath(); c.ellipse(x * w, y * h, s * w, s * w * e, x * 9, 0, 7); c.fill(); c.fillStyle = 'rgba(255,252,246,.25)'; c.beginPath(); c.ellipse(x * w, y * h + s * w * e * 0.9, s * w * 0.8, s * w * 0.3, 0, 0, 7); c.fill(); }
    c.strokeStyle = 'rgba(60,57,54,.3)'; for (let i = 0; i < 16; i++) { const x = r() * w, y = r() * h; c.lineWidth = 0.8 + r(); c.beginPath(); c.moveTo(x, y); c.lineTo(x + (r() - 0.5) * 6, y + 8 + r() * 26); c.stroke(); }
  });
}
function herringbone({ W, D }, light = 0xc9a783, dark = 0x8a6a4c) { // 床1枚分を描き切る（繰り返しなし）
  const px = 2048, py = Math.round(px * D / W), S = px / W, w = 0.105 * S, n = 5, L = w * n, r = rng(9);
  const src = woodTex(light, dark, { seed: 31, rings: 6, contrast: 0.95 }).image;
  return canvasTex(px, py, c => {
    c.fillStyle = '#6d4a2a'; c.fillRect(0, 0, px, py); c.translate(px / 2, py / 2); c.rotate(Math.PI / 4);
    const N = Math.ceil(px / w);
    const plank = (x, y, vert) => {
      const cx = (x + (vert ? w / 2 : L / 2)), cy = (y + (vert ? L / 2 : w / 2));
      const rx = (cx - cy) * 0.7071, ry = (cx + cy) * 0.7071; if (Math.abs(rx) > px / 2 + L || Math.abs(ry) > py / 2 + L) return;
      c.save(); c.translate(cx, cy); if (vert) c.rotate(Math.PI / 2);
      const sh = 74, sw = 360; c.drawImage(src, r() * (512 - sw), r() * (512 - sh), sw, sh, -L / 2 + 0.8, -w / 2 + 0.8, L - 1.6, w - 1.6);
      const t = r(); c.fillStyle = t < 0.5 ? `rgba(70,38,16,${(0.5 - t) * 0.4})` : `rgba(255,214,164,${(t - 0.5) * 0.3})`; c.fillRect(-L / 2 + 0.8, -w / 2 + 0.8, L - 1.6, w - 1.6);
      c.fillStyle = 'rgba(255,235,205,.16)'; c.fillRect(-L / 2 + 0.8, -w / 2 + 0.8, L - 1.6, 1.4); c.restore();
    };
    for (let k = -N; k < N; k++) for (let m = -Math.ceil(N / n); m < N / n; m++) {
      const o = 2 * n * m; plank((k + o) * w, k * w, false); plank((k + n + o) * w, (k + 1 - n) * w, true);
    }
  }, { repeat: false });
}

function planks({ W, D }, light = 0xd9c09a, dark = 0xb0906a) { // 長い板をずらして張った床
  const px = 2048, py = Math.round(px * D / W), S = px / W, w = 0.13 * S, L = 1.5 * S, r = rng(9), src = woodTex(light, dark, { seed: 31, rings: 6, contrast: 0.95 }).image;
  return canvasTex(px, py, c => {
    c.fillStyle = '#6d4a2a'; c.fillRect(0, 0, px, py);
    for (let y = 0, k = 0; y < py; y += w, k++) for (let x = -L * r(); x < px; x += L) {
      c.drawImage(src, r() * 150, r() * 430, 360, 80, x + 0.8, y + 0.8, L - 1.6, w - 1.6); const t = r(); c.fillStyle = t < 0.5 ? `rgba(70,38,16,${(0.5 - t) * 0.3})` : `rgba(255,224,184,${(t - 0.5) * 0.3})`; c.fillRect(x + 0.8, y + 0.8, L - 1.6, w - 1.6); }
  }, { repeat: false });
}
const plasterTex = () => canvasTex(512, 512, (c, w, h) => { // 塗り壁：ごく淡いむらだけ
  const im = c.createImageData(w, h);
  for (let y = 0, i = 0; y < h; y++) for (let x = 0; x < w; x++, i += 4) { const u = x / w, v = y / h, q = 238 + (fbm(u * 5, v * 5, 4, 5, 3) - 0.5) * 16 + (noise2(u * 200, v * 200, 200, 200, 5) - 0.5) * 9; im.data[i] = q; im.data[i + 1] = q * 0.995; im.data[i + 2] = q * 0.985; im.data[i + 3] = 255; }
  c.putImageData(im, 0, 0);
});

/* ---------- 空 ---------- */
const moon = { value: new THREE.Vector2(-0.27, 2.16) };
const skyMat = new THREE.ShaderMaterial({
  uniforms: { ...sky, uMoon: moon },
  vertexShader: `varying vec2 vP; attribute vec2 sk; void main(){ vP=sk; gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.); }`,
  fragmentShader: `varying vec2 vP; uniform vec3 uTop,uMid,uBot,uCloud; uniform float uCA,uNight,uT,uRain; uniform vec2 uMoon; ${GN}
   void main(){ float h=clamp((vP.y-.15)/2.35,0.,1.);
    vec3 c=mix(uBot,uMid,smoothstep(0.,.5,h)); c=mix(c,uTop,smoothstep(.42,1.,h));
    vec2 p=vP*vec2(1.15,2.3)+vec2(uT*.022,uT*.002); float n=fb(p+fb(p*1.7)*.35);
    float m=smoothstep(mix(.5,.3,uRain),.74,n)*(.55+.45*smoothstep(.0,.6,h)); c=mix(c,uCloud,m*uCA);
    if(uNight>.01){ vec2 g=vP*13.; vec2 id=floor(g); float r=h21(id); vec2 o=vec2(h21(id+3.),h21(id+7.))*.7+.15;
      float s=smoothstep(.075,.0,length(fract(g)-o))*step(.8,r); s*=.55+.45*sin(uT*(.6+r*1.6)+r*40.);
      c+=vec3(1.,.96,.88)*s*uNight*smoothstep(.1,.5,h)*(1.-m*.7);
      float d=length(vP-uMoon); c=mix(c,vec3(.93,.9,.8),smoothstep(.108,.1,d)*uNight); c+=vec3(.5,.5,.62)*exp(-d*4.2)*.32*uNight; }
    if(uRain>.01){ for(int i=0;i<2;i++){ float s=i==0?30.:52.; vec2 q=vec2((vP.x+vP.y*.07)*s,vP.y*(i==0?1.5:2.1)+uT*(i==0?4.2:5.6)); float id=floor(q.x), r=h21(vec2(id,2.)); q.y+=r*9.; float on=step(.55,h21(vec2(id,floor(q.y)))); float f=fract(q.y);
      c+=vec3(.85,.92,1.)*on*smoothstep(.5,.1,abs(fract(q.x)-.5))*smoothstep(0.,.1,f)*smoothstep(.62,.1,f)*(i==0?.13:.08)*uRain*(1.-.55*uNight); } }
    gl_FragColor=vec4(c,1.);
    #include <colorspace_fragment>
   }`,
});

/* ---------- 窓・ドア（壁ローカル座標：内側=+z） ---------- */
function ivyLeaf() {
  const s = new THREE.Shape(); s.moveTo(0, 0); s.bezierCurveTo(0.03, 0.045, 0.075, 0.05, 0.13, 0.0); s.bezierCurveTo(0.075, -0.05, 0.03, -0.045, 0, 0);
  const g = new THREE.ShapeGeometry(s, 5), p = g.attributes.position; for (let i = 0; i < p.count; i++) p.setZ(i, Math.abs(p.getY(i)) * 0.3 - p.getX(i) * 0.1);
  g.computeVertexNormals(); return g;
}
const IVY = { // 窓辺の葉の茂り方。葉のかたまり [x, y, 広がりx, 広がりy, 枚数]（幅・高さは窓に対する割合）
  a: [[0.86, 0.9, 0.16, 0.1, 30], [0.9, 0.7, 0.08, 0.13, 17], [0.13, 0.1, 0.13, 0.12, 30], [0.9, 0.52, 0.05, 0.07, 6]],
  b: [[0.78, 0.09, 0.2, 0.1, 40], [0.9, 0.24, 0.08, 0.1, 15], [0.05, 0.96, 0.05, 0.04, 4]],
  c: [[0.12, 0.93, 0.13, 0.08, 20], [0.07, 0.75, 0.06, 0.12, 10]],
};
let ivyMat;
function opening(o, idx, lx, live) {
  const g = new THREE.Group(), w = o.w, h = o.y1 - o.y0, cy = (o.y0 + o.y1) / 2, wh = M.white;
  const low = o.door ? 0.52 : 0, gy0 = o.y0 + low, gh = h - low;
  const pl = new THREE.PlaneGeometry(w, h), sk = new Float32Array(8), wx = o.c + { B: 0, C: 8.5, A: 17, D: 25.5 }[o.wall];
  for (let i = 0; i < 4; i++) { sk[i * 2] = wx + pl.attributes.position.getX(i); sk[i * 2 + 1] = cy + pl.attributes.position.getY(i); }
  pl.setAttribute('sk', new THREE.BufferAttribute(sk, 2));
  const s = mesh(pl, skyMat, lx, cy, -T + 0.004, { cast: false, receive: false }); s.userData.live = 1; g.add(s);
  const gp = new THREE.PlaneGeometry(w - 0.08, gh - 0.08), gs = new Float32Array(8); for (let i = 0; i < 4; i++) { gs[i * 2] = wx + gp.attributes.position.getX(i); gs[i * 2 + 1] = gy0 + gh / 2 + gp.attributes.position.getY(i); }
  gp.setAttribute('sk', new THREE.BufferAttribute(gs, 2)); const pane = mesh(gp, L.glassMat, lx, gy0 + gh / 2, -0.054, { cast: false, receive: false }); pane.renderOrder = 3; g.add(pane);
  const fr = 0.045, bx = (a, b, c, x, y, z) => g.add(box(a, b, c, wh, x, y, z, { r: 0.006, seg: 1 }));
  bx(fr, h, T + 0.03, lx - w / 2 + fr / 2, cy, -T / 2 + 0.015); bx(fr, h, T + 0.03, lx + w / 2 - fr / 2, cy, -T / 2 + 0.015);
  bx(w, fr, T + 0.03, lx, o.y1 - fr / 2, -T / 2 + 0.015); bx(o.door ? w : w + 0.05, fr, T + (o.door ? 0.03 : 0.08), lx, o.y0 + fr / 2, -T / 2 + (o.door ? 0.015 : 0.04));
  bx(0.026, gh, 0.032, lx, gy0 + gh / 2, -0.035);
  for (let i = 1; i < o.rows; i++) bx(w - 0.05, 0.026, 0.03, lx, gy0 + gh * i / o.rows, -0.035);
  if (o.door) {
    g.add(box(w - 0.08, low, 0.04, M.pale, lx, o.y0 + low / 2 + 0.02, -0.04, { grain: 'x' })); bx(w - 0.05, 0.05, 0.05, lx, gy0, -0.035);
    for (const e of [-1, 1]) g.add(box(0.03, 0.03, 0.05, M.black, lx + e * 0.05, 1.08, 0.0), box(0.018, 0.11, 0.02, M.black, lx + e * 0.05, 1.05, 0.03));
  }
  // 窓辺の葉。小さな束ごとに揺れ、日差しの影も一緒に揺れる
  ivyMat ??= new THREE.MeshStandardMaterial({ color: 0xffffff, roughness: 0.8, side: THREE.DoubleSide, emissive: 0x5c7a45, emissiveIntensity: 0.35 });
  const r = rng(40 + idx), lg = ivyLeaf(), ob = new THREE.Object3D(), col = new THREE.Color();
  for (const [cx, cyy, sx, sy, n] of IVY[o.ivy] ?? []) {
    const px = lx - w / 2 + cx * w, py = gy0 + cyy * gh, top = cyy > 0.4, pv = new THREE.Group(); pv.position.set(px, py + (top ? sy : -sy) * gh, -T + 0.045);
    const im = new THREE.InstancedMesh(lg, ivyMat, n); im.castShadow = true;
    for (let i = 0; i < n; i++) {
      const a = r() * 6.283, q = Math.sqrt(r()), x = clamp(px + Math.cos(a) * q * sx * w, lx - w / 2 + 0.07, lx + w / 2 - 0.07), y = clamp(py + Math.sin(a) * q * sy * gh, gy0 + 0.05, o.y1 - 0.06);
      ob.position.set(x - px, y - pv.position.y, (r() - 0.5) * 0.05); ob.rotation.set((r() - 0.5) * 0.7, (r() - 0.5) * 0.7, (top ? -1.57 : 1.57) + (r() - 0.5) * 2.4); ob.scale.setScalar(0.62 + r() * 0.62); ob.updateMatrix();
      im.setMatrixAt(i, ob.matrix); im.setColorAt(i, col.setHSL(0.245 + r() * 0.04, 0.2 + r() * 0.12, 0.5 + r() * 0.2));
    }
    pv.add(im); pv.userData.live = 1; g.add(pv);
    const ph = r() * 6.28, sp = 0.7 + r() * 0.4; live.push(t => { pv.rotation.z = Math.sin(t * sp + ph) * 0.045 + Math.sin(t * 2.3 + ph) * 0.012; });
  }
  return g;
}

/* ---------- 組み立て ---------- */
export function buildRoom(scene, cfg, { texture } = {}) {
  texture ??= src => { const x = new THREE.TextureLoader().load(src); x.colorSpace = THREE.SRGBColorSpace; return x; };
  const { w: W, d: D, h: H } = { w: 6, d: 4.5, h: 2.8, ...cfg.size }, dims = { W, D, H }, bad = m => { throw new Error('設定ファイル: ' + m); };
  const wallId = w => WALLS[w] ?? bad(`壁は left / back / right / front で指定してください（「${w}」になっています）`);
  const openings = (cfg.openings ?? []).map(o => ({ wall: wallId(o.wall), c: o.at, w: o.width ?? 0.98, y0: o.bottom ?? (o.door ? 0.03 : 0.2), y1: o.top ?? (o.door ? 2.3 : 2.45), rows: o.rows ?? 4, door: !!o.door, ivy: o.ivy }));
  // 日差しは、最初の視点で奥か左に見える壁（窓の多いほう）から入る
  const nB = openings.filter(o => o.wall === 'B').length, nA = openings.filter(o => o.wall === 'A').length, sunWall = cfg.light?.from ? wallId(cfg.light.from) : nA > nB ? 'A' : 'B';
  if (!'AB'.includes(sunWall)) bad('light.from は back か left にしてください');
  const sunAz = sunWall === 'B' ? 2.23 : Math.PI / 2 - 2.23, mo = openings.filter(o => o.wall === sunWall).pop(); if (mo) moon.value.set(mo.c - 0.27 + (sunWall === 'A' ? 17 : 0), mo.y1 - 0.29);

  const live = [], taps = [], lamps = [], items = [], room = new THREE.Group(), ctx = { live, H, texture }; scene.add(room);
  F.initMaterials();
  const wl = { texture: 'concrete', color: undefined, ...cfg.walls }, ct = wl.texture === 'plaster' ? plasterTex() : concreteTex();
  const conc = cornerShade(new THREE.MeshStandardMaterial({ map: ct, roughness: 0.94, color: wl.color ?? 0xe9e7e5 }), dims);
  const cap = new THREE.MeshStandardMaterial({ map: ct, roughness: 0.95, color: wl.edge ?? 0xffffff });

  // 床と土台
  const fs = { pattern: 'herringbone', ...cfg.floor }, hx = c => c === undefined ? c : new THREE.Color(c).getHex(), ft = (fs.pattern === 'plank' ? planks : herringbone)(dims, hx(fs.light), hx(fs.dark));
  const fl = new THREE.PlaneGeometry(W, D); const floor = mesh(fl, cornerShade(new THREE.MeshStandardMaterial({ map: ft, roughness: 0.56 }), dims), 0, 0, 0, { cast: false }); floor.rotation.x = -Math.PI / 2; room.add(floor);
  const base = new THREE.Group(), o = T, bh = 0.26, by = -bh / 2 + 0.05;
  for (const [w, d, x, z] of [[W + 2 * o, o, 0, -D / 2 - o / 2], [W + 2 * o, o, 0, D / 2 + o / 2], [o, D, -W / 2 - o / 2, 0], [o, D, W / 2 + o / 2, 0]]) {
    const g = worldUV(new THREE.BoxGeometry(w, bh, d), 'x', 0.38); base.add(mesh(g, cap, x, by, z));
  }
  base.add(mesh(new THREE.BoxGeometry(W, 0.18, D), cap, 0, -0.1, 0)); room.add(bake(base));

  // 天井：下からのぞいた時だけ見える
  const ceil = mesh(new THREE.PlaneGeometry(W + 2 * o, D + 2 * o), new THREE.MeshStandardMaterial({ color: 0xcfcbc5, roughness: 1 }), 0, H, 0, { cast: false, receive: false }); ceil.rotation.x = Math.PI / 2; room.add(ceil);

  // 壁
  const walls = {}, mk = (id, len, rot, x, z, toLocal) => {
    const g = new THREE.Group(); g.position.set(x, 0, z); g.rotation.y = rot;
    const s = new THREE.Shape(); const e = o; s.moveTo(-len / 2 - e, 0.05); s.lineTo(len / 2 + (id === 'A' || id === 'C' ? 0 : e), 0.05); s.lineTo(len / 2 + (id === 'A' || id === 'C' ? 0 : e), H); s.lineTo(-len / 2 - (id === 'A' || id === 'C' ? 0 : e), H); s.closePath();
    if (id === 'A' || id === 'C') { s.curves.length = 0; s.moveTo(-len / 2, 0); s.lineTo(len / 2, 0); s.lineTo(len / 2, H); s.lineTo(-len / 2, H); s.closePath(); }
    openings.forEach((q, i) => { if (q.wall !== id) return; const l = toLocal(q.c), p = new THREE.Path(); p.moveTo(l - q.w / 2, q.y0); p.lineTo(l - q.w / 2, q.y1); p.lineTo(l + q.w / 2, q.y1); p.lineTo(l + q.w / 2, q.y0); p.closePath(); s.holes.push(p); g.add(opening(q, i, l, live)); });
    const geo = new THREE.ExtrudeGeometry(s, { depth: o, bevelEnabled: false }); geo.translate(0, 0, -o); const uv = geo.attributes.uv; for (let i = 0; i < uv.count; i++) uv.setXY(i, uv.getX(i) * 0.38 + rot, uv.getY(i) * 0.38);
    const topM = box(len + (id === 'A' || id === 'C' ? 0 : 2 * o), 0.02, o, cap, 0, H + 0.005, -o / 2, { r: 0 }); topM.castShadow = false;
    g.add(mesh(geo, conc), topM); room.add(g); walls[id] = g; return g;
  };
  mk('A', D, Math.PI / 2, -W / 2, 0, c => -c); mk('B', W, 0, 0, -D / 2, c => c); mk('C', D, -Math.PI / 2, W / 2, 0, c => c); mk('D', W, Math.PI, 0, D / 2, c => -c);

  // 壁のもの・家具・天井のものを、設定の順に置いていく
  const v = new THREE.Vector3(), collect = (k, top) => { // 灯りとタップ位置を、部屋の座標に直して集める
    const at = p => k.obj.localToWorld(v.set(...p)).toArray();
    if (k.lamp) lamps.push({ ...k.lamp, at: at(k.lamp.at), tap: at(k.lamp.tap) });
    const tap = k.obj.userData.tap, opens = k.o.opens; if (opens !== undefined && !Object.hasOwn(KINDS, opens)) bad(`「${k.o.type}」の opens は ${Object.keys(KINDS).join(' / ')} から選んでください`);
    if (tap) taps.push({ p: at(tap.at), act: tap.act, type: k.o.type, opens });
    else if (opens) { const b = new THREE.Box3().setFromObject(k.obj), s = b.getSize(new THREE.Vector3()), c = b.getCenter(new THREE.Vector3()); taps.push({ p: [c.x, c.y + s.y / 4, c.z], r: clamp(Math.min(s.x, s.z) / 2, 0.17, 0.45), type: k.o.type, opens }); } // 押すと中身が開く家具：形のまん中の少し上を、押す場所にする
    items.push({ ...k, top }); k.kids.forEach(q => collect(q, k));
  };
  for (const o of cfg.items ?? []) {
    const k = makeItem(o, ctx), { obj, def } = k; if (!Array.isArray(o.at)) bad(`「${o.type}」に at: [左右, 奥行き] がありません`); if (o.scale) obj.scale.setScalar(o.scale);
    if (def.wall) { const id = wallId(o.wall); obj.position.set(id === 'A' || id === 'D' ? -o.at[0] : o.at[0], o.at[1], 0); walls[id].add(obj); }
    else { obj.position.set(o.at[0], def.ceiling ? H : o.at[2] ?? 0, o.at[1]); obj.rotation.y = (o.rot ?? 0) * Math.PI / 180; room.add(obj); }
    scene.updateMatrixWorld(true); collect(k, null);
  }

  // 日差しの影は部屋の向きに関係なく一定：日が入る窓の壁の影だけは、壁が隠れている時も落とし続ける
  const ghost = new THREE.MeshBasicMaterial({ colorWrite: false, depthWrite: false }), ghostL = ghost.clone(); ghostL.side = THREE.DoubleSide;
  const shB = walls[sunWall].clone(true), pairs = [], gone = []; { const A1 = [], A2 = []; walls[sunWall].traverse(o => A1.push(o)); shB.traverse(o => A2.push(o));
    A2.forEach((o, i) => { if (o.isMesh) { if (!o.castShadow) return gone.push(o); o.material = o.isInstancedMesh ? ghostL : ghost; o.receiveShadow = false; A1[i].castShadow = false; } if (o.children.some(c => c.isInstancedMesh)) pairs.push([A1[i], o]); }); }
  gone.forEach(o => o.removeFromParent()); shB.traverse(o => { if (o.isMesh && !o.isInstancedMesh) { o.geometry = o.geometry.clone(); o.geometry.deleteAttribute('color'); } }); room.add(bake(shB)); live.push(() => { for (const [a, c] of pairs) c.rotation.copy(a.rotation); });

  walls[sunWall === 'B' ? 'C' : 'D'].traverse(o => { o.castShadow = false; }); // 日の差す側の壁は、立っていても寝ていても床の光を変えない

  live.push(t => { sky.uT.value = t; });

  // カメラの手前に来る壁は、すっと下がって部屋の中を見せる
  const up = { A: 1, B: 1, C: 0, D: 0 };
  const updateWalls = (cam, dt2) => {
    const want = { A: cam.x > -W / 2, B: cam.z > -D / 2, C: cam.x < W / 2, D: cam.z < D / 2 }; let moving = false;
    for (const k in want) { const n = want[k] ? 1 : 0; if (up[k] !== n) { up[k] = dt2 === Infinity ? n : clamp(up[k] + Math.sign(n - up[k]) * dt2 * 2.6); moving = true; } const e = up[k] * up[k] * (3 - 2 * up[k]); walls[k].scale.y = Math.max(e, 0.001); walls[k].visible = e > 0.004; }
    wallUp.value.set(up.A, up.B, up.C, up.D); return moving;
  };
  return { room, live, updateWalls, taps, lamps, items, walls, dims, openings, sunWall, sunAz };
}
