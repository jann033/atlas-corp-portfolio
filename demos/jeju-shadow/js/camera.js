// CameraDirector: shot lookup, key interpolation, perspective 2.5D projection, deterministic band-limited shake.
// The GDD's oblique projection is the default composition reference; this uses a level perspective camera with a
// shifted lens so the horizon stays put across zooms (GDD 2.1 allows a real camera for composition).
import { SHOTS, SHAKES } from './data.js';
import { sampleActor, mid, rockFragment, SUSANOO, groundY } from './choreo.js';

export const W = 1920, H = 1080, FOCAL = 2200;

export function shotAt(t) {
  let lo = 0, hi = SHOTS.length - 1;
  while (lo < hi) { const m = (lo + hi + 1) >> 1; if (SHOTS[m].a <= t) lo = m; else hi = m - 1; }
  return SHOTS[lo];
}

function smoothActor(id, t) {
  // small temporal average so fast dashes don't jerk the frame (pure function of t)
  let x = 0, y = 0, z = 0;
  for (let i = 0; i < 4; i++) { const a = sampleActor(id, Math.max(0, t - i * 0.05)); x += a.x; y += a.y; z += a.z; }
  return [x / 4, y / 4, z / 4];
}

function resolve(at, t) {
  if (Array.isArray(at)) return at;
  switch (at) {
    case 'S': return smoothActor('sasuke', t);
    case 'J': return smoothActor('jinwoo', t);
    case 'igris': return smoothActor('igris', t);
    case 'beru': return smoothActor('beru', t);
    case 'SI': { const a = smoothActor('sasuke', t), b = smoothActor('igris', t); return [(a[0] + b[0]) / 2, (a[1] + b[1]) / 2, (a[2] + b[2]) / 2]; }
    case 'rock1': { const r = rockFragment(0, t); return r.pos || [-6, 1.4, -2]; }
    case 'fire': return [-1.4, 0, 0.2];
    case 'sus': return [SUSANOO.socket[0], SUSANOO.socket[1] + groundY(SUSANOO.x, 0, t), 0];
    case 'seam': return SUSANOO.seam;
    default: {
      let x = 0, y = 0, z = 0;
      for (let i = 0; i < 4; i++) { const m = mid(Math.max(0, t - i * 0.05)); x += m[0]; y += m[1]; z += m[2]; }
      return [x / 4, y / 4, z / 4];
    }
  }
}

const EASE = { l: (u) => u, io: (u) => u * u * (3 - 2 * u), o: (u) => 1 - (1 - u) * (1 - u), i: (u) => u * u };
const lerp = (a, b, u) => a + (b - a) * u;

export function cameraAt(t) {
  const shot = shotAt(t);
  const keys = shot.cam;
  // segment = run of keys between cuts
  let segStart = 0;
  for (let i = 0; i < keys.length; i++) if (keys[i].cut && keys[i].t <= t + 1e-9) segStart = i;
  let segEnd = keys.length - 1;
  for (let i = segStart + 1; i < keys.length; i++) if (keys[i].cut) { segEnd = i - 1; break; }
  let i0 = segStart;
  for (let i = segStart; i <= segEnd; i++) if (keys[i].t <= t) i0 = i;
  const i1 = Math.min(segEnd, i0 + 1);
  const k0 = keys[i0], k1 = keys[i1];
  const u = i0 === i1 ? 0 : Math.max(0, Math.min(1, (t - k0.t) / (k1.t - k0.t)));
  const ue = (EASE[k1.e || 'io'])(u);
  const cam = { shot, t, u: ue, ins: k0.ins || null, who: k0.who || null, pov: k0.pov || null, label: shot.label };
  if (cam.ins) return cam;
  const A = resolve(k0.at, t), B = resolve(k1.at ?? k0.at, t);
  const dy = lerp(k0.dy || 0, k1.dy ?? k0.dy ?? 0, ue), dx = lerp(k0.dx || 0, k1.dx ?? k0.dx ?? 0, ue);
  cam.T = [lerp(A[0], B[0], ue) + dx, lerp(A[1], B[1], ue) + dy, lerp(A[2], B[2], ue)];
  cam.s = Math.exp(lerp(Math.log(k0.s), Math.log(k1.s ?? k0.s), ue));
  cam.hz = lerp(k0.hz ?? 0.4, k1.hz ?? k0.hz ?? 0.4, ue);
  cam.oy = lerp(k0.oy ?? 0.56, k1.oy ?? k0.oy ?? 0.56, ue);
  cam.ox = lerp(k0.ox ?? 0.5, k1.ox ?? k0.ox ?? 0.5, ue);
  const Dk0 = k0.D ?? FOCAL / k0.s, Dk1 = k1.D ?? k0.D ?? FOCAL / (k1.s ?? k0.s);
  cam.D = lerp(Dk0, Dk1, ue);
  if (t >= 140 && !k0.D) cam.D = Math.min(cam.D, 9.5); // inside the crater keep the camera on the slope
  cam.f = cam.s * cam.D;
  cam.Cx = cam.T[0];
  cam.Cz = cam.T[2] + cam.D;
  let Vh = H * cam.hz;
  let Cy = cam.T[1] - (Vh - H * cam.oy) / cam.s;
  const floor = groundY(cam.Cx, cam.Cz, t) + 0.35;
  if (Cy < floor) { Cy = floor; Vh = H * cam.oy + cam.s * (cam.T[1] - Cy); }
  cam.Cy = Cy; cam.Vh = Vh;
  cam.U0 = W * cam.ox;
  return cam;
}

/** Project world point; returns [u, v, k(px per metre at that depth), d] or null when behind the camera. */
export function project(cam, x, y, z) {
  const d = cam.Cz - z;
  if (d < 0.25) return null;
  const k = cam.f / d;
  return [cam.U0 + k * (x - cam.Cx), cam.Vh - k * (y - cam.Cy), k, d];
}

// band-limited noise: sum of a few sines with seeded phases (14–22 Hz band)
function bln(t, seed) {
  return (Math.sin(t * 2 * Math.PI * 14.3 + seed) * 0.5 + Math.sin(t * 2 * Math.PI * 18.7 + seed * 1.7) * 0.32 + Math.sin(t * 2 * Math.PI * 21.9 + seed * 2.3) * 0.18);
}
export function shakeAt(t, reduced) {
  let x = 0, y = 0, r = 0;
  for (const [t0, A, tau] of SHAKES) {
    const dt = t - t0;
    if (dt < 0 || dt > tau * 6) continue;
    const amp = A * Math.exp(-dt / tau) * (reduced ? 0.25 : 1);
    x += amp * bln(dt, t0 * 3.1); y += amp * bln(dt, t0 * 5.7 + 1.3); r += (amp / 16) * 0.35 * bln(dt, t0 * 7.3 + 2.1);
  }
  return { x, y, r: r * Math.PI / 180 };
}
