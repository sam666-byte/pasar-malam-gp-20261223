'use strict';
// Pasar Malam Grand Prix — the circuit.
// A closed loop through an Indonesian night market: sate carts, a ferris
// wheel (bianglala), string lights, baskets and puddles on the asphalt.

const PM = window.PM = window.PM || {};

// Control points of the loop, in world units. The road is a Catmull-Rom
// spline through these, sampled once into a dense polyline.
PM.CONTROL = [
  [0, -520], [420, -500], [720, -330], [780, -60], [600, 130],
  [640, 420], [380, 600], [40, 560], [-260, 640], [-560, 470],
  [-620, 170], [-820, -40], [-760, -360], [-420, -540],
];
PM.ROAD_HALF = 92;          // half the asphalt width
PM.KERB = 14;               // red/white kerb band outside the asphalt

function catmull(p0, p1, p2, p3, t) {
  const t2 = t * t, t3 = t2 * t;
  return [
    0.5 * ((2 * p1[0]) + (-p0[0] + p2[0]) * t +
      (2 * p0[0] - 5 * p1[0] + 4 * p2[0] - p3[0]) * t2 +
      (-p0[0] + 3 * p1[0] - 3 * p2[0] + p3[0]) * t3),
    0.5 * ((2 * p1[1]) + (-p0[1] + p2[1]) * t +
      (2 * p0[1] - 5 * p1[1] + 4 * p2[1] - p3[1]) * t2 +
      (-p0[1] + 3 * p1[1] - 3 * p2[1] + p3[1]) * t3),
  ];
}

// Dense centreline samples with cumulative arc length.
PM.buildTrack = function buildTrack() {
  const pts = [];
  const n = PM.CONTROL.length;
  const per = 60;
  for (let i = 0; i < n; i++) {
    const p0 = PM.CONTROL[(i - 1 + n) % n];
    const p1 = PM.CONTROL[i];
    const p2 = PM.CONTROL[(i + 1) % n];
    const p3 = PM.CONTROL[(i + 2) % n];
    for (let j = 0; j < per; j++) pts.push(catmull(p0, p1, p2, p3, j / per));
  }
  const seg = [];
  let total = 0;
  for (let i = 0; i < pts.length; i++) {
    const a = pts[i], b = pts[(i + 1) % pts.length];
    const d = Math.hypot(b[0] - a[0], b[1] - a[1]);
    seg.push({ a, b, d, start: total });
    total += d;
  }
  return { pts, seg, total };
};
PM.TRACK = PM.buildTrack();

// Point + heading at arc length s (wraps).
PM.atS = function atS(s) {
  const T = PM.TRACK;
  let x = ((s % T.total) + T.total) % T.total;
  let lo = 0, hi = T.seg.length - 1;
  while (lo < hi) {
    const mid = (lo + hi) >> 1;
    if (T.seg[mid].start + T.seg[mid].d < x) lo = mid + 1; else hi = mid;
  }
  const g = T.seg[lo];
  const t = g.d === 0 ? 0 : (x - g.start) / g.d;
  const px = g.a[0] + (g.b[0] - g.a[0]) * t;
  const py = g.a[1] + (g.b[1] - g.a[1]) * t;
  const ang = Math.atan2(g.b[1] - g.a[1], g.b[0] - g.a[0]);
  return { x: px, y: py, ang };
};

// Nearest centreline distance for a world point (coarse-to-fine search
// around a hint index so it stays cheap every frame).
PM.nearest = function nearest(x, y, hint) {
  const T = PM.TRACK, n = T.pts.length;
  let best = hint || 0, bestD = Infinity;
  for (let k = -90; k <= 90; k += 6) {
    const i = ((best + k) % n + n) % n;
    const d = (T.pts[i][0] - x) ** 2 + (T.pts[i][1] - y) ** 2;
    if (d < bestD) { bestD = d; best = i; }
  }
  for (let k = -6; k <= 6; k++) {
    const i = ((best + k) % n + n) % n;
    const d = (T.pts[i][0] - x) ** 2 + (T.pts[i][1] - y) ** 2;
    if (d < bestD) { bestD = d; best = i; }
  }
  return { index: best, dist: Math.sqrt(bestD), s: T.seg[best].start };
};

// Deterministic decoration layout: stalls and carts hug the outside of
// the road, string-light poles alternate sides, the bianglala sits in
// the infield. A tiny LCG keeps every load identical.
PM.decor = function decor() {
  let seed = 20261223;
  const rnd = () => (seed = (seed * 1103515245 + 12345) & 0x7fffffff) / 0x7fffffff;
  const stalls = [], poles = [], baskets = [], puddles = [], trees = [];
  const kinds = ['sate', 'kopi', 'mainan', 'baju', 'gorengan', 'es'];
  for (let s = 60; s < PM.TRACK.total; s += 150 + rnd() * 130) {
    const side = rnd() < 0.72 ? 1 : -1;
    const c = PM.atS(s);
    const off = PM.ROAD_HALF + 95 + rnd() * 70;
    stalls.push({
      x: c.x + Math.cos(c.ang + side * Math.PI / 2) * off,
      y: c.y + Math.sin(c.ang + side * Math.PI / 2) * off,
      ang: c.ang + (side > 0 ? Math.PI : 0),
      kind: kinds[(rnd() * kinds.length) | 0],
      hue: (rnd() * 360) | 0,
    });
  }
  for (let s = 0, i = 0; s < PM.TRACK.total; s += 210, i++) {
    const side = i % 2 === 0 ? 1 : -1;
    const c = PM.atS(s);
    const off = PM.ROAD_HALF + 26;
    poles.push({
      x: c.x + Math.cos(c.ang + side * Math.PI / 2) * off,
      y: c.y + Math.sin(c.ang + side * Math.PI / 2) * off,
      side, s,
    });
  }
  for (let i = 0; i < 10; i++) {
    const s = rnd() * PM.TRACK.total;
    const c = PM.atS(s);
    const off = (rnd() < 0.5 ? -1 : 1) * (PM.ROAD_HALF - 30 - rnd() * 22);
    baskets.push({
      x: c.x + Math.cos(c.ang + Math.PI / 2) * off,
      y: c.y + Math.sin(c.ang + Math.PI / 2) * off,
      r: 17, hit: 0,
    });
  }
  for (let i = 0; i < 9; i++) {
    const s = rnd() * PM.TRACK.total;
    const c = PM.atS(s);
    const off = (rnd() * 2 - 1) * (PM.ROAD_HALF - 44);
    puddles.push({
      x: c.x + Math.cos(c.ang + Math.PI / 2) * off,
      y: c.y + Math.sin(c.ang + Math.PI / 2) * off,
      rx: 52 + rnd() * 40, ry: 24 + rnd() * 16, ang: c.ang,
    });
  }
  for (let i = 0; i < 60; i++) {
    const x = (rnd() * 2 - 1) * 1150, y = (rnd() * 2 - 1) * 900;
    if (PM.nearest(x, y, 0).dist < PM.ROAD_HALF + 120) continue;
    trees.push({ x, y, r: 26 + rnd() * 30 });
  }
  return { stalls, poles, baskets, puddles, trees, wheel: { x: -60, y: 30, r: 190 } };
};
PM.DECOR = PM.decor();

// Item boxes float in two arcs across the road at fixed lap fractions.
PM.itemBoxes = function itemBoxes() {
  const boxes = [];
  for (const f of [0.16, 0.42, 0.68, 0.9]) {
    for (const off of [-46, 0, 46]) {
      const c = PM.atS(f * PM.TRACK.total);
      boxes.push({
        x: c.x + Math.cos(c.ang + Math.PI / 2) * off,
        y: c.y + Math.sin(c.ang + Math.PI / 2) * off,
        taken: 0,
      });
    }
  }
  return boxes;
};
