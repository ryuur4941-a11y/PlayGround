import * as THREE from 'three';
import { CITIES, ROAD, clamp, lerp, smoothstep, wrapS, wrapDelta, mulberry32 } from './config.js';

// ===========================================================================
// Canvas helpers
// ===========================================================================
function makeCanvas(w, h, draw) {
  const c = document.createElement('canvas');
  c.width = w; c.height = h;
  const g = c.getContext('2d');
  draw(g, w, h);
  return c;
}
function canvasTexture(w, h, draw, opts = {}) {
  const tex = new THREE.CanvasTexture(makeCanvas(w, h, draw));
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.wrapS = tex.wrapT = opts.clamp ? THREE.ClampToEdgeWrapping : THREE.RepeatWrapping;
  tex.anisotropy = opts.aniso || 8;
  if (opts.repeat) tex.repeat.set(opts.repeat[0], opts.repeat[1]);
  return tex;
}

function makeAsphaltTexture() {
  return canvasTexture(256, 256, (g, w, h) => {
    g.fillStyle = '#3a3d43'; g.fillRect(0, 0, w, h);
    const rng = mulberry32(77);
    for (let i = 0; i < 5200; i++) {
      const v = 40 + Math.floor(rng() * 55);
      g.fillStyle = `rgba(${v},${v + 2},${v + 5},${0.25 + rng() * 0.35})`;
      const s = rng() < 0.9 ? 1 + rng() * 1.6 : 2 + rng() * 3;
      g.fillRect(rng() * w, rng() * h, s, s);
    }
    g.strokeStyle = 'rgba(20,21,24,0.28)'; g.lineWidth = 1;
    for (let i = 0; i < 5; i++) {
      g.beginPath();
      let x = rng() * w, y = rng() * h;
      g.moveTo(x, y);
      for (let k = 0; k < 5; k++) { x += (rng() - 0.5) * 50; y += (rng() - 0.5) * 50; g.lineTo(x, y); }
      g.stroke();
    }
  });
}
function makeGrassTexture() {
  return canvasTexture(256, 256, (g, w, h) => {
    g.fillStyle = '#5c7442'; g.fillRect(0, 0, w, h);
    const rng = mulberry32(123);
    for (let i = 0; i < 3800; i++) {
      const tone = rng();
      g.fillStyle = tone < 0.5 ? `rgba(40,62,30,${0.12 + rng() * 0.2})` : `rgba(140,160,86,${0.08 + rng() * 0.16})`;
      g.fillRect(rng() * w, rng() * h, 1 + rng() * 3, 1 + rng() * 3);
    }
  });
}
function makeConcreteTexture() {
  return canvasTexture(256, 256, (g, w, h) => {
    g.fillStyle = '#6c6d6f'; g.fillRect(0, 0, w, h);
    const rng = mulberry32(9);
    for (let i = 0; i < 3000; i++) {
      const v = 80 + Math.floor(rng() * 50);
      g.fillStyle = `rgba(${v},${v},${v + 2},${0.12 + rng() * 0.25})`;
      g.fillRect(rng() * w, rng() * h, 1 + rng() * 2.5, 1 + rng() * 2.5);
    }
    g.strokeStyle = 'rgba(35,37,40,0.35)'; g.lineWidth = 2;
    g.strokeRect(0, 0, w, h);
  });
}
function makeCloudTexture() {
  const c = makeCanvas(256, 128, (g, w, h) => {
    g.clearRect(0, 0, w, h);
    const blobs = [[70, 72, 46], [112, 58, 54], [156, 70, 46], [188, 82, 32], [100, 86, 52], [140, 88, 42], [52, 88, 28]];
    for (const [x, y, r] of blobs) {
      const gr = g.createRadialGradient(x, y, r * 0.1, x, y, r);
      gr.addColorStop(0, 'rgba(255,255,255,0.95)');
      gr.addColorStop(0.55, 'rgba(255,255,255,0.55)');
      gr.addColorStop(1, 'rgba(255,255,255,0)');
      g.fillStyle = gr; g.beginPath(); g.arc(x, y, r, 0, Math.PI * 2); g.fill();
    }
  });
  const t = new THREE.CanvasTexture(c);
  t.colorSpace = THREE.SRGBColorSpace;
  return t;
}

// ===========================================================================
// Facade textures for city buildings
// ===========================================================================
function makeFacade(type) {
  const specs = {
    brick: { wall: '#94513f', wall2: '#874635', trim: '#d9c7b2', win: '#1b2a3a', lit: '#ffcf87', prob: 0.34, brick: true },
    cream: { wall: '#d6c5a9', wall2: '#c9b696', trim: '#f2e8d8', win: '#1f2d3a', lit: '#ffda98', prob: 0.32 },
    ochre: { wall: '#c59058', wall2: '#b67f49', trim: '#f2e3c9', win: '#20303e', lit: '#ffd28a', prob: 0.3 },
    grey: { wall: '#8c98a5', wall2: '#7e8a97', trim: '#d8dfe6', win: '#17283b', lit: '#ffe1a8', prob: 0.36, modern: true },
    glass: { wall: '#3a5f85', wall2: '#335577', trim: '#6d8cab', win: '#1c3a59', lit: '#ffd691', prob: 0.3, curtain: true },
  };
  const sp = specs[type];
  const rng = mulberry32(type.length * 131 + 7);
  const cells = [];
  for (let r = 0; r < 2; r++) for (let c = 0; c < 2; c++) cells.push(rng() < sp.prob);
  // make at least one lit window
  cells[Math.floor(rng() * 4)] = true;

  const map = canvasTexture(256, 256, (g, w, h) => {
    g.fillStyle = sp.wall; g.fillRect(0, 0, w, h);
    // subtle wall texture
    const r2 = mulberry32(31 + type.length);
    for (let i = 0; i < 450; i++) {
      g.fillStyle = r2() < 0.5 ? 'rgba(0,0,0,0.06)' : 'rgba(255,255,255,0.05)';
      g.fillRect(r2() * w, r2() * h, 2 + r2() * 8, 2 + r2() * 8);
    }
    if (sp.brick) {
      g.strokeStyle = 'rgba(40,20,12,0.22)'; g.lineWidth = 1;
      for (let y = 0; y < h; y += 10) { g.beginPath(); g.moveTo(0, y); g.lineTo(w, y); g.stroke(); }
    }
    const cw = w / 2, ch = h / 2;
    for (let r = 0; r < 2; r++) for (let c = 0; c < 2; c++) {
      const x = c * cw, y = r * ch;
      if (sp.curtain) {
        g.fillStyle = sp.wall2; g.fillRect(x, y, cw, ch);
        g.fillStyle = sp.win; g.fillRect(x + 8, y + 8, cw - 16, ch - 16);
        g.fillStyle = 'rgba(120,170,215,0.20)'; g.fillRect(x + 8, y + 8, cw - 16, (ch - 16) * 0.45);
        g.strokeStyle = sp.trim; g.lineWidth = 6; g.strokeRect(x + 6, y + 6, cw - 12, ch - 12);
        g.strokeStyle = 'rgba(160,195,225,0.35)'; g.lineWidth = 3;
        g.beginPath(); g.moveTo(x + cw / 2, y + 8); g.lineTo(x + cw / 2, y + ch - 8); g.stroke();
      } else {
        // lintel + frame
        g.fillStyle = sp.trim; g.fillRect(x + 34, y + 28, cw - 68, ch - 54);
        g.fillStyle = sp.win; g.fillRect(x + 43, y + 37, cw - 86, ch - 70);
        // glass glare
        g.fillStyle = 'rgba(120,170,220,0.18)';
        g.beginPath(); g.moveTo(x + 43, y + 37); g.lineTo(x + cw - 43, y + 37); g.lineTo(x + cw - 43, y + 37 + (ch - 70) * 0.5); g.lineTo(x + 43, y + ch - 33); g.closePath(); g.fill();
        // panes
        g.strokeStyle = sp.trim; g.lineWidth = 4;
        g.beginPath(); g.moveTo(x + cw / 2, y + 37); g.lineTo(x + cw / 2, y + ch - 33); g.stroke();
        g.beginPath(); g.moveTo(x + 43, y + 37 + (ch - 70) * 0.55); g.lineTo(x + cw - 43, y + 37 + (ch - 70) * 0.55); g.stroke();
        // sill
        g.fillStyle = sp.trim; g.fillRect(x + 28, y + ch - 28, cw - 56, 7);
      }
    }
  }, { aniso: 4 });

  const emissive = canvasTexture(256, 256, (g, w, h) => {
    g.fillStyle = '#000'; g.fillRect(0, 0, w, h);
    const cw = w / 2, ch = h / 2;
    let k = 0;
    for (let r = 0; r < 2; r++) for (let c = 0; c < 2; c++, k++) {
      if (!cells[k]) continue;
      const x = c * cw, y = r * ch;
      if (sp.curtain) {
        g.fillStyle = sp.lit; g.globalAlpha = 0.85; g.fillRect(x + 10, y + 10, cw - 20, ch - 20);
        g.globalAlpha = 1;
      } else {
        g.fillStyle = sp.lit; g.fillRect(x + 43, y + 37, cw - 86, ch - 70);
      }
    }
  }, { aniso: 4 });
  return { map, emissive };
}

// ===========================================================================
// Simple geometry batching for city buildings
// ===========================================================================
class Batch {
  constructor() { this.pos = []; this.nor = []; this.uv = []; this.idx = []; }
  quad(p1, p2, p3, p4, n, uv1, uv2, uv3, uv4) {
    const b = this.pos.length / 3;
    this.pos.push(...p1, ...p2, ...p3, ...p4);
    for (let i = 0; i < 4; i++) this.nor.push(...n);
    this.uv.push(...uv1, ...uv2, ...uv3, ...uv4);
    this.idx.push(b, b + 1, b + 2, b, b + 2, b + 3);
  }
  building(cx, cz, w, d, h, y0, ux, uz, v) {
    const x0 = cx - w / 2, x1 = cx + w / 2, z0 = cz - d / 2, z1 = cz + d / 2, y1 = y0 + h;
    // +x side (faces +x)
    this.quad([x1, y0, z1], [x1, y0, z0], [x1, y1, z0], [x1, y1, z1], [1, 0, 0], [0, 0], [uz, 0], [uz, v], [0, v]);
    // -x side
    this.quad([x0, y0, z0], [x0, y0, z1], [x0, y1, z1], [x0, y1, z0], [-1, 0, 0], [0, 0], [uz, 0], [uz, v], [0, v]);
    // +z side
    this.quad([x0, y0, z1], [x1, y0, z1], [x1, y1, z1], [x0, y1, z1], [0, 0, 1], [0, 0], [ux, 0], [ux, v], [0, v]);
    // -z side
    this.quad([x1, y0, z0], [x0, y0, z0], [x0, y1, z0], [x1, y1, z0], [0, 0, -1], [0, 0], [ux, 0], [ux, v], [0, v]);
  }
  roof(cx, cz, w, d, y) {
    const x0 = cx - w / 2, x1 = cx + w / 2, z0 = cz - d / 2, z1 = cz + d / 2;
    this.quad([x0, y, z1], [x1, y, z1], [x1, y, z0], [x0, y, z0], [0, 1, 0], [0, 0], [1, 0], [1, 1], [0, 1]);
  }
  build(mat) {
    if (!this.pos.length) return null;
    const geo = new THREE.BufferGeometry();
    geo.setAttribute('position', new THREE.Float32BufferAttribute(this.pos, 3));
    geo.setAttribute('normal', new THREE.Float32BufferAttribute(this.nor, 3));
    geo.setAttribute('uv', new THREE.Float32BufferAttribute(this.uv, 2));
    geo.setIndex(this.idx);
    const mesh = new THREE.Mesh(geo, mat);
    mesh.matrixAutoUpdate = false;
    return mesh;
  }
}

function roundedBoxGeo(w, h, d, r = 0.1, seg = 2) {
  const b = Math.min(r, d * 0.45, w * 0.2, h * 0.2);
  const w2 = w / 2 - b, h2 = h / 2 - b, rr = Math.max(0.001, Math.min(r, w2 * 0.9, h2 * 0.9));
  const s = new THREE.Shape();
  s.moveTo(-w2 + rr, -h2); s.lineTo(w2 - rr, -h2); s.quadraticCurveTo(w2, -h2, w2, -h2 + rr);
  s.lineTo(w2, h2 - rr); s.quadraticCurveTo(w2, h2, w2 - rr, h2);
  s.lineTo(-w2 + rr, h2); s.quadraticCurveTo(-w2, h2, -w2, h2 - rr);
  s.lineTo(-w2, -h2 + rr); s.quadraticCurveTo(-w2, -h2, -w2 + rr, -h2);
  const depth = Math.max(0.01, d - 2 * b);
  const geo = new THREE.ExtrudeGeometry(s, { depth, bevelEnabled: true, bevelSegments: seg, bevelSize: b, bevelThickness: b, curveSegments: 3, steps: 1 });
  geo.translate(0, 0, -depth / 2);
  return geo;
}

// ===========================================================================
// Sky colour keyframes (hours 0..24)
// ===========================================================================
const SKY_KEYS = [
  { h: 0.0, top: '#050a1c', hor: '#131f3f', fog: '#0c1328', sun: '#8fa9ff', sunI: 0.38, hemiSky: '#273763', hemiGnd: '#0a0d15', hemiI: 0.55, exp: 0.9, env: 0.16, cloud: '#2b3553' },
  { h: 5.1, top: '#050a1c', hor: '#131f3f', fog: '#0c1328', sun: '#8fa9ff', sunI: 0.38, hemiSky: '#273763', hemiGnd: '#0a0d15', hemiI: 0.55, exp: 0.9, env: 0.16, cloud: '#2b3553' },
  { h: 6.4, top: '#1a2b5a', hor: '#e28c64', fog: '#8b6e79', sun: '#ffa264', sunI: 1.25, hemiSky: '#5d70a8', hemiGnd: '#3e3a33', hemiI: 0.7, exp: 0.96, env: 0.3, cloud: '#e9a98c' },
  { h: 8.2, top: '#2a64b4', hor: '#a8cdea', fog: '#b9d3e6', sun: '#fff0d8', sunI: 2.6, hemiSky: '#b8d5ff', hemiGnd: '#6f7557', hemiI: 1.0, exp: 1.04, env: 0.5, cloud: '#ffffff' },
  { h: 12.5, top: '#2565bd', hor: '#a5cff0', fog: '#bdd8ea', sun: '#fff6e8', sunI: 2.85, hemiSky: '#c0dbff', hemiGnd: '#747a5b', hemiI: 1.05, exp: 1.05, env: 0.55, cloud: '#ffffff' },
  { h: 16.0, top: '#2d63ad', hor: '#c3d6e2', fog: '#c6d2d8', sun: '#ffe9c4', sunI: 2.65, hemiSky: '#bdd0f0', hemiGnd: '#7a7358', hemiI: 0.98, exp: 1.04, env: 0.5, cloud: '#fff4e4' },
  { h: 17.4, top: '#3465a8', hor: '#f0b67c', fog: '#dfb490', sun: '#ffc17e', sunI: 2.55, hemiSky: '#b7c4e6', hemiGnd: '#7c6d58', hemiI: 0.92, exp: 1.04, env: 0.46, cloud: '#ffe2c6' },
  { h: 18.8, top: '#2c3c78', hor: '#ff8e4c', fog: '#d58b6e', sun: '#ff9a54', sunI: 2.05, hemiSky: '#9a8ab5', hemiGnd: '#5b463b', hemiI: 0.78, exp: 1.02, env: 0.38, cloud: '#ffb48a' },
  { h: 19.7, top: '#141f4c', hor: '#d5634b', fog: '#6d4d63', sun: '#ff784a', sunI: 0.75, hemiSky: '#57608f', hemiGnd: '#2a2430', hemiI: 0.58, exp: 0.95, env: 0.24, cloud: '#b56f7f' },
  { h: 20.8, top: '#070d24', hor: '#1c2747', fog: '#10172e', sun: '#8fa9ff', sunI: 0.38, hemiSky: '#26355e', hemiGnd: '#0a0d14', hemiI: 0.52, exp: 0.9, env: 0.16, cloud: '#333b58' },
  { h: 24.0, top: '#050a1c', hor: '#131f3f', fog: '#0c1328', sun: '#8fa9ff', sunI: 0.38, hemiSky: '#273763', hemiGnd: '#0a0d15', hemiI: 0.55, exp: 0.9, env: 0.16, cloud: '#2b3553' },
];
for (const k of SKY_KEYS) {
  k.cTop = new THREE.Color(k.top); k.cHor = new THREE.Color(k.hor); k.cFog = new THREE.Color(k.fog);
  k.cSun = new THREE.Color(k.sun); k.cHemiSky = new THREE.Color(k.hemiSky); k.cHemiGnd = new THREE.Color(k.hemiGnd); k.cCloud = new THREE.Color(k.cloud);
}

// ===========================================================================
// WORLD FACTORY
// ===========================================================================
export function createWorld(scene, renderer) {
  const rng = mulberry32(20261229);
  const world = {};

  // -------------------------------------------------------------------------
  // ROAD CENTRELINE
  // -------------------------------------------------------------------------
  const controlPts = [];
  const cityAnchors = [];
  for (let i = 0; i < CITIES.length; i++) {
    const c = CITIES[i], n = CITIES[(i + 1) % CITIES.length];
    const step = ((n.angle - c.angle) % 360 + 360) % 360; // +72 (CCW)
    cityAnchors.push({ angle: c.angle * Math.PI / 180, radius: c.radius });
    for (let j = 0; j < 4; j++) {
      const f = j / 4;
      const a = (c.angle + step * f) * Math.PI / 180;
      let r, rBase = lerp(c.radius, n.radius, f);
      if (j === 0) r = c.radius;
      else {
        const wobble = [12, -20, 10][Math.min(j - 1, 2)] * (i % 2 ? -1 : 1);
        r = rBase + wobble;
      }
      controlPts.push(new THREE.Vector3(Math.cos(a) * r, 0, Math.sin(a) * r));
    }
  }
  const curve = new THREE.CatmullRomCurve3(controlPts, true, 'centripetal', 0.5);
  curve.arcLengthDivisions = 3000;
  const length = curve.getLength();
  const N = 900;
  const DS = length / N;
  const samples = [];
  for (let i = 0; i < N; i++) {
    const p = curve.getPointAt(i / N);
    const t = curve.getTangentAt(i / N); t.y = 0; t.normalize();
    // right-hand side of travel direction
    samples.push({ i, x: p.x, z: p.z, tx: t.x, tz: t.z, rx: t.z, rz: -t.x, s: i * DS });
  }
  world.curve = curve; world.length = length; world.samples = samples; world.N = N; world.DS = DS;

  function sampleAt(s) {
    s = wrapS(s, length);
    const u = s / DS;
    const i0 = Math.floor(u) % N, i1 = (i0 + 1) % N, f = u - Math.floor(u);
    const a = samples[i0], b = samples[i1];
    let tx = lerp(a.tx, b.tx, f), tz = lerp(a.tz, b.tz, f);
    const tl = Math.hypot(tx, tz) || 1; tx /= tl; tz /= tl;
    return {
      x: lerp(a.x, b.x, f), z: lerp(a.z, b.z, f),
      tx, tz, rx: tz, rz: -tx, s, idx: i0, f,
    };
  }
  world.sampleAt = sampleAt;
  world.lanePos = (s, offset) => {
    const f = sampleAt(s);
    return { x: f.x + f.rx * offset, z: f.z + f.rz * offset, tx: f.tx, tz: f.tz, rx: f.rx, rz: f.rz, yaw: Math.atan2(f.tx, f.tz) };
  };
  world.nearestRoad = (x, z, hintIdx = null) => {
    let best = 0, bd = Infinity;
    const search = (i) => {
      const sm = samples[i];
      const dx = x - sm.x, dz = z - sm.z;
      const d2 = dx * dx + dz * dz;
      if (d2 < bd) { bd = d2; best = i; }
    };
    if (hintIdx == null) {
      for (let i = 0; i < N; i++) search(i);
    } else {
      for (let k = -9; k <= 9; k++) search((hintIdx + k + N * 2) % N);
    }
    const sm = samples[best], next = samples[(best + 1) % N];
    const dx = x - sm.x, dz = z - sm.z;
    const along = dx * sm.tx + dz * sm.tz;
    const lateral = dx * sm.rx + dz * sm.rz;
    // interpolate tangent between this and next sample
    const f = clamp(along / DS, -0.5, 1.5);
    const ff = clamp(f, 0, 1);
    let tx = lerp(sm.tx, next.tx, ff), tz = lerp(sm.tz, next.tz, ff);
    const tl = Math.hypot(tx, tz) || 1; tx /= tl; tz /= tl;
    const cx = sm.x + sm.tx * f * DS, cz = sm.z + sm.tz * f * DS;
    return {
      idx: best, dist: Math.sqrt(bd), s: wrapS((best + clamp(f, 0, 1)) * DS, length), lateral,
      tx, tz, rx: tz, rz: -tx, px: cx, pz: cz, yaw: Math.atan2(tx, tz),
    };
  };

  // -------------------------------------------------------------------------
  // CITIES: enriched frames
  // -------------------------------------------------------------------------
  const cities = CITIES.map((c, index) => {
    const a = c.angle * Math.PI / 180;
    const ax = Math.cos(a) * c.radius, az = Math.sin(a) * c.radius;
    let best = 0, bd = Infinity;
    for (let i = 0; i < N; i++) {
      const d = (samples[i].x - ax) ** 2 + (samples[i].z - az) ** 2;
      if (d < bd) { bd = d; best = i; }
    }
    const sm = samples[best];
    const s = sm.s;
    const f = sampleAt(s);
    const P = { x: f.x, z: f.z }, T = { x: f.tx, z: f.tz }, R = { x: f.rx, z: f.rz };
    const yaw = Math.atan2(T.x, T.z);
    const depot = {
      x: P.x + R.x * ROAD.DEPOT_LATERAL, z: P.z + R.z * ROAD.DEPOT_LATERAL,
      P, T, R, yaw, s,
    };
    return { ...c, index, s, P, T, R, yaw, depot };
  });
  world.cities = cities;

  // local-to-world for city frame (x = lateral/right, z = along travel, origin on centreline at city.s)
  world.cityLocalToWorld = (city, lx, lz) => {
    const p = world.lanePos(city.s + lz, lx);
    return { x: p.x, z: p.z, yaw: p.yaw };
  };
  world.isInYard = (x, z) => {
    for (const c of cities) {
      const dx = x - c.P.x, dz = z - c.P.z;
      const along = dx * c.T.x + dz * c.T.z;
      const lat = dx * c.R.x + dz * c.R.z;
      if (Math.abs(along) <= 5.2 && lat >= 10.3 && lat <= 17.6) return { inYard: true, city: c };
      if (Math.abs(along) <= 12.5 && lat >= 16.6 && lat <= 39.7) return { inYard: true, city: c };
    }
    return { inYard: false, city: null };
  };

  // -------------------------------------------------------------------------
  // SKY, LIGHTING, ENVIRONMENT
  // -------------------------------------------------------------------------
  const skyUniforms = {
    uTop: { value: new THREE.Color('#2d63ad') },
    uHorizon: { value: new THREE.Color('#f0b67c') },
    uSunDir: { value: new THREE.Vector3(-0.7, 0.4, 0.2) },
    uSunColor: { value: new THREE.Color('#ffc17e') },
    uSunVisible: { value: 1 },
  };
  const skyMat = new THREE.ShaderMaterial({
    side: THREE.BackSide, depthWrite: false, fog: false, uniforms: skyUniforms,
    vertexShader: `
      varying vec3 vWorldPosition;
      void main() {
        vec4 wp = modelMatrix * vec4(position, 1.0);
        vWorldPosition = wp.xyz;
        gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0);
      }`,
    fragmentShader: `
      varying vec3 vWorldPosition;
      uniform vec3 uTop; uniform vec3 uHorizon; uniform vec3 uSunDir; uniform vec3 uSunColor; uniform float uSunVisible;
      void main() {
        vec3 dir = normalize(vWorldPosition - cameraPosition);
        float y = max(dir.y, 0.0);
        float t = pow(1.0 - y, 3.4);
        vec3 col = mix(uTop, uHorizon, t);
        // warm scattering band near horizon toward sun
        vec2 dh = normalize(dir.xz + vec2(1e-5));
        vec2 sh = normalize(uSunDir.xz + vec2(1e-5));
        float toward = pow(max(dot(dh, sh), 0.0), 3.0);
        col = mix(col, uHorizon * 1.12, pow(1.0 - y, 9.0) * (0.25 + 0.5 * toward));
        float sd = max(dot(dir, normalize(uSunDir)), 0.0);
        col += uSunColor * (pow(sd, 1400.0) * 5.0 + pow(sd, 90.0) * 0.45 + pow(sd, 12.0) * 0.12) * uSunVisible;
        // below horizon fade toward fog-ish ground haze
        col = mix(col, uHorizon * 0.72, smoothstep(0.0, -0.12, dir.y));
        gl_FragColor = vec4(col, 1.0);
        #include <tonemapping_fragment>
        #include <colorspace_fragment>
      }`,
  });
  const skyMesh = new THREE.Mesh(new THREE.SphereGeometry(2800, 32, 18), skyMat);
  skyMesh.renderOrder = -10; skyMesh.frustumCulled = false;
  scene.add(skyMesh);

  // stars
  {
    const r2 = mulberry32(555);
    const pos = [];
    for (let i = 0; i < 700; i++) {
      const theta = r2() * Math.PI * 2;
      const y = 0.08 + r2() * 0.92;
      const rad = Math.sqrt(Math.max(0, 1 - y * y));
      pos.push(Math.cos(theta) * rad * 2500, y * 2500, Math.sin(theta) * rad * 2500);
    }
    const g = new THREE.BufferGeometry();
    g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
    const m = new THREE.PointsMaterial({ color: 0xdde8ff, size: 2.2, sizeAttenuation: false, transparent: true, opacity: 0, depthWrite: false, fog: false });
    const stars = new THREE.Points(g, m);
    stars.renderOrder = -9; stars.frustumCulled = false;
    scene.add(stars);
    world.stars = stars;
  }

  scene.fog = new THREE.Fog(0xdfb490, 220, 1950);
  const hemi = new THREE.HemisphereLight(0xb7c4e6, 0x7c6d58, 0.92);
  scene.add(hemi);
  const sun = new THREE.DirectionalLight(0xffc17e, 2.5);
  sun.castShadow = true;
  sun.shadow.mapSize.set(2048, 2048);
  sun.shadow.camera.left = -42; sun.shadow.camera.right = 42;
  sun.shadow.camera.top = 42; sun.shadow.camera.bottom = -42;
  sun.shadow.camera.near = 20; sun.shadow.camera.far = 380;
  sun.shadow.bias = -0.0006; sun.shadow.normalBias = 0.05;
  scene.add(sun); scene.add(sun.target);
  world.sun = sun; world.hemi = hemi;

  // environment map from a small painted equirect
  {
    const envTex = canvasTexture(512, 256, (g, w, h) => {
      const gr = g.createLinearGradient(0, 0, 0, h);
      gr.addColorStop(0, '#3c77c4'); gr.addColorStop(0.42, '#bcd6ea'); gr.addColorStop(0.5, '#ffd6a6');
      gr.addColorStop(0.53, '#6d7c54'); gr.addColorStop(1, '#2e3a24');
      g.fillStyle = gr; g.fillRect(0, 0, w, h);
      // sun blob
      const sg = g.createRadialGradient(w * 0.68, h * 0.45, 2, w * 0.68, h * 0.45, 44);
      sg.addColorStop(0, 'rgba(255,247,225,1)'); sg.addColorStop(1, 'rgba(255,220,170,0)');
      g.fillStyle = sg; g.fillRect(w * 0.5, 0, w * 0.4, h * 0.62);
      // cloud streaks
      g.fillStyle = 'rgba(255,255,255,0.35)';
      for (let i = 0; i < 9; i++) g.fillRect((i * 73) % w, 60 + (i * 17) % 40, 90, 8);
    });
    envTex.mapping = THREE.EquirectangularReflectionMapping;
    const pmrem = new THREE.PMREMGenerator(renderer);
    const envRT = pmrem.fromEquirectangular(envTex);
    scene.environment = envRT.texture;
    scene.environmentIntensity = 0.46;
    envTex.dispose(); pmrem.dispose();
  }

  // -------------------------------------------------------------------------
  // GROUND, FIELDS, MOUNTAINS, CLOUDS
  // -------------------------------------------------------------------------
  const grassTex = makeGrassTexture();
  {
    const gTex = grassTex.clone(); gTex.needsUpdate = true; gTex.repeat.set(170, 170);
    const ground = new THREE.Mesh(
      new THREE.PlaneGeometry(5600, 5600),
      new THREE.MeshStandardMaterial({ map: gTex, roughness: 1, metalness: 0 })
    );
    ground.rotation.x = -Math.PI / 2;
    ground.position.y = -0.02;
    scene.add(ground);
  }
  // patchwork fields
  {
    const colors = ['#c7b05b', '#a7a258', '#7a934f', '#6d8849', '#b5945b', '#d0bd70', '#889a56', '#bda45e', '#73904c'];
    const count = 96;
    const geo = new THREE.PlaneGeometry(1, 1); geo.rotateX(-Math.PI / 2);
    const mat = new THREE.MeshStandardMaterial({ roughness: 1, metalness: 0, color: 0xffffff });
    const inst = new THREE.InstancedMesh(geo, mat, count);
    const dummy = new THREE.Object3D(); const col = new THREE.Color();
    for (let i = 0; i < count; i++) {
      const s = rng() * length;
      const side = rng() < 0.52 ? 1 : -1;
      const lateral = side * (86 + rng() * 300);
      const p = world.lanePos(s, lateral);
      dummy.position.set(p.x, 0.012 + (i % 3) * 0.004, p.z);
      dummy.rotation.set(0, p.yaw + (rng() - 0.5) * 0.35, 0);
      dummy.scale.set(42 + rng() * 52, 1, 30 + rng() * 44);
      dummy.updateMatrix();
      inst.setMatrixAt(i, dummy.matrix);
      col.set(colors[Math.floor(rng() * colors.length)]); col.offsetHSL(0, (rng() - 0.5) * 0.06, (rng() - 0.5) * 0.05);
      inst.setColorAt(i, col);
    }
    inst.instanceMatrix.needsUpdate = true; inst.instanceColor.needsUpdate = true;
    scene.add(inst);
  }
  // distant mountains
  {
    const r2 = mulberry32(4242);
    const count = 34;
    const geo = new THREE.ConeGeometry(1, 1, 7, 1); geo.translate(0, 0.5, 0);
    const mat = new THREE.MeshStandardMaterial({ roughness: 1, metalness: 0, flatShading: true, color: 0xffffff });
    const inst = new THREE.InstancedMesh(geo, mat, count);
    const snowGeo = new THREE.ConeGeometry(1, 1, 7, 1); snowGeo.translate(0, 0.5, 0);
    const snowMat = new THREE.MeshStandardMaterial({ roughness: 0.9, metalness: 0, flatShading: true, color: 0xe8eef6 });
    const snowList = [];
    const dummy = new THREE.Object3D(); const col = new THREE.Color();
    for (let i = 0; i < count; i++) {
      const baseR = 170 + r2() * 230;
      const dist = 1010 + baseR + r2() * 430;
      const ang = (i / count) * Math.PI * 2 + (r2() - 0.5) * 0.14;
      const h = 150 + r2() * 260 + (r2() < 0.2 ? 120 : 0);
      const x = Math.cos(ang) * dist, z = Math.sin(ang) * dist;
      dummy.position.set(x, 0, z);
      dummy.rotation.set(0, r2() * Math.PI, 0);
      dummy.scale.set(baseR, h, baseR);
      dummy.updateMatrix(); inst.setMatrixAt(i, dummy.matrix);
      col.setHSL(0.55 + r2() * 0.05, 0.16 + r2() * 0.12, 0.3 + r2() * 0.1);
      inst.setColorAt(i, col);
      if (h > 270) snowList.push({ x, z, baseR, h, rotY: dummy.rotation.y });
    }
    inst.instanceMatrix.needsUpdate = true; inst.instanceColor.needsUpdate = true;
    scene.add(inst);
    const snow = new THREE.InstancedMesh(snowGeo, snowMat, snowList.length);
    snowList.forEach((m, i) => {
      const capH = m.h * 0.3;
      dummy.position.set(m.x, m.h - capH + 0.5, m.z);
      dummy.rotation.set(0, m.rotY, 0);
      dummy.scale.set(m.baseR * 0.37, capH, m.baseR * 0.37);
      dummy.updateMatrix(); snow.setMatrixAt(i, dummy.matrix);
    });
    snow.instanceMatrix.needsUpdate = true;
    scene.add(snow);
  }
  // clouds
  const clouds = [];
  {
    const cloudTex = makeCloudTexture();
    const r2 = mulberry32(808);
    for (let i = 0; i < 11; i++) {
      const ang = (i / 11) * Math.PI * 2 + r2() * 0.5;
      const dist = 900 + r2() * 750;
      const mat = new THREE.SpriteMaterial({ map: cloudTex, transparent: true, opacity: 0.7, depthWrite: false, fog: false, color: 0xffffff });
      const sp = new THREE.Sprite(mat);
      sp.position.set(Math.cos(ang) * dist, 190 + r2() * 260, Math.sin(ang) * dist);
      const sc = 220 + r2() * 250;
      sp.scale.set(sc, sc * 0.46, 1);
      sp.userData.baseX = sp.position.x; sp.userData.baseZ = sp.position.z;
      sp.renderOrder = -5;
      scene.add(sp); clouds.push(sp);
    }
  }

  // -------------------------------------------------------------------------
  // ROAD SURFACE
  // -------------------------------------------------------------------------
  const asphaltTex = makeAsphaltTexture();
  const concreteTex = makeConcreteTexture();
  const roadMat = new THREE.MeshStandardMaterial({ map: asphaltTex, roughness: 0.94, metalness: 0.0, color: 0xffffff, side: THREE.DoubleSide });
  const markMat = new THREE.MeshStandardMaterial({ color: 0xe9e7de, roughness: 0.62, metalness: 0.0, side: THREE.DoubleSide, emissive: 0x171717, emissiveIntensity: 0.35 });
  const gravelMat = new THREE.MeshStandardMaterial({ color: 0x70695c, roughness: 1, side: THREE.DoubleSide });
  const medianMat = new THREE.MeshStandardMaterial({ map: grassTex, roughness: 1, side: THREE.DoubleSide, color: 0xbfc4ad });
  const railMat = new THREE.MeshStandardMaterial({ color: 0xb9c1c9, roughness: 0.38, metalness: 0.72, side: THREE.DoubleSide });

  const roadGroup = new THREE.Group(); scene.add(roadGroup);

  function buildStrip(offA, offB, y, mat, opts = {}) {
    const { uScale = 4, vScale = 4, M = N, skip = null } = opts;
    const pos = [], uv = [], idx = [];
    let vi = 0;
    for (let i = 0; i <= M; i++) {
      const sm = samples[i % N];
      const s = i * (length / M);
      const ok = !skip || !skip(s);
      if (!ok) { if (i > 0) { /* close strip segment */ } }
      const ax = sm.x + sm.rx * offA, az = sm.z + sm.rz * offA;
      const bx = sm.x + sm.rx * offB, bz = sm.z + sm.rz * offB;
      pos.push(ax, y, az, bx, y, bz);
      uv.push(offA / uScale, s / vScale, offB / uScale, s / vScale);
    }
    for (let i = 0; i < M; i++) {
      if (skip) {
        const mid = (i + 0.5) * (length / M);
        if (skip(mid)) continue;
      }
      const a = i * 2, b = a + 1, c = a + 2, d = a + 3;
      idx.push(a, b, c, b, d, c);
    }
    const geo = new THREE.BufferGeometry();
    geo.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
    geo.setAttribute('uv', new THREE.Float32BufferAttribute(uv, 2));
    geo.setIndex(idx);
    geo.computeVertexNormals();
    const mesh = new THREE.Mesh(geo, mat);
    mesh.receiveShadow = true;
    return mesh;
  }
  roadGroup.add(buildStrip(-11.6, 11.6, 0.006, gravelMat, { uScale: 6, vScale: 6 }));
  roadGroup.add(buildStrip(-10.45, -ROAD.INNER_EDGE, 0.026, roadMat, { uScale: 4, vScale: 4 }));
  roadGroup.add(buildStrip(ROAD.INNER_EDGE, 10.45, 0.028, roadMat, { uScale: 4, vScale: 4 }));
  roadGroup.add(buildStrip(-2.05, 2.05, 0.02, medianMat, { uScale: 4, vScale: 7 }));
  // concrete median curbs
  roadGroup.add(buildStrip(-2.3, -2.05, 0.07, new THREE.MeshStandardMaterial({ color: 0x8f8f8c, roughness: 0.9, side: THREE.DoubleSide })));
  roadGroup.add(buildStrip(2.05, 2.3, 0.07, new THREE.MeshStandardMaterial({ color: 0x8f8f8c, roughness: 0.9, side: THREE.DoubleSide })));

  // solid lines
  for (const off of [9.82, 2.68, -9.82, -2.68]) {
    roadGroup.add(buildStrip(off - 0.085, off + 0.085, 0.058, markMat, { uScale: 4, vScale: 4 }));
  }
  // dashed lane dividers
  function buildDashed(offset, width, dashLen, gapLen, y) {
    const pos = [], idx = [];
    const period = dashLen + gapLen;
    let base = 0;
    for (let s0 = 0; s0 < length; s0 += period) {
      const a = sampleAt(s0), b = sampleAt(s0 + dashLen);
      const hw = width / 2;
      pos.push(
        a.x + a.rx * (offset - hw), y, a.z + a.rz * (offset - hw),
        a.x + a.rx * (offset + hw), y, a.z + a.rz * (offset + hw),
        b.x + b.rx * (offset - hw), y, b.z + b.rz * (offset - hw),
        b.x + b.rx * (offset + hw), y, b.z + b.rz * (offset + hw)
      );
      idx.push(base, base + 1, base + 2, base + 1, base + 3, base + 2);
      base += 4;
    }
    const geo = new THREE.BufferGeometry();
    geo.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
    geo.setIndex(idx); geo.computeVertexNormals();
    const mesh = new THREE.Mesh(geo, markMat); mesh.receiveShadow = true;
    return mesh;
  }
  roadGroup.add(buildDashed(6.25, 0.16, 3.2, 6.8, 0.058));
  roadGroup.add(buildDashed(-6.25, 0.16, 3.2, 6.8, 0.058));

  // guardrails
  function nearCityS(s, range) {
    for (const c of cities) if (Math.abs(wrapDelta(s - c.s, length)) < range) return c;
    return null;
  }
  function buildRail(offset, y0, y1, skipOuter) {
    const pos = [], idx = [];
    const M = N;
    const keep = [];
    for (let i = 0; i <= M; i++) {
      const sm = samples[i % N];
      pos.push(sm.x + sm.rx * offset, y0, sm.z + sm.rz * offset);
      pos.push(sm.x + sm.rx * offset, y1, sm.z + sm.rz * offset);
    }
    for (let i = 0; i < M; i++) {
      if (skipOuter) {
        const mid = (i + 0.5) * DS;
        let skip = false;
        for (const c of cities) if (Math.abs(wrapDelta(mid - c.s, length)) < 11.5) { skip = true; break; }
        if (skip) continue;
      }
      const a = i * 2, b = a + 1, c = a + 2, d = a + 3;
      idx.push(a, b, c, b, d, c);
    }
    const geo = new THREE.BufferGeometry();
    geo.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
    geo.setIndex(idx); geo.computeVertexNormals();
    const mesh = new THREE.Mesh(geo, railMat);
    return mesh;
  }
  roadGroup.add(buildRail(10.95, 0.38, 0.8, true));
  roadGroup.add(buildRail(-10.95, 0.38, 0.8, false));
  roadGroup.add(buildRail(2.42, 0.36, 0.78, false));
  roadGroup.add(buildRail(-2.42, 0.36, 0.78, false));
  // guardrail posts
  {
    const offsets = [10.98, 2.45, -2.45, -10.98];
    const mats = [];
    const dummy = new THREE.Object3D();
    for (let i = 0; i < N; i += 2) {
      const sm = samples[i];
      for (const off of offsets) {
        if (off > 10 && nearCityS(sm.s, 12)) continue;
        dummy.position.set(sm.x + sm.rx * off, 0.42, sm.z + sm.rz * off);
        dummy.rotation.set(0, Math.atan2(sm.tx, sm.tz), 0);
        dummy.scale.set(0.13, 0.84, 0.13);
        dummy.updateMatrix(); mats.push(dummy.matrix.clone());
      }
    }
    const post = new THREE.InstancedMesh(new THREE.BoxGeometry(1, 1, 1), new THREE.MeshStandardMaterial({ color: 0x69727b, roughness: 0.6, metalness: 0.5 }), mats.length);
    mats.forEach((m, i) => post.setMatrixAt(i, m));
    post.instanceMatrix.needsUpdate = true;
    roadGroup.add(post);
  }

  // -------------------------------------------------------------------------
  // TREES
  // -------------------------------------------------------------------------
  {
    const r2 = mulberry32(912);
    const pines = [], leafs = [];
    const tryTree = (x, z, kind) => {
      const ht = 2.2 + r2() * 2.4;
      if (kind === 'pine') pines.push({ x, z, ht, h: 6.5 + r2() * 5.5, w: 2.2 + r2() * 1.5, rot: r2() * 6.28, hue: r2() });
      else leafs.push({ x, z, ht, h: 3.6 + r2() * 2.8, w: 2.4 + r2() * 1.7, rot: r2() * 6.28, hue: r2() });
    };
    // roadside belts
    for (let i = 0; i < N; i += 3) {
      const sm = samples[i];
      if (r2() < 0.72) {
        const lat = 17 + r2() * 95;
        const d = Math.abs(wrapDelta(sm.s - (cities[Math.floor(r2() * cities.length)].s), length));
        const nearCity = nearCityS(sm.s, 40);
        if (!nearCity || lat > 105) {
          const off = (r2() < 0.5 ? 1 : -1) * lat;
          tryTree(sm.x + sm.rx * off + (r2() - 0.5) * 8, sm.z + sm.rz * off + (r2() - 0.5) * 8, r2() < 0.55 ? 'pine' : 'leaf');
        }
      }
      if (r2() < 0.6) {
        const off = -(17 + r2() * 110);
        tryTree(sm.x + sm.rx * off + (r2() - 0.5) * 8, sm.z + sm.rz * off + (r2() - 0.5) * 8, r2() < 0.55 ? 'pine' : 'leaf');
      }
    }
    // forest inside the loop
    let attempts = 0;
    while (pines.length + leafs.length < 900 && attempts < 1400) {
      attempts++;
      const ang = r2() * Math.PI * 2, rad = 40 + r2() * 470;
      const x = Math.cos(ang) * rad, z = Math.sin(ang) * rad;
      let ok = true;
      for (let k = 0; k < N; k += 6) {
        const sm = samples[k];
        if ((sm.x - x) ** 2 + (sm.z - z) ** 2 < 38 * 38) { ok = false; break; }
      }
      if (!ok) continue;
      tryTree(x, z, r2() < 0.55 ? 'pine' : 'leaf');
    }
    const dummy = new THREE.Object3D(), col = new THREE.Color();
    const trunkMat = new THREE.MeshStandardMaterial({ color: 0x4b3a2c, roughness: 1 });
    const trunkGeo = new THREE.CylinderGeometry(0.55, 0.75, 1, 6); trunkGeo.translate(0, 0.5, 0);
    const pineGeo = new THREE.ConeGeometry(1, 1, 7); pineGeo.translate(0, 0.5, 0);
    const leafGeo = new THREE.IcosahedronGeometry(1, 1);
    const pineMat = new THREE.MeshStandardMaterial({ color: 0xffffff, roughness: 1, flatShading: true });
    const leafMat = new THREE.MeshStandardMaterial({ color: 0xffffff, roughness: 1, flatShading: true });
    const all = [...pines.map(t => ({ ...t, kind: 0 })), ...leafs.map(t => ({ ...t, kind: 1 }))];
    const trunks = new THREE.InstancedMesh(trunkGeo, trunkMat, all.length);
    const pineMesh = new THREE.InstancedMesh(pineGeo, pineMat, pines.length);
    const leafMesh = new THREE.InstancedMesh(leafGeo, leafMat, leafs.length);
    let pi = 0, li = 0;
    all.forEach((t, i) => {
      dummy.position.set(t.x, 0, t.z); dummy.rotation.set(0, t.rot, 0); dummy.scale.set(0.32 + t.hue * 0.12, t.ht, 0.32 + t.hue * 0.12);
      dummy.updateMatrix(); trunks.setMatrixAt(i, dummy.matrix);
      if (t.kind === 0) {
        dummy.position.set(t.x, t.ht * 0.72, t.z); dummy.rotation.set(0, t.rot, 0); dummy.scale.set(t.w, t.h, t.w);
        dummy.updateMatrix(); pineMesh.setMatrixAt(pi, dummy.matrix);
        col.setHSL(0.32 + t.hue * 0.04, 0.32 + t.hue * 0.16, 0.2 + t.hue * 0.1); pineMesh.setColorAt(pi, col); pi++;
      } else {
        dummy.position.set(t.x, t.ht + t.h * 0.5, t.z); dummy.rotation.set(t.hue * 0.4, t.rot, 0); dummy.scale.set(t.w, t.h, t.w);
        dummy.updateMatrix(); leafMesh.setMatrixAt(li, dummy.matrix);
        col.setHSL(0.24 + t.hue * 0.09, 0.4 + t.hue * 0.15, 0.26 + t.hue * 0.1); leafMesh.setColorAt(li, col); li++;
      }
    });
    trunks.instanceMatrix.needsUpdate = true; pineMesh.instanceMatrix.needsUpdate = true; leafMesh.instanceMatrix.needsUpdate = true;
    pineMesh.instanceColor.needsUpdate = true; leafMesh.instanceColor.needsUpdate = true;
    scene.add(trunks, pineMesh, leafMesh);
  }

  // -------------------------------------------------------------------------
  // FACADE MATERIALS
  // -------------------------------------------------------------------------
  const facadeMats = {};
  for (const type of ['brick', 'cream', 'ochre', 'grey', 'glass']) {
    const { map, emissive } = makeFacade(type);
    facadeMats[type] = new THREE.MeshStandardMaterial({
      map, emissiveMap: emissive, emissive: 0xffffff, emissiveIntensity: 0, roughness: type === 'glass' || type === 'grey' ? 0.55 : 0.88, metalness: type === 'glass' ? 0.25 : 0.0,
    });
  }
  const roofMat = new THREE.MeshStandardMaterial({ color: 0x454a51, roughness: 0.92 });

  // -------------------------------------------------------------------------
  // DEPOTS, CITIES, LANDMARKS, SIGNS
  // -------------------------------------------------------------------------
  const animated = { windmills: [], wheels: [] };
  const depotLightMats = [];
  const companyColors = cities.map(c => new THREE.Color(c.accent));

  function textSignTexture(city) {
    return canvasTexture(1536, 256, (g, w, h) => {
      g.fillStyle = '#0d1b2e'; g.fillRect(0, 0, w, h);
      g.fillStyle = city.accent; g.fillRect(0, 0, 28, h);
      g.fillStyle = 'rgba(255,255,255,0.08)';
      for (let i = 0; i < 5; i++) g.fillRect(1200 + i * 70, -40, 34, 360);
      g.fillStyle = '#ffffff';
      g.font = 'italic 800 136px "Barlow Condensed", "Arial Narrow", Impact, sans-serif';
      g.textBaseline = 'middle';
      g.fillText(city.company, 74, 112);
      g.fillStyle = 'rgba(255,255,255,0.62)';
      g.font = '600 31px "Inter", Arial, sans-serif';
      g.fillText(`FREIGHT TERMINAL  ·  ${city.name.toUpperCase()}  ·  ${city.country}`, 82, 206);
      g.textAlign = 'right';
      g.fillStyle = city.accent;
      g.font = '800 96px "Barlow Condensed", Impact, sans-serif';
      g.fillText(city.code, 1486, 118);
      g.textAlign = 'left';
    }, { clamp: true });
  }

  function makeDoorTexture() {
    return canvasTexture(128, 128, (g, w, h) => {
      g.fillStyle = '#39424c'; g.fillRect(0, 0, w, h);
      for (let y = 0; y < h; y += 12) {
        g.fillStyle = y % 24 === 0 ? 'rgba(255,255,255,0.07)' : 'rgba(0,0,0,0.2)';
        g.fillRect(0, y, w, 5);
      }
    });
  }
  const doorTex = makeDoorTexture();

  function gantrySignTexture(city) {
    return canvasTexture(1024, 360, (g, w, h) => {
      g.fillStyle = '#0b6b3c'; g.fillRect(0, 0, w, h);
      g.strokeStyle = '#f2f4ef'; g.lineWidth = 14; g.strokeRect(16, 16, w - 32, h - 32);
      g.fillStyle = '#f4f6f1';
      g.textBaseline = 'middle';
      g.font = '800 160px "Barlow Condensed", "Arial Narrow", Impact, sans-serif';
      g.fillText(city.name.toUpperCase(), 62, 150);
      g.font = '600 42px "Inter", Arial, sans-serif';
      g.fillStyle = 'rgba(240,245,240,0.88)';
      g.fillText(`${city.tagline.toUpperCase()}  ·  ${city.country}`, 68, 272);
      // highway shield
      g.fillStyle = '#f2f4ef'; g.beginPath(); g.roundRect(808, 48, 156, 126, 18); g.fill();
      g.fillStyle = '#0b6b3c'; g.font = '800 94px "Barlow Condensed", Impact, sans-serif'; g.textAlign = 'center';
      g.fillText('A1', 886, 114);
      g.textAlign = 'left';
      g.fillStyle = '#f4f6f1'; g.font = '700 40px "Inter", Arial, sans-serif';
      g.fillText('EXIT  ' + (city.index + 1), 830, 226);
    }, { clamp: true });
  }
  const speedSignTex = canvasTexture(256, 256, (g, w, h) => {
    g.clearRect(0, 0, w, h);
    g.fillStyle = '#f5f5f2'; g.beginPath(); g.arc(128, 128, 124, 0, Math.PI * 2); g.fill();
    g.strokeStyle = '#d92b2b'; g.lineWidth = 30; g.beginPath(); g.arc(128, 128, 106, 0, Math.PI * 2); g.stroke();
    g.fillStyle = '#15171a'; g.font = '800 112px "Barlow Condensed", Impact, sans-serif'; g.textAlign = 'center'; g.textBaseline = 'middle';
    g.fillText('100', 128, 134);
  }, { clamp: true });
  const speedSignMat = new THREE.MeshStandardMaterial({ map: speedSignTex, transparent: true, roughness: 0.6, metalness: 0.1, side: THREE.DoubleSide });

  function buildGantry(city, s, tex, textLabel) {
    const f = sampleAt(s);
    const g = new THREE.Group();
    const p = world.lanePos(s, 0);
    g.position.set(p.x, 0, p.z);
    g.rotation.y = p.yaw;
    const steel = new THREE.MeshStandardMaterial({ color: 0x8a9299, roughness: 0.45, metalness: 0.65 });
    const postGeo = new THREE.CylinderGeometry(0.16, 0.2, 7.8, 10);
    for (const x of [1.45, 11.8]) {
      const post = new THREE.Mesh(postGeo, steel); post.position.set(x, 3.9, 0); g.add(post);
      const base = new THREE.Mesh(new THREE.CylinderGeometry(0.42, 0.5, 0.35, 10), steel); base.position.set(x, 0.17, 0); g.add(base);
    }
    const beam = new THREE.Mesh(new THREE.BoxGeometry(11.2, 0.34, 0.34), steel); beam.position.set(6.6, 7.65, 0); g.add(beam);
    // sign board (faces oncoming traffic: local -z)
    const boardMat = new THREE.MeshStandardMaterial({ map: tex, roughness: 0.65, metalness: 0.05, emissive: 0xffffff, emissiveMap: tex, emissiveIntensity: 0.05 });
    const board = new THREE.Mesh(new THREE.BoxGeometry(6.4, 2.25, 0.1), [steel, steel, steel, steel, steel, steel]);
    board.position.set(6.35, 6.25, -0.24); g.add(board);
    const face = new THREE.Mesh(new THREE.PlaneGeometry(6.3, 2.15), boardMat);
    face.position.set(6.35, 6.25, -0.30); face.rotation.y = Math.PI; g.add(face);
    scene.add(g);
    return g;
  }

  function buildStreetLight(group, lx, lz, h = 9, arm = 1.9, facing = -1) {
    const steel = new THREE.MeshStandardMaterial({ color: 0x7f878e, roughness: 0.5, metalness: 0.6 });
    const pole = new THREE.Mesh(new THREE.CylinderGeometry(0.09, 0.14, h, 8), steel);
    pole.position.set(lx, h / 2, lz); group.add(pole);
    const armMesh = new THREE.Mesh(new THREE.BoxGeometry(arm, 0.09, 0.09), steel);
    armMesh.position.set(lx + facing * arm / 2, h - 0.1, lz); group.add(armMesh);
    const lampMat = new THREE.MeshStandardMaterial({ color: 0xfff3d6, emissive: 0xffd9a0, emissiveIntensity: 0.25, roughness: 0.4 });
    const lamp = new THREE.Mesh(new THREE.BoxGeometry(0.75, 0.12, 0.28), lampMat);
    lamp.position.set(lx + facing * arm, h - 0.17, lz); group.add(lamp);
    depotLightMats.push(lampMat);
    return lampMat;
  }

  function buildDepotAndCity(city) {
    const cg = new THREE.Group();
    cg.position.set(city.P.x, 0, city.P.z);
    cg.rotation.y = city.yaw; // local +x = right/outward, +z = travel direction
    scene.add(cg);
    city.group = cg;

    // --- yard pad + access road ---
    const yardGeo = new THREE.PlaneGeometry(22.4, 24.0); yardGeo.rotateX(-Math.PI / 2);
    const yardMat = new THREE.MeshStandardMaterial({ map: concreteTex.clone(), roughness: 0.93, metalness: 0, color: 0xffffff });
    yardMat.map.needsUpdate = true; yardMat.map.wrapS = yardMat.map.wrapT = THREE.RepeatWrapping; yardMat.map.repeat.set(4.5, 4.8);
    const yard = new THREE.Mesh(yardGeo, yardMat);
    yard.position.set(28.2, 0.034, 0); yard.receiveShadow = true; cg.add(yard);
    const accGeo = new THREE.PlaneGeometry(7.1, 9.6); accGeo.rotateX(-Math.PI / 2);
    const acc = new THREE.Mesh(accGeo, new THREE.MeshStandardMaterial({ map: concreteTex.clone(), roughness: 0.94 })); acc.material.map.needsUpdate = true;
    acc.position.set(13.9, 0.038, 0); acc.receiveShadow = true; cg.add(acc);

    // --- yellow unloading bay markings ---
    const yellowMat = new THREE.MeshStandardMaterial({ color: 0xf2c23a, roughness: 0.7, emissive: 0x4a3808, emissiveIntensity: 0.35 });
    const bar = (w, d, x, z) => {
      const m = new THREE.Mesh(new THREE.PlaneGeometry(w, d), yellowMat); m.rotation.x = -Math.PI / 2; m.position.set(x, 0.066, z); cg.add(m);
    };
    const BX = 28.2, BZ = 0, BW = 12.5, BL = 8.2;
    bar(0.18, BL * 2, BX - BW / 2, BZ); bar(0.18, BL * 2, BX + BW / 2, BZ);
    bar(BW, 0.18, BX, BZ - BL); bar(BW, 0.18, BX, BZ + BL);
    for (const sx of [-1, 1]) for (const sz of [-1, 1]) bar(1.6, 0.22, BX + sx * (BW / 2 - 0.7), BZ + sz * (BL - 0.55));

    // --- warehouse ---
    const whMat = new THREE.MeshStandardMaterial({ color: 0xd4d2cc, roughness: 0.86, metalness: 0.05 });
    const accentMat = new THREE.MeshStandardMaterial({ color: city.accent, roughness: 0.55, metalness: 0.15, emissive: city.accent, emissiveIntensity: 0.05 });
    const darkMat = new THREE.MeshStandardMaterial({ color: 0x2e343b, roughness: 0.7, metalness: 0.2 });
    const wh = new THREE.Mesh(new THREE.BoxGeometry(12, 8.6, 24), whMat); wh.position.set(45, 4.3, 0); cg.add(wh);
    // slight front face to make it look structured
    const fascia = new THREE.Mesh(new THREE.BoxGeometry(12.7, 0.5, 24.7), darkMat); fascia.position.set(45, 8.75, 0); cg.add(fascia);
    const stripe = new THREE.Mesh(new THREE.BoxGeometry(0.22, 1.15, 24.2), accentMat); stripe.position.set(38.94, 7.9, 0); cg.add(stripe);
    // loading doors
    const doorMat = new THREE.MeshStandardMaterial({ map: doorTex, roughness: 0.6, metalness: 0.3 });
    for (const z of [-7.4, 0, 7.4]) {
      const door = new THREE.Mesh(new THREE.PlaneGeometry(4.8, 3.9), doorMat);
      door.position.set(38.94, 2.05, z); door.rotation.y = -Math.PI / 2; cg.add(door);
      const frame = new THREE.Mesh(new THREE.BoxGeometry(0.14, 4.15, 5.1), darkMat); frame.position.set(38.99, 2.1, z); cg.add(frame);
      door.position.x = 38.9;
      for (const bz of [-2, 2]) {
        const bump = new THREE.Mesh(new THREE.BoxGeometry(0.2, 0.55, 0.3), yellowMat); bump.position.set(38.85, 0.62, z + bz); cg.add(bump);
      }
    }
    // canopy
    const canopy = new THREE.Mesh(new THREE.BoxGeometry(2.6, 0.22, 23.2), darkMat); canopy.position.set(37.8, 4.45, 0); cg.add(canopy);
    for (const z of [-9.5, -3.2, 3.2, 9.5]) {
      const lampMat = new THREE.MeshStandardMaterial({ color: 0xfff1d0, emissive: 0xffd18a, emissiveIntensity: 0.5, roughness: 0.4 });
      const lamp = new THREE.Mesh(new THREE.BoxGeometry(0.22, 0.08, 1.0), lampMat); lamp.position.set(37.2, 4.31, z); cg.add(lamp);
      depotLightMats.push(lampMat);
    }
    // company sign
    const signTex = textSignTexture(city);
    const signMat = new THREE.MeshStandardMaterial({ map: signTex, roughness: 0.55, emissive: 0xffffff, emissiveMap: signTex, emissiveIntensity: 0.13 });
    const sign = new THREE.Mesh(new THREE.PlaneGeometry(17.5, 2.9), signMat);
    sign.position.set(38.89, 6.35, 0); sign.rotation.y = -Math.PI / 2; cg.add(sign);

    // yard props: containers + pallets + forklift-ish buggy
    const contCols = ['#2c4c72', '#8c3a32', '#3f6a54'];
    [[22.0, 14.2, 0], [22.2, -14.6, 1]].forEach(([x, z, ci]) => {
      const cont = new THREE.Mesh(new THREE.BoxGeometry(2.5, 2.6, 6.1), new THREE.MeshStandardMaterial({ color: contCols[ci], roughness: 0.8, metalness: 0.15 }));
      cont.position.set(x, 1.3, z); cg.add(cont);
      // corrugation hint
      for (let k = -2; k <= 2; k++) {
        const rib = new THREE.Mesh(new THREE.BoxGeometry(0.05, 2.45, 0.12), new THREE.MeshStandardMaterial({ color: 0x000000, transparent: true, opacity: 0.16 }));
        rib.position.set(x - 1.27, 1.3, z + k * 1.05); cg.add(rib);
      }
    });
    const palletMat = new THREE.MeshStandardMaterial({ color: 0xb08a57, roughness: 0.9 });
    for (let k = 0; k < 3; k++) {
      const box = new THREE.Mesh(new THREE.BoxGeometry(1.1, 1.0 + k * 0.15, 1.2), palletMat);
      box.position.set(36.5 + (k % 2) * 0.15, 0.55 + k * 0.08, 10.4 - k * 1.35); cg.add(box);
    }
    for (let k = 0; k < 2; k++) {
      const box = new THREE.Mesh(new THREE.BoxGeometry(1.2, 1.2, 1.25), palletMat); box.position.set(36.8, 0.65, -10.4 - k * 1.4); cg.add(box);
    }
    // light poles
    buildStreetLight(cg, 17.2, 12.6, 10, 2.0, 1);
    buildStreetLight(cg, 17.2, -12.6, 10, 2.0, 1);

    // ================= CITY BUILDINGS =================
    city.batch = {};
    const batches = {};
    const getBatch = (key) => batches[key] || (batches[key] = new Batch());
    const roofBatch = new Batch();
    const reserved = getLandmarkPlan(city);

    const rows = getCityRows(city);
    for (const row of rows) {
      let z = -185 + rng() * 14;
      while (z < 185) {
        const depth = 11 + rng() * 9;
        const w = 13 + rng() * 8;
        const x = row.x + (rng() - 0.5) * 14;
        const cz = z + depth / 2;
        z += depth + 5 + rng() * 10;
        if (rng() < 0.2) continue;
        // keep the landmark area clear
        if (reserved.some(r => Math.abs(x - r.x) < r.hw + w / 2 && Math.abs(cz - r.z) < r.hd + depth / 2)) continue;
        const floors = Math.max(2, 2 * Math.round((row.minH + rng() * (row.maxH - row.minH)) / 6.2));
        const h = floors * 3.1 + 0.8;
        const type = row.types[Math.floor(rng() * row.types.length)];
        const colsX = Math.max(2, 2 * Math.round(w / 6.0));
        const colsZ = Math.max(2, 2 * Math.round(depth / 6.0));
        getBatch(type).building(x, cz, w, depth, h, 0, colsX / 2, colsZ / 2, floors / 2);
        roofBatch.roof(x, cz, w, depth, h);
        // occasional rooftop box
        if (rng() < 0.55) {
          const bw = 2.5 + rng() * 3, bd = 2.5 + rng() * 3, bh = 1.2 + rng() * 1.8;
          getBatch('grey').building(x + (rng() - 0.5) * (w * 0.3), cz + (rng() - 0.5) * (depth * 0.3), bw, bd, bh, h, 0.5, 0.5, 0.25);
          roofBatch.roof(x, cz, bw, bd, h + bh);
        }
      }
    }
    // extra city blocks further out
    for (let k = 0; k < 14; k++) {
      const x = 118 + rng() * 145, cz = -200 + rng() * 400;
      if (reserved.some(r => Math.abs(x - r.x) < r.hw + 7 && Math.abs(cz - r.z) < r.hd + 7)) continue;
      const w = 14 + rng() * 10, depth = 12 + rng() * 9;
      const floors = Math.max(2, 2 * Math.round((10 + rng() * 26) / 6.2));
      const h = floors * 3.1 + 0.8;
      const type = rows[Math.floor(rng() * rows.length)].types[Math.floor(rng() * 2)];
      getBatch(type).building(x, cz, w, depth, h, 0, Math.round(w / 3) / 2, Math.round(depth / 3) / 2, floors / 2);
      roofBatch.roof(x, cz, w, depth, h);
    }
    for (const key of Object.keys(batches)) {
      const m = batches[key].build(facadeMats[key]);
      if (m) cg.add(m);
    }
    const roofMesh = roofBatch.build(roofMat);
    if (roofMesh) cg.add(roofMesh);

    buildLandmark(city, cg, reserved);

    // gantry sign 155 m before the city
    buildGantry(city, city.s - 155, gantrySignTexture(city), city.name);

    // hero street lights along the highway edge near the city
    for (const d of [-64, -32, 34, 64]) {
      const g = new THREE.Group();
      const p = world.lanePos(city.s + d, 0);
      g.position.set(p.x, 0, p.z); g.rotation.y = p.yaw;
      buildStreetLight(g, 11.9, 0, 11.5, 2.2, -1);
      cg.parent.add(g);
    }
  }

  function getCityRows(city) {
    const tall = { windmill: 16, skyline: 34, church: 18, wheel: 22, duomo: 22 }[city.landmark] || 22;
    const far = city.landmark === 'skyline' ? { minH: 40, maxH: 78 } : { minH: 16, maxH: tall };
    return [
      { x: 82, minH: 8, maxH: 15, types: ['brick', 'cream', 'ochre'] },
      { x: 116, minH: 12, maxH: 22, types: ['cream', 'grey', 'brick', 'ochre'] },
      { x: 156, minH: 16, maxH: Math.min(34, far.maxH), types: ['grey', 'cream', 'glass', 'ochre'] },
      { x: 204, minH: far.minH, maxH: far.maxH, types: city.landmark === 'skyline' ? ['glass', 'glass', 'grey'] : ['cream', 'grey', 'ochre', 'glass'] },
    ];
  }
  function getLandmarkPlan(city) {
    switch (city.landmark) {
      case 'windmill': return [{ x: 92, z: -38, hw: 13, hd: 13 }];
      case 'skyline': return [{ x: 150, z: 46, hw: 38, hd: 26 }, { x: 112, z: 72, hw: 10, hd: 10 }];
      case 'church': return [{ x: 94, z: 42, hw: 20, hd: 18 }];
      case 'wheel': return [{ x: 102, z: -55, hw: 25, hd: 25 }];
      case 'duomo': return [{ x: 96, z: 40, hw: 22, hd: 22 }];
      default: return [];
    }
  }

  function mesh(geo, mat, x, y, z, parent, rx = 0, ry = 0, rz = 0) {
    const m = new THREE.Mesh(geo, mat); m.position.set(x, y, z); m.rotation.set(rx, ry, rz); parent.add(m); return m;
  }

  function buildLandmark(city, cg, reserved) {
    const stone = new THREE.MeshStandardMaterial({ color: 0xe7dcc8, roughness: 0.85 });
    const darkStone = new THREE.MeshStandardMaterial({ color: 0x57504a, roughness: 0.9 });
    const copper = new THREE.MeshStandardMaterial({ color: 0x5e8d7e, roughness: 0.6, metalness: 0.3 });
    const gold = new THREE.MeshStandardMaterial({ color: 0xd8a935, roughness: 0.35, metalness: 0.7, emissive: 0x5a3c06, emissiveIntensity: 0.25 });
    const white = new THREE.MeshStandardMaterial({ color: 0xeee7db, roughness: 0.8 });

    if (city.landmark === 'windmill') {
      const g = new THREE.Group(); g.position.set(92, 0, -38); cg.add(g);
      const bodyMat = new THREE.MeshStandardMaterial({ color: 0xdccdb4, roughness: 0.9 });
      mesh(new THREE.CylinderGeometry(2.2, 3.5, 15, 14), bodyMat, 0, 7.5, 0, g);
      mesh(new THREE.CylinderGeometry(3.0, 3.0, 0.5, 14), darkStone, 0, 15.2, 0, g);
      mesh(new THREE.ConeGeometry(3.1, 3.8, 14), new THREE.MeshStandardMaterial({ color: 0x7b3a2e, roughness: 0.8 }), 0, 17.3, 0, g);
      // door + windows
      mesh(new THREE.BoxGeometry(1.6, 2.8, 0.2), new THREE.MeshStandardMaterial({ color: 0x42301f, roughness: 0.8 }), -2.85, 1.6, 0, g, 0, Math.PI / 2, 0);
      for (const y of [6.5, 10.5]) mesh(new THREE.BoxGeometry(0.15, 1.0, 0.8), new THREE.MeshStandardMaterial({ color: 0x2c3a48, roughness: 0.4 }), -3.15 + (y - 6.5) * 0.05, y, 0, g);
      // sails (rotate around x axis in the YZ plane, facing the road)
      const hub = new THREE.Group(); hub.position.set(-3.4, 15.5, 0); g.add(hub);
      mesh(new THREE.CylinderGeometry(0.55, 0.55, 1.0, 12), darkStone, 0, 0, 0, hub, 0, 0, Math.PI / 2);
      for (let k = 0; k < 4; k++) {
        const arm = new THREE.Group(); arm.rotation.x = k * Math.PI / 2; hub.add(arm);
        mesh(new THREE.BoxGeometry(0.18, 10.2, 0.22), darkStone, 0, 5.2, 0, arm);
        mesh(new THREE.BoxGeometry(0.1, 8.0, 1.55), new THREE.MeshStandardMaterial({ color: 0xf0e4cf, roughness: 0.85, side: THREE.DoubleSide }), -0.08, 5.9, 0.95, arm);
        for (let r = 0; r < 4; r++) mesh(new THREE.BoxGeometry(0.16, 0.1, 1.65), darkStone, 0, 2.8 + r * 2.0, 0.95, arm);
      }
      animated.windmills.push(hub);
    } else if (city.landmark === 'skyline') {
      // tall glass towers in the reserved zone
      const batch = new Batch();
      const towers = [[150, 46, 22, 20, 92], [132, 58, 18, 16, 66], [170, 36, 20, 18, 76], [154, 72, 14, 14, 56]];
      for (const [x, z, w, d, h] of towers) {
        const floors = 2 * Math.round(h / 6.2), hh = floors * 3.1 + 0.8;
        batch.building(x, z, w, d, hh, 0, 6, 5, floors / 2);
        const cap = mesh(new THREE.BoxGeometry(w * 0.6, 2.4, d * 0.6), new THREE.MeshStandardMaterial({ color: 0x58636e, roughness: 0.4, metalness: 0.5 }), x, hh + 1.2, z, cg);
        mesh(new THREE.CylinderGeometry(0.12, 0.2, 14, 8), darkStone, x, hh + 8.5, z, cg);
      }
      const m = batch.build(facadeMats.glass); if (m) cg.add(m);
      // telecom tower
      const tx = 108, tz = 86;
      mesh(new THREE.CylinderGeometry(1.0, 2.2, 52, 10), new THREE.MeshStandardMaterial({ color: 0xb8bfc6, roughness: 0.5, metalness: 0.4 }), tx, 26, tz, cg);
      mesh(new THREE.SphereGeometry(5.4, 18, 12), new THREE.MeshStandardMaterial({ color: 0xcbd4dc, roughness: 0.35, metalness: 0.5 }), tx, 56, tz, cg);
      mesh(new THREE.CylinderGeometry(0.12, 0.3, 24, 8), darkStone, tx, 71, tz, cg);
      // red beacon
      mesh(new THREE.SphereGeometry(0.45, 8, 6), new THREE.MeshStandardMaterial({ color: 0xff3b30, emissive: 0xff2a1f, emissiveIntensity: 2.4 }), tx, 83.2, tz, cg);
      // low podium blocks around towers
      const podium = new Batch();
      podium.building(150, 46, 58, 40, 12, 0, 9, 6, 2);
      const pm = podium.build(facadeMats.grey); if (pm) cg.add(pm);
    } else if (city.landmark === 'church') {
      const g = new THREE.Group(); g.position.set(94, 0, 42); cg.add(g);
      const brick = new THREE.MeshStandardMaterial({ color: 0xb66a4b, roughness: 0.88 });
      const cream = new THREE.MeshStandardMaterial({ color: 0xe4d6bf, roughness: 0.88 });
      // nave
      mesh(new THREE.BoxGeometry(22, 14, 10), brick, 0, 7, 0, g);
      mesh(new THREE.BoxGeometry(23, 1.0, 11), darkStone, 0, 14, 0, g);
      // pitched roof via two tilted slabs
      mesh(new THREE.BoxGeometry(23, 0.5, 7.2), new THREE.MeshStandardMaterial({ color: 0x6b3d34, roughness: 0.8 }), 0, 16.4, 3.0, g, 0.62, 0, 0);
      mesh(new THREE.BoxGeometry(23, 0.5, 7.2), new THREE.MeshStandardMaterial({ color: 0x6b3d34, roughness: 0.8 }), 0, 16.4, -3.0, g, -0.62, 0, 0);
      // front towers near road (negative x)
      for (const z of [-5.4, 5.4]) {
        mesh(new THREE.BoxGeometry(6.2, 27, 6.2), cream, -10.5, 13.5, z, g);
        mesh(new THREE.BoxGeometry(7.0, 0.9, 7.0), cream, -10.5, 26.6, z, g);
        const dome = mesh(new THREE.SphereGeometry(3.1, 16, 12), copper, -10.5, 29.4, z, g); dome.scale.y = 1.15;
        mesh(new THREE.ConeGeometry(1.1, 5.0, 12), copper, -10.5, 34.0, z, g);
        mesh(new THREE.SphereGeometry(0.36, 8, 6), gold, -10.5, 36.7, z, g);
        for (const wy of [18, 22]) mesh(new THREE.BoxGeometry(0.18, 2.0, 1.2), darkStone, -13.62, wy, z, g);
      }
      // clock on gable
      mesh(new THREE.CylinderGeometry(1.5, 1.5, 0.25, 18), new THREE.MeshStandardMaterial({ color: 0xf4e9d4, roughness: 0.5 }), -11.0, 17.5, 0, g, 0, 0, Math.PI / 2);
      // arched windows along nave (facing road)
      for (const z of [-3, 3]) mesh(new THREE.BoxGeometry(0.2, 4.0, 1.8), new THREE.MeshStandardMaterial({ color: 0x27384b, roughness: 0.3 }), -11.03, 8.0, z + 0, g);
    } else if (city.landmark === 'wheel') {
      const g = new THREE.Group(); g.position.set(102, 0, -55); cg.add(g);
      const red = new THREE.MeshStandardMaterial({ color: 0xb5372f, roughness: 0.5, metalness: 0.35 });
      const goldM = gold;
      const R = 18, cy = 23;
      // support A-frame (legs from ground to hub)
      const legMat = new THREE.MeshStandardMaterial({ color: 0x7a2a25, roughness: 0.6, metalness: 0.3 });
      for (const sx of [-7, 7]) {
        mesh(new THREE.CylinderGeometry(0.45, 0.7, 30, 8), legMat, 0, 13, sx, g, sx > 0 ? -0.48 : 0.48, 0, 0);
      }
      mesh(new THREE.CylinderGeometry(0.6, 0.6, 3.2, 10), darkStone, 0, cy, 0, g, 0, 0, Math.PI / 2);
      // rotating wheel in the YZ plane (axis along x)
      const wheel = new THREE.Group(); wheel.position.set(0, cy, 0); g.add(wheel);
      const rimGeo = new THREE.TorusGeometry(R, 0.42, 8, 56);
      const rim1 = mesh(rimGeo, red, -0.7, 0, 0, wheel, 0, Math.PI / 2, 0);
      const rim2 = mesh(rimGeo, red, 0.7, 0, 0, wheel, 0, Math.PI / 2, 0);
      const rim3 = mesh(new THREE.TorusGeometry(R * 0.82, 0.24, 6, 44), goldM, 0, 0, 0, wheel, 0, Math.PI / 2, 0);
      const spokeGeo = new THREE.CylinderGeometry(0.09, 0.09, R, 6);
      for (let k = 0; k < 16; k++) {
        const a = (k / 16) * Math.PI * 2;
        const sp = mesh(spokeGeo, goldM, 0, Math.cos(a) * R / 2, Math.sin(a) * R / 2, wheel, a, 0, 0);
      }
      // gondolas hanging from rim
      const gondMatA = new THREE.MeshStandardMaterial({ color: 0xe9c66d, roughness: 0.5, metalness: 0.2 });
      const gondMatB = new THREE.MeshStandardMaterial({ color: 0xa52f2a, roughness: 0.5, metalness: 0.2 });
      for (let k = 0; k < 12; k++) {
        const a = (k / 12) * Math.PI * 2 + 0.13;
        const holder = new THREE.Group(); holder.position.set(0, Math.cos(a) * R, Math.sin(a) * R); wheel.add(holder);
        const box = mesh(roundedBoxGeo(1.4, 2.3, 2.0, 0.3), k % 2 ? gondMatB : gondMatA, 0, -1.8, 0, holder);
        mesh(new THREE.BoxGeometry(0.12, 1.0, 0.12), darkStone, 0, -0.4, 0, holder);
      }
      mesh(new THREE.BoxGeometry(2.4, 2.6, 2.6), darkStone, -3.2, 1.3, 0, g);
      animated.wheels.push(wheel);
    } else if (city.landmark === 'duomo') {
      const g = new THREE.Group(); g.position.set(96, 0, 40); cg.add(g);
      const marble = new THREE.MeshStandardMaterial({ color: 0xefe8dc, roughness: 0.78 });
      const pink = new THREE.MeshStandardMaterial({ color: 0xc9a99c, roughness: 0.82 });
      // nave
      mesh(new THREE.BoxGeometry(26, 18, 15), marble, 0, 9, 0, g);
      mesh(new THREE.BoxGeometry(27, 0.6, 16), darkStone, 0, 18.1, 0, g);
      // gable roof (tilted slabs)
      mesh(new THREE.BoxGeometry(27, 0.5, 9.4), new THREE.MeshStandardMaterial({ color: 0x6a6c70, roughness: 0.7 }), 0, 21.2, 3.6, g, 0.62, 0, 0);
      mesh(new THREE.BoxGeometry(27, 0.5, 9.4), new THREE.MeshStandardMaterial({ color: 0x6a6c70, roughness: 0.7 }), 0, 21.2, -3.6, g, -0.62, 0, 0);
      // facade block at road side (-x)
      mesh(new THREE.BoxGeometry(4.0, 25, 17.5), marble, -13.5, 12.5, 0, g);
      mesh(new THREE.BoxGeometry(4.3, 1.0, 18.0), pink, -13.5, 25.2, 0, g);
      // door arches
      for (const z of [-5, 0, 5]) {
        mesh(new THREE.BoxGeometry(0.3, 7.5, 2.8), darkStone, -15.55, 3.75, z, g);
        mesh(new THREE.CylinderGeometry(1.4, 1.4, 0.3, 14), darkStone, -15.55, 7.5, z, g, 0, 0, Math.PI / 2);
      }
      // rose window
      mesh(new THREE.CylinderGeometry(2.0, 2.0, 0.3, 20), new THREE.MeshStandardMaterial({ color: 0x3d4d63, roughness: 0.3, emissive: 0x1a2333, emissiveIntensity: 0.6 }), -15.6, 17.0, 0, g, 0, 0, Math.PI / 2);
      mesh(new THREE.TorusGeometry(2.2, 0.25, 8, 24), pink, -15.75, 17.0, 0, g, 0, Math.PI / 2, 0);
      // central tower + spire
      mesh(new THREE.CylinderGeometry(3.2, 3.8, 8, 8), marble, 0, 22.4, 0, g);
      mesh(new THREE.CylinderGeometry(2.2, 2.6, 5, 8), marble, 0, 28.5, 0, g);
      mesh(new THREE.ConeGeometry(2.4, 13, 8), marble, 0, 37.0, 0, g);
      mesh(new THREE.SphereGeometry(0.75, 10, 8), gold, 0, 44.2, 0, g);
      // pinnacles around roof
      for (let k = 0; k < 10; k++) {
        const z = -8.5 + k * 1.9, sx = k % 2 ? 1 : -1, hh = 5 + (k % 3) * 1.6;
        mesh(new THREE.ConeGeometry(0.75, hh, 6), marble, sx * 9.5, 19.5 + hh / 2, z, g);
        mesh(new THREE.SphereGeometry(0.35, 6, 5), gold, sx * 9.5, 19.5 + hh + 0.3, z, g);
      }
      // side pinnacles near facade
      for (const z of [-8.7, -4.4, 0, 4.4, 8.7]) {
        mesh(new THREE.ConeGeometry(0.7, 6.5, 6), marble, -14.2, 28.8, z, g);
        mesh(new THREE.SphereGeometry(0.3, 6, 5), gold, -14.2, 32.3, z, g);
      }
    }
  }

  // build depots/cities
  for (const c of cities) buildDepotAndCity(c);

  // speed-limit signs along outer shoulder
  for (let k = 0; k < 10; k++) {
    const s = (k + 0.35) * length / 10;
    const f = sampleAt(s);
    const x = f.x + f.rx * 11.8, z = f.z + f.rz * 11.8;
    const g = new THREE.Group(); g.position.set(x, 0, z); g.rotation.y = f.yaw + Math.PI;
    const pole = new THREE.Mesh(new THREE.CylinderGeometry(0.05, 0.06, 3.0, 8), new THREE.MeshStandardMaterial({ color: 0x8b9298, metalness: 0.6, roughness: 0.4 }));
    pole.position.y = 1.5; g.add(pole);
    const face = new THREE.Mesh(new THREE.CircleGeometry(0.62, 24), speedSignMat); face.position.set(0, 2.9, -0.07); face.rotation.y = Math.PI; g.add(face);
    const back = new THREE.Mesh(new THREE.CircleGeometry(0.62, 24), new THREE.MeshStandardMaterial({ color: 0x777d83, roughness: 0.6 })); back.position.set(0, 2.9, -0.06); g.add(back);
    scene.add(g);
  }

  // -------------------------------------------------------------------------
  // TRAFFIC
  // -------------------------------------------------------------------------
  const trafficGroup = new THREE.Group(); scene.add(trafficGroup);
  const carColors = [0xd8dde2, 0x27303c, 0xa32f2b, 0x2e5b8f, 0x707a83, 0xc7a23c, 0xe7e5df, 0x3d6b57];
  function makeCar(color, truck = false) {
    const g = new THREE.Group();
    const paint = new THREE.MeshStandardMaterial({ color, metalness: 0.45, roughness: 0.35 });
    const dark = new THREE.MeshStandardMaterial({ color: 0x15171b, roughness: 0.5, metalness: 0.3 });
    const glassM = new THREE.MeshStandardMaterial({ color: 0x0b1520, metalness: 0.7, roughness: 0.15 });
    const headM = new THREE.MeshStandardMaterial({ color: 0xfff5dc, emissive: 0xffe4b0, emissiveIntensity: 1.2 });
    const tailM = new THREE.MeshStandardMaterial({ color: 0x5a0c0c, emissive: 0xff2020, emissiveIntensity: 0.9 });
    const wheelGeo = new THREE.CylinderGeometry(0.33, 0.33, 0.22, 12); wheelGeo.rotateZ(Math.PI / 2);
    const tire = new THREE.MeshStandardMaterial({ color: 0x0e0f11, roughness: 0.9 });
    if (!truck) {
      const body = new THREE.Mesh(roundedBoxGeo(1.82, 0.56, 4.35, 0.2, 2), paint); body.position.y = 0.62; g.add(body);
      const cabin = new THREE.Mesh(roundedBoxGeo(1.62, 0.54, 2.35, 0.24, 2), glassM); cabin.position.set(0, 1.1, -0.18); g.add(cabin);
      const roof = new THREE.Mesh(new THREE.BoxGeometry(1.5, 0.07, 2.0), paint); roof.position.set(0, 1.38, -0.18); g.add(roof);
      for (const sx of [-1, 1]) for (const sz of [-1.35, 1.35]) {
        const w = new THREE.Mesh(wheelGeo, tire); w.position.set(sx * 0.86, 0.33, sz); g.add(w);
      }
      for (const sx of [-1, 1]) {
        const hl = new THREE.Mesh(new THREE.BoxGeometry(0.38, 0.14, 0.06), headM); hl.position.set(sx * 0.58, 0.66, 2.18); g.add(hl);
        const tl = new THREE.Mesh(new THREE.BoxGeometry(0.36, 0.12, 0.06), tailM); tl.position.set(sx * 0.6, 0.68, -2.18); g.add(tl);
      }
      g.userData.size = 4.4;
    } else {
      // small delivery truck
      const cab = new THREE.Mesh(roundedBoxGeo(2.2, 2.1, 1.9, 0.2, 2), paint); cab.position.set(0, 1.75, 2.3); g.add(cab);
      const ws = new THREE.Mesh(new THREE.BoxGeometry(1.95, 0.8, 0.08), glassM); ws.position.set(0, 2.2, 3.26); g.add(ws);
      const box = new THREE.Mesh(new THREE.BoxGeometry(2.35, 2.6, 5.2), new THREE.MeshStandardMaterial({ color: 0xe9ebee, roughness: 0.5, metalness: 0.1 })); box.position.set(0, 2.25, -1.1); g.add(box);
      const chassis = new THREE.Mesh(new THREE.BoxGeometry(2.0, 0.3, 6.2), dark); chassis.position.set(0, 0.78, 0.4); g.add(chassis);
      const wheelGeoT = new THREE.CylinderGeometry(0.42, 0.42, 0.3, 12); wheelGeoT.rotateZ(Math.PI / 2);
      for (const sx of [-1, 1]) for (const sz of [2.5, -0.4, -2.2]) {
        const w = new THREE.Mesh(wheelGeoT, tire); w.position.set(sx * 0.98, 0.42, sz); g.add(w);
      }
      for (const sx of [-1, 1]) {
        const hl = new THREE.Mesh(new THREE.BoxGeometry(0.4, 0.18, 0.06), headM); hl.position.set(sx * 0.7, 1.1, 3.26); g.add(hl);
        const tl = new THREE.Mesh(new THREE.BoxGeometry(0.3, 0.16, 0.06), tailM); tl.position.set(sx * 0.85, 1.0, -3.72); g.add(tl);
      }
      g.userData.size = 7.0;
    }
    g.userData.headMat = headM; g.userData.tailMat = tailM;
    return g;
  }

  const traffic = [];
  const outerTraffic = [];
  {
    const L = length;
    const defs = [
      // outer carriageway (same direction as player)
      { dir: 1, lane: ROAD.LANE_SLOW, base: 20.5, truck: false, color: 0, off: 70 },
      { dir: 1, lane: ROAD.LANE_SLOW, base: 19.2, truck: true, color: 0x2e5b8f, off: 300 },
      { dir: 1, lane: ROAD.LANE_FAST, base: 24.0, truck: false, color: 2, off: 190 },
      { dir: 1, lane: ROAD.LANE_SLOW, base: 21.3, truck: false, color: 5, off: 560 },
      { dir: 1, lane: ROAD.LANE_FAST, base: 25.0, truck: false, color: 4, off: 820 },
      // inner carriageway (oncoming)
      { dir: -1, lane: -ROAD.LANE_SLOW, base: 21.0, truck: false, color: 0, off: 40 },
      { dir: -1, lane: -ROAD.LANE_FAST, base: 25.0, truck: false, color: 3, off: 260 },
      { dir: -1, lane: -ROAD.LANE_SLOW, base: 20.0, truck: true, color: 0x3f6a54, off: 480 },
      { dir: -1, lane: -ROAD.LANE_FAST, base: 24.0, truck: false, color: 6, off: 700 },
      { dir: -1, lane: -ROAD.LANE_SLOW, base: 21.5, truck: false, color: 4, off: 930 },
      { dir: -1, lane: -ROAD.LANE_FAST, base: 25.5, truck: false, color: 1, off: 1180 },
      { dir: -1, lane: -ROAD.LANE_SLOW, base: 19.5, truck: true, color: 0x27303c, off: 1400 },
    ];
    defs.forEach((d, i) => {
      const meshObj = makeCar(d.color, d.truck);
      trafficGroup.add(meshObj);
      const v = { id: i, mesh: meshObj, dir: d.dir, lane: d.lane, baseSpeed: d.base, curSpeed: d.base, s: wrapS(d.off, L), off: d.off, truck: d.truck };
      traffic.push(v);
      if (d.dir === 1) outerTraffic.push(v);
    });
  }
  world.traffic = traffic;
  world.outerTraffic = outerTraffic;

  let outerVisible = false;
  function resetTraffic(originS) {
    const L = length;
    outerTraffic.forEach((v, i) => {
      v.s = wrapS(originS + 180 + v.off * 1.9 + i * 47, L);
      v.curSpeed = v.baseSpeed;
      v.mesh.visible = outerVisible;
    });
    traffic.filter(v => v.dir === -1).forEach((v, i) => {
      v.s = wrapS(v.off + originS * 0.3, L);
      v.curSpeed = v.baseSpeed;
    });
  }
  world.setOuterTrafficVisible = (vis) => {
    outerVisible = vis;
    outerTraffic.forEach(v => { v.mesh.visible = vis; });
  };
  world.resetTraffic = resetTraffic;
  resetTraffic(cities[0].s);

  world.updateTraffic = (dt, player) => {
    const L = length;
    for (const v of traffic) {
      let target = v.baseSpeed;
      if (v.dir === 1 && player && Math.abs(v.lane - player.lateral) < 2.3) {
        // don't drive through the player: brake if player is ahead in same lane
        const gap = wrapS(player.s - v.s, L);
        if (gap < 34) target = Math.min(target, Math.max(0, (gap - 9) * 0.8));
      }
      const rate = target > v.curSpeed ? 2.2 : 5.5;
      v.curSpeed += clamp(target - v.curSpeed, -rate * dt, rate * dt);
      v.s = wrapS(v.s + v.dir * v.curSpeed * dt, L);
      if (v.dir === 1) {
        const c = Math.abs(wrapDelta(player ? player.s - v.s : 1e9, L));
        if (player && c < 38) target = Math.min(target, Math.max(0, (c - 10) * 0.7));
      }
      const f = sampleAt(v.s);
      const x = f.x + f.rx * v.lane, z = f.z + f.rz * v.lane;
      v.mesh.position.set(x, 0, z);
      v.mesh.rotation.y = v.dir === 1 ? Math.atan2(f.tx, f.tz) : Math.atan2(-f.tx, -f.tz);
    }
  };
  world.updateTrafficMaterials = (night) => {
    for (const v of traffic) {
      v.mesh.userData.headMat.emissiveIntensity = night > 0.4 ? 3.2 : 1.2;
      v.mesh.userData.tailMat.emissiveIntensity = night > 0.4 ? 2.2 : 0.9;
    }
  };
  world.setTrafficNight = (night) => {
    for (const v of traffic) {
      v.mesh.userData.headMat.emissiveIntensity = lerp(1.2, 3.4, night);
      v.mesh.userData.tailMat.emissiveIntensity = lerp(0.9, 2.4, night);
    }
  };

  // -------------------------------------------------------------------------
  // ROUTE RIBBON + DELIVERY BEACON
  // -------------------------------------------------------------------------
  const routeTex = canvasTexture(64, 128, (g, w, h) => {
    g.clearRect(0, 0, w, h);
    // soft glow
    g.strokeStyle = 'rgba(60,230,255,0.28)'; g.lineWidth = 22; g.lineCap = 'round'; g.lineJoin = 'round';
    g.beginPath(); g.moveTo(7, 88); g.lineTo(32, 42); g.lineTo(57, 88); g.stroke();
    // bright chevron
    g.strokeStyle = '#b9fbff'; g.lineWidth = 11; g.lineCap = 'round'; g.lineJoin = 'round';
    g.beginPath(); g.moveTo(9, 86); g.lineTo(32, 46); g.lineTo(55, 86); g.stroke();
    g.strokeStyle = '#ffffff'; g.lineWidth = 4;
    g.beginPath(); g.moveTo(13, 84); g.lineTo(32, 52); g.lineTo(51, 84); g.stroke();
  }, { clamp: false, aniso: 4 });
  routeTex.wrapS = THREE.ClampToEdgeWrapping; routeTex.wrapT = THREE.RepeatWrapping;
  const routeMat = new THREE.MeshBasicMaterial({ map: routeTex, transparent: true, opacity: 0.95, side: THREE.DoubleSide, depthWrite: false, toneMapped: false, fog: false });
  routeMat.polygonOffset = true; routeMat.polygonOffsetFactor = -4; routeMat.polygonOffsetUnits = -4;
  let routeMesh = null;
  world.setRoute = (points) => {
    if (routeMesh) { scene.remove(routeMesh); routeMesh.geometry.dispose(); routeMesh = null; }
    if (!points || points.length < 2) return;
    const pos = [], uv = [], idx = [];
    let dist = 0;
    for (let i = 0; i < points.length; i++) {
      const p = points[i];
      const a = points[Math.max(0, i - 1)], b = points[Math.min(points.length - 1, i + 1)];
      let dx = b.x - a.x, dz = b.z - a.z; const dl = Math.hypot(dx, dz) || 1; dx /= dl; dz /= dl;
      const rx = -dz, rz = dx; // perpendicular
      const w = 0.92;
      if (i > 0) dist += Math.hypot(p.x - points[i - 1].x, p.z - points[i - 1].z);
      pos.push(p.x + rx * w, 0.105, p.z + rz * w, p.x - rx * w, 0.105, p.z - rz * w);
      uv.push(0, dist / 3.4, 1, dist / 3.4);
    }
    for (let i = 0; i < points.length - 1; i++) {
      const a = i * 2, b = a + 1, c = a + 2, d = a + 3;
      idx.push(a, b, c, b, d, c);
    }
    const geo = new THREE.BufferGeometry();
    geo.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
    geo.setAttribute('uv', new THREE.Float32BufferAttribute(uv, 2));
    geo.setIndex(idx);
    routeMesh = new THREE.Mesh(geo, routeMat);
    routeMesh.frustumCulled = false; routeMesh.renderOrder = 5;
    scene.add(routeMesh);
  };
  world.hideRoute = () => world.setRoute(null);
  world.animateRoute = (dt) => { routeTex.offset.y -= dt * 0.85; };

  // beacon
  const beacon = new THREE.Group();
  {
    const goldM = new THREE.MeshBasicMaterial({ color: 0xffd23f, transparent: true, opacity: 0.95, toneMapped: false, fog: false, depthWrite: false });
    const softM = new THREE.MeshBasicMaterial({ color: 0xffd23f, transparent: true, opacity: 0.4, toneMapped: false, fog: false, depthWrite: false, side: THREE.DoubleSide });
    const beamM = new THREE.MeshBasicMaterial({ color: 0xffd66a, transparent: true, opacity: 0.075, toneMapped: false, fog: false, depthWrite: false, side: THREE.DoubleSide, blending: THREE.AdditiveBlending });
    const ring1 = new THREE.Mesh(new THREE.TorusGeometry(5.6, 0.2, 8, 72), goldM); ring1.rotation.x = Math.PI / 2; ring1.position.y = 0.1; beacon.add(ring1);
    const ring2 = new THREE.Mesh(new THREE.TorusGeometry(7.6, 0.11, 6, 72), softM); ring2.rotation.x = Math.PI / 2; ring2.position.y = 0.09; beacon.add(ring2);
    const disc = new THREE.Mesh(new THREE.CircleGeometry(5.6, 48), new THREE.MeshBasicMaterial({ color: 0xffd23f, transparent: true, opacity: 0.085, depthWrite: false, toneMapped: false, fog: false, side: THREE.DoubleSide }));
    disc.rotation.x = -Math.PI / 2; disc.position.y = 0.08; beacon.add(disc);
    const beam = new THREE.Mesh(new THREE.CylinderGeometry(3.6, 4.2, 80, 24, 1, true), beamM); beam.position.y = 40; beacon.add(beam);
    const gemM = new THREE.MeshStandardMaterial({ color: 0xffd23f, emissive: 0xffb300, emissiveIntensity: 2.2, roughness: 0.3, metalness: 0.4 });
    const gem = new THREE.Mesh(new THREE.OctahedronGeometry(1.5, 0), gemM); gem.position.y = 13; gem.scale.y = 1.35; beacon.add(gem);
    const gem2 = new THREE.Mesh(new THREE.OctahedronGeometry(0.55, 0), gemM); gem2.position.y = 8.6; beacon.add(gem2);
    beacon.userData = { ring1, ring2, gem, gem2, disc };
  }
  beacon.visible = false; scene.add(beacon);
  world.showBeacon = (x, z) => { beacon.position.set(x, 0, z); beacon.visible = true; };
  world.hideBeacon = () => { beacon.visible = false; };
  world.updateBeacon = (t) => {
    if (!beacon.visible) return;
    const u = beacon.userData;
    u.ring1.rotation.z = t * 0.25;
    const p = 1 + 0.06 * Math.sin(t * 2.6);
    u.ring2.scale.setScalar(p);
    u.ring2.material.opacity = 0.3 + 0.2 * Math.sin(t * 2.6);
    u.gem.rotation.y = t * 0.9;
    u.gem.position.y = 13 + Math.sin(t * 1.6) * 0.6;
    u.gem2.rotation.y = -t * 1.4;
    u.gem2.position.y = 8.6 + Math.sin(t * 1.6 + 1) * 0.4;
  };

  // -------------------------------------------------------------------------
  // TIME OF DAY / SKY UPDATE
  // -------------------------------------------------------------------------
  const _c = { top: new THREE.Color(), hor: new THREE.Color(), fog: new THREE.Color(), sun: new THREE.Color(), hs: new THREE.Color(), hg: new THREE.Color(), cloud: new THREE.Color() };
  let lastNight = -1;
  let startup = true;

  world.updateEnvironment = (hours, camera, focus, dt = 0, time = 0) => {
    hours = ((hours % 24) + 24) % 24;
    let a = SKY_KEYS[0], b = SKY_KEYS[SKY_KEYS.length - 1];
    for (let i = 0; i < SKY_KEYS.length - 1; i++) {
      if (hours >= SKY_KEYS[i].h && hours <= SKY_KEYS[i + 1].h) { a = SKY_KEYS[i]; b = SKY_KEYS[i + 1]; break; }
    }
    const f = b.h === a.h ? 0 : (hours - a.h) / (b.h - a.h);
    _c.top.lerpColors(a.cTop, b.cTop, f); _c.hor.lerpColors(a.cHor, b.cHor, f); _c.fog.lerpColors(a.cFog, b.cFog, f);
    _c.sun.lerpColors(a.cSun, b.cSun, f); _c.hs.lerpColors(a.cHemiSky, b.cHemiSky, f); _c.hg.lerpColors(a.cHemiGnd, b.cHemiGnd, f); _c.cloud.lerpColors(a.cCloud, b.cCloud, f);
    const exp = lerp(a.exp, b.exp, f), env = lerp(a.env, b.env, f), sunI = lerp(a.sunI, b.sunI, f), hemiI = lerp(a.hemiI, b.hemiI, f);

    // sun path: rises 06:00 (east +x), sets 19:30 (west -x) via south (+z)
    const dayT = clamp((hours - 6) / 13.5, 0, 1);
    const dayAngle = dayT * Math.PI;
    const maxEl = 0.95; // rad
    const el = Math.sin(dayAngle) * maxEl - 0.02;
    const sunH = Math.max(0, Math.sin(el));
    const sunDir = new THREE.Vector3(Math.cos(dayAngle) * Math.cos(el), sunH, 0.5 * Math.sin(dayAngle) * Math.cos(el)).normalize();
    const dayFactor = smoothstep(-0.05, 0.16, sunH);
    const night = 1 - dayFactor;
    const lightDir = night > 0.55
      ? new THREE.Vector3(0.35, 0.62, -0.35).normalize()
      : new THREE.Vector3(sunDir.x, Math.max(0.22, sunDir.y), sunDir.z).normalize();

    skyUniforms.uTop.value.copy(_c.top); skyUniforms.uHorizon.value.copy(_c.hor);
    skyUniforms.uSunColor.value.copy(_c.sun); skyUniforms.uSunDir.value.copy(sunDir);
    skyUniforms.uSunVisible.value = smoothstep(-0.08, 0.02, sunDir.y);
    scene.fog.color.copy(_c.fog); scene.fog.near = lerp(200, 120, night); scene.fog.far = lerp(1900, 1350, night);
    sun.color.copy(_c.sun); sun.intensity = sunI;
    hemi.color.copy(_c.hs); hemi.groundColor.copy(_c.hg); hemi.intensity = hemiI;
    scene.environmentIntensity = env;
    renderer.toneMappingExposure = exp;

    // move light + sky with focus/camera
    const fx = focus ? focus.x : 0, fz = focus ? focus.z : 0;
    sun.target.position.set(fx, 0, fz);
    sun.position.set(fx + lightDir.x * 150, lightDir.y * 150 + 2, fz + lightDir.z * 150);
    sun.target.updateMatrixWorld();
    if (camera) {
      skyMesh.position.set(camera.position.x, 0, camera.position.z);
      world.stars.position.set(camera.position.x, 0, camera.position.z);
      world.stars.material.opacity = Math.pow(night, 2.2) * 0.95;
      for (const c of clouds) c.position.x = c.userData.baseX + Math.sin(time * 0.008 + c.userData.baseZ) * 25;
    }
    for (const c of clouds) { c.material.color.copy(_c.cloud); c.material.opacity = lerp(0.72, 0.25, night); }
    // building windows and street lamps
    if (startup || Math.abs(night - lastNight) > 0.008) {
      lastNight = night; startup = false;
      for (const key in facadeMats) facadeMats[key].emissiveIntensity = night * 1.55;
      for (const m of depotLightMats) m.emissiveIntensity = lerp(0.35, 3.4, night);
      world.setTrafficNight(night);
    }
    return { night, sunDir, lightDir, hours };
  };

  world.updateAnimated = (dt, time) => {
    for (const m of animated.windmills) m.rotation.x += dt * 0.32;
    for (const w of animated.wheels) w.rotation.x += dt * 0.11;
  };

  // roads/guide helpers for main
  world.buildRoutePoints = (startS, destCity) => {
    const pts = [];
    const laneLen = wrapS(destCity.s - startS, length);
    const startOff = 26; // begin a little ahead of the truck
    const laneEnd = laneLen - 12; // start turning into the yard 12m before the depot
    const step = 5;
    for (let d = Math.min(startOff, laneLen * 0.5); d < laneEnd; d += step) {
      const p = world.lanePos(startS + d, ROAD.LANE_SLOW);
      pts.push({ x: p.x, z: p.z });
    }
    // quadratic bezier into the depot yard (local frame of dest city: x = lateral, z = along)
    const f = { x: 0, z: 0, tx: 0, tz: 0, rx: 0, rz: 0 };
    const base = world.lanePos(destCity.s, 0);
    const P0 = { x: 8.05, z: -12 }, P1 = { x: 8.9, z: 1 }, P2 = { x: ROAD.DEPOT_LATERAL, z: 0 };
    for (let k = 0; k <= 14; k++) {
      const t = k / 14;
      const lx = (1 - t) * (1 - t) * P0.x + 2 * (1 - t) * t * P1.x + t * t * P2.x;
      const lz = (1 - t) * (1 - t) * P0.z + 2 * (1 - t) * t * P1.z + t * t * P2.z;
      pts.push({ x: base.x + base.rx * lx + base.tx * lz, z: base.z + base.rz * lx + base.tz * lz });
    }
    return pts;
  };

  // entrance curve points for a given city (local: along=-12 -> 0, lateral 8.05 -> 28)
  world.yardEntryInfo = (city) => {
    const base = world.lanePos(city.s, 0);
    return { base, laneLen: length };
  };

  world.sun = sun; world.hemi = hemi; world.scene = scene;
  world.cities = cities;
  world.curveInfo = { N, length, DS };
  return world;
}
