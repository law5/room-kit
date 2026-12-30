// 設定ファイルの点検：はみ出し・ぶつかり・浮き・灯りの数を調べ、上から見た間取り図（SVG）を書き出す
//   node tools/check.mjs studio
import fs from 'node:fs'; import { loadRoom, stubCanvas, ROOT, R } from './boot.mjs';
const name = process.argv[2] ?? 'studio'; stubCanvas();
const THREE = await import('three'), { buildRoom } = await import(R + 'src/room.js'), cfg = await loadRoom(name);
let room; try { room = buildRoom(new THREE.Scene(), cfg, { texture: () => new THREE.Texture() }); } catch (e) { console.error('✗ ' + e.message); process.exit(1); }
const { W, D, H } = room.dims, warn = [], note = [], f2 = n => n.toFixed(2);

// 家具ごとの形を高さ 0.3m ずつに区切り、上から見た輪郭（凸包）にする。丸い家具や、葉だけが張り出す鉢も正しく見分けるため
const BAND = 0.3, hull = pts => { const p = [...pts].map(k => k.split(',').map(n => n / 100)).sort((a, b) => a[0] - b[0] || a[1] - b[1]); if (p.length < 3) return p; const half = q => { const h = []; for (const c of q) { while (h.length > 1) { const [a, b] = h.slice(-2); if ((b[0] - a[0]) * (c[1] - a[1]) - (b[1] - a[1]) * (c[0] - a[0]) > 0) break; h.pop(); } h.push(c); } h.pop(); return h; }; return [...half(p), ...half(p.reverse())]; };
const foot = ({ obj, kids, o, def }) => {
  const skip = new Set(kids.map(k => k.obj)), t = new THREE.Matrix4(), m = new THREE.Matrix4(), bands = new Map(), all = new Set(); let lo = Infinity, hi = -Infinity;
  const add = (x, y, z, b) => { const k = Math.round(x * 100) + ',' + Math.round(z * 100); if (!bands.has(b)) bands.set(b, new Set()); bands.get(b).add(k); all.add(k); };
  (function walk(n) { if (skip.has(n) || n.isSprite) return; const mt = n.material; if (n.isMesh && !(mt?.isMeshBasicMaterial || mt?.isShaderMaterial)) {
    const p = n.geometry.attributes.position, ix = n.geometry.index, v = [new THREE.Vector3(), new THREE.Vector3(), new THREE.Vector3()], cnt = ix ? ix.count : p.count;
    for (let k = 0; k < (n.isInstancedMesh ? n.count : 1); k++) { m.copy(n.matrixWorld); if (n.isInstancedMesh) { n.getMatrixAt(k, t); m.multiply(t); }
      for (let i = 0; i < cnt; i += 3) { for (let e = 0; e < 3; e++) { v[e].fromBufferAttribute(p, ix ? ix.getX(i + e) : i + e).applyMatrix4(m); lo = Math.min(lo, v[e].y); hi = Math.max(hi, v[e].y); }
        for (let e = 0; e < 3; e++) { const a = v[e], b = v[(e + 1) % 3], ba = Math.floor(a.y / BAND), bb = Math.floor(b.y / BAND); add(a.x, a.y, a.z, ba); for (let q = Math.min(ba, bb) + 1; q <= Math.max(ba, bb); q++) { const u = (q * BAND - a.y) / (b.y - a.y), x = a.x + (b.x - a.x) * u, z = a.z + (b.z - a.z) * u; add(x, 0, z, q); add(x, 0, z, q - 1); } } } } } n.children.forEach(walk); })(obj);
  const c = hull(all), H2 = new Map([...bands].map(([k, s]) => [k, hull(s)])), ctr = obj.localToWorld(new THREE.Vector3(0, 0, 0)), n = obj.localToWorld(new THREE.Vector3(0, 0, 1)).sub(ctr).normalize(), r = Math.max(...c.map(([x, z]) => (x - ctr.x) * n.x + (z - ctr.z) * n.z)); return { c, bands: H2, lo, hi, ctr, fr: ctr.clone().addScaledVector(n, r), o, def };
};
// 2つの輪郭の重なりの深さ（分離軸）。0以下なら離れている
const depth = (a, b) => { if (a.length < 3 || b.length < 3) return 0; let d = Infinity; for (const q of [a, b]) for (let i = 0; i < q.length; i++) { const e = q[(i + 1) % q.length], ax = e[0] - q[i][0], az = e[1] - q[i][1], l = Math.hypot(ax, az) || 1, nx = -az / l, nz = ax / l, P = s => s.map(([x, z]) => x * nx + z * nz), A = P(a), B = P(b); d = Math.min(d, Math.min(Math.max(...A), Math.max(...B)) - Math.max(Math.min(...A), Math.min(...B))); } return d; };
const clash = (a, b) => { let d = 0; for (const [k, h] of a.bands) if (b.bands.has(k)) d = Math.max(d, depth(h, b.bands.get(k))); return d; };

const F = room.items.map(k => ({ ...foot(k), top: k.top })), id = f => `${f.def.name}[${f.o.at.slice(0, 2).join(', ')}]`;
const floor = F.filter(f => !f.top && !f.def.wall && !f.def.ceiling), pair = (a, b, x, y) => (a.o.type === x && b.o.type === y) || (a.o.type === y && b.o.type === x);
for (const f of floor) for (const [x, z] of f.c) { const over = Math.max(Math.abs(x) - W / 2, Math.abs(z) - D / 2); if (over > 0.03) { warn.push(`${id(f)} が壁から ${f2(over)}m はみ出しています`); break; } }
for (const f of F.filter(f => f.def.wall && (f.hi > H || f.lo < 0))) warn.push(`${id(f)} が壁の高さ（0〜${H}m）におさまっていません`);
const solid = floor.filter(f => !f.def.flat && !f.o.at[2]);
solid.forEach((a, i) => solid.slice(i + 1).forEach(b => {
  const d = clash(a, b); if (d < 0.05) return;
  const seat = ['shellChair', 'officeChair'], desk = ['desk', 'diningTable']; const tuck = (seat.includes(a.o.type) && desk.includes(b.o.type)) || (seat.includes(b.o.type) && desk.includes(a.o.type));
  (tuck && d < 0.42 ? note : d < 0.12 ? note : warn).push(`${id(a)} と ${id(b)} が ${f2(d)}m 重なっています${tuck ? '（机の下に入った椅子なら、そのままで大丈夫）' : ''}`);
}));
for (const o of room.openings) if (o.door) { const s = { A: [[-W / 2, o.c], [1, 0]], B: [[o.c, -D / 2], [0, 1]], C: [[W / 2, o.c], [-1, 0]], D: [[o.c, D / 2], [0, -1]] }[o.wall], [p, n] = s, h = o.w / 2, z = [[-h, 0], [h, 0], [h, 0.6], [-h, 0.6]].map(([u, v]) => [p[0] + (n[0] ? n[0] * v : u), p[1] + (n[1] ? n[1] * v : u)]); for (const f of solid) if (depth(z, f.c) > 0.05) note.push(`ドアの前 0.6m に ${id(f)} があります`); }
if (room.lamps.length > 8) warn.push(`灯りが ${room.lamps.length} 個あります。スマホでは 8 個までがなめらかです`);
if (!room.openings.some(o => o.wall === room.sunWall)) warn.push('奥か左の壁に窓がありません。最初の視点で光が入らず、暗く見えます');

// 間取り図
const S = 130, X = x => ((x + W / 2) * S + 50).toFixed(1), Y = z => ((z + D / 2) * S + 50).toFixed(1), P = c => c.map(([x, z]) => `${X(x)},${Y(z)}`).join(' '), esc = s => String(s).replace(/[<&]/g, m => ({ '<': '&lt;', '&': '&amp;' }[m]));
let g = ''; for (const f of [...floor].sort((a, b) => a.hi - b.hi)) { const k = f.def.flat; g += `<polygon points="${P(f.c)}" fill="${k ? '#efe9df' : '#fffdf9'}" stroke="#8a7a6a" stroke-width="1.5"${k ? ' stroke-dasharray="5 4"' : ''}/>`; if (!k) g += `<line x1="${X(f.ctr.x)}" y1="${Y(f.ctr.z)}" x2="${X(f.fr.x)}" y2="${Y(f.fr.z)}" stroke="#c4744f" stroke-width="2.5"/>`; }
for (const f of floor) { const xs = f.c.map(p => p[0]), zs = f.c.map(p => p[1]), cx = (Math.min(...xs) + Math.max(...xs)) / 2, cz = (Math.min(...zs) + Math.max(...zs)) / 2; g += `<text x="${X(cx)}" y="${+Y(cz) + 4}" text-anchor="middle" paint-order="stroke" stroke="#fff" stroke-width="3">${esc(f.def.name.replace(/（.*/, ''))}</text>`; }
for (const o of room.openings) { const [x1, z1, x2, z2] = { A: [-W / 2, o.c - o.w / 2, -W / 2, o.c + o.w / 2], B: [o.c - o.w / 2, -D / 2, o.c + o.w / 2, -D / 2], C: [W / 2, o.c - o.w / 2, W / 2, o.c + o.w / 2], D: [o.c - o.w / 2, D / 2, o.c + o.w / 2, D / 2] }[o.wall]; g += `<line x1="${X(x1)}" y1="${Y(z1)}" x2="${X(x2)}" y2="${Y(z2)}" stroke="${o.door ? '#b98a5a' : '#79aee0'}" stroke-width="9"/>`; }
const w = W * S + 100, h = D * S + 100; fs.mkdirSync(ROOT + 'out', { recursive: true });
fs.writeFileSync(`${ROOT}out/${name}-plan.svg`, `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 ${w} ${h}" font-family="sans-serif" font-size="12" fill="#4a4038"><rect width="${w}" height="${h}" fill="#fff"/><rect x="50" y="50" width="${W * S}" height="${D * S}" fill="#f7f3ec" stroke="#4a4038" stroke-width="5"/>${g}<text x="${w / 2}" y="28" text-anchor="middle">奥（back） ${W}m</text><text x="${w / 2}" y="${h - 18}" text-anchor="middle">手前（front）　青=窓 茶=ドア 赤い線=家具の正面</text><text transform="translate(26 ${h / 2}) rotate(-90)" text-anchor="middle">左（left） ${D}m</text><text transform="translate(${w - 20} ${h / 2}) rotate(90)" text-anchor="middle">右（right）</text></svg>\n`);
console.log(`${cfg.title ?? name}：${W}m × ${D}m、家具 ${F.length} 点、灯り ${room.lamps.length} 個、窓とドア ${room.openings.length} 個`); note.forEach(s => console.log('・' + s)); warn.forEach(s => console.log('✗ ' + s)); console.log(warn.length ? `直したほうがよいところが ${warn.length} 件あります` : '✓ 問題は見つかりませんでした'); console.log(`間取り図: out/${name}-plan.svg`); process.exit(warn.length ? 1 : 0);
