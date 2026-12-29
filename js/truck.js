import * as THREE from 'three';
import { clamp } from './config.js';

// ---------------------------------------------------------------------------
// Geometry helpers
// ---------------------------------------------------------------------------
function roundedBoxGeo(w, h, d, r = 0.1) {
  const b = Math.min(r, d * 0.45, w * 0.2, h * 0.2);
  const w2 = w / 2 - b;
  const h2 = h / 2 - b;
  const rr = Math.max(0.001, Math.min(r, w2 * 0.9, h2 * 0.9));
  const shape = new THREE.Shape();
  shape.moveTo(-w2 + rr, -h2);
  shape.lineTo(w2 - rr, -h2);
  shape.quadraticCurveTo(w2, -h2, w2, -h2 + rr);
  shape.lineTo(w2, h2 - rr);
  shape.quadraticCurveTo(w2, h2, w2 - rr, h2);
  shape.lineTo(-w2 + rr, h2);
  shape.quadraticCurveTo(-w2, h2, -w2, h2 - rr);
  shape.lineTo(-w2, -h2 + rr);
  shape.quadraticCurveTo(-w2, -h2, -w2 + rr, -h2);
  const depth = Math.max(0.01, d - 2 * b);
  const geo = new THREE.ExtrudeGeometry(shape, {
    depth, bevelEnabled: true, bevelSegments: 3, bevelSize: b, bevelThickness: b,
    curveSegments: 4, steps: 1,
  });
  geo.translate(0, 0, -depth / 2);
  geo.computeVertexNormals();
  return geo;
}

function addBox(parent, w, h, d, mat, x, y, z, rx = 0, ry = 0, rz = 0, rounded = 0) {
  const geo = rounded > 0 ? roundedBoxGeo(w, h, d, rounded) : new THREE.BoxGeometry(w, h, d);
  const m = new THREE.Mesh(geo, mat);
  m.position.set(x, y, z);
  m.rotation.set(rx, ry, rz);
  parent.add(m);
  return m;
}
function addCyl(parent, rt, rb, h, mat, x, y, z, rx = 0, ry = 0, rz = 0, seg = 16) {
  const m = new THREE.Mesh(new THREE.CylinderGeometry(rt, rb, h, seg), mat);
  m.position.set(x, y, z);
  m.rotation.set(rx, ry, rz);
  parent.add(m);
  return m;
}

// ---------------------------------------------------------------------------
// Canvas textures
// ---------------------------------------------------------------------------
function makeRimTexture() {
  const c = document.createElement('canvas');
  c.width = c.height = 128;
  const g = c.getContext('2d');
  const grad = g.createRadialGradient(64, 64, 8, 64, 64, 64);
  grad.addColorStop(0, '#f3f5f7');
  grad.addColorStop(0.55, '#c3c9cf');
  grad.addColorStop(1, '#7a838c');
  g.fillStyle = grad;
  g.fillRect(0, 0, 128, 128);
  // dark cut-outs between spokes
  g.fillStyle = '#1a1d21';
  for (let i = 0; i < 8; i++) {
    const a = (i / 8) * Math.PI * 2;
    g.beginPath();
    g.ellipse(64 + Math.cos(a) * 40, 64 + Math.sin(a) * 40, 9, 14, a, 0, Math.PI * 2);
    g.fill();
  }
  g.fillStyle = '#2b3036';
  g.beginPath(); g.arc(64, 64, 21, 0, Math.PI * 2); g.fill();
  g.fillStyle = '#d5dbe0';
  for (let i = 0; i < 8; i++) {
    const a = (i / 8) * Math.PI * 2 + 0.2;
    g.beginPath(); g.arc(64 + Math.cos(a) * 33, 64 + Math.sin(a) * 33, 4.5, 0, Math.PI * 2); g.fill();
  }
  g.fillStyle = '#8d969f';
  g.beginPath(); g.arc(64, 64, 8, 0, Math.PI * 2); g.fill();
  const tex = new THREE.CanvasTexture(c);
  tex.colorSpace = THREE.SRGBColorSpace;
  return tex;
}

function makePlateTexture() {
  const c = document.createElement('canvas');
  c.width = 384; c.height = 96;
  const g = c.getContext('2d');
  g.fillStyle = '#f4f5f2'; g.fillRect(0, 0, 384, 96);
  g.strokeStyle = '#16181b'; g.lineWidth = 6; g.strokeRect(4, 4, 376, 88);
  g.fillStyle = '#1b4fa8'; g.fillRect(4, 4, 46, 88);
  g.fillStyle = '#ffd34d';
  g.beginPath();
  for (let i = 0; i < 12; i++) {
    const a = -Math.PI / 2 + i * Math.PI / 6;
    const r = i % 2 ? 6 : 14;
    g.lineTo(27 + Math.cos(a) * r, 48 + Math.sin(a) * r);
  }
  g.closePath(); g.fill();
  g.fillStyle = '#15171a';
  g.font = '800 62px "Barlow Condensed", Impact, sans-serif';
  g.textAlign = 'center'; g.textBaseline = 'middle';
  g.fillText('EH 540', 224, 52);
  const tex = new THREE.CanvasTexture(c);
  tex.colorSpace = THREE.SRGBColorSpace;
  return tex;
}

const LIVERSE_W = 2048, LIVERSE_H = 420;

function drawLivery(ctx, paintHex, data) {
  const W = LIVERSE_W, H = LIVERSE_H;
  data = data || {};
  const cargoName = data.cargoName || 'GENERAL CARGO';
  const cargoEn = data.cargoEn || 'READY FOR DISPATCH';
  const cargoTag = data.cargoTag || 'EUROPEAN FREIGHT';
  const weight = data.weight;
  const destCode = data.destCode || 'EU';
  const cargoColor = data.cargoColor || paintHex;

  // base
  const g = ctx.createLinearGradient(0, 0, 0, H);
  g.addColorStop(0, '#f4f6f8');
  g.addColorStop(0.55, '#e8ecf0');
  g.addColorStop(1, '#d9dee4');
  ctx.fillStyle = g;
  ctx.fillRect(0, 0, W, H);

  // subtle panel seams
  ctx.strokeStyle = 'rgba(20,32,52,0.12)';
  ctx.lineWidth = 3;
  for (let x = 170; x < 1500; x += 170) {
    ctx.beginPath(); ctx.moveTo(x, 0); ctx.lineTo(x, H); ctx.stroke();
  }
  ctx.fillStyle = 'rgba(20,32,52,0.10)';
  ctx.fillRect(0, 0, W, 8);
  ctx.fillRect(0, H - 8, W, 8);

  // right side dynamic graphics
  ctx.save();
  ctx.beginPath();
  ctx.moveTo(1370, 0); ctx.lineTo(1660, 0); ctx.lineTo(2020, H); ctx.lineTo(1730, H); ctx.closePath();
  ctx.fillStyle = '#0d1b2e';
  ctx.fill();
  ctx.beginPath();
  ctx.moveTo(1300, 0); ctx.lineTo(1360, 0); ctx.lineTo(1720, H); ctx.lineTo(1660, H); ctx.closePath();
  ctx.fillStyle = paintHex;
  ctx.fill();
  ctx.beginPath();
  ctx.moveTo(1672, 0); ctx.lineTo(1702, 0); ctx.lineTo(2062, H); ctx.lineTo(2032, H); ctx.closePath();
  ctx.fillStyle = cargoColor;
  ctx.fill();
  ctx.restore();

  // top / bottom stripes
  ctx.fillStyle = paintHex;
  ctx.fillRect(0, 386, 1345, 34);
  ctx.fillStyle = '#0d1b2e';
  ctx.fillRect(1345, 386, 60, 34);

  // headline
  ctx.fillStyle = '#0d1b2e';
  ctx.textBaseline = 'alphabetic';
  ctx.font = '700 34px "Inter", Arial, sans-serif';
  ctx.fillText('E U R O P E A N   F R E I G H T   S Y S T E M', 96, 78);

  ctx.font = 'italic 800 222px "Barlow Condensed", "Arial Narrow", Impact, sans-serif';
  ctx.fillStyle = '#0d1b2e';
  ctx.fillText('EURO HAUL', 88, 275);
  // small paint slash before title
  ctx.fillStyle = paintHex;
  ctx.fillRect(88, 300, 150, 12);

  // cargo line
  ctx.font = '700 46px "Inter", Arial, sans-serif';
  ctx.fillStyle = '#1a2b45';
  const cargoLine = weight ? `${cargoEn}   /   ${weight} t` : cargoEn;
  ctx.fillText(cargoLine, 266, 316);
  ctx.font = '700 30px "Inter", Arial, sans-serif';
  ctx.fillStyle = '#5a6a80';
  ctx.textAlign = 'right';
  ctx.fillText(`${cargoTag}`, 1280, 78);
  ctx.textAlign = 'left';

  // destination code
  ctx.fillStyle = 'rgba(255,255,255,0.62)';
  ctx.font = '700 28px "Inter", Arial, sans-serif';
  ctx.textAlign = 'center';
  ctx.fillText('D E S T I N A T I O N', 1772, 110);
  ctx.fillStyle = '#ffffff';
  ctx.font = 'italic 800 200px "Barlow Condensed", "Arial Narrow", Impact, sans-serif';
  ctx.fillText(destCode, 1772, 292);
  ctx.textAlign = 'left';

  // tiny technical text bottom right of white area
  ctx.fillStyle = '#6b7a8f';
  ctx.font = '600 22px "Inter", Arial, sans-serif';
  ctx.fillText(cargoLine.length > 26 ? cargoLine.slice(0, 26) : cargoLine, 100, 371);
}

function makeRearCanvas() {
  const c = document.createElement('canvas');
  c.width = c.height = 768;
  const g = c.getContext('2d');
  g.fillStyle = '#e9edf1'; g.fillRect(0, 0, 768, 768);
  // doors
  for (let d = 0; d < 2; d++) {
    const x = d * 384;
    const gr = g.createLinearGradient(x, 0, x + 384, 0);
    gr.addColorStop(0, '#f2f4f7'); gr.addColorStop(0.5, '#e3e8ed'); gr.addColorStop(1, '#d8dee5');
    g.fillStyle = gr; g.fillRect(x + 10, 10, 364, 748);
    g.strokeStyle = '#b7c0ca'; g.lineWidth = 6; g.strokeRect(x + 14, 14, 356, 740);
  }
  g.strokeStyle = '#8f99a5'; g.lineWidth = 10;
  g.beginPath(); g.moveTo(384, 12); g.lineTo(384, 756); g.stroke();
  // logo
  g.fillStyle = '#0d1b2e';
  g.textAlign = 'center';
  g.font = 'italic 800 112px "Barlow Condensed", Impact, sans-serif';
  g.fillText('EURO HAUL', 384, 230);
  g.fillStyle = '#5c6c82';
  g.font = '600 28px "Inter", Arial, sans-serif';
  g.fillText('E U R O P E A N   F R E I G H T', 384, 280);
  // hinges
  g.fillStyle = '#7d8792';
  for (const y of [100, 380, 660]) {
    g.fillRect(26, y - 20, 24, 50);
    g.fillRect(718, y - 20, 24, 50);
  }
  // lock rods (drawn subtle)
  g.fillStyle = '#9ba5b0';
  g.fillRect(150, 20, 12, 720);
  g.fillRect(606, 20, 12, 720);
  g.fillStyle = '#6e7985';
  g.fillRect(126, 500, 64, 20); g.fillRect(578, 500, 64, 20);
  // reflective chevrons
  for (let i = 0; i < 24; i++) {
    g.fillStyle = i % 2 ? '#e23b2e' : '#f7f7f4';
    g.save();
    g.translate(40 + i * 58, 692);
    g.rotate(-0.5);
    g.fillRect(0, 0, 36, 46);
    g.restore();
  }
  return c;
}

// ---------------------------------------------------------------------------
// Truck factory
// ---------------------------------------------------------------------------
export function createTruck(initialPaint = '#c21f2b') {
  const root = new THREE.Group();
  const cab = new THREE.Group();
  root.add(cab);
  const trailer = new THREE.Group();

  // ---- materials ----
  const paintMat = new THREE.MeshStandardMaterial({ color: initialPaint, metalness: 0.48, roughness: 0.3 });
  const paintMat2 = new THREE.MeshStandardMaterial({ color: initialPaint, metalness: 0.35, roughness: 0.42 });
  const chrome = new THREE.MeshStandardMaterial({ color: 0xdfe5ea, metalness: 1.0, roughness: 0.18 });
  const darkMetal = new THREE.MeshStandardMaterial({ color: 0x1c2026, metalness: 0.55, roughness: 0.5 });
  const black = new THREE.MeshStandardMaterial({ color: 0x101215, metalness: 0.15, roughness: 0.75 });
  const plastic = new THREE.MeshStandardMaterial({ color: 0x24282d, metalness: 0.1, roughness: 0.85 });
  const glass = new THREE.MeshStandardMaterial({ color: 0x07111c, metalness: 0.92, roughness: 0.08, emissive: 0x07131f, emissiveIntensity: 0.55 });
  const rubber = new THREE.MeshStandardMaterial({ color: 0x0c0d0f, roughness: 0.94, metalness: 0.0 });
  const whiteBody = new THREE.MeshStandardMaterial({ color: 0xeef0f2, metalness: 0.15, roughness: 0.42 });

  // lights
  const headMat = new THREE.MeshStandardMaterial({ color: 0xfff8e6, emissive: 0xffe8bd, emissiveIntensity: 0.55, roughness: 0.2 });
  const drlMat = new THREE.MeshStandardMaterial({ color: 0xffffff, emissive: 0xdff0ff, emissiveIntensity: 0.8, roughness: 0.2 });
  const brakeMat = new THREE.MeshStandardMaterial({ color: 0x5e0c0c, emissive: 0xff1e1e, emissiveIntensity: 0.45, roughness: 0.3 });
  const reverseMat = new THREE.MeshStandardMaterial({ color: 0xd9dde2, emissive: 0xfff6e0, emissiveIntensity: 0.1, roughness: 0.3 });
  const amberSteadyMat = new THREE.MeshStandardMaterial({ color: 0x8a4b06, emissive: 0xff8a1f, emissiveIntensity: 0.9, roughness: 0.35 });
  const makeIndicatorMat = () => new THREE.MeshStandardMaterial({ color: 0x7a3d03, emissive: 0xff8c1a, emissiveIntensity: 0.08, roughness: 0.35 });
  const indicatorMats = { left: [], right: [] };
  const indMat = (side) => {
    const m = makeIndicatorMat();
    indicatorMats[side].push(m);
    return m;
  };

  // =========================== TRACTOR ===========================
  // chassis rails
  addBox(cab, 0.13, 0.24, 3.55, darkMetal, -0.38, 0.78, 0.72);
  addBox(cab, 0.13, 0.24, 3.55, darkMetal, 0.38, 0.78, 0.72);
  addBox(cab, 2.0, 0.16, 0.28, darkMetal, 0, 0.8, -0.96);
  // fifth wheel
  addCyl(cab, 0.58, 0.58, 0.1, darkMetal, 0, 1.02, -0.45, 0, 0, 0, 20);

  // fuel tanks + steps
  for (const sx of [-1, 1]) {
    addCyl(cab, 0.36, 0.36, 1.35, chrome, sx * 0.95, 0.74, 0.82, Math.PI / 2, 0, 0, 20);
    addCyl(cab, 0.07, 0.07, 0.12, darkMetal, sx * 1.24, 0.76, 0.4, 0, 0, Math.PI / 2, 12);
    addBox(cab, 0.44, 0.07, 0.52, darkMetal, sx * 1.09, 0.5, 1.62, 0, 0, 0, 0.02);
    addBox(cab, 0.44, 0.07, 0.52, darkMetal, sx * 1.09, 0.92, 1.62, 0, 0, 0, 0.02);
    addBox(cab, 0.08, 0.5, 0.55, paintMat2, sx * 1.26, 0.72, 1.6, 0, 0, 0, 0.02);
  }

  // main cab body
  addBox(cab, 2.46, 2.54, 2.1, paintMat, 0, 2.06, 1.72, 0, 0, 0, 0.24);
  // high roof
  addBox(cab, 2.36, 1.06, 1.7, paintMat, 0, 3.42, 1.46, 0, 0, 0, 0.26);
  // rear cab wall / aero fairing
  addBox(cab, 2.32, 1.5, 0.28, paintMat2, 0, 2.78, 0.62, 0, 0, 0, 0.1);
  // roof deflector collar
  addBox(cab, 2.3, 0.14, 0.5, paintMat, 0, 3.84, 0.95, 0.25, 0, 0, 0.05);

  // windshield frame + glass
  addBox(cab, 2.32, 1.16, 0.08, black, 0, 2.79, 2.68, -0.11, 0, 0, 0.2);
  addBox(cab, 2.1, 0.98, 0.07, glass, 0, 2.8, 2.72, -0.11, 0, 0, 0.16);
  // wipers
  addBox(cab, 0.72, 0.028, 0.045, black, -0.45, 2.37, 2.77, -0.11, 0, 0.3);
  addBox(cab, 0.72, 0.028, 0.045, black, 0.38, 2.37, 2.77, -0.11, 0, 0.3);

  // side windows
  for (const sx of [-1, 1]) {
    addBox(cab, 0.06, 0.86, 1.16, black, sx * 1.225, 2.82, 1.86, 0, 0, 0, 0.06);
    addBox(cab, 0.065, 0.7, 0.98, glass, sx * 1.235, 2.83, 1.86, 0, 0, 0, 0.07);
    // door lines + handle + badge
    addBox(cab, 0.03, 1.65, 0.035, plastic, sx * 1.236, 1.95, 2.42);
    addBox(cab, 0.03, 1.65, 0.035, plastic, sx * 1.236, 1.95, 1.26);
    addBox(cab, 0.06, 0.05, 0.3, chrome, sx * 1.245, 2.18, 1.5, 0, 0, 0, 0.02);
    addBox(cab, 0.05, 0.13, 0.5, chrome, sx * 1.245, 1.85, 1.86, 0, 0, 0, 0.02);
    // side step lights
    addBox(cab, 0.02, 0.05, 0.24, amberSteadyMat, sx * 1.248, 1.15, 2.15);
  }

  // grille
  addBox(cab, 1.62, 0.98, 0.09, black, 0, 1.64, 2.78, 0, 0, 0, 0.12);
  for (let i = 0; i < 5; i++) {
    addBox(cab, 1.46, 0.04, 0.045, chrome, 0, 1.31 + i * 0.165, 2.832, 0, 0, 0, 0.012);
  }
  addBox(cab, 0.055, 0.82, 0.05, chrome, -0.72, 1.64, 2.83);
  addBox(cab, 0.055, 0.82, 0.05, chrome, 0.72, 1.64, 2.83);
  // badge
  addBox(cab, 0.34, 0.14, 0.06, chrome, 0, 2.22, 2.83, 0, 0, 0, 0.04);
  addBox(cab, 0.22, 0.05, 0.07, darkMetal, 0, 2.22, 2.845);

  // bumper + lower lip
  addBox(cab, 2.5, 0.48, 0.42, paintMat, 0, 0.78, 2.62, 0, 0, 0, 0.15);
  addBox(cab, 2.42, 0.12, 0.3, black, 0, 0.52, 2.58, 0, 0, 0, 0.04);
  addBox(cab, 1.2, 0.16, 0.06, darkMetal, 0, 0.78, 2.835, 0, 0, 0, 0.03); // lower intake
  // headlights & DRLs
  for (const sx of [-1, 1]) {
    addBox(cab, 0.54, 0.26, 0.08, black, sx * 0.88, 1.04, 2.825, 0, 0, 0, 0.07);
    addBox(cab, 0.44, 0.17, 0.06, headMat, sx * 0.88, 1.05, 2.865, 0, 0, 0, 0.05);
    addBox(cab, 0.36, 0.035, 0.06, drlMat, sx * 0.88, 0.9, 2.872, 0, 0, 0, 0.015);
    addBox(cab, 0.14, 0.14, 0.06, indMat(sx < 0 ? 'left' : 'right'), sx * 1.14, 1.05, 2.84, 0, 0, 0, 0.035);
    addBox(cab, 0.22, 0.09, 0.05, drlMat, sx * 0.72, 0.64, 2.85, 0, 0, 0, 0.025);
  }
  // plate
  const plateMat = new THREE.MeshStandardMaterial({ map: makePlateTexture(), roughness: 0.5 });
  const plate = new THREE.Mesh(new THREE.PlaneGeometry(0.58, 0.145), plateMat);
  plate.position.set(0, 0.65, 2.855);
  cab.add(plate);

  // mirrors
  for (const sx of [-1, 1]) {
    addBox(cab, 0.3, 0.06, 0.07, black, sx * 1.42, 3.02, 2.42);
    addBox(cab, 0.3, 0.06, 0.07, black, sx * 1.42, 2.62, 2.42);
    addBox(cab, 0.13, 0.5, 0.28, black, sx * 1.6, 2.82, 2.4, 0, 0, 0, 0.05);
    addBox(cab, 0.035, 0.4, 0.2, chrome, sx * 1.67, 2.82, 2.4, 0, 0, 0, 0.02);
    addBox(cab, 0.06, 0.05, 0.16, indMat(sx < 0 ? 'left' : 'right'), sx * 1.6, 2.56, 2.42, 0, 0, 0, 0.02);
  }

  // sun visor + roof lights + air horns
  addBox(cab, 2.24, 0.075, 0.34, black, 0, 3.47, 2.56, 0.22, 0, 0, 0.03);
  for (const x of [-0.72, -0.24, 0.24, 0.72]) {
    addBox(cab, 0.17, 0.07, 0.09, amberSteadyMat, x, 3.83, 2.32, 0, 0, 0, 0.025);
  }
  for (const sx of [-1, 1]) {
    addCyl(cab, 0.055, 0.07, 1.2, chrome, sx * 0.68, 4.03, 1.15, Math.PI / 2, 0, 0, 12);
    addCyl(cab, 0.13, 0.07, 0.5, chrome, sx * 0.68, 4.03, 1.9, Math.PI / 2, 0, 0, 14);
    addBox(cab, 0.12, 0.06, 0.7, darkMetal, sx * 0.68, 3.96, 1.1);
  }
  // antennas
  addCyl(cab, 0.012, 0.02, 1.1, black, 1.05, 4.35, 0.95, 0, 0, 0, 6);
  addCyl(cab, 0.012, 0.02, 0.9, black, -1.02, 4.25, 0.95, 0, 0, 0, 6);

  // exhaust stacks behind cab
  for (const sx of [-1, 1]) {
    addCyl(cab, 0.085, 0.085, 2.85, chrome, sx * 1.0, 2.52, 0.5, 0, 0, 0, 14);
    addCyl(cab, 0.12, 0.12, 0.95, darkMetal, sx * 1.0, 1.75, 0.5, 0, 0, 0, 14);
    addCyl(cab, 0.085, 0.1, 0.32, darkMetal, sx * 1.0, 3.97, 0.58, 0.45, 0, 0, 14);
  }
  // rear mudguards
  addBox(cab, 0.62, 0.1, 2.35, black, -1.02, 1.13, -0.2, 0, 0, 0, 0.04);
  addBox(cab, 0.62, 0.1, 2.35, black, 1.02, 1.13, -0.2, 0, 0, 0, 0.04);

  // headlight beams
  const spots = [];
  for (const sx of [-1, 1]) {
    const sp = new THREE.SpotLight(0xfff1d6, 0, 95, 0.52, 0.65, 1.5);
    sp.position.set(sx * 0.82, 1.12, 2.82);
    const target = new THREE.Object3D();
    target.position.set(sx * 1.2, 0.0, 38);
    cab.add(target);
    sp.target = target;
    cab.add(sp);
    spots.push(sp);
  }

  // ---- wheel factory ----
  const rimTex = makeRimTexture();
  const rimFaceMat = new THREE.MeshStandardMaterial({ map: rimTex, metalness: 0.75, roughness: 0.28 });
  const rimSideMat = new THREE.MeshStandardMaterial({ color: 0x8e979f, metalness: 0.9, roughness: 0.3 });
  const wheels = { spin: [], frontSteer: [] };

  function makeWheel(r, w) {
    const spinGroup = new THREE.Group();
    const tireGeo = new THREE.CylinderGeometry(r, r, w, 26, 1);
    tireGeo.rotateZ(Math.PI / 2);
    const tire = new THREE.Mesh(tireGeo, rubber);
    spinGroup.add(tire);
    // subtle tread rings
    for (const off of [-w * 0.3, w * 0.3]) {
      const ring = new THREE.Mesh(new THREE.TorusGeometry(r * 0.93, 0.022, 6, 26), rubber);
      ring.rotation.y = Math.PI / 2;
      ring.position.x = off;
      spinGroup.add(ring);
    }
    const rimGeo = new THREE.CylinderGeometry(r * 0.64, r * 0.64, w + 0.025, 24, 1);
    rimGeo.rotateZ(Math.PI / 2);
    // CylinderGeometry material groups: [side, top cap, bottom cap]
    const rim = new THREE.Mesh(rimGeo, [rimSideMat, rimFaceMat, rimFaceMat]);
    spinGroup.add(rim);
    const hub = new THREE.Mesh(new THREE.CylinderGeometry(r * 0.2, r * 0.2, w + 0.07, 14), darkMetal);
    hub.rotation.z = Math.PI / 2;
    spinGroup.add(hub);
    return spinGroup;
  }

  function mountWheel(parent, x, y, z, r, w, steerable) {
    const holder = new THREE.Group();
    holder.position.set(x, y, z);
    const spin = makeWheel(r, w);
    holder.add(spin);
    parent.add(holder);
    wheels.spin.push({ group: spin, radius: r });
    if (steerable) wheels.frontSteer.push(holder);
    return holder;
  }

  // tractor wheels
  for (const sx of [-1, 1]) {
    mountWheel(cab, sx * 1.07, 0.52, 2.08, 0.52, 0.34, true);
    mountWheel(cab, sx * 1.05, 0.52, 0.2, 0.52, 0.62, false);
    mountWheel(cab, sx * 1.05, 0.52, -0.67, 0.52, 0.62, false);
  }

  // =========================== TRAILER ===========================
  // chassis
  addBox(trailer, 0.16, 0.26, 13.3, darkMetal, -0.48, 0.98, -7.36);
  addBox(trailer, 0.16, 0.26, 13.3, darkMetal, 0.48, 0.98, -7.36);
  addBox(trailer, 2.2, 0.18, 0.22, darkMetal, 0, 0.62, -14.05);
  addBox(trailer, 2.35, 0.18, 0.26, darkMetal, 0, 1.04, -14.14);

  // body
  addBox(trailer, 2.56, 2.74, 13.5, whiteBody, 0, 2.52, -7.36, 0, 0, 0, 0.11);
  // roof cap with livery stripe, rails and cross seams so the top reads as a trailer
  const roofMat = new THREE.MeshStandardMaterial({ color: 0xaeb9c4, metalness: 0.34, roughness: 0.52 });
  addBox(trailer, 2.5, 0.07, 13.4, roofMat, 0, 3.9, -7.36, 0, 0, 0, 0.03);
  addBox(trailer, 0.36, 0.024, 12.75, paintMat, 0, 3.952, -7.36);
  for (const sx of [-1, 1]) addBox(trailer, 0.07, 0.032, 13.0, darkMetal, sx * 0.92, 3.954, -7.36);
  for (const z of [-1.05, -3.45, -5.85, -8.25, -10.65, -13.05]) {
    addBox(trailer, 2.28, 0.026, 0.07, darkMetal, 0, 3.956, z);
  }
  // corner posts / trim
  for (const sx of [-1, 1]) {
    addBox(trailer, 0.07, 2.78, 0.16, chrome, sx * 1.27, 2.52, -0.63, 0, 0, 0, 0.02);
    addBox(trailer, 0.07, 2.78, 0.16, chrome, sx * 1.27, 2.52, -14.09, 0, 0, 0, 0.02);
    // side underrun skirts
    addBox(trailer, 0.06, 0.62, 6.4, plastic, sx * 1.27, 0.68, -5.2, 0, 0, 0, 0.02);
    // side marker lamps
    for (const z of [-2.6, -5.2, -7.8, -10.4]) {
      addBox(trailer, 0.035, 0.06, 0.16, amberSteadyMat, sx * 1.293, 1.27, z);
    }
    // mudguards
    addBox(trailer, 0.64, 0.09, 3.95, black, sx * 1.04, 1.08, -12.08, 0, 0, 0, 0.035);
    // mudflaps
    addBox(trailer, 0.56, 0.62, 0.045, black, sx * 1.04, 0.62, -13.98, 0, 0, 0, 0.02);
  }
  // landing gear
  for (const sx of [-1, 1]) {
    addBox(trailer, 0.13, 0.85, 0.13, darkMetal, sx * 0.82, 0.55, -2.85);
    addBox(trailer, 0.28, 0.08, 0.35, darkMetal, sx * 0.82, 0.12, -2.85);
  }

  // livery panels
  const liveryCanvas = document.createElement('canvas');
  liveryCanvas.width = LIVERSE_W; liveryCanvas.height = LIVERSE_H;
  const liveryCtx = liveryCanvas.getContext('2d');
  const liveryTex = new THREE.CanvasTexture(liveryCanvas);
  liveryTex.colorSpace = THREE.SRGBColorSpace;
  liveryTex.anisotropy = 8;
  const sideMat = new THREE.MeshStandardMaterial({ map: liveryTex, roughness: 0.46, metalness: 0.12 });
  for (const sx of [-1, 1]) {
    const p = new THREE.Mesh(new THREE.PlaneGeometry(13.36, 2.64), sideMat);
    p.position.set(sx * 1.286, 2.52, -7.36);
    p.rotation.y = sx * Math.PI / 2;
    trailer.add(p);
  }

  // rear doors
  const rearCanvas = makeRearCanvas();
  const rearTex = new THREE.CanvasTexture(rearCanvas);
  rearTex.colorSpace = THREE.SRGBColorSpace;
  const rearMat = new THREE.MeshStandardMaterial({ map: rearTex, roughness: 0.48, metalness: 0.12 });
  const rearPlane = new THREE.Mesh(new THREE.PlaneGeometry(2.46, 2.64), rearMat);
  rearPlane.position.set(0, 2.52, -14.118);
  rearPlane.rotation.y = Math.PI;
  trailer.add(rearPlane);
  // rear lock rods in 3D
  for (const x of [-0.42, 0.42]) {
    addCyl(trailer, 0.022, 0.022, 2.5, chrome, x, 2.5, -14.16, 0, 0, 0, 8);
    addBox(trailer, 0.22, 0.05, 0.07, chrome, x - Math.sign(x) * 0.1, 2.02, -14.18);
  }
  // rear lights
  for (const sx of [-1, 1]) {
    addBox(trailer, 0.56, 0.2, 0.07, black, sx * 0.92, 1.2, -14.145, 0, 0, 0, 0.04);
    addBox(trailer, 0.18, 0.14, 0.06, brakeMat, sx * 1.08, 1.2, -14.19, 0, 0, 0, 0.03);
    addBox(trailer, 0.16, 0.14, 0.06, indMat(sx < 0 ? 'left' : 'right'), sx * 0.86, 1.2, -14.19, 0, 0, 0, 0.03);
    addBox(trailer, 0.12, 0.14, 0.06, reverseMat, sx * 0.68, 1.2, -14.19, 0, 0, 0, 0.03);
    // front top marker lights
    addBox(trailer, 0.12, 0.07, 0.05, amberSteadyMat, sx * 1.0, 3.72, -0.6, 0, 0, 0, 0.02);
    // side indicator repeaters near rear
    addBox(trailer, 0.02, 0.12, 0.2, indMat(sx < 0 ? 'left' : 'right'), sx * 1.291, 2.6, -13.6, 0, 0, 0, 0.02);
    // cab/trailer side clearance
    addBox(trailer, 0.02, 0.12, 0.2, indMat(sx < 0 ? 'left' : 'right'), sx * 1.291, 2.6, -1.1, 0, 0, 0, 0.02);
  }
  // trailer wheels
  for (const z of [-10.95, -12.08, -13.2]) {
    for (const sx of [-1, 1]) {
      mountWheel(trailer, sx * 1.05, 0.5, z, 0.5, 0.6, false);
    }
  }

  // shadows for the hero objects
  cab.traverse((o) => { if (o.isMesh) { o.castShadow = true; o.receiveShadow = false; } });
  trailer.traverse((o) => { if (o.isMesh) { o.castShadow = true; o.receiveShadow = false; } });
  spots.forEach((s) => { s.castShadow = false; });

  // ---- state + API ----
  let currentPaint = initialPaint;
  let liveryData = {};
  function updateLivery(data) {
    liveryData = data || {};
    drawLivery(liveryCtx, currentPaint, liveryData);
    liveryTex.needsUpdate = true;
  }
  updateLivery({});
  // initial rear doors texture
  rearTex.needsUpdate = true;

  const state = { low: false, high: false, brake: false, reverse: false, blinkL: false, blinkR: false, night: 0 };
  function applyLights() {
    headMat.emissiveIntensity = state.night > 0.35 || state.high ? 3.0 : 0.6;
    drlMat.emissiveIntensity = state.night > 0.35 ? 2.2 : 0.9;
    brakeMat.emissiveIntensity = state.brake ? 3.6 : 0.5;
    reverseMat.emissiveIntensity = state.reverse ? 2.8 : 0.12;
    amberSteadyMat.emissiveIntensity = state.night > 0.35 ? 2.4 : 0.95;
    for (const m of indicatorMats.left) m.emissiveIntensity = state.blinkL ? 3.4 : 0.07;
    for (const m of indicatorMats.right) m.emissiveIntensity = state.blinkR ? 3.4 : 0.07;
    const on = state.low || state.high;
    spots.forEach((s) => { s.intensity = on ? (state.high ? 4200 : 2400) : 0; });
  }
  applyLights();

  return {
    root, cab, trailer,
    wheels, spots, materials: { paintMat, paintMat2, glass, whiteBody, headMat, brakeMat, drlMat },
    setPaint(hex) {
      currentPaint = hex;
      paintMat.color.set(hex);
      paintMat2.color.set(hex);
      updateLivery(liveryData);
    },
    setLivery(data) { updateLivery(data); },
    setSteer(angle) {
      for (const h of wheels.frontSteer) h.rotation.y = angle * 0.95;
    },
    setSpin(distance) {
      for (const w of wheels.spin) w.group.rotation.x = distance / w.radius;
    },
    setLights(partial) {
      Object.assign(state, partial);
      applyLights();
    },
    setTrailerPose(x, z, yaw) {
      trailer.position.set(x, 0, z);
      trailer.rotation.y = yaw;
    },
    // convenience for shaders that need to know light state
    get lights() { return state; },
  };
}
