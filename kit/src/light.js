// 光。朝・昼・夕方・夜の色、日差し、雨、つけ消しできる灯り、光の筋、ほこり
import * as THREE from 'three';
import { rng, clamp, lerp, smooth, fbm, pixelTex } from './util.js';
import { sky } from './shared.js';
import { steamU, glassMat } from './life.js';

const C = h => new THREE.Color(h);
// 見本の淡さに寄せた色の仕上げ：彩度を少し落とし、明るい側をなだらかに丸める
THREE.ShaderChunk.tonemapping_pars_fragment = THREE.ShaderChunk.tonemapping_pars_fragment.replace('vec3 CustomToneMapping( vec3 color ) { return color; }',
  `vec3 CustomToneMapping( vec3 color ) { color *= toneMappingExposure; float l = dot(color, vec3(.2126,.7152,.0722)); color = max(mix(vec3(l), color, .84), 0.) + .0035;
    vec3 k = .62 + .38 * (1. - exp(-(color - .62) / .38)); return mix(color, k, step(.62, color)); }`);

export const TIMES = {
  asa:  { bg: 0xece5db, sun: 0xffe0bd, sunI: 2.5, el: 38, hs: 0xe6e8ec, hg: 0xc9b7a2, hI: 1.75, env: 0.34, lamp: 0.62, top: 0xa9c0d0, mid: 0xc6d1d7, bot: 0xdfd8cf, cloud: 0xf3efe9, ca: 0.85, night: 0, shaft: 0.045, dap: 0.55, ground: 0.13, exp: 1.0 },
  hiru: { bg: 0xf9f6f1, sun: 0xfff2e0, sunI: 3.0, el: 43, hs: 0xf6f6f6, hg: 0xd2c2ae, hI: 2.2, env: 0.42, lamp: 0.5, top: 0x8fbde6, mid: 0xb2d3ee, bot: 0xd6e4ed, cloud: 0xffffff, ca: 0.95, night: 0, shaft: 0.036, dap: 0.5, ground: 0.11, exp: 1.0 },
  yuu:  { bg: 0xdfc3ab, sun: 0xffb27f, sunI: 2.7, el: 32, hs: 0xbdb2b8, hg: 0xb08d74, hI: 1.32, env: 0.26, lamp: 1.6, top: 0x8a80a6, mid: 0xb39ba3, bot: 0xe3b596, cloud: 0xe0c5bd, ca: 0.75, night: 0, shaft: 0.034, dap: 0.5, ground: 0.16, exp: 1.0 },
  yoru: { bg: 0x20232a, sun: 0xa9b3dc, sunI: 0.75, el: 43, hs: 0x9a968f, hg: 0x7a6450, hI: 0.78, env: 0.16, lamp: 2.7, top: 0x3a3f60, mid: 0x4a4f74, bot: 0x5f6086, cloud: 0x6a6c92, ca: 0.5, night: 1, shaft: 0.018, dap: 0.35, ground: 0.0, exp: 1.0 },
};
const COLS = ['bg', 'sun', 'hs', 'hg', 'top', 'mid', 'bot', 'cloud'];

// R=ぼけた光の粒, G=葉の濃さのむら（どちらも継ぎ目なし）
function komorebiTex() {
  const n = 8, r = rng(21), P = Array.from({ length: n * n }, () => [r(), r(), 0.42 + r() * 0.5, r() > 0.22 ? 1 : 0]);
  return pixelTex(256, 256, (u, v, o) => {
    const x = u * n, y = v * n, xi = Math.floor(x), yi = Math.floor(y); let s = 0;
    for (let j = -1; j <= 1; j++) for (let i = -1; i <= 1; i++) { const p = P[((yi + j + n) % n) * n + (xi + i + n) % n]; s += p[3] * (1 - smooth(0.1, p[2], Math.hypot(xi + i + p[0] - x, yi + j + p[1] - y))); }
    o[0] = Math.min(s, 1) * 255; o[1] = fbm(u * 5, v * 5, 2, 5, 4) * 255; o[2] = 0;
  }, { srgb: false });
}

export function buildLight(scene, renderer, { mobile, room, times = {} }) {
  const { dims: { W, D }, openings, sunWall, sunAz } = room, reach = Math.hypot(W, D) / 2 + 1.04; // 日差しの方角は固定。部屋を回しても光源は動かない
  const parse = p => { const o = { ...p }; for (const k of COLS) o[k] = C(p[k]); return o; };
  const P = Object.fromEntries(Object.entries(TIMES).map(([k, v]) => [k, parse({ ...v, ...times[k] })]));
  let cur = parse({ ...TIMES.hiru, ...times.hiru }), from = null, to = P.hiru, mix = 1;

  const hemi = new THREE.HemisphereLight(); scene.add(hemi);
  const sun = new THREE.DirectionalLight(); sun.castShadow = true; scene.add(sun, sun.target); sun.target.position.set(0, 0.7, 0);
  const sc = sun.shadow.camera; sc.left = sc.bottom = -reach; sc.right = sc.top = reach; sc.near = 2; sc.far = 24; sun.shadow.mapSize.setScalar(mobile ? 2048 : 3072); sun.shadow.radius = 4; sun.shadow.bias = -0.0004; sun.shadow.normalBias = 0.022;

  // 金属の映り込み用の、ごく簡単な環境
  { const s = new THREE.Scene(), bx = new THREE.Mesh(new THREE.BoxGeometry(10, 6, 10), new THREE.MeshBasicMaterial({ color: 0x9a938a, side: THREE.BackSide })); s.add(bx);
    for (const [x, y, z, w, h, c] of [[0, 1, -4.8, 3, 3.4, 0xffffff], [4.8, 1, 0, 3, 3, 0xe9eef7], [0, -2.9, 0, 9, 9, 0x8a6544]]) { const m = new THREE.Mesh(new THREE.PlaneGeometry(w, h), new THREE.MeshBasicMaterial({ color: c, side: THREE.DoubleSide })); m.position.set(x, y, z); m.lookAt(0, y === -2.9 ? 9 : y, 0); s.add(m); }
    const pm = new THREE.PMREMGenerator(renderer); scene.environment = pm.fromScene(s, 0.05).texture; pm.dispose(); }

  // 外の地面（影だけ受ける）
  const gm = new THREE.ShadowMaterial({ color: 0x3a3036 }), ground = new THREE.Mesh(new THREE.PlaneGeometry(40, 40), gm); ground.rotation.x = -Math.PI / 2; ground.position.y = -0.2; ground.receiveShadow = true; scene.add(ground);

  // 灯り：家具（catalog.js の lamp）から集めたもの
  const lamps = room.lamps.map(({ at, i, d, c, m, lo, hi, tap }, k) => { const l = new THREE.PointLight(c, i, d, 1.7); l.position.set(...at); l.userData = { i, ph: k * 1.7, mat: m, lo, hi, tap, on: 1, v: 1 }; scene.add(l); return l; });

  // 木漏れ日：太陽から見た平面に、輪郭のぼけた光の粒をゆっくり揺らして重ねる
  const dap = { uSR: { value: new THREE.Vector3() }, uSU: { value: new THREE.Vector3() }, uDT: { value: 0 }, uDA: { value: 0.5 }, uRain: sky.uRain, uCW: { value: new THREE.Matrix4() }, tDap: { value: komorebiTex() } };
  const lightsChunk = THREE.ShaderChunk.lights_fragment_begin.replace('getDirectionalLightInfo( directionalLight, directLight );', 'getDirectionalLightInfo( directionalLight, directLight ); directLight.color *= komorebi();');
  const done = new Set();
  scene.traverse(o => { for (const m of [o.material].flat()) {
    if (!m?.isMeshStandardMaterial || done.has(m)) continue; done.add(m);
    const prev = m.onBeforeCompile, key = m.customProgramCacheKey();
    m.onBeforeCompile = (sh, r) => { prev.call(m, sh, r); Object.assign(sh.uniforms, dap);
      sh.fragmentShader = sh.fragmentShader.replace('#include <common>', `#include <common>
        uniform vec3 uSR,uSU; uniform float uDT,uDA,uRain;
        uniform sampler2D tDap; uniform mat4 uCW;`)
        .replace('#include <lights_pars_begin>', `#include <lights_pars_begin>
        float komorebi(){ vec3 w=(uCW*vec4(-vViewPosition,1.)).xyz; vec2 p=vec2(dot(w,uSR),dot(w,uSU));
          vec2 a=vec2(sin(uDT*.31+p.y*.8),cos(uDT*.24+p.x*.7))*.07, b=vec2(cos(uDT*.43+p.y*1.1),sin(uDT*.37+p.x))*.06;
          float leaf=smoothstep(.36,.66,texture2D(tDap,p*.13+vec2(.31,uDT*.0016)).g);
          float s=max(texture2D(tDap,(p+a)*.42).r,texture2D(tDap,(p.yx+b)*.71+.37).r*.75);
          if(uRain>.01){ vec2 q=vec2(p.x*1.15+sin(p.y*2.6+uDT*.3)*.05,p.y*.3+uDT*.055); float r1=texture2D(tDap,q).r, r2=texture2D(tDap,vec2(p.x*2.1+.4+sin(p.y*4.)*.03,p.y*.5+uDT*.12)).r; s=mix(s,smoothstep(.25,1.1,r1*.75+r2*.55),uRain); leaf=mix(leaf,1.,uRain); }
          return 1.-uDA*leaf*(1.-s); }`)
        .replace('#include <lights_fragment_begin>', lightsChunk); };
    m.customProgramCacheKey = () => key + '|komorebi';
  } });

  // 窓から伸びる光の筋
  const sh = { uDir: { value: new THREE.Vector3() }, uCol: { value: new THREE.Color() }, uT: { value: 0 } }, shafts = [];
  for (const o of openings) {
    if (o.wall !== sunWall) continue;
    const n = 9, pos = [], a = [], idx = [], low = o.door ? 0.55 : 0;
    for (let i = 0; i < n; i++) { const s = (i + 0.5) / n; for (const v of [0, 1]) for (const t of [0, 1]) { const q = o.c + (s - 0.5) * (o.w - 0.12), y = lerp(o.y0 + low, o.y1, v); sunWall === 'B' ? pos.push(q, y, -D / 2) : pos.push(-W / 2, y, q); a.push(s, v, t); } const k = i * 4; idx.push(k, k + 1, k + 3, k, k + 3, k + 2); }
    const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); g.setAttribute('a', new THREE.Float32BufferAttribute(a, 3)); g.setIndex(idx);
    const uA = { value: 0 }, m = new THREE.Mesh(g, new THREE.ShaderMaterial({
      uniforms: { ...sh, uA }, transparent: true, depthWrite: false, side: THREE.DoubleSide, blending: THREE.AdditiveBlending,
      vertexShader: `attribute vec3 a; uniform vec3 uDir; varying vec3 vA; void main(){ vA=a; float k=min(position.y/max(-uDir.y,.15),4.2); gl_Position=projectionMatrix*viewMatrix*vec4(position+uDir*k*a.z,1.); }`,
      fragmentShader: `varying vec3 vA; uniform vec3 uCol; uniform float uA,uT; void main(){ float e=smoothstep(0.,.16,vA.y)*smoothstep(1.,.84,vA.y); float g=.62+.38*sin(uT*.35+vA.x*9.+sin(uT*.21+vA.y*5.)*1.6); float bars=.72+.28*smoothstep(.0,.05,abs(fract(vA.y*4.)-.0)); gl_FragColor=vec4(uCol,uA*e*g*bars*smoothstep(.0,.3,vA.z)*pow(1.-vA.z,1.1)*1.5); }`,
    })); m.frustumCulled = false; m.renderOrder = 5; scene.add(m); shafts.push({ m, uA, n: sunWall === 'B' ? new THREE.Vector3(0, 0, 1) : new THREE.Vector3(1, 0, 0) });
  }

  // 光の中をただよう、ごく小さなほこり
  const nd = 130, dp = new Float32Array(nd * 3), ds = new Float32Array(nd), dr = rng(8); for (let i = 0; i < nd; i++) { dp.set([(-2.6 + dr() * 5) * W / 6.2, 0.25 + dr() * 2.1, (-2.1 + dr() * 3.2) * D / 4.6], i * 3); ds[i] = dr(); }
  const dg = new THREE.BufferGeometry(); dg.setAttribute('position', new THREE.BufferAttribute(dp, 3)); dg.setAttribute('s', new THREE.BufferAttribute(ds, 1));
  const du = { uT: sh.uT, uCol: sh.uCol, uA: { value: 0 }, uPx: { value: 1 } }, dust = new THREE.Points(dg, new THREE.ShaderMaterial({
    uniforms: du, transparent: true, depthWrite: false, blending: THREE.AdditiveBlending,
    vertexShader: `attribute float s; uniform float uT,uPx; varying float v; void main(){ vec3 p=position; p.x+=sin(uT*.11+s*40.)*.35; p.y+=sin(uT*.09+s*70.)*.28; p.z+=cos(uT*.07+s*90.)*.3; v=.5+.5*sin(uT*(.35+s*.5)+s*60.); vec4 q=viewMatrix*vec4(p,1.); gl_PointSize=max(uPx*(.0035+s*.0045)/-q.z,1.4); gl_Position=projectionMatrix*q; }`,
    fragmentShader: `varying float v; uniform vec3 uCol; uniform float uA; void main(){ float d=length(gl_PointCoord-.5); gl_FragColor=vec4(uCol,uA*v*v*smoothstep(.5,.05,d)); }`,
  })); dust.frustumCulled = false; dust.renderOrder = 6; scene.add(dust);

  const dir = new THREE.Vector3(), A = sunAz, vis = {}, tmp = new THREE.Color(); for (const c of COLS) vis[c] = new THREE.Color(); scene.background = vis.bg;
  // 雨の色：明るさを保ったまま、しっとりした青灰色へ
  const wet = (k, r, dim, amt) => { const c = cur[k], l = (c.r * 0.2126 + c.g * 0.7152 + c.b * 0.0722) * dim; vis[k].copy(c).lerp(tmp.setRGB(l * 0.9, l * 0.985, l * 1.1), r * amt); };
  let rain = 0, rainTo = 0;
  return {
    sun, lamps,
    setTime(k, instant) { from = { ...cur }; for (const c of COLS) from[c] = cur[c].clone(); to = P[k]; mix = instant ? 0.9999 : 0; },
    setRain(on, instant) { rainTo = on ? 1 : 0; if (instant) rain = rainTo; },
    update(t, dt, pxScale, camera) {
      if (mix < 1) { mix = Math.min(1, mix + dt / 2.4); const e = mix * mix * (3 - 2 * mix); for (const k in to) COLS.includes(k) ? cur[k].lerpColors(from[k], to[k], e) : (cur[k] = lerp(from[k], to[k], e)); }
      rain = dt === Infinity ? rainTo : clamp(rain + Math.sign(rainTo - rain) * Math.min(dt / 2.6, Math.abs(rainTo - rain))); const R = rain * rain * (3 - 2 * rain), nt = cur.night;
      wet('bg', R, 0.66, 0.85); wet('sun', R, 0.95, 0.85); wet('hs', R, 0.94, 0.75); wet('hg', R, 0.85, 0.35); wet('top', R, 0.72, 0.85); wet('mid', R, 0.74, 0.85); wet('bot', R, 0.78, 0.85); wet('cloud', R, 0.7, 0.85);
      const E = cur.el * Math.PI / 180; dir.set(Math.sin(A) * Math.cos(E), Math.sin(E), Math.cos(A) * Math.cos(E)); sun.position.copy(sun.target.position).addScaledVector(dir, 12);
      const cloud = 1 - 0.13 * (1 - nt) * (0.5 + 0.5 * Math.sin(t * 0.23) * Math.sin(t * 0.11 + 1)); // 雲がよぎるような明るさのゆらぎ
      sun.color.copy(vis.sun); sun.intensity = cur.sunI * cloud * lerp(1, lerp(0.34, 0.7, nt), R); hemi.color.copy(vis.hs); hemi.groundColor.copy(vis.hg); hemi.intensity = cur.hI * lerp(1, 0.74, R); scene.environmentIntensity = cur.env * lerp(1, 0.8, R);
      gm.opacity = cur.ground * (1 - 0.65 * R); renderer.toneMappingExposure = cur.exp;
      dap.uSR.value.set(Math.cos(A), 0, -Math.sin(A)); dap.uSU.value.crossVectors(dir, dap.uSR.value); dap.uDT.value = t; if (camera) dap.uCW.value.copy(camera.matrixWorld); dap.uDA.value = lerp(cur.dap, 0.85, R);
      const lampK = cur.lamp * lerp(1, lerp(1.9, 1.05, clamp((cur.lamp - 0.5) / 1.6)), R), g = clamp((lampK - 0.4) / 2.2);
      for (const l of lamps) { const u = l.userData; u.v = dt === Infinity ? u.on : u.v + (u.on - u.v) * (1 - Math.exp(-dt * 7)); l.intensity = u.i * lampK * u.v * (1 + 0.035 * Math.sin(t * 0.8 + u.ph) + 0.015 * Math.sin(t * 2.7 + u.ph * 2)); u.mat.emissiveIntensity = lerp(u.lo, u.hi, g) * u.v; }
      sky.uTop.value.copy(vis.top); sky.uMid.value.copy(vis.mid); sky.uBot.value.copy(vis.bot); sky.uCloud.value.copy(vis.cloud); sky.uCA.value = lerp(cur.ca, 0.9, R); sky.uNight.value = nt * (1 - R); sky.uRain.value = R;
      glassMat.uniforms.uLo.value.copy(vis.top).multiplyScalar(0.5); glassMat.uniforms.uHi.value.copy(vis.bot).lerp(tmp.setRGB(1, 1, 1), 0.55 - 0.3 * nt);
      steamU.uSA.value = lerp(0.4, 0.3, nt); steamU.uSC.value.setRGB(1, 0.985, 0.96).multiplyScalar(lerp(1, 0.8, nt));
      sh.uDir.value.copy(dir).negate(); sh.uCol.value.copy(vis.sun); sh.uT.value = t;
      for (const s of shafts) s.uA.value = cur.shaft * cloud * clamp(sh.uDir.value.dot(s.n) * 2.2) * (1 - 0.6 * R);
      du.uA.value = lerp(0.34, 0.2, nt) * (1 - 0.6 * R); du.uPx.value = pxScale;
    },
  };
}
