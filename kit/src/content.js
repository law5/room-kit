// 中身（日記・やること・お客さん）を data/*.json から読み、表示用の文字に直す。画面の部品には触らない。
// 書き手は data/ に追記するだけでよい：いちばん外側は配列、並べ替えと見出しはここでする。本文はただの文字として出す（HTML としては読まない）
// data/diary.json が無い時は、見本の data/diary.example.json を読む（ほかの2つも同じ）
export const esc = s => String(s ?? '').replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
const text = v => typeof v === 'string' && v.trim() !== '', opt = v => v === undefined || typeof v === 'string';
const day = v => typeof v === 'string' && /^\d{4}-\d{2}-\d{2}$/.test(v) && new Date(v + 'T00:00:00Z').toISOString?.().slice(0, 10) === v, isDay = v => { try { return day(v); } catch { return false; } };
const WD = '日月火水木金土', md = d => { const [, m, x] = d.split('-').map(Number); return `${m}月${x}日（${WD[new Date(d + 'T00:00:00Z').getUTCDay()]}）`; };
export const STATUS = { doing: '進行中', todo: 'これから', done: 'おわり' };

// 種類ごとの決まり。check は、項目のおかしな所を文で返す（無ければ空）。title と empty は、部屋の設定（contents:）で変えられる
export const KINDS = {
  diary: { file: 'diary.json', title: '日記', empty: 'まだ日記はありません。',
    check: o => [!isDay(o.date) && 'date は 2026-12-29 の形で書く', !text(o.title) && 'title が空', !opt(o.body) && 'body は文字で書く'] },
  todos: { file: 'todos.json', title: 'やること', empty: 'いま、やることはありません。',
    check: o => [!text(o.title) && 'title が空', !(o.status in STATUS) && 'status は todo / doing / done のどれか', !opt(o.note) && 'note は文字で書く'] },
  guests: { file: 'guests.json', title: 'さいきんのお客さん', empty: 'さいきんは、だれも来ていません。',
    check: o => [!text(o.who) && 'who が空', !isDay(o.when) && 'when は 2026-12-29 の形で書く', !text(o.summary) && 'summary が空'] },
};
export const example = f => f.replace(/\.json$/, '.example.json');
// 配列を、使える項目と、おかしな項目の説明に分ける
export function sift(kind, list) {
  const items = [], bad = []; if (!Array.isArray(list)) return { items, bad: ['いちばん外側が配列（[ ... ]）になっていない'], broken: true };
  list.forEach((o, i) => { const e = o && typeof o === 'object' && !Array.isArray(o) ? KINDS[kind].check(o).filter(Boolean) : ['{ ... } の形になっていない']; if (e.length) bad.push(`${i + 1}番目：${e.join('、')}`); else items.push(o); }); return { items, bad };
}
// 読む。ファイルが無い・形が壊れている時も、止まらずに「無い」「壊れている」と返す。自分のファイルが無ければ見本を読み、sample: true をつける
export async function load(kind, base = './data/') {
  const get = async f => { try { const r = await fetch(base + f, { cache: 'no-cache' }); return r.ok ? r : null; } catch { return null; } }, f = KINDS[kind].file;
  let r = await get(f), sample = false; if (!r) { r = await get(example(f)); sample = true; } if (!r) return { items: [], bad: [], missing: true };
  try { return { ...sift(kind, await r.json()), sample }; } catch { return { items: [], bad: ['JSON として読めない'], broken: true }; }
}

const para = s => text(s) ? `<p class="tx">${esc(s.trim())}</p>` : '', byDay = k => (a, b) => (a[k] < b[k] ? 1 : a[k] > b[k] ? -1 : 0), newest = (list, k) => list.map((o, i) => [o, i]).sort((a, b) => byDay(k)(a[0], b[0]) || b[1] - a[1]).map(a => a[0]); // 新しい順。同じ日は、あとに書いたほうが上
const SHOW = {
  diary(list) { let m = '', h = ''; newest(list, 'date').forEach((o, i) => { const ym = o.date.slice(0, 7); if (ym !== m) { m = ym; h += `<h3>${+ym.slice(0, 4)}年${+ym.slice(5)}月</h3>`; } h += `<details class="it"${i ? '' : ' open'}><summary><time datetime="${esc(o.date)}">${md(o.date)}</time><b>${esc(o.title)}</b></summary>${para(o.body) || '<p class="tx dim">（本文はありません）</p>'}</details>`; }); return h; },
  todos(list) { return Object.keys(STATUS).map(s => { const a = list.filter(o => o.status === s); return a.length ? `<h3>${STATUS[s]}<small>${a.length}</small></h3>` + a.map(o => `<div class="it ${s}"><b>${esc(o.title)}</b>${para(o.note)}</div>`).join('') : ''; }).join(''); },
  guests(list) { return newest(list, 'when').map(o => `<div class="it"><b>${esc(o.who)}</b><time datetime="${esc(o.when)}">${+o.when.slice(0, 4)}年${md(o.when)}</time>${para(o.summary)}</div>`).join(''); },
};
// load() の結果を、モーダルの中身（HTML の文字）にする。empty: 1件も無い時の文
export function view(kind, res, empty = KINDS[kind].empty) {
  if (res.broken) return '<p class="msg">データを読めませんでした。ファイルの形がくずれているようです。</p>';
  const warn = res.bad.length ? `<p class="msg">読めない項目が ${res.bad.length} 件ありました。</p>` : '', note = res.sample ? `<p class="msg">これは見本です。data/${esc(KINDS[kind].file)} を置くと、そちらを表示します。</p>` : '';
  return (res.items.length ? SHOW[kind](res.items) : `<p class="msg">${esc(empty)}</p>`) + warn + note;
}
