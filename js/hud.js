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

export function drawMinimap(canvas, o) {
  const { world, player, targetCity, routePoints, time = 0 } = o;
  const g = canvas.getContext('2d');
  const W = canvas.width, H = canvas.height, cx = W / 2, cy = H / 2;
  const S = 0.232;
  const R = W / 2 - 4;
  const mx = x => cx + x * S, my = z => cy + z * S;
  g.clearRect(0, 0, W, H);

  g.save();
  g.beginPath(); g.arc(cx, cy, R - 4, 0, TAU); g.clip();
  const bg = g.createRadialGradient(cx, cy, 10, cx, cy, R);
  bg.addColorStop(0, '#122235');
  bg.addColorStop(1, '#081019');
  g.fillStyle = bg; g.fillRect(0, 0, W, H);

  // subtle range rings + crosshair
  g.strokeStyle = 'rgba(255,255,255,.055)'; g.lineWidth = 2;
  for (const rr of [0.36, 0.68, 1.0]) { g.beginPath(); g.arc(cx, cy, R * rr, 0, TAU); g.stroke(); }
  g.beginPath(); g.moveTo(cx, 10); g.lineTo(cx, H - 10); g.moveTo(10, cy); g.lineTo(W - 10, cy); g.stroke();

  // road ring from centreline samples
  g.beginPath();
  for (let i = 0; i <= world.N; i += 6) {
    const sm = world.samples[i % world.N];
    if (i === 0) g.moveTo(mx(sm.x), my(sm.z)); else g.lineTo(mx(sm.x), my(sm.z));
  }
  g.closePath();
  g.lineJoin = 'round'; g.lineCap = 'round';
  g.strokeStyle = 'rgba(0,0,0,.5)'; g.lineWidth = 17; g.stroke();
  g.strokeStyle = 'rgba(190,215,240,.22)'; g.lineWidth = 12; g.stroke();
  g.strokeStyle = 'rgba(255,255,255,.2)'; g.lineWidth = 2.2; g.setLineDash([8, 10]); g.stroke(); g.setLineDash([]);

  // traffic dots
  for (const v of world.traffic) {
    const p = v.mesh.position;
    g.fillStyle = v.dir === 1 ? 'rgba(255,255,255,.5)' : 'rgba(140,180,220,.42)';
    g.beginPath(); g.arc(mx(p.x), my(p.z), 3.2, 0, TAU); g.fill();
  }

  // active route
  if (routePoints && routePoints.length > 1) {
    g.lineJoin = 'round'; g.lineCap = 'round';
    g.beginPath();
    routePoints.forEach((p, i) => { if (i === 0) g.moveTo(mx(p.x), my(p.z)); else g.lineTo(mx(p.x), my(p.z)); });
    g.strokeStyle = 'rgba(88,230,255,.2)'; g.lineWidth = 16; g.stroke();
    g.strokeStyle = '#58e6ff'; g.lineWidth = 6; g.shadowColor = 'rgba(88,230,255,.7)'; g.shadowBlur = 12; g.stroke();
    g.shadowBlur = 0;
  }

  // cities
  for (const c of world.cities) {
    const x = mx(c.P.x), y = my(c.P.z);
    const isTarget = targetCity && targetCity.index === c.index;
    g.beginPath(); g.arc(x, y, 10, 0, TAU);
    g.fillStyle = isTarget ? '#ffb347' : '#0b1521';
    g.fill();
    g.lineWidth = 4; g.strokeStyle = isTarget ? '#fff' : 'rgba(230,240,250,.8)'; g.stroke();
    g.font = `700 24px ${FONT_I}`; g.textAlign = 'center'; g.textBaseline = 'middle';
    g.fillStyle = isTarget ? '#ffd08a' : 'rgba(255,255,255,.82)';
    g.fillText(c.code, x, y + (c.P.z > 0 ? -26 : 28));
  }

  // target depot marker with pulse
  if (targetCity) {
    const dx = mx(targetCity.depot.x), dy = my(targetCity.depot.z);
    const pulse = (Math.sin(time * 3.2) + 1) / 2;
    g.strokeStyle = `rgba(255,210,63,${0.25 + 0.5 * (1 - pulse)})`;
    g.lineWidth = 3;
    g.beginPath(); g.arc(dx, dy, 15 + pulse * 22, 0, TAU); g.stroke();
    g.fillStyle = '#ffd23f';
    g.beginPath();
    for (let k = 0; k < 8; k++) {
      const a = (k / 8) * TAU - Math.PI / 2, r = k % 2 ? 7 : 17;
      g.lineTo(dx + Math.cos(a) * r, dy + Math.sin(a) * r);
    }
    g.closePath(); g.fill();
    g.lineWidth = 3; g.strokeStyle = 'rgba(255,255,255,.85)'; g.stroke();
  }

  // player rig (trailer trace + arrow)
  if (player) {
    const px = mx(player.x), py = my(player.z);
    const tdx = mx(player.x - Math.sin(player.trailerYaw) * 14) - px;
    const tdy = my(player.z - Math.cos(player.trailerYaw) * 14) - py;
    g.strokeStyle = 'rgba(255,122,31,.65)'; g.lineWidth = 11; g.lineCap = 'round';
    g.beginPath(); g.moveTo(px, py); g.lineTo(px + tdx, py + tdy); g.stroke();
    const bearing = Math.atan2(Math.sin(player.yaw), -Math.cos(player.yaw));
    g.save();
    g.translate(px, py); g.rotate(bearing);
    g.shadowColor = 'rgba(0,0,0,.55)'; g.shadowBlur = 12;
    g.fillStyle = '#ff8a2c';
    g.beginPath(); g.moveTo(0, -27); g.lineTo(19, 21); g.lineTo(0, 12); g.lineTo(-19, 21); g.closePath(); g.fill();
    g.shadowBlur = 0;
    g.lineWidth = 4; g.strokeStyle = '#fff'; g.stroke();
    g.restore();
  }
  g.restore();

  // border + north
  g.lineWidth = 3.5; g.strokeStyle = 'rgba(160,195,230,.24)';
  g.beginPath(); g.arc(cx, cy, R - 4, 0, TAU); g.stroke();
  g.fillStyle = 'rgba(7,12,19,.9)';
  g.beginPath(); g.arc(cx, 22, 19, 0, TAU); g.fill();
  g.strokeStyle = 'rgba(255,255,255,.16)'; g.lineWidth = 2; g.stroke();
  g.fillStyle = '#ff9a45'; g.font = `700 24px ${FONT_D}`; g.textAlign = 'center'; g.textBaseline = 'middle';
  g.fillText('N', cx, 23);
}
