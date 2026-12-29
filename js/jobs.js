// Job market generation, reward settlement and formatting helpers.
import { CARGO, clamp, wrapS, mulberry32 } from './config.js';

// Distances are real road kilometres between the cities (from the baked OSRM routes).
// The world is a compressed representation of Europe (1 world metre ≈ 139 real m).

export function generateJobs(cityIndex, world, deliveries = 0, seed = 0) {
  const origin = world.cities[cityIndex];
  const rng = mulberry32(9173 + cityIndex * 977 + deliveries * 131 + seed * 17);
  const jobs = [];
  for (let k = 1; k <= 4; k++) {
    const toIndex = (cityIndex + k) % world.cities.length;
    const dest = world.cities[toIndex];
    const cargo = CARGO[Math.floor(rng() * CARGO.length)];
    const weight = Math.round((cargo.min + rng() * (cargo.max - cargo.min)) * 10) / 10;
    const routeM = wrapS(dest.s - origin.s, world.length) + 92;
    const rawForward = wrapS(dest.s - origin.s, world.length);
    const realKm = world.realKmBetween(origin.s, dest.s);
    const distKm = Math.max(80, Math.round((realKm * (routeM / Math.max(1, rawForward))) / 10) * 10);
    const deadlineHours = Math.max(6, Math.ceil(distKm / 46 + 3.5 + rng() * 2.0 - (cargo.factor - 1) * 3));
    const base = Math.max(480, Math.round((360 + distKm * 0.72 * cargo.factor * (0.72 + weight / 40)) / 10) * 10);
    const timeBonus = Math.round((base * 0.25) / 10) * 10;
    const safetyBonus = Math.round((base * 0.08) / 10) * 10;
    const xp = Math.round(60 + distKm * 0.07 + weight * 4);
    jobs.push({
      id: `job-${cityIndex}-${toIndex}-${deliveries}-${k}`,
      fromIndex: cityIndex, toIndex,
      from: origin, to: dest,
      cargo, weight, routeM, distKm, deadlineHours,
      base, timeBonus, safetyBonus, xp,
      tag: cargo.tag,
      general: cargo.tag === 'GENERAL',
    });
  }
  return jobs;
}

// Returns a transparent breakdown used by the delivery-complete modal.
export function settleJob(job, remainingHours, collisions) {
  const late = remainingHours < 0;
  const latePenalty = late ? Math.round((job.base * 0.25) / 10) * 10 : 0;
  const timeRatio = clamp(remainingHours / Math.max(0.1, job.deadlineHours * 0.55), 0, 1);
  const timeBonus = late ? 0 : Math.round((job.timeBonus * timeRatio) / 10) * 10;
  const safetyBonus = collisions === 0 ? job.safetyBonus : 0;
  const total = Math.max(100, job.base + timeBonus + safetyBonus - latePenalty);
  const xp = Math.max(20, Math.round(job.xp * (late ? 0.7 : 1)));
  return { late, latePenalty, timeBonus, safetyBonus, total, xp, collisions };
}
