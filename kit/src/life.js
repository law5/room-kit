// 暮らしの気配：レコードコーナー、湯気、風でめくれるページ、額縁、窓ガラスの雨粒
import * as THREE from 'three';
import { rng, clamp, lerp, smooth, canvasTex, mesh, box, rod, tube, group, bake } from './util.js';
import { M, contact, smallPlant } from './furniture.js';
import { sky, GN } from './shared.js';

const std = (color, roughness = 0.6, metalness = 0, extra = {}) => new THREE.MeshStandardMaterial({ color, roughness, metalness, ...extra });

/* ---------- レコードコーナー（正面=+z） ---------- */
export function recordCorner(live) {
  const g = new THREE.Group(), w = 1.3, d = 0.42, y0 = 0.14, h = 0.42, top = y0 + h;
  const cab = new THREE.Group();
  cab.add(box(w, 0.03, d, M.oak, 0, top, 0, { grain: 'x' }), box(w, 0.03, d, M.oak, 0, y0, 0, { grain: 'x' }), box(w - 0.02, h - 0.02, 0.018, M.oak, 0, y0 + h / 2, -d / 2 + 0.012, { grain: 'x' }));
  for (const x of [-w / 2 + 0.015, -0.21, 0.21, w / 2 - 0.015]) cab.add(box(0.026, h - 0.02, d - 0.02, M.oak, x, y0 + h / 2, 0, { grain: 'y' }));
  for (const x of [-1, 1]) for (const z of [-1, 1]) cab.add(rod([x * (w / 2 - 0.12), y0, z * 0.13], [x * (w / 2 - 0.07), 0, z * 0.17], 0.017, M.walnut, 0.011));
  // 並んだレコード
  const r = rng(61), pal = [0x36556b, 0xb9573e, 0xe6dcc6, 0x2b2b2e, 0x7f927a, 0xd3a04e, 0x8c8a86, 0x5b3b36, 0xcfc3ae, 0x486a7c], mats = pal.map(c => std(c, 0.8));
  for (const [a, b] of [[-0.62, -0.235], [-0.195, 0.13], [0.24, 0.6]]) for (let x = a + 0.012; x < b;) { const t = 0.006 + r() * 0.005, s = box(t, 0.312, 0.312, mats[(r() * pal.length) | 0], x, y0 + 0.172, 0.02 + (r() - 0.5) * 0.02, { r: 0 }); s.rotation.z = -0.02 - r() * 0.03; cab.add(s); x += t + 0.0025; }
  // スピーカー
  for (const x of [-0.53, 0.53]) {
    cab.add(box(0.17, 0.27, 0.2, M.walnut, x, top + 0.15, 0, { grain: 'y', r: 0.01 }), box(0.15, 0.25, 0.006, M.blackSoft, x, top + 0.15, 0.1, { r: 0.002 }));
    for (const [y, q] of [[0.105, 0.052], [0.215, 0.022]]) { const c = mesh(new THREE.TorusGeometry(q, 0.007, 10, 32), M.stone, x, top + y, 0.105), e = mesh(new THREE.SphereGeometry(q * 0.9, 24, 12, 0, 6.3, 0, 1.1).rotateX(Math.PI / 2).scale(1, 1, 0.35), M.blackSoft, x, top + y, 0.096); cab.add(c, e); }
  }
  // ジャケット
  const art = canvasTex(256, 256, (c, s) => {
    c.fillStyle = '#efe5d2'; c.fillRect(0, 0, s, s); c.fillStyle = '#d98d5f'; c.beginPath(); c.arc(178, 84, 40, 0, 7); c.fill();
    c.fillStyle = '#3f8fd6'; c.beginPath(); c.moveTo(62, 216); c.bezierCurveTo(50, 90, 84, 66, 114, 66); c.bezierCurveTo(146, 66, 178, 92, 166, 216); c.fill();
    c.fillStyle = '#f4e8d0'; c.beginPath(); c.ellipse(114, 118, 31, 27, 0, 0, 7); c.fill(); c.fillStyle = '#2a2a2e'; for (const x of [103, 126]) { c.beginPath(); c.arc(x, 116, 3.6, 0, 7); c.fill(); }
    c.fillStyle = '#7f927a'; c.fillRect(0, 214, s, 42);
  }, { repeat: false });
  const jk = group(box(0.3, 0.3, 0.006, M.paper, 0, 0.15, 0, { r: 0 }), mesh(new THREE.PlaneGeometry(0.298, 0.298), std(0xffffff, 0.75, 0, { map: art }), 0, 0.15, 0.0036)); jk.position.set(0.28, top + 0.016, -0.1); jk.rotation.x = -0.22; cab.add(jk);
  g.add(bake(cab), contact(w, d, 0.5));

  // ターンテーブル
  const px = -0.13, base = box(0.46, 0.06, 0.35, M.walnut, px, top + 0.055, 0, { grain: 'x', r: 0.012 }); g.add(base);
  for (const x of [-1, 1]) for (const z of [-1, 1]) g.add(mesh(new THREE.CylinderGeometry(0.018, 0.02, 0.014, 16), M.black, px + x * 0.19, top + 0.022, z * 0.13));
  const label = canvasTex(512, 512, (c, s) => {
    const m = s / 2; c.fillStyle = '#161618'; c.fillRect(0, 0, s, s);
    for (let q = 88; q < 250; q += 1.6) { c.strokeStyle = `rgba(255,255,255,${0.028 + 0.05 * Math.abs(Math.sin(q * 1.3)) * (q % 37 < 2 ? 2.4 : 1)})`; c.lineWidth = 0.8; c.beginPath(); c.arc(m, m, q, 0, 7); c.stroke(); }
    c.fillStyle = '#d2784f'; c.beginPath(); c.arc(m, m, 82, 0, 7); c.fill(); c.fillStyle = '#f1e4cc'; c.beginPath(); c.arc(m, m, 82, -0.6, 0.6); c.fill(); c.beginPath(); c.arc(m, m, 36, 0, 7); c.fill(); c.fillStyle = '#7a4431'; c.fillRect(m - 62, m - 8, 22, 5); c.fillRect(m - 62, m + 3, 14, 5); c.fillStyle = '#222'; c.beginPath(); c.arc(m, m, 6, 0, 7); c.fill();
  }, { repeat: false });
  const plat = group(mesh(new THREE.CylinderGeometry(0.142, 0.146, 0.02, 56), M.silver, 0, 0, 0), mesh(new THREE.CylinderGeometry(0.15, 0.15, 0.004, 64), M.black, 0, 0.013, 0), mesh(new THREE.CircleGeometry(0.1495, 64).rotateX(-Math.PI / 2), std(0xffffff, 0.34, 0, { map: label }), 0, 0.0156, 0), mesh(new THREE.CylinderGeometry(0.0035, 0.0035, 0.016, 10), M.chrome, 0, 0.02, 0));
  plat.position.set(px - 0.045, top + 0.096, 0.005); plat.userData.live = 1; g.add(plat);
  const arm = new THREE.Group(); arm.position.set(px + 0.165, top + 0.087, -0.105); arm.userData.live = 1; g.add(mesh(new THREE.CylinderGeometry(0.028, 0.03, 0.022, 26), M.black, px + 0.165, top + 0.093, -0.105), arm);
  const tip = new THREE.Group(); tip.position.y = 0.034; arm.add(tip, rod([0, 0, 0], [0, 0.04, 0], 0.009, M.chrome));
  tip.add(tube([[0, 0, -0.045], [0, 0, 0.0], [0, 0, 0.13], [-0.012, 0, 0.185], [-0.03, -0.004, 0.215]], 0.0042, M.chrome, 24), rod([0, 0, -0.062], [0, 0, -0.03], 0.0125, M.stone), box(0.018, 0.01, 0.034, M.black, -0.036, -0.008, 0.226, { r: 0.003 }));
  g.add(mesh(new THREE.CylinderGeometry(0.014, 0.014, 0.012, 20), M.chrome, px + 0.19, top + 0.092, 0.135)); const led = std(0x3a1d14, 0.4, 0, { emissive: 0xff8a4a, emissiveIntensity: 0 }); g.add(mesh(new THREE.SphereGeometry(0.005, 10, 8), led, px + 0.155, top + 0.088, 0.14, { cast: false }));
  const pl = smallPlant(77); pl.position.set(0.53, top + 0.285, 0); pl.scale.setScalar(1.15); g.add(bake(pl));

  // ♪ が、ふわっと浮かぶ
  const nt = canvasTex(64, 64, c => { c.clearRect(0, 0, 64, 64); c.fillStyle = c.strokeStyle = '#fff'; c.beginPath(); c.ellipse(24, 47, 11, 8, -0.35, 0, 7); c.fill(); c.lineWidth = 4.5; c.beginPath(); c.moveTo(33, 45); c.lineTo(33, 11); c.stroke(); c.beginPath(); c.moveTo(33, 9); c.quadraticCurveTo(38, 24, 50, 25); c.quadraticCurveTo(53, 33, 47, 41); c.quadraticCurveTo(49, 29, 33, 25); c.fill(); }, { repeat: false });
  const notes = [0, 1, 2].map(i => { const s = new THREE.Sprite(new THREE.SpriteMaterial({ map: nt, color: [0xd2784f, 0x6f8d6b, 0x4f8fc8][i], transparent: true, depthWrite: false, opacity: 0 })); s.userData.live = 1; g.add(s); return s; });

  let on = true, k = 1, a = 0, last = null; // k: 針が下りて回っている度合い
  live.push(t => {
    const dt = last === null ? 0 : clamp(t - last, 0, 0.1); last = t; k = clamp(k + (on ? dt : -dt) / 1.9);
    const swing = smooth(0, 0.55, k), low = smooth(0.6, 0.85, k), sp = smooth(0.3, 1, k);
    a -= dt * 3.49 * sp; plat.rotation.y = a - (dt === 0 ? t * 3.49 : 0) * sp; arm.rotation.y = lerp(0.12, -0.47 - 0.05 * (0.5 - 0.5 * Math.cos(t * 0.02)), swing); tip.rotation.x = lerp(-0.1, -0.012 + 0.003 * Math.sin(t * 3.49), low) * -1 - 0.0; led.emissiveIntensity = 2.2 * sp;
    notes.forEach((s, i) => { const u = (t * 0.17 + i / 3) % 1, e = sp * smooth(0, 0.2, u) * (1 - smooth(0.55, 1, u)); s.material.opacity = e * 0.85; s.visible = e > 0.01; s.position.set(px + Math.sin(u * 5 + i * 2.1) * 0.12 + (i - 1) * 0.14, top + 0.24 + u * 0.62, 0.05); s.scale.setScalar(0.085 + 0.03 * u); s.material.rotation = Math.sin(t * 1.1 + i * 2) * 0.2; });
  });
  return { g, toggle: () => (on = !on), get playing() { return on; }, at: [px, top + 0.12, 0] };
}

/* ---------- 湯気 ---------- */
export const steamU = { uT: sky.uT, uSA: { value: 0.3 }, uSC: { value: new THREE.Color(1, 1, 1) } };
export function steam(seed, w = 0.13, h = 0.3) {
  const m = new THREE.Mesh(new THREE.PlaneGeometry(w, h, 1, 1).translate(0, h / 2, 0), new THREE.ShaderMaterial({
    uniforms: { ...steamU, uS: { value: seed } }, transparent: true, depthWrite: false,
    vertexShader: `varying vec2 v; void main(){ v=uv; vec4 c=modelViewMatrix*vec4(0.,position.y,0.,1.); c.x+=position.x; gl_Position=projectionMatrix*c; }`,
    fragmentShader: `varying vec2 v; uniform float uT,uS,uSA; uniform vec3 uSC; ${GN}
      void main(){ float y=v.y, t=uT*.42+uS*9.; float bend=(vn(vec2(y*2.1-t,uS))-.5)*.75*y; float x=(v.x-.5-bend)*2.;
        float wd=mix(.2,.72,y); float w1=exp(-pow((x-.22*sin(y*7.-t*2.3+uS))/(wd*.36),2.)), w2=exp(-pow((x+.26*sin(y*5.3-t*1.9+2.))/(wd*.3),2.))*.7;
        float n=.45+.75*vn(vec2(x*2.4+uS,y*4.6-t*2.1)); float a=(w1+w2)*n*smoothstep(0.,.1,y)*pow(1.-y,1.35)*smoothstep(1.,.7,abs(v.x-.5)*2.);
        gl_FragColor=vec4(uSC,clamp(a*uSA,0.,.8)); }`,
  }));
  m.renderOrder = 4; m.userData.live = 1; return m;
}

/* ---------- 風でめくれるページ ---------- */
export function turningPage(live, tex) {
  const N = 14, L = 0.146, W = 0.205, geo = new THREE.PlaneGeometry(1, 1, N, 1), p = geo.attributes.position;
  const m = mesh(geo, std(0xffffff, 0.9, 0, { map: tex, side: THREE.DoubleSide }), 0, 0.012, 0); m.userData.live = 1; m.frustumCulled = false;
  let start = -99, now = 0, base = 0;
  const pose = (th, curl, flut) => {
    let x = 0, y = 0; for (let i = 0; i <= N; i++) { const u = i / N, a = th + curl * (u - 0.35) + flut * u * u; if (i) { x += Math.cos(a) * L / N; y += Math.sin(a) * L / N; } p.setXYZ(i, x, Math.max(y, 0.004), -W / 2); p.setXYZ(i + N + 1, x, Math.max(y, 0.004), W / 2); }
    p.needsUpdate = true; geo.computeVertexNormals();
  };
  live.push(t => {
    now = t; const cyc = 13, auto = ((t + 6) % cyc); let u = clamp((t - start) / 1.5); if (t - start > 3) u = clamp((auto - 9) / 1.7); // 13秒に1回、風でふわり
    const e = u * u * (3 - 2 * u), wind = Math.max(0, Math.sin(t * 0.48)) * (0.5 + 0.5 * Math.sin(t * 5.1)) * 0.12;
    if (u > 0 && u < 1) pose(lerp(0.13, Math.PI - 0.13, e), -Math.sin(e * Math.PI) * 1.5, 0); else pose(u >= 1 ? Math.PI - 0.13 : 0.13, u >= 1 ? 0.25 : -0.25, (u >= 1 ? -1 : 1) * wind);
  });
  return { m, flip: () => { if (now - start > 1.6) start = now; } };
}

/* ---------- 額縁（壁は -z） ---------- */
export function pictureFrame(tex) {
  const w = 0.4, h = 0.5, b = 0.028, g = new THREE.Group();
  for (const s of [-1, 1]) g.add(box(w, b, 0.03, M.pale, 0, s * (h - b) / 2, 0.015, { grain: 'x', r: 0.005 }), box(b, h, 0.03, M.pale, s * (w - b) / 2, 0, 0.015, { grain: 'y', r: 0.005 }));
  g.add(mesh(new THREE.PlaneGeometry(w - b, h - b), M.paper, 0, 0, 0.012), mesh(new THREE.PlaneGeometry(0.262, 0.36), std(0xffffff, 0.8, 0, { map: tex }), 0, 0, 0.0135));
  return g;
}

/* ---------- 窓ガラスを伝う雨粒 ---------- */
export const glassMat = new THREE.ShaderMaterial({
  uniforms: { uT: sky.uT, uRain: sky.uRain, uLo: { value: new THREE.Color() }, uHi: { value: new THREE.Color() } }, transparent: true, depthWrite: false,
  vertexShader: `varying vec2 vP; attribute vec2 sk; void main(){ vP=sk; gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.); }`,
  fragmentShader: `varying vec2 vP; uniform float uT,uRain; uniform vec3 uLo,uHi; ${GN}
    vec2 dropAt(vec2 d,float R){ float l=length(d)/max(R,1e-4); float m=smoothstep(1.,.78,l); float hi=smoothstep(.62,.0,length(d/max(R,1e-4)-vec2(-.28,.36))); float lo=smoothstep(.25,1.,l)*smoothstep(.5,-1.,d.y/max(R,1e-4)); return vec2(m, hi*1.1+lo*.55-.25*smoothstep(-.2,1.,d.y/max(R,1e-4))); }
    void main(){ if(uRain<.01) discard; vec2 A=vec2(0.);
      for(int i=0;i<2;i++){ float s=i==0?19.:34.; vec2 g=vP*s+float(i)*7.3, id=floor(g), f=fract(g)-.5; float r=h21(id), q=h21(id+5.3); float life=fract(q+uT*(.02+.05*r));
        float R=(.08+.26*r*r)*smoothstep(0.,.12,life)*smoothstep(1.,.86,life)*step(.38,r); vec2 o=(vec2(h21(id+2.2),h21(id+8.8))-.5)*.4; vec2 k=dropAt(f-o,R); A=mix(A,k,step(A.x,k.x)); }
      for(int i=0;i<2;i++){ float cw=i==0?.115:.082; float X=vP.x/cw+float(i)*.5, id=floor(X), r=h21(vec2(id,3.+float(i)*4.)), len=3.1+r*2.; float tt=uT*(.11+.2*r)+r*31.; tt+=.35*sin(tt*2.1)*.4;
        float yd=len-mod(tt,len)-.15; float xo=.5+.26*sin(vP.y*5.+r*30.)*.7+.06*sin(vP.y*17.+r*9.); vec2 d=vec2((fract(X)-xo)*cw,vP.y-yd);
        vec2 k=dropAt(vec2(d.x,d.y*(d.y>0.?.62:1.)),.0125+.006*r); float tr=smoothstep(.0042,.0012,abs(d.x))*step(0.,d.y)*smoothstep(.62,.0,d.y); k.x=max(k.x,tr*.42); if(tr>.01&&k.x<=tr*.42+.001) k.y=.55; A=mix(A,k,step(A.x,k.x)); }
      float mist=.05*vn(vP*7.); gl_FragColor=vec4(mix(uLo,uHi,clamp(A.y,0.,1.)),(A.x*.8+mist)*uRain);
      #include <colorspace_fragment>
    }`,
});
