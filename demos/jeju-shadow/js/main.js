// Player: PixiJS 8 renderer + DOM HUD/controls. authorFrame = floor(playhead·60); rAF only triggers rendering.
import { Application, Container, Graphics, ParticleContainer, Particle, Texture, Rectangle, TilingSprite, Sprite, BlurFilter, ColorMatrixFilter } from '../vendor/pixi-8.22.0.min.mjs';
import { DURATION, TOTAL_FRAMES, ACTS, SHOTS, CAPTIONS, EVENTS } from './data.js';
import { snapshot, eyeState, stateAt } from './state.js';
import { cameraAt, project, shakeAt, W, H, shotAt } from './camera.js';
import { sampleActor, velocity, groundY, infantry, POSES, susanooState, SUSANOO, chitinChunk, WEAPON_REST, ACTOR_DEFS, CRATER } from './choreo.js';
import { computeRig, makeView, drawHuman, drawKnight, drawBeru, drawTank, drawSoldier, drawKatana, drawDagger, PAL } from './rig.js';
import { drawSky, placeClouds, drawFar, drawGround, drawCluster, CLUSTERS, PUDDLES, drawForeground, flashAt, waterLevel } from './env.js';
import { evalParticles, evalRain, drawRainRings, drawChidori, drawFireball, drawAmaterasu, drawRibs, drawSusanoo, drawSusanooFront, drawKirin, drawCollision, drawRocks, drawChunks, manaReveal, drawManaNetwork } from './fx.js';
import { drawInsert } from './inserts.js';

const $ = (s) => document.querySelector(s);
const isMobile = matchMedia('(pointer: coarse)').matches || Math.min(innerWidth, innerHeight) < 600;
const LEVELS = [
  { name: 'high', particles: 8000, fxScale: 1, rain: 900, chunks: 64, soldiers: 64, detail: 12, res: 1, blur: true },
  { name: 'medium', particles: 4200, fxScale: 0.6, rain: 520, chunks: 40, soldiers: 40, detail: 8, res: 0.85, blur: true },
  { name: 'low', particles: 2400, fxScale: 0.35, rain: 260, chunks: 24, soldiers: 24, detail: 6, res: 0.7, blur: false },
];
const settings = { hud: true, reduced: false, captions: false, volume: 0.8, rate: 1, level: isMobile ? 1 : 0, maxLevel: isMobile ? 1 : 0 };
try { const s = JSON.parse(localStorage.getItem('jeju-settings') || '{}'); for (const k of ['hud', 'reduced', 'captions', 'volume']) if (k in s) settings[k] = s[k]; } catch { /* storage unavailable */ }
const saveSettings = () => { try { localStorage.setItem('jeju-settings', JSON.stringify({ hud: settings.hud, reduced: settings.reduced, captions: settings.captions, volume: settings.volume })); } catch { /* ignore */ } };

let app, root, world, scene, glowC, glowG, coreAdd, insertC, insG, insGlowC, insGlow, overlay, vignette, clouds = [], pc = {}, pools = {}, tex = {}, cm, blur, insBlur;
const G = {};
let audio = null;
const clock = { t: 0, playing: false, started: false, last: 0, ended: false };
const stats = { fps: 0, frameMs: 0, frames: 0, slow: 0, fast: 0, levelChanges: 0, maxParticles: 0, lastLevelAt: 0 };

// ── textures ──
function canvas(w, h) { const c = document.createElement('canvas'); c.width = w; c.height = h; return [c, c.getContext('2d')]; }
function buildAtlas() {
  const [c, x] = canvas(256, 64);
  let g = x.createRadialGradient(16, 16, 0, 16, 16, 16); g.addColorStop(0, 'rgba(255,255,255,1)'); g.addColorStop(0.4, 'rgba(255,255,255,.7)'); g.addColorStop(1, 'rgba(255,255,255,0)');
  x.fillStyle = g; x.fillRect(0, 0, 32, 32);
  g = x.createLinearGradient(32, 0, 96, 0); g.addColorStop(0, 'rgba(255,255,255,0)'); g.addColorStop(0.7, 'rgba(255,255,255,1)'); g.addColorStop(1, 'rgba(255,255,255,.2)');
  x.fillStyle = g; x.beginPath(); x.ellipse(64, 8, 32, 5, 0, 0, Math.PI * 2); x.fill();
  for (let i = 0; i < 14; i++) { const r = 8 + Math.random() * 14; const cx = 112 + Math.random() * 32, cy = 16 + Math.random() * 32; g = x.createRadialGradient(cx, cy, 0, cx, cy, r); g.addColorStop(0, 'rgba(255,255,255,.35)'); g.addColorStop(1, 'rgba(255,255,255,0)'); x.fillStyle = g; x.fillRect(96, 0, 64, 64); }
  x.fillStyle = '#fff'; x.beginPath(); x.moveTo(162, 16); x.quadraticCurveTo(176, 2, 191, 16); x.quadraticCurveTo(176, 30, 162, 16); x.fill();
  x.beginPath(); x.moveTo(194, 3); x.lineTo(206, 2); x.lineTo(207, 12); x.lineTo(196, 14); x.fill();
  g = x.createLinearGradient(0, 0, 0, 48); g.addColorStop(0, 'rgba(255,255,255,0)'); g.addColorStop(1, 'rgba(255,255,255,1)'); x.fillStyle = g; x.fillRect(210, 0, 3, 48);
  const base = Texture.from(c);
  const fr = (a, b, w, h) => new Texture({ source: base.source, frame: new Rectangle(a, b, w, h) });
  return { base, dot: fr(0, 0, 32, 32), spark: fr(32, 0, 64, 16), smoke: fr(96, 0, 64, 64), petal: fr(160, 0, 32, 32), shard: fr(192, 0, 16, 16), drop: fr(208, 0, 8, 48) };
}
function buildCloud(seed) {
  const [c, x] = canvas(1024, 300);
  let s = seed;
  const rnd = () => ((s = (s * 16807) % 2147483647) / 2147483647);
  for (let i = 0; i < 160; i++) {
    const cx = rnd() * 1024, cy = 80 + rnd() * 160, r = 30 + rnd() * 90;
    for (const ox of [-1024, 0, 1024]) {
      const g = x.createRadialGradient(cx + ox, cy, 0, cx + ox, cy, r);
      const l = 40 + rnd() * 40;
      g.addColorStop(0, `rgba(${l},${l + 8},${l + 22},${0.22 + rnd() * 0.2})`); g.addColorStop(1, 'rgba(0,0,0,0)');
      x.fillStyle = g; x.fillRect(cx + ox - r, cy - r, r * 2, r * 2);
    }
  }
  return Texture.from(c);
}
function buildVignette(color) {
  const [c, x] = canvas(480, 270);
  const g = x.createRadialGradient(240, 135, 60, 240, 135, 290);
  g.addColorStop(0, 'rgba(0,0,0,0)'); g.addColorStop(0.65, 'rgba(0,0,0,0)'); g.addColorStop(1, color);
  x.fillStyle = g; x.fillRect(0, 0, 480, 270);
  return Texture.from(c);
}

function makePC(name, blendMode) {
  const p = new ParticleContainer({ dynamicProperties: { position: true, rotation: true, color: true, vertex: true, uvs: true }, texture: tex.base });
  p.boundsArea = new Rectangle(-200, -200, W + 400, H + 400);
  if (blendMode) p.blendMode = blendMode;
  pc[name] = p; pools[name] = [];
  return p;
}
function fillPC(name, list) {
  const p = pc[name], pool = pools[name];
  const n = list.length;
  while (pool.length < n) pool.push(new Particle({ texture: tex.dot, anchorX: 0.5, anchorY: 0.5 }));
  const arr = p.particleChildren;
  arr.length = 0;
  for (let i = 0; i < n; i++) {
    const q = list[i], o = pool[i];
    o.texture = tex[q.tex] || tex.dot; o.x = q.x; o.y = q.y; o.scaleX = q.sx; o.scaleY = q.sy; o.rotation = q.r || 0; o.tint = q.tint ?? 0xffffff; o.alpha = Math.max(0, Math.min(1, q.a));
    arr.push(o);
  }
  p.update();
}

const ACTOR_ORDER = ['igris', 'iron', 'tank', 'beru', 'jinwoo', 'sasuke'];
async function init() {
  app = new Application();
  const [sw, sh0] = stageSize();
  await app.init({ background: 0x000000, antialias: true, autoDensity: true, resolution: 1, preference: 'webgl', powerPreference: 'high-performance', width: sw, height: sh0 });
  $('#stage').prepend(app.canvas);
  new ResizeObserver(() => resize()).observe($('#stage'));
  tex = buildAtlas();
  root = new Container(); app.stage.addChild(root);
  const mask = new Graphics().rect(0, 0, W, H).fill(0xffffff); root.addChild(mask); root.mask = mask;
  world = new Container(); root.addChild(world);
  scene = new Container(); world.addChild(scene);
  const add = (parent, name, o = {}) => { const g = new Graphics(); if (o.blend) g.blendMode = o.blend; parent.addChild(g); G[name] = g; return g; };
  add(scene, 'sky');
  for (let i = 0; i < 3; i++) { const s = new TilingSprite({ texture: buildCloud(17 + i * 101), width: W, height: 300 }); scene.addChild(s); clouds.push(s); }
  add(scene, 'far'); add(scene, 'ground'); add(scene, 'farClusters');
  scene.addChild(makePC('back'));
  const mid = new Container(); mid.sortableChildren = true; scene.addChild(mid); G.mid = mid;
  G.actor = {}; for (const id of ACTOR_ORDER) { const g = new Graphics(); mid.addChild(g); G.actor[id] = g; }
  for (const n of ['susBack', 'susFront', 'ribsBack', 'ribsFront', 'armyFar', 'armyNear', 'wake', 'props']) { const g = new Graphics(); mid.addChild(g); G[n] = g; }
  G.nearClusters = CLUSTERS.map(() => { const g = new Graphics(); mid.addChild(g); return g; });
  add(scene, 'chunks'); add(scene, 'fxCore');
  scene.addChild(makePC('norm'));
  add(scene, 'mana');
  add(scene, 'fg');
  cm = new ColorMatrixFilter();
  // glow pass (bloom stand-in): emissive shapes, blurred at half resolution, added over the colour pass
  glowC = new Container(); glowC.blendMode = 'add'; world.addChild(glowC);
  glowG = new Graphics(); glowC.addChild(glowG); G.glow = glowG;
  blur = new BlurFilter({ strength: 7, quality: 2, resolution: 0.5 });
  glowC.filters = [blur];
  coreAdd = new Graphics(); coreAdd.blendMode = 'add'; world.addChild(coreAdd); G.coreAdd = coreAdd;
  world.addChild(makePC('add', 'add'));
  world.addChild(makePC('rain'));
  overlay = new Graphics(); world.addChild(overlay); G.overlay = overlay;
  vignette = new Sprite(buildVignette('rgba(0,0,0,.75)')); vignette.width = W; vignette.height = H; world.addChild(vignette);
  G.redVignette = new Sprite(buildVignette('rgba(217,32,54,.85)')); G.redVignette.width = W; G.redVignette.height = H; G.redVignette.visible = false; world.addChild(G.redVignette);
  insertC = new Container(); root.addChild(insertC); insertC.visible = false;
  insG = new Graphics(); insertC.addChild(insG);
  insGlowC = new Container(); insGlowC.blendMode = 'add'; insertC.addChild(insGlowC);
  insGlow = new Graphics(); insGlowC.addChild(insGlow);
  insBlur = new BlurFilter({ strength: 10, quality: 2, resolution: 0.5 }); insGlowC.filters = [insBlur];
  G.insRain = makePC('insRain'); insertC.addChild(G.insRain);
  resize();
  addEventListener('resize', resize);
  addEventListener('orientationchange', () => setTimeout(resize, 120));
  const p = new URLSearchParams(location.search);
  if (p.has('t')) clock.t = Math.max(0, Math.min(DURATION, parseFloat(p.get('t')) || 0));
  if (p.has('quality')) { settings.level = settings.maxLevel = Math.max(0, Math.min(2, +p.get('quality'))); }
  applyQuality();
  buildUI();
  render(clock.t);
  app.ticker.add(tick);
  try { const mod = await import('./audio.js'); audio = new mod.AudioDirector({ mobile: isMobile }); audio.setPanResolver(panFor); audio.setVolume(settings.volume); audio.setReduced(settings.reduced); } catch (e) { console.warn('audio unavailable', e); }
  document.body.classList.add('ready');
}

function stageSize() { const el = $('#stage'); return [Math.max(2, el.clientWidth), Math.max(2, el.clientHeight)]; }
function resize() {
  const bar = $('#bar');
  document.documentElement.style.setProperty('--bar-h', getComputedStyle(bar).position === 'absolute' ? '0px' : `${bar.offsetHeight}px`);
  const [w, h] = stageSize();
  app.renderer.resize(w, h);
  const s = Math.min(w / W, h / H);
  root.scale.set(s); root.position.set((w - W * s) / 2, (h - H * s) / 2);
  applyQuality();
}
function applyQuality() {
  if (!app) return;
  const L = LEVELS[settings.level];
  const [fitW, fitH] = stageSize();
  const dprCap = isMobile ? 1.25 : 1.5, pxCap = isMobile ? 1280 : 1920;
  const res = Math.max(0.5, Math.min(devicePixelRatio || 1, dprCap, pxCap / fitW) * L.res);
  if (Math.abs(app.renderer.resolution - res) > 0.01) { app.renderer.resolution = res; app.renderer.resize(fitW, fitH); }
  if (glowC) glowC.filters = L.blur ? [blur] : null;
}

function panFor(cue, t) {
  const cam = cameraAt(t);
  if (cam.ins || !cue.src || cue.src === 'env') return cue.pan ?? 0;
  let p = null;
  const map = { S: 'sasuke', J: 'jinwoo', beru: 'beru', igris: 'igris' };
  if (map[cue.src]) { const a = sampleActor(map[cue.src], t); p = project(cam, a.x, a.y + 1, a.z); }
  else if (cue.src === 'mid') { const a = sampleActor('sasuke', t), b = sampleActor('jinwoo', t); p = project(cam, (a.x + b.x) / 2, 1, (a.z + b.z) / 2); }
  else if (cue.src === 'susanoo') p = project(cam, SUSANOO.x, 24, 0);
  else if (cue.src === 'kirin') p = project(cam, -8, 60, -4);
  else if (cue.src === 'army') p = project(cam, 14, 1, 0);
  if (!p) return 0;
  return Math.max(-0.85, Math.min(0.85, 2 * p[0] / W - 1));
}

// ── per-frame render (pure function of t) ──
const lists = { back: [], norm: [], add: [], rain: [], insRain: [] };
function clearAll() {
  for (const k of ['sky', 'far', 'ground', 'farClusters', 'chunks', 'fxCore', 'mana', 'fg', 'glow', 'coreAdd', 'overlay', 'susBack', 'susFront', 'ribsBack', 'ribsFront', 'armyFar', 'armyNear', 'wake', 'props']) G[k].clear();
  for (const id of ACTOR_ORDER) G.actor[id].clear();
  for (const g of G.nearClusters) g.clear();
  insG.clear(); insGlow.clear();
  for (const k in lists) lists[k].length = 0;
}

function eyesFor(t, sF) {
  const e = eyeState(t);
  return { vis: sF > 0 ? e.R : e.L, glow: e.glow, lids: e.lids };
}
function stealthAlpha(t) {
  if (t < 9.6 || t > 14.0) return null;
  if (t < 9.95) { const u = (t - 9.6) / 0.35; return { body: 1 - u * 0.9, edge: 1 - u * 0.78 }; }
  if (t < 13.8) return { body: 0.10, edge: 0.22 };
  const u = Math.min(1, (t - 13.8) / 0.15); return { body: 0.1 + 0.9 * u, edge: 0.22 + 0.78 * u };
}
function jPeak(t) { if (t < 103.2) return 0; if (t < 139) return Math.min(1, (t - 103.2) / 0.6); return Math.max(0, 1 - (t - 139) / 0.8); }

function drawActorAt(id, t, cam, g, opts = {}) {
  const a = sampleActor(id, t);
  if (!a.visible && !opts.force) return null;
  const p = project(cam, a.x + (opts.dx || 0), a.y, a.z); if (!p) return null;
  const view = makeView(p[0], p[1], p[2], a.f);
  const groundOff = (f) => groundY(a.x + f * a.f, a.z, t) - groundY(a.x, a.z, t);
  const st = snapshot(t);
  const E = id === 'sasuke' ? st.S.e : id === 'jinwoo' ? st.J.e : 100;
  const exh = 1 - E / 100;
  const rig = computeRig(a.H, a.pose, { groundOff, t, breath: id === 'sasuke' || id === 'jinwoo' ? 0.6 + exh * 2.6 : 0.4, breathRate: 0.28 + exh * 0.55 });
  const vel = velocity(id, t);
  const wind = 0.25 + 0.15 * Math.sin(t * 0.9) + (t > 120 && t < 130 && id === 'jinwoo' ? 0.25 : 0);
  if (id === 'sasuke' || id === 'jinwoo') {
    const sa = id === 'jinwoo' ? stealthAlpha(t) : null;
    const katana = st.katana;
    drawHuman(g, opts.glow || G.glow, rig, view, {
      id, t, wind, vel, f: a.f, katana: id === 'sasuke' && t >= 141.2 ? 'dropped' : katana, weapons: t >= 141.2 ? 'dropped' : '',
      alphaBody: (sa ? sa.body : 1) * (opts.alpha ?? 1) * a.a, alphaEdge: (sa ? sa.edge : 1) * (opts.alpha ?? 1) * a.a,
      eyes: id === 'sasuke' ? eyesFor(t, a.f) : { peak: jPeak(t) }, lids: id === 'sasuke' ? eyeState(t).lids : (t > 140 ? 0.4 : 0), peak: jPeak(t), chargedBlade: false,
    });
  } else if (id === 'igris' || id === 'iron') drawKnight(g, opts.glow || G.glow, rig, view, { id, t, wind, alpha: a.a * (opts.alpha ?? 1) });
  else if (id === 'beru') drawBeru(g, opts.glow || G.glow, rig, view, { t, alpha: a.a * (opts.alpha ?? 1), peak: jPeak(t), threat: t > 55 && t < 57 ? 1 : 0.5 });
  else if (id === 'tank') drawTank(g, opts.glow || G.glow, 0, view, { t, alpha: a.a, dist: a.x });
  return { a, rig, view, p };
}

let lastShot = null;
function render(t) {
  clearAll();
  const L = LEVELS[settings.level];
  const reduced = settings.reduced;
  const cam = cameraAt(t);
  const flash = flashAt(t) * (reduced ? 0.25 : 1);
  if (cam.ins) {
    world.visible = false; insertC.visible = true;
    drawInsert(insG, insGlow, cam.ins, t, { who: cam.who });
    fillPC('insRain', []);
    updateHUD(t, cam);
    return;
  }
  world.visible = true; insertC.visible = false;
  drawSky(G.sky, cam, t, flash);
  placeClouds(clouds, cam, t, flash);
  drawFar(G.far, cam, t, flash);
  drawGround(G.ground, G.glow, cam, t, flash);
  drawRainRings(G.ground, cam, t, PUDDLES, L);
  // clusters: near ones sorted with actors, far ones batched
  CLUSTERS.forEach((c, i) => {
    if (c.z < -7 || c.kind === 'cliff') { drawCluster(G.farClusters, cam, c, t, flash); G.nearClusters[i].zIndex = -9999; }
    else { drawCluster(G.nearClusters[i], cam, c, t, flash); G.nearClusters[i].zIndex = (c.z + c.d * 0.3) * 100; }
  });
  // actors (sorted by depth)
  const drawn = {};
  const genj = t >= 75.6 && t < 78.13 && cam.pov === 'J';
  for (const id of ACTOR_ORDER) {
    const g = G.actor[id];
    // a subjective shot never shows its owner (only the over-the-shoulder silhouette in the overlay)
    if ((cam.pov === 'S' && id === 'sasuke') || (cam.pov === 'J' && id === 'jinwoo')) { const a = sampleActor(id, t); drawn[id] = { a, hidden: true }; continue; }
    const r = drawActorAt(id, t, cam, g);
    if (r) { g.zIndex = r.a.z * 100 + (id === 'sasuke' ? 2 : id === 'jinwoo' ? 1 : 0); drawn[id] = r; }
    if (id === 'sasuke' && genj && r && !r.hidden) {
      // genjutsu: three displaced images of Sasuke in Jin-Woo's perception (no hitboxes, world unchanged)
      const out = t > 78.0 ? Math.max(0, 1 - (t - 78.0) / (8 / 60)) : Math.min(1, (t - 75.6) / 0.3);
      drawActorAt(id, t, cam, g, { dx: -0.9 * out, alpha: 0.45 * out });
      drawActorAt(id, t, cam, g, { dx: 0.9 * out, alpha: 0.45 * out });
    }
  }
  // dash afterimages (dash_wake): delays 0.03/0.06/0.09 s, alpha .18/.10/.05
  for (const [who, a0, b0] of [['jinwoo', 4.2, 4.6], ['jinwoo', 15.3, 15.8], ['beru', 56.4, 57.0], ['jinwoo', 130.0, 130.8], ['beru', 130.0, 130.8]]) {
    if (t < a0 || t > b0 + 0.1) continue;
    [[0.03, 0.18], [0.06, 0.10], [0.09, 0.05]].forEach(([d, al]) => drawActorAt(who, t - d, cam, G.wake, { alpha: al * (reduced ? 0.6 : 1) }));
    G.wake.zIndex = (drawn[who]?.a.z ?? 0) * 100 - 5;
  }
  // stealth reveal in Sasuke's POV: mana channels
  const rev = manaReveal(t);
  if (rev > 0 && cam.pov === 'S' && drawn.jinwoo && drawn.jinwoo.rig) drawManaNetwork(G.mana, drawn.jinwoo.rig, drawn.jinwoo.view, rev, t);
  // Susanoo ribs and complete form, layered around Sasuke
  const sz = drawn.sasuke ? drawn.sasuke.a.z * 100 : 0;
  G.ribsBack.zIndex = sz - 1; G.ribsFront.zIndex = sz + 3; G.susBack.zIndex = sz - 2; G.susFront.zIndex = sz + 4;
  drawRibs(G.ribsBack, G.ribsFront, G.glow, cam, t, reduced);
  const sctx = drawSusanoo(G.susBack, G.susFront, G.glow, cam, t, reduced);
  drawSusanooFront(G.susFront, G.glow, cam, t, sctx);
  // army
  let nDet = 0, nSil = 0;
  G.armyFar.zIndex = -400; G.armyNear.zIndex = 400;
  for (let i = 0; i < 92; i++) {
    const s = infantry(i, t);
    if (!s || s.a <= 0.01) continue;
    if (nSil >= L.soldiers) break;
    const pr = project(cam, s.pos[0], s.pos[1] + groundY(s.pos[0], s.pos[2], t) * (s.pos[1] > 0.5 ? 0 : 1), s.pos[2]); if (!pr) continue;
    if (pr[0] < -100 || pr[0] > W + 100) continue;
    nSil++;
    const g = s.pos[2] < (drawn.sasuke ? drawn.sasuke.a.z : 0) ? G.armyFar : G.armyNear;
    const view = makeView(pr[0], pr[1], pr[2], s.f);
    drawSoldier(g, nDet++ < L.detail * 2 ? G.glow : null, view, 1.8, POSES[s.pose] || POSES.igLow, s.a, t, i);
  }
  // props: chitin chunk (swap), dropped weapons
  const ch = chitinChunk(t);
  if (ch) { const p = project(cam, ch.pos[0], ch.pos[1] + groundY(ch.pos[0], ch.pos[2], t), ch.pos[2]); if (p) { G.props.poly([p[0] - 0.5 * p[2], p[1], p[0] - 0.1 * p[2], p[1] - 0.35 * p[2], p[0] + 0.5 * p[2], p[1] - 0.15 * p[2], p[0] + 0.4 * p[2], p[1] + 0.1 * p[2]], true).fill({ color: 0x21172d }).stroke({ width: 1.5, color: 0x07080d }); if (t > 95.5 && t < 96.2) G.glow.circle(p[0], p[1] - 0.2 * p[2], 0.8 * p[2]).fill({ color: 0xbca8e8, alpha: 0.5 * (1 - Math.abs(t - 96) / 0.5) }); } }
  if (t >= 141.2) {
    const u = Math.min(1, (t - 141.2) / 0.4);
    for (const [key, who] of [['katana', 'sasuke'], ['kasaka', 'jinwoo'], ['demon', 'jinwoo']]) {
      const rest = WEAPON_REST[key];
      const a = sampleActor(who, 141.2);
      const x = a.x + (rest[0] - a.x) * u, z = a.z + (rest[2] - a.z) * u, y = groundY(x, z, t) + 0.05 + (1 - u) * 0.5;
      const p = project(cam, x, y, z); if (!p) continue;
      const v = makeView(p[0], p[1], p[2], 1);
      if (key === 'katana') drawKatana(G.props, null, v, [0, 0], rest[3] * u + (1 - u) * 40, { ol: 1.2 });
      else drawDagger(G.props, v, [0, 0], rest[3], key, 1, 1.2);
    }
  }
  G.props.zIndex = 50;
  // FX
  drawRocks(G.fxCore, G.glow, cam, t);
  drawAmaterasu(G.fxCore, G.glow, cam, t);
  drawChidori(G.coreAdd, G.glow, cam, t, reduced);
  drawFireball(G.coreAdd, G.glow, cam, t);
  drawKirin(G.coreAdd, G.glow, cam, t, reduced);
  drawCollision(G.coreAdd, G.glow, cam, t, reduced);
  drawChunks(G.chunks, cam, t, L);
  drawForeground(G.fg, cam, t);
  // particles
  const n = evalParticles(cam, t, L, lists);
  evalRain(cam, t, L, lists, reduced);
  fillPC('back', lists.back); fillPC('norm', lists.norm); fillPC('add', lists.add); fillPC('rain', lists.rain);
  stats.maxParticles = Math.max(stats.maxParticles, lists.back.length + lists.norm.length + lists.add.length + lists.rain.length);
  // overlays: lightning flash, POV, genjutsu, saturation
  if (flash > 0.02 && !reduced) G.overlay.rect(0, 0, W, H).fill({ color: 0x8fa6c8, alpha: flash * 0.07 });
  if (cam.pov === 'S') { G.overlay.ellipse(130, H + 60, 420, 330).fill({ color: 0x07080d, alpha: 0.85 }); G.overlay.poly([0, H, 60, 640, 230, 700, 330, H], true).fill({ color: 0x0a0b12, alpha: 0.9 }); }
  G.redVignette.visible = !!(cam.pov && (t > 11.38 && t < 12.0 || genj));
  G.redVignette.alpha = genj ? 0.9 : 0.55;
  const filt = [];
  let sat = 0;
  if (genj) sat = -0.55 * (t > 78.0 ? Math.max(0, 1 - (t - 78.0) / (8 / 60)) : 1);
  if (t >= 92 && t < 95) sat = -0.1;
  if (sat) { cm.reset(); cm.saturate(sat, false); filt.push(cm); }
  scene.filters = filt.length ? filt : null;
  // camera shake + genjutsu horizon tilt
  const sh = shakeAt(t, reduced);
  const tilt = genj ? 6 * Math.PI / 180 * Math.sin(Math.min(1, (t - 75.6) / 0.5) * Math.PI / 2) * (t > 78 ? Math.max(0, 1 - (t - 78) / (8 / 60)) : 1) : 0;
  world.pivot.set(W / 2, H / 2); world.position.set(W / 2 + sh.x, H / 2 + sh.y); world.rotation = sh.r + tilt;
  if (lastShot !== cam.shot.id) lastShot = cam.shot.id;
  updateHUD(t, cam);
}

// ── HUD & controls ──
let hudEls;
function buildUI() {
  hudEls = { sHP: $('#s-hp'), sC: $('#s-c'), sE: $('#s-e'), jHP: $('#j-hp'), jM: $('#j-m'), jE: $('#j-e'), sHPn: $('#s-hp-n'), sCn: $('#s-c-n'), sEn: $('#s-e-n'), jHPn: $('#j-hp-n'), jMn: $('#j-m-n'), jEn: $('#j-e-n'), tc: $('#timecode'), act: $('#actlabel'), shot: $('#shotlabel'), cap: $('#caption'), scrub: $('#scrub') };
  const scrub = hudEls.scrub;
  scrub.max = TOTAL_FRAMES;
  const ticks = $('#ticks');
  for (const a of ACTS.slice(1)) { const d = document.createElement('i'); d.style.left = `${a.a / DURATION * 100}%`; ticks.appendChild(d); }
  const ch = $('#chapters');
  ACTS.forEach((a) => { const b = document.createElement('button'); b.type = 'button'; b.textContent = a.title.split(' · ')[0]; b.title = a.title; b.addEventListener('click', () => seek(a.a)); ch.appendChild(b); });
  let wasPlaying = false;
  scrub.addEventListener('pointerdown', () => { wasPlaying = clock.playing; if (clock.playing) pause(); });
  scrub.addEventListener('input', () => { clock.t = +scrub.value / 60; clock.ended = false; render(clock.t); });
  scrub.addEventListener('change', () => { seek(+scrub.value / 60); if (wasPlaying) play(); });
  $('#btn-play').addEventListener('click', () => (clock.playing ? pause() : play()));
  $('#btn-start').addEventListener('click', start);
  $('#btn-replay').addEventListener('click', () => { seek(0); play(); });
  $('#speed').addEventListener('change', (e) => setRate(+e.target.value));
  const vol = $('#volume'); vol.value = settings.volume; vol.addEventListener('input', () => { settings.volume = +vol.value; audio?.setVolume(settings.volume); saveSettings(); });
  const tg = (id, key, fn) => { const el = $(id); el.checked = settings[key]; el.addEventListener('change', () => { settings[key] = el.checked; saveSettings(); fn?.(); render(clock.t); }); };
  tg('#opt-hud', 'hud', () => document.body.classList.toggle('nohud', !settings.hud));
  tg('#opt-reduced', 'reduced', () => audio?.setReduced(settings.reduced));
  tg('#opt-reduced-start', 'reduced', () => { $('#opt-reduced').checked = settings.reduced; audio?.setReduced(settings.reduced); });
  tg('#opt-captions', 'captions');
  document.body.classList.toggle('nohud', !settings.hud);
  $('#btn-fs').addEventListener('click', () => { const el = document.documentElement; if (document.fullscreenElement) document.exitFullscreen?.(); else el.requestFullscreen?.().catch(() => {}); });
  addEventListener('keydown', (e) => {
    if (!clock.started || e.target.closest('input,select,button') && e.code !== 'Space') return;
    if (e.code === 'Space') { e.preventDefault(); clock.playing ? pause() : play(); }
    else if (e.code === 'ArrowRight') seek(clock.t + 5); else if (e.code === 'ArrowLeft') seek(clock.t - 5);
    else if (/^Digit[1-5]$/.test(e.code)) seek(ACTS[+e.code.slice(5) - 1].a);
    else if (e.code === 'KeyH') $('#opt-hud').click(); else if (e.code === 'KeyR') $('#opt-reduced').click();
  });
  document.addEventListener('visibilitychange', () => { if (document.hidden && clock.playing) pause(); });
  // auto-hide controls while playing
  let idle;
  const wake = () => { document.body.classList.remove('idle'); clearTimeout(idle); idle = setTimeout(() => { if (clock.playing) document.body.classList.add('idle'); }, 2600); };
  for (const ev of ['pointermove', 'pointerdown', 'keydown']) addEventListener(ev, wake);
}

function fmt(t) { const m = Math.floor(t / 60), s = t - m * 60; return `${m}:${s < 10 ? '0' : ''}${s.toFixed(1)}`; }
let hudLast = -1;
function updateHUD(t, cam) {
  const f = Math.floor(t * 60);
  hudEls.scrub.value = f;
  hudEls.tc.textContent = `${fmt(t)} / 2:40 · F${Math.min(f, TOTAL_FRAMES)}`;
  const act = ACTS.find((a) => t >= a.a && t < a.b) || ACTS[4];
  hudEls.act.textContent = act.title;
  hudEls.shot.textContent = `План ${String(cam.shot.id).padStart(2, '0')} · ${cam.shot.label}`;
  if (f !== hudLast) {
    hudLast = f;
    const s = snapshot(t);
    const set = (bar, num, v) => { bar.style.width = `${Math.max(0, v)}%`; num.textContent = Math.round(v); };
    set(hudEls.sHP, hudEls.sHPn, s.S.hp); set(hudEls.sC, hudEls.sCn, s.S.chakra); set(hudEls.sE, hudEls.sEn, s.S.e);
    set(hudEls.jHP, hudEls.jHPn, s.J.hp); set(hudEls.jM, hudEls.jMn, s.J.mana); set(hudEls.jE, hudEls.jEn, s.J.e);
  }
  const cap = settings.captions ? CAPTIONS.find(([a, b]) => t >= a && t < b) : null;
  hudEls.cap.textContent = cap ? cap[2] : '';
  hudEls.cap.classList.toggle('on', !!cap);
  $('#btn-play').dataset.state = clock.playing ? 'pause' : 'play';
  $('#btn-play').setAttribute('aria-label', clock.playing ? 'Пауза' : 'Воспроизвести');
}

// ── transport ──
async function start() {
  if (audio) { await audio.unlock(); }
  clock.started = true;
  document.body.classList.add('started');
  play();
}
function play() {
  if (clock.t >= DURATION - 1e-6) { clock.t = 0; }
  protectedDone.clear();
  if (audio && !audio.ready && clock.started) audio.unlock();
  clock.playing = true; clock.ended = false; clock.last = performance.now();
  document.body.classList.remove('ended');
  audio?.sync({ playing: true, sceneTime: clock.t, rate: settings.rate });
}
function pause() {
  clock.playing = false;
  audio?.sync({ playing: false, sceneTime: clock.t, rate: settings.rate });
  render(clock.t);
}
function seek(t) {
  protectedDone.clear();
  clock.t = Math.max(0, Math.min(DURATION, t));
  clock.ended = clock.t >= DURATION;
  document.body.classList.toggle('ended', clock.ended);
  audio?.sync({ playing: clock.playing && !clock.ended, sceneTime: clock.t, rate: settings.rate });
  render(clock.t);
}
function setRate(r) { settings.rate = r; audio?.sync({ playing: clock.playing, sceneTime: clock.t, rate: r }); clock.last = performance.now(); }

// key contacts a stall must not skip (first parry, three-arc block, Igris, main collision, crater)
const PROTECTED = [4.60, 13.10, 17.20, 35.40, 57.00, 98.20, 111.40, 131.90, 136.30];
const protectedDone = new Set();
let fpsAcc = 0, fpsN = 0, fpsT0 = performance.now();
function tick() {
  const now = performance.now();
  const dtReal = (now - clock.last) / 1000;
  clock.last = now;
  if (clock.playing) {
    // Master clock: the audio output clock when sound runs (visuals are pure functions of t, so a slow frame
    // simply shows a later moment); otherwise the frame clock, capped at 0.25 s per frame.
    const at = audio?.ready ? audio.currentSceneTime() : null;
    let next = at != null && Math.abs(at - clock.t) < 1.0 ? Math.max(clock.t, at) : clock.t + Math.min(dtReal, 0.25) * settings.rate;
    if (dtReal > 0.25) {
      // A stall that would jump over a key contact: hold at the contact and restart audio from there, once per contact.
      const p = PROTECTED.find((x) => x > clock.t && x <= next && !protectedDone.has(x));
      if (p !== undefined) {
        protectedDone.add(p); next = Math.max(clock.t, p - 0.05);
        stats.stalls = (stats.stalls || 0) + 1;
        audio?.sync({ playing: true, sceneTime: next, rate: settings.rate });
      }
    }
    if (at != null && Math.abs(at - clock.t) >= 1.0) audio.sync({ playing: true, sceneTime: clock.t, rate: settings.rate }); // audio was interrupted: re-anchor
    clock.t = next;
    if (clock.t >= DURATION) { clock.t = DURATION; clock.playing = false; clock.ended = true; document.body.classList.add('ended'); audio?.sync({ playing: false, sceneTime: DURATION, rate: settings.rate }); }
  }
  const t0 = performance.now();
  render(clock.t);
  stats.frameMs = stats.frameMs * 0.9 + (performance.now() - t0) * 0.1;
  // quality manager: measure, step down after 2 s over budget, step up after 5 s stable
  fpsAcc += dtReal; fpsN++;
  if (now - fpsT0 > 1000) { stats.fps = fpsN / ((now - fpsT0) / 1000); fpsT0 = now; fpsN = 0; }
  if (clock.playing && dtReal < 1.5) {
    const budget = 1 / (isMobile ? 30 : 55), d = Math.min(dtReal, 0.5);
    if (dtReal > budget * 1.2) { stats.slow += d; stats.fast = 0; } else { stats.fast += d; stats.slow = Math.max(0, stats.slow - d * 0.5); }
    if (stats.slow > 2 && settings.level < 2) { settings.level++; stats.slow = 0; stats.levelChanges++; applyQuality(); }
    if (stats.fast > 5 && settings.level > settings.maxLevel) { settings.level--; stats.fast = 0; stats.levelChanges++; applyQuality(); }
  }
}

// test/debug surface
window.__jeju = {
  seek, play, pause, start, setRate, render: (t) => render(t),
  get t() { return clock.t; }, get playing() { return clock.playing; }, get audio() { return audio; },
  snapshot: (t) => snapshot(t ?? clock.t), stats, settings, events: EVENTS, shots: SHOTS, shotAt, cameraAt,
  setQuality(l) { settings.level = settings.maxLevel = l; applyQuality(); },
};
init().catch((e) => { console.error(e); const el = $('#fatal'); if (el) { el.hidden = false; el.textContent = 'WebGL недоступен: ' + e.message; } });
