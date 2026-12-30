// 見本②：白い塗り壁の小さな部屋（4.6m × 3.8m）。同じ仕組みで、間取りも色も変えられることの見本
export default {
  title: '白い壁の小さな部屋',
  size: { w: 4.6, d: 3.8, h: 2.6 },
  walls: { texture: 'plaster', color: '#f6efe2', edge: '#f3ead9' },
  floor: { pattern: 'plank', light: '#dcc4a0', dark: '#b8976f' },
  openings: [
    { wall: 'left', at: -0.95, width: 1.1, bottom: 0.75, top: 2.15, rows: 2, ivy: 'b' },
    { wall: 'left', at: 0.75, width: 1.1, bottom: 0.75, top: 2.15, rows: 2 },
  ],
  items: [
    { type: 'bed', at: [1.2, -0.82], color: '#a9b8c6' },
    { type: 'sideTable', at: [0.02, -1.62] },
    { type: 'picture', wall: 'back', at: [-0.4, 1.6] },
    { type: 'clock', wall: 'back', at: [1.2, 1.85] },
    { type: 'desk', at: [-1.3, -1.52], wood: 'oak', on: [{ type: 'laptop', at: [0, 0.05], opens: 'todos' }, { type: 'deskLamp', at: [0.58, -0.1] }, { type: 'mug', at: [-0.36, 0.08], steam: true }, { type: 'smallPlant', at: [-0.6, -0.12] }] },
    { type: 'shellChair', at: [-1.3, -0.92], rot: 180, color: '#d9a441' },
    { type: 'rug', at: [-0.9, 0.75], size: [1.7, 1.4], color: '#d8c3b0' },
    { type: 'boucleChair', at: [-1.45, 0.75], rot: 90, color: '#c98f76' },
    { type: 'coffeeTable', at: [-0.45, 0.75], wood: 'walnut', on: [{ type: 'notebook', at: [0, -0.2], opens: 'diary' }, { type: 'cup', at: [0.05, 0.2], steam: true }] },
    { type: 'pendant', at: [-0.45, 0.75], drop: 0.8 },
    { type: 'cat', pose: 'curled', at: [0.5, 1.05], rot: 40, scale: 1.12 },
    { type: 'plant', at: [-1.95, 1.55] },
  ],
};
