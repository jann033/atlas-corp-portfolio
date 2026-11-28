// Cue table for the Jeju shadow fight sound director (GDD section 4.6 plus
// the "sound" column of the shot tables 3.2-3.7). Plain data, no Web Audio.
//
// Cue kinds:
//   oneshot  { id, kind, t, sound, src, bus, prio, gain, dur?, pre?, loud, pan, params, note }
//            t = trigger in scene seconds. dur = scene-time length for sounds whose
//            length follows the picture (scrape, ruler_grip, shadow_open...).
//            pre = scene seconds of pre-roll that sound before t (reverse swells).
//   layer    { ..., t, end, tail } continuous sound active on [t, end) (+ release tail),
//            rebuilt mid-way by sync() at the right phase.
//   fx       { ..., t, end, target, keys } bus automation lane (filters / ducks).
//            keys = [[sceneTime, value, 'exp'?], ...], first and last key hold the base value.
//
// src (for the pan resolver): 'S' Sasuke, 'J' Jin-Woo, 'mid' contact point between them,
// 'beru', 'igris', 'army', 'susanoo', 'kirin', 'env' (non-positional, centred).

export const SCENE_DURATION = 160;

export const PRIO = Object.freeze({
  CRITICAL: 100,   // never dropped: first steel contact, main collision
  BED: 95,         // storm bed
  LAYER: 90,       // continuous magic layers
  MAJOR: 80,       // main contacts
  NORMAL: 60,
  MINOR: 40,       // eye focus, cloth, gravel
  BACKGROUND: 20,  // distant thunder grains, far debris
});

// ---- deterministic randomness --------------------------------------------
export function hash32(str) {
  let h = 0x811c9dc5;
  for (let i = 0; i < str.length; i++) {
    h ^= str.charCodeAt(i);
    h = Math.imul(h, 0x01000193);
  }
  return h >>> 0;
}
export function mulberry32(seed) {
  let a = seed >>> 0;
  return function next() {
    a = (a + 0x6d2b79f5) >>> 0;
    let t = a;
    t = Math.imul(t ^ (t >>> 15), t | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}
export const rngFor = (key) => mulberry32(hash32(String(key)));

// ---- routing defaults ------------------------------------------------------
const SOUND_BUS = {
  air_swish: 'combat', steel_hit: 'combat', steel_scrape: 'combat', body_hit: 'combat', dash: 'combat',
  rock_break: 'combat', kirin_contact: 'combat', collapse: 'combat', heavy_thud: 'combat',
  shell_hit: 'combat', body_fall: 'combat', stone_grind: 'combat',
  eye_focus: 'magic', ruler_grip: 'magic', shadow_open: 'magic', chidori_loop: 'magic',
  fireball_whoom: 'magic', black_flame: 'magic', susanoo_hum: 'magic', beru_roar: 'magic',
  genjutsu_in: 'magic', genjutsu_out: 'magic', swap: 'magic', kirin_charge: 'magic',
  shadow_break: 'magic', stealth_fade: 'magic', army_aura: 'magic', kirin_descent: 'magic',
  storm: 'ambience', thunder: 'ambience',
  water: 'foley', breath: 'foley', weapon_drop: 'foley', gravel: 'foley', cloth: 'foley',
};
// Fallback stereo position used by the default pan resolver (S left, J right as in shot 36).
const SRC_PAN = { S: -0.3, J: 0.3, mid: 0, beru: 0.4, igris: 0.45, army: 0.35, susanoo: -0.2, kirin: -0.15, env: 0 };

const cues = [];
const usedIds = new Set();
const r2 = (t) => Math.round(t * 100) / 100;
function makeId(sound, t) {
  const base = `${sound}@${t.toFixed(2)}`;
  let id = base;
  for (let k = 2; usedIds.has(id); k++) id = `${base}#${k}`;
  usedIds.add(id);
  return id;
}
function hit(t, sound, src, o = {}) {
  t = r2(t);
  cues.push({
    id: makeId(sound, t), kind: 'oneshot', t, sound, src,
    bus: o.bus || SOUND_BUS[sound], prio: o.prio ?? PRIO.NORMAL, gain: o.gain ?? 1,
    dur: o.dur, pre: o.pre || 0, loud: !!o.loud, pan: o.pan ?? SRC_PAN[src] ?? 0,
    params: o.params || {}, note: o.note || '',
  });
}
function span(t, end, sound, src, o = {}) {
  cues.push({
    id: makeId(sound, t), kind: 'layer', t, end, tail: o.tail || 0, sound, src,
    bus: o.bus || SOUND_BUS[sound], prio: o.prio ?? PRIO.LAYER, gain: o.gain ?? 1,
    pre: 0, loud: false, pan: o.pan ?? SRC_PAN[src] ?? 0, params: o.params || {}, note: o.note || '',
  });
}
function lane(t, end, sound, target, keys, note) {
  cues.push({ id: makeId(sound, t), kind: 'fx', t, end, sound, src: 'env', target, keys, note });
}

// ============================================================================
// Act 1, 0-25 s: taijutsu, kenjutsu, scouting. No magic blasts.
// ============================================================================
span(0, SCENE_DURATION, 'storm', 'env', { prio: PRIO.BED, tail: 1.2, note: 'rain, surf, wind for the whole film' });
hit(1.4, 'thunder', 'env', { params: { dist: 0.55, len: 3.6 }, note: 'lightning lights both silhouettes' });
hit(3.2, 'water', 'J', { gain: 0.45, params: { vel: 0.5 }, note: 'start foot presses the water' });
hit(4.2, 'dash', 'J', { prio: PRIO.MAJOR, note: '8 m dash' });
hit(4.2, 'water', 'J', { gain: 0.85, params: { vel: 1.1 }, note: 'splash of the dash' });
hit(4.35, 'air_swish', 'J', { note: 'right dagger swing' });
hit(4.6, 'steel_hit', 'mid', { prio: PRIO.CRITICAL, loud: true, gain: 1, note: 'blade_contact_01, first parry' });
hit(4.67, 'steel_scrape', 'mid', { dur: 0.25, prio: PRIO.MAJOR, note: 'blades slide 9 cm' });
hit(5.0, 'steel_hit', 'mid', { prio: PRIO.MAJOR, gain: 0.7, note: 'Sasuke deflects the second blade' });
hit(5.5, 'air_swish', 'S', { gain: 0.5, note: 'short riposte to the shoulder' });
hit(6.2, 'air_swish', 'J', { note: 'crossed daggers press the katana' });
hit(7.4, 'body_hit', 'S', { prio: PRIO.MAJOR, gain: 0.95, note: 'elbow to the cheekbone, dull hit' });
hit(8.2, 'air_swish', 'S', { gain: 0.45, note: 'low spin brings the blade back' });
hit(9.6, 'stealth_fade', 'J', { prio: PRIO.MINOR, note: 'J dissolves, cloak last' });
hit(10.4, 'water', 'J', { gain: 0.7, params: { vel: 0.9 }, note: 'splash betrays the flank' });
hit(11.0, 'eye_focus', 'env', { prio: PRIO.MINOR, note: 'Sharingan focus (centred)' });
lane(11.0, 12.2, 'env_hf_dip', 'ambience.shelf', [[11.0, 0], [11.1, -4], [12.0, -4], [12.2, 0]],
  'subjective shot: environment highs -4 dB');
hit(12.2, 'air_swish', 'J', { params: { len: 0.26 }, note: 'hidden stab to the ribs (s=0.35)' });
hit(13.1, 'cloth', 'S', { prio: PRIO.MINOR, gain: 0.6, note: 'wrist grab' });
hit(13.8, 'body_hit', 'J', { prio: PRIO.MAJOR, gain: 0.9, note: 'hilt butt to the body' });
hit(15.3, 'dash', 'J', { prio: PRIO.MAJOR, note: 'second dash, side arc' });
hit(15.3, 'air_swish', 'J', { note: 'low swing' });
hit(15.8, 'steel_hit', 'mid', { prio: PRIO.MAJOR, gain: 0.75, note: 'sparks as Sasuke vaults the swing' });
hit(17.0, 'air_swish', 'mid', { note: 'three arcs begin' });
hit(17.2, 'steel_hit', 'mid', {
  prio: PRIO.MAJOR, gain: 0.55, params: { flurry: [0, 0.11, 0.25], flurryAmp: [1, 0.72, 0.6] },
  note: 'sword and two daggers, three blocked arcs',
});
hit(18.4, 'water', 'S', { gain: 0.5, params: { vel: 0.6 }, note: 'lands on one foot' });
hit(20.3, 'body_hit', 'S', { prio: PRIO.MAJOR, gain: 1, note: 'knee and palm throw Sasuke 2.2 m' });
hit(20.3, 'steel_scrape', 'S', { dur: 1.1, prio: PRIO.MAJOR, params: { stone: true }, note: 'katana and sole brake on stone' });
hit(20.3, 'water', 'S', { gain: 0.7, params: { vel: 1.2 }, note: 'slide through the puddle' });
hit(22.3, 'breath', 'S', { gain: 0.65, params: { len: 0.65 }, note: 'distance 5 m again' });
hit(23.05, 'breath', 'J', { gain: 0.5, params: { len: 0.55 } });
hit(24.6, 'thunder', 'env', { params: { dist: 0.8, len: 3.2 }, note: 'after the intracloud flash at 23.80' });

// ============================================================================
// Act 2, 25-55 s: base abilities and shadows
// ============================================================================
hit(25.6, 'ruler_grip', 'J', { dur: 0.8, prio: PRIO.MAJOR, note: 'telekinesis: rocks hover after the hum' });
hit(26.45, 'air_swish', 'mid', { params: { heavy: true }, note: 'first rock flies' });
hit(28.0, 'rock_break', 'S', { prio: PRIO.MAJOR, params: { size: 0.6 }, note: 'Sasuke cuts the small rock' });
hit(30.8, 'shadow_open', 'igris', { dur: 0.8, prio: PRIO.MAJOR, note: 'Igris rises, blade last' });
lane(31.78, 32.08, 'pre_step_hush', 'ambience.duck', [[31.78, 1], [31.84, 0.3], [32.0, 0.3], [32.06, 1]],
  '0.2 s of relative silence before the heavy step');
hit(32.0, 'heavy_thud', 'igris', { prio: PRIO.MAJOR, loud: true, params: { armor: true }, note: 'Igris heavy step' });
hit(32.4, 'shadow_open', 'army', { dur: 0.5, gain: 0.5, note: '12 infantry rise' });
hit(34.2, 'air_swish', 'igris', { params: { heavy: true, len: 0.36 }, note: 'vertical strike' });
hit(35.4, 'steel_hit', 'mid', {
  prio: PRIO.MAJOR, loud: true, gain: 0.75, params: { freqMul: 0.7, tailMul: 1.35, stone: true },
  note: 'Igris parry: low ring, driven into the slab',
});
span(37.8, 40.6, 'chidori_loop', 'S', {
  params: {
    env: [[37.8, 0], [37.98, 0.75], [38.4, 1], [38.8, 1], [39.4, 0.85], [40.48, 0.8], [40.6, 0]],
    density: [[37.8, 14], [38.4, 22], [38.8, 22], [39.4, 17], [40.6, 14]],
    surge: 38.4,
  },
  note: 'Chidori Nagashi',
});
hit(41.8, 'ruler_grip', 'J', { dur: 0.6, note: 'holds Igris, lifts the third rock' });
hit(42.3, 'air_swish', 'mid', { params: { heavy: true }, note: 'rock blocks the view' });
hit(43.1, 'air_swish', 'igris', { params: { heavy: true }, note: 'Igris from the other side' });
hit(46.2, 'fireball_whoom', 'S', { prio: PRIO.MAJOR, loud: true, note: 'great fireball' });
hit(50.0, 'thunder', 'env', { params: { dist: 0.9, len: 4 }, note: 'distant thunder' });
hit(50.4, 'breath', 'J', { gain: 0.7, params: { len: 0.75 }, note: 'J weighs his mana' });
hit(53.2, 'eye_focus', 'env', { prio: PRIO.MINOR, params: { ems: true }, note: 'Eternal Mangekyo' });

// ============================================================================
// Act 3, 55-90 s: Beru, Susanoo ribs, the price of rebuilding
// ============================================================================
hit(55.8, 'shadow_open', 'beru', { dur: 0.45, prio: PRIO.MAJOR, note: 'Beru grows out of the shadow' });
hit(55.8, 'beru_roar', 'beru', { dur: 0.85, prio: PRIO.MAJOR, note: 'roar precedes the leap' });
hit(56.4, 'dash', 'beru', { prio: PRIO.MAJOR, params: { heavy: true }, note: '14 m leap' });
hit(56.85, 'air_swish', 'beru', { params: { heavy: true }, note: 'claw swipe' });
hit(57.0, 'rock_break', 'S', { prio: PRIO.MAJOR, loud: true, params: { size: 1.0 }, note: 'crater under the support' });
span(58.2, 90.0, 'susanoo_hum', 'susanoo', {
  params: { full: false, env: [[58.2, 0], [58.8, 1], [88.2, 1], [90.0, 0]] },
  note: 'ribs',
});
hit(60.2, 'shell_hit', 'susanoo', { prio: PRIO.MAJOR, gain: 0.7, params: { claw: true }, note: 'claw on the rib joint' });
hit(61.4, 'shell_hit', 'susanoo', { prio: PRIO.MAJOR, gain: 0.95, params: { claw: true }, note: 'edge pierces the gap' });
hit(62.2, 'shell_hit', 'susanoo', { gain: 0.6, note: 'ribs reinforced' });
span(63.4, 138.0, 'black_flame', 'env', {
  prio: 70,
  params: { env: [[63.4, 0], [63.6, 1.5], [64.4, 1], [100.8, 1], [104.0, 0.6], [135.2, 0.6], [136.3, 0.45], [138.0, 0]] },
  note: 'Amaterasu / Kagutsuchi, until the fire leaves frame',
});
hit(66.4, 'shadow_break', 'beru', { prio: PRIO.MAJOR, note: 'Beru shell #1 breaks, bass rupture' });
hit(67.6, 'shadow_open', 'beru', { dur: 0.6, prio: PRIO.MAJOR, note: 'rebuild #1 (36 frames)' });
hit(70.4, 'air_swish', 'beru', { params: { heavy: true }, note: 'Beru attacks from behind' });
hit(71.2, 'shadow_break', 'beru', { prio: PRIO.MAJOR, note: 'Beru shell #2 breaks' });
hit(71.8, 'shadow_open', 'beru', { dur: 0.9, prio: PRIO.MAJOR, note: 'rebuild #2 (54 frames)' });
hit(73.2, 'beru_roar', 'beru', { dur: 0.6, note: 'recalled from the fire' });
hit(75.4, 'genjutsu_in', 'env', { pre: 0.3, prio: PRIO.MAJOR, note: 'genjutsu impulse' });
lane(75.4, 78.12, 'genjutsu_lpf', 'ambience.lpf', [[75.4, 20000], [75.47, 1200, 'exp'], [78.0, 1200], [78.12, 20000, 'exp']],
  'environment bus low-pass 1.2 kHz, restored in 120 ms');
hit(76.9, 'air_swish', 'S', { params: { slash: true }, note: 'the real katana cut' });
hit(78.0, 'genjutsu_out', 'env', { prio: PRIO.MAJOR, note: 'bloodlust tears the illusion' });
hit(81.4, 'heavy_thud', 'beru', { note: 'Beru strikes the ground outside the ribs' });
hit(82.3, 'stone_grind', 'S', { dur: 1.6, note: 'slab tilts' });
hit(84.2, 'rock_break', 'S', { prio: PRIO.MAJOR, loud: true, gain: 0.9, params: { size: 1.4 }, note: 'deep basalt crack' });
hit(85.8, 'body_hit', 'J', { prio: PRIO.MAJOR, gain: 1, note: 'kick to the chest' });
hit(87.0, 'body_fall', 'S', { gain: 0.75, note: 'thrown onto separate slabs' });
hit(87.2, 'body_fall', 'J', { gain: 0.75 });
hit(88.2, 'breath', 'S', { gain: 0.7, params: { len: 0.7 }, note: 'ribs thin out' });
hit(90.4, 'breath', 'J', { gain: 0.75, params: { len: 0.8, strain: 0.5 }, note: 'J straightens his fingers' });

// ============================================================================
// Act 4, 90-130 s: peak forms
// ============================================================================
hit(94.0, 'eye_focus', 'env', { prio: PRIO.MINOR, params: { rinnegan: true }, note: 'Rinnegan opens' });
hit(95.4, 'dash', 'J', { gain: 0.7, note: 'Beru and J on two lines' });
hit(96.0, 'swap', 'S', { prio: PRIO.MAJOR, params: { f: 2400 }, note: 'swap click at the origin point' });
hit(96.04, 'swap', 'J', { prio: PRIO.MAJOR, params: { f: 1700 }, note: 'swap click at the chitin, 6 m behind J' });
hit(97.0, 'air_swish', 'S', { params: { slash: true }, note: 'the cut almost lands' });
hit(98.2, 'body_hit', 'S', { prio: PRIO.MAJOR, gain: 0.95, note: 'elbow and shoulder' });
span(100.8, 135.2, 'susanoo_hum', 'susanoo', {
  tail: 0.6,
  params: {
    full: true,
    env: [[100.8, 0], [101.4, 0.7], [101.6, 0.85], [102.5, 1.1], [104.2, 1.35], [104.8, 1.75], [106.0, 1.41],
      [125.0, 1.41], [132.1, 1.5], [132.6, 1.0], [135.2, 0.85]],
  },
  note: 'complete Susanoo: +3 dB, upper modes +6 dB, collapses at 135.20',
});
hit(103.2, 'shadow_open', 'army', { dur: 0.9, prio: PRIO.MAJOR, note: 'Tank, Iron and the remaining infantry' });
hit(104.2, 'rock_break', 'susanoo', { prio: PRIO.MAJOR, loud: true, gain: 0.85, params: { size: 1.5 }, note: 'Susanoo feet crush slabs' });
hit(104.8, 'air_swish', 'susanoo', { gain: 0.7, params: { huge: true, len: 0.9 }, note: 'wings open' });
hit(106.4, 'air_swish', 'susanoo', { prio: PRIO.MAJOR, loud: true, params: { huge: true, slash: true, len: 0.75 }, note: 'long diagonal cut, sharp high cut' });
hit(107.4, 'rock_break', 'army', { prio: PRIO.MAJOR, loud: true, gain: 0.8, params: { size: 2 }, note: 'debris wave, late stone rumble' });
hit(111.4, 'shell_hit', 'susanoo', { prio: PRIO.MAJOR, gain: 0.85, params: { claw: true }, note: 'Beru opens the damaged seam' });
hit(114.2, 'shell_hit', 'J', { prio: PRIO.MAJOR, gain: 0.9, loud: true, params: { palm: true }, note: 'back of the giant palm' });
span(117.6, 132.1, 'army_aura', 'army', {
  params: { env: [[117.6, 0], [118.6, 0.55], [124.0, 0.65], [125.2, 0.85], [127.2, 1.0], [130.0, 1.15], [131.9, 1.3], [132.06, 1.3], [132.1, 0]] },
  note: 'auras merge into one flow',
});
hit(119.4, 'rock_break', 'J', { prio: PRIO.MAJOR, params: { size: 1.2 }, note: 'edge collapse, 1.5 m crack' });
span(121.0, 130.0, 'kirin_charge', 'kirin', {
  tail: 0.06,
  params: {
    env: [[121.0, 0], [121.6, 0.25], [122.0, 0.45], [123.0, 0.55], [124.2, 0.65], [127.2, 0.8], [129.4, 0.9], [129.46, 0.45], [130.0, 0.45]],
    sweep: [[121.0, 60], [129.4, 120, 'exp'], [130.0, 120]],
    density: [[121, 3], [124, 2], [127, 1.2], [130, 0.8]],
  },
  note: 'Kirin guidance; last 0.6 s -6 dB',
});
lane(125.0, 130.03, 'aura_duck', 'magic.duck', [[125.0, 1], [125.4, 0.5], [129.98, 0.5], [130.03, 1]],
  'music/aura -6 dB: breath and metal stay audible');
hit(125.8, 'breath', 'J', { gain: 0.8, params: { len: 0.7, strain: 1 }, note: 'J bends under the pressure' });
hit(126.6, 'breath', 'S', { gain: 0.6, params: { len: 0.5, teeth: true }, note: 'Sasuke clenches his teeth' });
hit(127.2, 'steel_scrape', 'J', { dur: 0.6, gain: 0.55, params: { creak: true }, note: 'metal creak as the wedge accelerates' });

// ============================================================================
// Act 5, 130-160 s: collision, fall, last blows
// ============================================================================
hit(130.0, 'beru_roar', 'beru', { dur: 0.75, prio: PRIO.MAJOR, loud: true, note: 'Beru leads the wedge' });
hit(130.0, 'dash', 'J', { prio: PRIO.MAJOR, params: { heavy: true }, note: 'J and Beru launch' });
span(130.0, 132.1, 'kirin_descent', 'kirin', {
  params: {
    env: [[130.0, 0], [130.06, 0.9], [130.4, 0.5], [130.8, 0.45], [131.6, 0.7], [132.06, 1], [132.1, 0]],
    density: [[130, 30], [131, 40], [132.1, 70]],
  },
  note: 'stretched micro-moment of the discharge (s=0.03)',
});
hit(132.1, 'kirin_contact', 'mid', { prio: PRIO.CRITICAL, loud: true, params: { stage: 1, reducedTrim: 0.38 }, note: 'contact: electric crack, 50 ms' });
hit(132.4, 'kirin_contact', 'mid', { prio: PRIO.CRITICAL, loud: true, params: { stage: 2, reducedTrim: 0.38 }, note: 'thunder/bass front (F7944), 2.4 s tail' });
lane(132.38, 135.0, 'impact_duck', 'ambience.duck', [[132.38, 1], [132.45, 0.45], [133.4, 0.6], [135.0, 1]],
  'bed steps aside for the collision');
span(135.2, 141.2, 'collapse', 'env', {
  tail: 0.4,
  params: {
    env: [[135.2, 0], [135.45, 1], [136.3, 0.95], [137.2, 0.85], [138.0, 1], [139.0, 0.7], [140.2, 0.45], [141.2, 0.3]],
    density: [[135.2, 12], [138.0, 8], [139.5, 4], [141.2, 2]],
  },
  note: 'Susanoo and army fall apart, ground gives way',
});
hit(135.2, 'shadow_break', 'beru', { gain: 0.6, note: 'Beru loses form for good' });
hit(136.3, 'rock_break', 'mid', { prio: PRIO.MAJOR, loud: true, gain: 0.62, params: { size: 2 }, note: 'central crater' });
lane(138.4, 144.0, 'deafen', 'world.lpf',
  [[138.4, 20000], [138.55, 650, 'exp'], [139.2, 700], [141.2, 1500, 'exp'], [143.0, 4200, 'exp'], [144.0, 20000, 'exp']],
  'partially deafened: high cut, normal by 144.00');
lane(138.4, 144.0, 'deafen_foley', 'foley.lpf',
  [[138.4, 20000], [138.55, 2400, 'exp'], [141.2, 3200, 'exp'], [144.0, 20000, 'exp']],
  'lighter high cut on foley so breath reads');
hit(140.0, 'body_fall', 'S', { prio: PRIO.MAJOR, loud: true, params: { heavy: true }, note: 'heavy landing on the crater slope' });
hit(140.4, 'body_fall', 'J', { prio: PRIO.MAJOR, loud: true, params: { heavy: true } });
hit(141.2, 'weapon_drop', 'S', { params: { freqMul: 0.8 }, note: 'katana falls' });
hit(141.32, 'weapon_drop', 'J', { gain: 0.8, params: { freqMul: 1.15 }, note: 'dagger' });
hit(141.5, 'weapon_drop', 'J', { gain: 0.7, params: { freqMul: 1.22 }, note: 'second dagger' });
// final 18 s: rain, breath, stone under fingers, cloth/skin hits and water only
hit(143.0, 'gravel', 'S', { params: { len: 0.4 }, note: 'tries to rise, leg buckles' });
hit(143.1, 'cloth', 'S', { prio: PRIO.MINOR, gain: 0.7 });
hit(144.0, 'gravel', 'J', { params: { len: 0.35 }, note: 'pulls his hand out of the rubble' });
hit(145.2, 'gravel', 'S', { gain: 0.8, params: { len: 0.3 }, note: 'both rise on a palm' });
hit(145.35, 'gravel', 'J', { gain: 0.8, params: { len: 0.3 } });
span(146.2, SCENE_DURATION, 'water', 'env', {
  bus: 'ambience', tail: 0.8,
  params: {
    env: [[146.2, 0], [146.8, 0.35], [148.0, 0.4], [150.0, 0.8], [152.0, 1], [160.0, 1]],
    density: [[146.2, 2], [148.0, 3], [152.0, 7], [160.0, 8]],
  },
  note: 'water enters the lower bowl (separate from the rain)',
});
for (const [t, who, vel] of [[146.3, 'S', 0.7], [146.62, 'J', 0.6], [146.98, 'S', 0.8], [147.18, 'J', 0.55]]) {
  hit(t, 'water', who, { gain: 0.6, params: { vel }, note: 'uneven steps' });
}
hit(147.4, 'body_hit', 'J', { prio: PRIO.MAJOR, gain: 0.85, params: { soft: true }, note: 'short blow to the body (-5 dB)' });
hit(148.4, 'body_hit', 'S', { prio: PRIO.MAJOR, gain: 0.85, params: { soft: true }, note: 'palm/fist to the cheekbone' });
hit(149.2, 'cloth', 'S', { gain: 0.8, params: { len: 0.35 }, note: 'they cling to each other\'s clothes' });
hit(149.35, 'cloth', 'J', { gain: 0.8, params: { len: 0.3 } });
hit(150.4, 'water', 'J', { gain: 0.8, params: { vel: 1.3 }, note: 'foot slips during the throw' });
hit(150.45, 'cloth', 'J', { prio: PRIO.MINOR, gain: 0.6 });
hit(151.8, 'body_hit', 'J', { prio: PRIO.MAJOR, gain: 0.85, params: { soft: true }, note: 'under the ribs' });
hit(153.0, 'body_hit', 'S', { prio: PRIO.MAJOR, gain: 0.85, params: { soft: true }, note: 'elbow' });
hit(153.6, 'water', 'S', { gain: 0.5, params: { vel: 0.5 }, note: 'half a step apart' });
hit(156.4, 'water', 'S', { gain: 0.55, params: { vel: 0.6 }, note: 'last step of both' });
hit(156.55, 'water', 'J', { gain: 0.55, params: { vel: 0.6 } });
hit(157.2, 'body_hit', 'mid', { prio: PRIO.MAJOR, gain: 0.7, params: { soft: true, bass: 0.15 }, note: 'simultaneous blows, almost no bass' });
hit(157.85, 'body_fall', 'S', { gain: 0.5, params: { soft: true, wet: true }, note: 'knees give, bodies fall' });
hit(158.05, 'body_fall', 'J', { gain: 0.5, params: { soft: true, wet: true } });
hit(158.2, 'thunder', 'env', { params: { dist: 0.95, len: 3.0 }, note: 'long fading thunder' });

// ---- finale breaths: keyed (seeded once), irregular, never a runtime timer ----
(function finaleBreaths() {
  const forced = [
    [140.1, 'S', { len: 0.45, strain: 1 }, 0.85], [140.5, 'J', { len: 0.5, strain: 1 }, 0.85],
    [147.46, 'J', { len: 0.42, strain: 1 }, 0.8], [148.46, 'S', { len: 0.42, strain: 1 }, 0.8],
    [151.86, 'J', { len: 0.45, strain: 1 }, 0.75], [153.06, 'S', { len: 0.45, strain: 1 }, 0.75],
    [154.4, 'S', { len: 0.3, inhale: true, gasp: true }, 0.7], [155.62, 'J', { len: 0.6, strain: 0.6 }, 0.6],
    [157.26, 'S', { len: 0.5, strain: 0.7 }, 0.65], [157.32, 'J', { len: 0.55, strain: 0.7 }, 0.6],
  ];
  for (const [t, who, params, gain] of forced) hit(t, 'breath', who, { gain, params, note: 'keyed effort breath' });
  const r = rngFor('finale:breath');
  const busy = forced.map((f) => f[0]).concat([147.4, 148.4, 150.4, 151.8, 153.0, 157.2]);
  for (const [who, start] of [['S', 143.0], ['J', 143.52]]) {
    let t = start;
    while (t < 159.75) {
      const prog = (t - 143) / 17;
      const lying = t > 158.2;
      if (!busy.some((b) => Math.abs(b - t) < 0.38)) {
        const len = lying ? 0.7 + 0.2 * r() : 0.4 + 0.4 * r();
        const gain = (0.8 - 0.38 * prog) * (0.82 + 0.3 * r()) * (lying ? 0.45 : 1);
        if (!lying && t > start + 0.5 && r() < 0.32) {
          hit(t - 0.34, 'breath', who, { prio: PRIO.MINOR, gain: gain * 0.55, params: { len: 0.28, inhale: true } });
        }
        hit(t, 'breath', who, { gain, params: { len, strain: lying ? 0 : 0.35 * (1 - prog) } });
      }
      t += lying ? 1.5 + 0.6 * r() : 0.85 + 0.6 * prog + 0.5 * r();
    }
  }
})();

// ---- distant thunder grains of the storm (background, droppable) ----
(function thunderGrains() {
  const r = rngFor('storm:thunder');
  const avoid = [[0, 6], [21, 26], [29.5, 33.4], [37.4, 41], [45.8, 48.2], [49, 52], [55.4, 58.6],
    [74.6, 79.2], [100.4, 108.6], [117, 160]];
  const majors = cues.filter((c) => c.kind === 'oneshot' && c.prio >= PRIO.MAJOR).map((c) => c.t);
  let t = 9 + 3 * r();
  while (t < 117) {
    const tt = r2(t);
    if (!avoid.some(([a, b]) => tt >= a && tt <= b) && !majors.some((m) => Math.abs(m - tt) < 1.4)) {
      hit(tt, 'thunder', 'env', { prio: PRIO.BACKGROUND, gain: 0.5 + 0.35 * r(), params: { dist: 0.8 + 0.2 * r(), len: 2.6 + 1.8 * r() }, note: 'distant storm grain' });
    }
    t += 8 + 9 * r();
  }
})();

// ---- storm automation (scene time, seeded) ----
(function stormKeys() {
  const storm = cues.find((c) => c.sound === 'storm');
  const env = [[0, 0], [1.2, 1], [88.6, 1], [89.4, 1.3], [90.8, 1], [120, 1], [125, 0.9], [130, 0.85],
    [142, 0.95], [146, 1.5], [157.5, 1.55], [160, 0.45]];
  const r = rngFor('storm:waves');
  const wavesG = [[0, 0.5]], wavesF = [[0, 360]];
  for (let t = 0; t < SCENE_DURATION;) {
    const period = 6.5 + 5 * r();
    const crest = r2(t + period * 0.42), trough = r2(t + period);
    wavesG.push([crest, 0.8 + 0.35 * r()], [trough, 0.4 + 0.15 * r()]);
    wavesF.push([crest, 520 + 220 * r(), 'exp'], [trough, 320 + 60 * r(), 'exp']);
    t = trough;
  }
  const g = rngFor('storm:gusts');
  const gustG = [[0, 0.5]], gustF = [[0, 600]], gustP = [[0, 0]];
  for (let t = 0; t < SCENE_DURATION;) {
    t = r2(t + 2.2 + 4 * g());
    gustG.push([t, 0.3 + 0.7 * g() * g()]);
    gustF.push([t, 380 + 700 * g(), 'exp']);
    gustP.push([t, (g() * 2 - 1) * 0.45]);
  }
  storm.params = { env, wavesG, wavesF, gustG, gustF, gustP };
})();

cues.sort((a, b) => a.t - b.t || (a.id < b.id ? -1 : 1));
for (const c of cues) {
  if (c.params) Object.freeze(c.params);
  if (c.keys) Object.freeze(c.keys);
  Object.freeze(c);
}

export const AUDIO_CUES = Object.freeze(cues);
