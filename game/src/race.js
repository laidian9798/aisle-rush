// race.js — kart physics (grip, drift, mini-turbo), AI rivals that follow
// the racing line, supermarket items with comeback-weighted rolls, ordered
// checkpoints for honest laps, and standings. Pure simulation: main.js
// feeds it input and fixed timesteps, render.js draws what it leaves behind.

import {
  SAMPLES, N, HALF_W, TOTAL_LAPS, CHECKPOINTS, clearance, nearestIndex,
  sampleAt, itemBoxSpots, mulberry32,
} from './track.js';

export const ITEMS = {
  banana: { name: 'BANANA PEEL', hint: 'drop it behind you', color: '#ffd93b' },
  milk: { name: 'MILK BOOST', hint: '2s of fresh speed', color: '#f2ede0' },
  cart: { name: 'CART SHIELD', hint: 'shield + rival bump', color: '#37c8d9' },
  tag: { name: 'PRICE TAG', hint: 'kart ahead slows down', color: '#ff5964' },
};

const DRIVERS = [
  { name: 'MOCHI', color: '#f2c14e', dark: '#a87b1e', skill: 278 },
  { name: 'YOU', color: '#e63946', dark: '#8f1d2c', skill: 282 },
  { name: 'PUDDING', color: '#37c8d9', dark: '#1d7f8c', skill: 284 },
  { name: 'TARO', color: '#b388ff', dark: '#6d4bb5', skill: 272 },
];
// Grid slots behind the line: [samples back, lane offset]. You start 3rd.
const GRID = [[-14, -28], [-14, 28], [-46, -28], [-46, 28]];
const ORDER = [0, 2, 1, 3]; // MOCHI, PUDDING, YOU, TARO on the grid

export function createRace(seed = 20261223) {
  const rng = mulberry32(seed);
  const karts = ORDER.map((driverIdx, slot) => {
    const d = DRIVERS[driverIdx];
    const [back, lane] = GRID[slot];
    const s = sampleAt(back);
    return {
      id: slot, name: d.name, color: d.color, dark: d.dark,
      isPlayer: d.name === 'YOU', skill: d.skill,
      x: s.x - s.ty * lane, y: s.y + s.tx * lane,
      vx: 0, vy: 0, angle: Math.atan2(s.ty, s.tx),
      idx: ((back % N) + N) % N, totalIdx: back,
      lap: 1, nextCp: 0, position: slot + 1,
      item: null, itemAge: 0, aiUseIn: 2 + rng() * 3,
      boostT: 0, spinT: 0, slowT: 0, shieldT: 0,
      drifting: false, driftCharge: 0, speedF: 0, wrongWay: false,
      finished: false, finishTime: 0, lapStart: 0, lastLap: 0, bestLap: 0,
      bumpCool: 0, laneSeed: rng() * Math.PI * 2,
    };
  });
  return {
    phase: 'title', time: 0, raceTime: 0, countT: 0, lastCount: 4,
    karts, player: karts.find((k) => k.isPlayer),
    boxes: itemBoxSpots().map((b) => ({ ...b, active: true, respawnT: 0 })),
    bananas: [], particles: [], events: [], rng,
    message: '', messageT: 0, winner: null,
  };
}

export function startCountdown(state) {
  state.phase = 'countdown';
  state.countT = 3.999;
  state.lastCount = 4;
}

function emit(state, type, kart) { state.events.push({ type, kart }); }
function say(state, text, secs = 1.6) { state.message = text; state.messageT = secs; }

function addParticles(state, x, y, n, color, speed, life, size, kind = 'dot') {
  for (let i = 0; i < n; i++) {
    const a = state.rng() * Math.PI * 2;
    const v = speed * (0.3 + state.rng() * 0.7);
    state.particles.push({
      x, y, vx: Math.cos(a) * v, vy: Math.sin(a) * v,
      life: life * (0.6 + state.rng() * 0.7), maxLife: life,
      size: size * (0.6 + state.rng() * 0.8), color, kind,
    });
  }
}

// Comeback weighting: the leader mostly finds banana peels, last place
// finds the good stuff. That is what keeps four karts in one race.
export function rollItem(position, rng) {
  const table = [
    [['banana', 0.55], ['milk', 0.2], ['cart', 0.15], ['tag', 0.1]],
    [['banana', 0.3], ['milk', 0.35], ['cart', 0.2], ['tag', 0.15]],
    [['banana', 0.18], ['milk', 0.4], ['cart', 0.24], ['tag', 0.18]],
    [['banana', 0.1], ['milk', 0.45], ['cart', 0.28], ['tag', 0.17]],
  ][Math.max(0, Math.min(3, position - 1))];
  let r = rng();
  for (const [item, p] of table) { if (r < p) return item; r -= p; }
  return 'milk';
}

export function useItem(state, kart) {
  if (!kart.item || kart.spinT > 0 || kart.finished) return;
  const item = kart.item;
  kart.item = null;
  if (item === 'banana') {
    const bx = kart.x - Math.cos(kart.angle) * 34;
    const by = kart.y - Math.sin(kart.angle) * 34;
    state.bananas.push({ x: bx, y: by, owner: kart.id, age: 0 });
    emit(state, 'drop', kart);
  } else if (item === 'milk') {
    kart.boostT = Math.max(kart.boostT, 2.1);
    emit(state, 'boost', kart);
  } else if (item === 'cart') {
    kart.shieldT = 7;
    emit(state, 'shield', kart);
  } else if (item === 'tag') {
    const ahead = state.karts
      .filter((k) => k !== kart && !k.finished && k.totalIdx > kart.totalIdx)
      .sort((a, b) => a.totalIdx - b.totalIdx)[0]
      || state.karts.filter((k) => k !== kart && !k.finished)
        .sort((a, b) => b.totalIdx - a.totalIdx)[0];
    if (ahead) {
      ahead.slowT = 2.6;
      emit(state, 'tag', ahead);
      if (kart.isPlayer) say(state, `PRICE TAG ON ${ahead.name}!`);
      if (ahead.isPlayer) say(state, 'MARKED DOWN! SLOWED!');
    }
  }
}

function spinOut(state, kart, cause) {
  if (kart.shieldT > 0) {
    kart.shieldT = 0;
    emit(state, 'shieldBlock', kart);
    if (kart.isPlayer) say(state, 'CART SHIELD SAVED YOU!');
    return false;
  }
  kart.spinT = 1.15;
  kart.boostT = 0;
  kart.driftCharge = 0;
  emit(state, 'spin', kart);
  addParticles(state, kart.x, kart.y - 14, 10, '#ffd93b', 60, 0.7, 4, 'star');
  if (kart.isPlayer) say(state, cause === 'banana' ? 'BANANA PEEL! SPIN OUT!' : 'BUMPED! SPIN OUT!');
  return true;
}

// AI: chase a lookahead point on the racing line with a wandering lane,
// brake for curvature, drift the tight corners, dodge peels, use items.
export function aiInput(state, kart, dt) {
  const look = 26 + Math.max(0, kart.speedF) * 0.085;
  const s = sampleAt(kart.idx + look);
  let lane = Math.sin(state.time * 0.35 + kart.laneSeed) * 20;
  for (const b of state.bananas) {
    const dx = b.x - kart.x, dy = b.y - kart.y;
    const ahead = dx * Math.cos(kart.angle) + dy * Math.sin(kart.angle);
    const side = -dx * Math.sin(kart.angle) + dy * Math.cos(kart.angle);
    if (ahead > 10 && ahead < 95 && Math.abs(side) < 30) lane += side > 0 ? -34 : 34;
  }
  lane = Math.max(-34, Math.min(34, lane));
  const tx = s.x - s.ty * lane, ty = s.y + s.tx * lane;
  let diff = Math.atan2(ty - kart.y, tx - kart.x) - kart.angle;
  while (diff > Math.PI) diff -= Math.PI * 2;
  while (diff < -Math.PI) diff += Math.PI * 2;

  const a1 = sampleAt(kart.idx + 8), a2 = sampleAt(kart.idx + 58);
  let curv = Math.atan2(a2.ty, a2.tx) - Math.atan2(a1.ty, a1.tx);
  while (curv > Math.PI) curv -= Math.PI * 2;
  while (curv < -Math.PI) curv += Math.PI * 2;

  // Gentle rubber-banding keeps the pack honest without feeling rigged.
  const gap = state.player.totalIdx - kart.totalIdx;
  const band = Math.max(-14, Math.min(16, gap * 0.02));
  const target = (kart.skill + band) * (1 - Math.min(0.42, Math.abs(curv) * 0.5));

  // Anti-stuck: a kart nosed into shelving reverses out and re-aims,
  // instead of grinding along the wall at walking pace forever.
  if (state.phase === 'race' && state.raceTime > 1.5 && Math.abs(kart.speedF) < 28 && kart.spinT <= 0) {
    kart.stuckT = (kart.stuckT || 0) + dt;
    if (kart.stuckT > 1.1) { kart.recoverT = 0.85; kart.stuckT = 0; }
  } else kart.stuckT = 0;
  if (kart.recoverT > 0) {
    kart.recoverT -= dt;
    return {
      up: false, down: true, drift: false,
      left: diff > 0, right: diff <= 0,
      steer: diff > 0 ? -0.9 : 0.9,
    };
  }

  kart.aiUseIn -= dt;
  if (kart.item && kart.aiUseIn <= 0 && kart.spinT <= 0) {
    const someoneBehind = state.karts.some(
      (k) => k !== kart && kart.totalIdx - k.totalIdx > 0 && kart.totalIdx - k.totalIdx < 55);
    if (kart.item !== 'banana' || someoneBehind) {
      useItem(state, kart);
      kart.aiUseIn = 2.5 + state.rng() * 3;
    } else kart.aiUseIn = 0.4;
  }
  return {
    up: kart.speedF < target + 26,
    down: kart.speedF > target + 62,
    left: diff < -0.045, right: diff > 0.045,
    drift: Math.abs(diff) > 0.5 && kart.speedF > 205,
    steer: Math.max(-1, Math.min(1, diff * 2.4)),
  };
}

function stepKart(state, kart, input, dt) {
  const fx = Math.cos(kart.angle), fy = Math.sin(kart.angle);
  kart.speedF = kart.vx * fx + kart.vy * fy;
  kart.boostT = Math.max(0, kart.boostT - dt);
  kart.slowT = Math.max(0, kart.slowT - dt);
  kart.shieldT = Math.max(0, kart.shieldT - dt);
  kart.bumpCool = Math.max(0, kart.bumpCool - dt);
  if (kart.item) kart.itemAge += dt;

  if (kart.spinT > 0) {
    kart.spinT -= dt;
    kart.angle += 10.5 * dt * Math.max(0.25, kart.spinT);
    const decay = Math.exp(-2.4 * dt);
    kart.vx *= decay; kart.vy *= decay;
  } else {
    const steer = input.steer !== undefined
      ? input.steer
      : (input.right ? 1 : 0) - (input.left ? 1 : 0);
    const wantDrift = input.drift && Math.abs(steer) > 0.1 && kart.speedF > 165;
    if (wantDrift && !kart.drifting) kart.driftCharge = 0;
    if (!wantDrift && kart.drifting && kart.driftCharge > 0.55) {
      kart.boostT = Math.max(kart.boostT, 0.65 + kart.driftCharge * 0.55);
      emit(state, 'driftBoost', kart);
      if (kart.isPlayer) say(state, 'DRIFT BOOST!', 0.9);
    }
    kart.drifting = wantDrift;
    if (wantDrift) kart.driftCharge = Math.min(1.4, kart.driftCharge + dt);

    const speedFactor = Math.max(-1, Math.min(1, kart.speedF / 130));
    const turnRate = (wantDrift ? 3.55 : 2.65) * speedFactor;
    kart.angle += steer * turnRate * dt;

    const room = clearance(kart.x, kart.y, kart.idx).room;
    const offAisle = room < 4;
    let maxSpeed = kart.isPlayer ? 312 : kart.skill + 26;
    if (kart.boostT > 0) maxSpeed = 420;
    if (kart.slowT > 0) maxSpeed *= 0.55;
    if (offAisle) maxSpeed = Math.min(maxSpeed, kart.boostT > 0 ? 250 : 168);

    const nfx = Math.cos(kart.angle), nfy = Math.sin(kart.angle);
    if (input.up) {
      const accel = kart.boostT > 0 ? 430 : 275;
      kart.vx += nfx * accel * dt;
      kart.vy += nfy * accel * dt;
    }
    if (input.down) {
      if (kart.speedF > 24) { // brake
        kart.vx -= nfx * 420 * dt;
        kart.vy -= nfy * 420 * dt;
      } else if (kart.speedF > -96) { // reverse
        kart.vx -= nfx * 190 * dt;
        kart.vy -= nfy * 190 * dt;
      }
    }
    // Grip: kill lateral slide (less while drifting), cap forward speed,
    // and let rolling drag settle the kart when nobody is pedalling.
    let fwd = kart.vx * nfx + kart.vy * nfy;
    let latx = kart.vx - nfx * fwd, laty = kart.vy - nfy * fwd;
    const grip = wantDrift ? 2.1 : 9.5;
    const latDecay = Math.exp(-grip * dt);
    latx *= latDecay; laty *= latDecay;
    if (fwd > maxSpeed) fwd += (maxSpeed - fwd) * Math.min(1, 3.2 * dt);
    if (!input.up && !input.down) fwd *= Math.exp(-0.55 * dt);
    if (offAisle) fwd *= Math.exp(-1.1 * dt);
    kart.vx = nfx * fwd + latx;
    kart.vy = nfy * fwd + laty;
    kart.speedF = fwd;

    if (wantDrift && state.rng() < 0.75) {
      state.particles.push({
        x: kart.x - nfx * 14, y: kart.y - nfy * 14,
        vx: -kart.vx * 0.12, vy: -kart.vy * 0.12,
        life: 0.55, maxLife: 0.55, size: 7,
        color: kart.driftCharge > 0.55 ? '#37c8d9' : '#e8e4da', kind: 'smoke',
      });
    }
    if (kart.boostT > 0) {
      state.particles.push({
        x: kart.x - nfx * 20, y: kart.y - nfy * 20,
        vx: -nfx * 130, vy: -nfy * 130,
        life: 0.3, maxLife: 0.3, size: 9, color: '#ff9f1c', kind: 'flame',
      });
    }
    if (offAisle && Math.abs(fwd) > 90 && state.rng() < 0.5) {
      addParticles(state, kart.x, kart.y, 1, '#8fa3ad', 40, 0.4, 5, 'smoke');
    }
  }

  kart.x += kart.vx * dt;
  kart.y += kart.vy * dt;

  // Shelving is a wall: push back onto the aisle, kill the outward push.
  const c = clearance(kart.x, kart.y, kart.idx);
  kart.idx = c.idx;
  if (c.room < 13) {
    const dx = c.cx - kart.x, dy = c.cy - kart.y;
    const d = Math.hypot(dx, dy) || 1;
    const push = 13 - c.room;
    kart.x += (dx / d) * push;
    kart.y += (dy / d) * push;
    const outward = -(kart.vx * dx / d + kart.vy * dy / d);
    if (outward > 0) {
      kart.vx += (dx / d) * outward * 1.25;
      kart.vy += (dy / d) * outward * 1.25;
      if (outward > 120 && kart.bumpCool <= 0) {
        kart.bumpCool = 0.5;
        emit(state, 'bump', kart);
        addParticles(state, kart.x, kart.y, 6, '#f2ede0', 70, 0.35, 3);
      }
    }
  }

  // Progress and honest laps via ordered checkpoints.
  const prevIdx = kart.prevIdx ?? kart.idx;
  let delta = kart.idx - prevIdx;
  if (delta > N / 2) delta -= N;
  if (delta < -N / 2) delta += N;
  kart.totalIdx += Math.max(-45, Math.min(45, delta));
  kart.prevIdx = kart.idx;

  if (!kart.finished && state.phase === 'race') {
    if (kart.nextCp < CHECKPOINTS.length) {
      let d = Math.abs(kart.idx - CHECKPOINTS[kart.nextCp]);
      d = Math.min(d, N - d);
      if (d < 30) kart.nextCp++;
    } else if (prevIdx > N - 60 && kart.idx < 60) {
      // Crossed start/finish with every checkpoint banked: lap counts.
      kart.nextCp = 0;
      const lapTime = state.raceTime - kart.lapStart;
      kart.lapStart = state.raceTime;
      kart.lastLap = lapTime;
      if (!kart.bestLap || lapTime < kart.bestLap) kart.bestLap = lapTime;
      kart.lap++;
      if (kart.lap > TOTAL_LAPS) {
        kart.finished = true;
        kart.finishTime = state.raceTime;
        emit(state, 'finishKart', kart);
        if (!state.winner) state.winner = kart;
        if (kart.isPlayer) finishRace(state);
        else say(state, `${kart.name} FINISHED!`, 1.8);
      } else if (kart.isPlayer) {
        emit(state, 'lap', kart);
        say(state, kart.lap === TOTAL_LAPS ? 'FINAL LAP!' : `LAP ${kart.lap} / ${TOTAL_LAPS}`, 1.7);
      }
    }
  }

  const s = SAMPLES[kart.idx];
  kart.wrongWay = !c.onShortcut && kart.speedF > 70 &&
    (Math.cos(kart.angle) * s.tx + Math.sin(kart.angle) * s.ty) < -0.35;
}

function finishRace(state) {
  state.phase = 'finished';
  updateStandings(state);
  const p = state.player;
  emit(state, 'finish', p);
  if (p.position === 1) {
    for (let i = 0; i < 90; i++) {
      state.particles.push({
        x: 200 + state.rng() * 880, y: -10 - state.rng() * 160,
        vx: (state.rng() - 0.5) * 60, vy: 90 + state.rng() * 130,
        life: 2.6, maxLife: 2.6, size: 5 + state.rng() * 5,
        color: ['#f2c14e', '#e63946', '#37c8d9', '#b388ff', '#7bd88a'][i % 5],
        kind: 'confetti',
      });
    }
  }
}

export function updateStandings(state) {
  const sorted = [...state.karts].sort((a, b) => {
    if (a.finished && b.finished) return a.finishTime - b.finishTime;
    if (a.finished) return -1;
    if (b.finished) return 1;
    return b.totalIdx - a.totalIdx;
  });
  sorted.forEach((k, i) => { k.position = i + 1; });
  return sorted;
}

// One fixed simulation step. playerInput: {up, down, left, right, drift}.
export function stepRace(state, dt, playerInput) {
  state.time += dt;
  state.messageT = Math.max(0, state.messageT - dt);

  for (const p of state.particles) {
    p.life -= dt;
    p.x += p.vx * dt;
    p.y += p.vy * dt;
    if (p.kind === 'confetti') { p.vy += 60 * dt; p.vx *= Math.exp(-0.6 * dt); }
    if (p.kind === 'smoke') p.size += 14 * dt;
  }
  state.particles = state.particles.filter((p) => p.life > 0);
  for (const box of state.boxes) {
    if (!box.active) {
      box.respawnT -= dt;
      if (box.respawnT <= 0) box.active = true;
    }
  }
  for (const b of state.bananas) b.age += dt;

  if (state.phase === 'countdown') {
    state.countT -= dt;
    const c = Math.ceil(state.countT);
    if (c !== state.lastCount && c >= 0) {
      state.lastCount = c;
      emit(state, c === 0 ? 'go' : 'count', null);
    }
    if (state.countT <= 0) {
      state.phase = 'race';
      state.raceTime = 0;
      for (const k of state.karts) k.lapStart = 0;
      say(state, 'GO!', 1.0);
    }
    return;
  }
  if (state.phase !== 'race' && state.phase !== 'finished') return;
  if (state.phase === 'race') state.raceTime += dt;

  for (const kart of state.karts) {
    const input = kart.isPlayer && state.phase === 'race'
      ? playerInput
      : aiInput(state, kart, dt);
    stepKart(state, kart, input, dt);
  }

  // Kart-on-kart: shove apart; a shielded kart spins the rival it touches.
  for (let i = 0; i < state.karts.length; i++) {
    for (let j = i + 1; j < state.karts.length; j++) {
      const a = state.karts[i], b = state.karts[j];
      const dx = b.x - a.x, dy = b.y - a.y;
      const d = Math.hypot(dx, dy);
      if (d > 0.01 && d < 31) {
        const push = (31 - d) / 2;
        const nx = dx / d, ny = dy / d;
        a.x -= nx * push; a.y -= ny * push;
        b.x += nx * push; b.y += ny * push;
        const rel = (b.vx - a.vx) * nx + (b.vy - a.vy) * ny;
        if (rel < 0) {
          a.vx += nx * rel * 0.55; a.vy += ny * rel * 0.55;
          b.vx -= nx * rel * 0.55; b.vy -= ny * rel * 0.55;
        }
        if (a.shieldT > 0 && b.spinT <= 0 && Math.abs(a.speedF) > 120) {
          a.shieldT = 0; spinOut(state, b, 'bump');
        } else if (b.shieldT > 0 && a.spinT <= 0 && Math.abs(b.speedF) > 120) {
          b.shieldT = 0; spinOut(state, a, 'bump');
        }
      }
    }
  }

  // Item pickups and banana peels.
  for (const kart of state.karts) {
    if (kart.finished) continue;
    if (!kart.item) {
      for (const box of state.boxes) {
        if (box.active && Math.hypot(box.x - kart.x, box.y - kart.y) < 27) {
          box.active = false;
          box.respawnT = 6;
          kart.item = rollItem(kart.position, state.rng);
          kart.itemAge = 0;
          kart.aiUseIn = 1.6 + state.rng() * 3;
          emit(state, 'pickup', kart);
          addParticles(state, box.x, box.y, 12, '#f2c14e', 90, 0.5, 4);
          if (kart.isPlayer) say(state, `${ITEMS[kart.item].name}!  [E]`, 1.5);
          break;
        }
      }
    }
    for (let i = state.bananas.length - 1; i >= 0; i--) {
      const peel = state.bananas[i];
      if (peel.age < 0.7 && peel.owner === kart.id) continue;
      if (Math.hypot(peel.x - kart.x, peel.y - kart.y) < 23 && kart.spinT <= 0) {
        state.bananas.splice(i, 1);
        spinOut(state, kart, 'banana');
      }
    }
  }

  updateStandings(state);
}

export { HALF_W, TOTAL_LAPS };
