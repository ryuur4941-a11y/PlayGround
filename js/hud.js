// Canvas HUD painters: speedometer, minimap and compass strip.
import { clamp, wrapDelta } from './config.js';

const TAU = Math.PI * 2;
const FONT_D = '"Barlow Condensed", "Arial Narrow", Impact, sans-serif';
const FONT_I = 'Inter, Arial, sans-serif';

export function drawSpeedo(canvas, o) {
  const g = canvas.getContext('2d');
  const W = canvas.width, H = canvas.height;
  const cx = W / 2, cy = H / 2, R = W / 2 - 12;
  const speed = Math.max(0, o.speedKmh || 0);
  const maxSpeed = o.maxSpeed || 120;
  const rpm = clamp(o.rpm ?? 650, 0, 2400);
  g.clearRect(0, 0, W, H);

  // dial body
  const bg = g.createRadialGradient(cx, cy * 0.88, 20, cx, cy, R);
  bg.addColorStop(0, 'rgba(21,31,45,.94)');
  bg.addColorStop(0.72, 'rgba(10,16,25,.9)');
  bg.addColorStop(1, 'rgba(6,10,17,.8)');
  g.fillStyle = bg;
  g.beginPath(); g.arc(cx, cy, R - 10, 0, TAU); g.fill();
  g.lineWidth = 3; g.strokeStyle = 'rgba(255,255,255,.15)';
  g.beginPath(); g.arc(cx, cy, R - 11, 0, TAU); g.stroke();
  g.lineWidth = 1; g.strokeStyle = 'rgba(255,255,255,.07)';
  g.beginPath(); g.arc(cx, cy, R - 26, 0, TAU); g.stroke();

  const a0 = Math.PI * 0.75, sweep = Math.PI * 1.5;
  const ang = v => a0 + clamp(v / maxSpeed, 0, 1.05) * sweep;

  // rpm halo
  g.lineCap = 'round';
  g.lineWidth = 9; g.strokeStyle = 'rgba(255,255,255,.08)';
  g.beginPath(); g.arc(cx, cy, R - 48, a0, a0 + sweep); g.stroke();
  const rFrac = clamp((rpm - 600) / 1700, 0, 1);
  for (let i = 0; i < 28; i++) {
    const t = i / 27;
    if (t > rFrac) break;
    g.fillStyle = t > 0.82 ? 'rgba(255,110,86,.92)' : 'rgba(88,230,255,.66)';
    const a = a0 + t * sweep;
    g.beginPath();
    g.arc(cx + Math.cos(a) * (R - 48), cy + Math.sin(a) * (R - 48), 4.2, 0, TAU);
    g.fill();
  }

  // gauge track
  const trackR = W * 0.365;
  g.lineWidth = 24; g.strokeStyle = 'rgba(255,255,255,.09)';
  g.beginPath(); g.arc(cx, cy, trackR, a0, a0 + sweep); g.stroke();
  // red zone
  g.strokeStyle = 'rgba(255,90,82,.34)';
  g.beginPath(); g.arc(cx, cy, trackR, ang(100), ang(maxSpeed)); g.stroke();

  // progress arc
  if (speed > 0.5) {
    const a1 = ang(speed);
    const grad = g.createLinearGradient(W * 0.15, H * 0.85, W * 0.85, H * 0.15);
    grad.addColorStop(0, '#ff6c14');
    grad.addColorStop(0.55, '#ff9a35');
    grad.addColorStop(1, '#ffd17a');
    g.lineWidth = 24; g.strokeStyle = grad;
    g.shadowColor = 'rgba(255,122,31,.5)'; g.shadowBlur = 22;
    g.beginPath(); g.arc(cx, cy, trackR, a0, Math.max(a0 + 0.01, a1)); g.stroke();
    g.shadowBlur = 0;
  }

  // ticks + labels
  g.textAlign = 'center'; g.textBaseline = 'middle';
  for (let v = 0; v <= maxSpeed; v += 10) {
    const a = ang(v);
    const major = v % 20 === 0;
    const r1 = W * 0.283, r2 = r1 + (major ? 26 : 14);
    g.lineWidth = major ? 5 : 3;
    g.strokeStyle = v >= 100 ? 'rgba(255,132,122,.95)' : major ? 'rgba(255,255,255,.92)' : 'rgba(255,255,255,.38)';
    g.beginPath();
    g.moveTo(cx + Math.cos(a) * r1, cy + Math.sin(a) * r1);
    g.lineTo(cx + Math.cos(a) * r2, cy + Math.sin(a) * r2);
    g.stroke();
    if (major) {
      const lr = W * 0.208;
      g.fillStyle = v >= 100 ? '#ffb0a9' : 'rgba(255,255,255,.82)';
      g.font = `700 ${Math.round(W * 0.064)}px ${FONT_D}`;
      g.fillText(String(v), cx + Math.cos(a) * lr, cy + Math.sin(a) * lr + 2);
    }
  }

  // speed readout
  g.fillStyle = '#ffffff';
  g.font = `800 ${Math.round(W * 0.245)}px ${FONT_D}`;
  g.shadowColor = 'rgba(0,0,0,.45)'; g.shadowBlur = 18; g.shadowOffsetY = 4;
  g.fillText(String(Math.round(speed)), cx, cy + W * 0.025);
  g.shadowColor = 'transparent'; g.shadowBlur = 0; g.shadowOffsetY = 0;
  g.fillStyle = 'rgba(255,255,255,.55)';
  g.font = `600 ${Math.round(W * 0.042)}px ${FONT_I}`;
  g.fillText('km/h', cx, cy + W * 0.155);

  // gear
  const gear = o.gear || 'N';
  g.fillStyle = gear === 'R' ? '#ff9e96' : gear === 'P' ? '#ffd23f' : '#ffac5c';
  g.font = `700 ${Math.round(W * 0.07)}px ${FONT_D}`;
  g.fillText(gear, cx, cy + W * 0.235);

  // indicators
  const y = cy + W * 0.225, off = W * 0.145;
  g.lineWidth = 4; g.lineJoin = 'round'; g.lineCap = 'round';
  const leftOn = o.indicator === 'left' && o.blinkOn;
  const rightOn = o.indicator === 'right' && o.blinkOn;
  g.strokeStyle = leftOn ? '#ffb347' : 'rgba(255,255,255,.14)';
  g.fillStyle = leftOn ? 'rgba(255,140,40,.24)' : 'transparent';
  g.beginPath(); g.moveTo(cx - off - 14, y); g.lineTo(cx - off + 2, y - 15); g.lineTo(cx - off + 2, y + 15); g.closePath();
  if (leftOn) g.fill(); g.stroke();
  g.strokeStyle = rightOn ? '#ffb347' : 'rgba(255,255,255,.14)';
  g.fillStyle = rightOn ? 'rgba(255,140,40,.24)' : 'transparent';
  g.beginPath(); g.moveTo(cx + off + 14, y); g.lineTo(cx + off - 2, y - 15); g.lineTo(cx + off - 2, y + 15); g.closePath();
  if (rightOn) g.fill(); g.stroke();
}

export function buildCompassHTML(pxPerDeg = 3) {
  const labels = { 0: 'N', 45: 'NE', 90: 'E', 135: 'SE', 180: 'S', 225: 'SW', 270: 'W', 315: 'NW' };
  let html = '';
  for (let copy = 0; copy < 3; copy++) {
    for (let deg = 0; deg < 360; deg += 15) {
      const x = copy * 360 * pxPerDeg + deg * pxPerDeg;
      const label = labels[deg];
      if (label) html += `<span class="cl ${deg % 90 === 0 ? 'card' : ''}" style="left:${x}px">${label}</span>`;
      html += `<span class="ct ${deg % 45 === 0 ? 'major' : ''}" style="left:${x}px"></span>`;
    }
  }
  return html;
}

const MAP_LABELS = [
  ['DE', 10.4, 51.0], ['AT', 13.8, 47.6], ['CH', 8.1, 46.8], ['IT', 11.15, 45.2],
  ['CZ', 15.3, 49.8], ['SI', 14.8, 46.1], ['FR', 5.05, 47.9], ['PL', 19.3, 52.1], ['HU', 19.4, 47.2],
];

export function drawMinimap(canvas, o) {
  const { world, player, targetCity, time = 0 } = o;
  const g = canvas.getContext('2d');
  const W = canvas.width, H = canvas.height;
  g.clearRect(0, 0, W, H);
  if (!world) return;

  // Constant-scale projection fitted to the whole real route (whole-Europe overview)
  let P = world._miniProj;
  if (!P || P.W !== W) {
    let minX = Infinity, maxX = -Infinity, minZ = Infinity, maxZ = -Infinity;
    for (const sm of world.samples) {
      if (sm.x < minX) minX = sm.x; if (sm.x > maxX) maxX = sm.x;
      if (sm.z < minZ) minZ = sm.z; if (sm.z > maxZ) maxZ = sm.z;
    }
    const spanX = (maxX - minX) / 2, spanZ = (maxZ - minZ) / 2;
    P = {
      W, cxW: (minX + maxX) / 2, czW: (minZ + maxZ) / 2,
      S: Math.min((W / 2 - 26) / spanX, (H / 2 - 22) / spanZ),
      routeCC: new Set(world.sections.map(sc => sc.cc)),
    };
    world._miniProj = P;
  }
  const S = P.S;
  const mx = x => W / 2 + (x - P.cxW) * S;
  const my = z => H / 2 + (z - P.czW) * S;

  // ---------- static base layer (sea, countries, road, labels) ----------
  if (!canvas._baseLayer || canvas._baseLayer.width !== W) {
    const base = document.createElement('canvas'); base.width = W; base.height = H;
    const b = base.getContext('2d');
    const clipPath = () => {
      b.beginPath();
      b.moveTo(22, 0); b.lineTo(W - 22, 0); b.quadraticCurveTo(W, 0, W, 22);
      b.lineTo(W, H - 22); b.quadraticCurveTo(W, H, W - 22, H);
      b.lineTo(22, H); b.quadraticCurveTo(0, H, 0, H - 22);
      b.lineTo(0, 22); b.quadraticCurveTo(0, 0, 22, 0); b.closePath();
    };
    b.save(); clipPath(); b.clip();
    const bg = b.createRadialGradient(W * 0.48, H * 0.42, 24, W * 0.5, H * 0.5, W * 0.72);
    bg.addColorStop(0, '#17314b'); bg.addColorStop(0.6, '#0c1c2d'); bg.addColorStop(1, '#07111b');
    b.fillStyle = bg; b.fillRect(0, 0, W, H);
    // subtle graticule
    b.strokeStyle = 'rgba(140,180,220,.055)'; b.lineWidth = 1;
    for (let i = 1; i < 6; i++) {
      b.beginPath(); b.moveTo(0, i * H / 6); b.lineTo(W, i * H / 6); b.stroke();
      b.beginPath(); b.moveTo(i * W / 6, 0); b.lineTo(i * W / 6, H); b.stroke();
    }
    // real country polygons
    for (const c of world.europeCountries || []) {
      const onRoute = P.routeCC.has(c.cc);
      const path = new Path2D();
      for (const ring of c.rings) {
        for (let i = 0; i < ring.length; i++) {
          const px = mx(ring[i][0]), py = my(ring[i][1]);
          if (i === 0) path.moveTo(px, py); else path.lineTo(px, py);
        }
        path.closePath();
      }
      b.fillStyle = onRoute ? 'rgba(40,78,114,.78)' : 'rgba(24,45,68,.72)';
      b.fill(path, 'evenodd');
      b.strokeStyle = onRoute ? 'rgba(142,188,228,.5)' : 'rgba(108,150,190,.3)';
      b.lineWidth = 1.15; b.lineJoin = 'round'; b.stroke(path);
    }
    // country abbreviations
    b.font = `700 17px ${FONT_D}`; b.textAlign = 'center'; b.textBaseline = 'middle';
    b.fillStyle = 'rgba(190,215,240,.28)';
    const META = world.mapMeta;
    if (META) {
      const lon2x = lon => W / 2 + ((lon - META.refLon) * 638.3 - P.cxW) * S;
      const lat2z = lat => H / 2 + (-(lat - META.refLat) * 956.0 - P.czW) * S;
      for (const [code, lon, lat] of MAP_LABELS) {
        const lx = lon2x(lon), ly = lat2z(lat);
        if (lx > 14 && lx < W - 14 && ly > 14 && ly < H - 14) b.fillText(code, lx, ly);
      }
    }
    // real route centreline
    const road = new Path2D();
    const N = world.N || world.samples.length;
    for (let i = 0; i <= N; i += 2) {
      const sm = world.samples[i % N];
      const px = mx(sm.x), py = my(sm.z);
      if (i === 0) road.moveTo(px, py); else road.lineTo(px, py);
    }
    b.lineJoin = 'round'; b.lineCap = 'round';
    b.strokeStyle = 'rgba(0,0,0,.55)'; b.lineWidth = 9; b.stroke(road);
    b.strokeStyle = 'rgba(255,142,58,.32)'; b.lineWidth = 6; b.stroke(road);
    b.strokeStyle = 'rgba(255,234,214,.92)'; b.lineWidth = 1.7; b.setLineDash([6, 6]); b.stroke(road); b.setLineDash([]);
    // scale bar (100 real km at current projection)
    const pxPerWorld = S;
    const barPx = (100000 / 115.6) * pxPerWorld;
    b.strokeStyle = 'rgba(255,255,255,.6)'; b.lineWidth = 2;
    b.beginPath(); b.moveTo(18, H - 22); b.lineTo(18 + barPx, H - 22); b.stroke();
    b.beginPath(); b.moveTo(18, H - 27); b.lineTo(18, H - 17); b.moveTo(18 + barPx, H - 27); b.lineTo(18 + barPx, H - 17); b.stroke();
    b.font = `600 13px ${FONT_I}`; b.textAlign = 'left'; b.textBaseline = 'bottom';
    b.fillStyle = 'rgba(255,255,255,.66)'; b.fillText('100 km', 18 + barPx + 8, H - 16);
    b.restore();

    // north indicator
    b.fillStyle = 'rgba(7,12,19,.88)';
    b.beginPath(); b.arc(28, 28, 17, 0, TAU); b.fill();
    b.strokeStyle = 'rgba(255,255,255,.2)'; b.lineWidth = 1.5; b.stroke();
    b.fillStyle = '#ff9a45'; b.font = `700 20px ${FONT_D}`; b.textAlign = 'center'; b.textBaseline = 'middle';
    b.fillText('N', 28, 30);
    // inner border highlight
    b.save(); clipPath(); b.strokeStyle = 'rgba(255,255,255,.1)'; b.lineWidth = 2; b.stroke(); b.restore();
    canvas._baseLayer = base;
  }
  g.drawImage(canvas._baseLayer, 0, 0);

  // ---------- dynamic: active route highlight ----------
  if (targetCity && player) {
    const L = world.length;
    const dist = wrapMod(targetCity.s - player.s, L);
    if (dist > 2) {
      const path = new Path2D();
      const steps = Math.max(2, Math.ceil(dist / 40));
      for (let k = 0; k <= steps; k++) {
        const p = world.lanePos(player.s + dist * (k / steps), 0);
        const px = mx(p.x), py = my(p.z);
        if (k === 0) path.moveTo(px, py); else path.lineTo(px, py);
      }
      g.lineJoin = 'round'; g.lineCap = 'round';
      g.strokeStyle = 'rgba(88,230,255,.24)'; g.lineWidth = 8; g.stroke(path);
      g.strokeStyle = '#58e6ff'; g.lineWidth = 2.6; g.shadowColor = 'rgba(88,230,255,.85)'; g.shadowBlur = 9; g.stroke(path);
      g.shadowBlur = 0;
    }
  }

  // ---------- dynamic: cities ----------
  g.textBaseline = 'middle';
  for (const c of world.cities) {
    const x = mx(c.P.x), y = my(c.P.z);
    const isTarget = targetCity && targetCity.index === c.index;
    if (isTarget) {
      const pulse = (Math.sin(time * 3.2) + 1) / 2;
      g.strokeStyle = `rgba(255,210,63,${0.25 + 0.5 * (1 - pulse)})`; g.lineWidth = 2.5;
      g.beginPath(); g.arc(x, y, 9 + pulse * 11, 0, TAU); g.stroke();
    }
    g.beginPath(); g.arc(x, y, 6.2, 0, TAU);
    g.fillStyle = isTarget ? '#ffb347' : '#0b1521'; g.fill();
    g.lineWidth = 2.6; g.strokeStyle = isTarget ? '#fff' : 'rgba(235,244,252,.88)'; g.stroke();
    // full-city highlight: show JP name for target, code otherwise
    let lx = x, ly = y + 27, align = 'center';
    if (x < 58) { lx = x + 14; ly = y + 3; align = 'left'; }
    else if (x > W - 58) { lx = x - 14; ly = y + 3; align = 'right'; }
    else if (y > H - 76) { ly = y - 27; }
    g.font = `700 23px ${FONT_D}`; g.textAlign = align;
    g.lineWidth = 4; g.strokeStyle = 'rgba(5,10,17,.82)'; g.lineJoin = 'round';
    g.strokeText(c.code, lx, ly);
    g.fillStyle = isTarget ? '#ffd08a' : 'rgba(255,255,255,.9)';
    g.fillText(c.code, lx, ly);
  }

  // target depot star
  if (targetCity) {
    const dx = mx(targetCity.depot.x), dy = my(targetCity.depot.z);
    const pulse = (Math.sin(time * 3.2) + 1) / 2;
    g.strokeStyle = `rgba(255,210,63,${0.3 + 0.5 * (1 - pulse)})`; g.lineWidth = 2;
    g.beginPath(); g.arc(dx, dy, 12 + pulse * 14, 0, TAU); g.stroke();
    g.fillStyle = '#ffd23f';
    g.beginPath();
    for (let k = 0; k < 8; k++) {
      const a = (k / 8) * TAU - Math.PI / 2, r = k % 2 ? 4.5 : 10.5;
      const px = dx + Math.cos(a) * r, py = dy + Math.sin(a) * r;
      if (k === 0) g.moveTo(px, py); else g.lineTo(px, py);
    }
    g.closePath(); g.fill();
    g.lineWidth = 2; g.strokeStyle = 'rgba(255,255,255,.85)'; g.stroke();
  }

  // ---------- dynamic: player rig ----------
  if (player) {
    const px = mx(player.x), py = my(player.z);
    const bearing = Math.atan2(Math.sin(player.yaw), -Math.cos(player.yaw));
    const scale = 0.78;
    // trailer trace
    g.strokeStyle = 'rgba(255,122,31,.55)'; g.lineWidth = 6; g.lineCap = 'round';
    g.beginPath(); g.moveTo(px, py);
    g.lineTo(px - Math.sin(bearing) * 10, py + Math.cos(bearing) * 10); g.stroke();
    g.save();
    g.translate(px, py); g.rotate(bearing);
    g.shadowColor = 'rgba(0,0,0,.6)'; g.shadowBlur = 9;
    g.fillStyle = '#ff8a2c';
    g.beginPath();
    g.moveTo(0, -20 * scale); g.lineTo(14 * scale, 16 * scale); g.lineTo(0, 9 * scale); g.lineTo(-14 * scale, 16 * scale);
    g.closePath(); g.fill();
    g.shadowBlur = 0;
    g.lineWidth = 2.6; g.strokeStyle = '#fff'; g.lineJoin = 'round'; g.stroke();
    g.restore();
    // player halo
    const pp = (Math.sin(time * 4) + 1) / 2;
    g.strokeStyle = `rgba(255,138,44,${0.5 - pp * 0.35})`; g.lineWidth = 2;
    g.beginPath(); g.arc(px, py, 12 + pp * 10, 0, TAU); g.stroke();
  }
}

function wrapMod(d, L) {
  d = ((d % L) + L) % L;
  return d;
}
