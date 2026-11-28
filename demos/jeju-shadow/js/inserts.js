// Detail inserts (Д): large procedural close-ups that a 2.5D rig can't hold at full frame.
import { W, H } from './camera.js';
import { motionTime } from './data.js';
import { mix } from './rig.js';

const TAU = Math.PI * 2;
function h(i, k) { let x = Math.imul(i * 2654435761 + k * 97 + 7, 2246822519); x ^= x >>> 15; return ((Math.imul(x, 3266489917) ^ (x >>> 16)) >>> 0) / 4294967296; }

function rain(g, t, n = 90, alpha = 0.35) {
  const mt = motionTime(t);
  for (let i = 0; i < n; i++) {
    const y = ((h(i, 1) * (H + 300) + mt * (1400 + h(i, 2) * 900)) % (H + 300)) - 150;
    const x = h(i, 3) * (W + 300) - 150 + y * 0.3;
    g.moveTo(x, y).lineTo(x + 10, y + 34 + h(i, 4) * 30).stroke({ width: 1 + h(i, 5) * 2, color: 0x9db0cc, alpha: alpha * (0.4 + h(i, 6) * 0.6) });
  }
}

function tomoe(g, cx, cy, r, a, color) {
  const x = cx + Math.cos(a) * r, y = cy + Math.sin(a) * r;
  g.circle(x, y, r * 0.22).fill({ color });
  const pts = [];
  for (let i = 0; i <= 10; i++) { const u = i / 10; const aa = a + 0.2 + u * 0.9; const rr = r * (0.22 - u * 0.2); pts.push(cx + Math.cos(aa) * (r + rr * 0.3), cy + Math.sin(aa) * (r + rr * 0.3) + (1 - u) * 0); }
  pts.push(x + Math.cos(a + 1.2) * r * 0.2, y + Math.sin(a + 1.2) * r * 0.2);
  g.poly(pts, true).fill({ color });
}

/** Iris pattern. kind: 'tomoe' | 'ems' | 'rinnegan' | 'jinwoo'; m = morph 0..1 toward the next pattern */
export function iris(g, gl, cx, cy, R, kind, t, opt = {}) {
  const focus = opt.focus ?? 1;
  if (kind === 'rinnegan') {
    g.circle(cx, cy, R).fill({ color: 0xbca8e8 });
    for (let i = 1; i <= 4; i++) g.circle(cx, cy, R * i / 4.6).stroke({ width: Math.max(1.5, R * 0.035), color: 0x332347 });
    for (let i = 0; i < 6; i++) { const ring = i < 3 ? R * 0.43 : R * 0.65; tomoe(g, cx, cy, ring, (i % 3) * TAU / 3 + (i < 3 ? 0.4 : 1.4), 0x332347); }
    g.circle(cx, cy, R * 0.09).fill({ color: 0x332347 });
    gl.circle(cx, cy, R * 1.25).fill({ color: 0xd8c8ff, alpha: 0.25 * focus });
    return;
  }
  if (kind === 'jinwoo') {
    g.circle(cx, cy, R).fill({ color: mix(0x2b2638, 0x9c55f5, opt.peak ?? 1) });
    g.circle(cx, cy, R * 0.72).fill({ color: mix(0x1a1624, 0xcc9cff, opt.peak ?? 1) });
    g.circle(cx, cy, R * 0.28).fill({ color: 0x0a0812 });
    gl.circle(cx, cy, R * 1.5).fill({ color: 0x9c55f5, alpha: 0.45 * (opt.peak ?? 1) });
    return;
  }
  g.circle(cx, cy, R).fill({ color: 0xd92036 });
  g.circle(cx, cy, R * 0.62).stroke({ width: Math.max(1.5, R * 0.05), color: 0x7a0f1c, alpha: 0.8 });
  const m = opt.morph ?? (kind === 'ems' ? 1 : 0);
  const spin = opt.spin ?? 0;
  if (m < 1) {
    // three tomoe on the ring; morph draws them inward toward the blades
    for (let i = 0; i < 3; i++) tomoe(g, cx, cy, R * (0.62 - m * 0.25), spin + i * TAU / 3, 0x120b15);
    g.circle(cx, cy, R * (0.2 + 0.1 * (1 - focus))).fill({ color: 0x120b15 });
  }
  if (m > 0) {
    // EMS: a separate drawn pattern (three long curved blades through an inner ring), not tomoe
    const a0 = spin * 0.3;
    for (let i = 0; i < 3; i++) {
      const a = a0 + i * TAU / 3;
      const pts = [];
      for (let j = 0; j <= 14; j++) { const u = j / 14; const aa = a + u * 1.9; const rr = R * (0.08 + 0.86 * u); pts.push(cx + Math.cos(aa) * rr, cy + Math.sin(aa) * rr); }
      for (let j = 14; j >= 0; j--) { const u = j / 14; const aa = a + u * 1.9 + 0.32 * (1 - u * 0.7); const rr = R * (0.08 + 0.80 * u); pts.push(cx + Math.cos(aa) * rr, cy + Math.sin(aa) * rr); }
      g.poly(pts, true).fill({ color: 0x120b15, alpha: m });
    }
    g.circle(cx, cy, R * 0.34).stroke({ width: Math.max(2, R * 0.06), color: 0x120b15, alpha: m });
    g.circle(cx, cy, R * 0.12).fill({ color: 0x120b15, alpha: m });
  }
  gl.circle(cx, cy, R * 1.3).fill({ color: 0xff2d43, alpha: 0.22 * focus });
}

function eyeShape(g, gl, cx, cy, w, hgt, open, irisFn, skin) {
  // sclera + iris clipped by lids (approximate with an almond polygon and lid overlays)
  const lid = Math.max(0.5, hgt * open);
  const upY = (u) => cy - Math.sin(u * Math.PI) * lid, loY = (u) => cy + Math.sin(u * Math.PI) * lid * 0.75;
  const pts = [];
  for (let i = 0; i <= 24; i++) { const u = i / 24; pts.push(cx - w + 2 * w * u, upY(u)); }
  for (let i = 24; i >= 0; i--) { const u = i / 24; pts.push(cx - w + 2 * w * u, loY(u)); }
  g.poly(pts, true).fill({ color: 0xf1e9e4 });
  if (open > 0.05) irisFn();
  // lids (skin) mask the iris outside the almond: upper region, then lower region
  const up = [cx - w * 1.4, cy - hgt * 2.4, cx + w * 1.4, cy - hgt * 2.4, cx + w * 1.4, cy, cx + w, cy];
  for (let i = 24; i >= 0; i--) { const u = i / 24; up.push(cx - w + 2 * w * u, upY(u)); }
  up.push(cx - w * 1.4, cy);
  g.poly(up, true).fill({ color: skin });
  const low = [cx - w * 1.4, cy + hgt * 2.4, cx + w * 1.4, cy + hgt * 2.4, cx + w * 1.4, cy, cx + w, cy];
  for (let i = 24; i >= 0; i--) { const u = i / 24; low.push(cx - w + 2 * w * u, loY(u)); }
  low.push(cx - w * 1.4, cy);
  g.poly(low, true).fill({ color: skin });
  // lash line
  const lash = [];
  for (let i = 0; i <= 24; i++) { const u = i / 24; lash.push(cx - w * 1.05 + 2.1 * w * u, cy - Math.sin(u * Math.PI) * lid - 2); }
  g.poly(lash, false).stroke({ width: Math.max(3, hgt * 0.12), color: 0x07080d, cap: 'round' });
}

export function drawInsert(g, gl, kind, t, extra = {}) {
  const bg = kind === 'handJ' ? 0x0d0f16 : 0x141822;
  g.rect(0, 0, W, H).fill({ color: bg });
  if (kind === 'eyeS' || kind === 'eyeSL' || kind === 'eyesS') {
    const skin = 0xd9bcb1;
    g.rect(0, 0, W, H).fill({ color: skin });
    for (let i = 0; i < 8; i++) g.rect(0, i * 40, W, 40).fill({ color: 0x2a2c38, alpha: 0.5 * (1 - i / 8) });
    for (let i = 0; i < 6; i++) g.rect(0, H - (i + 1) * 45, W, 45).fill({ color: 0x5a4446, alpha: 0.28 * (1 - i / 6) });
    // hair strands across the frame
    for (let i = 0; i < 9; i++) {
      const x = 120 + i * 190 + Math.sin(t * 2 + i) * 6;
      g.poly([x, -20, x + 70, -20, x + 140 + i * 6, 260 + h(i, 1) * 180, x + 40, 120], true).fill({ color: 0x10121c });
    }
    const pairs = kind === 'eyesS' ? [[W * 0.3, 'R'], [W * 0.7, 'L']] : [[W * 0.5, kind === 'eyeSL' ? 'L' : 'R']];
    for (const [cx, side] of pairs) {
      const cy = H * 0.56;
      const w = kind === 'eyesS' ? 300 : 520, hg = kind === 'eyesS' ? 105 : 175;
      let kindI = 'tomoe', opt = {}, open = 1;
      if (kind === 'eyeS') { const u = Math.min(1, (t - 10.8) / 0.4); opt = { focus: u, spin: u * 2.2 }; open = 0.85 + 0.15 * u; }
      if (kind === 'eyesS') { const m = Math.min(1, Math.max(0, (t - 53.2) / 0.18)); opt = { morph: m, spin: (t - 52.9) * 3, focus: 1 }; }
      if (kind === 'eyeSL') { if (side === 'L') { kindI = t >= 94.0 ? 'rinnegan' : 'ems'; open = t < 93.75 ? 0.08 : Math.min(1, (t - 93.75) / 0.35); } else kindI = 'ems'; opt = { morph: 1, focus: 1 }; }
      eyeShape(g, gl, cx, cy, w, hg, open, () => iris(g, gl, cx + (side === 'L' ? -1 : 1) * w * 0.05, cy + hg * 0.08, hg * 1.05, kindI, t, opt), skin);
      // brow
      g.poly([cx - w * 1.1, cy - hg * 2.0, cx + w * 1.1, cy - hg * 2.25, cx + w * 1.05, cy - hg * 1.75, cx - w * 1.05, cy - hg * 1.6], true).fill({ color: 0x1a1a24 });
    }
    if (kind === 'eyesS' && t > 53.2) gl.rect(0, 0, W, H).fill({ color: 0x6332a0, alpha: 0.08 });
    rain(g, t, 60, 0.25);
  } else if (kind === 'eyesFace') {
    // 128.6 / 129.0: opposed close-ups — Sasuke (EMS right, Rinnegan left, blood on cheek) and Jin-Woo (peak glow)
    const who = extra.who || 'S';
    const skin = who === 'S' ? 0xe4c7bc : 0xdfc8c0;
    g.rect(0, 0, W, H).fill({ color: who === 'S' ? 0x1b1530 : 0x120b1e });
    const cx = W * 0.5, cy = H * 0.55, fw = 760, fh = 980;
    g.ellipse(cx, cy + 120, fw * 0.62, fh * 0.62).fill({ color: skin });
    const eyes = who === 'S' ? [[cx - 230, 'rinnegan'], [cx + 230, 'ems']] : [[cx - 230, 'jinwoo'], [cx + 230, 'jinwoo']];
    for (const [ex, k] of eyes) eyeShape(g, gl, ex, cy - 20, 150, 52, 0.9, () => iris(g, gl, ex, cy - 14, 50, k, t, { morph: 1, peak: 1, focus: 1 }), skin);
    for (const [ex] of eyes) g.poly([ex - 170, cy - 120, ex + 170, cy - 140 + (ex < cx ? 30 : -10), ex + 160, cy - 100, ex - 160, cy - 90], true).fill({ color: 0x14141c });
    if (who === 'S') { g.moveTo(cx + 250, cy + 40).lineTo(cx + 262, cy + 260).stroke({ width: 10, color: 0x8e1220 }); }
    // hair
    const hc = who === 'S' ? 0x10121c : 0x0c0d14;
    g.poly([cx - 520, -20, cx + 520, -20, cx + 470, cy - 200, cx + 300, cy - 150, cx + 120, cy - 240, cx - 60, cy - 150, cx - 260, cy - 230, cx - 470, cy - 120], true).fill({ color: hc });
    if (who === 'S') g.poly([cx + 330, cy - 200, cx + 470, cy - 160, cx + 420, cy + 260, cx + 360, cy + 40], true).fill({ color: hc });
    if (who === 'J') for (let i = 0; i < 18; i++) { const a = h(i, 3) * TAU; gl.circle(cx + Math.cos(a) * 640, cy + Math.sin(a) * 420, 60 + h(i, 4) * 90).fill({ color: 0x302044, alpha: 0.35 }); }
    rain(g, t, 80, 0.3);
  } else if (kind === 'handJ') {
    // 71.80: the second paid rebuild — fingers tense, the mana smoke around the hand is visibly thinner
    const cx = W * 0.5, cy = H * 0.56;
    const u = Math.min(1, (t - 71.75) / 0.5);
    for (let i = 0; i < 40; i++) {
      const a = h(i, 1) * TAU, r = 260 + h(i, 2) * 320 + u * 120;
      gl.circle(cx + Math.cos(a) * r, cy + Math.sin(a) * r * 0.6, 40 + h(i, 3) * 80).fill({ color: 0x302044, alpha: 0.32 * (1 - u * 0.7) });
    }
    g.roundRect(cx - 600, cy + 40, 520, 230, 90).fill({ color: 0x11141d });
    g.roundRect(cx - 160, cy - 60, 360, 300, 120).fill({ color: 0xdfc8c0 });
    for (let i = 0; i < 4; i++) {
      const fx = cx + 120 + i * 18, fy = cy - 40 + i * 70;
      const curl = 0.4 + u * 0.5;
      g.poly([fx, fy, fx + 230 - curl * 80, fy - 30 + curl * 40, fx + 260 - curl * 120, fy + 30 + curl * 70, fx, fy + 55], true).fill({ color: 0xdfc8c0 }).stroke({ width: 4, color: 0x07080d });
    }
    g.poly([cx - 40, cy - 60, cx + 140, cy - 200, cx + 210, cy - 160, cx + 40, cy + 10], true).fill({ color: 0xdfc8c0 }).stroke({ width: 4, color: 0x07080d });
    // veins of drained mana
    for (let i = 0; i < 5; i++) g.moveTo(cx - 140, cy + 40 + i * 35).lineTo(cx + 120, cy + 10 + i * 40).stroke({ width: 3, color: 0x7754b5, alpha: 0.6 * (1 - u) });
    rain(g, t, 50, 0.2);
  }
}
