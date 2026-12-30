// ブラウザ用のコードを Node から読めるようにする共通の下ごしらえ
import { register } from 'node:module'; import { pathToFileURL, fileURLToPath } from 'node:url'; import path from 'node:path';
export const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..') + path.sep, R = pathToFileURL(ROOT).href;
register('data:text/javascript,' + encodeURIComponent(`export async function resolve(s,c,n){ if(s==='three') return {url:'${R}vendor/three/build/three.module.js',format:'module',shortCircuit:true}; if(s.startsWith('three/addons/')) return {url:'${R}vendor/three/addons/'+s.slice(13),format:'module',shortCircuit:true}; const r=await n(s,c); if(r.url.startsWith('${R}')&&!r.url.includes('node_modules')) r.format='module'; return r; } export async function load(u,c,n){ return n(u,u.startsWith('${R}')&&!u.includes('node_modules')?{...c,format:'module'}:c); }`));
globalThis.self = globalThis;
export const loadRoom = async name => { if (!/^[\w-]+$/.test(name)) throw new Error('部屋の名前は半角英数字で指定してください'); return (await import(`${R}rooms/${name}.js`)).default; };
export async function realCanvas() { // 描画用。npm install が必要
  try { const c = (await import('@napi-rs/canvas')).default, gl = (await import('gl')).default; return { ...c, createGL: gl }; }
  catch (e) { console.error('先に npm install を実行してください（描画確認にだけ使う部品が入ります）\n' + e.message); process.exit(1); }
}
export function stubCanvas() { // 形だけ調べるとき用の、何も描かないキャンバス
  const ctx = new Proxy({ createImageData: (w, h) => ({ data: new Uint8ClampedArray(w * h * 4), width: w, height: h }), createLinearGradient: () => ({ addColorStop() {} }), createRadialGradient: () => ({ addColorStop() {} }) }, { get: (o, k) => o[k] ?? (() => {}), set: () => true });
  globalThis.document = { createElement: () => ({ width: 1, height: 1, getContext: () => ctx }), createElementNS: () => ({ style: {} }) };
}
