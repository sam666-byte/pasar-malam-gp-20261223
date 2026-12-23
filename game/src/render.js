'use strict';
// Canvas rendering for Pasar Malam Grand Prix: a night market seen from
// above, string lights and stall awnings around a lit asphalt loop.

const BULB = ['#ffd166', '#ef476f', '#06d6a0', '#4cc9f0', '#f72585', '#ffb703'];

PM.drawWorld = function drawWorld(ctx, world, cam, t) {
  const W = ctx.canvas.width, H = ctx.canvas.height;
  ctx.fillStyle = '#1b2a1e';
  ctx.fillRect(0, 0, W, H);

  ctx.save();
  ctx.translate(W / 2 - cam.x, H / 2 - cam.y);

  // Grass speckle, deterministic grid so it does not swim.
  ctx.fillStyle = 'rgba(255,255,255,0.045)';
  const gx = Math.floor((cam.x - W / 2) / 90) * 90;
  const gy = Math.floor((cam.y - H / 2) / 90) * 90;
  for (let x = gx; x < cam.x + W / 2; x += 90)
    for (let y = gy; y < cam.y + H / 2; y += 90)
      if (((x * 31 + y * 17) & 7) < 3) ctx.fillRect(x + 20, y + 30, 26, 5);

  drawTrees(ctx, world);
  drawRoad(ctx);
  drawPuddles(ctx, world, t);
  drawSlicks(ctx, world);
  drawStartLine(ctx);
  drawWheel(ctx, world.decor.wheel, t);
  drawStalls(ctx, world);
  drawBaskets(ctx, world);
  drawBoxes(ctx, world, t);
  drawLights(ctx, world, t);
  for (const k of world.karts) if (!k.isPlayer) drawKart(ctx, k, t);
  drawKart(ctx, world.player, t);
  drawFx(ctx, world, t);

  ctx.restore();

  // Night vignette.
  const g = ctx.createRadialGradient(W / 2, H / 2, H * 0.42, W / 2, H / 2, H * 0.95);
  g.addColorStop(0, 'rgba(10,4,30,0)');
  g.addColorStop(1, 'rgba(10,4,30,0.55)');
  ctx.fillStyle = g;
  ctx.fillRect(0, 0, W, H);
};

function roadBand(ctx, half, style) {
  const pts = PM.TRACK.pts;
  ctx.beginPath();
  for (let i = 0; i <= pts.length; i++) {
    const p = pts[i % pts.length], q = pts[(i + 1) % pts.length];
    const a = Math.atan2(q[1] - p[1], q[0] - p[0]) + Math.PI / 2;
    const x = p[0] + Math.cos(a) * half, y = p[1] + Math.sin(a) * half;
    if (i === 0) ctx.moveTo(x, y); else ctx.lineTo(x, y);
  }
  for (let i = pts.length; i >= 0; i--) {
    const p = pts[i % pts.length], q = pts[(i + 1) % pts.length];
    const a = Math.atan2(q[1] - p[1], q[0] - p[0]) - Math.PI / 2;
    ctx.lineTo(p[0] + Math.cos(a) * half, p[1] + Math.sin(a) * half);
  }
  ctx.closePath();
  ctx.fillStyle = style;
  ctx.fill();
}

function drawRoad(ctx) {
  roadBand(ctx, PM.ROAD_HALF + PM.KERB, '#8d2f39');
  // Kerb dashes.
  ctx.lineWidth = PM.KERB;
  for (let s = 0, i = 0; s < PM.TRACK.total; s += 46, i++) {
    const a = PM.atS(s), b = PM.atS(s + 46);
    for (const side of [1, -1]) {
      const off = (PM.ROAD_HALF + PM.KERB / 2) * side;
      ctx.strokeStyle = i % 2 ? '#e63946' : '#f1faee';
      ctx.beginPath();
      ctx.moveTo(a.x + Math.cos(a.ang + Math.PI / 2) * off,
                 a.y + Math.sin(a.ang + Math.PI / 2) * off);
      ctx.lineTo(b.x + Math.cos(b.ang + Math.PI / 2) * off,
                 b.y + Math.sin(b.ang + Math.PI / 2) * off);
      ctx.stroke();
    }
  }
  roadBand(ctx, PM.ROAD_HALF, '#33313d');
  // Centre dashes.
  ctx.strokeStyle = 'rgba(255,209,102,0.75)';
  ctx.lineWidth = 5;
  ctx.setLineDash([34, 30]);
  ctx.beginPath();
  PM.TRACK.pts.forEach((p, i) => i === 0 ? ctx.moveTo(p[0], p[1]) : ctx.lineTo(p[0], p[1]));
  ctx.closePath();
  ctx.stroke();
  ctx.setLineDash([]);
}

function drawStartLine(ctx) {
  const c = PM.atS(0);
  ctx.save();
  ctx.translate(c.x, c.y);
  ctx.rotate(c.ang);
  const cell = 16;
  for (let r = 0; r < 3; r++)
    for (let i = 0; i < (PM.ROAD_HALF * 2) / cell; i++) {
      ctx.fillStyle = (r + i) % 2 ? '#111' : '#fff';
      ctx.fillRect(-cell / 2 + r * cell - cell, -PM.ROAD_HALF + i * cell, cell, cell);
    }
  // Start gantry banner.
  ctx.fillStyle = '#b23a48';
  ctx.fillRect(-10, -PM.ROAD_HALF - 46, 20, 34);
  ctx.fillRect(-10, PM.ROAD_HALF + 12, 20, 34);
  ctx.restore();
}

function drawTrees(ctx, world) {
  for (const tr of world.decor.trees) {
    ctx.fillStyle = '#14301c';
    ctx.beginPath(); ctx.arc(tr.x, tr.y, tr.r, 0, 7); ctx.fill();
    ctx.fillStyle = '#1e4d2a';
    ctx.beginPath(); ctx.arc(tr.x - tr.r * 0.25, tr.y - tr.r * 0.25, tr.r * 0.72, 0, 7); ctx.fill();
  }
}

function drawPuddles(ctx, world, t) {
  for (const p of world.puddles) {
    ctx.save();
    ctx.translate(p.x, p.y);
    ctx.rotate(p.ang);
    ctx.fillStyle = 'rgba(76,201,240,0.34)';
    ctx.beginPath(); ctx.ellipse(0, 0, p.rx, p.ry, 0, 0, 7); ctx.fill();
    ctx.strokeStyle = 'rgba(190,240,255,0.5)';
    ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.ellipse(0, 0, p.rx * (0.55 + 0.1 * Math.sin(t * 2 + p.x)), p.ry * 0.55, 0, 0, 7);
    ctx.stroke();
    ctx.restore();
  }
}

function drawSlicks(ctx, world) {
  for (const s of world.slicks) {
    ctx.fillStyle = 'rgba(180,120,40,0.55)';
    ctx.beginPath(); ctx.ellipse(s.x, s.y, s.r, s.r * 0.62, 0.4, 0, 7); ctx.fill();
    ctx.fillStyle = 'rgba(255,230,170,0.8)';
    ctx.font = 'bold 15px Verdana';
    ctx.textAlign = 'center';
    ctx.fillText('ES TEH', s.x, s.y + 5);
  }
}

function drawWheel(ctx, w, t) {
  // The bianglala, seen from above as a ring of lit cabins.
  ctx.strokeStyle = 'rgba(255,209,102,0.85)';
  ctx.lineWidth = 5;
  ctx.beginPath(); ctx.arc(w.x, w.y, w.r, 0, 7); ctx.stroke();
  ctx.lineWidth = 3;
  ctx.beginPath(); ctx.arc(w.x, w.y, w.r * 0.62, 0, 7); ctx.stroke();
  for (let i = 0; i < 12; i++) {
    const a = t * 0.12 + i * Math.PI / 6;
    const x = w.x + Math.cos(a) * w.r, y = w.y + Math.sin(a) * w.r;
    ctx.strokeStyle = 'rgba(255,255,255,0.35)';
    ctx.beginPath(); ctx.moveTo(w.x, w.y); ctx.lineTo(x, y); ctx.stroke();
    ctx.fillStyle = BULB[i % BULB.length];
    ctx.beginPath(); ctx.arc(x, y, 15, 0, 7); ctx.fill();
    ctx.fillStyle = 'rgba(0,0,0,0.35)';
    ctx.beginPath(); ctx.arc(x, y - 4, 8, 0, 7); ctx.fill();
  }
  ctx.fillStyle = '#ffd166';
  ctx.beginPath(); ctx.arc(w.x, w.y, 20, 0, 7); ctx.fill();
  ctx.fillStyle = '#7a2e0e';
  ctx.font = 'bold 17px Verdana';
  ctx.textAlign = 'center';
  ctx.fillText('BIANGLALA', w.x, w.y + 6);
}

const STALL_LABEL = {
  sate: 'SATE', kopi: 'KOPI', mainan: 'MAINAN',
  baju: 'BAJU', gorengan: 'GORENGAN', es: 'ES CAMPUR',
};
function drawStalls(ctx, world) {
  for (const st of world.decor.stalls) {
    ctx.save();
    ctx.translate(st.x, st.y);
    ctx.rotate(st.ang);
    ctx.fillStyle = 'rgba(0,0,0,0.4)';
    ctx.fillRect(-52, -30, 112, 70);
    // Striped awning.
    for (let i = 0; i < 6; i++) {
      ctx.fillStyle = i % 2 ? `hsl(${st.hue} 75% 52%)` : '#fff4e0';
      ctx.fillRect(-56 + i * 19, -38, 19, 58);
    }
    ctx.fillStyle = '#5b3a1e';
    ctx.fillRect(-56, 20, 114, 14);
    ctx.fillStyle = '#2b1a08';
    ctx.font = 'bold 16px Verdana';
    ctx.textAlign = 'center';
    ctx.fillText(STALL_LABEL[st.kind], 0, 2);
    if (st.kind === 'sate') {           // grill smoke
      ctx.fillStyle = 'rgba(230,230,230,0.35)';
      for (let i = 0; i < 3; i++) {
        ctx.beginPath();
        ctx.arc(-30 + i * 28, -52 - i * 9, 11 + i * 4, 0, 7);
        ctx.fill();
      }
    }
    ctx.restore();
  }
}

function drawBaskets(ctx, world) {
  for (const b of world.baskets) {
    const squash = b.hit > 0 ? 0.82 : 1;
    ctx.save();
    ctx.translate(b.x, b.y);
    ctx.scale(1, squash);
    ctx.fillStyle = '#b07d3c';
    ctx.beginPath(); ctx.arc(0, 0, b.r, 0, 7); ctx.fill();
    ctx.strokeStyle = '#7a5320';
    ctx.lineWidth = 3;
    for (const r of [b.r * 0.66, b.r * 0.36]) {
      ctx.beginPath(); ctx.arc(0, 0, r, 0, 7); ctx.stroke();
    }
    ctx.fillStyle = '#e63946';
    for (let i = 0; i < 5; i++) {
      const a = i * 1.26;
      ctx.beginPath();
      ctx.arc(Math.cos(a) * 8, Math.sin(a) * 8, 4.6, 0, 7);
      ctx.fill();
    }
    ctx.restore();
  }
}

function drawBoxes(ctx, world, t) {
  for (const b of world.boxes) {
    if (b.taken > 0) continue;
    const bob = Math.sin(t * 3 + b.x * 0.05) * 4;
    ctx.save();
    ctx.translate(b.x, b.y + bob);
    ctx.rotate(t * 1.4 + b.x);
    ctx.fillStyle = 'rgba(255,209,102,0.28)';
    ctx.beginPath(); ctx.arc(0, 0, 30, 0, 7); ctx.fill();
    ctx.fillStyle = '#ffd166';
    ctx.strokeStyle = '#b23a48';
    ctx.lineWidth = 3;
    ctx.fillRect(-16, -16, 32, 32);
    ctx.strokeRect(-16, -16, 32, 32);
    ctx.fillStyle = '#b23a48';
    ctx.font = '900 24px Verdana';
    ctx.textAlign = 'center';
    ctx.fillText('?', 0, 9);
    ctx.restore();
  }
}

function drawLights(ctx, world, t) {
  const poles = world.decor.poles;
  for (let i = 0; i < poles.length; i++) {
    const a = poles[i], b = poles[(i + 1) % poles.length];
    if (a.side !== b.side) continue;
    ctx.strokeStyle = 'rgba(20,16,30,0.8)';
    ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.moveTo(a.x, a.y);
    ctx.quadraticCurveTo((a.x + b.x) / 2, (a.y + b.y) / 2 + 16, b.x, b.y);
    ctx.stroke();
    for (let j = 1; j < 7; j++) {
      const u = j / 7;
      const x = (1 - u) * (1 - u) * a.x + 2 * (1 - u) * u * ((a.x + b.x) / 2) + u * u * b.x;
      const y = (1 - u) * (1 - u) * a.y + 2 * (1 - u) * u * ((a.y + b.y) / 2 + 16) + u * u * b.y;
      const tw = 0.72 + 0.28 * Math.sin(t * 4 + i * 2 + j);
      ctx.fillStyle = BULB[(i + j) % BULB.length];
      ctx.globalAlpha = tw;
      ctx.beginPath(); ctx.arc(x, y + 5, 5.2, 0, 7); ctx.fill();
      ctx.globalAlpha = 1;
    }
  }
  for (const p of poles) {
    ctx.fillStyle = '#3a2c1c';
    ctx.beginPath(); ctx.arc(p.x, p.y, 6, 0, 7); ctx.fill();
  }
}

function drawKart(ctx, k, t) {
  ctx.save();
  ctx.translate(k.x, k.y);
  // Shadow + boost flames behind.
  ctx.fillStyle = 'rgba(0,0,0,0.45)';
  ctx.beginPath(); ctx.ellipse(4, 7, 27, 18, k.ang, 0, 7); ctx.fill();
  ctx.rotate(k.ang);
  if (k.boost > 0) {
    const flick = 26 + Math.sin(t * 42 + k.x) * 9;
    const g = ctx.createLinearGradient(-24, 0, -24 - flick - 22, 0);
    g.addColorStop(0, '#ffe66d');
    g.addColorStop(0.5, '#ff8500');
    g.addColorStop(1, 'rgba(230,57,70,0)');
    ctx.fillStyle = g;
    ctx.beginPath();
    ctx.moveTo(-22, -9); ctx.lineTo(-24 - flick - 22, 0); ctx.lineTo(-22, 9);
    ctx.closePath(); ctx.fill();
  }
  // Wheels.
  ctx.fillStyle = '#15151c';
  for (const [wx, wy] of [[15, -17], [15, 17], [-16, -18], [-16, 18]]) {
    ctx.fillRect(wx - 8, wy - 5, 16, 10);
  }
  // Body: rounded kart with a nose cone and rear wing.
  ctx.fillStyle = k.body;
  ctx.beginPath();
  ctx.moveTo(30, 0); ctx.lineTo(14, -14); ctx.lineTo(-18, -15);
  ctx.lineTo(-24, -8); ctx.lineTo(-24, 8); ctx.lineTo(-18, 15);
  ctx.lineTo(14, 14); ctx.closePath(); ctx.fill();
  ctx.fillStyle = k.trim;
  ctx.fillRect(-28, -19, 9, 38);                    // rear wing
  ctx.beginPath(); ctx.arc(24, 0, 7, 0, 7); ctx.fill();
  // Driver: helmet + shoulders.
  ctx.fillStyle = '#22223b';
  ctx.beginPath(); ctx.ellipse(-4, 0, 13, 12, 0, 0, 7); ctx.fill();
  ctx.fillStyle = k.trim;
  ctx.beginPath(); ctx.arc(2, 0, 9.5, 0, 7); ctx.fill();
  ctx.fillStyle = '#15151c';
  ctx.fillRect(6, -7, 6, 14);                       // visor
  ctx.restore();

  // Name plate.
  ctx.font = 'bold 14px Verdana';
  ctx.textAlign = 'center';
  ctx.fillStyle = 'rgba(0,0,0,0.55)';
  const w = ctx.measureText(k.name).width + 12;
  ctx.fillRect(k.x - w / 2, k.y - 52, w, 19);
  ctx.fillStyle = k.isPlayer ? '#ffd166' : '#ffffff';
  ctx.fillText(k.name, k.x, k.y - 38);
  if (k.spin > 0) {
    ctx.font = '20px Verdana';
    ctx.fillText('💫', k.x, k.y - 60);
  }
}

function drawFx(ctx, world, t) {
  for (const f of world.fx) {
    if (f.kind === 'rocket') {
      ctx.save();
      ctx.translate(f.x, f.y);
      ctx.rotate(Math.atan2(f.target.y - f.y, f.target.x - f.x));
      ctx.font = '26px Verdana';
      ctx.textAlign = 'center';
      ctx.fillText('🧨', 0, 9);
      ctx.restore();
    } else if (f.kind === 'burst') {
      for (let i = 0; i < 14; i++) {
        const a = i * 0.45 + f.seed;
        const r = (0.7 - f.t) * 130;
        ctx.fillStyle = BULB[i % BULB.length];
        ctx.beginPath();
        ctx.arc(f.x + Math.cos(a) * r, f.y + Math.sin(a) * r, 4.5, 0, 7);
        ctx.fill();
      }
    }
  }
}
