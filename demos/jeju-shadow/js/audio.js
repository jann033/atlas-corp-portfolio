// AudioDirector: Web Audio sound director for the 160 s Jeju shadow fight.
// Everything is synthesized (oscillators, filtered noise, resonators); no files, no libraries.
//
// Graph: voice sources -> filters/shapers -> local env gains -> voice.out (level/kill)
//        -> StereoPanner -> bus (combat | magic | ambience | foley) -> master compressor
//        -> soft limiter (WaveShaper) -> master gain -> destination.
// Timing: audioWhen = anchorAudio + (sceneT - anchorScene) / rate, scheduled with a
//         25 ms timer and a 0.10 s look-ahead on the audio clock.
import { AUDIO_CUES as CUE_TABLE, SCENE_DURATION, PRIO, rngFor } from './audio-cues.js';

export const AUDIO_CUES = CUE_TABLE;

const LOOKAHEAD = 0.1;
const TICK_MS = 25;
const START_LEAD = 0.05;    // first scheduled sample after a sync, so nothing starts in the past
const KILL_FADE = 0.015;
const END_FADE = 1.0;      // natural end of the film: let rain/thunder release instead of cutting
const LATE_DROP = 0.08;     // a missed one-shot later than this is dropped (never a burst of late sounds)
const PAN_LIMIT = 0.85;
const MAX_PRE = 0.5;
const REDUCED_TRIM = 0.5;   // -6 dB in, about -4 dB out of the compressor on the loudest impacts
const COMP_TRIM = 0.56;     // -5 dB, cancels the compressor's make-up gain
const VOICE_LIMITS = {
  desktop: { combat: 12, magic: 9, ambience: 5, foley: 6 },  // 32
  mobile: { combat: 7, magic: 6, ambience: 3, foley: 4 },    // 20
};

// Base voice level per sound (linear, before cue.gain), calibrated with K-weighted offline
// renders: contacts about -13 LUFS over 50 ms, storm bed about -31 LUFS, collision loudest.
const LEVEL = {
  steel_hit: 4.8, air_swish: 2.1, steel_scrape: 1.37, body_hit: 1.38, dash: 1.9, eye_focus: 0.57,
  ruler_grip: 0.45, rock_break: 1.03, shadow_open: 0.47, fireball_whoom: 0.4, beru_roar: 0.83,
  genjutsu_in: 0.59, genjutsu_out: 1.2, swap: 9.6, kirin_contact: 1.26, water: 2.1, breath: 0.72,
  thunder: 0.28, heavy_thud: 1.0, shell_hit: 0.74, shadow_break: 0.69, body_fall: 0.93,
  weapon_drop: 6.8, gravel: 2.5, cloth: 1.47, stone_grind: 0.44, stealth_fade: 1.34,
  storm: 0.069, chidori_loop: 1.06, black_flame: 0.2, susanoo_hum: 0.14, kirin_charge: 0.3,
  army_aura: 0.23, kirin_descent: 0.38, collapse: 0.5, water_layer: 0.44,
};

// ---------------------------------------------------------------------------
// small utilities
// ---------------------------------------------------------------------------
const fin = (x, d = 0) => (Number.isFinite(x) ? x : d);
const clamp = (x, a, b) => Math.min(b, Math.max(a, x));
const nowMs = () => (typeof performance !== 'undefined' ? performance.now() : Date.now());
const defaultPan = (cue) => cue.pan ?? 0;

function keyValueAt(keys, s) {
  if (!keys || !keys.length) return 0;
  if (s <= keys[0][0]) return keys[0][1];
  for (let i = 1; i < keys.length; i++) {
    const k1 = keys[i];
    if (s <= k1[0]) {
      const k0 = keys[i - 1];
      const u = k1[0] > k0[0] ? (s - k0[0]) / (k1[0] - k0[0]) : 1;
      if (k1[2] === 'exp' && k0[1] > 0 && k1[1] > 0) return k0[1] * Math.pow(k1[1] / k0[1], u);
      return k0[1] + (k1[1] - k0[1]) * u;
    }
  }
  return keys[keys.length - 1][1];
}

function setAt(p, v, t) { p.setValueAtTime(fin(v), Math.max(0, fin(t))); }
function linTo(p, v, t) { p.linearRampToValueAtTime(fin(v), Math.max(0, fin(t))); }
function expTo(p, v, t) { p.exponentialRampToValueAtTime(Math.max(1e-4, fin(v, 1e-4)), Math.max(0, fin(t))); }
function hold(p, t) {
  t = Math.max(0, fin(t));
  if (typeof p.cancelAndHoldAtTime === 'function') {
    try { p.cancelAndHoldAtTime(t); return; } catch (e) { /* fall through */ }
  }
  const v = fin(p.value, 0);
  p.cancelScheduledValues(t);
  p.setValueAtTime(v, t);
}
// attack/decay envelope: 0 -> peak (linear) -> peak*floor (exponential) -> 0
function adEnv(p, t, att, peak, dec, floor = 0.001) {
  peak = Math.max(1e-4, fin(peak, 1e-4));
  att = Math.max(0.0005, fin(att, 0.002));
  dec = Math.max(0.004, fin(dec, 0.1));
  p.setValueAtTime(0, t);
  p.linearRampToValueAtTime(peak, t + att);
  p.exponentialRampToValueAtTime(Math.max(1e-6, peak * floor), t + att + dec);
  p.linearRampToValueAtTime(0, t + att + dec + 0.004);
  return t + att + dec + 0.004;
}
// schedule scene-time keys onto a param (stretched by the current rate)
function automate(p, keys, L, scale = 1, expo = false) {
  const v0 = keyValueAt(keys, L.s0) * scale;
  setAt(p, expo ? Math.max(1e-4, v0) : v0, L.start);
  for (const k of keys) {
    if (k[0] <= L.s0 + 1e-6) continue;
    const at = L.map(k[0]);
    if (expo || k[2] === 'exp') expTo(p, k[1] * scale, at); else linTo(p, k[1] * scale, at);
  }
}

const CURVES = {};
function satCurve(drive) {
  const key = 'sat' + drive;
  if (CURVES[key]) return CURVES[key];
  const n = 2048, c = new Float32Array(n), d = Math.tanh(drive);
  for (let i = 0; i < n; i++) { const x = (i / (n - 1)) * 2 - 1; c[i] = Math.tanh(drive * x) / d; }
  return (CURVES[key] = c);
}
// Unity gain below 0.7, smooth knee to +-1. Fed with a 0.5 pre-gain so the input range is +-2.
function limiterCurve() {
  if (CURVES.lim) return CURVES.lim;
  const n = 4096, c = new Float32Array(n), T = 0.7;
  for (let i = 0; i < n; i++) {
    const x = ((i / (n - 1)) * 2 - 1) * 2, ax = Math.abs(x);
    const y = ax <= T ? ax : T + (1 - T) * Math.tanh((ax - T) / (1 - T));
    c[i] = Math.sign(x) * y;
  }
  return (CURVES.lim = c);
}

// ---------------------------------------------------------------------------
// noise buffers (deterministic; built once per context)
// ---------------------------------------------------------------------------
function normalizeLoop(d, fadeN, rms) {
  // equal-power seam crossfade so a looped buffer has no click at the loop point
  const n = d.length - fadeN;
  const out = new Float32Array(n);
  for (let i = 0; i < n; i++) out[i] = d[i];
  for (let i = 0; i < fadeN; i++) {
    const x = i / fadeN;
    out[i] = d[i] * Math.sqrt(x) + d[n + i] * Math.sqrt(1 - x);
  }
  let mean = 0;
  for (let i = 0; i < n; i++) mean += out[i];
  mean /= n;
  let acc = 0;
  for (let i = 0; i < n; i++) { out[i] -= mean; acc += out[i] * out[i]; }
  const k = rms / Math.sqrt(acc / n || 1);
  for (let i = 0; i < n; i++) out[i] = clamp(out[i] * k, -1, 1);
  return out;
}
function buildNoise(ctx) {
  const sr = ctx.sampleRate, fadeN = Math.floor(sr * 0.05);
  const n = Math.floor(sr * 5) + fadeN;
  const r = rngFor('noise:v1');
  const white = new Float32Array(n), pink = new Float32Array(n), brown = new Float32Array(n);
  let b0 = 0, b1 = 0, b2 = 0, b3 = 0, b4 = 0, b5 = 0, b6 = 0, br = 0;
  for (let i = 0; i < n; i++) {
    const w = r() * 2 - 1;
    white[i] = w;
    b0 = 0.99886 * b0 + w * 0.0555179; b1 = 0.99332 * b1 + w * 0.0750759;
    b2 = 0.969 * b2 + w * 0.153852; b3 = 0.8665 * b3 + w * 0.3104856;
    b4 = 0.55 * b4 + w * 0.5329522; b5 = -0.7616 * b5 - w * 0.016898;
    pink[i] = b0 + b1 + b2 + b3 + b4 + b5 + b6 + w * 0.5362; b6 = w * 0.115926;
    br = (br + 0.02 * w) / 1.02; brown[i] = br;
  }
  const mk = (data) => {
    const d = normalizeLoop(data, fadeN, 0.35);
    const b = ctx.createBuffer(1, d.length, sr);
    b.getChannelData(0).set(d);
    return b;
  };
  return { white: mk(white), pink: mk(pink), brown: mk(brown), rain: buildRain(ctx, sr) };
}
// Stereo rain texture: hiss + thousands of tiny droplet ticks, width 0.7.
function buildRain(ctx, sr) {
  const secs = 7, fadeN = Math.floor(sr * 0.05), n = Math.floor(sr * secs) + fadeN;
  const r = rngFor('noise:rain');
  const ch = [new Float32Array(n), new Float32Array(n)];
  const aLP = Math.exp((-2 * Math.PI * 6500) / sr), aHP = Math.exp((-2 * Math.PI * 350) / sr);
  for (let c = 0; c < 2; c++) {
    const d = ch[c];
    let lp = 0, hpIn = 0, hp = 0;
    for (let i = 0; i < n; i++) {
      const w = r() * 2 - 1;
      lp = (1 - aLP) * w + aLP * lp;
      hp = aHP * (hp + lp - hpIn); hpIn = lp;
      d[i] = hp * 0.55;
    }
    const drops = Math.floor(secs * 1100);
    for (let k = 0; k < drops; k++) {
      const p = Math.floor(r() * (n - 1));
      const amp = 0.06 + 0.55 * Math.pow(r(), 4);
      const tau = sr * (0.0002 + 0.0012 * r());
      const len = Math.min(n - p, Math.floor(tau * 6));
      for (let j = 0; j < len; j++) d[p + j] += amp * (r() * 2 - 1) * Math.exp(-j / tau);
      if (r() < 0.1) {
        const f = 900 + 2600 * r(), l2 = Math.min(n - p, Math.floor(sr * 0.006));
        for (let j = 0; j < l2; j++) {
          d[p + j] += amp * 0.5 * Math.sin((2 * Math.PI * f * (1 + (0.5 * j) / l2) * j) / sr) * Math.exp((-3 * j) / l2);
        }
      }
    }
  }
  const a = (1 + 0.7) / 2, b = (1 - 0.7) / 2;
  const L = new Float32Array(n), R = new Float32Array(n);
  for (let i = 0; i < n; i++) { L[i] = a * ch[0][i] + b * ch[1][i]; R[i] = b * ch[0][i] + a * ch[1][i]; }
  const dl = normalizeLoop(L, fadeN, 0.3), dr = normalizeLoop(R, fadeN, 0.3);
  const buf = ctx.createBuffer(2, dl.length, sr);
  buf.getChannelData(0).set(dl);
  buf.getChannelData(1).set(dr);
  return buf;
}

// ---------------------------------------------------------------------------
// node helpers. `v` is a voice context (one-shot) or layer context; `own` collects
// nodes of a grain so they are disconnected when that grain ends.
// ---------------------------------------------------------------------------
const clampF = (v, f) => clamp(fin(f, 1000), 1, v.ctx.sampleRate * 0.49);
function reg(v, node, own) { if (own) own.push(node); else v.voice.track(node); return node; }
function gainN(v, val = 1, own) { const g = v.ctx.createGain(); g.gain.value = fin(val, 0); return reg(v, g, own); }
function filt(v, type, f, Q, own) {
  const b = v.ctx.createBiquadFilter();
  b.type = type;
  b.frequency.value = clampF(v, f);
  b.Q.value = fin(Q, type === 'lowpass' || type === 'highpass' ? -3 : 1);
  return reg(v, b, own);
}
function shaperN(v, curve, own) { const w = v.ctx.createWaveShaper(); w.curve = curve; return reg(v, w, own); }
function osc(v, type, f, t0, t1, own) {
  const o = v.ctx.createOscillator();
  o.type = type;
  o.frequency.value = clampF(v, f);
  v.voice.play(o, t0, t1, -1, own);
  return o;
}
function noise(v, kind, t0, t1, own, offset) {
  const s = v.ctx.createBufferSource();
  s.buffer = v.noise[kind] || v.noise.white;
  s.loop = true;
  const off = offset != null ? offset % (s.buffer.duration * 0.98) : v.rng() * s.buffer.duration * 0.95;
  v.voice.play(s, t0, t1, off, own);
  return s;
}
// enveloped noise burst through an optional filter (with optional sweep)
function burst(v, dest, t, o) {
  const att = Math.max(fin(o.att, 0.002), v.soft ? 0.004 : 0);
  const dec = fin(o.dec, 0.05);
  const end = t + att + dec + 0.012;
  let node = noise(v, o.kind || 'white', t, end, o.own);
  if (o.type) {
    const f = filt(v, o.type, o.f, o.Q, o.own);
    if (o.f1) { setAt(f.frequency, clampF(v, o.f), t); expTo(f.frequency, clampF(v, o.f1), t + fin(o.sweep, att + dec)); }
    node.connect(f); node = f;
  }
  const g = gainN(v, 0, o.own);
  adEnv(g.gain, t, att, o.amp, dec, o.floor);
  node.connect(g); g.connect(dest);
  return end;
}
// enveloped oscillator with optional pitch sweep and saturation
function tone(v, dest, t, o) {
  const att = Math.max(fin(o.att, 0.002), v.soft ? 0.004 : 0);
  const dec = fin(o.dec, 0.2);
  const end = t + att + dec + 0.012;
  const os = osc(v, o.type || 'sine', o.f, t, end, o.own);
  if (o.f1) { setAt(os.frequency, clampF(v, o.f), t); expTo(os.frequency, clampF(v, o.f1), t + fin(o.sweep, att + dec)); }
  const g = gainN(v, 0, o.own);
  adEnv(g.gain, t, att, o.amp, dec, o.floor);
  os.connect(g);
  if (o.drive) { const sh = shaperN(v, satCurve(o.drive), o.own); g.connect(sh); sh.connect(dest); } else g.connect(dest);
  return end;
}
function gravelGrains(v, dest, t, len, count, amp, fLo = 1500, fHi = 4200) {
  let end = t;
  for (let i = 0; i < count; i++) {
    const gt = t + len * Math.pow(v.rng(), 1.2);
    end = Math.max(end, burst(v, dest, gt, {
      kind: 'brown', type: 'bandpass', f: fLo + (fHi - fLo) * v.rng(), Q: 1.5,
      att: 0.001, dec: 0.005 + 0.016 * v.rng(), amp: amp * (0.3 + 0.7 * v.rng()),
    }));
  }
  return end;
}
function splash(v, dest, t, vel) {
  vel = clamp(fin(vel, 1), 0.2, 2);
  const S = v.S;
  let end = burst(v, dest, t, { kind: 'white', type: 'bandpass', f: 800, Q: 0.8, att: 0.003, dec: 0.06 + 0.07 * vel, amp: 0.45 * vel });
  burst(v, dest, t + 0.004, { kind: 'white', type: 'bandpass', f: 1900, Q: 1.1, att: 0.002, dec: 0.05 + 0.05 * vel, amp: 0.35 * vel });
  const n = 5 + Math.round(vel * 6);
  const spread = (0.04 + 0.1 * vel) * S;
  for (let i = 0; i < n; i++) {
    const gt = t + 0.006 + spread * Math.pow(v.rng(), 1.3);
    const f0 = 600 + 1200 * v.rng();
    end = Math.max(end, tone(v, dest, gt, { f: f0, f1: f0 * (1.5 + 0.5 * v.rng()), sweep: 0.008 + 0.012 * v.rng(), att: 0.0006, dec: 0.012 + 0.012 * v.rng(), amp: (0.12 + 0.22 * v.rng()) * vel }));
    burst(v, dest, gt, { kind: 'white', type: 'bandpass', f: 2400, Q: 1.2, att: 0.0006, dec: 0.008, amp: 0.15 * vel });
  }
  return end;
}

// ---------------------------------------------------------------------------
// one-shot synths: (v) => end time on the audio clock
// v = { ctx, voice, dest, panner, cue, p, t0, rate, S, rng, noise, soft, now, pressure }
// One-shots keep pitch at any rate; only lengths that follow the picture use S = 1/rate.
// ---------------------------------------------------------------------------
const STEEL_MODES = [1700, 2830, 4610, 6270, 8130];
const STEEL_AMPS = [1.0, 0.72, 0.5, 0.36, 0.26];
const STEEL_TAILS = [0.45, 0.36, 0.28, 0.2, 0.15];
const SYN = {};

SYN.steel_hit = (v) => {
  const p = v.p;
  const hits = p.flurry || [0], amps = p.flurryAmp || [1];
  let end = v.t0;
  hits.forEach((off, k) => {
    const t = v.t0 + off * v.S, a0 = amps[k] ?? 0.7;
    const fm = fin(p.freqMul, 1) * (1 + (v.rng() * 2 - 1) * 0.03);   // seed variation +-3 %
    const tm = fin(p.tailMul, 1);
    for (let i = 0; i < 5; i++) {
      const f = STEEL_MODES[i] * fm * (1 + (v.rng() * 2 - 1) * 0.006);
      const dec = STEEL_TAILS[i] * tm * (0.85 + 0.3 * v.rng());
      const a = STEEL_AMPS[i] * a0 * 0.12;
      end = Math.max(end, tone(v, v.dest, t, { f, att: 0.001, dec, amp: a }));
      // near-degenerate partner partial: the beating gives the ring its shimmer
      tone(v, v.dest, t, { f: f * (1.0025 + 0.004 * v.rng()), att: 0.001, dec: dec * 0.8, amp: a * 0.5 });
    }
    burst(v, v.dest, t, { kind: 'white', type: 'highpass', f: 2600, Q: -3, att: 0.0005, dec: 0.014, amp: a0 * (v.soft ? 0.18 : 0.42) });
    burst(v, v.dest, t, { kind: 'pink', type: 'bandpass', f: 900, Q: 1, att: 0.001, dec: 0.03, amp: a0 * 0.3 });
  });
  if (p.stone) {
    end = Math.max(end, tone(v, v.dest, v.t0, { f: 110, f1: 42, sweep: 0.12, att: 0.002, dec: 0.38, amp: 0.25, drive: 2.2 }));
    burst(v, v.dest, v.t0 + 0.004, { kind: 'brown', type: 'lowpass', f: 650, att: 0.002, dec: 0.22, amp: 0.32 });
    gravelGrains(v, v.dest, v.t0 + 0.01, 0.18 * v.S, 8, 0.15);
  }
  return end;
};

SYN.air_swish = (v) => {
  const p = v.p, t = v.t0, heavy = !!p.heavy, huge = !!p.huge;
  const len = fin(p.len, huge ? 0.8 : heavy ? 0.3 : 0.1 + 0.08 * v.rng());
  const att = huge ? 0.12 : heavy ? 0.03 : 0.008;
  const f0 = huge ? 2200 : heavy ? 1100 : 1800, f1 = huge ? 170 : heavy ? 240 : 450;
  const end = t + att + len + 0.03;
  const am = gainN(v, 1);
  const lfo = osc(v, 'sine', 18 + 14 * v.rng(), t, end);
  const depth = gainN(v, 0.22);
  lfo.connect(depth); depth.connect(am.gain);
  am.connect(v.dest);
  const vs = heavy || huge ? 0.5 : 1;
  burst(v, am, t, { kind: heavy || huge ? 'pink' : 'white', type: 'bandpass', f: f0, f1, Q: 0.8, att, dec: len, amp: vs, floor: 0.003 });
  if (heavy || huge) burst(v, am, t, { kind: 'brown', type: 'lowpass', f: huge ? 380 : 300, att: att * 1.2, dec: len * 1.1, amp: (huge ? 1.1 : 0.8) * vs });
  if (p.slash) burst(v, v.dest, t + att * 0.5, { kind: 'white', type: 'bandpass', f: 6500, f1: 1400, Q: 1.6, att: 0.004, dec: huge ? 0.22 : 0.12, amp: (huge ? 0.9 : 0.6) * vs });
  if (p.sweep && v.panner && v.panner.pan) {
    const p0 = v.panner.pan.value, p1 = clamp(p0 + p.sweep, -PAN_LIMIT, PAN_LIMIT);
    setAt(v.panner.pan, p0, t); linTo(v.panner.pan, p1, t + att + len);
  }
  return end;
};

SYN.steel_scrape = (v) => {
  const p = v.p, t = v.t0, r = v.rng;
  const len = Math.max(0.08, fin(v.cue.dur, 0.25) * v.S);     // follows the slide on screen
  const end = t + len + 0.08;
  const m = gainN(v, 0);
  m.connect(v.dest);
  m.gain.setValueAtTime(0, t);
  linTo(m.gain, 1, t + 0.01);
  for (let k = t + 0.01; k < t + len - 0.04;) {
    k += 0.03 + 0.045 * r();
    linTo(m.gain, 0.5 + 0.5 * r(), Math.min(k, t + len - 0.03));
  }
  linTo(m.gain, 0, t + len + 0.06);
  const fc = p.creak ? 1700 : 2200 * (1 + 0.03 * (r() * 2 - 1));
  const n = noise(v, 'white', t, end);
  const bp = filt(v, 'bandpass', fc, p.creak ? 9 : p.stone ? 2.5 : 5);
  const ng = gainN(v, p.creak ? 1.4 : p.stone ? 0.55 : 0.9);
  n.connect(bp); bp.connect(ng); ng.connect(m);
  const peaks = Math.round(len * (p.stone ? 5 : 9)) + 1;
  for (let i = 0; i < peaks; i++) {
    tone(v, m, t + 0.01 + r() * Math.max(0.01, len - 0.03), { f: 3000 + 4000 * r(), att: 0.002, dec: 0.04 + 0.08 * r(), amp: p.creak ? 0.06 : 0.16 });
  }
  if (p.stone) {
    const s = noise(v, 'brown', t, end);
    const sb = filt(v, 'bandpass', 900, 1);
    const sg = gainN(v, 0.8);
    s.connect(sb); sb.connect(sg); sg.connect(m);
    gravelGrains(v, m, t, len, Math.round(len * 22), 0.42, 900, 3500);
  }
  return end;
};

SYN.body_hit = (v) => {
  const p = v.p, t = v.t0, soft = !!p.soft;
  const bass = fin(p.bass, soft ? 0.45 : 1);
  let end = tone(v, v.dest, t, { f: 120, f1: 55, sweep: 0.09, att: 0.002, dec: 0.17, amp: 0.8 * bass, drive: 2.5 });
  end = Math.max(end, burst(v, v.dest, t, { kind: 'pink', type: 'lowpass', f: 700, att: 0.002, dec: 0.1, amp: soft ? 0.7 : 1.0 }));
  burst(v, v.dest, t, { kind: 'white', type: 'bandpass', f: soft ? 1800 : 2600, Q: 1.2, att: 0.001, dec: soft ? 0.045 : 0.025, amp: soft ? 0.5 : 0.3 });
  if (soft) burst(v, v.dest, t + 0.008, { kind: 'pink', type: 'bandpass', f: 3200, Q: 0.7, att: 0.008, dec: 0.09, amp: 0.25 });
  return end;
};

SYN.dash = (v) => {
  const p = v.p, t = v.t0, heavy = !!p.heavy;
  const len = heavy ? 0.28 : 0.15 + 0.08 * v.rng();
  let end = burst(v, v.dest, t, { kind: 'white', type: 'bandpass', f: 3000, f1: 500, Q: 1.1, att: 0.012, dec: len, amp: 0.9, floor: 0.003 });
  burst(v, v.dest, t, { kind: 'white', type: 'highpass', f: 4500, att: 0.002, dec: 0.035, amp: 0.45 });
  if (heavy) {
    end = Math.max(end, burst(v, v.dest, t, { kind: 'brown', type: 'lowpass', f: 260, att: 0.02, dec: 0.3, amp: 0.4 }));
    tone(v, v.dest, t, { f: 75, f1: 40, sweep: 0.15, att: 0.01, dec: 0.25, amp: 0.2, drive: 2 });
  }
  return end;
};

SYN.eye_focus = (v) => {
  const p = v.p, t = v.t0, k = p.rinnegan ? 0.667 : 1;
  let end = t;
  for (const [f, a] of [[780 * k, 1], [1170 * k, 0.7]]) {
    end = Math.max(end, tone(v, v.dest, t, { f, f1: f * 0.93, sweep: 0.12, att: 0.006, dec: 0.11, amp: 0.5 * a }));
  }
  if (p.ems || p.rinnegan) {
    end = Math.max(end, tone(v, v.dest, t, { f: 260 * k, f1: 240 * k, att: 0.02, dec: 0.3, amp: 0.25 }));
    burst(v, v.dest, t, { kind: 'white', type: 'bandpass', f: 3000, Q: 3, att: 0.01, dec: 0.2, amp: 0.12 });
  }
  return end;
};

SYN.ruler_grip = (v) => {
  const t = v.t0, S = v.S;
  const att = 0.25 * S, holdT = fin(v.cue.dur, 0.8) * S, rel = 0.4 * S;
  const tr = t + att + holdT, end = tr + rel + 0.02;
  const m = gainN(v, 0);
  m.gain.setValueAtTime(0, t);
  linTo(m.gain, 1, t + att);
  setAt(m.gain, 1, tr);
  expTo(m.gain, 0.001, tr + rel);
  const puls = gainN(v, 0.75);
  const lfo = osc(v, 'sine', 6 * v.rate, t, end);
  const depth = gainN(v, 0.3);
  lfo.connect(depth); depth.connect(puls.gain);
  m.connect(puls); puls.connect(v.dest);
  const tri = osc(v, 'triangle', 70, t, end);
  setAt(tri.frequency, 70, t); linTo(tri.frequency, 78, tr);
  const tg = gainN(v, 0.6); tri.connect(tg); tg.connect(m);
  const tri2 = osc(v, 'triangle', 140, t, end);
  setAt(tri2.frequency, 140, t); linTo(tri2.frequency, 156, tr);
  const tg2 = gainN(v, 0.14); tri2.connect(tg2); tg2.connect(m);
  const n = noise(v, 'pink', t, end);
  const bp = filt(v, 'bandpass', 320, 1.2);
  const ng = gainN(v, 1.6);
  n.connect(bp); bp.connect(ng); ng.connect(m);
  return end;
};

SYN.rock_break = (v) => {
  const p = v.p, t = v.t0, r = v.rng, size = fin(p.size, 1);
  let n = clamp(Math.round(8 + size * 3.5 + r() * 2), 8, 16);
  if (v.pressure > 0.8) n = Math.max(4, Math.round(n * 0.5));        // drop far fragments first
  const spread = (0.06 + 0.22 * size) * v.S;
  let end = burst(v, v.dest, t, { kind: 'white', type: 'bandpass', f: 1800, Q: 0.6, att: 0.0005, dec: 0.02, amp: 1.1 });  // dry first crack
  burst(v, v.dest, t, { kind: 'brown', type: 'highpass', f: 150, att: 0.001, dec: 0.05, amp: 1.0 });
  for (let i = 1; i < n; i++) {
    const gt = t + 0.008 + spread * Math.pow(r(), 1.5);
    const fall = 1 - 0.5 * (gt - t) / (spread + 0.01);
    end = Math.max(end, burst(v, v.dest, gt, {
      kind: 'brown', type: 'bandpass', f: (350 + 2400 * r()) / (0.7 + 0.3 * size), Q: 1.4,
      att: 0.001, dec: 0.025 + 0.065 * r(), amp: 1.5 * (0.35 + 0.5 * r()) * fall,
    }));
  }
  const tail = clamp(0.5 + 0.65 * size, 0.5, 1.8);
  const weight = 0.75 + 0.2 * size;
  end = Math.max(end, tone(v, v.dest, t, { f: 110 * (1 + 0.05 * (r() * 2 - 1)), f1: 52, sweep: 0.15, att: 0.002, dec: tail * 0.5, amp: 0.8 * weight, drive: 2 }));
  // resonators 110 / 240 Hz excited by brown noise, low tail 0.5-1.8 s
  burst(v, v.dest, t + 0.005, { kind: 'brown', type: 'bandpass', f: 110 * (1 + 0.04 * (r() * 2 - 1)), Q: 4, att: 0.008, dec: tail, amp: 2.2 * weight });
  burst(v, v.dest, t + 0.005, { kind: 'brown', type: 'bandpass', f: 240 * (1 + 0.04 * (r() * 2 - 1)), Q: 5, att: 0.006, dec: tail * 0.6, amp: 1.6 * weight });
  if (size >= 1.4) {
    // rolling, lumpy stone rumble that arrives late
    const dl = 0.06 * v.S;
    const s = noise(v, 'brown', t + dl, t + dl + tail * 1.2 + 0.05);
    const lp = filt(v, 'lowpass', 240);
    const g = gainN(v, 0);
    g.gain.setValueAtTime(0, t + dl);
    let k = t + dl;
    const stop = t + dl + tail * 1.2;
    while (k < stop - 0.1) {
      k += 0.08 + 0.18 * r();
      const prog = (k - t - dl) / (tail * 1.2);
      linTo(g.gain, weight * 1.4 * Math.pow(Math.max(0, 1 - prog), 1.4) * (0.45 + 0.55 * r()), Math.min(k, stop - 0.05));
    }
    linTo(g.gain, 0, stop);
    s.connect(lp); lp.connect(g); g.connect(v.dest);
    end = Math.max(end, stop + 0.05);
  }
  return Math.max(end, t + spread + tail);
};

SYN.shadow_open = (v) => {
  const t = v.t0, dur = Math.max(0.2, fin(v.cue.dur, 0.6) * v.S), tA = t + dur;
  // reversed noise envelope: exponential swell that snaps off at the moment of assembly
  const n = noise(v, 'pink', t, tA + 0.05);
  const bp = filt(v, 'bandpass', 350, 0.9);
  setAt(bp.frequency, 350, t); expTo(bp.frequency, 1600, tA);
  const g = gainN(v, 0);
  setAt(g.gain, 0.0008, t); expTo(g.gain, 0.9, tA); linTo(g.gain, 0, tA + 0.03);
  n.connect(bp); bp.connect(g); g.connect(v.dest);
  const d = noise(v, 'brown', t, tA + 0.05);
  const lp = filt(v, 'lowpass', 500);
  const g2 = gainN(v, 0);
  setAt(g2.gain, 0.0008, t); expTo(g2.gain, 1.0, tA); linTo(g2.gain, 0, tA + 0.03);
  d.connect(lp); lp.connect(g2); g2.connect(v.dest);
  const sat = shaperN(v, satCurve(2));
  sat.connect(v.dest);
  for (const [f, a] of [[48, 0.45], [96, 0.35]]) {
    const o = osc(v, 'sine', f, t, tA + 0.05);
    const og = gainN(v, 0);
    setAt(og.gain, 0.0005, t); expTo(og.gain, a, tA); linTo(og.gain, 0, tA + 0.03);
    o.connect(og); og.connect(sat);
  }
  // final low accent
  let end = tone(v, v.dest, tA, { f: 110, f1: 48, sweep: 0.12, att: 0.003, dec: 0.45, amp: 1.0, drive: 2.5 });
  end = Math.max(end, burst(v, v.dest, tA, { kind: 'brown', type: 'lowpass', f: 900, att: 0.002, dec: 0.12, amp: 0.8 }));
  return end;
};

SYN.fireball_whoom = (v) => {
  const t = v.t0, r = v.rng, att = 0.03, sus = 0.35 * v.S, rel = 0.9 * (1 + (v.S - 1) * 0.5);
  const tS = t + att + sus, end = tS + rel + 0.03;
  const env = (g, peak) => {
    g.gain.setValueAtTime(0, t); linTo(g.gain, peak, t + att); setAt(g.gain, peak, tS);
    expTo(g.gain, peak * 0.001, tS + rel); linTo(g.gain, 0, tS + rel + 0.01);
  };
  const n = noise(v, 'brown', t, end);
  const lp = filt(v, 'lowpass', 600);
  setAt(lp.frequency, 500, t);
  for (let k = t + 0.04; k < tS; k += 0.04) linTo(lp.frequency, 600 + 700 * r(), k);   // turbulence
  expTo(lp.frequency, 280, tS + rel);
  const g = gainN(v, 0); env(g, 1.3);
  n.connect(lp); lp.connect(g); g.connect(v.dest);
  const h = noise(v, 'white', t, end);
  const hb = filt(v, 'bandpass', 2500, 0.5);
  const hg = gainN(v, 0); env(hg, 0.12);
  h.connect(hb); hb.connect(hg); hg.connect(v.dest);
  const o = osc(v, 'sine', 65, t, end);
  setAt(o.frequency, 65, t); expTo(o.frequency, 38, tS + rel);
  const og = gainN(v, 0); env(og, 0.7);
  const sh = shaperN(v, satCurve(2.2));
  o.connect(og); og.connect(sh); sh.connect(v.dest);
  burst(v, v.dest, t, { kind: 'pink', type: 'bandpass', f: 500, Q: 0.8, att: 0.05, dec: 0.3, amp: 0.6 });  // low exhale onset
  return end;
};

SYN.beru_roar = (v) => {
  const t = v.t0, r = v.rng, len = Math.max(0.45, fin(v.cue.dur, 0.7)), end = t + len + 0.05;
  const src = gainN(v, 1);
  const saw = osc(v, 'sawtooth', 85, t, end);
  setAt(saw.frequency, 85 * (1 + 0.02 * (r() * 2 - 1)), t);
  for (let k = t; k < t + len;) {
    k += 0.03 + 0.03 * r();
    const prog = Math.min(1, (k - t) / len);
    linTo(saw.frequency, 85 * Math.pow(48 / 85, prog) * (1 + 0.05 * (r() * 2 - 1)), Math.min(k, t + len));
  }
  const am = gainN(v, 0.6);
  const lfo = osc(v, 'sine', 26 + 8 * r(), t, end);
  const ld = gainN(v, 0.4);
  lfo.connect(ld); ld.connect(am.gain);
  saw.connect(am); am.connect(src);
  const br = noise(v, 'pink', t, end);
  const bg = gainN(v, 0.5);
  br.connect(bg); bg.connect(src);
  const fmix = gainN(v, 1);
  for (const [f, Q, a] of [[350, 4, 1], [900, 6, 0.75], [1800, 8, 0.45]]) {
    const bp = filt(v, 'bandpass', f, Q);
    setAt(bp.frequency, f, t); linTo(bp.frequency, f * 1.18, t + 0.18); linTo(bp.frequency, f * 0.95, t + len);
    const fg = gainN(v, a * 2.2);
    src.connect(bp); bp.connect(fg); fg.connect(fmix);
  }
  const sub = osc(v, 'sine', 42.5, t, end);
  setAt(sub.frequency, 42.5, t); expTo(sub.frequency, 26, t + len);
  const sg = gainN(v, 0.35);
  sub.connect(sg); sg.connect(fmix);
  const sh = shaperN(v, satCurve(3));
  const env = gainN(v, 0);
  const e = env.gain;
  e.setValueAtTime(0, t);
  linTo(e, 1, t + Math.max(0.025, v.soft ? 0.04 : 0));     // attack 25 ms
  linTo(e, 0.55, t + 0.14);                                  // after the first accent
  linTo(e, 0.85, t + 0.3);
  expTo(e, 0.001, t + len);
  linTo(e, 0, t + len + 0.01);
  fmix.connect(sh); sh.connect(env); env.connect(v.dest);
  return end;
};

SYN.genjutsu_in = (v) => {
  const t = v.t0, pre = fin(v.cue.pre, 0) * v.S;
  const tp = Math.max(t - pre, v.now + 0.003);
  if (tp < t - 0.03) {
    const n = noise(v, 'white', tp, t + 0.03);
    const bp = filt(v, 'bandpass', 2200, 0.8);
    setAt(bp.frequency, 2200, tp); expTo(bp.frequency, 600, t);
    const g = gainN(v, 0);
    setAt(g.gain, 0.001, tp); expTo(g.gain, 0.6, t); linTo(g.gain, 0, t + 0.02);
    n.connect(bp); bp.connect(g); g.connect(v.dest);
  }
  const o = osc(v, 'sine', 420, t, t + 1.1);
  setAt(o.frequency, 420, t); expTo(o.frequency, 280, t + 0.9);
  const vib = osc(v, 'sine', 5, t, t + 1.1);
  const vd = gainN(v, 6);
  vib.connect(vd); vd.connect(o.frequency);
  const og = gainN(v, 0); adEnv(og.gain, t, 0.01, 0.7, 1.0);
  o.connect(og); og.connect(v.dest);
  tone(v, v.dest, t, { f: 630, f1: 420, sweep: 0.9, att: 0.02, dec: 0.8, amp: 0.25 });
  tone(v, v.dest, t, { f: 105, f1: 70, sweep: 0.8, att: 0.02, dec: 0.8, amp: 0.35, drive: 1.5 });
  return t + 1.1;
};

SYN.genjutsu_out = (v) => {
  const t = v.t0, r = v.rng;
  const n = noise(v, 'white', t, t + 0.14);
  const bp = filt(v, 'bandpass', 2000, 3);
  setAt(bp.frequency, 2000, t);
  for (let k = t + 0.006; k < t + 0.11; k += 0.006) linTo(bp.frequency, 400 + 8600 * r(), k);   // spectral tear
  const g = gainN(v, 0); adEnv(g.gain, t, 0.002, 1.2, 0.1);
  n.connect(bp); bp.connect(g); g.connect(v.dest);
  const sq = osc(v, 'square', 420, t, t + 0.09);
  setAt(sq.frequency, 420, t); expTo(sq.frequency, 1300, t + 0.04);
  const sb = filt(v, 'bandpass', 1500, 1.5);
  const sg = gainN(v, 0); adEnv(sg.gain, t, 0.002, 0.25, 0.06);
  sq.connect(sb); sb.connect(sg); sg.connect(v.dest);
  return tone(v, v.dest, t, { f: 70, f1: 35, sweep: 0.2, att: 0.004, dec: 0.35, amp: 0.7, drive: 3 });
};

SYN.swap = (v) => {
  const t = v.t0;
  const end = burst(v, v.dest, t, { kind: 'white', type: 'bandpass', f: fin(v.p.f, 2200), Q: 2.5, att: 0.001, dec: 0.035, amp: 1.0 });
  tone(v, v.dest, t, { f: 1500, f1: 900, att: 0.001, dec: 0.03, amp: 0.2 });
  return end;
};

SYN.kirin_contact = (v) => {
  const t = v.t0, r = v.rng;
  if (fin(v.p.stage, 1) === 1) {
    // electric crack, ~50 ms, the visible contact
    const bus = gainN(v, 1);
    const sh = shaperN(v, satCurve(2.5));
    bus.connect(sh); sh.connect(v.dest);
    const n = noise(v, 'white', t, t + 0.12);
    const hp = filt(v, 'highpass', v.soft ? 1400 : 900);
    const g = gainN(v, 0);
    const e = g.gain;
    e.setValueAtTime(0, t);
    linTo(e, 1, t + (v.soft ? 0.003 : 0.0005));
    for (let k = t + 0.004; k < t + 0.05; k += 0.004) linTo(e, 0.4 + 0.6 * r(), k);
    expTo(e, 0.001, t + 0.085);
    linTo(e, 0, t + 0.09);
    n.connect(hp); hp.connect(g); g.connect(bus);
    for (let i = 0; i < 9; i++) burst(v, bus, t + 0.05 * r(), { kind: 'white', att: 0.0003, dec: 0.002 + 0.002 * r(), amp: v.soft ? 0.5 : 0.9 });
    const saw = osc(v, 'sawtooth', 5200, t, t + 0.08);
    setAt(saw.frequency, 5200, t); expTo(saw.frequency, 700, t + 0.05);
    const sb = filt(v, 'bandpass', 2000, 0.7);
    const sg = gainN(v, 0); adEnv(sg.gain, t, 0.0005, 0.35, 0.05);
    saw.connect(sb); sb.connect(sg); sg.connect(bus);
    return tone(v, v.dest, t, { f: 180, f1: 60, sweep: 0.06, att: 0.001, dec: 0.12, amp: 0.7, drive: 2 });
  }
  // stage 2: thunder / pressure front with the 2.4 s low tail
  const tail = 2.4, end = t + tail + 0.15;
  const front = noise(v, 'pink', t, t + 1.0);
  const flp = filt(v, 'lowpass', 6000);
  setAt(flp.frequency, v.soft ? 3500 : 6000, t); expTo(flp.frequency, 350, t + 0.5);
  const fg = gainN(v, 0); adEnv(fg.gain, t, v.soft ? 0.01 : 0.004, 1.6, 0.9);
  front.connect(flp); flp.connect(fg); fg.connect(v.dest);
  const roll = noise(v, 'brown', t, end);
  const rlp = filt(v, 'lowpass', 280);
  const rg = gainN(v, 0);
  rg.gain.setValueAtTime(0, t);
  linTo(rg.gain, 2.2, t + 0.03);
  for (let k = t + 0.03; k < t + tail - 0.15;) {
    k += 0.1 + 0.22 * r();
    const prog = Math.min(1, (k - t) / tail);
    linTo(rg.gain, 2.2 * Math.pow(1 - prog, 1.5) * (0.5 + 0.5 * r()), Math.min(k, t + tail - 0.1));
  }
  linTo(rg.gain, 0, t + tail);
  roll.connect(rlp); rlp.connect(rg); rg.connect(v.dest);
  const low = gainN(v, 1);
  const lsh = shaperN(v, satCurve(2.4));
  low.connect(lsh); lsh.connect(v.dest);
  tone(v, low, t, { f: 48, f1: 28, sweep: tail, att: 0.008, dec: tail, amp: 0.9, floor: 0.003 });
  tone(v, low, t, { f: 96, att: 0.006, dec: 1.2, amp: 0.45 });
  tone(v, low, t, { f: 144, att: 0.006, dec: 0.9, amp: 0.3 });
  tone(v, low, t, { f: 72, f1: 35, sweep: 0.15, att: 0.002, dec: 0.45, amp: 0.9 });   // bass front
  return end;
};

SYN.water = (v) => splash(v, v.dest, v.t0, fin(v.p.vel, 1));

SYN.breath = (v) => {
  const p = v.p, t = v.t0, r = v.rng;
  const len = Math.max(0.15, fin(p.len, 0.6) * v.S), end = t + len + 0.03;
  const inh = !!p.inhale, gasp = !!p.gasp, teeth = !!p.teeth;
  const n = noise(v, 'pink', t, end);
  const hp = filt(v, 'highpass', inh ? 600 : 260);
  n.connect(hp);
  const sum = gainN(v, 1);
  const forms = teeth ? [[4200, 2, 1.4], [6500, 3, 0.6]] : inh ? [[900, 4, 1.0], [1700, 5, 0.7]] : [[650, 3, 1.2], [1250, 4, 0.8]];
  const shift = 1 + 0.06 * (r() * 2 - 1) + (v.cue.src === 'J' ? -0.04 : 0.03);
  for (const [f, Q, a] of forms) {
    const bp = filt(v, 'bandpass', f * shift, Q);
    const g = gainN(v, a * 2);
    hp.connect(bp); bp.connect(g); g.connect(sum);
  }
  const direct = gainN(v, 0.3);
  hp.connect(direct); direct.connect(sum);
  const strain = clamp(fin(p.strain, 0), 0, 1);
  if (strain > 0 && !inh && !teeth) {
    const vo = osc(v, 'sawtooth', v.cue.src === 'J' ? 112 : 124, t, end);
    const vb = filt(v, 'bandpass', 650, 3);
    const vg = gainN(v, 0.07 * strain);
    vo.connect(vb); vb.connect(vg); vg.connect(sum);
  }
  // smooth breath envelope (raised-cosine rise, long fall)
  const N = 64, curve = new Float32Array(N);
  const rf = gasp ? 0.12 : inh ? 0.45 : 0.22, peak = gasp ? 1.1 : inh ? 0.55 : 1;
  for (let i = 0; i < N; i++) {
    const x = i / (N - 1);
    const y = x < rf ? Math.pow(Math.sin((Math.PI / 2) * (x / rf)), 2) : Math.pow(Math.cos((Math.PI / 2) * ((x - rf) / (1 - rf))), 2);
    curve[i] = y * peak;
  }
  curve[N - 1] = 0;
  const env = gainN(v, 0);
  env.gain.setValueCurveAtTime(curve, t, len);
  sum.connect(env); env.connect(v.dest);
  return end;
};

SYN.thunder = (v) => {
  const p = v.p, t = v.t0, r = v.rng;
  const dist = clamp(fin(p.dist, 0.8), 0, 1), len = clamp(fin(p.len, 3), 1, 6), end = t + len + 0.1;
  const n = noise(v, 'brown', t, end);
  const lp = filt(v, 'lowpass', 600 - 380 * dist);
  const n2 = noise(v, 'brown', t, end);
  const bp = filt(v, 'bandpass', 70, 1);
  const g = gainN(v, 0);
  const peak = 1.6;
  g.gain.setValueAtTime(0, t);
  linTo(g.gain, peak * (0.6 + 0.4 * r()), t + 0.08 + 0.3 * dist);
  for (let k = t + 0.1 + 0.3 * dist; k < t + len - 0.2;) {
    k += 0.12 + 0.35 * r();
    const prog = Math.min(1, (k - t) / len);
    linTo(g.gain, peak * Math.pow(1 - prog, 1.3) * (0.45 + 0.55 * r()), Math.min(k, t + len - 0.15));
  }
  linTo(g.gain, 0, t + len);
  n.connect(lp); lp.connect(g); n2.connect(bp); bp.connect(g); g.connect(v.dest);
  if (dist < 0.7) burst(v, v.dest, t, { kind: 'pink', type: 'lowpass', f: 2400, att: 0.004, dec: 0.4, amp: 0.7 * (1 - dist) });
  return end;
};

SYN.heavy_thud = (v) => {
  const t = v.t0, r = v.rng;
  let end = tone(v, v.dest, t, { f: 90, f1: 38, sweep: 0.1, att: 0.002, dec: 0.35, amp: 1.0, drive: 2.5 });
  burst(v, v.dest, t, { kind: 'brown', type: 'lowpass', f: 450, att: 0.002, dec: 0.18, amp: 1.2 });
  if (v.p.armor) {
    for (const f of [620, 1010, 1650, 2380]) {
      tone(v, v.dest, t + 0.004, { f: f * (1 + 0.02 * (r() * 2 - 1)), att: 0.001, dec: 0.08 + 0.12 * r(), amp: 0.06 + 0.04 * r() });
    }
    burst(v, v.dest, t + 0.003, { kind: 'white', type: 'bandpass', f: 2500, Q: 1, att: 0.001, dec: 0.02, amp: 0.3 });
  }
  end = Math.max(end, gravelGrains(v, v.dest, t + 0.01, 0.15 * v.S, 6, 0.4));
  return end;
};

SYN.shell_hit = (v) => {
  const p = v.p, t = v.t0;
  burst(v, v.dest, t, { kind: 'white', type: 'bandpass', f: 1400, Q: 0.8, att: 0.001, dec: 0.03, amp: 0.8 });
  const res = gainN(v, 1);
  const sh = shaperN(v, satCurve(1.8));
  res.connect(sh); sh.connect(v.dest);
  let end = tone(v, res, t, { f: 96, att: 0.003, dec: 0.9, amp: 0.55 });
  tone(v, res, t, { f: 144.6, att: 0.003, dec: 0.7, amp: 0.38 });
  tone(v, res, t, { f: 291, att: 0.003, dec: 0.5, amp: 0.2 });
  tone(v, res, t, { f: 433, att: 0.003, dec: 0.35, amp: 0.12 });
  burst(v, v.dest, t, { kind: 'pink', type: 'bandpass', f: 820, Q: 6, att: 0.005, dec: 0.6, amp: 1.2 });
  if (p.claw) burst(v, v.dest, t + 0.01, { kind: 'white', type: 'bandpass', f: 3200, f1: 1400, Q: 3, att: 0.005, dec: 0.18, amp: 0.6 });
  if (p.palm) {
    burst(v, v.dest, t, { kind: 'pink', type: 'bandpass', f: 700, f1: 200, Q: 0.8, att: 0.06, dec: 0.4, amp: 1.0 });
    end = Math.max(end, tone(v, v.dest, t, { f: 80, f1: 40, sweep: 0.15, att: 0.003, dec: 0.4, amp: 0.9, drive: 2.5 }));
  }
  return end;
};

SYN.shadow_break = (v) => {
  const t = v.t0;
  let end = tone(v, v.dest, t, { f: 70, f1: 30, sweep: 0.2, att: 0.004, dec: 0.6, amp: 0.95, drive: 3 });   // bass rupture
  burst(v, v.dest, t, { kind: 'brown', type: 'lowpass', f: 600, att: 0.003, dec: 0.35, amp: 1.1 });
  end = Math.max(end, burst(v, v.dest, t + 0.03, { kind: 'pink', type: 'bandpass', f: 900, f1: 3200, Q: 0.9, att: 0.04, dec: 0.9, amp: 0.5 }));
  burst(v, v.dest, t, { kind: 'white', type: 'bandpass', f: 400, Q: 2, att: 0.002, dec: 0.08, amp: 0.5 });
  return end;
};

SYN.body_fall = (v) => {
  const p = v.p, t = v.t0, heavy = !!p.heavy, soft = !!p.soft;
  let end = tone(v, v.dest, t, { f: 95, f1: 42, sweep: 0.08, att: 0.002, dec: heavy ? 0.42 : 0.25, amp: soft ? 0.3 : heavy ? 1.0 : 0.75, drive: 2.2 });
  burst(v, v.dest, t, { kind: 'pink', type: 'lowpass', f: 800, att: 0.002, dec: 0.12, amp: soft ? 0.5 : 0.9 });
  burst(v, v.dest, t + 0.01, { kind: 'pink', type: 'bandpass', f: 2200, Q: 0.7, att: 0.01, dec: 0.12, amp: 0.3 });
  if (p.wet) end = Math.max(end, splash(v, v.dest, t + 0.01, 1.1));
  else end = Math.max(end, gravelGrains(v, v.dest, t + 0.01, 0.25 * v.S, heavy ? 10 : 6, heavy ? 0.6 : 0.4));
  return end;
};

SYN.weapon_drop = (v) => {
  const fm = fin(v.p.freqMul, 1), r = v.rng;
  let end = v.t0;
  [[0, 1], [0.1, 0.55], [0.17, 0.3]].forEach(([off, a]) => {
    const t = v.t0 + off * v.S;
    for (let i = 0; i < 4; i++) {
      end = Math.max(end, tone(v, v.dest, t, { f: STEEL_MODES[i] * fm * 0.8 * (1 + 0.02 * (r() * 2 - 1)), att: 0.001, dec: [0.14, 0.1, 0.07, 0.05][i] * (0.6 + 0.6 * a), amp: 0.1 * a * STEEL_AMPS[i] }));
    }
    burst(v, v.dest, t, { kind: 'white', type: 'highpass', f: 2000, att: 0.0008, dec: 0.01, amp: 0.4 * a });
    burst(v, v.dest, t, { kind: 'brown', type: 'bandpass', f: 1200, Q: 1.2, att: 0.001, dec: 0.02, amp: 0.6 * a });
  });
  return end;
};

SYN.gravel = (v) => {
  const t = v.t0, len = Math.max(0.08, fin(v.p.len, 0.3) * v.S);
  let end = gravelGrains(v, v.dest, t, len, 6 + Math.round(6 * v.rng()), 1.0);
  end = Math.max(end, burst(v, v.dest, t, { kind: 'pink', type: 'lowpass', f: 1400, att: 0.03, dec: len, amp: 0.3 }));
  return end;
};

SYN.cloth = (v) => {
  const t = v.t0, r = v.rng, len = Math.max(0.08, fin(v.p.len, 0.22) * v.S), end = t + len + 0.04;
  const am = gainN(v, 0);
  am.gain.setValueAtTime(0, t);
  for (let k = t; k < t + len;) { k += 0.01 + 0.012 * r(); linTo(am.gain, 0.2 + 0.8 * r(), Math.min(k, t + len)); }
  linTo(am.gain, 0, t + len + 0.03);
  am.connect(v.dest);
  burst(v, am, t, { kind: 'pink', type: 'bandpass', f: 2600, Q: 0.6, att: 0.02, dec: len, amp: 1.0 });
  burst(v, am, t, { kind: 'pink', type: 'bandpass', f: 900, Q: 0.8, att: 0.02, dec: len * 0.8, amp: 0.5 });
  return end;
};

SYN.stone_grind = (v) => {
  const t = v.t0, r = v.rng, len = Math.max(0.3, fin(v.cue.dur, 1.4) * v.S), end = t + len + 0.32;
  const env = gainN(v, 0);
  env.gain.setValueAtTime(0, t);
  linTo(env.gain, 1, t + 0.08);
  for (let k = t + 0.08; k < t + len;) { k += 0.04 + 0.05 * r(); linTo(env.gain, 0.35 + 0.65 * r(), Math.min(k, t + len)); }
  expTo(env.gain, 0.001, t + len + 0.3);
  linTo(env.gain, 0, t + len + 0.31);
  env.connect(v.dest);
  const n = noise(v, 'brown', t, end);
  const bp = filt(v, 'bandpass', 650, 1.1);
  const ng = gainN(v, 2.0);
  n.connect(bp); bp.connect(ng); ng.connect(env);
  const saw = osc(v, 'sawtooth', 36, t, end);
  for (let k = t; k < t + len;) { k += 0.06 + 0.08 * r(); linTo(saw.frequency, 30 + 14 * r(), Math.min(k, t + len)); }
  const slp = filt(v, 'lowpass', 280);
  const sg = gainN(v, 0.25);
  saw.connect(slp); slp.connect(sg); sg.connect(env);
  gravelGrains(v, env, t, len, 10, 0.7, 800, 3000);
  return end;
};

SYN.stealth_fade = (v) => {
  const t = v.t0;
  const am = gainN(v, 0.7);
  const lfo = osc(v, 'sine', 22, t, t + 0.7);
  const d = gainN(v, 0.3);
  lfo.connect(d); d.connect(am.gain);
  am.connect(v.dest);
  return burst(v, am, t, { kind: 'pink', type: 'bandpass', f: 3200, f1: 900, Q: 1.1, att: 0.06, dec: 0.55, amp: 0.9 });
};

// ---------------------------------------------------------------------------
// continuous layers: (L) => { pump?(untilScene) }
// L = { ctx, voice, dest, cue, p, s0, start, endAudio, map, rate, S, rng, noise, eng }
// Envelopes and grain positions live in scene time and go through L.map, so a layer
// rebuilt mid-way by sync() has the right phase, and slow rates stretch it in time.
// ---------------------------------------------------------------------------
const GRAIN_CACHE = new Map();
function grainList(cue, tag, density, make) {
  const key = cue.id + ':' + tag;
  if (GRAIN_CACHE.has(key)) return GRAIN_CACHE.get(key);
  const r = rngFor(key), out = [];
  for (let s = cue.t; ;) {
    const d = Math.max(0.2, keyValueAt(density, s));
    s += (0.35 + 1.3 * r()) / d;
    if (s >= cue.end) break;
    out.push(make(s, r));
  }
  GRAIN_CACHE.set(key, out);
  return out;
}
function makePump(L, list, fire, background = false) {
  let i = 0;
  while (i < list.length && list[i].s < L.s0) i++;
  return (until) => {
    if (L.voice.dead) return;
    const now = L.ctx.currentTime;
    while (i < list.length && list[i].s <= until) {
      const g = list[i++];
      const at = L.map(g.s);
      if (at < now) continue;
      if (background && L.eng.busFull(L.cue.bus, at)) { L.eng.debug.dropped++; continue; }   // background ticks go first under load
      fire(g, at, []);
    }
  };
}
function raggedKeys(cue, tag, step, lo, hi) {
  const key = cue.id + ':' + tag;
  if (GRAIN_CACHE.has(key)) return GRAIN_CACHE.get(key);
  const r = rngFor(key), out = [[cue.t, lo]];
  for (let s = cue.t; s < cue.end;) { s += step * (0.6 + 0.8 * r()); out.push([Math.min(s, cue.end), lo + (hi - lo) * r()]); }
  GRAIN_CACHE.set(key, out);
  return out;
}
function layerOut(L, keys) {
  const m = gainN(L, 0);
  automate(m.gain, keys, L);
  if (L.cue.tail) { setAt(m.gain, keyValueAt(keys, L.cue.end), Math.max(L.start, L.map(L.cue.end))); linTo(m.gain, 0, L.endAudio); }
  m.connect(L.dest);
  return m;
}
const LAY = {};

LAY.storm = (L) => {
  const p = L.p, t0 = L.start, t1 = L.endAudio;
  const bed = layerOut(L, p.env);
  const rain = L.ctx.createBufferSource();
  rain.buffer = L.noise.rain;
  rain.loop = true;
  L.voice.play(rain, t0, t1, (L.s0 * 0.731) % (rain.buffer.duration * 0.98));
  const rhp = filt(L, 'highpass', 280), rlp = filt(L, 'lowpass', 9000), rg = gainN(L, 0.9);
  rain.connect(rhp); rhp.connect(rlp); rlp.connect(rg); rg.connect(bed);
  // surf: two decorrelated brown sources, width ~0.7, wave swells in scene time
  const merger = reg(L, L.ctx.createChannelMerger(2));
  const surf = gainN(L, 0);
  automate(surf.gain, p.wavesG, L);
  for (let c = 0; c < 2; c++) {
    const s = noise(L, 'brown', t0, t1, null, (L.s0 * (0.37 + c * 0.21)) + c * 1.7);
    const lp = filt(L, 'lowpass', 380);
    automate(lp.frequency, p.wavesF, L, 1, true);
    s.connect(lp);
    lp.connect(merger, 0, c);
    const x = gainN(L, 0.18);
    lp.connect(x); x.connect(merger, 0, 1 - c);
  }
  merger.connect(surf); surf.connect(bed);
  // wind gusts
  const w = noise(L, 'pink', t0, t1, null, L.s0 * 0.53);
  const wb = filt(L, 'bandpass', 600, 0.9);
  automate(wb.frequency, p.gustF, L, 1, true);
  const wg = gainN(L, 0);
  automate(wg.gain, p.gustG, L, 0.55);
  w.connect(wb); wb.connect(wg);
  if (L.ctx.createStereoPanner) {
    const wp = reg(L, L.ctx.createStereoPanner());
    automate(wp.pan, p.gustP, L);
    wg.connect(wp); wp.connect(bed);
  } else wg.connect(bed);
  return {};
};

LAY.chidori_loop = (L) => {
  const p = L.p, cue = L.cue, t0 = L.start, t1 = L.endAudio;
  const m = layerOut(L, p.env);
  const hiss = noise(L, 'white', t0, t1);
  const hp = filt(L, 'highpass', 2400), lp = filt(L, 'lowpass', 5800);
  const hg = gainN(L, 0.45);
  const mod = noise(L, 'brown', t0, t1);               // crackle jitter, slowed with the rate
  const mlp = filt(L, 'lowpass', 40 * L.rate);
  const mg = gainN(L, 2.2);
  mod.connect(mlp); mlp.connect(mg); mg.connect(hg.gain);
  hiss.connect(hp); hp.connect(lp); lp.connect(hg); hg.connect(m);
  const buzz = osc(L, 'sawtooth', 120, t0, t1);
  const bb = filt(L, 'bandpass', 1500, 0.7);
  const bg = gainN(L, 0.06);
  buzz.connect(bb); bb.connect(bg); bg.connect(m);
  if (L.s0 < p.surge - 0.02) {
    const at = L.map(p.surge);
    burst(L, m, at, { kind: 'white', type: 'bandpass', f: 900, Q: 0.7, att: 0.004, dec: 0.25, amp: 1.2 });
    tone(L, m, at, { f: 160, f1: 60, sweep: 0.2, att: 0.003, dec: 0.3, amp: 0.8, drive: 2.5 });
  }
  const list = grainList(cue, 'chirp', p.density, (s, r) => ({
    s, f0: 2800 + 3700 * r(), f1: 2800 + 3700 * r(), len: 0.008 + 0.03 * r(), amp: 0.35 + 0.65 * r(),
    type: r() < 0.5 ? 'square' : 'sawtooth', click: r() < 0.6,
  }));
  const pump = makePump(L, list, (g, at, own) => {
    tone(L, m, at, { type: g.type, f: g.f0, f1: g.f1, sweep: g.len, att: 0.0005, dec: g.len, amp: 0.22 * g.amp, own });
    if (g.click) burst(L, m, at, { kind: 'white', type: 'highpass', f: 3000, att: 0.0003, dec: 0.004, amp: 0.7 * g.amp, own });
  });
  return { pump };
};

LAY.black_flame = (L) => {
  const p = L.p, cue = L.cue, t0 = L.start, t1 = L.endAudio;
  const m = layerOut(L, p.env);
  const merger = reg(L, L.ctx.createChannelMerger(2));
  merger.connect(m);
  for (let c = 0; c < 2; c++) {
    const n = noise(L, 'pink', t0, t1);
    const hp = filt(L, 'highpass', 300), lp = filt(L, 'lowpass', 1500);
    const fl = gainN(L, 0.75);
    const lfo = osc(L, 'sine', (3.1 + 1.7 * c) * L.rate, t0, t1);
    const d = gainN(L, 0.25);
    lfo.connect(d); d.connect(fl.gain);
    n.connect(hp); hp.connect(lp); lp.connect(fl); fl.connect(merger, 0, c);
  }
  const wh = noise(L, 'white', t0, t1);                 // a faint unnatural whistle: not a campfire
  const wb = filt(L, 'bandpass', 1150, 9);
  const wg = gainN(L, 0.5);
  wh.connect(wb); wb.connect(wg); wg.connect(m);
  if (L.s0 < cue.t + 0.05) {
    burst(L, L.dest, t0, { kind: 'brown', type: 'lowpass', f: 700, att: 0.02, dec: 0.5, amp: 3.0 });
    tone(L, L.dest, t0, { f: 80, f1: 38, sweep: 0.3, att: 0.01, dec: 0.5, amp: 2.0, drive: 2.5 });
  }
  const list = grainList(cue, 'tick', [[cue.t, 4], [cue.end, 4]], (s, r) => ({ s, amp: 0.3 + 0.7 * r(), dec: 0.002 + 0.006 * r(), f: 2000 + 3000 * r() }));
  const pump = makePump(L, list, (g, at, own) => {
    burst(L, m, at, { kind: 'white', type: 'highpass', f: g.f, att: 0.0003, dec: g.dec, amp: 2.5 * g.amp, own });
  }, true);
  return { pump };
};

LAY.susanoo_hum = (L) => {
  const p = L.p, cue = L.cue, t0 = L.start, t1 = L.endAudio, full = !!p.full;
  const m = layerOut(L, p.env);
  const trem = gainN(L, 0.9);
  const lfo = osc(L, 'sine', 0.3 * L.rate, t0, t1);
  const ld = gainN(L, 0.1);
  lfo.connect(ld); ld.connect(trem.gain);
  // m -> trem -> dest; layerOut already connected m to dest, re-route through trem
  m.disconnect();
  m.connect(trem); trem.connect(L.dest);
  const low = gainN(L, 1);
  const sat = shaperN(L, satCurve(1.8));
  low.connect(sat); sat.connect(m);
  const endA = Math.max(t0, L.map(cue.end));
  const partial = (type, f, a, dest) => {
    const o = osc(L, type, f, t0, t1);
    if (cue.tail) { setAt(o.frequency, f, endA); expTo(o.frequency, f * 0.72, t1); }   // collapses downward
    const g = gainN(L, a);
    o.connect(g); g.connect(dest);
  };
  const up = full ? 2.0 : 1.0;                            // upper modes +6 dB in the full form
  partial('sine', 48, 0.5, low);
  partial('sine', 96, 0.35, low);
  partial('triangle', 144, 0.16 * up, m);
  partial('triangle', 144 + 1.2 * L.rate, 0.16 * up, m);  // detune beat stretched with the rate
  if (full) partial('sine', 288, 0.06 * up, m);
  const n = noise(L, 'pink', t0, t1);
  const bp = filt(L, 'bandpass', full ? 820 : 700, 2.2);
  const ng = gainN(L, full ? 0.9 : 0.6);
  n.connect(bp); bp.connect(ng); ng.connect(m);
  return {};
};

LAY.kirin_charge = (L) => {
  const p = L.p, cue = L.cue, t0 = L.start, t1 = L.endAudio;
  const m = layerOut(L, p.env);
  const pulse = gainN(L, 0.85);
  const lfo = osc(L, 'sine', 5 * L.rate, t0, t1);
  const ld = gainN(L, 0.15);
  lfo.connect(ld); ld.connect(pulse.gain);
  pulse.connect(m);
  const bands = [
    [800, 1.2, [[121, 0.6], [130, 1]]],
    [2200, 1.4, [[121, 0], [122, 0.8], [130, 1]]],
    [4500, 1.6, [[121, 0], [122, 0.3], [124.2, 0.7], [130, 1]]],
  ];
  for (const [f, Q, keys] of bands) {
    const n = noise(L, 'white', t0, t1);
    const bp = filt(L, 'bandpass', f, Q);
    const g = gainN(L, 0);
    automate(g.gain, keys, L, 1.3);
    n.connect(bp); bp.connect(g); g.connect(pulse);
  }
  const o = osc(L, 'sine', 60, t0, t1);
  automate(o.frequency, p.sweep, L, 1, true);
  const o2 = osc(L, 'triangle', 120, t0, t1);
  automate(o2.frequency, p.sweep, L, 2, true);
  const og = gainN(L, 0.55), og2 = gainN(L, 0.12);
  const sh = shaperN(L, satCurve(2));
  o.connect(og); og.connect(sh); o2.connect(og2); og2.connect(sh); sh.connect(m);
  if (L.s0 < 122) {
    const at = L.map(122);
    burst(L, m, at, { kind: 'white', type: 'bandpass', f: 1200, f1: 4000, Q: 1, att: 0.08, dec: 0.4, amp: 1.0 });
  }
  const list = grainList(cue, 'crack', p.density, (s, r) => ({ s, f: 600 + 1900 * r(), len: 0.04 + 0.08 * r(), amp: (0.4 + 0.6 * (s - 121) / 9) * (0.6 + 0.4 * r()) }));
  const pump = makePump(L, list, (g, at, own) => {
    burst(L, m, at, { kind: 'white', type: 'bandpass', f: g.f, Q: 0.8, att: 0.001, dec: g.len, amp: 2.0 * g.amp, own });
    tone(L, m, at, { f: 90, f1: 50, sweep: 0.05, att: 0.001, dec: 0.06, amp: 0.8 * g.amp, own });
  });
  return { pump };
};

LAY.army_aura = (L) => {
  const p = L.p, cue = L.cue, t0 = L.start, t1 = L.endAudio;
  const m = layerOut(L, p.env);
  const n = noise(L, 'brown', t0, t1);
  const bp = filt(L, 'bandpass', 300, 1.1);
  automate(bp.frequency, raggedKeys(cue, 'flow', 1.0, 180, 520), L, 1, true);
  const g = gainN(L, 2.0);
  n.connect(bp); bp.connect(g); g.connect(m);
  const rush = noise(L, 'pink', t0, t1);
  const rb = filt(L, 'bandpass', 1200, 0.8);
  automate(rb.frequency, [[117.6, 1200], [127.2, 1600, 'exp'], [132.1, 2600, 'exp']], L, 1, true);
  const rg = gainN(L, 0);
  automate(rg.gain, [[117.6, 0], [125.2, 0.1], [127.2, 0.35], [130.0, 0.55], [132.1, 0.7]], L);
  rush.connect(rb); rb.connect(rg); rg.connect(m);
  const sh = shaperN(L, satCurve(1.8));
  for (const [f, a] of [[55, 0.3], [82.5, 0.15]]) {
    const o = osc(L, 'sine', f, t0, t1);
    const og = gainN(L, a);
    o.connect(og); og.connect(sh);
  }
  sh.connect(m);
  return {};
};

LAY.kirin_descent = (L) => {
  const p = L.p, cue = L.cue, t0 = L.start, t1 = L.endAudio;
  const m = layerOut(L, p.env);
  const n = noise(L, 'white', t0, t1);
  const bp = filt(L, 'bandpass', 3200, 1.2);
  automate(bp.frequency, [[130, 3200], [132.1, 1600, 'exp']], L, 1, true);
  const ng = gainN(L, 0.9);
  n.connect(bp); bp.connect(ng); ng.connect(m);
  const o = osc(L, 'sine', 38, t0, t1);
  automate(o.frequency, [[130, 38], [132.1, 70, 'exp']], L, 1, true);
  const og = gainN(L, 0.5);
  const sh = shaperN(L, satCurve(2.2));
  o.connect(og); og.connect(sh); sh.connect(m);
  if (L.s0 < cue.t + 0.05) {
    const saw = osc(L, 'sawtooth', 3000, t0, t0 + 0.16);
    setAt(saw.frequency, 3000, t0); expTo(saw.frequency, 400, t0 + 0.12);
    const sg = gainN(L, 0); adEnv(sg.gain, t0, 0.002, 0.5, 0.12);
    saw.connect(sg); sg.connect(m);
    burst(L, m, t0, { kind: 'white', type: 'highpass', f: 1500, att: 0.001, dec: 0.1, amp: 1.0 });
  }
  const list = grainList(cue, 'micro', p.density, (s, r) => ({ s, amp: 0.3 + 0.7 * r(), dec: 0.001 + 0.002 * r() }));
  const pump = makePump(L, list, (g, at, own) => {
    burst(L, m, at, { kind: 'white', type: 'highpass', f: 2500, att: 0.0003, dec: g.dec, amp: 1.2 * g.amp, own });
  });
  return { pump };
};

LAY.collapse = (L) => {
  const p = L.p, cue = L.cue, t0 = L.start, t1 = L.endAudio;
  const m = layerOut(L, p.env);
  const n = noise(L, 'brown', t0, t1);
  const lp = filt(L, 'lowpass', 420);
  const rg = gainN(L, 0);
  automate(rg.gain, raggedKeys(cue, 'rag', 0.1, 0.3, 1), L, 2.0);
  n.connect(lp); lp.connect(rg); rg.connect(m);
  const sh = shaperN(L, satCurve(2));
  for (const f of [38, 41]) {
    const o = osc(L, 'sine', f, t0, t1);
    const og = gainN(L, 0.3);
    o.connect(og); og.connect(sh);
  }
  sh.connect(m);
  const list = grainList(cue, 'stone', p.density, (s, r) => ({ s, f: 400 + 2600 * r(), dec: 0.02 + 0.06 * r(), amp: 0.3 + 0.7 * r(), kind: r() < 0.6 ? 'brown' : 'pink' }));
  const pump = makePump(L, list, (g, at, own) => {
    burst(L, m, at, { kind: g.kind, type: 'bandpass', f: g.f, Q: 1.3, att: 0.001, dec: g.dec, amp: 1.6 * g.amp, own });
  });
  return { pump };
};

LAY.water = (L) => {
  const p = L.p, cue = L.cue, t0 = L.start, t1 = L.endAudio;
  const m = layerOut(L, p.env);
  const am = gainN(L, 0);
  automate(am.gain, raggedKeys(cue, 'flow', 0.065, 0.3, 1), L);
  am.connect(m);
  for (const [f, Q, a] of [[900, 0.7, 0.5], [1900, 1.2, 0.4]]) {
    const n = noise(L, 'white', t0, t1);
    const bp = filt(L, 'bandpass', f, Q);
    const g = gainN(L, a);
    n.connect(bp); bp.connect(g); g.connect(am);
  }
  const gu = noise(L, 'brown', t0, t1);
  const gb = filt(L, 'bandpass', 350, 2);
  const gg = gainN(L, 0.8);
  gu.connect(gb); gb.connect(gg); gg.connect(m);
  const list = grainList(cue, 'drop', p.density, (s, r) => ({ s, f: 600 + 1000 * r(), k: 1.5 + 0.5 * r(), len: 0.006 + 0.012 * r(), amp: 0.2 + 0.4 * r() }));
  const pump = makePump(L, list, (g, at, own) => {
    tone(L, m, at, { f: g.f, f1: g.f * g.k, sweep: g.len, att: 0.0005, dec: g.len + 0.008, amp: g.amp, own });
    burst(L, m, at, { kind: 'white', type: 'bandpass', f: 1800, Q: 1, att: 0.0005, dec: 0.01, amp: 0.3 * g.amp, own });
  }, true);
  return { pump };
};

// ---------------------------------------------------------------------------
// Voice: one cue instance (one-shot or layer) with its own level gain and panner
// ---------------------------------------------------------------------------
class Voice {
  constructor(eng, cue, when, level, pan, isLayer) {
    const ctx = eng.ctx;
    this.eng = eng; this.cue = cue; this.id = cue.id; this.bus = cue.bus; this.prio = cue.prio;
    this.isLayer = isLayer; this.layer = null;
    this.start = when; this.end = when + 0.05;
    this.dead = false; this.disposed = false;
    this.nodes = []; this.sources = new Set();
    this.out = ctx.createGain();
    if (isLayer) {
      this.out.gain.value = 0;
      this.out.gain.setValueAtTime(0, when);
      this.out.gain.linearRampToValueAtTime(level, when + 0.03);
    } else this.out.gain.value = level;
    if (ctx.createStereoPanner) { this.panner = ctx.createStereoPanner(); this.panner.pan.value = pan; } else this.panner = ctx.createGain();
    this.out.connect(this.panner);
    this.panner.connect(eng.bus[cue.bus].input);
  }
  track(node) { this.nodes.push(node); return node; }
  play(src, t0, t1, offset, own) {
    t0 = Math.max(0, fin(t0)); t1 = Math.max(t0 + 0.002, fin(t1, t0 + 0.1));
    if (offset >= 0) src.start(t0, offset); else src.start(t0);
    src.stop(t1);
    this.sources.add(src);
    if (t1 > this.end) this.end = t1;
    src.onended = () => {
      this.sources.delete(src);
      try { src.disconnect(); } catch (e) { /* ignore */ }
      if (own) for (const n of own) { try { n.disconnect(); } catch (e) { /* ignore */ } }
      if (this.sources.size === 0) this.dispose();
    };
  }
  kill(at, fade = KILL_FADE) {
    if (this.dead) return;
    this.dead = true;
    at = Math.max(at, this.eng.ctx.currentTime);
    const g = this.out.gain;
    hold(g, at);
    g.linearRampToValueAtTime(0, at + fade);
    const stopAt = at + fade + 0.005;
    for (const s of this.sources) { try { s.stop(stopAt); } catch (e) { /* ignore */ } }
    this.end = Math.min(this.end, stopAt);
  }
  dispose() {
    if (this.disposed) return;
    this.disposed = true; this.dead = true;
    for (const s of this.sources) { try { s.onended = null; s.stop(); } catch (e) { /* ignore */ } try { s.disconnect(); } catch (e) { /* ignore */ } }
    this.sources.clear();
    for (const n of this.nodes) { try { n.disconnect(); } catch (e) { /* ignore */ } }
    this.nodes.length = 0;
    try { this.out.disconnect(); } catch (e) { /* ignore */ }
    try { this.panner.disconnect(); } catch (e) { /* ignore */ }
    this.eng.voices.delete(this);
    this.eng.debug.activeVoices = this.eng.voices.size;
  }
}

// ---------------------------------------------------------------------------
// Engine: graph, buses, lanes and voice management for one (Offline)AudioContext
// ---------------------------------------------------------------------------
const LANE_KEYS = (() => {
  const m = new Map();
  for (const c of CUE_TABLE) {
    if (c.kind !== 'fx') continue;
    if (!m.has(c.target)) m.set(c.target, []);
    m.get(c.target).push(...c.keys);
  }
  for (const k of m.values()) k.sort((a, b) => a[0] - b[0]);
  return m;
})();

class Engine {
  constructor(ctx, o) {
    this.ctx = ctx;
    this.limits = VOICE_LIMITS[o.mobile ? 'mobile' : 'desktop'];
    this.debug = o.debug;
    this.reduced = !!o.reduced;
    this.volume = clamp(fin(o.volume, 0.85), 0, 1);
    this.panResolver = o.panResolver || defaultPan;
    this.voices = new Set();
    this.anchorAudio = 0; this.anchorScene = 0; this.rate = 1;
    this.fmax = Math.min(20000, ctx.sampleRate * 0.45);
    this.noise = buildNoise(ctx);
    this.buildGraph();
  }
  map(s) { return this.anchorAudio + (s - this.anchorScene) / this.rate; }
  sceneAt(a) { return this.anchorScene + (a - this.anchorAudio) * this.rate; }

  buildGraph() {
    const ctx = this.ctx;
    const g = {};
    g.master = ctx.createGain(); g.master.gain.value = this.volume;
    g.shaper = ctx.createWaveShaper(); g.shaper.curve = limiterCurve(); g.shaper.oversample = '2x';
    g.limIn = ctx.createGain(); g.limIn.gain.value = 0.5;
    g.comp = ctx.createDynamicsCompressor();
    g.comp.threshold.value = -12; g.comp.knee.value = 6; g.comp.ratio.value = 3.5;
    g.comp.attack.value = 0.004; g.comp.release.value = 0.2;
    // The compressor adds automatic make-up gain (about +5 dB here); the trim cancels it so
    // quiet material passes at unity and only the big hits are compressed.
    g.trim = ctx.createGain(); g.trim.gain.value = COMP_TRIM;
    g.trim.connect(g.comp);
    g.comp.connect(g.limIn); g.limIn.connect(g.shaper); g.shaper.connect(g.master); g.master.connect(ctx.destination);
    g.world = ctx.createGain();
    g.worldLpf = this.lp(this.fmax);
    g.world.connect(g.worldLpf); g.worldLpf.connect(g.trim);
    const bus = {};
    const duck = () => { const d = ctx.createGain(); d.gain.value = 1; return d; };
    // combat: in -> reduced-mode shelf -> duck -> world
    bus.combat = { input: ctx.createGain(), shelf: ctx.createBiquadFilter(), duck: duck() };
    bus.combat.shelf.type = 'highshelf'; bus.combat.shelf.frequency.value = 3500; bus.combat.shelf.gain.value = this.reduced ? -3 : 0;
    bus.combat.input.connect(bus.combat.shelf); bus.combat.shelf.connect(bus.combat.duck); bus.combat.duck.connect(g.world);
    // magic: in -> duck -> world
    bus.magic = { input: ctx.createGain(), duck: duck() };
    bus.magic.input.connect(bus.magic.duck); bus.magic.duck.connect(g.world);
    // ambience (environment bus): in -> high shelf -> low-pass -> duck -> world
    bus.ambience = { input: ctx.createGain(), shelf: ctx.createBiquadFilter(), lpf: this.lp(this.fmax), duck: duck() };
    bus.ambience.shelf.type = 'highshelf'; bus.ambience.shelf.frequency.value = 2500; bus.ambience.shelf.gain.value = 0;
    bus.ambience.input.connect(bus.ambience.shelf); bus.ambience.shelf.connect(bus.ambience.lpf);
    bus.ambience.lpf.connect(bus.ambience.duck); bus.ambience.duck.connect(g.world);
    // foley: in -> low-pass -> duck -> compressor (bypasses the heavy "deafened" cut)
    bus.foley = { input: ctx.createGain(), lpf: this.lp(this.fmax), duck: duck() };
    bus.foley.input.connect(bus.foley.lpf); bus.foley.lpf.connect(bus.foley.duck); bus.foley.duck.connect(g.trim);
    this.g = g; this.bus = bus;
    this.laneParams = {
      'ambience.lpf': bus.ambience.lpf.frequency, 'ambience.shelf': bus.ambience.shelf.gain,
      'ambience.duck': bus.ambience.duck.gain, 'magic.duck': bus.magic.duck.gain,
      'combat.duck': bus.combat.duck.gain, 'world.lpf': g.worldLpf.frequency, 'foley.lpf': bus.foley.lpf.frequency,
    };
  }
  lp(f) { const b = this.ctx.createBiquadFilter(); b.type = 'lowpass'; b.frequency.value = f; b.Q.value = -3; return b; }

  applyLanes(sceneTime, playing, now) {
    for (const [target, keys] of LANE_KEYS) {
      const param = this.laneParams[target];
      if (!param) continue;
      const isF = target.endsWith('.lpf');
      const cl = (x) => (isF ? clamp(x, 20, this.fmax) : x);
      const v0 = cl(keyValueAt(keys, sceneTime));
      hold(param, now);
      param.linearRampToValueAtTime(v0, now + KILL_FADE);
      if (!playing) continue;
      setAt(param, v0, Math.max(this.anchorAudio, now + KILL_FADE));
      for (const k of keys) {
        if (k[0] <= sceneTime + 1e-6) continue;
        const at = this.map(k[0]);
        if (k[2] === 'exp') expTo(param, cl(k[1]), at); else linTo(param, cl(k[1]), at);
      }
    }
  }
  setVolume(v) {
    this.volume = v;
    const now = this.ctx.currentTime;
    hold(this.g.master.gain, now);
    this.g.master.gain.setTargetAtTime(v, now, 0.03);
  }
  setReduced(on) {
    this.reduced = !!on;
    const p = this.bus.combat.shelf.gain, now = this.ctx.currentTime;
    hold(p, now);
    p.setTargetAtTime(on ? -3 : 0, now, 0.05);
  }
  resolvePan(cue, s) {
    let p = 0;
    try { p = this.panResolver(cue, s); } catch (e) { p = 0; }
    return clamp(fin(+p, 0), -PAN_LIMIT, PAN_LIMIT);
  }
  levelFor(cue) {
    const base = (cue.kind === 'layer' ? LEVEL[cue.sound + '_layer'] : undefined) ?? LEVEL[cue.sound] ?? 0.5;
    const trim = this.reduced && cue.loud ? clamp(fin(cue.params && cue.params.reducedTrim, REDUCED_TRIM), 0.1, 1) : 1;
    return clamp(fin(base * fin(cue.gain, 1) * trim, 0), 0, 4);
  }
  busCount(bus, when) {
    let n = 0;
    for (const v of this.voices) if (!v.dead && v.bus === bus && v.end > when && v.start <= when + LOOKAHEAD) n++;
    return n;
  }
  busFull(bus, when) { return this.busCount(bus, when) >= (this.limits[bus] ?? 8); }
  admit(cue, when) {
    const cap = this.limits[cue.bus] ?? 8;
    let n = 0, victim = null;
    for (const v of this.voices) {
      if (v.dead || v.bus !== cue.bus || v.end <= when || v.start > when + LOOKAHEAD) continue;
      n++;
      if (v.prio < cue.prio && (!victim || v.prio < victim.prio || (v.prio === victim.prio && v.start < victim.start))) victim = v;
    }
    if (n < cap) return true;
    if (victim) { victim.kill(Math.max(this.ctx.currentTime, when - KILL_FADE)); this.debug.stolen++; return true; }
    return cue.prio >= PRIO.CRITICAL;
  }
  noteStart(cue) {
    const st = this.debug.started;
    st[cue.id] = (st[cue.id] || 0) + 1;
    this.debug.totalStarted++;
    this.debug.activeVoices = this.voices.size;
  }
  startOneShot(cue, when) {
    const synth = SYN[cue.sound];
    if (!synth) return null;
    if (!this.admit(cue, when)) { this.debug.dropped++; return null; }
    const ctx = this.ctx;
    const voice = new Voice(this, cue, when, this.levelFor(cue), this.resolvePan(cue, cue.t), false);
    this.voices.add(voice);
    const v = {
      ctx, eng: this, voice, dest: voice.out, panner: voice.panner, cue, p: cue.params || {}, t0: when,
      rate: this.rate, S: 1 / this.rate, rng: rngFor(cue.id), noise: this.noise, soft: this.reduced,
      now: ctx.currentTime, pressure: this.busCount(cue.bus, when) / (this.limits[cue.bus] ?? 8),
    };
    try { synth(v); } catch (e) { console.warn('[audio] synth failed', cue.id, e); voice.kill(ctx.currentTime); voice.dispose(); return null; }
    if (voice.sources.size === 0) { voice.dispose(); return null; }
    this.noteStart(cue);
    return voice;
  }
  startLayer(cue, s0, when) {
    const impl = LAY[cue.sound];
    if (!impl) return null;
    if (!this.admit(cue, when)) { this.debug.dropped++; return null; }
    const ctx = this.ctx;
    const voice = new Voice(this, cue, when, this.levelFor(cue), this.resolvePan(cue, s0), true);
    this.voices.add(voice);
    const L = {
      ctx, eng: this, voice, dest: voice.out, cue, p: cue.params || {}, s0, start: when,
      endAudio: Math.max(when + 0.05, this.map(cue.end + (cue.tail || 0))), map: (s) => this.map(s),
      rate: this.rate, S: 1 / this.rate, rng: rngFor(cue.id), noise: this.noise, soft: this.reduced, now: ctx.currentTime,
    };
    try { voice.layer = impl(L) || {}; } catch (e) { console.warn('[audio] layer failed', cue.id, e); voice.kill(ctx.currentTime); voice.dispose(); return null; }
    this.noteStart(cue);
    return voice;
  }
  pumpLayers(untilScene) {
    for (const v of this.voices) {
      if (v.isLayer && !v.dead && v.layer && v.layer.pump) v.layer.pump(Math.min(untilScene, v.cue.end));
    }
  }
  updatePans(now) {
    const s = this.sceneAt(now);
    for (const v of this.voices) {
      if (!v.isLayer || v.dead || v.cue.src === 'env' || !v.panner.pan) continue;
      v.panner.pan.setTargetAtTime(this.resolvePan(v.cue, s), now, 0.12);
    }
  }
  killAll(at, fade) { for (const v of this.voices) v.kill(at, fade); }
  sweep() {
    const now = this.ctx.currentTime;
    for (const v of [...this.voices]) if (now > v.end + 0.3) v.dispose();
    this.debug.activeVoices = this.voices.size;
  }
  close() {
    for (const v of [...this.voices]) v.dispose();
    for (const n of [this.g.master, this.g.shaper, this.g.limIn, this.g.comp, this.g.trim, this.g.world, this.g.worldLpf]) { try { n.disconnect(); } catch (e) { /* ignore */ } }
    for (const b of Object.values(this.bus)) for (const n of Object.values(b)) { try { n.disconnect(); } catch (e) { /* ignore */ } }
  }
}

function makeDebug() {
  return { started: {}, dropped: 0, activeVoices: 0, scheduledCount: 0, stolen: 0, totalStarted: 0, segment: 0, segments: [] };
}

// sorted schedule (one-shots and layers) by their earliest sounding scene time
const SCHEDULE = CUE_TABLE.filter((c) => c.kind !== 'fx').slice().sort((a, b) => (a.t - (a.pre || 0)) - (b.t - (b.pre || 0)));
const LAYER_CUES = CUE_TABLE.filter((c) => c.kind === 'layer');
function lowerBound(s) {
  let lo = 0, hi = SCHEDULE.length;
  while (lo < hi) { const mid = (lo + hi) >> 1; if (SCHEDULE[mid].t - (SCHEDULE[mid].pre || 0) < s) lo = mid + 1; else hi = mid; }
  return lo;
}

// One playthrough segment: which cues are already scheduled, and the look-ahead scheduling step.
// Shared by the real-time 25 ms tick and by renderOffline (stepped with OfflineAudioContext.suspend).
class Cursor {
  constructor(eng, s0, pick = null, limit = SCENE_DURATION + 1) {
    this.eng = eng; this.s0 = s0; this.pick = pick; this.limit = limit;
    this.scheduled = new Set();
    this.idx = lowerBound(s0 - MAX_PRE);
  }
  // continuous layers already running at s0 start immediately at the right phase
  startActiveLayers() {
    const eng = this.eng, s0 = this.s0;
    for (const cue of LAYER_CUES) {
      if (cue.t < s0 - 1e-6 && s0 < cue.end - 1e-6 && (!this.pick || this.pick(cue))) {
        this.scheduled.add(cue.id);
        eng.startLayer(cue, s0, eng.anchorAudio);
      }
    }
  }
  run(now) {
    const eng = this.eng;
    const horizon = Math.min(this.limit, eng.sceneAt(now + LOOKAHEAD));
    while (this.idx < SCHEDULE.length) {
      const cue = SCHEDULE[this.idx];
      if (cue.t - (cue.pre || 0) > horizon) break;
      this.idx++;
      if (cue.t < this.s0 - 1e-6 || cue.t >= this.limit || this.scheduled.has(cue.id)) continue;
      if (this.pick && !this.pick(cue)) continue;
      this.scheduled.add(cue.id);
      let when = eng.map(cue.t);
      if (when < now) {
        // never a burst of missed one-shots; the critical contacts still play, late
        if (cue.kind !== 'layer' && now - when > LATE_DROP && cue.prio < PRIO.CRITICAL) { eng.debug.dropped++; continue; }
        when = now + 0.005;
      }
      if (cue.kind === 'layer') {
        const sAt = Math.max(cue.t, eng.sceneAt(when));
        if (cue.end > sAt) eng.startLayer(cue, sAt, when);
      } else eng.startOneShot(cue, when);
    }
    eng.pumpLayers(horizon);
    eng.debug.scheduledCount = this.scheduled.size;
  }
}

// ---------------------------------------------------------------------------
// public API
// ---------------------------------------------------------------------------
export class AudioDirector {
  constructor(opts = {}) {
    this._mobile = !!opts.mobile;
    this._ctx = null;
    this._eng = null;
    this._timer = null;
    this._sweepTimer = null;
    this._playing = false;
    this._volume = 0.85;
    this._reduced = false;
    this._panResolver = defaultPan;
    this._cursor = null;
    this._tickN = 0;
    this._lastHeard = -Infinity;
    this._pending = null;
    this._unlocking = null;
    this._disposed = false;
    this.debug = makeDebug();
  }

  get ready() { return !!(this._eng && this._ctx && this._ctx.state === 'running' && !this._disposed); }

  async unlock() {
    if (this._disposed) return false;
    try {
      if (!this._ctx) {
        const AC = globalThis.AudioContext || globalThis.webkitAudioContext;
        if (!AC) return false;
        this._ctx = new AC({ latencyHint: 'interactive' });
        try {   // iOS: a one-sample silent buffer inside the gesture unlocks output
          const b = this._ctx.createBuffer(1, 1, this._ctx.sampleRate);
          const s = this._ctx.createBufferSource();
          s.buffer = b; s.connect(this._ctx.destination); s.onended = () => s.disconnect(); s.start(0);
        } catch (e) { /* ignore */ }
      }
      let resumeP = null;
      if (this._ctx.state !== 'running' && this._ctx.state !== 'closed') { try { resumeP = this._ctx.resume(); } catch (e) { resumeP = null; } }
      if (!this._eng) {
        this._eng = new Engine(this._ctx, { mobile: this._mobile, debug: this.debug, reduced: this._reduced, volume: this._volume, panResolver: this._panResolver });
      }
      if (resumeP) {
        if (!this._unlocking) this._unlocking = Promise.race([Promise.resolve(resumeP).catch(() => {}), new Promise((r) => setTimeout(r, 1500))]);
        await this._unlocking;
        this._unlocking = null;
      }
      if (this._pending) {
        const p = this._pending;
        this._pending = null;
        const adv = p.playing ? ((nowMs() - p.at) / 1000) * p.rate : 0;
        this.sync({ playing: p.playing, sceneTime: p.sceneTime + adv, rate: p.rate });
      }
      return this.ready;
    } catch (e) {
      console.warn('[audio] Web Audio unavailable', e);
      return false;
    }
  }

  setPanResolver(fn) {
    this._panResolver = typeof fn === 'function' ? fn : defaultPan;
    if (this._eng) this._eng.panResolver = this._panResolver;
  }

  sync({ playing = false, sceneTime = 0, rate = 1 } = {}) {
    if (this._disposed) return;
    const s = clamp(fin(+sceneTime, 0), 0, SCENE_DURATION);
    const r = clamp(fin(+rate, 1), 0.05, 4);
    if (!this._eng) { this._pending = { playing: !!playing, sceneTime: s, rate: r, at: nowMs() }; return; }
    const eng = this._eng, ctx = this._ctx, now = ctx.currentTime;
    const endOfFilm = !playing && this._playing && s >= SCENE_DURATION - 0.5 && eng.sceneAt(now) >= SCENE_DURATION - 0.5;
    this._stopTimer();
    eng.killAll(now, endOfFilm ? END_FADE : KILL_FADE);
    const play = !!playing && s < SCENE_DURATION - 1e-6;
    this._playing = play;
    this._cursor = null;
    this._lastHeard = -Infinity;
    const d = this.debug;
    d.segment++;
    d.started = {};
    d.segments.push({ segment: d.segment, sceneTime: s, rate: r, playing: play, started: d.started });
    if (d.segments.length > 64) d.segments.shift();
    eng.rate = r;
    eng.anchorScene = s;
    eng.anchorAudio = now + START_LEAD;
    eng.applyLanes(s, play, now);
    d.scheduledCount = 0;
    if (play) {
      if (ctx.state === 'suspended') { try { ctx.resume(); } catch (e) { /* ignore */ } }
      this._cursor = new Cursor(eng, s);
      this._cursor.startActiveLayers();
      this._tickN = 0;
      this._tick();
      this._timer = setInterval(() => this._tick(), TICK_MS);
    }
    clearTimeout(this._sweepTimer);
    this._sweepTimer = setTimeout(() => { if (this._eng) this._eng.sweep(); }, endOfFilm ? 1400 : 300);
    d.activeVoices = eng.voices.size;
  }

  _tick() {
    const eng = this._eng;
    if (!this._playing || !eng) return;
    try {
      const now = this._ctx.currentTime;
      if (this._cursor) this._cursor.run(now);
      if ((++this._tickN & 3) === 0) { eng.updatePans(now); eng.sweep(); }
      this.debug.activeVoices = eng.voices.size;
      if (eng.sceneAt(now) > SCENE_DURATION + 2) this._stopTimer();
    } catch (e) {
      console.warn('[audio] scheduler error', e);
    }
  }

  _stopTimer() { if (this._timer) { clearInterval(this._timer); this._timer = null; } }

  currentSceneTime() {
    if (!this._playing || !this.ready) return null;
    const ctx = this._ctx, eng = this._eng;
    let heard = NaN;
    if (typeof ctx.getOutputTimestamp === 'function') {
      try {
        const ts = ctx.getOutputTimestamp();
        if (ts && Number.isFinite(ts.contextTime) && ts.contextTime > 0) {
          heard = ts.contextTime;
          if (Number.isFinite(ts.performanceTime) && ts.performanceTime > 0) heard += clamp((nowMs() - ts.performanceTime) / 1000, 0, 0.1);
        }
      } catch (e) { heard = NaN; }
    }
    if (!Number.isFinite(heard)) heard = ctx.currentTime - fin(ctx.outputLatency || ctx.baseLatency || 0, 0);
    let s = clamp(eng.sceneAt(heard), eng.anchorScene, SCENE_DURATION);
    if (s < this._lastHeard) s = this._lastHeard;
    this._lastHeard = s;
    return s;
  }

  setVolume(v) {
    this._volume = clamp(fin(+v, this._volume), 0, 1);
    if (this._eng) this._eng.setVolume(this._volume);
  }

  setReduced(on) {
    this._reduced = !!on;
    if (this._eng) this._eng.setReduced(this._reduced);
  }

  dispose() {
    if (this._disposed) return;
    this._disposed = true;
    this._playing = false;
    this._stopTimer();
    clearTimeout(this._sweepTimer);
    const ctx = this._ctx, eng = this._eng;
    if (eng) {
      eng.killAll(ctx.currentTime);
      setTimeout(() => {
        eng.close();
        try { if (ctx.state !== 'closed') ctx.close(); } catch (e) { /* ignore */ }
      }, 60);
    }
    this._eng = null;
    this.debug.activeVoices = 0;
  }

  // Test / tooling helper: render a scene-time window through the same graph into an AudioBuffer.
  // `only`: optional array of cue ids / sound names (or a predicate) to render in isolation.
  static async renderOffline({ from = 0, to, sampleRate = 44100, rate = 1, mobile = false, reduced = false, volume = 1, panResolver, only } = {}) {
    const OAC = globalThis.OfflineAudioContext || globalThis.webkitOfflineAudioContext;
    if (!OAC) throw new Error('OfflineAudioContext unavailable');
    from = clamp(fin(from, 0), 0, SCENE_DURATION);
    to = clamp(fin(to, from + 6), from, SCENE_DURATION);
    rate = clamp(fin(rate, 1), 0.05, 4);
    const lead = 0.02, tail = 3;
    const length = Math.ceil(((to - from) / rate + lead + tail) * sampleRate);
    const ctx = new OAC(2, length, sampleRate);
    const debug = makeDebug();
    const eng = new Engine(ctx, { mobile, reduced, volume, debug, panResolver });
    eng.rate = rate; eng.anchorScene = from; eng.anchorAudio = lead;
    eng.applyLanes(from, true, 0);
    const pick = typeof only === 'function' ? only : Array.isArray(only) ? (c) => only.includes(c.id) || only.includes(c.sound) : null;
    const cur = new Cursor(eng, from, pick, to);
    cur.startActiveLayers();
    cur.run(0);
    // step like the real-time scheduler so voice limits and node lifetimes match live playback
    const step = 0.1, total = length / sampleRate;
    for (let k = 1; k * step < total - 0.01; k++) {
      ctx.suspend(k * step).then(() => { cur.run(ctx.currentTime); if (k % 4 === 0) eng.sweep(); ctx.resume(); });
    }
    const buffer = await ctx.startRendering();
    return { buffer, debug, from, to, rate, lead };
  }
}

export default AudioDirector;
