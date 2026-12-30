// 中身を見せるモーダル。3D の側には触らない。家具のタップから open('diary') のように呼ぶだけで開く。
// おともが居る部屋では、onOpen / onClose に「手を止めてこちらを見る」などの反応をつなぐ。ここは、おともが居なくても動く
import { KINDS, load, view } from './content.js';

// names: 題や、1件も無い時の文を変える（部屋の設定の contents:）。例 { diary: { title: 'わたしの日記' } }
export function buildPanel({ onOpen, onClose, names = {} } = {}) {
  const $ = s => document.querySelector(s), dlg = $('#panel'), body = $('#pbody'), title = $('#ptitle');
  let seq = 0, shown = null;
  async function open(k) {
    const my = ++seq; shown = k; title.textContent = names[k]?.title ?? KINDS[k].title; body.innerHTML = '<p class="msg">読み込んでいます…</p>'; body.scrollTop = 0;
    if (!dlg.open) { if (dlg.showModal) dlg.showModal(); else dlg.setAttribute('open', ''); onOpen?.(k); }
    const res = await load(k); if (my === seq && dlg.open) body.innerHTML = view(k, res, names[k]?.empty); // 読んでいる間に閉じたり、別のものを開いたりした時は、何もしない
  }
  const closed = () => { if (shown) { const k = shown; shown = null; seq++; onClose?.(k); } };
  const close = () => { if (dlg.close) dlg.close(); else { dlg.removeAttribute('open'); closed(); } };
  dlg.addEventListener('close', closed); $('#pclose').addEventListener('click', close);
  dlg.addEventListener('click', e => { if (e.target === dlg) close(); }); // まわりの暗い所を押したら閉じる
  return { open, close, get shown() { return shown; } };
}
