// 見本①：コンクリートのワンルーム（6.2m × 4.6m）
// 座標はメートル。部屋の真ん中が [0, 0]、右が +、手前が +。rot は度（0=手前向き, 90=右向き, 180=奥向き, -90=左向き）
export default {
  title: 'コンクリートのワンルーム',
  size: { w: 6.2, d: 4.6, h: 2.8 },
  walls: { texture: 'concrete', color: '#e9e7e5' },
  floor: { pattern: 'herringbone', light: '#c9a783', dark: '#8a6a4c' },
  openings: [
    { wall: 'back', at: -1.55, ivy: 'a' },
    { wall: 'back', at: 0, ivy: 'b' },
    { wall: 'right', at: 0.95, width: 0.95, door: true, ivy: 'c' },
  ],
  // opens: 押すと data/ の中身が開く（'diary' 日記、'todos' やること、'guests' お客さん）。書き方は data/README.md
  items: [
    // 食べるところ
    { type: 'pendant', at: [-0.2, 0.93] },
    { type: 'diningTable', at: [-0.2, 0.93], on: [{ type: 'notebook', at: [0, 0.2], opens: 'diary' }, { type: 'cup', at: [0.36, 0.04], steam: true }] },
    { type: 'shellChair', at: [-0.2, 1.62], rot: 180, color: '#bd6a4c' },
    // 眠るところ
    { type: 'sideTable', at: [0.86, -1.94] },
    { type: 'bed', at: [1.98, -1.2] },
    // 壁
    { type: 'sconce', wall: 'back', at: [-0.76, 2.1] },
    { type: 'clock', wall: 'back', at: [1.98, 1.85], scale: 1.12 },
    { type: 'picture', wall: 'back', at: [1.12, 1.72] }, // image: './assets/photo.jpg' を足すと写真に変わる
    { type: 'wallShelf', wall: 'left', at: [1.45, 1.78], books: 'cream', seed: 3, frame: 'pale' },
    { type: 'wallShelf', wall: 'left', at: [0.62, 1.52], books: 'warm', seed: 8, frame: 'walnut' },
    // 仕事するところ
    { type: 'desk', at: [-2.75, 1.2], rot: 90, on: [
      { type: 'monitor', at: [0, -0.2] }, { type: 'laptop', at: [0, 0.12], opens: 'todos' }, { type: 'deskLamp', at: [-0.6, -0.14] },
      { type: 'books', at: [-0.42, 0.13], rot: 23 }, { type: 'mug', at: [0.34, 0.12], rot: 29, steam: true },
    ] },
    { type: 'officeChair', at: [-2.09, 1.2], rot: -90 },
    { type: 'paperLantern', at: [-2.72, -0.02] },
    { type: 'divider', at: [-1.5, 1.35], rot: 90 },
    { type: 'shelf', at: [-2.86, -1.78], rot: 90, seed: 5 },
    { type: 'shelf', at: [-2.86, -0.87], rot: 90, seed: 15 },
    // くつろぐところ
    { type: 'rug', at: [-0.78, -0.92], size: [2, 1.6] },
    { type: 'boucleChair', at: [-1.62, -0.62], rot: 76, wide: 1.08 },
    { type: 'boucleChair', at: [0.28, -0.72], rot: -84, color: '#8d9b86' },
    { type: 'coffeeTable', at: [-0.72, -0.92], rot: -2 },
    { type: 'pouf', at: [-1.28, -1.68], rot: 23, opens: 'guests' },
    { type: 'cat', pose: 'curled', at: [-1.27, -1.66, 0.425], rot: 29, scale: 1.12 },
    { type: 'cat', pose: 'lying', at: [-0.76, -1.1, 0.4], rot: 54, scale: 1.18 },
    { type: 'plant', at: [-0.6, -1.88] },
    { type: 'recordPlayer', at: [1.62, 2.04], rot: 180 },
  ],
};
