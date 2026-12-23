// main.js — game loop, keyboard input, state machine glue, deterministic
// screenshot states (?shot=1..4) and a logic self-test (?selftest=1) that
// auto-drives a full race and checks laps, items, spins and the finish.

import { SAMPLES, N, nearestIndex, sampleAt, TOTAL_LAPS } from './track.js';
import { createRace, startCountdown, stepRace, useItem, updateStandings, aiInput, rollItem } from './race.js';
import { drawScene } from './render.js';
import { ensureAudio, toggleMute, sfx } from './audio.js';

const canvas = document.getElementById('game');
const ctx = canvas.getContext('2d');
const params = new URLSearchParams(location.search);

let state = createRace();
const keys = new Set();
let shotMode = false;

function playerInput() {
  return {
    up: keys.has('KeyW') || keys.has('ArrowUp'),
    down: keys.has('KeyS') || keys.has('ArrowDown'),
    left: keys.has('KeyA') || keys.has('ArrowLeft'),
    right: keys.has('KeyD') || keys.has('ArrowRight'),
    drift: keys.has('Space') || keys.has('ShiftLeft') || keys.has('ShiftRight'),
  };
}

function drainEvents() {
  for (const ev of state.events) {
    const mine = ev.kart && ev.kart.isPlayer;
    if (ev.type === 'count') sfx.count(false);
    else if (ev.type === 'go') sfx.count(true);
    else if (ev.type === 'pickup' && mine) sfx.pickup();
    else if (ev.type === 'boost' && mine) sfx.boost();
    else if (ev.type === 'driftBoost' && mine) sfx.driftBoost();
    else if (ev.type === 'spin' && mine) sfx.spin();
    else if (ev.type === 'shield' && mine) sfx.shield();
    else if (ev.type === 'shieldBlock' && mine) sfx.shield();
    else if (ev.type === 'tag') sfx.tag();
    else if (ev.type === 'bump' && mine) sfx.bump();
    else if (ev.type === 'lap') sfx.lap();
    else if (ev.type === 'finish') sfx.finish(state.player.position === 1);
  }
  state.events.length = 0;
}

window.addEventListener('keydown', (e) => {
  if (['ArrowUp', 'ArrowDown', 'ArrowLeft', 'ArrowRight', 'Space'].includes(e.code)) e.preventDefault();
  ensureAudio();
  if (e.repeat) return;
  keys.add(e.code);
  if (shotMode) return;
  if (e.code === 'Enter' && state.phase === 'title') startCountdown(state);
  else if (e.code === 'KeyR' && state.phase !== 'title') {
    state = createRace();
    startCountdown(state);
  } else if ((e.code === 'KeyE' || e.code === 'KeyF') && state.phase === 'race') {
    useItem(state, state.player);
  } else if (e.code === 'KeyM') {
    state.message = toggleMute() ? 'SOUND OFF' : 'SOUND ON';
    state.messageT = 1.2;
  }
});
window.addEventListener('keyup', (e) => keys.delete(e.code));
canvas.addEventListener('pointerdown', () => {
  ensureAudio();
  if (!shotMode && state.phase === 'title') startCountdown(state);
});

// ---- deterministic screenshot states -------------------------------------

function place(kart, x, y, lane, totalIdx, angleBias = 0) {
  const idx = nearestIndex(x, y);
  const s = SAMPLES[idx];
  kart.x = s.x - s.ty * lane;
  kart.y = s.y + s.tx * lane;
  kart.angle = Math.atan2(s.ty, s.tx) + angleBias;
  kart.idx = idx;
  kart.prevIdx = idx;
  kart.totalIdx = totalIdx;
  kart.vx = Math.cos(kart.angle) * kart.speedF;
  kart.vy = Math.sin(kart.angle) * kart.speedF;
}
function byName(name) { return state.karts.find((k) => k.name === name); }
function smokeTrail(kart, color, n = 16) {
  for (let i = 0; i < n; i++) {
    state.particles.push({
      x: kart.x - Math.cos(kart.angle) * (16 + i * 7) + (i % 3 - 1) * 5,
      y: kart.y - Math.sin(kart.angle) * (16 + i * 7) + (i % 2) * 6,
      vx: 0, vy: -6, life: 0.62 - i * 0.025, maxLife: 0.9,
      size: 4.5 + i * 0.55, color, kind: 'smoke',
    });
  }
}

function applyShot(n) {
  shotMode = true;
  state = createRace();
  state.time = 12.34;
  const you = byName('YOU'), mochi = byName('MOCHI'), pudding = byName('PUDDING'), taro = byName('TARO');
  if (n === 1) {
    state.phase = 'countdown';
    state.countT = 2.6;
    state.caption = '1 · THE GRID — 4 KARTS, 3 LAPS AROUND THE SHELVES';
  } else if (n === 2) {
    state.phase = 'race';
    state.raceTime = 7.4;
    you.lap = 1; you.item = 'milk'; you.speedF = 258;
    you.drifting = true; you.driftCharge = 0.85;
    place(you, 582, 160, -16, 400, 0.48);
    mochi.speedF = 272; mochi.lap = 1;
    place(mochi, 478, 170, -28, 448, 0.1);
    pudding.speedF = 261; pudding.lap = 1;
    place(pudding, 706, 158, -26, 362, -0.06);
    taro.speedF = 244; taro.lap = 1;
    place(taro, 832, 166, 6, 316, 0);
    smokeTrail(you, '#37c8d9');
    state.message = 'DRIFT BOOST READY!';
    state.messageT = 2;
    state.caption = '2 · DRIFTING THE AISLES — LAP 1/3, ? BASKETS, MILK BOOST';
  } else if (n === 3) {
    state.phase = 'race';
    state.raceTime = 16.8;
    you.lap = 2; you.speedF = 392; you.boostT = 1.6; you.shieldT = 5;
    place(you, 798, 650, -14, 1180, -0.05);
    mochi.lap = 2; mochi.speedF = 60; mochi.spinT = 0.8;
    place(mochi, 586, 656, -20, 1104, 0.9);
    pudding.lap = 2; pudding.speedF = 150; pudding.slowT = 2;
    place(pudding, 688, 652, 22, 1146, 0);
    taro.lap = 2; taro.speedF = 276; taro.item = 'banana';
    place(taro, 466, 652, 18, 1062, 0);
    state.bananas.push(
      { x: you.x - 52, y: you.y + 16, owner: you.id, age: 2 },
      { x: 640, y: 622, owner: taro.id, age: 3 },
    );
    smokeTrail(you, '#ff9f1c', 12);
    state.message = 'PRICE TAG ON PUDDING!';
    state.messageT = 2;
    state.caption = '3 · ITEM CHAOS — BANANA OUT, CART SHIELD UP, POS 1/4';
  } else if (n === 4) {
    state.phase = 'finished';
    state.raceTime = 31.8;
    you.lap = TOTAL_LAPS + 1; you.finished = true; you.finishTime = 31.8;
    you.bestLap = 10.2; you.speedF = 240;
    place(you, 700, 654, -12, 2345, -0.04);
    mochi.lap = 3; mochi.speedF = 290;
    place(mochi, 560, 656, 20, 2288, 0);
    pudding.lap = 3; pudding.speedF = 275;
    place(pudding, 470, 654, -24, 2240, 0.05);
    taro.lap = 3; taro.speedF = 258;
    place(taro, 380, 648, 14, 2196, 0);
    for (let i = 0; i < 70; i++) {
      state.particles.push({
        x: 240 + (i * 53) % 800, y: 90 + (i * 97) % 420,
        vx: 0, vy: 40, life: 2.4, maxLife: 2.4, size: 5 + (i % 4),
        color: ['#f2c14e', '#e63946', '#37c8d9', '#b388ff', '#7bd88a'][i % 5],
        kind: 'confetti',
      });
    }
    state.caption = '4 · FINISH — FIRST TO CHECKOUT WINS THE MIDNIGHT GP';
  }
  updateStandings(state);
  drawScene(ctx, state);
}

// ---- logic self-test ------------------------------------------------------

function selftest() {
  const results = [];
  const check = (name, ok) => results.push(`${ok ? 'PASS' : 'FAIL'} ${name}`);

  // Full auto-driven race: laps, finish order, item economy.
  const s = createRace(777);
  startCountdown(s);
  const counts = {};
  let steps = 0;
  while (s.phase !== 'finished' && steps < 60 * 300) {
    const input = s.phase === 'race' ? aiInput(s, s.player, 1 / 60) : {};
    if (s.phase === 'race' && s.player.item && s.player.itemAge > 1) useItem(s, s.player);
    stepRace(s, 1 / 60, input);
    for (const ev of s.events) counts[ev.type] = (counts[ev.type] || 0) + 1;
    s.events.length = 0;
    steps++;
  }
  check('race finishes', s.phase === 'finished');
  check('player completes 3 laps', s.player.finished && s.player.lap > TOTAL_LAPS);
  check('race time sane 20-90s', s.player.finishTime > 20 && s.player.finishTime < 90);
  check('items picked up', (counts.pickup || 0) >= 4);
  check('best lap recorded', s.player.bestLap > 6);
  check('winner decided', !!s.winner);

  // Checkpoint honesty: crossing the line without checkpoints counts nothing.
  const s2 = createRace(31);
  startCountdown(s2);
  for (let i = 0; i < 60 * 5; i++) stepRace(s2, 1 / 60, {});
  const k = s2.player;
  const before = sampleAt(N - 20);
  k.x = before.x; k.y = before.y; k.idx = N - 20; k.prevIdx = N - 20;
  k.vx = 300; k.vy = 0; k.angle = 0;
  for (let i = 0; i < 90; i++) stepRace(s2, 1 / 60, { up: true });
  check('no lap without checkpoints', k.lap === 1);

  // Banana peel spins an unshielded kart; the cart shield blocks one.
  const s3 = createRace(97);
  startCountdown(s3);
  for (let i = 0; i < 60 * 5; i++) stepRace(s3, 1 / 60, {});
  const victim = s3.karts[0];
  s3.bananas.push({ x: victim.x, y: victim.y, owner: 99, age: 5 });
  stepRace(s3, 1 / 60, {});
  check('banana spins kart', victim.spinT > 0);
  const shielded = s3.karts[2];
  shielded.shieldT = 5;
  s3.bananas.push({ x: shielded.x, y: shielded.y, owner: 99, age: 5 });
  stepRace(s3, 1 / 60, {});
  check('cart shield blocks peel', shielded.spinT <= 0 && shielded.shieldT === 0);

  // Comeback rolls: last place finds milk far more often than the leader.
  let leaderMilk = 0, lastMilk = 0;
  const rngA = createRace(5).rng, rngB = createRace(5).rng;
  for (let i = 0; i < 4000; i++) {
    if (rollItem(1, rngA) === 'milk') leaderMilk++;
    if (rollItem(4, rngB) === 'milk') lastMilk++;
  }
  check('comeback item weighting', lastMilk > leaderMilk * 1.6);

  const passed = results.filter((r) => r.startsWith('PASS')).length;
  document.title = `SELFTEST ${passed}/${results.length} ${results.join(' · ')}`;
  state.caption = `SELFTEST ${passed}/${results.length} — ${s.player.finishTime.toFixed(1)}s race, pickups ${counts.pickup || 0}`;
  drawScene(ctx, state);
  return results;
}

// ---- boot -----------------------------------------------------------------

const shot = params.get('shot');
if (shot) {
  applyShot(Number(shot));
} else if (params.has('selftest')) {
  shotMode = true;
  selftest();
} else {
  let last = performance.now();
  let acc = 0;
  const frame = (now) => {
    acc += Math.min(0.1, (now - last) / 1000);
    last = now;
    while (acc >= 1 / 60) {
      stepRace(state, 1 / 60, playerInput());
      acc -= 1 / 60;
    }
    drainEvents();
    drawScene(ctx, state);
    requestAnimationFrame(frame);
  };
  requestAnimationFrame(frame);
}

// Small handle for automated play-testing in a real browser.
window.__aisle = {
  get state() { return state; },
  summary() {
    const p = state.player;
    return {
      phase: state.phase, raceTime: +state.raceTime.toFixed(2),
      lap: p.lap, position: p.position, item: p.item,
      speed: Math.round(p.speedF), x: Math.round(p.x), y: Math.round(p.y),
      finished: p.finished,
    };
  },
  autopilot() { return aiInput(state, state.player, 0); },
};
