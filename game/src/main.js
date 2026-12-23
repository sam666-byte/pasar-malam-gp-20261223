'use strict';
// Pasar Malam Grand Prix — race loop, input, HUD and sound.

const cv = document.getElementById('cv');
const ctx = cv.getContext('2d');
const el = id => document.getElementById(id);
const ORD = ['1st', '2nd', '3rd', '4th', '5th', '6th', '7th', '8th'];
const ITEM_LABEL = { cabai: '🌶 CABAI — boost!', esteh: '🧋 ES TEH — slick!', petasan: '🧨 PETASAN — spin rival!' };

let world = null;
let keys = {};
let muted = false;
let audio = null;

function newWorld() {
  const karts = PM.makeKarts();
  const w = {
    karts, player: karts[0],
    decor: PM.DECOR,
    baskets: PM.DECOR.baskets.map(b => ({ ...b })),
    puddles: PM.DECOR.puddles,
    boxes: PM.itemBoxes(),
    slicks: [], fx: [],
    time: 0, phase: 'countdown', count: 3.6, lastLap: 1,
    rankOf(k) {
      return 1 + karts.filter(o => o !== k && o.progress > k.progress).length;
    },
    onThud(k) { if (k.isPlayer) beep(90, 0.09, 'square', 0.12); },
    onItem(k, item) {
      if (k.isPlayer) { flash(ITEM_LABEL[item], 1100); beep(880, 0.12, 'sine', 0.1); }
    },
    onFinish(k) {
      if (k.isPlayer) {
        w.phase = 'finished';
        const rank = w.rankOf(k);
        showMsg(rank === 1 ? '🏆 MENANG!' : 'FINISH ' + ORD[rank - 1],
          'Time ' + fmtTime(w.time) + ' — press R to race again');
        fanfare();
      }
    },
  };
  return w;
}

function fmtTime(s) {
  const m = Math.floor(s / 60), r = s - m * 60;
  return m + ':' + (r < 10 ? '0' : '') + r.toFixed(1);
}

let flashUntil = 0;
function flash(text, ms) {
  el('sub').textContent = text;
  flashUntil = performance.now() + ms;
}
function showMsg(big, small) {
  el('msg').textContent = big;
  el('sub').textContent = small || '';
  flashUntil = Infinity;
}

// --- tiny WebAudio synth -------------------------------------------------
function ensureAudio() {
  if (!audio) {
    try { audio = new (window.AudioContext || window.webkitAudioContext)(); }
    catch (e) { audio = null; }
  }
  if (audio && audio.state === 'suspended') audio.resume();
}
function beep(freq, dur, type, vol) {
  if (muted || !audio) return;
  const o = audio.createOscillator(), g = audio.createGain();
  o.type = type || 'sine';
  o.frequency.value = freq;
  g.gain.setValueAtTime(vol || 0.08, audio.currentTime);
  g.gain.exponentialRampToValueAtTime(0.001, audio.currentTime + dur);
  o.connect(g).connect(audio.destination);
  o.start();
  o.stop(audio.currentTime + dur);
}
function fanfare() {
  [523, 659, 784, 1046].forEach((f, i) =>
    setTimeout(() => beep(f, 0.28, 'triangle', 0.12), i * 150));
}
let engineOsc = null, engineGain = null;
function engineSound(speedRatio) {
  if (muted || !audio) return;
  if (!engineOsc) {
    engineOsc = audio.createOscillator();
    engineGain = audio.createGain();
    engineOsc.type = 'sawtooth';
    engineGain.gain.value = 0.0;
    const filter = audio.createBiquadFilter();
    filter.type = 'lowpass';
    filter.frequency.value = 700;
    engineOsc.connect(filter).connect(engineGain).connect(audio.destination);
    engineOsc.start();
  }
  engineOsc.frequency.value = 55 + speedRatio * 165;
  engineGain.gain.value = world.phase === 'racing' ? 0.028 : 0.0;
}

// --- input ---------------------------------------------------------------
addEventListener('keydown', e => {
  ensureAudio();
  keys[e.code] = true;
  if (['ArrowUp', 'ArrowDown', 'ArrowLeft', 'ArrowRight', 'Space'].includes(e.code))
    e.preventDefault();
  if (e.code === 'KeyR') restart();
  if (e.code === 'KeyM') muted = !muted;
  if (e.code === 'Space' && world.phase === 'racing') PM.useItem(world.player, world);
});
addEventListener('keyup', e => { keys[e.code] = false; });
addEventListener('pointerdown', ensureAudio);

function playerInput() {
  return {
    up: !!(keys.ArrowUp || keys.KeyW),
    down: !!(keys.ArrowDown || keys.KeyS),
    left: !!(keys.ArrowLeft || keys.KeyA),
    right: !!(keys.ArrowRight || keys.KeyD),
  };
}

function restart() {
  world = newWorld();
  el('msg').textContent = '';
  el('sub').textContent = 'Pasar Malam Grand Prix — 3 laps past the sate carts!';
  flashUntil = performance.now() + 2400;
}

// --- simulation ----------------------------------------------------------
function step(dt) {
  const w = world;
  if (w.phase === 'countdown') {
    const before = Math.ceil(w.count);
    w.count -= dt;
    const after = Math.ceil(w.count);
    if (after !== before && after >= 1) beep(440, 0.14, 'square', 0.1);
    if (w.count <= 0) {
      w.phase = 'racing';
      showMsg('GO!', '');
      flashUntil = performance.now() + 700;
      beep(880, 0.35, 'square', 0.12);
    } else {
      el('msg').textContent = String(Math.max(1, after));
    }
    return;
  }
  if (w.phase !== 'racing') return;
  w.time += dt;

  for (const k of w.karts) {
    const input = k.isPlayer ? playerInput() : PM.aiInput(k, dt, w);
    if (!k.isPlayer && k.item && Math.random() < dt * 0.25) PM.useItem(k, w);
    PM.stepKart(k, input, dt, w);
  }
  // Kart-to-kart bumps: simple circle push-apart.
  for (let i = 0; i < w.karts.length; i++)
    for (let j = i + 1; j < w.karts.length; j++) {
      const a = w.karts[i], b = w.karts[j];
      const dx = b.x - a.x, dy = b.y - a.y;
      const d = Math.hypot(dx, dy);
      if (d > 0.01 && d < 44) {
        const push = (44 - d) / 2;
        a.x -= dx / d * push; a.y -= dy / d * push;
        b.x += dx / d * push; b.y += dy / d * push;
        const swap = (a.vx - b.vx) * dx / d + (a.vy - b.vy) * dy / d;
        a.vx -= swap * 0.4 * dx / d; a.vy -= swap * 0.4 * dy / d;
        b.vx += swap * 0.4 * dx / d; b.vy += swap * 0.4 * dy / d;
      }
    }
  // Item boxes.
  for (const b of w.boxes) {
    if (b.taken > 0) { b.taken -= dt; continue; }
    for (const k of w.karts) {
      if (!k.item && Math.hypot(k.x - b.x, k.y - b.y) < 40) {
        k.item = PM.rollItem(k, w);
        b.taken = 6;
        if (k.isPlayer) { flash('Got ' + ITEM_LABEL[k.item] + '  (SPACE)', 1600); beep(1180, 0.1, 'sine', 0.09); }
        break;
      }
    }
  }
  // Es teh slicks.
  for (const s of w.slicks) {
    s.t -= dt;
    for (const k of w.karts) {
      if (k !== s.owner && k.slick <= 0 && Math.hypot(k.x - s.x, k.y - s.y) < s.r + 14) {
        k.slick = 1.5;
        if (k.isPlayer) flash('🧋 Slippery! Es teh on the road!', 1300);
      }
    }
  }
  w.slicks = w.slicks.filter(s => s.t > 0);
  for (const b of w.baskets) if (b.hit > 0) b.hit -= dt;
  // Effects: rockets home in, bursts fade.
  for (const f of w.fx) {
    f.t -= dt;
    if (f.kind === 'rocket') {
      const dx = f.target.x - f.x, dy = f.target.y - f.y;
      const d = Math.hypot(dx, dy);
      if (d < 42) {
        f.target.spin = 1.4;
        f.kind = 'burst'; f.t = 0.7; f.seed = Math.random() * 6;
        beep(180, 0.3, 'sawtooth', 0.12);
        if (f.target.isPlayer) flash('🧨 Petasan! You spun out!', 1500);
      } else {
        f.x += dx / d * f.speed * dt;
        f.y += dy / d * f.speed * dt;
      }
    }
  }
  w.fx = w.fx.filter(f => f.t > 0);

  const lap = Math.min(PM.LAPS, w.player.lap);
  if (lap !== w.lastLap) {
    w.lastLap = lap;
    flash(lap === PM.LAPS ? '🏁 FINAL LAP!' : 'Lap ' + lap + ' / ' + PM.LAPS, 1800);
    beep(990, 0.16, 'triangle', 0.1);
  }
}

function hud() {
  const w = world, p = w.player;
  el('pos').textContent = ORD[w.rankOf(p) - 1];
  el('lap').innerHTML = 'LAP ' + Math.min(PM.LAPS, p.lap) + '/' + PM.LAPS +
    '<br><span id="time">' + fmtTime(w.time) + '</span>';
  el('speed').textContent = Math.round(Math.abs(p.speed) * 0.32) + ' km/h';
  el('item').textContent = 'ITEM ' + (p.item ? ITEM_LABEL[p.item] : '—');
  if (performance.now() > flashUntil && w.phase === 'racing') {
    el('msg').textContent = '';
    el('sub').textContent = '';
  }
  engineSound(Math.min(1, Math.abs(p.speed) / 430));
}

// Demo mode for screenshots: ?demo=1 auto-drives the player kart.
const demo = new URLSearchParams(location.search).get('demo');
let last = performance.now();
function frame(now) {
  let dt = Math.min(0.05, (now - last) / 1000);
  last = now;
  if (demo && world.phase === 'countdown') world.count = Math.min(world.count, 0.01);
  if (demo && world.phase === 'racing') {
    const input = PM.aiInput(world.player, dt, world);
    keys = {
      ArrowUp: input.up, ArrowDown: input.down,
      ArrowLeft: input.left, ArrowRight: input.right,
    };
    if (world.player.item && Math.random() < dt * 0.5) PM.useItem(world.player, world);
  }
  step(dt);
  const p = world.player;
  const cam = {
    x: p.x + Math.cos(p.ang) * 90,
    y: p.y + Math.sin(p.ang) * 90,
  };
  PM.drawWorld(ctx, world, cam, now / 1000);
  hud();
  requestAnimationFrame(frame);
}

restart();
// ?demo=1&t=25 fast-forwards the race so screenshots show real action.
const demoT = parseFloat(new URLSearchParams(location.search).get('t') || '0');
if (demo && demoT > 0) {
  world.count = 0.01;
  for (let s = 0; s < demoT; s += 1 / 30) {
    if (world.phase === 'racing') {
      const input = PM.aiInput(world.player, 1 / 30, world);
      keys = {
        ArrowUp: input.up, ArrowDown: input.down,
        ArrowLeft: input.left, ArrowRight: input.right,
      };
      if (world.player.item && Math.random() < 0.02) PM.useItem(world.player, world);
    }
    step(1 / 30);
  }
}
requestAnimationFrame(frame);
