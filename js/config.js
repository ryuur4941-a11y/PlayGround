// Shared game data & constants for EURO HAUL

export const CITIES = [
  {
    name: 'Rotterdam', jp: 'ロッテルダム', code: 'RTM', country: 'NL',
    angle: 100, radius: 665, company: 'NORDWIND LOGISTICS', accent: '#ff7a1f',
    tagline: 'North Sea Gateway', landmark: 'windmill',
  },
  {
    name: 'Frankfurt', jp: 'フランクフルト', code: 'FRA', country: 'DE',
    angle: 172, radius: 710, company: 'RHEINLAGER GMBH', accent: '#38a8ff',
    tagline: 'Main Metropolis', landmark: 'skyline',
  },
  {
    name: 'München', jp: 'ミュンヘン', code: 'MUC', country: 'DE',
    angle: 244, radius: 625, company: 'ALPENFRACHT', accent: '#2bb673',
    tagline: 'Bavarian Alps', landmark: 'church',
  },
  {
    name: 'Wien', jp: 'ウィーン', code: 'VIE', country: 'AT',
    angle: 316, radius: 690, company: 'DONAU CARGO', accent: '#e0b03a',
    tagline: 'Imperial Capital', landmark: 'wheel',
  },
  {
    name: 'Milano', jp: 'ミラノ', code: 'MIL', country: 'IT',
    angle: 388, radius: 610, company: 'VELOCE ITALIA', accent: '#e0594f',
    tagline: 'Lombardy Hub', landmark: 'duomo',
  },
];

export const CARGO = [
  { name: 'ワイン', en: 'FINE WINE', tag: 'FRAGILE', factor: 1.25, min: 10, max: 20, color: '#8b2747' },
  { name: '精密機器', en: 'ELECTRONICS', tag: 'HIGH VALUE', factor: 1.38, min: 9, max: 16, color: '#2b6db3' },
  { name: '家具', en: 'FURNITURE', tag: 'GENERAL', factor: 1.0, min: 12, max: 22, color: '#a67845' },
  { name: '生鮮食品', en: 'FRESH PRODUCE', tag: 'URGENT', factor: 1.16, min: 9, max: 18, color: '#3e8c4c' },
  { name: '産業機械', en: 'MACHINERY', tag: 'HEAVY', factor: 1.22, min: 16, max: 24, color: '#58616d' },
  { name: '繊維製品', en: 'TEXTILES', tag: 'GENERAL', factor: 0.96, min: 10, max: 19, color: '#8a5d8f' },
  { name: '自動車部品', en: 'AUTO PARTS', tag: 'GENERAL', factor: 1.08, min: 13, max: 23, color: '#c04a35' },
  { name: '飲料水', en: 'BEVERAGES', tag: 'GENERAL', factor: 0.95, min: 14, max: 24, color: '#2e8fa3' },
];

// Road geometry constants (metres)
export const ROAD = {
  INNER_EDGE: 2.05,
  OUTER_EDGE: 10.45,
  LANE_FAST: 4.45,
  LANE_SLOW: 8.05,
  ACCESS_END: 17.2,
  DEPOT_LATERAL: 28.0,
  DEPOT_HALF_W: 12.0,
  DEPOT_HALF_L: 11.0,
  DELIVERY_RADIUS: 8.6,
  WHEELBASE: 2.9,
  TRAILER_LENGTH: 10.9,
};

export const PAINTS = [
  { name: 'レッド', en: 'Rosso Corsa', hex: '#c21f2b' },
  { name: 'ブルー', en: 'Fjord Blue', hex: '#1668b8' },
  { name: 'エメラルド', en: 'Emerald', hex: '#0f8a6b' },
  { name: 'サンバースト', en: 'Sunburst', hex: '#f0a51d' },
  { name: 'ミッドナイト', en: 'Midnight', hex: '#232c3a' },
  { name: 'パール', en: 'Pearl White', hex: '#e4e1da' },
];

export const LEVELS = [
  { xp: 0, title: '見習いドライバー' },
  { xp: 450, title: 'プロフェッショナル' },
  { xp: 1100, title: 'シニアドライバー' },
  { xp: 2100, title: 'ロードマスター' },
  { xp: 3600, title: '伝説のドライバー' },
];

export const SAVE_KEY = 'eurohaul-save-v1';

// ---------- small helpers ----------
export const clamp = (v, a, b) => Math.max(a, Math.min(b, v));
export const lerp = (a, b, t) => a + (b - a) * t;
export const smoothstep = (a, b, x) => {
  const t = clamp((x - a) / (b - a), 0, 1);
  return t * t * (3 - 2 * t);
};
export const wrapS = (s, L) => ((s % L) + L) % L;
export const wrapDelta = (d, L) => {
  d = ((d % L) + L) % L;
  return d > L / 2 ? d - L : d;
};
export const angleDiff = (a, b) => {
  let d = (a - b) % (Math.PI * 2);
  if (d > Math.PI) d -= Math.PI * 2;
  if (d < -Math.PI) d += Math.PI * 2;
  return d;
};

export function fmtMoney(n) {
  return '€' + Math.round(n).toLocaleString('en-US');
}
export function fmtClock(sec) {
  sec = Math.max(0, Math.ceil(sec));
  const m = Math.floor(sec / 60);
  const s = sec % 60;
  return `${String(m).padStart(2, '0')}:${String(s).padStart(2, '0')}`;
}
export function fmtDist(m) {
  if (m >= 1000) return (m / 1000).toFixed(2) + ' km';
  return Math.round(m / 10) * 10 + ' m';
}
export function fmtHours(hours) {
  const h = Math.floor(hours) % 24;
  const m = Math.floor((hours - Math.floor(hours)) * 60);
  return `${String(h).padStart(2, '0')}:${String(m).padStart(2, '0')}`;
}
export function levelInfo(xp) {
  let idx = 0;
  for (let i = 0; i < LEVELS.length; i++) if (xp >= LEVELS[i].xp) idx = i;
  const cur = LEVELS[idx];
  const next = LEVELS[idx + 1] || null;
  const prog = next ? (xp - cur.xp) / (next.xp - cur.xp) : 1;
  return { index: idx, level: idx + 1, title: cur.title, next, progress: clamp(prog, 0, 1) };
}

// deterministic RNG
export function mulberry32(seed) {
  let a = seed >>> 0;
  return function () {
    a |= 0; a = (a + 0x6D2B79F5) | 0;
    let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}
