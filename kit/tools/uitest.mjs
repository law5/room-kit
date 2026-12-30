// 画面のボタンとタップの動作テスト（ブラウザの代わりに、必要な部分だけの部品で動かす）
//   node tools/uitest.mjs studio
import fs from 'node:fs'; import { realCanvas, loadRoom, ROOT, R } from './boot.mjs';
const { createCanvas, createGL } = await realCanvas(), ROOM = process.argv[2] ?? 'studio';
const el = (id, ds = {}) => { const L = {}, at = {}; return { id, dataset: ds, style: {}, at, addEventListener: (k, f) => (L[k] ??= []).push(f), removeEventListener() {}, setAttribute: (k, v) => (at[k] = String(v)), getAttribute: k => at[k] ?? null, setPointerCapture() {}, releasePointerCapture() {}, classList: { s: new Set(), toggle(c, on) { on ? this.s.add(c) : this.s.delete(c); }, add(c) { this.s.add(c); } }, fire(k, e) { (L[k] || []).forEach(f => f({ currentTarget: this, preventDefault() {}, ...e })); } }; };
const IW = 390, IH = 760, gl = createGL(IW, IH, { antialias: false }, { contextType: 'webgl2' }), view = Object.assign(el('view'), { width: IW, height: IH, clientWidth: IW, clientHeight: IH, getContext: () => gl, getRootNode: () => el('root'), ownerDocument: el('doc') });
const P = Object.assign(el('panel'), { open: false, showModal() { this.open = true; }, close() { if (this.open) { this.open = false; this.fire('close'); } } }); // <dialog> の代わり
globalThis.fetch = async u => { const f = ROOT + u.replace('./', ''); if (!fs.existsSync(f)) return { ok: false, status: 404 }; const b = fs.readFileSync(f, 'utf8'); return { ok: true, status: 200, json: async () => JSON.parse(b) }; }; // data/ は、手元のファイルをそのまま読む
const N = { '#view': view, '#home': el('home'), '#spin': el('spin'), '#rain': el('rain'), '#hint': el('hint'), '#panel': P, '#pbody': el('pbody'), '#ptitle': el('ptitle'), '#pclose': el('pclose') }, T = ['asa', 'hiru', 'yuu', 'yoru'].map(t => el(t, { t })), body = el('body');
Object.assign(globalThis, { innerWidth: IW, innerHeight: IH, devicePixelRatio: 1, location: { search: '?room=' + ROOM }, matchMedia: () => ({ matches: false }), addEventListener() {}, document: { body, createElement: () => createCanvas(1, 1), createElementNS: () => el('img'), querySelector: s => N[s], querySelectorAll: () => T } });
let cb; globalThis.requestAnimationFrame = f => (cb = f); const errs = []; console.error = (...a) => errs.push(a.join(' ').slice(0, 900)); console.warn = (...a) => errs.push('W ' + a.join(' ').slice(0, 300));
const t0 = Date.now(); await import(R + 'src/main.js'); console.log('main.js start', Date.now() - t0, 'ms; ready', body.classList.s.has('ready'));
let now = performance.now(); const run = n => { for (let i = 0; i < n; i++) { now += 95; cb(now); } }, px = (x, y) => { const p = new Uint8Array(4); gl.readPixels(x, IH - y, 1, 1, gl.RGBA, gl.UNSIGNED_BYTE, p); return [...p].slice(0, 3).map(v => v.toString(16).padStart(2, '0')).join(''); };
const ok = [], t = (name, pass) => { ok.push(pass); console.log(pass ? '✓' : '✗', name); }, bg = () => px(4, 4), pressed = e => e.at['aria-pressed'] === 'true';
t('起動した', body.classList.s.has('ready'));
T[1].fire('click'); run(28); const noon = bg(); T[3].fire('click'); run(28); t('夜にすると背景が変わる', body.classList.s.has('night') && bg() !== noon);
N['#rain'].fire('click'); const night = bg(); run(28); t('雨のボタンで色が変わる', pressed(N['#rain']) && bg() !== night); N['#rain'].fire('click'); T[1].fire('click'); run(28); t('雨をやめて昼に戻すと元どおり', bg() === noon);
// 画面じゅうを押してみる。中身が開いたら、題と中身を覚えてから閉じる
const { KINDS } = await import(R + 'src/content.js'), cfg = await loadRoom(ROOM), want = new Set(); (function walk(a) { for (const o of a ?? []) { if (o.opens) want.add(o.opens); walk(o.on); } })(cfg.items);
let hits = 0, closes = 0, stuck = 0; const hint = N['#hint'].classList.s, seen = new Map(); for (let y = 180; y < 600; y += 20) for (let x = 5; x < IW; x += 12) { hint.delete('gone'); view.fire('pointerdown', { isPrimary: true, clientX: x, clientY: y, pointerType: 'x', pointerId: 1, button: 9 }); view.fire('pointerup', { clientX: x, clientY: y, pointerId: 1, pointerType: 'x' }); if (hint.has('gone')) hits++; if (P.open) { await new Promise(r => setTimeout(r, 5)); seen.set(N['#ptitle'].textContent, N['#pbody'].innerHTML); (closes++ % 2 ? () => P.fire('click', { target: P }) : () => N['#pclose'].fire('click'))(); if (P.open) stuck++; } } run(3); t(`タップで動くものがある（${hits}か所で反応）`, hits > 0);
for (const k of want) { const name = cfg.contents?.[k]?.title ?? KINDS[k].title, h = seen.get(name) ?? ''; t(`家具を押すと「${name}」が開いて、中身が出る`, h.includes('class="it') || h.includes(cfg.contents?.[k]?.empty ?? KINDS[k].empty)); }
if (!want.size) t('opens の家具が無い部屋では、何も開かない', !seen.size);
if (closes) t(`×と、まわりの暗い所を押すと閉じる（${closes}回）`, !stuck);
N['#spin'].fire('click'); run(4); const s1 = pressed(N['#spin']); N['#home'].fire('click'); run(18); t('回転と「全体を見る」', s1 && !pressed(N['#spin']));
t('エラーなし' + (errs.length ? ': ' + errs[0] : ''), !errs.length); process.exit(ok.every(Boolean) ? 0 : 1);
