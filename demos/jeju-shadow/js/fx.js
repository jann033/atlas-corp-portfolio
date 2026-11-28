// FxSystem. Every particle is a pure function of (emitter id, particle index, motion time): no per-frame state,
// so pause/seek/replay can never duplicate a burst. Particle i uses hash(eventId, i, globalSeed); lowering quality
// draws fewer indices without reordering the rest.
import { motionTime, hashStr } from './data.js';
import { project, W, H } from './camera.js';
import { sampleActor, groundY, SUSANOO, susanooState, kirinState, rockFragment, CRATER } from './choreo.js';
import { FIRE_SPOTS, CLUSTERS } from './env.js';
import { mix } from './rig.js';

const GLOBAL_SEED = 0x5eed;
export function h3(a, b, c) { let x = Math.imul(a ^ 0x9e3779b9, 0x85ebca6b) ^ Math.imul(b + 0x632be5ab, 0xc2b2ae35) ^ Math.imul(c + GLOBAL_SEED, 0x27d4eb2f); x ^= x >>> 15; x = Math.imul(x, 0x2c1b3c6d); x ^= x >>> 12; x = Math.imul(x, 0x297a2d39); x ^= x >>> 15; return (x >>> 0) / 4294967296; }
const rr = (a, b, u) => a + (b - a) * u;

// ── emitter catalogue (GDD 4.3), authored against the timeline ──
const EM = [];
function em(id, kind, t0, o) { EM.push({ id, kind, t0, seed: hashStr(id), ...o }); }
// blade contacts (anchor = contact point between the two blades/actors at t0)
em('blade_contact_01', 'sparks', 4.60, { n: 18, at: { between: ['sasuke', 'jinwoo'], dy: 1.25, bias: -0.35 }, axis: [0.4, 0.9], spread: 0.9 });
em('blade_contact_02', 'sparks', 13.10, { n: 10, at: { between: ['sasuke', 'jinwoo'], dy: 1.0 }, axis: [0.2, 1], spread: 1 });
em('blade_contact_03', 'sparks', 15.80, { n: 20, at: { between: ['sasuke', 'jinwoo'], dy: 0.5 }, axis: [-0.6, 0.8], spread: 0.8 });
em('blade_contact_04a', 'sparks', 16.85, { n: 12, at: { between: ['sasuke', 'jinwoo'], dy: 1.3 }, axis: [0.5, 0.8], spread: 0.9 });
em('blade_contact_04', 'sparks', 17.20, { n: 22, at: { between: ['sasuke', 'jinwoo'], dy: 1.45 }, axis: [0.2, 1], spread: 0.9 });
em('blade_contact_05', 'sparks', 35.40, { n: 40, at: { between: ['sasuke', 'igris'], dy: 1.25, bias: -0.25 }, axis: [0.9, 0.5], spread: 1.0, speed: 1.2 });
em('beru_claw_57', 'sparks', 57.00, { n: 16, at: { between: ['sasuke', 'beru'], dy: 1.1 }, axis: [-0.8, 0.5], spread: 1, tint: 0xd8c0ff });
em('rib_hit_60', 'sparks', 60.20, { n: 22, at: { actor: 'sasuke', dy: 1.2, dx: -1.1 }, axis: [-0.7, 0.6], spread: 1, tint: 0xc9a4ff });
em('rib_hit_61', 'sparks', 61.40, { n: 26, at: { actor: 'sasuke', dy: 1.0, dx: -0.9 }, axis: [-0.6, 0.7], spread: 1, tint: 0xc9a4ff });
em('rib_hit_62', 'sparks', 62.20, { n: 12, at: { actor: 'sasuke', dy: 1.3, dx: -1.2 }, axis: [-0.6, 0.7], spread: 1, tint: 0xc9a4ff });
em('swap_strike_97', 'sparks', 98.20, { n: 14, at: { between: ['sasuke', 'jinwoo'], dy: 1.3 }, axis: [0, 1], spread: 1 });
// dash wake streaks
for (const [id, a, t0, t1] of [['dash_01', 'jinwoo', 4.2, 4.6], ['dash_02', 'jinwoo', 15.3, 15.8], ['dash_beru', 'beru', 56.4, 57.0], ['dash_final', 'jinwoo', 130.0, 130.8]]) em(id, 'streak', t0, { t1, rate: 75, life: [0.12, 0.3], follow: a });
// water splashes at steps/landings
for (const [id, t0, who, n] of [['spl_320', 3.2, 'jinwoo', 30], ['spl_420', 4.2, 'jinwoo', 40], ['spl_1040', 10.4, 'jinwoo', 46], ['spl_2030', 20.3, 'sasuke', 30], ['spl_2140', 21.4, 'sasuke', 40], ['spl_1840', 18.4, 'sasuke', 18],
  ['spl_1490', 149.2, 'sasuke', 16], ['spl_1504', 150.8, 'jinwoo', 24], ['spl_1578', 158.3, 'sasuke', 40], ['spl_1579', 158.3, 'jinwoo', 40]]) em(id, 'water', t0, { n, at: { actor: who, dy: 0.02 } });
// rock / chitin debris crumbs
for (const [id, t0, at, n, tint] of [['crumb_28', 28.0, { actor: 'sasuke', dy: 1.4, dx: -0.4 }, 70, 0x464c58], ['crumbA_28', 28.05, { point: [-9.6, 1.2, -1.6] }, 140, 0x3c424e],
  ['crumb_57', 57.0, { point: [-1.4, 0.2, 0.3] }, 160, 0x3c424e], ['chitin_57', 57.0, { point: [-1.0, 0.4, 0.3] }, 40, 0x1a1424], ['crumb_84', 84.2, { point: [-1.4, 0.2, 0] }, 120, 0x3c424e],
  ['crumb_812', 81.4, { point: [-2.4, 0.2, -1.2] }, 120, 0x3c424e], ['crumb_104a', 104.2, { point: [-8.2, 0.3, 0.6] }, 160, 0x3c424e], ['crumb_104b', 104.55, { point: [0.4, 0.3, 0.6] }, 160, 0x3c424e],
  ['crumb_1074', 107.4, { point: [14, 5, -9] }, 200, 0x3c424e], ['crumb_1194', 119.4, { point: [9.5, 0.3, -1.6] }, 160, 0x3c424e], ['crumb_1363', 136.3, { point: [-0.5, 0.5, 0] }, 200, 0x2e333d],
  ['crumb_140S', 140.0, { actor: 'sasuke', dy: 0.1 }, 60, 0x2e333d], ['crumb_140J', 140.0, { actor: 'jinwoo', dy: 0.1 }, 60, 0x2e333d]]) em(id, 'crumbs', t0, { n, at, tint, big: /1074|1363/.test(id) });
// dust mist
for (const [id, t0, t1, at, rate] of [['dust_28', 28.0, 29.2, { point: [-9.6, 0.6, -1.6] }, 60], ['dust_57', 57.0, 58.2, { point: [-1.4, 0.3, 0.3] }, 70], ['dust_84', 84.2, 85.4, { point: [-1.2, 0.3, 0] }, 60],
  ['dust_104', 104.2, 105.4, { point: [-4, 0.5, 0.6] }, 110], ['dust_1074', 107.4, 109.8, { point: [12, 2, -6] }, 120], ['dust_1194', 119.4, 120.6, { point: [9.5, 0.5, -1.6] }, 70],
  ['dust_1363', 136.3, 139.0, { point: [-0.5, 1, 0] }, 120], ['dust_140', 140.0, 141.2, { point: [-0.5, -6.8, 0] }, 50]]) em(id, 'dust', t0, { t1, rate, at, life: [0.8, 2.2] });
// shadow smoke (summons, auras)
for (const [id, t0, t1, at, rate, sz] of [['smoke_puddle', 29.5, 33.5, { point: [-0.2, 0.05, -0.9] }, 120, 1], ['smoke_inf', 32.3, 33.6, { point: [-4, 0.05, 0] }, 90, 1.2],
  ['smoke_beru', 54.6, 56.3, { point: [9.3, 0.05, -0.8] }, 140, 1], ['smoke_army', 103.0, 105.0, { point: [15, 0.05, -1] }, 260, 2.2], ['smoke_flow', 117.6, 132.4, { follow: 'wedge' }, 220, 1.4],
  ['smoke_inf_dis', 38.4, 39.2, { actor: 'sasuke', dy: 0.3 }, 220, 1.6], ['smoke_beru_d1', 66.4, 67.2, { point: [0.5, 0.6, -0.4] }, 200, 1], ['smoke_beru_d2', 71.2, 71.9, { point: [-3.6, 0.6, 0.7] }, 200, 1],
  ['smoke_bloodlust', 78.0, 78.8, { actor: 'jinwoo', dy: 1.0 }, 260, 1.2], ['smoke_jpeak', 116.0, 130.0, { actor: 'jinwoo', dy: 0.9 }, 40, 0.7], ['smoke_shells', 132.0, 135.6, { point: [-1.2, 22, 0] }, 300, 3]]) em(id, 'smoke', t0, { t1, rate, at, size: sz, life: [0.4, 1.8] });
// stealth wisps 9.6–13.8 around Jin-Woo
em('stealth_wisps', 'wisps', 9.6, { t1: 13.8, rate: 80, life: [0.2, 0.6], follow: 'jinwoo' });
// chidori motes and fireball embers
em('chidori_motes', 'motes', 37.8, { t1: 40.6, rate: 80, life: [0.12, 0.3], follow: 'sasukeL' });
em('fireball_embers', 'embers', 46.2, { t1: 48.0, rate: 180, life: [0.3, 1.0], follow: 'fireball' });
// amaterasu petals from the five ground spots + the ribs; persists until the arena collapses
em('amaterasu_petals', 'petals', 63.4, { t1: 136.0, rate: 150, life: [0.4, 1.3] });
// beru rebuild particles drawn toward bone sockets
em('rebuild_1', 'rebuild', 67.6, { n: 160, dur: 0.6, at: { point: [3.0, 0, -1.5] } });
em('rebuild_2', 'rebuild', 71.8, { n: 160, dur: 0.9, at: { point: [-6.4, 0, -1.6] } });
// injury drops
for (const [id, t0, who, dy] of [['inj_740', 7.40, 'sasuke', 1.5], ['inj_770', 77.0, 'jinwoo', 1.4], ['inj_1266', 126.6, 'sasuke', 1.5], ['inj_1474', 147.4, 'jinwoo', 1.1], ['inj_1484', 148.4, 'sasuke', 1.45], ['inj_1518', 151.8, 'jinwoo', 1.0], ['inj_1530', 153.0, 'sasuke', 1.45], ['inj_1572', 157.2, 'sasuke', 1.2]]) em(id, 'injury', t0, { n: 6, at: { actor: who, dy } });
// main collision: sparks + shock crumbs
em('main_sparks', 'sparks', 132.10, { n: 120, at: { point: [SUSANOO.seam[0] - 0.4, SUSANOO.seam[1], 0.4] }, axis: [0.3, 1], spread: 1.2, speed: 2.4, tint: 0xdcf6ff, life: [0.4, 1.4] });
em('ring_crumbs', 'crumbs', 133.0, { n: 220, at: { point: [-0.5, 0.2, 0] }, ring: true, tint: 0x353a45 });

const EMITTERS = EM.sort((a, b) => a.t0 - b.t0);
export const EMITTER_COUNT = EMITTERS.length;

// anchor resolution (cached per emitter: anchors depend only on authored tracks, so they are pure)
const anchorCache = new Map();
function resolveAt(e) {
  if (anchorCache.has(e.id)) return anchorCache.get(e.id);
  const at = e.at || {};
  let p;
  if (at.point) p = at.point;
  else if (at.actor) { const a = sampleActor(at.actor, e.t0); p = [a.x + (at.dx || 0) * a.f, a.y + (at.dy || 0), a.z]; }
  else if (at.between) { const a = sampleActor(at.between[0], e.t0), b = sampleActor(at.between[1], e.t0); const u = 0.5 + (at.bias || 0) * 0.5; p = [a.x + (b.x - a.x) * u, (a.y + b.y) / 2 + (at.dy || 0), (a.z + b.z) / 2]; }
  else p = [0, 1, 0];
  anchorCache.set(e.id, p);
  return p;
}
function followPos(name, t) {
  if (name === 'fireball') return fireballPos(t);
  if (name === 'sasukeL') { const a = sampleActor('sasuke', t); return [a.x + 0.4 * a.f, a.y + (t > 38.2 && t < 39.2 ? 0.1 : 0.95), a.z]; }
  if (name === 'wedge') { const u = Math.min(1, Math.max(0, (t - 127.2) / 3.6)); return [10 - 11.5 * u * u, 0.5 + 24 * u * u, 0]; }
  const a = sampleActor(name, t); return [a.x, a.y + 0.9, a.z];
}
export function fireballPos(t) {
  const u = Math.min(1, Math.max(0, (t - 46.2) / 1.0));
  const s = sampleActor('sasuke', 46.2);
  return [s.x + 1.2 + (7.0 - s.x - 1.2) * u, 1.45 - 0.4 * u, s.z * (1 - u) + 0.1];
}

// ── particle evaluation ──
// out: arrays per layer of {x,y,s,r,tint,a,tex}
export function evalParticles(cam, t, q, out) {
  const mt = motionTime(t);
  const cap = q.particles;
  let count = 0;
  for (const e of EMITTERS) {
    if (e.t0 > t + 0.001) break;
    if (count > cap) break;
    const mt0 = motionTime(e.t0);
    const kind = e.kind;
    if (kind === 'sparks') {
      const age0 = mt - mt0;
      const life = e.life || [0.12, 0.4];
      if (age0 > life[1] + 0.01) continue;
      const p0 = resolveAt(e);
      const n = Math.ceil(e.n * q.fxScale);
      for (let i = 0; i < n; i++) {
        const lf = rr(life[0], life[1], h3(e.seed, i, 1));
        const age = age0 - i * 0.0015;
        if (age < 0 || age > lf) continue;
        const sp = rr(4, 18, h3(e.seed, i, 2)) * (e.speed || 1);
        const ang = Math.atan2(e.axis[1], e.axis[0]) + (h3(e.seed, i, 3) - 0.5) * 2 * (e.spread || 1);
        const dz = (h3(e.seed, i, 4) - 0.5) * sp * 0.4;
        const vx = Math.cos(ang) * sp * (h3(e.seed, i, 5) < 0.5 ? 1 : -1), vy = Math.sin(ang) * sp;
        const x = p0[0] + vx * age, y = p0[1] + vy * age - 4.9 * age * age, z = p0[2] + dz * age;
        const p = project(cam, x, y, z); if (!p) continue;
        const p2 = project(cam, x - vx * 0.012, y - (vy - 9.81 * age) * 0.012, z); if (!p2) continue;
        const u = age / lf;
        out.add.push({ x: p[0], y: p[1], sx: Math.max(0.3, Math.hypot(p[0] - p2[0], p[1] - p2[1]) / 24), sy: Math.max(0.18, p[2] * 0.012), r: Math.atan2(p[1] - p2[1], p[0] - p2[0]), tint: mix(e.tint || 0xfff1c8, 0xff8a3a, u * 0.7), a: 1 - u * u, tex: 'spark' });
        count++;
      }
    } else if (kind === 'crumbs' || kind === 'water' || kind === 'injury') {
      const age0 = mt - mt0;
      if (age0 > (kind === 'crumbs' ? 2.6 : 0.9)) continue;
      const p0 = resolveAt(e);
      const n = Math.ceil(e.n * q.fxScale);
      for (let i = 0; i < n; i++) {
        const lf = kind === 'crumbs' ? rr(0.6, 2.5, h3(e.seed, i, 1)) : kind === 'water' ? rr(0.2, 0.8, h3(e.seed, i, 1)) : rr(0.15, 0.35, h3(e.seed, i, 1));
        const age = age0 - (e.ring ? 1.1 * h3(e.seed, i, 9) : 0);
        if (age < 0 || age > lf) continue;
        const a = h3(e.seed, i, 2) * Math.PI * 2;
        let sp = kind === 'crumbs' ? rr(2, e.big ? 16 : 9, h3(e.seed, i, 3)) : kind === 'water' ? rr(1, 4, h3(e.seed, i, 3)) : rr(0.6, 2, h3(e.seed, i, 3));
        let vy = kind === 'crumbs' ? rr(2, e.big ? 14 : 7, h3(e.seed, i, 4)) : rr(1.5, 4, h3(e.seed, i, 4));
        let ox = 0, oz = 0;
        if (e.ring) { const R = 160 * Math.min(1, (age0 - age) / 1.1) * 0.25; ox = Math.cos(a) * R; oz = Math.sin(a) * R * 0.5; sp *= 0.5; }
        let x = p0[0] + ox + Math.cos(a) * sp * age, z = p0[2] + oz + Math.sin(a) * sp * age * 0.6;
        let y = p0[1] + vy * age - 4.9 * age * age;
        const gy = groundY(x, z, t);
        if (y < gy) { // one damped bounce then rest
          const tl = (vy + Math.sqrt(vy * vy + 19.62 * Math.max(0, p0[1] - gy))) / 9.81;
          const ta = age - tl, vb = (vy - 9.81 * tl) * -0.22;
          y = gy + Math.max(0, vb * ta - 4.9 * ta * ta);
          x = p0[0] + ox + Math.cos(a) * sp * (tl + ta * 0.2); z = p0[2] + oz + Math.sin(a) * sp * 0.6 * (tl + ta * 0.2);
        }
        const p = project(cam, x, y, z); if (!p) continue;
        const u = age / lf;
        const size = kind === 'crumbs' ? rr(0.03, e.big ? 0.4 : 0.12, h3(e.seed, i, 5)) : kind === 'water' ? 0.05 : 0.025;
        const layer = kind === 'crumbs' ? out.norm : kind === 'water' ? out.norm : out.norm;
        layer.push({ x: p[0], y: p[1], sx: Math.max(0.12, size * p[2] / 16), sy: Math.max(0.12, size * p[2] / 16), r: age * 6 * (h3(e.seed, i, 6) - 0.5), tint: kind === 'water' ? 0x9fb2cc : kind === 'injury' ? 0x7a1018 : e.tint, a: (kind === 'water' ? 0.65 : 1) * (u > 0.8 ? (1 - u) * 5 : 1), tex: kind === 'crumbs' ? 'shard' : 'dot' });
        count++;
      }
    } else if (kind === 'streak' || kind === 'wisps' || kind === 'motes' || kind === 'embers' || kind === 'dust' || kind === 'smoke' || kind === 'petals') {
      const life = e.life || [0.4, 1.8];
      const t1 = e.t1 ?? e.t0 + 1;
      if (t > t1 + life[1] + 0.1) continue;
      const mt1 = motionTime(Math.min(t, t1));
      const rate = e.rate * q.fxScale;
      const iMax = Math.floor((mt1 - mt0) * rate);
      const iMin = Math.max(0, Math.floor((mt - life[1] - mt0) * rate));
      for (let i = iMin; i <= iMax; i++) {
        const mb = mt0 + i / rate;
        const age = mt - mb;
        const lf = rr(life[0], life[1], h3(e.seed, i, 1));
        if (age < 0 || age > lf) continue;
        const u = age / lf;
        // birth time in scene time (approx: invert motion time locally)
        const tb = t - age;
        let p0;
        if (kind === 'petals') {
          const k = i % 6;
          if (k < 5) { if (tb > 135.0 && k !== 0) continue; const f = FIRE_SPOTS[k]; p0 = [f[0] + (h3(e.seed, i, 2) - 0.5) * f[2] * 2, groundY(f[0], f[1], tb) + 0.05, f[1] + (h3(e.seed, i, 3) - 0.5) * f[2]]; }
          else { if (tb > 90) continue; const s = sampleActor('sasuke', tb); const a = h3(e.seed, i, 2) * Math.PI - Math.PI / 2; p0 = [s.x + Math.cos(a) * 1.5 * s.f, s.y + 0.3 + h3(e.seed, i, 3) * 2.4, s.z + Math.sin(a) * 0.5]; }
        } else if (e.follow) p0 = followPos(e.follow, tb);
        else p0 = resolveAt(e);
        const r1 = h3(e.seed, i, 4), r2 = h3(e.seed, i, 5), r3 = h3(e.seed, i, 6);
        let x, y, z, size, tint, alpha, tex = 'smoke', layer = out.norm, rot = r3 * 6;
        if (kind === 'streak') { x = p0[0] + (r1 - 0.5) * 0.6; y = p0[1] - 0.5 + r2 * 1.2; z = p0[2] + (r3 - 0.5) * 0.6; size = 0.16; tint = 0xbfd0ff; alpha = 0.22 * (1 - u); tex = 'spark'; layer = out.add; rot = 0; }
        else if (kind === 'wisps') { const a = r1 * Math.PI * 2; x = p0[0] + Math.cos(a) * 0.35 + (r2 - 0.5) * 0.3 * age; y = p0[1] - 0.6 + r2 * 1.5 + age * 0.6; z = p0[2] + Math.sin(a) * 0.2; size = 0.28 + age; tint = 0x302044; alpha = 0.32 * Math.sin(u * Math.PI); rot = a; }
        else if (kind === 'motes') { const a = r1 * Math.PI * 2; const R = 0.15 + age * (2 + r2 * 4); x = p0[0] + Math.cos(a) * R; y = p0[1] + Math.sin(a) * R * 0.7; z = p0[2] + (r3 - 0.5) * 0.4; size = 0.06; tint = r2 < 0.5 ? 0xe8fdff : 0x6ce4ff; alpha = 1 - u; tex = 'dot'; layer = out.add; }
        else if (kind === 'embers') { x = p0[0] + (r1 - 0.5) * 3.2 - age * 1.5; y = p0[1] + (r2 - 0.5) * 2.6 + age * 1.6; z = p0[2] + (r3 - 0.5) * 2; size = 0.08 + r2 * 0.12; tint = mix(0xffd08a, 0xff4a1a, u); alpha = 1 - u; tex = 'dot'; layer = out.add; }
        else if (kind === 'dust') { const a = r1 * Math.PI * 2; x = p0[0] + Math.cos(a) * (0.5 + age * 2.5); y = p0[1] + age * 0.8 * r2; z = p0[2] + Math.sin(a) * (0.4 + age * 1.2); size = 1.0 + age * 1.3; tint = 0x464c5a; alpha = 0.13 * Math.sin(u * Math.PI); }
        else if (kind === 'smoke') { const a = r1 * Math.PI * 2; const sw = (e.size || 1); x = p0[0] + Math.cos(a) * (0.4 + age * 1.1) * sw; y = p0[1] + age * (0.15 + r2 * 0.45); z = p0[2] + Math.sin(a) * 0.6 * sw; size = (0.35 + age * 0.8) * sw; tint = r2 < 0.75 ? 0x08080e : 0x302044; alpha = 0.32 * Math.sin(u * Math.PI); layer = r3 < 0.5 ? out.back : out.norm; }
        else { // petals: black core (normal) + purple rim (additive)
          x = p0[0] + Math.sin(age * 3 + r1 * 6) * 0.12; y = p0[1] + age * rr(0.4, 1.8, r2); z = p0[2]; size = 0.16 + r1 * 0.14; tint = 0x030207; alpha = 0.9 * (1 - u); tex = 'petal'; rot = -Math.PI / 2 + (r3 - 0.5) * 0.6;
          const pp = project(cam, x, y, z);
          if (pp) out.add.push({ x: pp[0], y: pp[1], sx: size * pp[2] / 18, sy: size * pp[2] / 24, r: rot, tint: r2 < 0.2 ? 0xb257d4 : 0x592270, a: 0.2 * (1 - u), tex: 'petal' });
        }
        const p = project(cam, x, y, z); if (!p) continue;
        layer.push({ x: p[0], y: p[1], sx: size * p[2] / (tex === 'spark' ? 16 : 40), sy: size * p[2] / (tex === 'spark' ? 60 : 40), r: rot, tint, a: alpha, tex });
        count++;
        if (count > cap) break;
      }
    } else if (kind === 'rebuild') {
      const age = mt - mt0;
      if (age < 0 || age > e.dur + 0.1) continue;
      const p0 = resolveAt(e);
      for (let i = 0; i < e.n * q.fxScale; i++) {
        const a = h3(e.seed, i, 1) * Math.PI * 2, R = rr(1.5, 3.5, h3(e.seed, i, 2));
        const u = Math.min(1, age / (e.dur * rr(0.5, 1, h3(e.seed, i, 3))));
        const tgt = [p0[0] + (h3(e.seed, i, 4) - 0.5) * 0.5, p0[1] + h3(e.seed, i, 5) * 2.3, p0[2]];
        const x = tgt[0] + Math.cos(a) * R * (1 - u), y = tgt[1] + Math.sin(a) * R * (1 - u) * 0.6, z = tgt[2] + Math.sin(a) * R * 0.4 * (1 - u);
        const p = project(cam, x, y, z); if (!p) continue;
        out.norm.push({ x: p[0], y: p[1], sx: 0.1 * p[2] / 40, sy: 0.1 * p[2] / 40, r: 0, tint: h3(e.seed, i, 6) < 0.3 ? 0x7754b5 : 0x08080e, a: 0.9 * (1 - u * 0.6), tex: 'dot' });
      }
    }
  }
  return count;
}

// ── rain (screen-space with slight parallax; slows in local slow-motion) ──
export function evalRain(cam, t, q, out, reduced) {
  const mt = motionTime(t);
  const n = q.rain;
  const slant = 0.32;
  for (let i = 0; i < n; i++) {
    const depth = 0.35 + h3(7, i, 1) * 0.65;
    const speed = 900 + 600 * depth;
    const span = H + 200;
    const y = ((h3(7, i, 2) * span + mt * speed) % span) - 100;
    let x = (h3(7, i, 3) * (W + 400) - 200 + y * slant - cam.Cx * cam.s * 0.02 * depth) % (W + 400);
    if (x < -200) x += W + 400;
    out.rain.push({ x, y, sx: 0.5 * depth, sy: (0.6 + depth * 0.8) * (cam.s > 400 ? 1.4 : 1), r: Math.atan2(1, slant) - Math.PI / 2, tint: 0x9db0cc, a: 0.18 + 0.32 * depth, tex: 'drop' });
  }
}

// ── splash rings on puddles / water (drawn as strokes) ──
export function drawRainRings(g, cam, t, puddles, q) {
  const n = Math.ceil(25 * q.fxScale);
  const mt = motionTime(t);
  const base = Math.floor(mt * 25);
  for (let j = base - n; j <= base; j++) {
    if (j < 0) continue;
    const age = mt - j / 25;
    if (age < 0 || age > 0.6) continue;
    const p = puddles[Math.floor(h3(11, j, 1) * puddles.length)];
    if (!p) continue;
    const x = p.x + (h3(11, j, 2) - 0.5) * p.rx * 1.6, z = p.z + (h3(11, j, 3) - 0.5) * p.rz * 1.6;
    const pr = project(cam, x, (p.y ?? 0) + 0.015, z); if (!pr) continue;
    const r = (0.05 + age * 0.35) * pr[2];
    g.ellipse(pr[0], pr[1], r, r * 0.3).stroke({ width: 1, color: 0xb8c8e0, alpha: 0.4 * (1 - age / 0.6) });
  }
}

// ── lightning ribbons ──
export function bolt(pts, seed, jag) {
  // midpoint displacement between consecutive points, deterministic by seed
  const out = [];
  for (let s = 0; s < pts.length - 1; s++) {
    const a = pts[s], b = pts[s + 1];
    const n = 6;
    for (let i = 0; i < n; i++) {
      const u = i / n;
      const dx = b[0] - a[0], dy = b[1] - a[1], l = Math.hypot(dx, dy) || 1;
      const off = (h3(seed, s * 13 + i, 1) - 0.5) * jag * (i === 0 ? 0 : 1);
      out.push([a[0] + dx * u - dy / l * off, a[1] + dy * u + dx / l * off]);
    }
  }
  out.push(pts[pts.length - 1]);
  return out;
}
export function strokeBolt(core, glow, pts, w, color, alpha) {
  const flat = []; for (const p of pts) flat.push(p[0], p[1]);
  glow.poly(flat, false).stroke({ width: w * 6, color, alpha: alpha * 0.35, join: 'round', cap: 'round' });
  core.poly(flat, false).stroke({ width: w * 1.6, color, alpha, join: 'round', cap: 'round' });
  core.poly(flat, false).stroke({ width: Math.max(1, w * 0.6), color: 0xe8fdff, alpha, join: 'round', cap: 'round' });
}

// Chidori (37.8–40.6): branches from the left palm; Nagashi spreads over wet ground at 38.40 (radius 6 m)
export function drawChidori(core, glow, cam, t, reduced) {
  if (t < 37.8 || t > 40.6) return;
  const F3 = Math.floor(t * 20); // noise refresh every 3 author frames
  const s = sampleActor('sasuke', t);
  const hand = [s.x + 0.35 * s.f, s.y + (t > 38.2 && t < 39.3 ? 0.08 : 0.95), s.z];
  const hp = project(cam, hand[0], hand[1], hand[2]); if (!hp) return;
  const k = hp[2];
  const amp = Math.min(1, (t - 37.8) / 0.18) * (t > 40.48 ? (40.6 - t) / 0.12 : 1);
  const branches = 8 + (F3 % 5);
  for (let b = 0; b < branches; b++) {
    const ang = h3(F3, b, 1) * Math.PI * 2;
    const len = (0.4 + h3(F3, b, 2) * 0.8) * k;
    const end = [hp[0] + Math.cos(ang) * len, hp[1] + Math.sin(ang) * len * 0.7];
    strokeBolt(core, glow, bolt([[hp[0], hp[1]], end], F3 * 31 + b, len * 0.25), Math.max(1, k * 0.018) * (b < 3 ? 1.4 : 0.8), 0x6ce4ff, amp);
  }
  core.circle(hp[0], hp[1], Math.max(3, 0.12 * k)).fill({ color: 0xe8fdff, alpha: amp });
  glow.circle(hp[0], hp[1], Math.max(8, 0.5 * k)).fill({ color: 0x268cff, alpha: 0.5 * amp });
  if (t >= 38.3 && t < 39.6) {
    // Nagashi: arcs crawl outward along the wet ground to radius 6
    const R = Math.min(6, (t - 38.3) / 0.25 * 6);
    for (let b = 0; b < 12; b++) {
      const a = (b / 12) * Math.PI * 2 + h3(F3, b, 4) * 0.3;
      const pts = [];
      for (let j = 0; j <= 5; j++) { const rr2 = R * j / 5; const p = project(cam, s.x + Math.cos(a) * rr2, 0.03, s.z + Math.sin(a) * rr2 * 0.5); if (p) pts.push([p[0], p[1]]); }
      if (pts.length > 2) strokeBolt(core, glow, bolt(pts, F3 * 7 + b, 18), Math.max(1, k * 0.012), 0x6ce4ff, amp * (1 - (t - 38.3) / 1.3) * 0.9);
    }
  }
}

export function drawFireball(core, glow, cam, t) {
  if (t < 46.2 || t > 48.0) return;
  const p = fireballPos(t);
  const pr = project(cam, p[0], p[1], p[2]); if (!pr) return;
  const k = pr[2];
  const grow = Math.min(1, (t - 46.2) / 0.25), fade = t > 47.25 ? Math.max(0, 1 - (t - 47.25) / 0.75) : 1;
  const r = 2 * k * grow * (t > 47.2 ? 1 + (t - 47.2) * 0.8 : 1);
  glow.circle(pr[0], pr[1], r * 1.6).fill({ color: 0xff6a1a, alpha: 0.35 * fade });
  for (let i = 0; i < 9; i++) {
    const a = i / 9 * Math.PI * 2 + t * 3;
    core.circle(pr[0] + Math.cos(a) * r * 0.35, pr[1] + Math.sin(a) * r * 0.3, r * (0.55 + 0.12 * Math.sin(t * 9 + i))).fill({ color: i % 2 ? 0xff8a2a : 0xffb347, alpha: 0.55 * fade });
  }
  core.circle(pr[0], pr[1], r * 0.5).fill({ color: 0xffe6a8, alpha: 0.85 * fade });
  // light on wet stone under the fireball
  const gp = project(cam, p[0], 0.01, p[2]); if (gp) glow.ellipse(gp[0], gp[1], r * 1.4, r * 0.25).fill({ color: 0xff7a2a, alpha: 0.35 * fade });
}

// Black flame tongues (Amaterasu): the core is NORMAL-blended near-black; the purple rim is a separate thin emissive line.
export function drawBlackFlame(core, glow, cam, t, x, y, z, size, seed, intensity = 1) {
  const p = project(cam, x, y, z); if (!p) return;
  const k = p[2];
  for (let i = 0; i < 4; i++) {
    const ph = t * (2.6 + i * 0.55) + seed * 1.7 + i * 2.1;
    const hgt = size * (0.75 + 0.45 * Math.sin(ph) + 0.15 * Math.sin(ph * 2.3)) * k * intensity;
    const w = size * (0.34 - i * 0.04) * k;
    const bx = p[0] + (i - 1.5) * size * 0.24 * k;
    const sway = Math.sin(ph * 1.3) * size * 0.22 * k;
    const tip = [bx + sway, p[1] - hgt];
    core.moveTo(bx - w, p[1]).quadraticCurveTo(bx - w * 0.9 + sway * 0.3, p[1] - hgt * 0.55, tip[0], tip[1]).quadraticCurveTo(bx + w * 0.7 + sway * 0.5, p[1] - hgt * 0.45, bx + w, p[1]).closePath().fill({ color: 0x030207, alpha: 0.96 });
    glow.moveTo(bx - w, p[1]).quadraticCurveTo(bx - w * 0.9 + sway * 0.3, p[1] - hgt * 0.55, tip[0], tip[1]).quadraticCurveTo(bx + w * 0.7 + sway * 0.5, p[1] - hgt * 0.45, bx + w, p[1]).stroke({ width: Math.max(1, 0.022 * k), color: i === 1 ? 0xb257d4 : 0x592270, alpha: 0.7 });
  }
}

export function drawAmaterasu(core, glow, cam, t) {
  if (t < 63.4) return;
  // five persistent ground spots: fire stays at its world position; it leaves frame in the collapse, never "extinguished"
  for (let i = 0; i < FIRE_SPOTS.length; i++) {
    const [x, z, s] = FIRE_SPOTS[i];
    if (t > 133.1 + i * 0.05) continue;
    const grow = Math.min(1, (t - 63.4 - i * 0.06) / 0.3);
    if (grow <= 0) continue;
    for (let j = 0; j < 3; j++) drawBlackFlame(core, glow, cam, t, x + (j - 1) * s * 0.55, groundY(x, z, t), z + (j - 1) * 0.15, s * 1.05 * grow, i * 10 + j);
  }
  for (const [a, b, who] of [[64.2, 66.8, 'beru'], [71.2, 71.4, 'beru']]) {
    if (t < a || t > b) continue;
    const be = sampleActor(who, t);
    const u = (t - a) / (b - a);
    for (let j = 0; j < 4; j++) drawBlackFlame(core, glow, cam, t, be.x + (j - 1.5) * 0.35, be.y + 0.3 + j * 0.45, be.z, 0.6 + u * 0.6, 40 + j, 1);
  }
  if (t >= 69.4 && t < 70.4) { const j = sampleActor('jinwoo', t); drawBlackFlame(core, glow, cam, t, j.x + 0.3 * j.f, j.y + 1.15, j.z, 0.25 * (1 - (t - 69.4)), 77); }
}

// tapered curve as a polygon (screen px)
function taper(g, pts, w0, w1, color, alpha, edge, edgeA, lw) {
  const L = [], R = [];
  for (let i = 0; i < pts.length; i++) {
    const a = pts[Math.max(0, i - 1)], b = pts[Math.min(pts.length - 1, i + 1)];
    const dx = b[0] - a[0], dy = b[1] - a[1], l = Math.hypot(dx, dy) || 1;
    const w = w0 + (w1 - w0) * i / (pts.length - 1);
    L.push(pts[i][0] - dy / l * w, pts[i][1] + dx / l * w); R.unshift(pts[i][0] + dy / l * w, pts[i][1] - dx / l * w);
  }
  g.poly(L.concat(R), true).fill({ color, alpha });
  if (edgeA) g.stroke({ width: lw, color: edge, alpha: edgeA, join: 'round' });
}
function quad(p0, c, p1, n = 10) { const o = []; for (let i = 0; i <= n; i++) { const u = i / n, v = 1 - u; o.push([v * v * p0[0] + 2 * v * u * c[0] + u * u * p1[0], v * v * p0[1] + 2 * v * u * c[1] + u * u * p1[1]]); } return o; }

// ── Susanoo ribs (58.2–90.0): a side-view ribcage hung from a spine behind Sasuke ──
export function drawRibs(back, front, glow, cam, t, reduced) {
  const st = susanooState(t);
  if (!st.ribs) return;
  const s = sampleActor('sasuke', t);
  const c = project(cam, s.x, s.y, s.z); if (!c) return;
  const k = c[2], sF = s.f;
  const pulse = 1 + 0.04 * Math.sin(t * 1.8 * Math.PI * 2);
  const a = st.alpha * st.ribs;
  const fill = 0x6332a0, edge = 0xb983ff;
  const P = (f, y) => [c[0] + f * k * sF * pulse, c[1] - y * k * pulse];
  // spine (vertebrae) behind him
  for (let i = 0; i < 8; i++) { const q = P(-0.5, 0.5 + i * 0.42); back.roundRect(q[0] - 0.09 * k, q[1] - 0.17 * k, 0.18 * k, 0.32 * k, 0.05 * k).fill({ color: fill, alpha: 0.32 * a }).stroke({ width: Math.max(1, 0.025 * k), color: edge, alpha: 0.6 * a }); }
  const rib = (g, i, near) => {
    const y = 1.05 + i * 0.5, o = near ? 0.06 : -0.05;
    const pts = quad(P(-0.48, y), P(0.45 + o, y + 0.62 - i * 0.04), P(1.3 - i * 0.06 + o, y - 0.38), 12);
    taper(g, pts, Math.max(2, 0.075 * k), Math.max(1, 0.025 * k), fill, (near ? 0.3 : 0.42) * a, edge, (near ? 0.75 : 0.55) * a, Math.max(1, 0.02 * k));
  };
  for (let i = 0; i < 5; i++) rib(back, i, false);
  // hood arc over the head
  taper(back, quad(P(-0.48, 3.45), P(0.5, 4.25), P(1.2, 3.25), 14), Math.max(2, 0.09 * k), Math.max(1, 0.03 * k), fill, 0.4 * a, edge, 0.7 * a, Math.max(1, 0.02 * k));
  for (let i = 0; i < 5; i++) rib(front, i, true);
  glow.circle(c[0], c[1] - 2 * k, 2.2 * k).fill({ color: fill, alpha: 0.1 * a });
  // directed weak spots: cracks stay where they were hit (60.2, 61.4, 62.2 on the back ribs)
  for (const [th, yy] of [[60.2, 1.9], [61.4, 1.4], [62.2, 2.5]]) if (t >= th) { const q = P(-0.2, yy); front.moveTo(q[0], q[1]).lineTo(q[0] + 0.18 * k, q[1] - 0.2 * k).lineTo(q[0] + 0.05 * k, q[1] - 0.42 * k).stroke({ width: 1.5, color: 0xf4ddff, alpha: 0.85 * a }); }
  // Kagutsuchi (63.40): six black spikes off the outer rib tips, 0 → 1.1 m in 0.25 s; at 69.40 the existing spike swings at Jin-Woo
  if (t >= 63.4) {
    const gr = Math.min(1, (t - 63.4) / 0.25);
    for (let i = 0; i < 6; i++) {
      const y = 0.9 + i * 0.48;
      const base = [1.2 - Math.abs(i - 2.5) * 0.06, y];
      const swing = i === 3 && t >= 69.2 && t < 70.4 ? Math.sin(Math.min(1, (t - 69.2) / 0.2) * Math.PI / 2) * (t > 70 ? (70.4 - t) / 0.4 : 1) : 0;
      const ang = (-12 + i * 7 + swing * 45) * Math.PI / 180;
      const tip = [base[0] + Math.cos(ang) * 1.1 * gr, base[1] + Math.sin(ang) * 1.1 * gr];
      const b0 = P(base[0], base[1] + 0.07), b1 = P(base[0], base[1] - 0.07), tp = P(tip[0], tip[1]);
      front.poly([b0[0], b0[1], tp[0], tp[1], b1[0], b1[1]], true).fill({ color: 0x030207, alpha: 0.95 * a });
      glow.poly([b0[0], b0[1], tp[0], tp[1], b1[0], b1[1]], true).stroke({ width: Math.max(1, 0.02 * k), color: 0x8a3db0, alpha: 0.75 * a });
    }
    for (let i = 0; i < 3; i++) drawBlackFlame(front, glow, cam, t, s.x + 1.15 * s.f, s.y + 1.0 + i * 0.8, s.z + 0.2, 0.32 * (1 - st.ribsThin), 90 + i, 1);
  }
}

// ── Complete Susanoo (100.8–135.2): 48 m armoured giant around Sasuke's chest socket ──
function susPoly(S, boom) {
  return (g, pts, fillC, fa, edgeC, ea, lw) => {
    const f = [];
    for (const [x, y] of pts) { const q = S(x + x * boom * 0.5, y + (y - 25) * boom * 0.5 - boom * boom * 8); f.push(q[0], q[1]); }
    g.poly(f, true).fill({ color: fillC, alpha: fa }).stroke({ width: Math.max(1.2, lw), color: edgeC, alpha: ea, join: 'round' });
  };
}
export function drawSusanoo(back, front, glow, cam, t, reduced) {
  const st = susanooState(t);
  if (!st.full) return null;
  const gy = groundY(SUSANOO.x, 0, Math.min(t, 132.9));
  const base = project(cam, SUSANOO.x, gy, SUSANOO.z); if (!base) return null;
  const k = base[2];
  const pulse = 1 + 0.025 * Math.sin(t * 1.8 * Math.PI * 2);
  const S = (fx, fy) => [base[0] + fx * k * pulse, base[1] - fy * k];
  const boom = t < 135.2 ? 0 : Math.min(1, (t - 135.2) / 1.0);
  const poly = susPoly(S, boom);
  const a = st.alpha, stage = st.stage;
  const fill = 0x6332a0, edge = 0xb983ff;
  const fa = 0.2 * a, ea = 0.75 * a, lw = Math.max(1.4, 0.18 * k);
  // wings (104.8): five blade feathers each
  if (st.wings > 0) for (const sd of [-1, 1]) for (let i = 0; i < 5; i++) {
    // broad blade feathers fanning outward from the shoulder blades
    const w = st.wings, ang = (22 + i * 19) * Math.PI / 180;
    const dir = [sd * Math.sin(ang), Math.cos(ang)], nrm = [-dir[1], dir[0]];
    const root = [sd * 6.5, 37 - i * 1.8], len = (14 + i * 3) * w, wd = 2.6 - i * 0.2;
    const tip = [root[0] + dir[0] * len, root[1] + dir[1] * len];
    poly(back, [[root[0] + nrm[0] * wd * 0.6, root[1] + nrm[1] * wd * 0.6], [root[0] + dir[0] * len * 0.6 + nrm[0] * wd, root[1] + dir[1] * len * 0.6 + nrm[1] * wd], tip, [root[0] + dir[0] * len * 0.55 - nrm[0] * wd, root[1] + dir[1] * len * 0.55 - nrm[1] * wd], [root[0] - nrm[0] * wd * 0.6, root[1] - nrm[1] * wd * 0.6]], fill, fa * 0.75, edge, ea * 0.65, lw * 0.8);
  }
  // legs (104.2): armoured greaves
  if (stage > 0.75) {
    const lg = Math.min(1, (stage - 0.75) / 0.15);
    for (const sd of [-1, 1]) { poly(back, [[sd * 8.4, 0], [sd * 3.6, 0], [sd * 3.4, 9 * lg], [sd * 3.8, 19 * lg], [sd * 9.4, 19 * lg], [sd * 9.6, 9 * lg]], fill, fa, edge, ea, lw); poly(back, [[sd * 2.5, 21 * lg], [sd * 10.5, 21 * lg], [sd * 11, 12 * lg], [sd * 3, 13.5 * lg]], fill, fa * 0.8, edge, ea * 0.8, lw); }
  }
  // spine column (100.8) — a narrow vertebral line, not a wall
  const top = 12 + 28 * Math.min(1, stage / 0.2);
  for (let y = 12; y < top; y += 2.6) poly(back, [[-0.9, y], [0.9, y], [0.7, y + 2.1], [-0.7, y + 2.1]], fill, 0.28 * a, edge, 0.6 * a, lw * 0.6);
  // back of the torso + rib arcs (101.6)
  if (stage > 0.2) {
    const c = Math.min(1, (stage - 0.2) / 0.25);
    poly(back, [[-9.5 * c, 21], [-12 * c, 31], [-12.5 * c, 37.5], [-7, 40.5], [7, 40.5], [12.5 * c, 37.5], [12 * c, 31], [9.5 * c, 21], [4, 18.5], [-4, 18.5]], fill, fa * 0.9, edge, ea * 0.6, lw);
    for (let i = 0; i < 4; i++) { const y = 24 + i * 3.6; poly(back, [[-9 * c, y], [0, y + 2.2], [9 * c, y], [9 * c, y + 0.9], [0, y + 3.1], [-9 * c, y + 0.9]], fill, fa * 0.6, edge, ea * 0.5, lw * 0.7); }
  }
  return { k, S, st, stage, poly, fa, ea, lw, a, boom, fill, edge };
}
export function drawSusanooFront(front, glow, cam, t, ctx) {
  if (!ctx) return;
  const { k, S, st, stage, poly, fa, ea, lw, a, fill, edge } = ctx;
  if (stage > 0.45) {
    const ar = Math.min(1, (stage - 0.45) / 0.3);
    // breastplate with plate seams, pauldrons
    poly(front, [[-8.5, 22], [-10.5, 30], [-9.5, 37], [-4, 39.8], [4, 39.8], [9.5, 37], [10.5, 30], [8.5, 22], [3, 19.6], [-3, 19.6]], fill, fa * 0.75 * ar, edge, ea * ar, lw);
    for (const y of [26, 30.5, 34.5]) poly(front, [[-8.6, y], [8.6, y], [8.6, y + 0.35], [-8.6, y + 0.35]], edge, 0.25 * a * ar, edge, 0.4 * a * ar, 1);
    for (const sd of [-1, 1]) poly(front, [[sd * 8, 40.5], [sd * 13.5, 39], [sd * 15.2, 34.5], [sd * 13, 32.5], [sd * 8.5, 35]], fill, fa * ar, edge, ea * ar, lw);
    // head: helmet with a forward crest and two swept horns
    const hy = 40 + 8 * ar;
    poly(front, [[-3.2, 40.2], [-3.8, 44.8], [-2.2, hy], [2.2, hy], [3.8, 44.8], [3.2, 40.2]], fill, fa * ar, edge, ea * ar, lw);
    poly(front, [[-0.5, hy], [0, hy + 3.2], [0.5, hy]], fill, fa * ar, edge, ea * ar, lw * 0.8);
    for (const sd of [-1, 1]) poly(front, [[sd * 2.2, hy - 0.6], [sd * 6.5, hy + 3.4], [sd * 3.4, hy - 1.8]], fill, fa * ar, edge, ea * ar, lw * 0.8);
    const e1 = S(1.3, 44.6), e2 = S(-1.3, 44.6);
    if (!ctx.boom) { glow.circle(e1[0], e1[1], Math.max(3, 0.55 * k)).fill({ color: 0xf4ddff, alpha: 0.85 * a * ar }); glow.circle(e2[0], e2[1], Math.max(3, 0.55 * k)).fill({ color: 0xf4ddff, alpha: 0.85 * a * ar }); }
    // right arm + ~40 m sword: rest → raise (105.4) → diagonal cut (106.4) → shield across the body (121.0)
    const sw = st.swordA * Math.PI / 180;
    const sh = [12.2, 36.5], el = [16.5, 28 + 6 * Math.max(0, Math.sin(sw))], hand = [14.5 + Math.cos(sw * 0.5 - 0.5) * 6, 26 + Math.sin(sw * 0.6) * 8];
    poly(front, [[sh[0] - 1.6, sh[1] + 1.2], [el[0] + 1.5, el[1] + 1], [el[0] - 1.2, el[1] - 1.4], [sh[0] - 2.4, sh[1] - 2.6]], fill, fa * ar, edge, ea * ar, lw);
    poly(front, [[el[0] + 1.5, el[1] + 1], [hand[0] + 1.4, hand[1] + 1.2], [hand[0] - 1.4, hand[1] - 1.2], [el[0] - 1.2, el[1] - 1.4]], fill, fa * 1.2 * ar, edge, ea * ar, lw);
    // left arm: the back of the giant palm sweeps out at 114.20
    const pl = st.palm, shL = [-12.2, 36.5], elL = [-15 + 10 * pl, 27 + 4 * pl], hL = [-12 + 22 * pl, 22 + 9 * pl];
    poly(front, [[shL[0] + 1.6, shL[1] + 1.2], [elL[0] + 1.4, elL[1] + 1.2], [elL[0] - 1.4, elL[1] - 1.2], [shL[0] + 2.4, shL[1] - 2.6]], fill, fa * ar, edge, ea * ar, lw);
    poly(front, [[elL[0] + 1.4, elL[1] + 1.2], [hL[0] + 2.4, hL[1] + 1.6], [hL[0] - 1.8, hL[1] - 2.2], [elL[0] - 1.4, elL[1] - 1.2]], fill, fa * 1.2 * ar, edge, ea * ar, lw);
    const d = [Math.cos(sw), Math.sin(sw)], n = [-d[1], d[0]];
    const tip = [hand[0] + d[0] * 40, hand[1] + d[1] * 40];
    poly(front, [[hand[0] + n[0] * 1.3 - d[0] * 2, hand[1] + n[1] * 1.3 - d[1] * 2], [hand[0] + n[0] * 1.1 + d[0] * 30, hand[1] + n[1] * 1.1 + d[1] * 30], tip, [hand[0] - n[0] * 0.9 + d[0] * 30, hand[1] - n[1] * 0.9 + d[1] * 30], [hand[0] - n[0] * 1.3 - d[0] * 2, hand[1] - n[1] * 1.3 - d[1] * 2]], fill, 0.32 * a * ar, 0xd8b8ff, 0.9 * a * ar, lw * 1.2);
    const sa = S(hand[0], hand[1]), sb = S(tip[0], tip[1]);
    glow.moveTo(sa[0], sa[1]).lineTo(sb[0], sb[1]).stroke({ width: Math.max(4, 1.1 * k), color: 0xb983ff, alpha: 0.32 * a * ar });
    if (t > 106.2 && t < 107.0) {
      const u = (t - 106.2) / 0.8;
      const pts = []; for (let i = 0; i <= 16; i++) { const aa = (120 - 155 * Math.min(1, u * 1.6 * i / 16)) * Math.PI / 180; const q = S(hand[0] + Math.cos(aa) * 40, hand[1] + Math.sin(aa) * 40); pts.push(q[0], q[1]); }
      glow.poly(pts, false).stroke({ width: Math.max(6, 2 * k), color: 0xd8b8ff, alpha: 0.7 * (1 - u) });
    }
  }
  // seam crack: opened at 111.40, grows from the main contact (132.10) until the shell breaks at 135.20
  if (st.crack > 0) {
    const c0 = S(3.1, 25);
    const n = 3 + Math.floor(st.crack * 10);
    for (let i = 0; i < n; i++) {
      const aa = h3(5, i, 1) * Math.PI * 2, L = (2 + h3(5, i, 2) * 14 * st.crack) * k;
      front.moveTo(c0[0], c0[1]).lineTo(c0[0] + Math.cos(aa) * L * 0.5 + Math.sin(i) * 0.6 * k, c0[1] + Math.sin(aa) * L * 0.5).lineTo(c0[0] + Math.cos(aa) * L, c0[1] + Math.sin(aa) * L).stroke({ width: Math.max(1.5, 0.22 * k), color: 0xf4ddff, alpha: 0.9 * a });
    }
  }
}

// Kirin: a dragon read by its silhouette — serpent body, open jaw, swept horns, mane; twelve trailing ribbons
export function drawKirin(core, glow, cam, t, reduced) {
  const st = kirinState(t);
  if (!st) return;
  const F3 = Math.floor(t * 20); // noise refresh every 3 author frames
  const N = 24;
  const coil = (u) => [st.from[0] + 34 * u, st.from[1] + 8 * Math.sin(u * 7 + t * 0.7) * u + 4 * u, st.from[2] - 6 * u];
  const w = st.strike > 0 ? Math.min(1, st.strike * 2.4) : 0;
  const body = [];
  for (let i = 0; i < N; i++) {
    const u = i / (N - 1);
    const lag = Math.max(0, st.strike - u * 0.5);
    const onPath = [st.from[0] + (st.to[0] - st.from[0]) * lag, st.from[1] + (st.to[1] - st.from[1]) * lag, st.from[2] + (st.to[2] - st.from[2]) * lag];
    const c = coil(u);
    const p = [c[0] * (1 - w) + onPath[0] * w, c[1] * (1 - w) + onPath[1] * w, c[2] * (1 - w) + onPath[2] * w];
    const pr = project(cam, p[0], p[1], p[2]); if (pr) body.push([pr[0], pr[1], pr[2]]);
  }
  if (body.length < 4) return;
  const vis = st.fade;
  const k = body[0][2];
  // 122.0: three channels converge from the storm onto the forming head
  if (t >= 121.6 && t < 124.4) {
    const cu = Math.min(1, (t - 121.6) / 0.4) * (t > 124 ? (124.4 - t) / 0.4 : 1);
    for (let c = 0; c < 3; c++) {
      const src = project(cam, st.from[0] - 30 + c * 30, st.from[1] + 30, st.from[2] - 20);
      if (src) strokeBolt(core, glow, bolt([[src[0], src[1]], [body[0][0], body[0][1]]], F3 * 5 + c, 40), Math.max(1.5, 0.12 * k), 0x9ee8ff, 0.8 * cu);
    }
  }
  const shown = Math.max(3, Math.floor(body.length * Math.min(1, st.form * 1.15)));
  const seg = body.slice(0, shown);
  const flat = []; for (const p of seg) flat.push(p[0], p[1]);
  glow.poly(flat, false).stroke({ width: Math.max(10, 3.2 * k), color: 0x268cff, alpha: 0.28 * vis, join: 'round', cap: 'round' });
  core.poly(flat, false).stroke({ width: Math.max(3, 0.9 * k), color: 0x6ce4ff, alpha: 0.55 * vis, join: 'round', cap: 'round' });
  for (let r = 0; r < 12; r++) {
    const pts = seg.map((p, i) => [p[0] + Math.sin(i * 1.7 + r + F3 * 0.3) * 0.9 * k * (1 - i / N * 0.5), p[1] + Math.cos(i * 1.3 + r * 2) * 0.9 * k]);
    strokeBolt(core, glow, bolt(pts, F3 * 17 + r, 0.8 * k), Math.max(1.1, 0.16 * k) * (r < 3 ? 1.4 : 0.6), 0x9ee8ff, vis * (r < 3 ? 1 : 0.55));
  }
  // mane spikes along the neck
  for (let i = 1; i < Math.min(8, seg.length - 1); i++) {
    const a = seg[i], b = seg[i + 1], dx = b[0] - a[0], dy = b[1] - a[1], l = Math.hypot(dx, dy) || 1;
    core.moveTo(a[0], a[1]).lineTo(a[0] - dy / l * 1.6 * k - dx / l * 0.6 * k, a[1] + dx / l * 1.6 * k - dy / l * 0.6 * k).stroke({ width: Math.max(1, 0.1 * k), color: 0xe8fdff, alpha: 0.7 * vis });
  }
  // head (123.0): snout, open jaw, two swept horns; the white core lives only inside the dragon
  if (st.head > 0) {
    const [hx, hy] = body[0];
    const dir = Math.atan2(body[0][1] - body[2][1], body[0][0] - body[2][0]);
    const R = (fwd, side) => [hx + (Math.cos(dir) * fwd - Math.sin(dir) * side) * k, hy + (Math.sin(dir) * fwd + Math.cos(dir) * side) * k];
    const ha = st.head * vis;
    const upper = [R(-2.2, -1.6), R(0.6, -1.9), R(3.2, -1.1), R(4.6, -0.5), R(4.2, 0.1), R(1.2, -0.1), R(-1.2, 0.6)];
    const lower = [R(-1.0, 0.8), R(1.0, 0.5), R(3.8, 1.6), R(3.4, 2.1), R(0.4, 1.9), R(-1.6, 1.4)];
    for (const shape of [upper, lower]) {
      const f = []; for (const q of shape) f.push(q[0], q[1]);
      glow.poly(f, true).fill({ color: 0x6ce4ff, alpha: 0.4 * ha });
      core.poly(f, true).fill({ color: 0xbfefff, alpha: 0.35 * ha }).stroke({ width: Math.max(1.5, 0.16 * k), color: 0xe8fdff, alpha: ha, join: 'round' });
    }
    for (const sd of [-1, 1]) {
      const h0 = R(-0.8, -1.4), h1 = R(-3.6, -3.4 - sd * 0.9), h2 = R(-5.2, -2.2 - sd * 1.3);
      core.moveTo(h0[0], h0[1]).quadraticCurveTo(h1[0], h1[1], h2[0], h2[1]).stroke({ width: Math.max(1.5, 0.24 * k), color: 0xe8fdff, alpha: ha, cap: 'round' });
    }
    const eye = R(1.4, -1.0);
    core.circle(eye[0], eye[1], Math.max(2, 0.28 * k)).fill({ color: 0xffffff, alpha: ha });
    core.circle(hx, hy, Math.max(3, 0.7 * k)).fill({ color: 0xffffff, alpha: ha });
  }
}

// main collision light: short bright centre + exposure hold (F7926 contact, 5-frame hold), shock ring 133.0, hemisphere 134.2
export function drawCollision(core, glow, cam, t, reduced) {
  if (t < 131.9 || t > 137.5) return;
  const c = project(cam, SUSANOO.seam[0] - 0.4, SUSANOO.seam[1], 0.4);
  if (c && t >= 132.1 && t < 133.4) {
    const u = (t - 132.1) / 1.3;
    const R = (3 + u * 18) * c[2];
    glow.circle(c[0], c[1], R * 1.6).fill({ color: reduced ? 0x6332a0 : 0xbfe8ff, alpha: (reduced ? 0.25 : 0.55) * (1 - u) });
    core.circle(c[0], c[1], R * 0.35 * (1 - u * 0.6)).fill({ color: 0xffffff, alpha: (reduced ? 0.4 : 0.95) * (1 - u) });
  }
  if (t >= 133.0 && t < 134.1) {
    const u = (t - 133.0) / 1.1;
    const R = 160 * u, w = 0.4 + 3.6 * u;
    const pts = [];
    for (let i = 0; i <= 40; i++) { const a = i / 40 * Math.PI * 2; const p = project(cam, CRATER.x + Math.cos(a) * R, 0.2, CRATER.z + Math.sin(a) * R * 0.6); if (p) pts.push(p[0], p[1]); else if (pts.length) break; }
    if (pts.length > 6) { glow.poly(pts, false).stroke({ width: Math.max(2, w * 6), color: 0x9fb4d4, alpha: 0.3 * (1 - u) }); core.poly(pts, false).stroke({ width: 2, color: 0xe0ecff, alpha: 0.5 * (1 - u) }); }
  }
  if (t >= 133.6 && t < 137.5) {
    // impact hemisphere over the shore, then it settles into dust
    const u = Math.min(1, (t - 133.6) / 3.9);
    const base = project(cam, CRATER.x, 0, CRATER.z);
    if (base) {
      // dome of pressure and lifted dust: a half-ellipse over the shore, rim brighter than the body
      const R = (16 + 34 * Math.sqrt(u)) * base[2], fade = Math.pow(1 - u, 0.7) * (reduced ? 0.5 : 1);
      const dome = (rx, ry) => { const pts = []; for (let i = 0; i <= 32; i++) { const a = Math.PI + i / 32 * Math.PI; pts.push(base[0] + Math.cos(a) * rx, base[1] + Math.sin(a) * ry); } return pts; };
      core.poly(dome(R, R * 0.78), true).fill({ color: 0x7d8fb0, alpha: 0.32 * fade });
      core.poly(dome(R * 0.72, R * 0.55), true).fill({ color: 0xb8c8e6, alpha: 0.22 * fade });
      glow.poly(dome(R, R * 0.78), false).stroke({ width: Math.max(4, 0.8 * base[2]), color: 0xd6e4ff, alpha: 0.7 * fade });
      core.poly(dome(R * 1.02, R * 0.8), false).stroke({ width: 2, color: 0xeef4ff, alpha: 0.8 * fade });
    }
  }
}

// telekinesis: purple grip outline on held fragments, low distortion lines before motion
export function drawRocks(g, glow, cam, t) {
  for (let i = 0; i < 3; i++) {
    const r = rockFragment(i, t);
    if (!r.visible || !r.pos) continue;
    const p = project(cam, r.pos[0], r.pos[1], r.pos[2]); if (!p) continue;
    const k = p[2], s = r.size * k * 0.5;
    const pts = [];
    for (let j = 0; j < 7; j++) { const a = j / 7 * Math.PI * 2 + r.spin; const rr2 = s * (0.75 + 0.3 * h3(i, j, 2)); pts.push(p[0] + Math.cos(a) * rr2, p[1] + Math.sin(a) * rr2 * 0.85); }
    g.poly(pts, true).fill({ color: 0x262b36 }).stroke({ width: Math.max(1, k * 0.012), color: 0x07080d });
    if (r.held) glow.poly(pts, true).stroke({ width: Math.max(2, k * 0.05), color: 0x7754b5, alpha: 0.55 + 0.2 * Math.sin(t * 6) });
  }
}

// large debris chunks (≤64 physical) and the six shore plates
const CHUNK_EVENTS = [[28.0, [-9.6, 1.4, -1.6], 12, 4, 0.35], [57.0, [-1.4, 0.2, 0.3], 8, 5, 0.3], [84.2, [-1.4, 0.2, 0.0], 8, 3, 0.3], [104.2, [-8.2, 0.3, 0.6], 10, 6, 0.6],
  [107.4, [14, 6, -9], 16, 10, 1.4], [119.4, [9.5, 0.2, -1.6], 8, 5, 0.5], [136.3, [-0.5, 0.5, 0], 20, 16, 2.6]];
export function drawChunks(g, cam, t, q) {
  let n = 0;
  for (const [t0, p0, cnt, sp, size] of CHUNK_EVENTS) {
    const age = motionTime(t) - motionTime(t0);
    if (age < 0) continue;
    if (t > 133.2 && t0 < 133) continue; // the shock wave sweeps old rubble away
    for (let i = 0; i < cnt && n < q.chunks; i++, n++) {
      const a = h3(t0 * 100, i, 1) * Math.PI * 2;
      const v = sp * (0.4 + h3(t0 * 100, i, 2) * 0.8), vy = sp * (0.5 + h3(t0 * 100, i, 3) * 0.7);
      let tt = age, x, y, z;
      const vx = Math.cos(a) * v, vz = Math.sin(a) * v * 0.5;
      const tl = (vy + Math.sqrt(vy * vy + 19.62 * p0[1])) / 9.81;
      if (tt < tl) { x = p0[0] + vx * tt; y = p0[1] + vy * tt - 4.9 * tt * tt; z = p0[2] + vz * tt; }
      else { const ta = Math.min(tt - tl, 0.6); x = p0[0] + vx * (tl + ta * 0.15); z = p0[2] + vz * (tl + ta * 0.15); y = Math.max(0, (vy - 9.81 * tl) * -0.2 * ta - 4.9 * ta * ta); tt = tl + ta; }
      y += groundY(x, z, t) * (t0 > 133 ? 0 : 1);
      const p = project(cam, x, y, z); if (!p) continue;
      const s = size * (0.4 + h3(t0 * 100, i, 4)) * p[2];
      const rot = tt * (3 + 6 * h3(t0 * 100, i, 5));
      const pts = [];
      for (let j = 0; j < 5; j++) { const aa = rot + j / 5 * Math.PI * 2; const r2 = s * (0.6 + 0.4 * h3(i, j, 9)); pts.push(p[0] + Math.cos(aa) * r2, p[1] + Math.sin(aa) * r2 * 0.8); }
      g.poly(pts, true).fill({ color: t0 === 57 && i < 3 ? 0x21172d : 0x2b303b }).stroke({ width: 1, color: 0x07080d, alpha: 0.8 });
    }
  }
  // shore plates carrying the two heroes (134.2–140)
  if (t > 134.0 && t < 141.5) {
    for (let i = 0; i < 6; i++) {
      const side = i < 3 ? -1 : 1;
      const u = Math.min(1, (t - 134.0) / 4.0);
      const x = side * (5 + i % 3 * 2.4) * (0.6 + u * 0.5) - 0.5, y = 20 * Math.sin(Math.min(1, u * 1.1) * Math.PI * 0.9) * (1 - (i % 3) * 0.12) + (t > 138 ? -12 * (t - 138) * (t - 138) : 0);
      const p = project(cam, x, Math.max(groundY(x, 0, t), y), (i % 3 - 1) * 1.2); if (!p) continue;
      const w = (3 + i % 2) * p[2], h = 0.9 * p[2];
      g.poly([p[0] - w / 2, p[1], p[0] + w / 2, p[1] - h * 0.2, p[0] + w * 0.4, p[1] + h, p[0] - w * 0.45, p[1] + h * 0.8], true).fill({ color: 0x252a34 }).stroke({ width: 1.2, color: 0x07080d });
    }
  }
}

// mana network (POV): drawn graph of channels along limbs and chest — reveal 6 frames, hold 18, fade 10 (from 11.40)
export function manaReveal(t) {
  const f = (t - 11.40) * 60;
  if (f < 0 || f > 34) return 0;
  if (f < 6) return f / 6;
  if (f < 24) return 1;
  return 1 - (f - 24) / 10;
}
export function drawManaNetwork(g, rig, view, reveal, t) {
  if (reveal <= 0) return;
  const pulse = 0.8 + 0.2 * Math.sin(t * 20);
  const a = 0.75 * reveal * pulse;
  const lines = [[rig.P, rig.neck], [rig.neck, rig.headC], [rig.sh, rig.eR], [rig.eR, rig.hR], [rig.sh, rig.eL], [rig.eL, rig.hL], [rig.P, rig.kR], [rig.kR, rig.aR], [rig.P, rig.kL], [rig.kL, rig.aL]];
  const chest = [(rig.P[0] + rig.neck[0]) / 2, (rig.P[1] + rig.neck[1]) / 2 + 0.08];
  for (const [A, B] of lines) {
    const pts = [];
    for (let i = 0; i <= 4; i++) { const u = i / 4; const q = [A[0] + (B[0] - A[0]) * u + Math.sin(i * 2.1 + A[0] * 9) * 0.012, A[1] + (B[1] - A[1]) * u]; const s = view.S(q); pts.push(s[0], s[1]); }
    g.poly(pts, false).stroke({ width: 1.6, color: 0xff2d43, alpha: a });
  }
  const c = view.S(chest);
  g.circle(c[0], c[1], 0.05 * view.k).fill({ color: 0xff2d43, alpha: a });
  // predicted shoulder trajectory (where the hidden strike will come from)
  const sh = view.S(rig.sh);
  g.moveTo(sh[0], sh[1]).lineTo(sh[0] + 0.6 * view.k * view.sF, sh[1] + 0.1 * view.k).stroke({ width: 1, color: 0xff2d43, alpha: a * 0.6 });
}
