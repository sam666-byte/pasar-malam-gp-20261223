'use strict';
// Kart physics, rival AI and items for Pasar Malam Grand Prix.

const RACERS = [
  { name: 'YOU',   body: '#e63946', trim: '#ffd166', skill: 1.0 },
  { name: 'SARI',  body: '#457b9d', trim: '#f1faee', skill: 0.965 },
  { name: 'BIMO',  body: '#2a9d8f', trim: '#e9c46a', skill: 0.95 },
  { name: 'DEWI',  body: '#9b5de5', trim: '#f15bb5', skill: 0.94 },
  { name: 'AGUS',  body: '#f4845f', trim: '#333333', skill: 0.93 },
  { name: 'RINA',  body: '#00bbf9', trim: '#ffffff', skill: 0.92 },
  { name: 'JOKO',  body: '#80b918', trim: '#ffff3f', skill: 0.905 },
  { name: 'TARI',  body: '#ef476f', trim: '#06d6a0', skill: 0.89 },
];
PM.RACERS = RACERS;
PM.LAPS = 3;

PM.makeKarts = function makeKarts() {
  return RACERS.map((r, i) => {
    const row = (i / 2) | 0, col = i % 2;
    const s = -40 - row * 64;
    const c = PM.atS(s);
    const off = col === 0 ? -42 : 42;
    return {
      ...r, isPlayer: i === 0,
      x: c.x + Math.cos(c.ang + Math.PI / 2) * off,
      y: c.y + Math.sin(c.ang + Math.PI / 2) * off,
      ang: c.ang, vx: 0, vy: 0, speed: 0,
      s, lap: 1, progress: s, hint: 0,
      item: null, boost: 0, spin: 0, slick: 0, finished: 0,
      lane: (i % 3 - 1) * 38, wobble: i * 1.7,
    };
  });
};

const MAX_SPEED = 530;        // world units per second on asphalt
const ACCEL = 430;
const BRAKE = 520;
const TURN = 2.55;            // radians per second at full lock

// One physics step. input = {up, down, left, right} booleans.
PM.stepKart = function stepKart(k, input, dt, world) {
  const near = PM.nearest(k.x, k.y, k.hint);
  k.hint = near.index;
  const offRoad = near.dist > PM.ROAD_HALF + PM.KERB;
  const inPuddle = world.puddles.some(p =>
    ((k.x - p.x) / p.rx) ** 2 + ((k.y - p.y) / p.ry) ** 2 < 1);

  let top = MAX_SPEED * (k.isPlayer ? 1 : k.skill);
  if (offRoad) top *= 0.46;                    // grass and gravel bite
  if (k.boost > 0) { top *= 1.55; k.boost -= dt; }
  if (k.spin > 0) { top = 0; k.spin -= dt; k.ang += 9 * dt; }

  const fx = Math.cos(k.ang), fy = Math.sin(k.ang);
  k.speed = k.vx * fx + k.vy * fy;             // forward component

  if (input.up && k.spin <= 0) k.speed += ACCEL * dt * (k.boost > 0 ? 1.7 : 1);
  else if (input.down) k.speed -= (k.speed > 12 ? BRAKE : ACCEL * 0.55) * dt;
  else k.speed -= k.speed * 0.55 * dt;         // engine drag
  k.speed = Math.max(-130, Math.min(top, k.speed));
  if (offRoad && k.speed > top) k.speed = Math.max(top, k.speed - 420 * dt);

  const grip = inPuddle || k.slick > 0 ? 0.35 : 1;
  if (k.slick > 0) k.slick -= dt;
  const steer = (input.left ? -1 : 0) + (input.right ? 1 : 0);
  const authority = Math.min(1, Math.abs(k.speed) / 150) * grip;
  if (k.spin <= 0) k.ang += steer * TURN * authority * dt * (k.speed < 0 ? -1 : 1);

  // Velocity blends toward the heading; low grip keeps the old slide.
  const tx = Math.cos(k.ang) * k.speed, ty = Math.sin(k.ang) * k.speed;
  const blend = Math.min(1, (inPuddle || k.slick > 0 ? 2.2 : 9) * dt);
  k.vx += (tx - k.vx) * blend;
  k.vy += (ty - k.vy) * blend;
  k.x += k.vx * dt;
  k.y += k.vy * dt;

  // Baskets are solid-ish: bounce off and lose speed.
  for (const b of world.baskets) {
    const dx = k.x - b.x, dy = k.y - b.y;
    const d = Math.hypot(dx, dy);
    if (d < b.r + 20 && d > 0.01) {
      k.x = b.x + dx / d * (b.r + 20);
      k.y = b.y + dy / d * (b.r + 20);
      k.vx *= 0.72; k.vy *= 0.72; k.speed *= 0.75;
      if (b.hit <= 0) { b.hit = 0.6; world.onThud && world.onThud(k); }
    }
  }

  // Race progress from centreline arc length, unwrapped per lap.
  const sNow = near.s;
  let ds = sNow - ((k.progress % PM.TRACK.total) + PM.TRACK.total) % PM.TRACK.total;
  if (ds > PM.TRACK.total / 2) ds -= PM.TRACK.total;
  if (ds < -PM.TRACK.total / 2) ds += PM.TRACK.total;
  k.progress += ds;
  k.lap = Math.max(1, Math.floor(k.progress / PM.TRACK.total) + 1);
  if (!k.finished && k.progress >= PM.LAPS * PM.TRACK.total) {
    k.finished = world.time;
    world.onFinish && world.onFinish(k);
  }
};

// Rival brain: chase a point ahead on the centreline in its own lane,
// brake for curvature, dodge baskets crudely, use items when close.
PM.aiInput = function aiInput(k, dt, world) {
  const look = 130 + Math.abs(k.speed) * 0.55;
  k.wobble += dt * 0.35;
  const lane = k.lane + Math.sin(k.wobble) * 26;
  const c = PM.atS(k.progress + look);
  let tx = c.x + Math.cos(c.ang + Math.PI / 2) * lane;
  let ty = c.y + Math.sin(c.ang + Math.PI / 2) * lane;
  for (const b of world.baskets) {
    const dx = tx - b.x, dy = ty - b.y;
    if (dx * dx + dy * dy < 90 * 90) { tx += dx * 0.9; ty += dy * 0.9; }
  }
  let want = Math.atan2(ty - k.y, tx - k.x) - k.ang;
  while (want > Math.PI) want -= 2 * Math.PI;
  while (want < -Math.PI) want += 2 * Math.PI;

  const ahead = PM.atS(k.progress + 260);
  const here = PM.atS(k.progress);
  let curve = Math.abs(ahead.ang - here.ang);
  if (curve > Math.PI) curve = 2 * Math.PI - curve;
  const cornerSpeed = MAX_SPEED * k.skill * (curve > 0.85 ? 0.52 : curve > 0.5 ? 0.7 : 1);

  // Mild rubber-banding keeps the pack honest but beatable.
  const gap = world.player.progress - k.progress;
  const pace = Math.max(0.9, Math.min(1.06, 1 + gap / 9000));

  return {
    up: k.speed < cornerSpeed * pace,
    down: k.speed > cornerSpeed * pace + 60,
    left: want < -0.06,
    right: want > 0.06,
  };
};

// Items: cabai (chilli) boosts, es teh (iced tea) slicks the road
// behind you, petasan (firecracker) spins the kart ahead.
PM.ITEMS = ['cabai', 'esteh', 'petasan'];
PM.rollItem = function rollItem(k, world) {
  const rank = world.rankOf(k);
  const r = Math.random();
  if (rank >= 6) return r < 0.55 ? 'cabai' : r < 0.8 ? 'petasan' : 'esteh';
  if (rank <= 2) return r < 0.5 ? 'esteh' : r < 0.8 ? 'cabai' : 'petasan';
  return PM.ITEMS[(r * 3) | 0];
};

PM.useItem = function useItem(k, world) {
  if (!k.item || k.spin > 0) return;
  const item = k.item;
  k.item = null;
  if (item === 'cabai') {
    k.boost = 1.6;
    world.fx.push({ kind: 'flame', x: k.x, y: k.y, t: 0.7, kart: k });
  } else if (item === 'esteh') {
    world.slicks.push({
      x: k.x - Math.cos(k.ang) * 44, y: k.y - Math.sin(k.ang) * 44,
      r: 34, t: 14, owner: k,
    });
  } else if (item === 'petasan') {
    let target = null, best = Infinity;
    for (const o of world.karts) {
      if (o === k || o.finished) continue;
      const d = o.progress - k.progress;
      if (d > 0 && d < best) { best = d; target = o; }
    }
    if (target && best < 1400) {
      world.fx.push({ kind: 'rocket', x: k.x, y: k.y, t: 3, target, speed: 640 });
    } else {
      k.boost = 0.9;   // nobody ahead: the cracker just shoves you on
    }
  }
  world.onItem && world.onItem(k, item);
};
