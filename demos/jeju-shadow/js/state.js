// BattleState: a pure fold of the event log up to a frame. Seek = refold (cheap: ~140 events),
// so pause/seek/replay can never double-apply a cost or a hit.
import { EVENTS, STAMINA, F, TOTAL_FRAMES } from './data.js';

const RES_KEY = { sasuke: 'chakra', jinwoo: 'mana' };

function fresh() {
  return {
    frame: -1,
    sasuke: { hp: 100, chakra: 100, e: 100 },
    jinwoo: { hp: 100, mana: 100, e: 100 },
    katana: 'sheathed', eyes: 'tomoe', beru: 'none', beruRebuilds: 0,
    infantryLost: 0, armyLost: false,
    applied: new Set(), log: [], errors: [],
  };
}

function apply(st, e) {
  if (st.applied.has(e.id)) { st.errors.push(`event ${e.id} applied twice`); return; }
  st.applied.add(e.id);
  if (e.cost) {
    const a = st[e.actor];
    for (const [k, v] of Object.entries(e.cost)) {
      if (!a || a[k] === undefined) { st.errors.push(`${e.id}: ${e.actor} has no ${k}`); continue; }
      if (a[k] - v < 0) { st.errors.push(`${e.id}: ${k} deficit (${a[k]} − ${v})`); continue; }
      a[k] -= v;
    }
  }
  if (e.delta) {
    const a = st[e.actor];
    for (const [k, v] of Object.entries(e.delta)) {
      a[k] += v;
      if (k === 'hp' && a.hp <= 0) st.errors.push(`${e.id}: ${e.actor} HP reached ${a.hp}`);
    }
  }
  if (e.form === 'katana') st.katana = e.value;
  if (e.form === 'eyes') st.eyes = e.value;
  if (e.form === 'beru') st.beru = e.value;
  if (e.id.startsWith('A3_beru_rebuild')) st.beruRebuilds++;
  if (e.target === 'infantry') st.infantryLost += e.count;
  if (e.target === 'army') st.armyLost = true;
  st.log.push(e.id);
}

let cache = fresh();
let idx = 0; // next event index to apply in cache

/** State after processing every event with frame <= `frame` (and `before` excludes that frame's events). */
export function stateAt(frame, { before = false } = {}) {
  frame = Math.max(-1, Math.min(TOTAL_FRAMES, frame));
  const limit = before ? frame - 1 : frame;
  if (limit < cache.frame) { cache = fresh(); idx = 0; }
  while (idx < EVENTS.length && EVENTS[idx].frame <= limit) apply(cache, EVENTS[idx++]);
  cache.frame = limit;
  return cache;
}

export function staminaAt(actor, t) {
  const pts = STAMINA[actor];
  if (t <= pts[0][0]) return pts[0][1];
  for (let i = 1; i < pts.length; i++) {
    const [t1, v1] = pts[i], [t0, v0] = pts[i - 1];
    if (t <= t1) return v0 + (v1 - v0) * (t - t0) / (t1 - t0);
  }
  return pts[pts.length - 1][1];
}

/** Snapshot with stamina folded in, for HUD and tests. */
export function snapshot(t, opts) {
  const st = stateAt(Math.floor(t * 60 + 1e-6), opts);
  const S = { ...st.sasuke, e: staminaAt('sasuke', t) };
  const J = { ...st.jinwoo, e: staminaAt('jinwoo', t) };
  return { t, S, J, katana: st.katana, eyes: st.eyes, beru: st.beru, beruRebuilds: st.beruRebuilds, infantryLost: st.infantryLost, armyLost: st.armyLost, errors: st.errors.slice(), applied: st.applied.size };
}

// Eye state by time (GDD 1.3); the right eye stays EMS while the left becomes Rinnegan.
export function eyeState(t) {
  if (t < 53.20) return { L: 'tomoe', R: 'tomoe', glow: 1 };
  if (t < 94.00) return { L: 'ems', R: 'ems', glow: 1 };
  if (t < 139.00) return { L: 'rinnegan', R: 'ems', glow: 1 };
  return { L: 'rinnegan', R: 'ems', glow: Math.max(0, 1 - (t - 139.0) / 0.6), lids: 0.45 };
}

export const RES_OF = RES_KEY;
export { F };
