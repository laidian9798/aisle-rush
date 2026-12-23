// track.js — the midnight supermarket circuit: a closed spline looped around
// shelf islands, one staff-corridor shortcut, item-box rows and checkpoints.
// Everything here is pure geometry; rendering and racing live in their files.

export const VIEW_W = 1280;
export const VIEW_H = 800;
export const HALF_W = 54;          // half the aisle width, px
export const SHORT_HALF = 30;      // half the staff-corridor width, px
export const TOTAL_LAPS = 3;

// Centerline control points, start/finish first, racing direction:
// right along the checkout straight, up the drinks aisle, left across the
// top, down the freezer aisle, around the bottom-left corner home.
const CONTROL = [
  [640, 656], [880, 648], [1046, 576], [1104, 432], [1062, 292],
  [920, 196], [680, 158], [438, 178], [272, 248], [188, 388],
  [196, 532], [330, 630], [500, 656],
];

function catmullRom(p0, p1, p2, p3, t) {
  const t2 = t * t, t3 = t2 * t;
  return [
    0.5 * ((2 * p1[0]) + (-p0[0] + p2[0]) * t + (2 * p0[0] - 5 * p1[0] + 4 * p2[0] - p3[0]) * t2 + (-p0[0] + 3 * p1[0] - 3 * p2[0] + p3[0]) * t3),
    0.5 * ((2 * p1[1]) + (-p0[1] + p2[1]) * t + (2 * p0[1] - 5 * p1[1] + 4 * p2[1] - p3[1]) * t2 + (-p0[1] + 3 * p1[1] - 3 * p2[1] + p3[1]) * t3),
  ];
}

// Sample the closed spline into evenly indexed points with tangents.
export const SAMPLES = (() => {
  const pts = [];
  const per = 60;
  for (let i = 0; i < CONTROL.length; i++) {
    const p0 = CONTROL[(i - 1 + CONTROL.length) % CONTROL.length];
    const p1 = CONTROL[i];
    const p2 = CONTROL[(i + 1) % CONTROL.length];
    const p3 = CONTROL[(i + 2) % CONTROL.length];
    for (let j = 0; j < per; j++) pts.push(catmullRom(p0, p1, p2, p3, j / per));
  }
  return pts.map(([x, y], i) => {
    const [nx, ny] = pts[(i + 1) % pts.length];
    const [px, py] = pts[(i - 1 + pts.length) % pts.length];
    const dx = nx - px, dy = ny - py;
    const len = Math.hypot(dx, dy) || 1;
    return { x, y, tx: dx / len, ty: dy / len };
  });
})();
export const N = SAMPLES.length; // 780

export function sampleAt(index) {
  return SAMPLES[((Math.round(index) % N) + N) % N];
}

// Index of the centerline point nearest to (x, y), searching a window
// around a hint first (karts move continuously, so the hint is close).
export function nearestIndex(x, y, hint = -1) {
  let best = 0, bestD = Infinity;
  const scan = (i) => {
    const s = SAMPLES[((i % N) + N) % N];
    const d = (s.x - x) ** 2 + (s.y - y) ** 2;
    if (d < bestD) { bestD = d; best = ((i % N) + N) % N; }
  };
  if (hint >= 0) {
    for (let k = -110; k <= 110; k++) scan(hint + k);
    if (bestD < 160 * 160) return best;
  }
  bestD = Infinity;
  for (let i = 0; i < N; i++) scan(i);
  return best;
}

// The staff corridor: a narrow diagonal cutting the bottom-left corner,
// from the freezer aisle to the checkout straight. Fast, tight, and the
// crates at its mouth punish a lazy line.
export const SHORTCUT = { ax: 212, ay: 486, bx: 452, by: 642 };

export function distToSegment(x, y, s) {
  const dx = s.bx - s.ax, dy = s.by - s.ay;
  const len2 = dx * dx + dy * dy;
  let t = ((x - s.ax) * dx + (y - s.ay) * dy) / len2;
  t = Math.max(0, Math.min(1, t));
  const cx = s.ax + dx * t, cy = s.ay + dy * t;
  return { d: Math.hypot(x - cx, y - cy), cx, cy, t };
}

// How much room a kart has before it meets shelving: positive on the aisle,
// negative inside a shelf. The corridor counts as aisle too.
export function clearance(x, y, hint = -1) {
  const idx = nearestIndex(x, y, hint);
  const s = SAMPLES[idx];
  const dMain = Math.hypot(x - s.x, y - s.y);
  const seg = distToSegment(x, y, SHORTCUT);
  const mainRoom = HALF_W - dMain;
  const shortRoom = SHORT_HALF - seg.d;
  if (shortRoom > mainRoom) return { room: shortRoom, cx: seg.cx, cy: seg.cy, idx, onShortcut: true };
  return { room: mainRoom, cx: s.x, cy: s.y, idx, onShortcut: false };
}

// Checkpoints a kart must pass in order before a lap counts. Anchored away
// from the shortcut's corner so the corridor stays a legal racing line,
// while driving backwards over the line can never farm laps.
export const CHECKPOINTS = [
  [1104, 432], [680, 158], [272, 248], [188, 388], [500, 656],
].map(([x, y]) => nearestIndex(x, y));

// Item-box rows: four glowing baskets across the aisle at three spots.
export const ITEM_ROWS = [[880, 648], [1062, 292], [438, 178]].map(([x, y]) => nearestIndex(x, y));
export function itemBoxSpots() {
  const spots = [];
  for (const row of ITEM_ROWS) {
    const s = SAMPLES[row];
    for (const off of [-40, -13, 13, 40]) {
      spots.push({ x: s.x - s.ty * off, y: s.y + s.tx * off, row });
    }
  }
  return spots;
}

// Shelf islands inside the loop (x, y, w, h, label, accent). They sit clear
// of the aisle and of the staff corridor, which threads the bottom-left.
export const SHELVES = [
  { x: 348, y: 282, w: 252, h: 56, label: 'SNACKS', price: '¥9.9', accent: '#f2c14e' },
  { x: 680, y: 282, w: 252, h: 56, label: 'DRINKS', price: '¥3.5', accent: '#37c8d9' },
  { x: 348, y: 376, w: 252, h: 56, label: 'NOODLES', price: '¥5.9', accent: '#c1121f' },
  { x: 680, y: 376, w: 252, h: 56, label: 'SWEETS', price: '¥12', accent: '#b388ff' },
  { x: 560, y: 470, w: 372, h: 56, label: 'FRESH · MILK · EGGS', price: '¥6.8', accent: '#7bd88a' },
  { x: 348, y: 470, w: 140, h: 56, label: 'RICE', price: '¥39', accent: '#f2ede0' },
];

// Hanging aisle signs (x, y, text, sub, colour) — the supermarket read.
export const SIGNS = [
  { x: 640, y: 84, text: 'AISLE RUSH', sub: 'MIDNIGHT SUPERMARKET GP', c: '#f2c14e' },
  { x: 300, y: 128, text: 'SALE -50%', sub: 'TONIGHT ONLY', c: '#ff5964' },
  { x: 980, y: 128, text: 'AISLE 3', sub: 'DRINKS →', c: '#37c8d9' },
  { x: 1186, y: 432, text: 'FROZEN', sub: 'AISLE 5', c: '#9fd8ff' },
  { x: 96, y: 388, text: 'FRESH', sub: 'AISLE 1', c: '#7bd88a' },
];

// Deterministic RNG so item rolls and shelf stock never change between runs.
export function mulberry32(seed) {
  let a = seed >>> 0;
  return () => {
    a |= 0; a = (a + 0x6d2b79f5) | 0;
    let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}
