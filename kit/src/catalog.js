// 家具カタログ：設定ファイルの type 名 → 立体。新しい家具はここに1行足せば、設定から呼べるようになる。
//   make(o, ctx) … o=設定に書いた内容, ctx={ live, H, texture } / 立体は「正面=+z・床が y=0」で作る
//   main         … color: で塗り替わる素材（furniture.js の M の名前）
//   top          … on: で上に物を載せられる家具の、天板の高さ
//   lamp         … 灯り。家具から見た位置 at、強さ i、届く距離 d、色 c、光る素材 mat、発光の弱/強 lo/hi、タップ位置 tap
import * as THREE from 'three';
import { mesh, group, bake, canvasTex, box } from './util.js';
import * as F from './furniture.js';
import * as L from './life.js';
import { seaMat } from './screen.js';
const { M } = F;

const art = o => canvasTex(300, 412, (c, w, h) => { // 写真が無いときの、ひかえめな抽象画
  c.fillStyle = '#efe6d6'; c.fillRect(0, 0, w, h); c.fillStyle = '#d79a72'; c.beginPath(); c.arc(w * 0.6, h * 0.34, 54, 0, 7); c.fill();
  c.fillStyle = '#8fa08a'; c.beginPath(); c.moveTo(0, h * 0.66); c.bezierCurveTo(w * 0.3, h * 0.48, w * 0.6, h * 0.78, w, h * 0.58); c.lineTo(w, h); c.lineTo(0, h); c.fill(); c.fillStyle = '#5f7a63'; c.beginPath(); c.moveTo(0, h * 0.84); c.bezierCurveTo(w * 0.4, h * 0.7, w * 0.7, h * 0.94, w, h * 0.8); c.lineTo(w, h); c.lineTo(0, h); c.fill();
}, { repeat: false });
const withSteam = (g, seed, y, w, h) => { const s = L.steam(seed, w, h); s.position.y = y; g.add(s); return g; };

export const CATALOG = {
  // ---- 床に置くもの ----
  desk: { name: 'デスク', make: () => F.desk(), top: 0.748, main: 'walnut' },
  officeChair: { name: 'オフィスチェア', make: () => { const c = F.officeChair(); bake(c.userData.seat); return c; }, main: 'blackSoft' },
  diningTable: { name: 'ダイニングテーブル', make: () => F.diningTable(), top: 0.751, main: 'walnut' },
  shellChair: { name: 'シェルチェア', make: () => F.shellChair(M.shellW), main: 'shellW' },
  coffeeTable: { name: 'ローテーブル（長辺=奥行き方向）', make: () => F.coffeeTable(), top: 0.4, main: 'oak' },
  boucleChair: { name: 'まるいソファチェア', make: o => F.boucleChair(M.cream, o.wide ?? 1), main: 'cream' },
  pouf: { name: 'プフ', make: () => F.pouf(), top: 0.425, main: 'pouf' },
  bed: { name: 'ベッド（枕側=奥）', make: () => F.bed(), main: 'quilt' },
  rug: { name: 'ラグ', make: o => F.rug(...(o.size ?? [2, 1.6])), main: 'rug', flat: true },
  shelf: { name: '本棚', make: o => F.shelfUnit(o.seed ?? 5), main: 'oak' },
  divider: { name: '格子の間仕切り', make: o => F.divider(o.length ?? 1.5), main: 'slat', lamp: { at: [0.15, 0.1, 0.22], i: 0.2, d: 1.8, c: 0xffd29a, mat: 'strip', lo: 0.6, hi: 1.5, tap: [-0.15, 0.06, 0.06] } },
  sideTable: { name: 'サイドテーブル＋丸ランプ', make: () => F.sideTable(), main: 'silver', lamp: { at: [0, 0.86, 0.04], i: 0.95, d: 3.6, c: 0xffdcb0, mat: 'globeS', lo: 0.5, hi: 0.95, tap: [0, 0.73, 0] } },
  paperLantern: { name: '和紙のあかり', make: () => F.paperLantern(), main: 'paperLamp', lamp: { at: [0, 0.3, 0], i: 0.5, d: 2.6, c: 0xffd8a8, mat: 'paperLamp', lo: 0.12, hi: 0.62, tap: [0, 0.24, 0] } },
  plant: { name: '観葉植物', make: (o, { live }) => F.tree(live), main: 'terracotta', raw: true },
  recordPlayer: { name: 'レコードコーナー', make: (o, { live }) => { const r = L.recordCorner(live); r.g.userData.tap = { at: r.at, act: r.toggle }; return r.g; }, main: 'oak', raw: true },
  cat: { name: 'ねこ（pose: curled / lying）', make: (o, { live }) => o.pose === 'lying' ? F.catLying(live) : F.catCurled(live), raw: true, small: true },
  // ---- 台の上に載せるもの（on: の中で使う） ----
  monitor: { name: 'モニター', make: () => F.monitor(seaMat), small: true },
  laptop: { name: 'ノートPC', make: () => F.laptop(), small: true },
  deskLamp: { name: 'デスクランプ', make: () => F.deskLamp(), small: true, lamp: { at: [0, 0.352, 0.02], i: 0.62, d: 3, c: 0xffddb4, mat: 'shade', lo: 0.16, hi: 0.7, tap: [0, 0.312, 0] } },
  books: { name: '積んだ本', make: o => F.stack(o.colors ?? [0x7a3b36, 0xd9d2c3, 0x39455a, 0xb8a98c, 0x4f6d55], o.seed ?? 4), small: true },
  mug: { name: 'マグ（steam で湯気）', make: o => { const g = F.mug(); return o.steam ? withSteam(g, 2, 0.064, 0.11, 0.26) : g; }, main: 'ceramic', small: true },
  cup: { name: 'カップ＆ソーサー（steam で湯気）', make: o => { const g = F.mug(M.ceramic, true); return o.steam ? withSteam(g, 1, 0.071) : g; }, main: 'ceramic', small: true },
  notebook: { name: 'めくれるノート', make: (o, { live }) => { const g = group(F.openBook()), p = L.turningPage(live, F.pageTex()); p.m.position.y = 0.006; g.add(p.m); g.userData.tap = { at: [0, 0.029, 0], act: p.flip }; return g; }, small: true },
  smallPlant: { name: '小さな鉢', make: o => F.smallPlant(o.seed ?? 77), small: true },
  vase: { name: '花瓶', make: o => F.vase(o.scale ?? 1), small: true },
  // ---- 壁にかけるもの（wall: と、at: [左右, 高さ]） ----
  wallShelf: { name: '壁の棚', make: o => F.wallShelf(o.books ?? 'cream', o.seed ?? 3, M[o.frame ?? 'pale']), main: 'oak', wall: true },
  sconce: { name: '壁のあかり', make: () => F.sconce(), wall: true, lamp: { at: [-0.03, -0.12, 0.28], i: 0.72, d: 3.4, c: 0xffd9a8, mat: 'bulb', lo: 0.7, hi: 1.7, tap: [-0.03, -0.1, 0.18] } },
  clock: { name: '時計（いまの時刻で動く）', make: (o, { live }) => F.clock(live), main: 'walnut', wall: true, raw: true },
  picture: { name: '額縁（image: に写真のパス）', make: (o, { texture }) => bake(L.pictureFrame(o.image ? texture(o.image) : art(o))), main: 'pale', wall: true },
  // ---- 天井から下げるもの ----
  pendant: { name: '丸いペンダントライト', make: (o, { live }) => { const g = F.pendant(o.drop ?? 0.98), k = o.drop ?? 0.98; live.push(t => { g.rotation.z = Math.sin(t * 0.7) * 0.006; g.rotation.x = Math.sin(t * 0.53) * 0.006; }); g.userData.dropY = k; return g; }, main: 'brass', ceiling: true, lamp: { at: [0, -0.32, 0], i: 1.5, d: 5, c: 0xffe0ba, mat: 'globeP', lo: 0.5, hi: 0.95, tap: [0, -0.18, 0] } },
};

const WOODS = ['oak', 'pale', 'walnut', 'slat'];
const swap = (obj, map) => obj.traverse(o => { if (o.isMesh && map.has(o.material)) o.material = map.get(o.material); });

// 設定1件 → 立体。色・木の種類・灯り・上に載せる物まで面倒を見る
export function makeItem(o, ctx) {
  const c = CATALOG[o.type]; if (!c) throw new Error(`家具「${o.type}」はカタログにありません。使えるのは: ${Object.keys(CATALOG).join(', ')}`);
  const obj = c.make(o, ctx), map = new Map();
  if (o.wood) { if (!M[o.wood]) throw new Error(`wood は ${WOODS.join(' / ')} から選んでください（${o.type}）`); for (const w of WOODS) map.set(M[w], M[o.wood]); }
  if (o.color !== undefined && c.main) { const b = M[c.main], m = F.tint(b, o.color); map.set(b, m); }
  let lamp = null;
  if (c.lamp) { const b = M[c.lamp.mat], m = b.clone(); map.set(b, m); lamp = { ...c.lamp, m, i: c.lamp.i * (o.bright ?? 1), c: o.light ?? c.lamp.c }; if (o.type === 'pendant') { const k = obj.userData.dropY; lamp.at = [0, -k - 0.32, 0]; lamp.tap = [0, -k - 0.18, 0]; } }
  if (map.size) swap(obj, map);
  const kids = [];
  for (const q of o.on ?? []) {
    if (c.top === undefined) throw new Error(`「${o.type}」の上には物を載せられません（on: を使えるのは ${Object.keys(CATALOG).filter(k => CATALOG[k].top !== undefined).join(', ')}）`);
    const k = makeItem(q, ctx); k.obj.position.set(q.at[0], c.top, q.at[1]); k.obj.rotation.y = (q.rot ?? 0) * Math.PI / 180; if (q.scale) k.obj.scale.setScalar(q.scale); obj.add(k.obj); kids.push(k);
  }
  if (!c.raw && !c.small) bake(obj);
  return { o, obj, def: c, lamp, kids };
}
