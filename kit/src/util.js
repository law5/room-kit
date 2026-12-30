// 乱数・ノイズ・手続きテクスチャ・有機形状メッシャー・静的メッシュの結合
import * as THREE from 'three';
import { RoundedBoxGeometry } from 'three/addons/geometries/RoundedBoxGeometry.js';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';

/* ---------- 乱数とノイズ ---------- */
export function rng(seed = 1) {
  let a = seed >>> 0;
  return () => {
    a = (a + 0x6d2b79f5) >>> 0;
    let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}
const hash = (x, y, z = 0) => {
  let h = Math.imul(x, 374761393) ^ Math.imul(y, 668265263) ^ Math.imul(z, 2147483647);
  h = Math.imul(h ^ (h >>> 13), 1274126177);
  return ((h ^ (h >>> 16)) >>> 0) / 4294967296;
};
const fade = t => t * t * (3 - 2 * t);
const mod = (n, m) => ((n % m) + m) % m;
export const clamp = (x, a = 0, b = 1) => Math.min(b, Math.max(a, x));
export const lerp = (a, b, t) => a + (b - a) * t;
export const smooth = (a, b, x) => fade(clamp((x - a) / (b - a)));

// px, py: タイル周期（0なら非周期）
export function noise2(x, y, px = 0, py = 0, s = 0) {
  const xi = Math.floor(x), yi = Math.floor(y), u = fade(x - xi), v = fade(y - yi);
  const X = i => (px ? mod(i, px) : i), Y = i => (py ? mod(i, py) : i);
  return lerp(
    lerp(hash(X(xi), Y(yi), s), hash(X(xi + 1), Y(yi), s), u),
    lerp(hash(X(xi), Y(yi + 1), s), hash(X(xi + 1), Y(yi + 1), s), u), v);
}
export function fbm(x, y, oct, p = 0, s = 0) {
  let a = 0.5, f = 1, r = 0, n = 0;
  for (let i = 0; i < oct; i++) { r += a * noise2(x * f, y * f, p * f, p * f, s + i); n += a; a *= 0.5; f *= 2; }
  return r / n;
}
export function noise3(x, y, z, s = 0) {
  const zi = Math.floor(z), w = fade(z - zi);
  return lerp(noise2(x, y, 0, 0, s + zi * 57), noise2(x, y, 0, 0, s + (zi + 1) * 57), w);
}

/* ---------- キャンバステクスチャ ---------- */
export const maxAniso = { value: 4 };
export function canvasTex(w, h, draw, { srgb = true, repeat = true } = {}) {
  const c = document.createElement('canvas'); c.width = w; c.height = h;
  draw(c.getContext('2d'), w, h);
  const t = new THREE.CanvasTexture(c);
  if (srgb) t.colorSpace = THREE.SRGBColorSpace;
  if (repeat) t.wrapS = t.wrapT = THREE.RepeatWrapping;
  t.anisotropy = maxAniso.value;
  return t;
}
export function pixelTex(w, h, fn, opts) {
  return canvasTex(w, h, ctx => {
    const im = ctx.createImageData(w, h), d = im.data, o = [0, 0, 0];
    for (let y = 0, i = 0; y < h; y++) for (let x = 0; x < w; x++, i += 4) {
      fn(x / w, y / h, o); d[i] = o[0]; d[i + 1] = o[1]; d[i + 2] = o[2]; d[i + 3] = 255;
    }
    ctx.putImageData(im, 0, 0);
  }, opts);
}
export const hex = h => [(h >> 16) & 255, (h >> 8) & 255, h & 255];

// 木目：u方向に流れる。1枚で約1.2m相当
export function woodTex(light, dark, { seed = 1, size = 512, rings = 9, contrast = 1 } = {}) {
  const a = hex(light), b = hex(dark);
  return pixelTex(size, size, (u, v, o) => {
    const warp = fbm(u * 2, v * 4, 3, 2, seed) * 0.42 + fbm(u * 3, v * 8, 2, 1, seed + 9) * 0.05;
    let g = 0.5 + 0.5 * Math.sin((v + warp) * rings * 6.283);
    g = Math.pow(g, 1.8);
    const fine = noise2(u * 10, v * 150, 10, 150, seed + 3);
    const pore = noise2(u * 26, v * 240, 26, 240, seed + 5) > 0.83 ? 0.22 : 0;
    const t = clamp((g * 0.42 + fine * 0.34 + pore + fbm(u * 2, v * 2, 2, 2, seed + 7) * 0.22) * contrast);
    for (let k = 0; k < 3; k++) o[k] = lerp(a[k], b[k], t);
  });
}

// 羊毛ブークレ：もこもこの高さ（周期タイル）
export function boucleTex(size = 256, cells = 15, seed = 4) {
  const pts = [];
  for (let y = 0; y < cells; y++) for (let x = 0; x < cells; x++) pts.push([x + hash(x, y, seed), y + hash(x, y, seed + 1)]);
  return pixelTex(size, size, (u, v, o) => {
    const x = u * cells + (noise2(u * 40, v * 40, 40, 40, 2) - 0.5) * 0.6, y = v * cells + (noise2(u * 40, v * 40, 40, 40, 3) - 0.5) * 0.6;
    const xi = Math.floor(x), yi = Math.floor(y); let d1 = 9, d2 = 9;
    for (let j = -1; j <= 1; j++) for (let i = -1; i <= 1; i++) {
      const cx = mod(xi + i, cells), cy = mod(yi + j, cells), p = pts[cy * cells + cx];
      const dx = p[0] - cx + xi + i - x, dy = p[1] - cy + yi + j - y, d = Math.hypot(dx, dy);
      if (d < d1) { d2 = d1; d1 = d; } else if (d < d2) d2 = d;
    }
    const h = clamp(Math.sqrt(smooth(-0.12, 0.62, d2 - d1)) * 0.74 + noise2(u * 64, v * 64, 64, 64, 8) * 0.26);
    o[0] = o[1] = o[2] = h * 255;
  }, { srgb: false });
}
export function weaveTex(size = 256, n = 32) {
  return pixelTex(size, size, (u, v, o) => {
    const a = Math.sin(u * n * 6.283), b = Math.sin(v * n * 6.283);
    const over = Math.sin(u * n * 3.1416) * Math.sin(v * n * 3.1416) > 0 ? a : b;
    const slub = noise2(u * 6, v * 60, 6, 60, 1) * 0.5 + noise2(u * 60, v * 6, 60, 6, 2) * 0.5;
    o[0] = o[1] = o[2] = clamp(0.35 + over * 0.16 + slub * 0.4) * 255;
  }, { srgb: false });
}

/* ---------- 布マテリアル：UV不要の三方向投影で凹凸と陰りをつける ---------- */
export function fabricMat({ color = 0xffffff, tex, scale = 3, bump = 1, shade = 0.35, roughness = 0.95, vertexColors = false, side }) {
  const m = new THREE.MeshStandardMaterial({ color, roughness, metalness: 0, vertexColors });
  if (side !== undefined) m.side = side;
  m.onBeforeCompile = s => {
    s.uniforms.tTri = { value: tex }; s.uniforms.uTri = { value: new THREE.Vector3(scale, bump, shade) };
    s.vertexShader = s.vertexShader
      .replace('#include <common>', '#include <common>\nvarying vec3 vTp; varying vec3 vTn;')
      .replace('#include <begin_vertex>', '#include <begin_vertex>\nvTp = position; vTn = normal;');
    s.fragmentShader = s.fragmentShader
      .replace('#include <common>', `#include <common>
        varying vec3 vTp; varying vec3 vTn; uniform sampler2D tTri; uniform vec3 uTri;
        float triH(vec3 p, vec3 w){ p *= uTri.x;
          return texture2D(tTri,p.zy).r*w.x + texture2D(tTri,p.xz).r*w.y + texture2D(tTri,p.xy).r*w.z; }`)
      .replace('#include <map_fragment>', `#include <map_fragment>
        vec3 tw = pow(abs(normalize(vTn)), vec3(4.)); tw /= (tw.x+tw.y+tw.z);
        float th = triH(vTp, tw);
        diffuseColor.rgb *= mix(1. - uTri.z, 1.08, th);`)
      .replace('#include <normal_fragment_maps>', `#include <normal_fragment_maps>
        { vec3 dx = dFdx(vTp), dy = dFdy(vTp);
          vec2 dh = vec2(triH(vTp+dx,tw)-th, triH(vTp+dy,tw)-th) * uTri.y * .02;
          vec3 sx = dFdx(-vViewPosition), sy = dFdy(-vViewPosition);
          vec3 r1 = cross(sy, normal), r2 = cross(normal, sx);
          float det = dot(sx, r1);
          vec3 g = sign(det) * (dh.x*r1 + dh.y*r2);
          normal = normalize(abs(det)*normal - g); }`);
  };
  m.customProgramCacheKey = () => 'tri-fabric';
  m.userData.fabric = { color, tex, scale, bump, shade, roughness, vertexColors, side };
  return m;
}

/* ---------- 有機的な形：距離関数 → Surface Nets ---------- */
export const sd = {
  smin(a, b, k) { const h = Math.max(k - Math.abs(a - b), 0) / k; return Math.min(a, b) - h * h * k * 0.25; },
  smax(a, b, k) { return -sd.smin(-a, -b, k); },
  ell(x, y, z, rx, ry, rz) {
    const k0 = Math.hypot(x / rx, y / ry, z / rz), k1 = Math.hypot(x / rx / rx, y / ry / ry, z / rz / rz);
    return k1 < 1e-6 ? -Math.min(rx, ry, rz) : (k0 * (k0 - 1)) / k1;
  },
  cap(x, y, z, a, b, r1, r2 = r1) {
    const bx = b[0] - a[0], by = b[1] - a[1], bz = b[2] - a[2], px = x - a[0], py = y - a[1], pz = z - a[2];
    const h = clamp((px * bx + py * by + pz * bz) / (bx * bx + by * by + bz * bz));
    return Math.hypot(px - bx * h, py - by * h, pz - bz * h) - lerp(r1, r2, h);
  },
  box(x, y, z, bx, by, bz, r) {
    const qx = Math.abs(x) - bx + r, qy = Math.abs(y) - by + r, qz = Math.abs(z) - bz + r;
    return Math.hypot(Math.max(qx, 0), Math.max(qy, 0), Math.max(qz, 0)) + Math.min(Math.max(qx, qy, qz), 0) - r;
  },
};
export function sdfGeo(f, min, max, step, colorFn) {
  const n = [0, 1, 2].map(i => Math.ceil((max[i] - min[i]) / step) + 1), [nx, ny, nz] = n;
  const val = new Float32Array(nx * ny * nz), id = (i, j, k) => i + nx * (j + ny * k);
  for (let k = 0; k < nz; k++) for (let j = 0; j < ny; j++) for (let i = 0; i < nx; i++)
    val[id(i, j, k)] = f(min[0] + i * step, min[1] + j * step, min[2] + k * step);
  const cell = new Int32Array(nx * ny * nz).fill(-1), pos = [], nor = [], col = [], idx = [];
  const C = []; for (let i = 0; i < 8; i++) C.push([i & 1, (i >> 1) & 1, (i >> 2) & 1]);
  const E = []; for (let a = 0; a < 8; a++) for (const b of [1, 2, 4]) if (!(a & b)) E.push([a, a | b]);
  const e = step * 0.35, grad = (x, y, z) => {
    const g = [f(x + e, y, z) - f(x - e, y, z), f(x, y + e, z) - f(x, y - e, z), f(x, y, z + e) - f(x, y, z - e)];
    const l = Math.hypot(...g) || 1; return [g[0] / l, g[1] / l, g[2] / l, l / (2 * e)];
  };
  for (let k = 0; k < nz - 1; k++) for (let j = 0; j < ny - 1; j++) for (let i = 0; i < nx - 1; i++) {
    const v = C.map(c => val[id(i + c[0], j + c[1], k + c[2])]); let s = 0; for (const x of v) if (x < 0) s++;
    if (s === 0 || s === 8) continue;
    let px = 0, py = 0, pz = 0, m = 0;
    for (const [a, b] of E) if ((v[a] < 0) !== (v[b] < 0)) {
      const t = v[a] / (v[a] - v[b]);
      px += lerp(C[a][0], C[b][0], t); py += lerp(C[a][1], C[b][1], t); pz += lerp(C[a][2], C[b][2], t); m++;
    }
    let p = [min[0] + (i + px / m) * step, min[1] + (j + py / m) * step, min[2] + (k + pz / m) * step];
    let g = grad(...p); const d = clamp(f(...p) / Math.max(g[3], 0.4), -step * 0.5, step * 0.5);
    p = [p[0] - g[0] * d, p[1] - g[1] * d, p[2] - g[2] * d]; g = grad(...p);
    cell[id(i, j, k)] = pos.length / 3; pos.push(...p); nor.push(g[0], g[1], g[2]);
    if (colorFn) col.push(...colorFn(...p));
  }
  const st = [1, nx, nx * ny];
  for (let k = 1; k < nz - 1; k++) for (let j = 1; j < ny - 1; j++) for (let i = 1; i < nx - 1; i++) {
    const o = id(i, j, k), a = val[o] < 0;
    for (let ax = 0; ax < 3; ax++) {
      if (a === val[o + st[ax]] < 0) continue;
      const u = st[(ax + 1) % 3], w = st[(ax + 2) % 3];
      const q = [cell[o], cell[o - u], cell[o - u - w], cell[o - w]]; if (q.includes(-1)) continue;
      if (a) idx.push(q[0], q[1], q[2], q[0], q[2], q[3]); else idx.push(q[0], q[2], q[1], q[0], q[3], q[2]);
    }
  }
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
  g.setAttribute('normal', new THREE.Float32BufferAttribute(nor, 3));
  g.setAttribute('uv', new THREE.Float32BufferAttribute(new Float32Array(pos.length / 3 * 2), 2));
  if (colorFn) g.setAttribute('color', new THREE.Float32BufferAttribute(col, 3));
  g.setIndex(idx);
  return g;
}

/* ---------- 部材づくりの小道具 ---------- */
let uvShift = 0;
// 実寸基準のUV。grain = 木目が流れる軸
export function worldUV(g, grain = 'x', perMeter = 0.85) {
  const p = g.attributes.position, n = g.attributes.normal, uv = g.attributes.uv, ax = 'xyz'.indexOf(grain);
  uvShift = (uvShift + 0.377) % 1;
  for (let i = 0; i < p.count; i++) {
    const P = [p.getX(i), p.getY(i), p.getZ(i)], N = [Math.abs(n.getX(i)), Math.abs(n.getY(i)), Math.abs(n.getZ(i))];
    const m = N.indexOf(Math.max(...N)); let a = ax, b;
    if (m === ax) { a = (ax + 1) % 3; b = (ax + 2) % 3; } else b = 3 - m - ax;
    uv.setXY(i, P[a] * perMeter + uvShift, P[b] * perMeter + uvShift * 1.7);
  }
  return g;
}
export function mesh(geo, mat, x = 0, y = 0, z = 0, { cast = true, receive = true } = {}) {
  const m = new THREE.Mesh(geo, mat); m.position.set(x, y, z); m.castShadow = cast; m.receiveShadow = receive; return m;
}
export function box(w, h, d, mat, x = 0, y = 0, z = 0, { r = 0.008, grain, seg = 2 } = {}) {
  const rad = Math.min(r, w / 2.01, h / 2.01, d / 2.01);
  const g = rad > 0.002 ? new RoundedBoxGeometry(w, h, d, seg, rad) : new THREE.BoxGeometry(w, h, d);
  worldUV(g, grain || (w >= d && w >= h ? 'x' : d >= h ? 'z' : 'y'));
  return mesh(g, mat, x, y, z);
}
export function rod(a, b, r, mat, r2 = r, seg = 10) {
  const A = new THREE.Vector3(...a), B = new THREE.Vector3(...b), d = B.clone().sub(A);
  const m = mesh(new THREE.CylinderGeometry(r2, r, d.length(), seg), mat);
  m.position.copy(A).addScaledVector(d, 0.5);
  m.quaternion.setFromUnitVectors(new THREE.Vector3(0, 1, 0), d.normalize());
  return m;
}
export function tube(pts, r, mat, seg = 24, rs = 8) {
  return mesh(new THREE.TubeGeometry(new THREE.CatmullRomCurve3(pts.map(p => new THREE.Vector3(...p))), seg, r, rs), mat);
}
export function lathe(profile, mat, seg = 40) {
  return mesh(new THREE.LatheGeometry(new THREE.SplineCurve(profile.map(p => new THREE.Vector2(...p))).getPoints(profile.length * 6), seg), mat);
}
export function group(...c) { const g = new THREE.Group(); g.add(...c.flat()); return g; }

// 同じマテリアルの静止メッシュを1つにまとめ、描画回数を減らす（userData.live は除外）
export function bake(root) {
  root.updateMatrixWorld(true);
  const inv = root.matrixWorld.clone().invert(), sets = new Map(), gone = [];
  (function walk(o) {
    if (o.userData.live) return;
    if (o.isMesh && !o.isInstancedMesh && !Array.isArray(o.material)) {
      const attrs = Object.keys(o.geometry.attributes).sort().join();
      const key = [o.material.uuid, o.castShadow, o.receiveShadow, o.renderOrder, attrs].join('|');
      if (!sets.has(key)) sets.set(key, []);
      sets.get(key).push(o); gone.push(o);
    }
    o.children.forEach(walk);
  })(root);
  for (const list of sets.values()) {
    if (list.length < 2) { gone.splice(gone.indexOf(list[0]), 1); continue; }
    const geos = list.map(o => {
      const g = o.geometry.index ? o.geometry.toNonIndexed() : o.geometry.clone();
      return g.applyMatrix4(new THREE.Matrix4().multiplyMatrices(inv, o.matrixWorld));
    });
    const m = new THREE.Mesh(mergeGeometries(geos), list[0].material);
    m.castShadow = list[0].castShadow; m.receiveShadow = list[0].receiveShadow; m.renderOrder = list[0].renderOrder;
    root.add(m);
  }
  gone.forEach(o => { if (!o.children.length) o.removeFromParent(); });
  return root;
}
