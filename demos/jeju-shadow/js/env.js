// Environment: sky, far cliffs/sea (L0/L1), basalt ground with puddles, decals, cracks, crater mesh, flood water,
// 32 destructible clusters, foreground stones (L3). Every state is a function of t: damage never rolls back on seek.
import { project, W, H } from './camera.js';
import { groundY, craterDepth, craterProfile, CRATER, slabTilt } from './choreo.js';
import { shade, mix } from './rig.js';

const FOG = 0x2c3548;
const fogMix = (c, d, k = 140) => mix(c, FOG, Math.min(0.85, 1 - Math.exp(-d / k)));
function hash(i, k = 0) { let x = Math.imul(i * 2654435761 + k * 40503 + 12345, 2246822519); x ^= x >>> 15; x = Math.imul(x, 3266489917); return ((x ^ (x >>> 16)) >>> 0) / 4294967296; }

// ── lightning flashes inside the storm (two-stage flicker) ──
const FLASHES = [0.85, 6.9, 11.9, 18.9, 23.8, 31.6, 40.2, 49.5, 56.1, 64.6, 74.1, 82.2, 88.7, 93.0, 99.1, 105.9, 112.8, 118.1, 122.0, 123.1, 124.2, 127.8, 137.6, 145.3, 152.9, 159.6];
export function flashAt(t) {
  let f = 0;
  for (const t0 of FLASHES) {
    const d = t - t0;
    if (d < 0 || d > 0.6) continue;
    f = Math.max(f, Math.exp(-d / 0.05) * (d < 0.03 ? 1 : 0.6) + (d > 0.12 && d < 0.3 ? 0.5 * Math.exp(-(d - 0.12) / 0.06) : 0));
  }
  return Math.min(1, f);
}

// ── Sky (gradient bands) ──
export function drawSky(g, cam, t, flash) {
  const top = 0x101623, hor = 0x2c3548;
  const Vh = cam.Vh;
  const N = 18, y0 = Math.min(0, Vh - 1400);
  for (let i = 0; i < N; i++) {
    const a = y0 + (Vh - y0) * i / N, b = y0 + (Vh - y0) * (i + 1) / N;
    if (b < -10 || a > H + 10) continue;
    const u = (i + 0.5) / N;
    g.rect(0, a, W, b - a + 1).fill({ color: mix(mix(top, hor, u * u), 0x8fa6c8, flash * 0.35 * u) });
  }
  if (Vh < H) g.rect(0, Vh, W, H - Vh + 2).fill({ color: 0x1a2130 });
}

// cloud bands are TilingSprites created by the player; this positions them
export function placeClouds(bands, cam, t, flash) {
  const ratios = [0.07, 0.16, 0.30], dists = [2600, 1800, 1100];
  bands.forEach((s, i) => {
    const v = cam.Vh - cam.f * ratios[i];
    s.y = v - s.height * 0.62;
    s.tilePosition.x = -cam.Cx * cam.f / dists[i] - t * (6 + i * 5);
    s.alpha = 0.55 + i * 0.12;
    s.tint = mix(0x3a4458, 0xc8d6f0, flash * (0.5 + i * 0.2));
    s.visible = s.y < H && s.y + s.height > -50;
  });
}

// ── Far: cliffs, broken ant-nest spires, sea, shore ──
const CLIFFS = [];
for (let i = 0; i < 3; i++) {
  const z = -260 - i * 170;
  const pts = [];
  for (let j = 0; j <= 28; j++) { const x = -900 + j * 64; pts.push([x, 18 + 55 * hash(j, i) * (1 - Math.abs(j - 9 - i * 4) / 26) + (j < 8 ? 40 : 0)]); }
  CLIFFS.push({ z, pts, col: [0x141a26, 0x18202e, 0x1c2534][i] });
}
const NESTS = [];
for (let i = 0; i < 9; i++) NESTS.push({ x: -120 + i * 38 + hash(i, 7) * 20, z: -90 - hash(i, 8) * 110, h: 5 + hash(i, 9) * 9, w: 6 + hash(i, 10) * 7, broken: hash(i, 11) });

export function drawFar(g, cam, t, flash) {
  const seaTop = 0x2a3446, seaLow = 0x161d29;
  // sea plane from the shore (z=-46) to the horizon
  const shore = project(cam, cam.Cx, -6, -46);
  const vs = shore ? shore[1] : H;
  if (vs > cam.Vh) {
    g.rect(0, cam.Vh, W, vs - cam.Vh + 2).fill({ color: seaLow });
    const bands = 7;
    for (let i = 0; i < bands; i++) {
      const a = cam.Vh + (vs - cam.Vh) * Math.pow(i / bands, 1.7), b = cam.Vh + (vs - cam.Vh) * Math.pow((i + 1) / bands, 1.7);
      g.rect(0, a, W, b - a + 1).fill({ color: mix(seaTop, seaLow, i / bands), alpha: 0.9 });
    }
    // waves
    for (let i = 0; i < 26; i++) {
      const z = -50 - 600 * Math.pow(hash(i, 1), 2);
      const p0 = project(cam, cam.Cx - 200 + hash(i, 2) * 400 + Math.sin(t * 0.7 + i) * 3, -6, z);
      if (!p0) continue;
      const len = 30 + 120 * hash(i, 3);
      g.moveTo(p0[0], p0[1]).lineTo(p0[0] + len * p0[2] / 4, p0[1]).stroke({ width: 1, color: mix(0x6a7a92, 0xd0dcf0, flash), alpha: 0.18 + 0.15 * Math.sin(t * 1.3 + i * 2) });
    }
  }
  // cliffs
  for (const c of CLIFFS) {
    const flat = [];
    let first = null;
    for (const [x, y] of c.pts) { const p = project(cam, x, y - 6, c.z); if (!p) continue; flat.push(p[0], p[1]); if (!first) first = p; }
    if (flat.length < 4) continue;
    const base = project(cam, 0, -6, c.z);
    flat.push(flat[flat.length - 2], base[1] + 2, flat[0], base[1] + 2);
    g.poly(flat, true).fill({ color: mix(c.col, 0x9fb4d4, flash * 0.25) });
  }
  // nests (broken spires)
  for (const n of NESTS) {
    const b0 = project(cam, n.x - n.w / 2, -2, n.z), b1 = project(cam, n.x + n.w / 2, -2, n.z), tp = project(cam, n.x + n.w * (n.broken - 0.5) * 0.6, n.h * (0.6 + 0.4 * n.broken), n.z);
    if (!b0 || !b1 || !tp) continue;
    const mid = project(cam, n.x + n.w * 0.15, n.h * 0.55, n.z);
    // broken ant-nest stump: jagged top, darker than the sky so it reads as ruin rather than a spire
    const w = b1[0] - b0[0];
    g.poly([b0[0], b0[1], mid[0] - w * 0.25, mid[1], tp[0] - w * 0.12, tp[1] + w * 0.1, tp[0], tp[1], tp[0] + w * 0.1, tp[1] + w * 0.18, mid[0] + w * 0.3, mid[1] + 4, b1[0], b1[1]], true).fill({ color: fogMix(0x15121c, b0[3], 260) });
  }
}

// ── Clusters (32): rocks, slabs, nest chunks; each has its own break state ──
export const CLUSTERS = [];
const C = (id, x, z, w, d, h, kind, brk, o = {}) => CLUSTERS.push({ id, x, z, w, d, h, kind, brk, ...o });
C('rock_T', -4.8, -4.4, 3.2, 2.0, 1.8, 'rock', null, { lifted: 25.6 });
C('rock_A', -9.6, -1.6, 2.4, 1.8, 2.2, 'rock', 28.0);
C('rock_C', 6.8, 0.2, 1.8, 1.2, 1.25, 'rock', 133.2);
C('slab_S', -0.6, 0.0, 3.2, 2.4, 0.22, 'slab', 84.2);
C('slab_E', -3.6, 0.4, 2.6, 2.0, 0.18, 'slab', 133.0);
C('slab_F', 4.6, 0.3, 2.8, 2.2, 0.2, 'slab', 133.0);
C('cliff', 17.5, -13, 12, 5, 16, 'cliff', 107.4);
for (let i = 0; i < 25; i++) {
  const a = hash(i, 21) * Math.PI * 2, rr = 9 + hash(i, 22) * 26;
  const x = -2 + Math.cos(a) * rr * 1.3, z = -6 + Math.sin(a) * rr * 0.45 - 6 * hash(i, 23);
  if (Math.abs(x + 1) < 7 && z > -5) continue;
  C(`c${i}`, x, z, 1.2 + hash(i, 24) * 2.4, 1 + hash(i, 25) * 1.6, 0.6 + hash(i, 26) * 1.8, hash(i, 27) < 0.25 ? 'nest' : 'rock', null);
}
while (CLUSTERS.length < 32) { const i = CLUSTERS.length; C(`c${i}`, -30 + i * 2.3, -16 - hash(i, 3) * 6, 1.4, 1.2, 0.8 + hash(i, 4), 'rock', null); }
CLUSTERS.forEach((c, i) => {
  const dist = Math.hypot(c.x - CRATER.x, c.z - CRATER.z);
  c.ringT = 133.0 + 1.1 * Math.min(1, dist / 160);
  if (c.brk === null) c.brk = c.ringT;
  c.ejected = dist < CRATER.R;
  c.seed = i * 7 + 3;
  const n = 7; c.foot = [];
  for (let j = 0; j < n; j++) { const a = j / n * Math.PI * 2; const rr = 0.8 + 0.25 * hash(i, 40 + j); c.foot.push([Math.cos(a) * c.w / 2 * rr, Math.sin(a) * c.d / 2 * rr]); }
});

export function clusterState(c, t) {
  if (c.id === 'rock_T' && t >= 25.6) return { h: c.h * 0.55, broken: true };
  if (c.ejected && t > c.ringT + 0.2) return null;
  if (t >= c.brk) return { h: c.h * (c.kind === 'slab' ? 1 : 0.45), broken: true, tilt: c.id === 'slab_S' ? slabTilt(t) : 0 };
  if (c.id === 'slab_S') return { h: c.h, broken: false, tilt: slabTilt(t) };
  return { h: c.h, broken: false };
}

export function drawCluster(g, cam, c, t, flash) {
  const st = clusterState(c, t);
  if (!st) return;
  if (c.kind === 'cliff') return drawCliff(g, cam, c, t, flash, st);
  const h = st.h;
  const gy = groundY(c.x, c.z, t);
  const top = [], bot = [];
  for (let j = 0; j < c.foot.length; j++) {
    const [fx, fz] = c.foot[j];
    const jag = st.broken ? (hash(c.seed, j) - 0.3) * h * 0.6 : (hash(c.seed, j + 9) - 0.5) * h * 0.25;
    let yt = gy + h + jag;
    if (st.tilt) yt = gy + h + fx * Math.tan(st.tilt * Math.PI / 180);
    const yb = st.tilt ? yt - h : gy - 0.05;
    const pt = project(cam, c.x + fx, yt, c.z + fz), pb = project(cam, c.x + fx, yb, c.z + fz);
    if (!pt || !pb) return;
    top.push(pt); bot.push(pb);
  }
  const d = top[0][3];
  const base = c.kind === 'nest' ? 0x231a2e : c.kind === 'slab' ? 0x262b36 : 0x1e222c;
  const n = top.length;
  // side faces (back to front by depth of face)
  const faces = [];
  for (let j = 0; j < n; j++) {
    const j2 = (j + 1) % n;
    const [fx1, fz1] = c.foot[j], [fx2, fz2] = c.foot[j2];
    const nx = fz2 - fz1, nz = -(fx2 - fx1);
    const mx = c.x + (fx1 + fx2) / 2, mz = c.z + (fz1 + fz2) / 2;
    const toCam = [cam.Cx - mx, cam.Cz - mz];
    if (nx * toCam[0] + nz * toCam[1] <= 0) continue;
    const lit = 0.75 + 0.25 * (nx / (Math.hypot(nx, nz) || 1));
    faces.push({ j, j2, dep: mz, lit });
  }
  faces.sort((a, b) => a.dep - b.dep);
  for (const f of faces) {
    g.poly([bot[f.j][0], bot[f.j][1], top[f.j][0], top[f.j][1], top[f.j2][0], top[f.j2][1], bot[f.j2][0], bot[f.j2][1]], true)
      .fill({ color: fogMix(shade(base, f.lit * 0.9), d) }).stroke({ width: 1, color: 0x07080d, alpha: 0.6 });
  }
  const tf = [];
  for (const p of top) tf.push(p[0], p[1]);
  g.poly(tf, true).fill({ color: fogMix(mix(shade(base, 1.25), 0x879cb7, 0.12 + flash * 0.3), d) }).stroke({ width: 1, color: 0x07080d, alpha: 0.6 });
  if (st.broken && c.kind !== 'slab') {
    for (let j = 0; j < 3; j++) { const a = top[(j * 2) % n], b = bot[(j * 2 + 1) % n]; g.moveTo(a[0], a[1]).lineTo((a[0] + b[0]) / 2, (a[1] + b[1]) / 2).stroke({ width: 1, color: 0x07080d, alpha: 0.7 }); }
  }
}

function drawCliff(g, cam, c, t, flash, st) {
  const gy = 0;
  const cut = t >= 107.4;
  const pts = [[-6, 0], [-5.4, 9], [-3.5, 14], [-1, 16], [2.4, 15], [5, 11], [6, 0]];
  const flat = [];
  for (const [x, y] of pts) { const p = project(cam, c.x + x, gy + y * (cut && x > -2 ? 0.55 : 1), c.z); if (!p) return; flat.push(p[0], p[1]); }
  g.poly(flat, true).fill({ color: fogMix(0x1b1f29, 40) }).stroke({ width: 1, color: 0x07080d, alpha: 0.7 });
  if (cut) {
    // 24 m diagonal cut: upper block slid down and away
    const sl = Math.min(1, (t - 107.4) / 1.6);
    const off = [4 * sl, -6 * sl * sl];
    const blk = [[-2, 16 * 0.55 + 0.4], [-1, 16], [2.4, 15], [5, 11], [6, 6.6]].map(([x, y]) => project(cam, c.x + x + off[0], gy + y + off[1], c.z + 1 * sl));
    if (blk.every(Boolean)) { const fl = []; for (const p of blk) fl.push(p[0], p[1]); g.poly(fl, true).fill({ color: fogMix(0x222733, 40) }).stroke({ width: 1, color: 0x07080d, alpha: 0.8 }); }
    const a = project(cam, c.x - 6, 3, c.z + 0.2), b = project(cam, c.x + 6, 9.5, c.z + 0.2);
    if (a && b) g.moveTo(a[0], a[1]).lineTo(b[0], b[1]).stroke({ width: 2, color: 0xb983ff, alpha: Math.max(0, 0.8 - (t - 107.4) * 0.4) });
  }
}

// ── Ground, puddles, decals ──
export const PUDDLES = [];
for (let i = 0; i < 12; i++) PUDDLES.push({ x: -14 + i * 2.6 + hash(i, 50) * 1.6, z: -3 + hash(i, 51) * 6.5, rx: 0.8 + hash(i, 52) * 1.6, rz: 0.35 + hash(i, 53) * 0.6 });
PUDDLES.push({ x: -6.6, z: 0.9, rx: 1.6, rz: 0.6 }, { x: -4.6, z: 1.6, rx: 1.2, rz: 0.45 }, { x: -5.6, z: -0.4, rx: 1.4, rz: 0.5 });
const CHARGED = [PUDDLES.length - 3, PUDDLES.length - 2, PUDDLES.length - 1];

function groundEllipse(cam, x, z, rx, rz, y = 0, n = 18) {
  const flat = [];
  for (let i = 0; i < n; i++) { const a = i / n * Math.PI * 2; const p = project(cam, x + Math.cos(a) * rx, y, z + Math.sin(a) * rz); if (!p) return null; flat.push(p[0], p[1]); }
  return flat;
}
function groundStrip(cam, pts, w, y = 0.01) {
  const L = [], R = [];
  for (let i = 0; i < pts.length; i++) {
    const a = pts[Math.max(0, i - 1)], b = pts[Math.min(pts.length - 1, i + 1)];
    const dx = b[0] - a[0], dz = b[1] - a[1], l = Math.hypot(dx, dz) || 1;
    const ww = typeof w === 'function' ? w(i / (pts.length - 1)) : w;
    const nx = -dz / l * ww, nz = dx / l * ww;
    const p = project(cam, pts[i][0] + nx, y, pts[i][1] + nz), q = project(cam, pts[i][0] - nx, y, pts[i][1] - nz);
    if (!p || !q) return null;
    L.push(p[0], p[1]); R.unshift(q[0], q[1]);
  }
  return L.concat(R);
}

// crack polyline (ground): from the arena edge to the shore
const CRACK = [[3, 1.2], [6.5, -0.4], [10, -2.6], [13.5, -4.6], [18, -8], [23, -13], [28, -19], [34, -26], [40, -34], [44, -42]];

export function drawGround(g, gl, cam, t, flash) {
  const far = project(cam, cam.Cx, 0, -46);
  const vf = far ? far[1] : cam.Vh;
  if (vf < H) {
    const N = 10;
    for (let i = 0; i < N; i++) {
      const a = vf + (H + 4 - vf) * Math.pow(i / N, 1.6), b = vf + (H + 4 - vf) * Math.pow((i + 1) / N, 1.6);
      g.rect(0, a, W, b - a + 1).fill({ color: mix(mix(0x2a303c, 0x161a22, i / N), 0x7d90ae, flash * 0.18) });
    }
    // shore edge (cliff lip)
    const s0 = project(cam, cam.Cx - 600, 0, -46), s1 = project(cam, cam.Cx + 600, 0, -46);
    if (s0 && s1) g.moveTo(s0[0], s0[1]).lineTo(s1[0], s1[1]).stroke({ width: 2, color: 0x0b0e14, alpha: 0.9 });
  }
  // basalt slab joints (hex-ish lines) near the arena
  for (let i = 0; i < 40; i++) {
    const x = -26 + (i % 10) * 5.4 + hash(i, 60) * 2, z = -12 + Math.floor(i / 10) * 4.6 + hash(i, 61) * 1.4;
    const p0 = project(cam, x, groundY(x, z, t) + 0.005, z), p1 = project(cam, x + 2.4, groundY(x + 2.4, z + 0.6, t) + 0.005, z + 0.6);
    if (p0 && p1) g.moveTo(p0[0], p0[1]).lineTo(p1[0], p1[1]).stroke({ width: Math.max(1, p0[2] * 0.02), color: 0x0d1016, alpha: 0.45 });
  }
  const dep = craterDepth(t);
  if (dep > 0) drawCraterMesh(g, cam, t, dep, flash);

  // puddles with reflections (only before the crater swallows them)
  for (let i = 0; i < PUDDLES.length; i++) {
    const p = PUDDLES[i];
    if (dep > 0.5 && Math.hypot(p.x - CRATER.x, p.z) < CRATER.R) continue;
    const e = groundEllipse(cam, p.x, p.z, p.rx, p.rz, 0.012);
    if (!e) continue;
    g.poly(e, true).fill({ color: mix(0x2e3a4e, 0xa9bad6, flash * 0.6), alpha: 0.75 });
    // electric paths in the three linked puddles at 38.40
    if (CHARGED.includes(i) && t >= 38.4) {
      const live = t < 40.6 ? 1 : Math.max(0, 1 - (t - 40.6) / 1.5);
      const scar = 0.35;
      for (let j = 0; j < 4; j++) {
        const pts = [];
        for (let s = 0; s <= 6; s++) { const u = s / 6; const a = project(cam, p.x - p.rx + 2 * p.rx * u, 0.02, p.z + (hash(i * 9 + j, s + Math.floor(t * 20 * live)) - 0.5) * p.rz * 1.4); if (a) pts.push(a[0], a[1]); }
        if (pts.length > 4) { g.poly(pts, false).stroke({ width: 1.2, color: live > 0.05 ? 0x6ce4ff : 0x1a1d28, alpha: live > 0.05 ? 0.8 * live : scar }); if (live > 0.05) gl.poly(pts, false).stroke({ width: 6, color: 0x268cff, alpha: 0.35 * live }); }
      }
    }
  }
  // decals ─ skid (20.30, grows to 2.2 m), scorch (47.20), crater r2 (57.00), fire scars (63.40), footprints (104.20)
  if (t >= 20.3 && dep < 2) {
    const len = Math.min(1, (t - 20.3) / 1.1) * 2.2;
    const s = groundStrip(cam, [[-5.3, 0.02], [-5.3 - len, 0.04]], 0.09, 0.012);
    if (s) g.poly(s, true).fill({ color: 0x0c0f15, alpha: 0.8 });
    const s2 = groundStrip(cam, [[-5.5, -0.16], [-5.5 - len * 0.9, -0.14]], 0.05, 0.012);
    if (s2) g.poly(s2, true).fill({ color: 0x0c0f15, alpha: 0.6 });
  }
  if (t >= 47.2 && dep < 2) {
    const s = groundStrip(cam, [[-0.5, 0.3], [3, 0.1], [6.5, -0.1], [9.5, -0.3]], (u) => 1.5 * (0.6 + 0.4 * Math.sin(u * Math.PI)), 0.011);
    if (s) g.poly(s, true).fill({ color: 0x0a0908, alpha: 0.7 });
    if (t < 49) { const s3 = groundStrip(cam, [[0, 0.3], [9, -0.3]], 0.6, 0.012); if (s3) gl.poly(s3, true).fill({ color: 0xff7a2a, alpha: 0.25 * (1 - (t - 47.2) / 1.8) }); }
  }
  if (t >= 57.0 && dep < 2) {
    const e = groundEllipse(cam, -1.4, 0.3, 2, 0.9, -0.3);
    if (e) g.poly(e, true).fill({ color: 0x0b0d12, alpha: 0.85 });
    const r2 = groundEllipse(cam, -1.4, 0.3, 2.15, 1.0, 0.02, 22);
    if (r2) g.poly(r2, true).stroke({ width: 2, color: 0x39404e, alpha: 0.8 });
    for (let j = 0; j < 6; j++) { const a = j / 6 * Math.PI * 2 + 0.4; const p0 = project(cam, -1.4 + Math.cos(a) * 2, 0.01, 0.3 + Math.sin(a) * 0.9), p1 = project(cam, -1.4 + Math.cos(a) * 3.4, 0.01, 0.3 + Math.sin(a) * 1.5); if (p0 && p1) g.moveTo(p0[0], p0[1]).lineTo(p1[0], p1[1]).stroke({ width: 1.2, color: 0x0b0d12, alpha: 0.8 }); }
  }
  if (t >= 63.4 && dep < 2) for (const f of FIRE_SPOTS) { const e = groundEllipse(cam, f[0], f[1], f[2] * 1.2, f[2] * 0.6, 0.013); if (e) g.poly(e, true).fill({ color: 0x050407, alpha: 0.85 }); }
  if (t >= 104.2 && dep < 2) for (const fx of [-8.2, 0.4]) { const e = groundEllipse(cam, fx, 0.6, 4, 1.6, 0.012); if (e) g.poly(e, true).fill({ color: 0x0b0d12, alpha: 0.6 }); }

  // crack: hairline from the start, opens to 1.5 m at 119.4, shore gap 6 m at 138.0
  const open = t < 119.4 ? 0.06 : t < 138 ? 0.06 + 0.69 * Math.min(1, (t - 119.4) / 0.6) : 0.75 + 2.25 * Math.min(1, (t - 138) / 0.8);
  const cpts = dep > 1 ? CRACK.filter(([x, z]) => Math.hypot(x - CRATER.x, z) > CRATER.R - 1) : CRACK;
  if (cpts.length > 1) { const s = groundStrip(cam, cpts, (u) => open * (0.5 + 0.5 * Math.sin(u * 3 + 1)), 0.015); if (s) g.poly(s, true).fill({ color: 0x050608, alpha: 0.95 }); }
}

export const FIRE_SPOTS = [[-3.6, 0.9, 1.0], [-2.6, -1.3, 0.8], [-0.4, 1.1, 0.9], [0.2, -0.7, 1.1], [-1.6, 2.2, 0.7]];

function drawCraterMesh(g, cam, t, dep, flash) {
  const cx = CRATER.x, cz = CRATER.z, R = CRATER.R + 2;
  const step = 2.0;
  const zs = [];
  for (let z = cz - R; z <= cz + R; z += step) zs.push(z);
  for (let iz = 0; iz < zs.length - 1; iz++) {
    const z0 = zs[iz], z1 = zs[iz + 1];
    if (cam.Cz - z1 < 1.2) continue;
    for (let x = cx - R * 1.15; x < cx + R * 1.15; x += step) {
      const corners = [[x, z0], [x + step, z0], [x + step, z1], [x, z1]];
      const ys = corners.map(([a, b]) => groundY(a, b, t));
      if (ys.every((y) => y > -0.02)) continue;
      const pr = corners.map(([a, b], i) => project(cam, a, ys[i], b));
      if (pr.some((p) => !p)) continue;
      const sx = (ys[1] + ys[2] - ys[0] - ys[3]) / (2 * step), sz = (ys[2] + ys[3] - ys[0] - ys[1]) / (2 * step);
      // heightfield normal (−sx, 1, −sz) lit by the cold key light from upper-left-front
      const nl = Math.hypot(sx, 1, sz);
      const lit = 0.42 + 0.95 * Math.max(0, (-sx * -0.45 + 0.8 - sz * 0.38) / nl);
      const depthC = Math.min(1, -Math.min(...ys) / 7);
      const col = fogMix(shade(mix(0x3a4250, 0x171a22, depthC * 0.75), lit), pr[0][3]);
      g.poly([pr[0][0], pr[0][1], pr[1][0], pr[1][1], pr[2][0], pr[2][1], pr[3][0], pr[3][1]], true).fill({ color: mix(col, 0x9fb4d4, flash * 0.12) }).stroke({ width: 1, color: col, alpha: 1 });
    }
  }
  // contour rings + rim so the bowl reads at every angle
  if (dep > 1) for (const rr of [5, 10, 15, 21.5]) {
    const pts = [];
    for (let i = 0; i <= 48; i++) { const a = i / 48 * Math.PI * 2; const x = cx + Math.cos(a) * rr, z = cz + Math.sin(a) * rr / 1.15; const p = project(cam, x, groundY(x, z, t) + 0.02, z); if (p && p[3] > 1.2) pts.push(p[0], p[1]); else if (pts.length > 4) { g.poly(pts, false).stroke({ width: 1, color: rr > 21 ? 0x5a6476 : 0x2a303b, alpha: 0.55 }); pts.length = 0; } }
    if (pts.length > 4) g.poly(pts, false).stroke({ width: rr > 21 ? 2 : 1, color: rr > 21 ? 0x5a6476 : 0x2a303b, alpha: 0.55 });
  }
  // inner trough water (flood 148–160 enters along a channel from the shore gap, never from under the feet)
  const wl = waterLevel(t);
  if (t >= 148.0 && dep > 1) {
    // the channel fills first (148.0 →), then spills into the bowl from 149.2
    const flow = Math.min(1, (t - 148.0) / 1.2);
    const path = [];
    for (let i = 0; i <= 10; i++) { const u = i / 10; path.push([cx + 14 - (14 - Math.max(0.9, wl.radius)) * u * flow, -6 + 5.6 * u * flow]); }
    for (let i = 0; i < path.length - 1; i++) {
      const [x0, z0] = path[i], [x1, z1] = path[i + 1];
      const a = project(cam, x0, groundY(x0, z0, t) + 0.04, z0), b = project(cam, x1, groundY(x1, z1, t) + 0.04, z1);
      if (a && b) g.moveTo(a[0], a[1]).lineTo(b[0], b[1]).stroke({ width: Math.max(1.5, 0.28 * a[2]), color: 0x34476a, alpha: 0.8, cap: 'round' });
    }
  }
  if (wl.depth > 0) {
    const rw = wl.radius;
    const e = groundEllipse(cam, cx, cz, rw, rw / 1.15, wl.y, 26);
    if (e) {
      g.poly(e, true).fill({ color: mix(0x223047, 0x9fb4d4, flash * 0.5), alpha: 0.82 });
      for (let i = 0; i < 6; i++) { const a = project(cam, cx - rw * 0.8 + i * rw * 0.3, wl.y + 0.003, cz + Math.sin(t * 1.2 + i) * 0.3); if (a) g.moveTo(a[0] - 14, a[1]).lineTo(a[0] + 14, a[1]).stroke({ width: 1, color: 0x8ca2c2, alpha: 0.25 + flash * 0.5 }); }
    }
  }
}
export function waterLevel(t) {
  if (t < 149.2) return { depth: 0, y: -99, radius: 0 };
  const u = Math.min(1, (t - 149.2) / 10.8);
  const bottom = craterProfile(0, CRATER.D);
  const depth = 0.35 * Math.sqrt(u);
  const y = bottom + depth;
  // radius where profile == y
  let r = 0;
  while (r < 6 && craterProfile(r, CRATER.D) < y) r += 0.05;
  return { depth, y, radius: r };
}

// ── L3 foreground stones (parallax 1.2) ──
export function drawForeground(g, cam, t) {
  // only in wide shots at ground level, kept low at the frame edges so faces and contacts stay clear
  if (cam.s > 90 || cam.hz < 0 || t > 133) return;
  for (let i = 0; i < 3; i++) {
    const sx = ((i * 760 + 120 - cam.Cx * cam.s * 1.2 * 0.08) % (W + 600) + W + 600) % (W + 600) - 300;
    if (sx > W * 0.22 && sx < W * 0.62) continue;
    const w = 160 + hash(i, 70) * 200, h = 22 + hash(i, 71) * 34;
    g.poly([sx, H + 4, sx + w * 0.12, H - h, sx + w * 0.5, H - h * 1.25, sx + w * 0.88, H - h * 0.7, sx + w, H + 4], true).fill({ color: 0x06070b, alpha: 0.9 });
  }
}
