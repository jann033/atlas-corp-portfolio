// CharacterRig: pose → joints (2-bone IK for arms and legs), then layered vector drawing per character.
// Local plane: f = forward, y = up (metres). Screen: u = O.u + f·k·sF, v = O.v − y·k.
// "Near" side = the side facing the camera: a character facing screen-right shows its right side.

const D2R = Math.PI / 180;
const clamp = (v, a, b) => Math.max(a, Math.min(b, v));

export const PAL = {
  outline: 0x07080d,
  sasuke: { hair: 0x10121c, suit: 0x343640, suitLo: 0x24252e, metal: 0x646575, belt: 0x493047, skin: 0xe4c7bc, skinLo: 0xb89a92, pants: 0x1c1d26, boots: 0x15161d, collar: 0x3d3f4b },
  jinwoo: { hair: 0x0c0d14, coat: 0x11141d, coatLo: 0x0a0c12, inner: 0x242a36, skin: 0xdfc8c0, skinLo: 0xb49e98, pants: 0x161a24, boots: 0x0d0f15, kasaka: 0x658f8d, demon: 0xb9bacb, dark: 0x242131 },
  igris: { armor: 0x4b202a, armorLo: 0x2e1720, edge: 0x9a5362, plume: 0x9e2944, cape: 0x201522, eye: 0xd5b2ff, metal: 0x9c9ca9, aura: 0x6a46ad },
  iron: { armor: 0x242030, armorLo: 0x18151f, edge: 0x8d73b6, eye: 0xc8b2ff },
  beru: { chitin: 0x171221, deep: 0x050509, joint: 0x6333a8, eye: 0xb171ff, peak: 0xa66aff, core: 0xf2d9ff, wing: 0x8e6ad8 },
  tank: { fur: 0x171423, edge: 0x694da1, eye: 0xc4a6ff },
  inf: { body: 0x100d18, edge: 0x7754b5, eye: 0xcc9cff },
};

function ik(A, B, a, b, preferForward, preferDown) {
  let dx = B[0] - A[0], dy = B[1] - A[1];
  let d = Math.hypot(dx, dy);
  if (d < 1e-6) { dx = 0; dy = -1; d = 1e-6; }
  const dd = clamp(d, Math.abs(a - b) + 1e-4, a + b - 1e-4);
  const base = Math.atan2(dy, dx);
  const ang = Math.acos(clamp((a * a + dd * dd - b * b) / (2 * a * dd), -1, 1));
  const j1 = [A[0] + a * Math.cos(base + ang), A[1] + a * Math.sin(base + ang)];
  const j2 = [A[0] + a * Math.cos(base - ang), A[1] + a * Math.sin(base - ang)];
  let j;
  if (preferDown) j = j1[1] < j2[1] ? j1 : j2;
  else j = (j1[0] > j2[0]) === preferForward ? j1 : j2;
  const end = [A[0] + dx / d * dd, A[1] + dy / d * dd];
  return [j, end];
}

/** Joint positions in local metres. opts: { groundOff(f) → metres, breath (0..1), t } */
export function computeRig(H, pose, opts = {}) {
  const P = [pose.P[0] * H, pose.P[1] * H];
  const breath = opts.breath ? Math.sin((opts.t || 0) * (opts.breathRate || 1.6) * Math.PI * 2) * opts.breath * 0.006 * H : 0;
  const sp = pose.sp * D2R;
  const sd = [Math.sin(sp), Math.cos(sp)];
  const neck = [P[0] + sd[0] * 0.30 * H, P[1] + sd[1] * 0.30 * H + breath];
  const sh = [P[0] + sd[0] * 0.272 * H - Math.cos(sp) * 0.004 * H, P[1] + sd[1] * 0.272 * H + breath];
  const ha = (pose.sp * 0.35 + pose.hd) * D2R;
  const hd = [Math.sin(ha), Math.cos(ha)];
  const headC = [neck[0] + hd[0] * 0.088 * H, neck[1] + hd[1] * 0.088 * H];
  const thigh = 0.258 * H, shin = 0.252 * H, upper = 0.182 * H, fore = 0.165 * H;
  const go = opts.groundOff || (() => 0);
  const footT = (ft) => { const f = ft[0] * H; let y = ft[1] * H; if (!pose.rot && ft[1] < 0.07) y += go(f); return [f, y]; };
  const hipN = [P[0] + 0.006 * H, P[1]], hipF = [P[0] - 0.012 * H, P[1] + 0.004 * H];
  const [kR, aR] = ik(hipN, footT(pose.fR), thigh, shin, true);
  const [kL, aL] = ik(hipF, footT(pose.fL), thigh, shin, true);
  const shN = sh, shF = [sh[0] - 0.02 * H * Math.cos(sp), sh[1] + 0.006 * H];
  const [eR, hR] = ik(shN, [pose.R[0] * H, pose.R[1] * H], upper, fore, !!pose.eR, !pose.eR);
  const [eL, hL] = ik(shF, [pose.L[0] * H, pose.L[1] * H], upper, fore, !!pose.eL, !pose.eL);
  const r = { H, P, neck, sh, shN, shF, headC, hd, ha, sp, hipN, hipF, kR, aR, kL, aL, eR, hR, eL, hL, wR: pose.wR, wL: pose.wL, ex: pose.ex, rot: pose.rot || 0 };
  if (r.rot) {
    const c = Math.cos(r.rot * D2R), s = Math.sin(r.rot * D2R);
    const rotp = (q) => { const dx = q[0] - P[0], dy = q[1] - P[1]; return [P[0] + dx * c + dy * s, P[1] - dx * s + dy * c]; };
    for (const k of ['neck', 'sh', 'shN', 'shF', 'headC', 'hipN', 'hipF', 'kR', 'aR', 'kL', 'aL', 'eR', 'hR', 'eL', 'hL']) r[k] = rotp(r[k]);
    r.hd = [hd[0] * c + hd[1] * s, -hd[0] * s + hd[1] * c];
    r.ha = Math.atan2(r.hd[0], r.hd[1]);
    r.sp = sp + r.rot * D2R;
    r.wR -= r.rot; r.wL -= r.rot;
  }
  return r;
}

// ── drawing primitives on a Pixi Graphics, in screen px ──
export function makeView(u, v, k, sF) { return { u, v, k, sF, S: (q) => [u + q[0] * k * sF, v - q[1] * k] }; }

function polyS(g, view, pts, color, alpha, ol, olA = 1, lw) {
  const flat = [];
  for (const q of pts) { const s = view.S(q); flat.push(s[0], s[1]); }
  g.poly(flat, true).fill({ color, alpha });
  if (ol) g.stroke({ width: lw ?? ol, color: PAL.outline, alpha: olA * alpha, join: 'round' });
}
function limbPts(A, J, B, wA, wJ, wB) {
  const n = (p, q) => { const dx = q[0] - p[0], dy = q[1] - p[1], l = Math.hypot(dx, dy) || 1; return [-dy / l, dx / l]; };
  const n1 = n(A, J), n2 = n(J, B);
  const nj = [(n1[0] + n2[0]) / 2, (n1[1] + n2[1]) / 2], lj = Math.hypot(nj[0], nj[1]) || 1;
  nj[0] /= lj; nj[1] /= lj;
  return [[A[0] + n1[0] * wA, A[1] + n1[1] * wA], [J[0] + nj[0] * wJ, J[1] + nj[1] * wJ], [B[0] + n2[0] * wB, B[1] + n2[1] * wB],
    [B[0] - n2[0] * wB, B[1] - n2[1] * wB], [J[0] - nj[0] * wJ, J[1] - nj[1] * wJ], [A[0] - n1[0] * wA, A[1] - n1[1] * wA]];
}
function segPts(A, B, wA, wB) {
  const dx = B[0] - A[0], dy = B[1] - A[1], l = Math.hypot(dx, dy) || 1, nx = -dy / l, ny = dx / l;
  return [[A[0] + nx * wA, A[1] + ny * wA], [B[0] + nx * wB, B[1] + ny * wB], [B[0] - nx * wB, B[1] - ny * wB], [A[0] - nx * wA, A[1] - ny * wA]];
}
function circS(g, view, q, r, color, alpha, ol) {
  const s = view.S(q); g.circle(s[0], s[1], Math.max(0.5, r * view.k)).fill({ color, alpha });
  if (ol) g.stroke({ width: ol, color: PAL.outline, alpha });
}
const add = (a, b, s = 1) => [a[0] + b[0] * s, a[1] + b[1] * s];
const dirA = (deg) => [Math.cos(deg * D2R), Math.sin(deg * D2R)];
export function shade(c, m) { const r = ((c >> 16) & 255) * m, g = ((c >> 8) & 255) * m, b = (c & 255) * m; return (clamp(r | 0, 0, 255) << 16) | (clamp(g | 0, 0, 255) << 8) | clamp(b | 0, 0, 255); }
export function mix(a, b, u) { const ar = (a >> 16) & 255, ag = (a >> 8) & 255, ab = a & 255, br = (b >> 16) & 255, bg = (b >> 8) & 255, bb = b & 255; return ((ar + (br - ar) * u) << 16) | ((ag + (bg - ag) * u) << 8) | (ab + (bb - ab) * u); }

// torso polygon (local) from rig
function torsoPts(r, H, front = 1, back = 1, bottom = 0) {
  const sp = r.sp, s = [Math.sin(sp), Math.cos(sp)], n = [Math.cos(sp), -Math.sin(sp)];
  const at = (u, o) => [r.P[0] + s[0] * u * 0.30 * H + n[0] * o * H, r.P[1] + s[1] * u * 0.30 * H + n[1] * o * H];
  return [at(-0.10 - bottom, 0.052 * front), at(0.30, 0.042 * front), at(0.66, 0.060 * front), at(0.92, 0.042 * front), at(1.0, 0.02),
    at(1.0, -0.028), at(0.90, -0.058 * back), at(0.58, -0.048 * back), at(0.30, -0.044 * back), at(0.02, -0.062 * back), at(-0.12 - bottom, -0.04 * back)];
}

// ── weapons ──
export function drawKatana(g, gl, view, hand, angDeg, opt = {}) {
  const d = dirA(angDeg), n = [-d[1], d[0]];
  const ol = opt.ol ?? 1.6;
  const handleBack = add(hand, d, -0.13), guard = add(hand, d, 0.13);
  const tip = add(guard, d, 0.78);
  const curve = (u) => add(add(guard, d, 0.78 * u), n, 0.03 * Math.sin(u * Math.PI * 0.9) * -1);
  // blade
  const pts = [];
  const N = 8;
  for (let i = 0; i <= N; i++) pts.push(add(curve(i / N), n, 0.012 * (1 - i / N * 0.6)));
  pts.push(tip);
  for (let i = N; i >= 0; i--) pts.push(add(curve(i / N), n, -0.009 * (1 - i / N * 0.6)));
  polyS(g, view, pts, opt.charged ? 0xd9f6ff : 0xc4ccd8, opt.alpha ?? 1, ol, 0.9);
  // edge highlight
  const e0 = view.S(add(curve(0.05), n, -0.006)), e1 = view.S(add(curve(0.95), n, -0.004));
  g.moveTo(e0[0], e0[1]).lineTo(e1[0], e1[1]).stroke({ width: Math.max(1, view.k * 0.004), color: 0xffffff, alpha: 0.55 * (opt.alpha ?? 1) });
  // handle + guard
  polyS(g, view, segPts(handleBack, guard, 0.016, 0.017), 0x1a1a22, opt.alpha ?? 1, ol);
  const gs = view.S(guard);
  g.ellipse(gs[0], gs[1], Math.max(1.5, 0.026 * view.k), Math.max(1.5, 0.026 * view.k)).fill({ color: 0x646575, alpha: opt.alpha ?? 1 }).stroke({ width: ol, color: PAL.outline, alpha: opt.alpha ?? 1 });
  if (opt.charged && gl) { const a = view.S(guard), b = view.S(tip); gl.moveTo(a[0], a[1]).lineTo(b[0], b[1]).stroke({ width: 0.05 * view.k, color: 0x6ce4ff, alpha: 0.6 }); }
  return { guard, tip };
}
export function drawSheath(g, view, hip, angDeg, withHandle, alpha = 1, ol = 1.6) {
  const d = dirA(angDeg);
  const mouth = hip, end = add(hip, d, 0.86);
  polyS(g, view, segPts(mouth, end, 0.021, 0.017), 0x1b1c26, alpha, ol);
  polyS(g, view, segPts(add(mouth, d, -0.02), add(mouth, d, 0.05), 0.024, 0.024), 0x646575, alpha, ol);
  if (withHandle) {
    const hb = add(mouth, d, -0.28);
    polyS(g, view, segPts(hb, add(mouth, d, -0.02), 0.016, 0.017), 0x1a1a22, alpha, ol);
    const gs = view.S(add(mouth, d, -0.03));
    g.circle(gs[0], gs[1], Math.max(1.5, 0.025 * view.k)).fill({ color: 0x646575, alpha }).stroke({ width: ol, color: PAL.outline, alpha });
  }
}
export function drawDagger(g, view, hand, angDeg, kind, alpha = 1, ol = 1.5, glow) {
  const d = dirA(angDeg), n = [-d[1], d[0]];
  const len = kind === 'demon' ? 0.48 : 0.40;
  const base = add(hand, d, 0.05), tip = add(base, d, len - 0.08);
  const col = kind === 'demon' ? PAL.jinwoo.demon : PAL.jinwoo.kasaka;
  const pts = [];
  if (kind === 'demon') {
    pts.push(add(base, n, 0.022));
    for (let i = 1; i <= 5; i++) { const q = add(base, d, (len - 0.08) * i / 6); pts.push(add(q, n, (i % 2 ? 0.03 : 0.018) * (1 - i / 7))); }
    pts.push(tip);
    pts.push(add(add(base, d, (len - 0.08) * 0.7), n, -0.012));
    pts.push(add(base, n, -0.02));
  } else {
    pts.push(add(base, n, 0.016), add(add(base, d, (len - 0.08) * 0.5), n, 0.026), add(tip, n, 0.01), tip, add(add(base, d, (len - 0.08) * 0.6), n, -0.004), add(base, n, -0.016));
  }
  polyS(g, view, pts, col, alpha, ol, 0.9);
  polyS(g, view, segPts(add(hand, d, -0.07), add(hand, d, 0.05), 0.014, 0.015), PAL.jinwoo.dark, alpha, ol);
  if (glow) { const a = view.S(base), b = view.S(tip); glow.moveTo(a[0], a[1]).lineTo(b[0], b[1]).stroke({ width: Math.max(2, 0.03 * view.k), color: 0x9c55f5, alpha: 0.35 * alpha }); }
}

// ── marks / damage (appear at authored times and never roll back) ──
function marksFor(id, t) {
  const m = [];
  if (id === 'sasuke') {
    if (t >= 7.40) m.push('cheek');
    if (t >= 20.30) m.push('sleeve');
    if (t >= 28.00) m.push('shoulder');
    if (t >= 57.00) m.push('collar');
    if (t >= 84.20) m.push('leg');
    if (t >= 126.60) m.push('blood');
    if (t >= 132.10) m.push('torn');
  } else if (id === 'jinwoo') {
    if (t >= 5.60) m.push('shoulderCut');
    if (t >= 47.20) m.push('burnHem');
    if (t >= 69.40) m.push('charSleeve');
    if (t >= 77.00) m.push('shoulderCut2');
    if (t >= 107.40) m.push('dust');
    if (t >= 132.10) m.push('torn');
  }
  return m;
}

// ── heads ──
function headPts(C, up, r, sc = 1) {
  const fw = [up[1], -up[0]];
  const P = (a, b) => [C[0] + fw[0] * a * r + up[0] * b * r, C[1] + fw[1] * a * r + up[1] * b * r];
  return { P, pts: [P(-0.62, 0.86), P(0.05, 1.02), P(0.66, 0.74), P(0.92, 0.34), P(0.96, 0.10), P(1.13 * sc, -0.06), P(0.98, -0.20), P(1.0, -0.34), P(0.9, -0.52), P(0.78, -0.74), P(0.42, -0.86), P(0.05, -0.80), P(-0.32, -0.62), P(-0.80, -0.22), P(-0.96, 0.18), P(-0.86, 0.56)] };
}

function drawEye(g, gl, view, P, r, kind, ex, eyes, t, alphaMul, lids) {
  const k = view.k * r;
  const c = view.S(P(0.6, 0.12));
  const w = Math.max(1.2, 0.30 * k), h = Math.max(0.8, 0.15 * k * (1 - (lids || 0)));
  let iris = 0x2a2a36, glowC = 0, glowA = 0;
  if (kind === 'sasuke') {
    if (eyes.vis === 'tomoe' || eyes.vis === 'ems') { iris = 0xd92036; glowC = 0xff2d43; glowA = 0.75 * eyes.glow; }
    else if (eyes.vis === 'rinnegan') { iris = 0xbca8e8; glowC = 0xd8c8ff; glowA = 0.55 * eyes.glow; }
    if (eyes.glow < 0.05) iris = 0x3a2a30;
  } else if (kind === 'jinwoo') {
    iris = eyes.peak ? 0xcc9cff : 0x2b2638; if (eyes.peak) { glowC = 0x9c55f5; glowA = 0.8 * eyes.peak; }
  }
  if (k > 18) {
    g.ellipse(c[0], c[1], w, h).fill({ color: 0xf3ece8, alpha: alphaMul });
    g.ellipse(c[0] + w * 0.25 * view.sF, c[1], h * 0.95, h * 0.95).fill({ color: iris, alpha: alphaMul });
    if (kind === 'sasuke' && eyes.vis !== 'rinnegan' && k > 40) g.circle(c[0] + w * 0.25 * view.sF, c[1], h * 0.35).fill({ color: 0x120b15, alpha: alphaMul });
    // upper lid line
    g.moveTo(c[0] - w, c[1] - h * 0.2).quadraticCurveTo(c[0], c[1] - h * 1.5, c[0] + w * 1.05 * view.sF * 1, c[1] - h * 0.1);
    g.stroke({ width: Math.max(1.2, 0.07 * k), color: PAL.outline, alpha: alphaMul });
    // brow
    const tilt = ex === 3 || ex === 1 ? 0.28 : ex === 2 ? -0.2 : 0.08;
    const b0 = view.S(P(0.38, 0.42 + tilt * 0.2)), b1 = view.S(P(0.86, 0.38 - tilt * 0.3));
    g.moveTo(b0[0], b0[1]).lineTo(b1[0], b1[1]).stroke({ width: Math.max(1, 0.09 * k), color: PAL.outline, alpha: alphaMul });
  } else {
    g.circle(c[0], c[1], Math.max(0.9, 0.16 * k)).fill({ color: glowA ? iris : 0x1b1b22, alpha: alphaMul });
  }
  if (glowA > 0.01 && gl) {
    gl.circle(c[0] + w * 0.2 * view.sF, c[1], Math.max(2.5, 0.55 * k)).fill({ color: glowC, alpha: glowA * 0.55 * alphaMul });
    gl.circle(c[0] + w * 0.2 * view.sF, c[1], Math.max(1.2, 0.22 * k)).fill({ color: 0xffffff, alpha: glowA * 0.35 * alphaMul });
  }
}

function drawMouth(g, view, P, r, ex, alpha) {
  const k = view.k * r; if (k < 22) return;
  const a = view.S(P(0.74, -0.40)), b = view.S(P(0.97, -0.37));
  if (ex === 2 || ex === 4) {
    const c = view.S(P(0.9, -0.46));
    g.poly([a[0], a[1], b[0], b[1], c[0], c[1]], true).fill({ color: 0x3a1f22, alpha });
  } else {
    g.moveTo(a[0], a[1]).lineTo(b[0], b[1]).stroke({ width: Math.max(1, 0.05 * k), color: 0x5b3a3a, alpha });
  }
}

// ── hair ──
function sasukeHair(g, view, C, up, r, wind, alpha, back) {
  const fw = [up[1], -up[0]];
  const P = (a, b) => [C[0] + fw[0] * a * r + up[0] * b * r, C[1] + fw[1] * a * r + up[1] * b * r];
  const w = wind;
  if (back) {
    // 4 back spike groups (the silhouette)
    const groups = [[-0.4, 1.05, -1.65 - w, 1.55], [-0.7, 0.75, -1.95 - w, 1.0], [-0.85, 0.35, -1.85 - w * 0.8, 0.42], [-0.7, 0.0, -1.5 - w * 0.6, -0.12]];
    for (const [a, b, ta, tb] of groups) polyS(g, view, [P(a + 0.5, b + 0.05), P(ta, tb), P(a - 0.05, b - 0.38), P(a + 0.35, b - 0.4)], PAL.sasuke.hair, alpha, 1.6);
    polyS(g, view, [P(-0.9, 0.2), P(-0.75, 0.85), P(0.0, 1.12), P(0.6, 0.95), P(0.75, 0.62), P(-0.2, 0.55)], PAL.sasuke.hair, alpha, 1.6);
  } else {
    // long front bangs framing the face
    polyS(g, view, [P(0.2, 1.0), P(0.86, 0.72), P(1.02, 0.25 - w * 0.05), P(0.95, -0.35), P(0.78, 0.18), P(0.62, 0.55), P(0.42, 0.28), P(0.3, 0.75)], PAL.sasuke.hair, alpha, 1.4);
    polyS(g, view, [P(-0.05, 0.6), P(0.18, 0.45), P(0.12, -0.55), P(-0.04, -0.1)], PAL.sasuke.hair, alpha, 1.3);
  }
}
function jinwooHair(g, view, C, up, r, wind, alpha, back) {
  const fw = [up[1], -up[0]];
  const P = (a, b) => [C[0] + fw[0] * a * r + up[0] * b * r, C[1] + fw[1] * a * r + up[1] * b * r];
  const w = wind;
  if (back) {
    polyS(g, view, [P(-1.0, 0.1), P(-1.25 - w * 0.6, -0.25), P(-0.9, 0.55), P(-1.15 - w * 0.5, 0.75), P(-0.45, 1.08), P(0.25, 1.14), P(0.8, 0.88), P(0.7, 0.5), P(-0.3, 0.45)], PAL.jinwoo.hair, alpha, 1.6);
  } else {
    polyS(g, view, [P(0.0, 1.1), P(0.72, 0.9), P(1.0, 0.45), P(0.86, 0.36 - w * 0.04), P(0.74, 0.22), P(0.6, 0.42), P(0.46, 0.3), P(0.3, 0.6)], PAL.jinwoo.hair, alpha, 1.4);
  }
}

/** Main humanoid drawing. st: { id, t, wind, vel, alphaBody, alphaEdge, eyes, katana, detail } */
export function drawHuman(g, gl, r, view, st) {
  const id = st.id, H = r.H, t = st.t;
  const k = view.k;
  const aB = st.alphaBody ?? 1, aE = st.alphaEdge ?? 1;
  const ol = clamp(k * 0.012, 1.1, 3.2);
  const isS = id === 'sasuke', isJ = id === 'jinwoo';
  const pal = isS ? PAL.sasuke : PAL.jinwoo;
  const nearIsR = view.sF > 0;
  const near = nearIsR ? { k: r.kR, a: r.aR, e: r.eR, h: r.hR, hip: r.hipN, sh: r.shN, w: r.wR, side: 'R' } : { k: r.kL, a: r.aL, e: r.eL, h: r.hL, hip: r.hipF, sh: r.shF, w: r.wL, side: 'L' };
  const far = nearIsR ? { k: r.kL, a: r.aL, e: r.eL, h: r.hL, hip: r.hipF, sh: r.shF, w: r.wL, side: 'L' } : { k: r.kR, a: r.aR, e: r.eR, h: r.hR, hip: r.hipN, sh: r.shN, w: r.wR, side: 'R' };
  // in side view the anatomical near/far shoulders are both at r.sh; shift far limbs slightly back
  const back = (q) => [q[0] - 0.012 * H, q[1] + 0.004 * H];
  far.sh = back(r.sh); far.hip = back(r.P); near.sh = r.sh; near.hip = r.P;
  const marks = marksFor(id, t);
  const vel = st.vel || [0, 0, 0];
  const trail = clamp(-(vel[0] * (st.f || 1)) * 0.03 + st.wind * 0.6, -0.35, 0.35); // forward speed pushes cloth back
  const dk = 0.72; // far-side shade

  const footPts = (a, kn, fwd) => { const d = [a[0] - kn[0], a[1] - kn[1]]; const l = Math.hypot(d[0], d[1]) || 1; const toe = [a[0] + 0.13 * H * (fwd ? 1 : 1), a[1] - 0.02 * H]; return [[a[0] - 0.035 * H, a[1] + 0.02 * H], [a[0] + 0.02 * H, a[1] + 0.035 * H], [toe[0], toe[1] + 0.012 * H], [toe[0] + 0.01 * H, toe[1] - 0.012 * H], [a[0] - 0.04 * H, a[1] - 0.03 * H]]; };
  const leg = (L, shadeM) => {
    const pants = shade(pal.pants, shadeM);
    polyS(g, view, limbPts(L.hip, L.k, L.a, 0.05 * H, 0.04 * H, 0.033 * H), pants, aB, ol, aE / Math.max(aB, 0.001));
    // boots / greaves
    const shinMid = [(L.k[0] + L.a[0]) / 2, (L.k[1] + L.a[1]) / 2];
    polyS(g, view, segPts(shinMid, L.a, 0.037 * H, 0.034 * H), shade(isS ? PAL.sasuke.metal : pal.boots, shadeM * (isS ? 0.85 : 1)), aB, ol, aE / Math.max(aB, 0.001));
    polyS(g, view, footPts(L.a, L.k, true), shade(pal.boots, shadeM), aB, ol, aE / Math.max(aB, 0.001));
    if (isS && marks.includes('leg') && L.side === 'L') { const a = view.S(L.k), b = view.S(shinMid); g.moveTo(a[0], a[1]).lineTo(b[0], b[1]).stroke({ width: Math.max(1, 0.012 * H * k), color: 0x6a1820, alpha: 0.8 * aB }); }
  };
  const arm = (A, shadeM, isNear) => {
    const sleeve = shade(isS ? pal.suit : (isJ ? pal.coat : 0x222222), shadeM);
    polyS(g, view, limbPts(A.sh, A.e, A.h, 0.042 * H, 0.036 * H, 0.03 * H), sleeve, aB, ol, aE / Math.max(aB, 0.001));
    // bracer (S) / glove cuff (J)
    const fm = [(A.e[0] * 0.45 + A.h[0] * 0.55), (A.e[1] * 0.45 + A.h[1] * 0.55)];
    polyS(g, view, segPts(fm, A.h, 0.034 * H, 0.031 * H), shade(isS ? PAL.sasuke.metal : PAL.jinwoo.inner, shadeM), aB, ol, aE / Math.max(aB, 0.001));
    if (isS && A.side === 'R' && marks.includes('sleeve')) { const a = view.S(A.e), b = view.S(fm); g.moveTo(a[0], a[1]).lineTo(b[0], b[1]).stroke({ width: Math.max(1, 0.01 * H * k), color: pal.skin, alpha: 0.9 * aB }); }
    if (isJ && A.side === 'R' && marks.includes('charSleeve')) { const a = view.S(A.e), b = view.S(fm); g.moveTo(a[0], a[1]).lineTo(b[0], b[1]).stroke({ width: Math.max(1.4, 0.03 * H * k), color: 0x050507, alpha: 0.9 * aB }); }
    // hand
    circS(g, view, A.h, 0.03 * H, shade(pal.skin, shadeM), aB, ol);
  };
  const weapon = (A, isNear) => {
    const glowW = isJ && st.peak ? gl : null;
    if (isS) {
      if (A.side === 'R' && st.katana === 'drawn') drawKatana(g, gl, view, A.h, A.w, { ol: ol * 0.9, alpha: aB, charged: st.chargedBlade });
    } else if (isJ && st.weapons !== 'dropped') {
      if (A.side === 'R') drawDagger(g, view, A.h, A.w, 'demon', aB, ol * 0.9, glowW);
      else drawDagger(g, view, A.h, A.w, 'kasaka', aB, ol * 0.9, glowW);
    }
  };

  // ── FAR side ──
  if (isS && !nearIsR) { /* sheath on near side, drawn later */ } else if (isS && st.katana !== 'dropped') drawSheath(g, view, [r.P[0] + 0.01 * H, r.P[1] + 0.02 * H], -150 + r.sp / D2R * 0.5 - r.rot, st.katana === 'sheathed', aB * 0.95, ol * 0.9);
  weapon(far, false);
  arm(far, dk, false);
  leg(far, dk);
  // J coat back panel (behind the near leg)
  if (isJ) {
    const s = [Math.sin(r.sp), Math.cos(r.sp)], n = [Math.cos(r.sp), -Math.sin(r.sp)];
    const at = (u, o) => [r.P[0] + s[0] * u * 0.30 * H + n[0] * o * H, r.P[1] + s[1] * u * 0.30 * H + n[1] * o * H];
    const kneeBack = [Math.min(r.kL[0], r.kR[0]) - 0.03 * H, Math.min(r.kL[1], r.kR[1])];
    const hemY = Math.min(r.P[1] - 0.30 * H, kneeBack[1] - 0.06 * H);
    const hem = marks.includes('burnHem') ? 0.03 * H : 0;
    polyS(g, view, [at(0.32, -0.046), at(-0.05, -0.07), [kneeBack[0] - 0.06 * H - trail * H * 0.5, hemY + hem], [kneeBack[0] + 0.04 * H - trail * H * 0.4, hemY - 0.02 * H + hem], [r.P[0] + 0.0 * H, r.P[1] - 0.05 * H]], shade(pal.coat, 0.85), aB, ol, aE / Math.max(aB, 0.001));
  }
  // ── TORSO ──
  if (isS) {
    polyS(g, view, torsoPts(r, H, 1, 1, 0.02), pal.suit, aB, ol, aE / Math.max(aB, 0.001));
    // jacket hem + belt
    const s = [Math.sin(r.sp), Math.cos(r.sp)], n = [Math.cos(r.sp), -Math.sin(r.sp)];
    const at = (u, o) => [r.P[0] + s[0] * u * 0.30 * H + n[0] * o * H, r.P[1] + s[1] * u * 0.30 * H + n[1] * o * H];
    polyS(g, view, [at(0.14, 0.050), at(0.26, 0.046), at(0.25, -0.046), at(0.13, -0.050)], pal.belt, aB, ol * 0.8);
    // belt tails (4 links, lag)
    let prev = at(0.18, -0.05);
    const tail = [prev];
    for (let i = 1; i <= 4; i++) { prev = [prev[0] - (0.03 + trail * 0.05) * H, prev[1] - (0.05 - trail * 0.02) * H + Math.sin(t * 7 + i) * 0.004 * H]; tail.push(prev); }
    const tp = [];
    for (const q of tail) tp.push([q[0], q[1] + 0.012 * H]);
    for (let i = tail.length - 1; i >= 0; i--) tp.push([tail[i][0], tail[i][1] - 0.012 * H]);
    polyS(g, view, tp, pal.belt, aB, ol * 0.8);
    // high collar
    polyS(g, view, [at(0.92, 0.035), at(1.12, 0.03), at(1.14, -0.045), at(0.92, -0.05)], marks.includes('collar') ? 0x2a2b34 : pal.collar, aB, ol);
    if (marks.includes('torn')) { const a = view.S(at(0.5, 0.05)), b = view.S(at(0.72, -0.02)); g.moveTo(a[0], a[1]).lineTo(b[0], b[1]).stroke({ width: Math.max(1, 0.008 * H * k), color: pal.skin, alpha: 0.7 * aB }); }
  } else if (isJ) {
    polyS(g, view, torsoPts(r, H, 1.05, 1.08, 0.04), pal.coat, aB, ol, aE / Math.max(aB, 0.001));
    const s = [Math.sin(r.sp), Math.cos(r.sp)], n = [Math.cos(r.sp), -Math.sin(r.sp)];
    const at = (u, o) => [r.P[0] + s[0] * u * 0.30 * H + n[0] * o * H, r.P[1] + s[1] * u * 0.30 * H + n[1] * o * H];
    polyS(g, view, [at(0.45, 0.052), at(0.88, 0.046), at(0.95, 0.02), at(0.5, 0.025)], pal.inner, aB, ol * 0.7);
    polyS(g, view, [at(0.9, 0.04), at(1.1, 0.035), at(1.12, -0.05), at(0.9, -0.06)], pal.coat, aB, ol);
    if (marks.includes('shoulderCut')) { const a = view.S(at(0.86, 0.0)), b = view.S(at(0.98, -0.04)); g.moveTo(a[0], a[1]).lineTo(b[0], b[1]).stroke({ width: Math.max(1, 0.008 * H * k), color: 0x8a2028, alpha: 0.85 * aB }); }
    if (marks.includes('shoulderCut2')) { const a = view.S(at(0.80, 0.03)), b = view.S(at(0.94, 0.0)); g.moveTo(a[0], a[1]).lineTo(b[0], b[1]).stroke({ width: Math.max(1, 0.008 * H * k), color: 0x8a2028, alpha: 0.85 * aB }); }
  }
  // ── NEAR leg ──
  leg(near, 1);
  if (isJ) {
    // coat front flap over the near thigh (the slit lets the shin show)
    const s = [Math.sin(r.sp), Math.cos(r.sp)], n = [Math.cos(r.sp), -Math.sin(r.sp)];
    const at = (u, o) => [r.P[0] + s[0] * u * 0.30 * H + n[0] * o * H, r.P[1] + s[1] * u * 0.30 * H + n[1] * o * H];
    const kn = near.k;
    const hemY = Math.min(r.P[1] - 0.28 * H, kn[1] - 0.07 * H);
    const hem = marks.includes('burnHem') ? 0.035 * H : 0;
    polyS(g, view, [at(0.3, 0.05), at(-0.06, 0.06), [kn[0] + 0.05 * H - trail * H * 0.35, hemY + hem], [kn[0] - 0.05 * H - trail * H * 0.45, hemY - 0.01 * H + hem], [r.P[0] - 0.03 * H, r.P[1] - 0.06 * H], at(0.1, -0.04)], pal.coat, aB, ol, aE / Math.max(aB, 0.001));
  }
  if (isS && !nearIsR && st.katana !== 'dropped') drawSheath(g, view, [r.P[0] + 0.02 * H, r.P[1] + 0.025 * H], -150 + r.sp / D2R * 0.5 - r.rot, st.katana === 'sheathed', aB, ol * 0.9);

  // ── HEAD ──
  const hr = 0.066 * H;
  const up = r.hd;
  const { P, pts } = headPts(r.headC, up, hr);
  const wind = clamp(st.wind * 0.5 + trail * 0.8, -0.5, 0.5);
  // neck
  polyS(g, view, segPts(r.neck, add(r.headC, up, -0.4 * hr), 0.022 * H, 0.02 * H), pal.skinLo, aB, ol * 0.8);
  if (isS) sasukeHair(g, view, r.headC, up, hr, wind, aB, true); else if (isJ) jinwooHair(g, view, r.headC, up, hr, wind, aB, true);
  polyS(g, view, pts, pal.skin, aB, ol, aE / Math.max(aB, 0.001));
  if (k * hr > 6) {
    drawEye(g, gl, view, P, hr, id, r.ex, st.eyes || {}, t, aB, st.lids);
    drawMouth(g, view, P, hr, r.ex, aB);
    if (isS && marks.includes('cheek') && k * hr > 14) { const a = view.S(P(0.62, -0.18)), b = view.S(P(0.8, -0.26)); g.moveTo(a[0], a[1]).lineTo(b[0], b[1]).stroke({ width: Math.max(1, 0.06 * hr * k), color: 0xb04a4a, alpha: 0.8 * aB }); }
    if (isS && marks.includes('blood') && k * hr > 10) { const a = view.S(P(0.66, 0.0)), b = view.S(P(0.7, -0.55)); g.moveTo(a[0], a[1]).lineTo(b[0], b[1]).stroke({ width: Math.max(1, 0.07 * hr * k), color: 0x8e1220, alpha: 0.9 * aB }); }
    // ear
    const ec = view.S(P(-0.12, -0.05)); g.ellipse(ec[0], ec[1], 0.16 * hr * k, 0.24 * hr * k).fill({ color: pal.skinLo, alpha: aB });
  } else if (st.eyes && (st.eyes.glow > 0.05 || st.eyes.peak) && gl) {
    const c = view.S(P(0.6, 0.12));
    const col = isS ? (st.eyes.vis === 'rinnegan' ? 0xd8c8ff : 0xff2d43) : 0xb37bff;
    gl.circle(c[0], c[1], Math.max(2.2, hr * k * 0.5)).fill({ color: col, alpha: 0.6 });
  }
  if (isS) sasukeHair(g, view, r.headC, up, hr, wind, aB, false); else if (isJ) jinwooHair(g, view, r.headC, up, hr, wind, aB, false);
  // ── NEAR arm + weapon on top ──
  arm(near, 1, true);
  weapon(near, true);
  return { head: r.headC, hands: [r.hR, r.hL] };
}

// ── Igris / Iron / infantry: armored humanoids ──
export function drawKnight(g, gl, r, view, st) {
  const H = r.H, k = view.k, a = st.alpha ?? 1;
  const isIron = st.id === 'iron';
  const pal = isIron ? PAL.iron : PAL.igris;
  const ol = clamp(k * 0.012, 1.0, 3);
  const nearIsR = view.sF > 0;
  const nearL = nearIsR ? [r.kR, r.aR] : [r.kL, r.aL], farL = nearIsR ? [r.kL, r.aL] : [r.kR, r.aR];
  const nearA = nearIsR ? [r.eR, r.hR] : [r.eL, r.hL], farA = nearIsR ? [r.eL, r.hL] : [r.eR, r.hR];
  const bk = (q) => [q[0] - 0.014 * H, q[1] + 0.004 * H];
  const t = st.t;
  // cape (Igris)
  if (!isIron) {
    let prev = add(r.sh, [-0.05 * H, 0]);
    const pts = [add(r.sh, [0.0, 0.02 * H])];
    for (let i = 1; i <= 4; i++) { prev = [prev[0] - (0.04 + st.wind * 0.06) * H, prev[1] - 0.12 * H + Math.sin(t * 3 + i) * 0.008 * H]; pts.push(prev); }
    pts.push([prev[0] + 0.12 * H, prev[1] - 0.02 * H], [r.P[0] - 0.02 * H, r.P[1]]);
    polyS(g, view, pts, pal.cape, a, ol);
  }
  const armor = pal.armor, lo = pal.armorLo;
  polyS(g, view, limbPts(bk(r.sh), farA[0], farA[1], 0.06 * H, 0.05 * H, 0.04 * H), lo, a, ol);
  polyS(g, view, limbPts(bk(r.P), farL[0], farL[1], 0.07 * H, 0.055 * H, 0.045 * H), lo, a, ol);
  polyS(g, view, [[farL[1][0] - 0.04 * H, farL[1][1] + 0.03 * H], [farL[1][0] + 0.12 * H, farL[1][1] - 0.01 * H], [farL[1][0] - 0.05 * H, farL[1][1] - 0.035 * H]], lo, a, ol);
  // torso + skirt plate
  polyS(g, view, torsoPts(r, H, 1.25, 1.2, 0.05), armor, a, ol);
  const s = [Math.sin(r.sp), Math.cos(r.sp)], n = [Math.cos(r.sp), -Math.sin(r.sp)];
  const at = (u, o) => [r.P[0] + s[0] * u * 0.30 * H + n[0] * o * H, r.P[1] + s[1] * u * 0.30 * H + n[1] * o * H];
  polyS(g, view, [at(0.12, 0.07), at(-0.5, 0.08), at(-0.55, -0.07), at(0.12, -0.075)], lo, a, ol);
  polyS(g, view, limbPts(r.P, nearL[0], nearL[1], 0.072 * H, 0.058 * H, 0.048 * H), armor, a, ol);
  polyS(g, view, [[nearL[1][0] - 0.04 * H, nearL[1][1] + 0.03 * H], [nearL[1][0] + 0.13 * H, nearL[1][1] - 0.01 * H], [nearL[1][0] - 0.05 * H, nearL[1][1] - 0.035 * H]], armor, a, ol);
  // pauldron
  polyS(g, view, [at(1.05, 0.09), at(0.72, 0.11), at(0.62, -0.02), at(0.8, -0.12), at(1.08, -0.08)], isIron ? armor : pal.edge, a, ol);
  // helmet
  const hr = 0.068 * H, up = r.hd, fw = [up[1], -up[0]];
  const HP = (u, v) => [r.headC[0] + fw[0] * u * hr + up[0] * v * hr, r.headC[1] + fw[1] * u * hr + up[1] * v * hr];
  polyS(g, view, [HP(-0.9, 0.5), HP(-0.2, 1.1), HP(0.8, 0.8), HP(1.05, 0.0), HP(0.9, -0.85), HP(-0.6, -0.85), HP(-1.0, -0.2)], isIron ? armor : 0x3a1922, a, ol);
  const eyeC = view.S(HP(0.65, 0.05));
  g.moveTo(eyeC[0] - 0.45 * hr * k * view.sF, eyeC[1]).lineTo(eyeC[0] + 0.35 * hr * k * view.sF, eyeC[1]).stroke({ width: Math.max(1.2, 0.18 * hr * k), color: pal.eye, alpha: a });
  if (gl) gl.circle(eyeC[0], eyeC[1], Math.max(3, hr * k * 0.7)).fill({ color: pal.eye, alpha: 0.45 * a });
  if (!isIron) {
    // plume (5 links)
    let q = HP(-0.1, 1.05);
    const pl = [q];
    for (let i = 1; i <= 5; i++) { q = [q[0] - (0.05 + st.wind * 0.05) * H, q[1] + (0.03 - i * 0.022) * H + Math.sin(t * 4 + i) * 0.006 * H]; pl.push(q); }
    const pp = [];
    for (const z of pl) pp.push([z[0], z[1] + 0.02 * H]);
    for (let i = pl.length - 1; i >= 0; i--) pp.push([pl[i][0], pl[i][1] - 0.012 * H * (1 - i / 6)]);
    polyS(g, view, pp, pal.plume, a, ol);
  }
  // weapon(s)
  if (!isIron) {
    const hand = [(r.hR[0] + r.hL[0]) / 2, (r.hR[1] + r.hL[1]) / 2];
    const d = dirA(r.wR);
    const base = add(hand, d, 0.18), tip = add(base, d, 1.25);
    polyS(g, view, [add(base, [-d[1], d[0]], 0.04), add(tip, [-d[1], d[0]], 0.01), tip, add(tip, [d[1], -d[0]], 0.01), add(base, [d[1], -d[0]], 0.04)], pal.metal, a, ol);
    polyS(g, view, segPts(add(hand, d, -0.22), base, 0.02, 0.022), 0x1a1218, a, ol);
    polyS(g, view, segPts(add(base, [-d[1], d[0]], 0.12), add(base, [d[1], -d[0]], 0.12), 0.02, 0.02), pal.edge, a, ol);
    if (gl) { const s0 = view.S(base), s1 = view.S(tip); gl.moveTo(s0[0], s0[1]).lineTo(s1[0], s1[1]).stroke({ width: Math.max(2, 0.06 * k), color: pal.aura, alpha: 0.35 * a }); }
  } else {
    // shield 1.4 × 0.9 on the near arm
    const c = nearA[1];
    const sw = 0.45, sh = 0.7;
    polyS(g, view, [[c[0] + 0.05, c[1] + sh], [c[0] + 0.12, c[1] + sh], [c[0] + 0.12, c[1] - sh], [c[0] + 0.05, c[1] - sh], [c[0] - sw * 0.3, c[1] - sh * 0.95], [c[0] - sw * 0.3, c[1] + sh * 0.95]], pal.armorLo, a, ol);
    polyS(g, view, [[c[0] + 0.06, c[1] + sh * 0.92], [c[0] + 0.11, c[1] + sh * 0.92], [c[0] + 0.11, c[1] - sh * 0.92], [c[0] + 0.06, c[1] - sh * 0.92]], pal.edge, a * 0.8);
  }
  polyS(g, view, limbPts(r.sh, nearA[0], nearA[1], 0.062 * H, 0.052 * H, 0.042 * H), armor, a, ol);
  // shadow rim
  if (gl) { const c = view.S(r.P); gl.circle(c[0], c[1], H * k * 0.55).fill({ color: isIron ? PAL.iron.edge : PAL.igris.aura, alpha: 0.05 * a }); }
}

export function drawBeru(g, gl, r, view, st) {
  const H = r.H, k = view.k, a = st.alpha ?? 1, t = st.t;
  const pal = PAL.beru, ol = clamp(k * 0.011, 1, 3);
  const nearIsR = view.sF > 0;
  const nearL = nearIsR ? [r.kR, r.aR] : [r.kL, r.aL], farL = nearIsR ? [r.kL, r.aL] : [r.kR, r.aR];
  const nearA = nearIsR ? [r.eR, r.hR] : [r.eL, r.hL], farA = nearIsR ? [r.eL, r.hL] : [r.eR, r.hR];
  const peak = st.peak || 0;
  const jointC = mix(pal.joint, pal.peak, peak);
  // wings (vibrating) behind
  const s = [Math.sin(r.sp), Math.cos(r.sp)], n = [Math.cos(r.sp), -Math.sin(r.sp)];
  const at = (u, o) => [r.P[0] + s[0] * u * 0.30 * H + n[0] * o * H, r.P[1] + s[1] * u * 0.30 * H + n[1] * o * H];
  const vib = Math.sin(t * 120) * 0.05;
  for (const wv of [0.0, 0.12]) {
    const root = at(0.85, -0.05);
    polyS(g, view, [root, add(root, [-0.42 * H, (0.32 + vib + wv) * H]), add(root, [-0.62 * H, (0.05 + vib + wv) * H]), add(root, [-0.2 * H, -0.08 * H])], pal.wing, a * 0.28, 0);
  }
  const leg = (L, m) => {
    const hock = [L[1][0] - 0.07 * H, L[1][1] + 0.09 * H];
    polyS(g, view, limbPts(r.P, L[0], hock, 0.055 * H, 0.04 * H, 0.025 * H), shade(pal.chitin, m), a, ol);
    polyS(g, view, segPts(hock, L[1], 0.025 * H, 0.018 * H), shade(pal.chitin, m), a, ol);
    polyS(g, view, [L[1], add(L[1], [0.1 * H, -0.01 * H]), add(L[1], [0.02 * H, 0.02 * H])], shade(pal.chitin, m), a, ol);
    circS(g, view, L[0], 0.022 * H, jointC, a * 0.9);
  };
  const arm = (A, m) => {
    polyS(g, view, limbPts(r.sh, A[0], A[1], 0.045 * H, 0.035 * H, 0.028 * H), shade(pal.chitin, m), a, ol);
    circS(g, view, A[0], 0.02 * H, jointC, a * 0.9);
    // three claw segments
    const d = [A[1][0] - A[0][0], A[1][1] - A[0][1]], l = Math.hypot(d[0], d[1]) || 1, u = [d[0] / l, d[1] / l];
    for (let i = -1; i <= 1; i++) {
      const c0 = A[1], c1 = add(add(c0, u, 0.13 * H), [-u[1], u[0]], i * 0.03 * H), c2 = add(c1, [u[0] - u[1] * 0.4, u[1] + u[0] * 0.4], 0.09 * H);
      polyS(g, view, [c0, add(c1, [-u[1], u[0]], 0.008 * H), c2, add(c1, [u[1], -u[0]], 0.008 * H)], 0x0e0b14, a, ol * 0.8);
    }
  };
  arm(farA, 0.7); leg(farL, 0.7);
  // torso: thin waist, chest plates
  const tp = [at(-0.08, 0.04), at(0.25, 0.028), at(0.6, 0.07), at(0.95, 0.05), at(1.02, 0.0), at(0.95, -0.06), at(0.6, -0.065), at(0.25, -0.03), at(-0.05, -0.05)];
  polyS(g, view, tp, pal.chitin, a, ol);
  for (const u of [0.45, 0.62, 0.79]) { const p0 = view.S(at(u, 0.06)), p1 = view.S(at(u, -0.055)); g.moveTo(p0[0], p0[1]).lineTo(p1[0], p1[1]).stroke({ width: Math.max(1, 0.006 * H * k), color: jointC, alpha: 0.7 * a }); }
  // abdomen
  polyS(g, view, [at(-0.05, -0.05), at(-0.55, -0.1), at(-0.35, 0.02)], pal.chitin, a, ol);
  leg(nearL, 1);
  // head: crested, mandibles, antennae
  const hr = 0.062 * H, up = r.hd, fw = [up[1], -up[0]];
  const HP = (u, v) => [r.headC[0] + fw[0] * u * hr + up[0] * v * hr, r.headC[1] + fw[1] * u * hr + up[1] * v * hr];
  const jaw = 0.25 + 0.35 * Math.max(0, Math.sin(t * 2.3)) * (st.threat || 0);
  polyS(g, view, [HP(-1.1, 0.2), HP(-0.6, 1.5), HP(0.2, 1.05), HP(1.2, 0.2), HP(1.25, -0.3), HP(0.6, -0.8), HP(-0.6, -0.7)], pal.chitin, a, ol);
  polyS(g, view, [HP(0.9, -0.35), HP(1.6, -0.6 - jaw), HP(1.0, -0.75)], 0x0e0b14, a, ol);
  polyS(g, view, [HP(0.8, -0.5), HP(1.4, -0.95 + jaw * 0.5), HP(0.7, -0.85)], 0x0e0b14, a, ol);
  for (const side of [0, 1]) {
    let q = HP(0.4 + side * 0.15, 0.9);
    const pts = [q];
    for (let i = 1; i <= 3; i++) { q = add(q, [(0.12 + side * 0.03) * H * 0.5, (0.09 - i * 0.03) * H * 0.6 + Math.sin(t * 5 + i + side) * 0.006 * H]); pts.push(q); }
    for (let i = 0; i < pts.length - 1; i++) { const p0 = view.S(pts[i]), p1 = view.S(pts[i + 1]); g.moveTo(p0[0], p0[1]).lineTo(p1[0], p1[1]).stroke({ width: Math.max(1, 0.008 * H * k), color: 0x0e0b14, alpha: a }); }
  }
  const ec = view.S(HP(0.55, 0.25));
  g.ellipse(ec[0], ec[1], Math.max(1.5, 0.32 * hr * k), Math.max(1, 0.2 * hr * k)).fill({ color: mix(pal.eye, pal.core, peak), alpha: a });
  if (gl) gl.circle(ec[0], ec[1], Math.max(4, hr * k * 0.9)).fill({ color: pal.eye, alpha: 0.5 * a });
  arm(nearA, 1);
}

export function drawTank(g, gl, x0, view, st) {
  const k = view.k, a = st.alpha ?? 1, t = st.t, ol = clamp(k * 0.012, 1, 3);
  const pal = PAL.tank;
  const gait = st.dist * 2.2;
  const body = [[-1.5, 1.1], [-1.1, 1.65], [-0.2, 1.95], [0.6, 1.75], [1.4, 1.45], [1.6, 0.9], [-1.5, 0.75]];
  const legs = [[-1.1, 0], [-0.7, Math.PI], [0.9, Math.PI * 0.5], [1.25, Math.PI * 1.5]];
  for (const [lx, ph] of legs) {
    const sw = Math.sin(gait + ph) * 0.25;
    polyS(g, view, segPts([lx, 0.95], [lx + sw, 0.05], 0.2, 0.16), shade(pal.fur, 0.8), a, ol);
  }
  polyS(g, view, body, pal.fur, a, ol);
  polyS(g, view, [[1.3, 1.55], [1.95, 1.5], [2.2, 1.15], [1.9, 0.95], [1.4, 0.95]], pal.fur, a, ol);
  const ec = view.S([1.9, 1.35]);
  g.circle(ec[0], ec[1], Math.max(1.5, 0.06 * k)).fill({ color: pal.eye, alpha: a });
  if (gl) gl.circle(ec[0], ec[1], Math.max(4, 0.25 * k)).fill({ color: pal.eye, alpha: 0.5 * a });
  const e0 = view.S([-1.1, 1.65]), e1 = view.S([0.6, 1.75]);
  g.moveTo(e0[0], e0[1]).lineTo(view.S([-0.2, 1.95])[0], view.S([-0.2, 1.95])[1]).lineTo(e1[0], e1[1]).stroke({ width: Math.max(1, 0.03 * k), color: pal.edge, alpha: 0.7 * a });
}

/** Low-detail shadow soldier (batched into one Graphics). */
export function drawSoldier(g, gl, view, H, pose, alpha, t, seed) {
  const r = computeRig(H, pose, { t });
  const k = view.k, ol = clamp(k * 0.01, 0.8, 2.4);
  const c = PAL.inf;
  const L = (A, B, w) => polyS(g, view, segPts(A, B, w * H, w * 0.8 * H), c.body, alpha, ol);
  L(r.P, r.kL, 0.05); L(r.kL, r.aL, 0.04); L(r.sh, r.eL, 0.04); L(r.eL, r.hL, 0.032);
  polyS(g, view, torsoPts(r, H, 1.1, 1.1, 0.02), c.body, alpha, ol);
  L(r.P, r.kR, 0.05); L(r.kR, r.aR, 0.04);
  const hr = 0.07 * H;
  circS(g, view, r.headC, hr, c.body, alpha, ol);
  const hs = view.S(add(r.headC, [0.0, 0.04 * H]));
  g.poly([hs[0] - hr * k * 1.1, hs[1], hs[0] + hr * k * 1.1, hs[1], hs[0], hs[1] - hr * k * 1.2], true).fill({ color: c.body, alpha });
  L(r.sh, r.eR, 0.04); L(r.eR, r.hR, 0.032);
  // spear
  const d = dirA(pose.wR ?? -30), sp0 = add(r.hR, d, -0.5), sp1 = add(r.hR, d, 1.1);
  const s0 = view.S(sp0), s1 = view.S(sp1);
  g.moveTo(s0[0], s0[1]).lineTo(s1[0], s1[1]).stroke({ width: Math.max(1, 0.02 * k), color: 0x1d1828, alpha });
  const ec = view.S(add(r.headC, [0.03 * H, 0.004 * H]));
  g.circle(ec[0], ec[1], Math.max(1, 0.012 * H * k)).fill({ color: c.eye, alpha });
  if (gl) gl.circle(ec[0], ec[1], Math.max(2.5, 0.05 * H * k)).fill({ color: c.edge, alpha: 0.4 * alpha });
}
