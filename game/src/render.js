// render.js — draws the whole midnight supermarket: tiled floor, kerbed
// aisles, stocked shelf islands with price tags, hanging signs, karts with
// drivers, item baskets, particles, HUD and overlays. Canvas 2D only.

import { SAMPLES, N, HALF_W, SHORT_HALF, SHORTCUT, SHELVES, SIGNS, mulberry32, TOTAL_LAPS } from './track.js';
import { ITEMS } from './race.js';

const INK = '#f2ede0';
const YELLOW = '#f2c14e';
const RED = '#c1121f';
const PRODUCT_COLORS = ['#e63946', '#f2c14e', '#37c8d9', '#7bd88a', '#b388ff', '#ff9f1c', '#f2ede0', '#4cc9f0'];

// Pre-stocked shelf goods, seeded once so the store never rearranges itself.
const STOCK = SHELVES.map((shelf, si) => {
  const rng = mulberry32(9000 + si * 137);
  const goods = [];
  for (let row = 0; row < 2; row++) {
    let x = shelf.x + 8;
    while (x < shelf.x + shelf.w - 14) {
      const w = 9 + rng() * 13;
      goods.push({ x, y: shelf.y + 24 + row * 15, w, h: 11, c: PRODUCT_COLORS[Math.floor(rng() * PRODUCT_COLORS.length)] });
      x += w + 3;
    }
  }
  return goods;
});

function rr(ctx, x, y, w, h, r) {
  ctx.beginPath();
  ctx.roundRect(x, y, w, h, r);
}
function text(ctx, str, x, y, size, color = INK, align = 'center', weight = 900) {
  ctx.font = `${weight} ${size}px "Arial Black", Arial, sans-serif`;
  ctx.textAlign = align;
  ctx.textBaseline = 'middle';
  ctx.fillStyle = color;
  ctx.fillText(str, x, y);
}
function outlined(ctx, str, x, y, size, color, stroke = '#0b132b', lw = 8) {
  ctx.font = `900 ${size}px "Arial Black", Arial, sans-serif`;
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.lineWidth = lw;
  ctx.strokeStyle = stroke;
  ctx.strokeText(str, x, y);
  ctx.fillStyle = color;
  ctx.fillText(str, x, y);
}
export function fmtTime(sec) {
  if (!sec || sec <= 0) return '--:--.-';
  const m = Math.floor(sec / 60);
  const s = sec - m * 60;
  return `${m}:${s.toFixed(1).padStart(4, '0')}`;
}

function drawFloor(ctx) {
  ctx.fillStyle = '#0b132b';
  ctx.fillRect(0, 0, 1280, 800);
  for (let x = 0; x < 1280; x += 64) {
    for (let y = 0; y < 800; y += 64) {
      if (((x + y) / 64) % 2 === 0) {
        ctx.fillStyle = 'rgba(242,237,224,0.028)';
        ctx.fillRect(x, y, 64, 64);
      }
    }
  }
  ctx.strokeStyle = 'rgba(140,170,200,0.10)';
  ctx.lineWidth = 1;
  ctx.beginPath();
  for (let x = 0; x <= 1280; x += 64) { ctx.moveTo(x, 0); ctx.lineTo(x, 800); }
  for (let y = 0; y <= 800; y += 64) { ctx.moveTo(0, y); ctx.lineTo(1280, y); }
  ctx.stroke();
  // Pools of supermarket light.
  for (const [x, y, r] of [[330, 220, 300], [950, 220, 300], [640, 430, 340], [330, 650, 280], [950, 650, 280]]) {
    const g = ctx.createRadialGradient(x, y, 0, x, y, r);
    g.addColorStop(0, 'rgba(255,244,200,0.10)');
    g.addColorStop(1, 'rgba(255,244,200,0)');
    ctx.fillStyle = g;
    ctx.fillRect(x - r, y - r, r * 2, r * 2);
  }
  // Perimeter wall shelving framing the store.
  const rng = mulberry32(4242);
  ctx.fillStyle = '#13203d';
  ctx.fillRect(0, 0, 1280, 34);
  ctx.fillRect(0, 766, 1280, 34);
  ctx.fillRect(0, 0, 34, 800);
  ctx.fillRect(1246, 0, 34, 800);
  for (let i = 0; i < 190; i++) {
    const c = PRODUCT_COLORS[Math.floor(rng() * PRODUCT_COLORS.length)];
    ctx.globalAlpha = 0.55;
    ctx.fillStyle = c;
    const side = i % 4;
    if (side === 0) ctx.fillRect(8 + rng() * 1264, 6 + rng() * 20, 8 + rng() * 10, 9);
    else if (side === 1) ctx.fillRect(8 + rng() * 1264, 774 + rng() * 20, 8 + rng() * 10, 9);
    else if (side === 2) ctx.fillRect(6 + rng() * 20, 8 + rng() * 784, 9, 8 + rng() * 10);
    else ctx.fillRect(1254 + rng() * 20, 8 + rng() * 784, 9, 8 + rng() * 10);
  }
  ctx.globalAlpha = 1;
  ctx.strokeStyle = 'rgba(242,193,78,0.5)';
  ctx.lineWidth = 2;
  ctx.strokeRect(34, 34, 1212, 732);
}

function trackPath(ctx) {
  ctx.beginPath();
  ctx.moveTo(SAMPLES[0].x, SAMPLES[0].y);
  for (let i = 1; i < N; i++) ctx.lineTo(SAMPLES[i].x, SAMPLES[i].y);
  ctx.closePath();
}

function drawTrack(ctx) {
  // Staff corridor first, under the main aisle.
  ctx.lineCap = 'round';
  ctx.strokeStyle = '#232a1e';
  ctx.lineWidth = SHORT_HALF * 2 + 12;
  ctx.beginPath();
  ctx.moveTo(SHORTCUT.ax, SHORTCUT.ay);
  ctx.lineTo(SHORTCUT.bx, SHORTCUT.by);
  ctx.stroke();
  ctx.strokeStyle = '#3d4433';
  ctx.lineWidth = SHORT_HALF * 2;
  ctx.beginPath();
  ctx.moveTo(SHORTCUT.ax, SHORTCUT.ay);
  ctx.lineTo(SHORTCUT.bx, SHORTCUT.by);
  ctx.stroke();
  ctx.save();
  ctx.translate((SHORTCUT.ax + SHORTCUT.bx) / 2, (SHORTCUT.ay + SHORTCUT.by) / 2);
  ctx.rotate(Math.atan2(SHORTCUT.by - SHORTCUT.ay, SHORTCUT.bx - SHORTCUT.ax));
  ctx.setLineDash([14, 12]);
  ctx.strokeStyle = 'rgba(242,193,78,0.85)';
  ctx.lineWidth = 3;
  ctx.beginPath();
  ctx.moveTo(-130, -SHORT_HALF + 4);
  ctx.lineTo(130, -SHORT_HALF + 4);
  ctx.moveTo(-130, SHORT_HALF - 4);
  ctx.lineTo(130, SHORT_HALF - 4);
  ctx.stroke();
  ctx.setLineDash([]);
  text(ctx, 'STAFF ONLY', 0, 0, 17, 'rgba(242,193,78,0.95)');
  ctx.restore();
  // Crates guarding the corridor mouth.
  for (const [x, y, c] of [[262, 452, '#8a6d3b'], [288, 470, '#6d5630'], [408, 596, '#8a6d3b']]) {
    ctx.fillStyle = c;
    rr(ctx, x, y, 30, 30, 3); ctx.fill();
    ctx.strokeStyle = 'rgba(0,0,0,0.45)';
    ctx.lineWidth = 2;
    ctx.strokeRect(x + 3, y + 3, 24, 24);
    ctx.beginPath();
    ctx.moveTo(x, y); ctx.lineTo(x + 30, y + 30);
    ctx.moveTo(x + 30, y); ctx.lineTo(x, y + 30);
    ctx.stroke();
  }

  // Red/white kerbs, then the aisle surface over them.
  trackPath(ctx);
  ctx.strokeStyle = RED;
  ctx.lineWidth = HALF_W * 2 + 12;
  ctx.setLineDash([30, 30]);
  ctx.stroke();
  trackPath(ctx);
  ctx.strokeStyle = INK;
  ctx.lineDashOffset = 30;
  ctx.stroke();
  ctx.setLineDash([]);
  ctx.lineDashOffset = 0;
  trackPath(ctx);
  ctx.strokeStyle = '#2a3b42';
  ctx.lineWidth = HALF_W * 2;
  ctx.stroke();
  trackPath(ctx);
  ctx.strokeStyle = 'rgba(255,255,255,0.05)';
  ctx.lineWidth = HALF_W * 2 - 26;
  ctx.stroke();
  // Centre dashes.
  trackPath(ctx);
  ctx.strokeStyle = 'rgba(242,237,224,0.4)';
  ctx.lineWidth = 3;
  ctx.setLineDash([20, 24]);
  ctx.stroke();
  ctx.setLineDash([]);

  // Start/finish checker strip across the checkout straight.
  const s = SAMPLES[0];
  ctx.save();
  ctx.translate(s.x, s.y);
  ctx.rotate(Math.atan2(s.ty, s.tx));
  for (let row = 0; row < 2; row++) {
    for (let col = 0; col < 9; col++) {
      ctx.fillStyle = (row + col) % 2 ? '#101418' : INK;
      ctx.fillRect(row * 11 - 11, -HALF_W + col * 12, 11, 12);
    }
  }
  ctx.restore();
  text(ctx, 'START · FINISH →', 322, s.y + HALF_W + 24, 15, YELLOW);
}

function drawShelves(ctx) {
  SHELVES.forEach((shelf, si) => {
    ctx.fillStyle = 'rgba(0,0,0,0.45)';
    rr(ctx, shelf.x + 6, shelf.y + 9, shelf.w, shelf.h, 6); ctx.fill();
    ctx.fillStyle = '#1b2a4a';
    rr(ctx, shelf.x, shelf.y, shelf.w, shelf.h, 6); ctx.fill();
    ctx.fillStyle = '#24365e';
    rr(ctx, shelf.x, shelf.y, shelf.w, 20, 6); ctx.fill();
    ctx.fillRect(shelf.x, shelf.y + 14, shelf.w, 6);
    text(ctx, shelf.label, shelf.x + shelf.w / 2, shelf.y + 11, 15, INK);
    for (const g of STOCK[si]) {
      ctx.fillStyle = g.c;
      rr(ctx, g.x, g.y, g.w, g.h, 2); ctx.fill();
      ctx.fillStyle = 'rgba(255,255,255,0.35)';
      ctx.fillRect(g.x + 1, g.y + 1, g.w - 2, 3);
    }
    // Price-tag strip along the shelf front.
    ctx.fillStyle = YELLOW;
    ctx.fillRect(shelf.x, shelf.y + shelf.h - 7, shelf.w, 7);
    for (let x = shelf.x + 26; x < shelf.x + shelf.w - 10; x += 64) {
      text(ctx, shelf.price, x, shelf.y + shelf.h - 3.5, 8, '#201503', 'center', 900);
    }
    ctx.strokeStyle = shelf.accent;
    ctx.lineWidth = 2.5;
    rr(ctx, shelf.x, shelf.y, shelf.w, shelf.h, 6); ctx.stroke();
  });

  // Checkout counters by the finish, tills glowing.
  for (const [x, y] of [[618, 556], [778, 556]]) {
    ctx.fillStyle = 'rgba(0,0,0,0.4)';
    rr(ctx, x + 5, y + 7, 140, 34, 5); ctx.fill();
    ctx.fillStyle = '#31456e';
    rr(ctx, x, y, 140, 34, 5); ctx.fill();
    ctx.fillStyle = '#141c2e';
    rr(ctx, x + 8, y + 7, 86, 20, 3); ctx.fill();
    ctx.fillStyle = '#7bd88a';
    rr(ctx, x + 104, y + 4, 28, 20, 3); ctx.fill();
    text(ctx, '¥', x + 118, y + 15, 14, '#0b2b12');
    text(ctx, 'TILL', x + 51, y + 18, 11, 'rgba(242,237,224,0.75)');
  }
  // Parked shopping carts near the grid.
  for (const [x, y, a] of [[470, 596, 0.4], [806, 596, -0.3], [1010, 470, 1.2]]) {
    drawCartIcon(ctx, x, y, 30, a, 'rgba(190,215,235,0.9)');
  }
}

function drawSigns(ctx) {
  for (const sign of SIGNS) {
    const w = Math.max(150, sign.text.length * 17 + 30);
    ctx.strokeStyle = 'rgba(242,237,224,0.35)';
    ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.moveTo(sign.x - w / 2 + 14, sign.y - 26);
    ctx.lineTo(sign.x - w / 2 + 14, sign.y - 44);
    ctx.moveTo(sign.x + w / 2 - 14, sign.y - 26);
    ctx.lineTo(sign.x + w / 2 - 14, sign.y - 44);
    ctx.stroke();
    ctx.fillStyle = 'rgba(9,16,36,0.92)';
    rr(ctx, sign.x - w / 2, sign.y - 27, w, 54, 8); ctx.fill();
    ctx.strokeStyle = sign.c;
    ctx.lineWidth = 2.5;
    rr(ctx, sign.x - w / 2, sign.y - 27, w, 54, 8); ctx.stroke();
    text(ctx, sign.text, sign.x, sign.y - 9, sign.text.length > 9 ? 21 : 25, sign.c);
    text(ctx, sign.sub, sign.x, sign.y + 15, 11.5, 'rgba(242,237,224,0.85)', 'center', 700);
  }
}

export function drawCartIcon(ctx, x, y, size, angle = 0, color = '#37c8d9') {
  ctx.save();
  ctx.translate(x, y);
  ctx.rotate(angle);
  const s = size / 30;
  ctx.scale(s, s);
  ctx.strokeStyle = color;
  ctx.lineWidth = 2.6;
  ctx.beginPath();
  ctx.moveTo(-13, -9); ctx.lineTo(-9, -9); ctx.lineTo(-6, 6); ctx.lineTo(11, 6); ctx.lineTo(14, -7); ctx.lineTo(-8, -7);
  ctx.stroke();
  ctx.lineWidth = 1.6;
  ctx.beginPath();
  for (let i = -4; i <= 10; i += 4.5) { ctx.moveTo(i, -6); ctx.lineTo(i - 1, 5); }
  ctx.moveTo(-7, -1); ctx.lineTo(12.5, -1);
  ctx.stroke();
  ctx.fillStyle = color;
  ctx.beginPath(); ctx.arc(-4, 11, 3, 0, Math.PI * 2); ctx.fill();
  ctx.beginPath(); ctx.arc(9, 11, 3, 0, Math.PI * 2); ctx.fill();
  ctx.restore();
}

export function drawItemIcon(ctx, item, x, y, size) {
  ctx.save();
  ctx.translate(x, y);
  const s = size / 34;
  ctx.scale(s, s);
  if (item === 'banana') {
    ctx.strokeStyle = '#ffd93b';
    ctx.lineWidth = 6;
    ctx.lineCap = 'round';
    for (const a of [-0.8, 0, 0.8]) {
      ctx.beginPath();
      ctx.moveTo(0, -4);
      ctx.quadraticCurveTo(Math.sin(a) * 13, 2, Math.sin(a) * 16, 13);
      ctx.stroke();
    }
    ctx.fillStyle = '#7a5a12';
    ctx.fillRect(-2.5, -11, 5, 7);
  } else if (item === 'milk') {
    ctx.fillStyle = INK;
    rr(ctx, -9, -6, 18, 20, 2); ctx.fill();
    ctx.beginPath();
    ctx.moveTo(-9, -6); ctx.lineTo(0, -15); ctx.lineTo(9, -6); ctx.closePath();
    ctx.fillStyle = '#37c8d9'; ctx.fill();
    ctx.fillStyle = RED;
    ctx.fillRect(-9, 3, 18, 5);
    text(ctx, 'MILK', 0, 11.5, 6.5, '#24365e');
  } else if (item === 'cart') {
    drawCartIcon(ctx, 0, 0, 36, 0, '#37c8d9');
  } else if (item === 'tag') {
    ctx.rotate(-0.5);
    ctx.fillStyle = '#ff5964';
    ctx.beginPath();
    ctx.moveTo(-14, -8); ctx.lineTo(4, -8); ctx.lineTo(15, 3); ctx.lineTo(4, 14); ctx.lineTo(-14, 14);
    ctx.closePath(); ctx.fill();
    ctx.fillStyle = '#0b132b';
    ctx.beginPath(); ctx.arc(8, 3, 3.2, 0, Math.PI * 2); ctx.fill();
    text(ctx, '-50%', -4, 3, 10, INK);
  }
  ctx.restore();
}

function drawBoxes(ctx, state) {
  for (const box of state.boxes) {
    if (!box.active) {
      ctx.strokeStyle = 'rgba(242,193,78,0.25)';
      ctx.lineWidth = 2;
      rr(ctx, box.x - 13, box.y - 13, 26, 26, 7); ctx.stroke();
      continue;
    }
    const pulse = 1 + Math.sin(state.time * 5 + box.x * 0.05) * 0.09;
    ctx.save();
    ctx.translate(box.x, box.y);
    ctx.scale(pulse, pulse);
    const g = ctx.createRadialGradient(0, 0, 2, 0, 0, 25);
    g.addColorStop(0, 'rgba(242,193,78,0.5)');
    g.addColorStop(1, 'rgba(242,193,78,0)');
    ctx.fillStyle = g;
    ctx.beginPath(); ctx.arc(0, 0, 25, 0, Math.PI * 2); ctx.fill();
    ctx.fillStyle = '#f7b731';
    rr(ctx, -14, -14, 28, 28, 8); ctx.fill();
    ctx.strokeStyle = '#fff3c4';
    ctx.lineWidth = 2.5;
    rr(ctx, -14, -14, 28, 28, 8); ctx.stroke();
    text(ctx, '?', 0, 1, 23, '#5c3a00');
    ctx.restore();
  }
  for (const peel of state.bananas) {
    ctx.fillStyle = 'rgba(0,0,0,0.35)';
    ctx.beginPath(); ctx.ellipse(peel.x, peel.y + 5, 13, 5, 0, 0, Math.PI * 2); ctx.fill();
    drawItemIcon(ctx, 'banana', peel.x, peel.y, 30);
  }
}

function drawKart(ctx, kart, state) {
  ctx.save();
  ctx.translate(kart.x, kart.y);
  ctx.fillStyle = 'rgba(0,0,0,0.42)';
  ctx.beginPath(); ctx.ellipse(3, 6, 23, 13, kart.angle, 0, Math.PI * 2); ctx.fill();
  ctx.rotate(kart.angle);
  // Wheels.
  ctx.fillStyle = '#11151c';
  for (const [wx, wy] of [[13, -15], [13, 15], [-13, -15], [-13, 15]]) {
    rr(ctx, wx - 6, wy - 4.5, 12, 9, 3); ctx.fill();
  }
  // Body with nose and side pods.
  const g = ctx.createLinearGradient(-20, 0, 22, 0);
  g.addColorStop(0, kart.dark);
  g.addColorStop(0.55, kart.color);
  g.addColorStop(1, kart.color);
  ctx.fillStyle = g;
  rr(ctx, -20, -13, 42, 26, 9); ctx.fill();
  ctx.beginPath();
  ctx.moveTo(14, -10); ctx.lineTo(27, 0); ctx.lineTo(14, 10); ctx.closePath();
  ctx.fill();
  ctx.fillStyle = 'rgba(255,255,255,0.85)';
  ctx.fillRect(-4, -13, 5, 26);
  // Spoiler.
  ctx.fillStyle = kart.dark;
  rr(ctx, -24, -15, 7, 30, 3); ctx.fill();
  // Seat and driver.
  ctx.fillStyle = '#1a2233';
  rr(ctx, -13, -9, 17, 18, 5); ctx.fill();
  ctx.fillStyle = kart.dark;
  ctx.beginPath(); ctx.arc(-4, 0, 8.5, 0, Math.PI * 2); ctx.fill();
  ctx.fillStyle = kart.color;
  ctx.beginPath(); ctx.arc(-3, 0, 7.4, 0, Math.PI * 2); ctx.fill();
  ctx.fillStyle = '#d9f4ff';
  rr(ctx, 1, -5.5, 5, 11, 2.5); ctx.fill();
  ctx.fillStyle = 'rgba(255,255,255,0.9)';
  ctx.beginPath(); ctx.arc(-5, -3, 2.2, 0, Math.PI * 2); ctx.fill();
  ctx.restore();

  if (kart.shieldT > 0) {
    ctx.strokeStyle = 'rgba(55,200,217,0.9)';
    ctx.lineWidth = 3;
    ctx.beginPath(); ctx.arc(kart.x, kart.y, 30, 0, Math.PI * 2); ctx.stroke();
    ctx.strokeStyle = 'rgba(55,200,217,0.35)';
    ctx.lineWidth = 7;
    ctx.beginPath(); ctx.arc(kart.x, kart.y, 30, state.time * 3, state.time * 3 + 4.2); ctx.stroke();
  }
  if (kart.slowT > 0) drawItemIcon(ctx, 'tag', kart.x, kart.y - 34, 30);
  if (kart.spinT > 0) text(ctx, '✦ ✦', kart.x, kart.y - 44, 16, '#ffd93b');
  if (kart.isPlayer) {
    const bob = Math.sin(state.time * 6) * 3;
    ctx.fillStyle = '#fff';
    ctx.beginPath();
    ctx.moveTo(kart.x, kart.y - 27 + bob);
    ctx.lineTo(kart.x - 8, kart.y - 39 + bob);
    ctx.lineTo(kart.x + 8, kart.y - 39 + bob);
    ctx.closePath(); ctx.fill();
    outlined(ctx, 'YOU', kart.x, kart.y - 50 + bob, 15, '#ffffff', '#8f1d2c', 5);
  } else {
    outlined(ctx, kart.name, kart.x, kart.y - 26, 11.5, 'rgba(242,237,224,0.92)', 'rgba(11,19,43,0.85)', 4);
  }
}

function drawParticles(ctx, state) {
  for (const p of state.particles) {
    const a = Math.max(0, p.life / p.maxLife);
    ctx.globalAlpha = a;
    ctx.fillStyle = p.color;
    if (p.kind === 'confetti') {
      ctx.save();
      ctx.translate(p.x, p.y);
      ctx.rotate(p.x * 0.05 + state.time * 4);
      ctx.fillRect(-p.size / 2, -p.size / 4, p.size, p.size / 2);
      ctx.restore();
    } else if (p.kind === 'star') {
      text(ctx, '✦', p.x, p.y, p.size * 2.4, p.color);
    } else {
      ctx.beginPath();
      ctx.arc(p.x, p.y, p.size * (p.kind === 'flame' ? a : 1), 0, Math.PI * 2);
      ctx.fill();
    }
  }
  ctx.globalAlpha = 1;
}

function panel(ctx, x, y, w, h) {
  ctx.fillStyle = 'rgba(8,14,32,0.88)';
  rr(ctx, x, y, w, h, 12); ctx.fill();
  ctx.strokeStyle = 'rgba(242,193,78,0.65)';
  ctx.lineWidth = 2;
  rr(ctx, x, y, w, h, 12); ctx.stroke();
}

function drawHUD(ctx, state) {
  const p = state.player;
  // Lap and times, top-left.
  panel(ctx, 14, 44, 196, 104);
  text(ctx, 'LAP', 34, 68, 15, 'rgba(242,237,224,0.75)', 'left', 700);
  text(ctx, `${Math.min(p.lap, TOTAL_LAPS)} / ${TOTAL_LAPS}`, 118, 70, 34, YELLOW);
  text(ctx, `TIME  ${fmtTime(state.raceTime)}`, 30, 104, 16, INK, 'left', 700);
  text(ctx, `BEST  ${fmtTime(p.bestLap)}`, 30, 128, 16, 'rgba(242,237,224,0.8)', 'left', 700);

  // Position and standings, top-right.
  panel(ctx, 1070, 44, 196, 168);
  text(ctx, 'POS', 1090, 68, 15, 'rgba(242,237,224,0.75)', 'left', 700);
  text(ctx, `${p.position} / 4`, 1180, 70, 34, p.position === 1 ? '#7bd88a' : YELLOW);
  const sorted = [...state.karts].sort((a, b) => a.position - b.position);
  sorted.forEach((k, i) => {
    const y = 108 + i * 26;
    if (k.isPlayer) {
      ctx.fillStyle = 'rgba(230,57,70,0.28)';
      rr(ctx, 1080, y - 11, 176, 22, 6); ctx.fill();
    }
    text(ctx, `${k.position}`, 1094, y, 15, INK);
    ctx.fillStyle = k.color;
    ctx.beginPath(); ctx.arc(1116, y, 7, 0, Math.PI * 2); ctx.fill();
    text(ctx, k.name, 1130, y, 14.5, INK, 'left', 700);
    text(ctx, k.finished ? 'FIN' : `L${Math.min(k.lap, TOTAL_LAPS)}`, 1244, y, 13, 'rgba(242,237,224,0.75)', 'right', 700);
  });

  // Item slot, bottom-left.
  panel(ctx, 14, 664, 224, 104);
  text(ctx, 'ITEM  [E]', 30, 686, 14, 'rgba(242,237,224,0.75)', 'left', 700);
  if (p.item) {
    drawItemIcon(ctx, p.item, 58, 726, 52);
    text(ctx, ITEMS[p.item].name, 92, 716, 16.5, ITEMS[p.item].color, 'left');
    text(ctx, ITEMS[p.item].hint, 92, 740, 11.5, 'rgba(242,237,224,0.8)', 'left', 600);
  } else {
    text(ctx, '?', 58, 728, 38, 'rgba(242,237,224,0.35)');
    text(ctx, 'grab a ? basket', 92, 728, 13, 'rgba(242,237,224,0.65)', 'left', 600);
  }

  // Speed gauge, bottom-right.
  panel(ctx, 1070, 664, 196, 104);
  const kmh = Math.round(Math.abs(p.speedF) * 0.36);
  const frac = Math.min(1, Math.abs(p.speedF) / 420);
  ctx.lineWidth = 11;
  ctx.lineCap = 'round';
  ctx.strokeStyle = 'rgba(242,237,224,0.18)';
  ctx.beginPath(); ctx.arc(1168, 750, 46, Math.PI, Math.PI * 2); ctx.stroke();
  ctx.strokeStyle = p.boostT > 0 ? '#ff9f1c' : '#37c8d9';
  ctx.beginPath(); ctx.arc(1168, 750, 46, Math.PI, Math.PI + Math.PI * frac); ctx.stroke();
  text(ctx, `${kmh}`, 1168, 732, 32, INK);
  text(ctx, 'km/h', 1168, 756, 12.5, 'rgba(242,237,224,0.75)', 'center', 700);
  if (p.boostT > 0) text(ctx, 'BOOST!', 1168, 684, 16, '#ff9f1c');

  // Controls reminder, bottom centre under the checkout sign.
  if (!state.caption) {
    text(ctx, 'W/↑ drive · A D steer · S brake · SPACE drift · E item · R restart · M mute',
      640, 786, 13.5, 'rgba(242,237,224,0.72)', 'center', 600);
  }

  if (state.messageT > 0 && state.message) {
    outlined(ctx, state.message, 640, 356, 44, YELLOW, '#0b132b', 10);
  }
  if (p.wrongWay && state.phase === 'race' && Math.floor(state.time * 3) % 2 === 0) {
    outlined(ctx, 'WRONG WAY!', 640, 300, 40, '#ff5964', '#0b132b', 10);
  }
  if (state.caption) {
    ctx.fillStyle = 'rgba(8,14,32,0.9)';
    const w = state.caption.length * 10.5 + 44;
    rr(ctx, 640 - w / 2, 742, w, 34, 17); ctx.fill();
    ctx.strokeStyle = YELLOW;
    ctx.lineWidth = 2;
    rr(ctx, 640 - w / 2, 742, w, 34, 17); ctx.stroke();
    text(ctx, state.caption, 640, 760, 16.5, INK);
  }
}

function drawTitle(ctx, state) {
  const g = ctx.createLinearGradient(0, 250, 0, 560);
  g.addColorStop(0, 'rgba(7,13,31,0)');
  g.addColorStop(0.25, 'rgba(7,13,31,0.82)');
  g.addColorStop(0.78, 'rgba(7,13,31,0.82)');
  g.addColorStop(1, 'rgba(7,13,31,0)');
  ctx.fillStyle = g;
  ctx.fillRect(0, 250, 1280, 310);
  outlined(ctx, 'AISLE RUSH', 640, 338, 92, YELLOW, RED, 14);
  text(ctx, '· MIDNIGHT SUPERMARKET GP ·', 640, 396, 24, INK);
  text(ctx, 'The store is closed. The karts are not. 3 laps around the shelves — first to checkout wins.',
    640, 432, 17.5, 'rgba(242,237,224,0.92)', 'center', 600);
  const chips = ['4 KARTS', '3 LAPS', '? ITEM BASKETS', 'STAFF-ONLY SHORTCUT', 'DRIFT = BOOST'];
  let cx = 640 - chips.reduce((a, c) => a + c.length * 9.5 + 34, 0) / 2;
  for (const chip of chips) {
    const w = chip.length * 9.5 + 26;
    ctx.fillStyle = 'rgba(242,193,78,0.16)';
    rr(ctx, cx, 456, w, 30, 15); ctx.fill();
    ctx.strokeStyle = 'rgba(242,193,78,0.8)';
    ctx.lineWidth = 1.6;
    rr(ctx, cx, 456, w, 30, 15); ctx.stroke();
    text(ctx, chip, cx + w / 2, 472, 14, YELLOW);
    cx += w + 8;
  }
  if (Math.floor(state.time * 1.6) % 2 === 0) {
    outlined(ctx, 'PRESS ENTER TO RACE', 640, 522, 30, '#ffffff', '#8f1d2c', 8);
  }
}

function drawCountdown(ctx, state) {
  const n = Math.ceil(state.countT);
  for (let i = 0; i < 3; i++) {
    ctx.fillStyle = n <= 3 - i ? RED : 'rgba(242,237,224,0.25)';
    ctx.beginPath(); ctx.arc(590 + i * 50, 262, 17, 0, Math.PI * 2); ctx.fill();
    ctx.strokeStyle = 'rgba(11,19,43,0.8)';
    ctx.lineWidth = 3;
    ctx.stroke();
  }
  outlined(ctx, `${n}`, 640, 392, 130, YELLOW, '#0b132b', 16);
  ctx.fillStyle = 'rgba(8,14,32,0.88)';
  rr(ctx, 640 - 262, 454, 524, 36, 18); ctx.fill();
  text(ctx, 'ON THE GRID — 3 LAPS, FIRST TO CHECKOUT', 640, 473, 19, INK);
}

function drawFinished(ctx, state) {
  const p = state.player;
  const sorted = [...state.karts].sort((a, b) => a.position - b.position);
  ctx.fillStyle = '#0a1226';
  rr(ctx, 390, 178, 500, 408, 14); ctx.fill();
  ctx.strokeStyle = YELLOW;
  ctx.lineWidth = 2.5;
  rr(ctx, 390, 178, 500, 408, 14); ctx.stroke();
  outlined(ctx, 'FINISH!', 640, 230, 58, YELLOW, RED, 10);
  text(ctx, p.position === 1 ? 'YOU WIN THE MIDNIGHT GP!' : `YOU FINISHED ${p.position}${['', 'ST', 'ND', 'RD', 'TH'][p.position]}`,
    640, 278, 24, p.position === 1 ? '#7bd88a' : INK);
  sorted.forEach((k, i) => {
    const y = 330 + i * 48;
    if (k.isPlayer) {
      ctx.fillStyle = 'rgba(230,57,70,0.3)';
      rr(ctx, 420, y - 20, 440, 40, 9); ctx.fill();
    }
    text(ctx, `${k.position}`, 452, y, 24, YELLOW);
    ctx.fillStyle = k.color;
    ctx.beginPath(); ctx.arc(492, y, 11, 0, Math.PI * 2); ctx.fill();
    text(ctx, k.name, 516, y, 21, INK, 'left');
    text(ctx, k.finished ? fmtTime(k.finishTime) : `LAP ${Math.min(k.lap, TOTAL_LAPS)}/${TOTAL_LAPS}`,
      848, y, 19, 'rgba(242,237,224,0.88)', 'right', 700);
  });
  text(ctx, `YOUR BEST LAP  ${fmtTime(p.bestLap)}`, 640, 534, 17, 'rgba(242,237,224,0.9)', 'center', 700);
  if (Math.floor(state.time * 1.6) % 2 === 0) {
    text(ctx, 'PRESS R TO RACE AGAIN', 640, 564, 18, YELLOW);
  }
}

export function drawScene(ctx, state) {
  drawFloor(ctx);
  drawTrack(ctx);
  drawShelves(ctx);
  drawSigns(ctx);
  drawBoxes(ctx, state);
  drawParticles(ctx, state);
  const sorted = [...state.karts].sort((a, b) => a.y - b.y);
  for (const kart of sorted) drawKart(ctx, kart, state);
  // Vignette.
  const v = ctx.createRadialGradient(640, 400, 420, 640, 400, 860);
  v.addColorStop(0, 'rgba(0,0,0,0)');
  v.addColorStop(1, 'rgba(0,0,0,0.42)');
  ctx.fillStyle = v;
  ctx.fillRect(0, 0, 1280, 800);
  drawHUD(ctx, state);
  if (state.phase === 'title') drawTitle(ctx, state);
  else if (state.phase === 'countdown') drawCountdown(ctx, state);
  else if (state.phase === 'finished') drawFinished(ctx, state);
}
