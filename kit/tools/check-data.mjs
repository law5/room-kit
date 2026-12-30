// data/*.json の形を確かめる。追記で壊れた時に、どの項目がおかしいかを出す。 node tools/check-data.mjs [data のあるフォルダー]
// 自分のファイル（diary.json）と見本（diary.example.json）の両方を見る。自分のファイルが無い時、お部屋は見本を表示する
import fs from 'node:fs'; import path from 'node:path'; import { fileURLToPath, pathToFileURL } from 'node:url';
const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..'), dir = path.resolve(process.argv[2] || path.join(root, 'data')), { KINDS, sift, example } = await import(pathToFileURL(path.join(root, 'src/content.js')).href); let bad = 0;
for (const [k, K] of Object.entries(KINDS)) for (const name of [K.file, example(K.file)]) {
  const f = path.join(dir, name), mine = name === K.file; if (!fs.existsSync(f)) { console.log('－', name, mine ? '無い（お部屋では見本を表示します）' : '無い'); continue; }
  let j; try { j = JSON.parse(fs.readFileSync(f, 'utf8')); } catch (e) { bad++; console.log('✗', name, 'JSON として読めない：', e.message); continue; }
  const r = sift(k, j); bad += r.bad.length; console.log(r.bad.length ? '✗' : '✓', name, `${r.items.length} 件`); for (const b of r.bad) console.log('   ', b);
}
process.exit(bad ? 1 : 0);
