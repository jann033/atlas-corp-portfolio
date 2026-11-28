// Timeline data for «Чеджу: предел тени». Pure data, no DOM: imported by the player and by tools/validate.mjs.
// Times are scene seconds; frames are F = round(t·60). Shot ranges are half-open [a, b).

export const FPS = 60;
export const TOTAL_FRAMES = 9600;
export const DURATION = TOTAL_FRAMES / FPS; // 160
export const F = (t) => Math.round(t * FPS);

export const ACTS = [
  { n: 1, a: 0, b: 25, title: 'I · Разведка', sub: 'Тайдзюцу, кендзюцу и чтение плеча' },
  { n: 2, a: 25, b: 55, title: 'II · Тени', sub: 'Телекинез, Игрис, Нагаши, огненный шар' },
  { n: 3, a: 55, b: 90, title: 'III · Цена восстановления', sub: 'Бер, рёбра Сусаноо, Аматэрасу' },
  { n: 4, a: 90, b: 130, title: 'IV · Пиковые формы', sub: 'Риннеган, Сусаноо, армия, Кирин' },
  { n: 5, a: 130, b: 160, title: 'V · Предел', sub: 'Столкновение и последние удары' },
];

// Camera key fields: t, at ('S'|'J'|'mid'|'beru'|'igris'|'rock1'|'sus'|'seam'|'kirin'|'fire'|[x,y,z]),
// dy (m), dx (m), s (px per metre at target depth), hz (horizon, frame fraction), oy/ox (target on screen),
// cut (start a new camera segment inside a shot), ins (detail insert), pov ('S'|'J'), e (ease).
export const SHOTS = [
  // ── Act 1 ──
  { id: 1, a: 0, b: 3, label: 'О · берег, медленный наезд', cam: [
    { t: 0, at: 'mid', dy: 0.95, s: 58, hz: 0.40, oy: 0.58 }, { t: 3, at: 'mid', dy: 0.95, s: 61.5, hz: 0.40, oy: 0.58, e: 'l' }] },
  { id: 2, a: 3, b: 6, label: 'О→С · рывок и первое парирование', cam: [
    { t: 3, at: 'mid', dy: 0.9, s: 62, hz: 0.40, oy: 0.58 }, { t: 4.2, at: 'mid', dy: 0.9, s: 70, hz: 0.40, oy: 0.58 },
    { t: 4.56, at: 'mid', dy: 1.0, s: 132, hz: 0.36, oy: 0.56, ox: 0.55 }, { t: 6, at: 'mid', dy: 1.0, s: 140, hz: 0.36, oy: 0.56, ox: 0.53 }] },
  { id: 3, a: 6, b: 9, label: 'С · захват, колено, локоть', cam: [
    { t: 6, at: 'mid', dy: 1.0, s: 165, hz: 0.34, oy: 0.56, ox: 0.56 }, { t: 7.1, at: 'mid', dy: 1.1, s: 175, hz: 0.34, oy: 0.56, ox: 0.56 },
    { t: 7.35, at: 'S', dy: 1.48, s: 470, hz: 0.32, oy: 0.48, ox: 0.46 }, { t: 7.75, at: 'S', dy: 1.45, s: 430, hz: 0.32, oy: 0.48, ox: 0.46 },
    { t: 8.1, at: 'mid', dy: 0.9, s: 150, hz: 0.34, oy: 0.58 }, { t: 9, at: 'mid', dy: 0.9, s: 140, hz: 0.34, oy: 0.58 }] },
  { id: 4, a: 9, b: 12, label: 'С → Д глаза → субъективный план', cam: [
    { t: 9, at: 'mid', dy: 0.9, s: 120, hz: 0.36, oy: 0.58 }, { t: 10.8, at: 'S', dy: 0.9, s: 130, hz: 0.36, oy: 0.58, ox: 0.42 },
    { t: 10.8, cut: 1, ins: 'eyeS', s: 1 }, { t: 11.35, ins: 'eyeS', s: 1 },
    { t: 11.35, cut: 1, at: 'J', dy: 1.0, s: 175, hz: 0.34, oy: 0.56, ox: 0.6, pov: 'S' }, { t: 12, at: 'J', dy: 1.0, s: 190, hz: 0.34, oy: 0.56, ox: 0.6, pov: 'S' }] },
  { id: 5, a: 12, b: 15, label: 'С · профиль, скрытый укол', cam: [
    { t: 12, at: 'mid', dy: 1.0, s: 170, hz: 0.35, oy: 0.57 }, { t: 15, at: 'mid', dy: 1.0, s: 165, hz: 0.35, oy: 0.57 }] },
  { id: 6, a: 15, b: 18, label: 'В → С · три дуги', cam: [
    { t: 15, at: 'mid', dy: 0.4, s: 48, hz: -0.55, oy: 0.56 }, { t: 15.6, at: 'mid', dy: 0.4, s: 50, hz: -0.55, oy: 0.56 },
    { t: 15.6, cut: 1, at: 'mid', dy: 1.0, s: 140, hz: 0.36, oy: 0.57 }, { t: 18, at: 'mid', dy: 1.0, s: 150, hz: 0.36, oy: 0.57 }] },
  { id: 7, a: 18, b: 22, label: 'Низкий С · толчок и борозда', cam: [
    { t: 18, at: 'S', dy: 0.8, dx: 0.9, s: 150, hz: 0.62, oy: 0.52 }, { t: 20.3, at: 'S', dy: 0.8, dx: 0.6, s: 150, hz: 0.62, oy: 0.52 },
    { t: 22, at: 'S', dy: 0.8, dx: 0.9, s: 140, hz: 0.62, oy: 0.52, e: 'o' }] },
  { id: 8, a: 22, b: 25, label: 'К ↔ К → О · вдох перед бурей', cam: [
    { t: 22, at: 'S', dy: 1.45, s: 520, hz: 0.30, oy: 0.46, ox: 0.44 }, { t: 22.85, at: 'S', dy: 1.45, s: 540, hz: 0.30, oy: 0.46, ox: 0.44, e: 'l' },
    { t: 22.85, cut: 1, at: 'J', dy: 1.52, s: 520, hz: 0.30, oy: 0.46, ox: 0.56 }, { t: 23.65, at: 'J', dy: 1.52, s: 540, hz: 0.30, oy: 0.46, ox: 0.56, e: 'l' },
    { t: 23.65, cut: 1, at: 'S', dy: 1.5, s: 420, hz: 0.62, oy: 0.62, ox: 0.42 }, { t: 24.3, at: 'S', dy: 1.6, s: 400, hz: 0.66, oy: 0.64, ox: 0.42, e: 'l' },
    { t: 24.3, cut: 1, at: 'mid', dy: 1.0, s: 64, hz: 0.40, oy: 0.58 }, { t: 25, at: 'mid', dy: 1.0, s: 64, hz: 0.40, oy: 0.58 }] },
  // ── Act 2 ──
  { id: 9, a: 25, b: 29, label: 'О · телекинез, обвал rock_A', cam: [
    { t: 25, at: 'mid', dy: 1.2, s: 62, hz: 0.40, oy: 0.58 }, { t: 26.3, at: 'mid', dy: 1.3, s: 66, hz: 0.40, oy: 0.58 },
    { t: 27.3, at: 'rock1', dy: 0, s: 90, hz: 0.40, oy: 0.52 }, { t: 28.1, at: 'S', dy: 1.0, dx: 1.5, s: 92, hz: 0.40, oy: 0.56 },
    { t: 29, at: 'mid', dy: 1.0, s: 66, hz: 0.40, oy: 0.58 }] },
  { id: 10, a: 29, b: 33, label: 'Низкий О · Игрис и пехота', cam: [
    { t: 29, at: 'igris', dy: 1.2, dx: -0.6, s: 92, hz: 0.66, oy: 0.56 }, { t: 33, at: 'igris', dy: 1.4, dx: -0.8, s: 82, hz: 0.66, oy: 0.56 }] },
  { id: 11, a: 33, b: 37, label: 'С сбоку · удар Игриса', cam: [
    { t: 33, at: 'SI', dy: 1.1, s: 120, hz: 0.36, oy: 0.58 }, { t: 37, at: 'SI', dy: 1.0, s: 125, hz: 0.36, oy: 0.58 }] },
  { id: 12, a: 37, b: 41, label: 'В → С лица J · Нагаши', cam: [
    { t: 37, at: 'S', dy: 0.3, dx: 2.0, s: 52, hz: -0.6, oy: 0.56 }, { t: 39.05, at: 'S', dy: 0.3, dx: 2.4, s: 50, hz: -0.6, oy: 0.56 },
    { t: 39.05, cut: 1, at: 'J', dy: 1.2, s: 260, hz: 0.34, oy: 0.52, ox: 0.56 }, { t: 41, at: 'J', dy: 1.2, s: 240, hz: 0.34, oy: 0.53, ox: 0.56 }] },
  { id: 13, a: 41, b: 45, label: 'О · жест → камень → удар', cam: [
    { t: 41, at: 'mid', dy: 1.0, s: 56, hz: 0.40, oy: 0.58, ox: 0.38 }, { t: 45, at: 'mid', dy: 1.0, s: 58, hz: 0.40, oy: 0.58, ox: 0.40 }] },
  { id: 14, a: 45, b: 48, label: 'С печати → О огненный шар', cam: [
    { t: 45, at: 'S', dy: 1.25, s: 230, hz: 0.34, oy: 0.52, ox: 0.44 }, { t: 46.1, at: 'S', dy: 1.3, s: 250, hz: 0.34, oy: 0.52, ox: 0.44 },
    { t: 46.1, cut: 1, at: 'mid', dy: 1.2, s: 58, hz: 0.42, oy: 0.58, ox: 0.47 }, { t: 48, at: 'mid', dy: 1.2, s: 56, hz: 0.42, oy: 0.58, ox: 0.5 }] },
  { id: 15, a: 48, b: 52, label: 'О вверх → К дыхания', cam: [
    { t: 48, at: [2.5, 1.0, 0.4], s: 70, hz: 0.40, oy: 0.60 }, { t: 49.95, at: [3.5, 7.5, -0.6], s: 48, hz: 0.70, oy: 0.55, e: 'io' },
    { t: 49.95, cut: 1, at: 'J', dy: 1.45, s: 420, hz: 0.32, oy: 0.48, ox: 0.55 }, { t: 50.9, at: 'J', dy: 1.45, s: 440, hz: 0.32, oy: 0.48, ox: 0.55, e: 'l' },
    { t: 50.9, cut: 1, at: 'S', dy: 1.42, s: 440, hz: 0.32, oy: 0.48, ox: 0.45 }, { t: 52, at: 'S', dy: 1.42, s: 460, hz: 0.32, oy: 0.48, ox: 0.45, e: 'l' }] },
  { id: 16, a: 52, b: 55, label: 'К → Д глаз → О · ЕМШ', cam: [
    { t: 52, at: 'S', dy: 1.45, s: 480, hz: 0.32, oy: 0.48, ox: 0.46 }, { t: 52.9, at: 'S', dy: 1.48, s: 520, hz: 0.32, oy: 0.47, ox: 0.46, e: 'l' },
    { t: 52.9, cut: 1, ins: 'eyesS', s: 1 }, { t: 53.5, ins: 'eyesS', s: 1 },
    { t: 53.5, cut: 1, at: 'mid', dy: 1.1, s: 74, hz: 0.40, oy: 0.58 }, { t: 55, at: 'mid', dy: 1.1, s: 67, hz: 0.40, oy: 0.58, e: 'o' }] },
  // ── Act 3 ──
  { id: 17, a: 55, b: 59, label: 'Низкий О → К плеча · Бер', cam: [
    { t: 55, at: 'mid', dy: 1.2, s: 56, hz: 0.64, oy: 0.58 }, { t: 56.9, at: 'mid', dy: 1.6, s: 60, hz: 0.64, oy: 0.56 },
    { t: 57.9, cut: 1, at: 'S', dy: 1.25, s: 330, hz: 0.34, oy: 0.50, ox: 0.46 }, { t: 59, at: 'S', dy: 1.25, s: 330, hz: 0.34, oy: 0.50, ox: 0.46 }] },
  { id: 18, a: 59, b: 63, label: 'С сквозь оболочку · стык', cam: [
    { t: 59, at: 'S', dy: 1.0, dx: -0.6, s: 128, hz: 0.38, oy: 0.57 }, { t: 63, at: 'S', dy: 1.0, dx: -0.2, s: 120, hz: 0.38, oy: 0.57 }] },
  { id: 19, a: 63, b: 67, label: 'С снизу → О · Аматэрасу', cam: [
    { t: 63, at: 'S', dy: 1.3, dx: 1.0, s: 130, hz: 0.66, oy: 0.50 }, { t: 64.6, at: 'S', dy: 1.4, dx: 1.4, s: 120, hz: 0.66, oy: 0.50 },
    { t: 65.6, at: 'fire', dy: 1.2, s: 64, hz: 0.42, oy: 0.58 }, { t: 67, at: 'fire', dy: 1.2, s: 60, hz: 0.42, oy: 0.58 }] },
  { id: 20, a: 67, b: 71, label: 'О · новая сборка, ожог руки', cam: [
    { t: 67, at: [0.6, 1.0, 0], s: 64, hz: 0.42, oy: 0.58 }, { t: 67.45, at: [0.6, 1.0, 0], s: 64, hz: 0.42, oy: 0.58 },
    { t: 67.45, cut: 1, at: 'J', dy: 1.25, dx: -0.35, s: 520, hz: 0.30, oy: 0.50, ox: 0.5 }, { t: 67.95, at: 'J', dy: 1.25, dx: -0.35, s: 540, hz: 0.30, oy: 0.50, ox: 0.5, e: 'l' },
    { t: 67.95, cut: 1, at: [0.4, 1.0, 0], s: 66, hz: 0.42, oy: 0.58 }, { t: 71, at: [-0.2, 1.0, 0], s: 64, hz: 0.42, oy: 0.58 }] },
  { id: 21, a: 71, b: 75, label: 'О → Д кисти J → О · цена повтора', cam: [
    { t: 71, at: [-1.6, 1.0, 0], s: 62, hz: 0.42, oy: 0.58 }, { t: 71.75, at: [-1.8, 1.0, 0], s: 62, hz: 0.42, oy: 0.58 },
    { t: 71.75, cut: 1, ins: 'handJ', s: 1 }, { t: 72.3, ins: 'handJ', s: 1 },
    { t: 72.3, cut: 1, at: [-1.6, 1.0, 0], s: 60, hz: 0.42, oy: 0.58 }, { t: 75, at: 'mid', dy: 1.0, s: 90, hz: 0.38, oy: 0.57 }] },
  { id: 22, a: 75, b: 80, label: 'Субъективный · гендзюцу', cam: [
    { t: 75, at: 'S', dy: 1.2, s: 150, hz: 0.36, oy: 0.55, ox: 0.45, pov: 'J' }, { t: 78.2, at: 'S', dy: 1.1, s: 135, hz: 0.36, oy: 0.56, ox: 0.45, pov: 'J' },
    { t: 78.2, cut: 1, at: 'J', dy: 1.25, s: 300, hz: 0.33, oy: 0.52, ox: 0.55 }, { t: 80, at: 'J', dy: 1.25, s: 280, hz: 0.33, oy: 0.52, ox: 0.55 }] },
  { id: 23, a: 80, b: 85, label: 'В → низкий С · плита кренится', cam: [
    { t: 80, at: 'mid', dy: 0.3, s: 46, hz: -0.55, oy: 0.56 }, { t: 82, at: 'mid', dy: 0.3, s: 48, hz: -0.55, oy: 0.56 },
    { t: 82, cut: 1, at: 'S', dy: 0.7, s: 150, hz: 0.62, oy: 0.55 }, { t: 85, at: 'S', dy: 0.5, s: 150, hz: 0.62, oy: 0.56 }] },
  { id: 24, a: 85, b: 90, label: 'С → О · удар ногой, тишина', cam: [
    { t: 85, at: 'mid', dy: 1.0, s: 150, hz: 0.36, oy: 0.57 }, { t: 86.6, at: 'mid', dy: 1.0, s: 120, hz: 0.36, oy: 0.57 },
    { t: 86.6, cut: 1, at: 'mid', dy: 1.0, s: 62, hz: 0.42, oy: 0.58 }, { t: 90, at: 'mid', dy: 1.0, s: 60, hz: 0.42, oy: 0.58, e: 'l' }] },
  // ── Act 4 ──
  { id: 25, a: 90, b: 95, label: 'К → О → Д левого глаза · Риннеган', cam: [
    { t: 90, at: 'S', dy: 1.42, s: 470, hz: 0.32, oy: 0.48, ox: 0.46 }, { t: 91.6, at: 'S', dy: 1.42, s: 490, hz: 0.32, oy: 0.48, ox: 0.46, e: 'l' },
    { t: 91.6, cut: 1, at: [3.5, 1.2, -1], s: 46, hz: 0.42, oy: 0.58 }, { t: 93.2, at: [5.0, 1.2, -1], s: 48, hz: 0.42, oy: 0.58, e: 'l' },
    { t: 93.2, cut: 1, ins: 'eyeSL', s: 1 }, { t: 94.6, ins: 'eyeSL', s: 1 },
    { t: 94.6, cut: 1, at: 'mid', dy: 1.0, s: 66, hz: 0.42, oy: 0.58 }, { t: 95, at: 'mid', dy: 1.0, s: 66, hz: 0.42, oy: 0.58 }] },
  { id: 26, a: 95, b: 100, label: 'В · обмен Риннеганом → С', cam: [
    { t: 95, at: [1.4, 0.4, -2.6], s: 46, hz: -0.6, oy: 0.56 }, { t: 96.7, at: [1.4, 0.4, -2.6], s: 47, hz: -0.6, oy: 0.56 },
    { t: 96.7, cut: 1, at: 'mid', dy: 1.0, s: 150, hz: 0.36, oy: 0.57 }, { t: 100, at: 'mid', dy: 1.0, s: 90, hz: 0.38, oy: 0.57 }] },
  { id: 27, a: 100, b: 105, label: 'Низкий С → сверхобщий · Сусаноо', cam: [
    { t: 100, at: 'S', dy: 1.0, s: 180, hz: 0.62, oy: 0.56 }, { t: 101.2, at: 'S', dy: 2.5, s: 120, hz: 0.66, oy: 0.56 },
    { t: 103.2, at: [-1, 16, -1], s: 32, hz: 0.66, oy: 0.52 }, { t: 105, at: [0, 22, -1], s: 14, hz: 0.66, oy: 0.50 }] },
  { id: 28, a: 105, b: 110, label: 'О · диагональный удар, стена обломков', cam: [
    { t: 105, at: [4, 20, -2], s: 15, hz: 0.68, oy: 0.50 }, { t: 110, at: [5, 19, -2], s: 15.5, hz: 0.68, oy: 0.50, e: 'l' }] },
  { id: 29, a: 110, b: 115, label: 'С у шва → О', cam: [
    { t: 110, at: 'seam', dy: -2, dx: 4, s: 58, hz: 0.58, oy: 0.52 }, { t: 112.6, at: 'seam', dy: -1, dx: 3, s: 64, hz: 0.58, oy: 0.52 },
    { t: 113.4, at: [2, 16, -1], s: 18, hz: 0.66, oy: 0.52 }, { t: 115, at: [3, 16, -1], s: 18, hz: 0.66, oy: 0.52 }] },
  { id: 30, a: 115, b: 120, label: 'В · три эшелона → С', cam: [
    { t: 115, at: [13, 0, 0.4], s: 30, hz: -0.5, oy: 0.6 }, { t: 117.4, at: [13, 0, 0.4], s: 32, hz: -0.5, oy: 0.6 },
    { t: 117.4, cut: 1, at: 'J', dy: 1.2, s: 230, hz: 0.34, oy: 0.52, ox: 0.52 }, { t: 120, at: 'J', dy: 1.2, s: 210, hz: 0.34, oy: 0.52, ox: 0.52 }] },
  { id: 31, a: 120, b: 125, label: 'Подъём к тучам · Кирин', cam: [
    { t: 120, at: 'sus', dy: -1, s: 90, hz: 0.52, oy: 0.55 }, { t: 121.6, at: 'sus', dy: 1, s: 70, hz: 0.56, oy: 0.55 },
    { t: 123.4, at: [-2, 46, -2], s: 10, hz: 0.95, oy: 0.5 }, { t: 125, at: [-1, 44, -2], s: 9.6, hz: 0.95, oy: 0.5 }] },
  { id: 32, a: 125, b: 130, label: 'О → К · клин и глаза', cam: [
    { t: 125, at: [3, 40, -2], s: 10, hz: 0.86, oy: 0.52 }, { t: 128.6, at: [3, 38, -2], s: 10.6, hz: 0.86, oy: 0.52, e: 'l' },
    { t: 128.6, cut: 1, ins: 'eyesFace', who: 'S', s: 1 }, { t: 129.0, ins: 'eyesFace', who: 'S', s: 1 },
    { t: 129.0, cut: 1, ins: 'eyesFace', who: 'J', s: 1 }, { t: 129.4, ins: 'eyesFace', who: 'J', s: 1 },
    { t: 129.4, cut: 1, at: [3, 38, -2], s: 10.6, hz: 0.86, oy: 0.52 }, { t: 130, at: [3, 38, -2], s: 10.6, hz: 0.86, oy: 0.52 }] },
  // ── Act 5 ──
  { id: 33, a: 130, b: 134, label: 'О → С · Кирин и клин', cam: [
    { t: 130, at: [2, 40, -2], s: 10.4, hz: 0.86, oy: 0.50 }, { t: 130.8, at: [-1, 32, -2], s: 13, hz: 0.8, oy: 0.50 },
    { t: 131.4, at: 'seam', dy: 1, dx: 1.5, s: 30, hz: 0.66, oy: 0.50 }, { t: 132.7, at: 'seam', dy: 1, dx: 1.5, s: 33, hz: 0.66, oy: 0.50, e: 'l' },
    { t: 133.2, at: [0, 14, -2], s: 13, hz: 0.7, oy: 0.52 }, { t: 134, at: [0, 12, -2], s: 11, hz: 0.7, oy: 0.52 }] },
  { id: 34, a: 134, b: 138, label: 'Сверхобщий · полусфера, кратер', cam: [
    { t: 134, at: [0, 12, -4], s: 9, hz: 0.66, oy: 0.52 }, { t: 135.6, at: [0, 6, -2], s: 8, D: 110, hz: 0.36, oy: 0.56 },
    { t: 138, at: [0, 0, -2], s: 8.5, D: 95, hz: 0.3, oy: 0.58, e: 'l' }] },
  { id: 35, a: 138, b: 142, label: 'О → два низких С · падение', cam: [
    { t: 138, at: [-0.5, 6, 0], s: 34, hz: 0.5, oy: 0.52 }, { t: 139.9, at: [-0.5, -3.5, 0], s: 44, hz: 0.5, oy: 0.56 },
    { t: 139.9, cut: 1, at: 'S', dy: 0.5, s: 165, hz: 0.6, oy: 0.58 }, { t: 141.0, at: 'S', dy: 0.5, s: 165, hz: 0.6, oy: 0.58, e: 'l' },
    { t: 141.0, cut: 1, at: 'J', dy: 0.5, s: 165, hz: 0.6, oy: 0.58 }, { t: 142, at: 'J', dy: 0.5, s: 165, hz: 0.6, oy: 0.58, e: 'l' }] },
  { id: 36, a: 142, b: 146, label: 'Низкий О · попытки подняться', cam: [
    { t: 142, at: 'mid', dy: 0.6, s: 118, hz: 0.6, oy: 0.6 }, { t: 146, at: 'mid', dy: 0.7, s: 122, hz: 0.6, oy: 0.6, e: 'l' }] },
  { id: 37, a: 146, b: 150, label: 'С профиль · без магии', cam: [
    { t: 146, at: 'mid', dy: 1.0, s: 205, hz: 0.42, oy: 0.56 }, { t: 150, at: 'mid', dy: 1.0, s: 215, hz: 0.42, oy: 0.56, e: 'l' }] },
  { id: 38, a: 150, b: 154, label: 'С без склеек · бросок, промах', cam: [
    { t: 150, at: 'mid', dy: 0.95, s: 220, hz: 0.42, oy: 0.56 }, { t: 154, at: 'mid', dy: 0.95, s: 215, hz: 0.42, oy: 0.56, e: 'l' }] },
  { id: 39, a: 154, b: 158, label: 'К руки → С профилей', cam: [
    { t: 154, at: 'S', dy: 1.1, dx: 0.3, s: 520, hz: 0.38, oy: 0.5 }, { t: 155.2, at: 'S', dy: 1.1, dx: 0.3, s: 540, hz: 0.38, oy: 0.5, e: 'l' },
    { t: 155.2, cut: 1, at: 'mid', dy: 0.9, s: 215, hz: 0.42, oy: 0.57 }, { t: 158, at: 'mid', dy: 0.8, s: 200, hz: 0.42, oy: 0.58, e: 'l' }] },
  { id: 40, a: 158, b: 160, label: 'Медленный отъезд · оба живы', cam: [
    { t: 158, at: 'mid', dy: 0.2, s: 140, hz: 0.52, oy: 0.62 }, { t: 160, at: 'mid', dy: 0.2, s: 129, hz: 0.52, oy: 0.62, e: 'l' }] },
];

// Camera shake events: [t, amplitude px @1080p, tau s]
export const SHAKES = [
  [4.60, 3, 0.10], [7.40, 4, 0.12], [13.80, 3, 0.10], [15.80, 2, 0.10], [17.20, 2, 0.10], [20.30, 5, 0.14],
  [28.00, 6, 0.16], [35.40, 7, 0.16], [38.40, 6, 0.14], [47.20, 7, 0.18], [57.00, 8, 0.18],
  [60.20, 5, 0.12], [61.40, 7, 0.14], [62.20, 4, 0.12], [84.20, 8, 0.18], [98.20, 6, 0.14],
  [104.20, 9, 0.20], [104.55, 9, 0.20], [107.40, 10, 0.22], [114.20, 8, 0.18],
  [132.10, 14, 0.20], [136.30, 16, 0.22], [140.00, 5, 0.14], [147.40, 2, 0.10], [148.40, 2, 0.10],
  [151.80, 1.5, 0.10], [153.00, 1.5, 0.10], [157.20, 1.5, 0.10],
];

// Local motion-time slow-downs [a, b, rate]: poses/particles move slower, the timeline and audio do not.
export const SLOWMO = [[12.20, 12.80, 0.35], [38.20, 38.80, 0.30], [111.20, 111.80, 0.40], [130.80, 132.10, 0.03], [138.40, 139.20, 0.35]];

export function motionTime(t) {
  let m = 0, prev = 0;
  for (const [a, b, r] of SLOWMO) {
    if (t <= a) return m + (t - prev);
    m += a - prev;
    if (t <= b) return m + (t - a) * r;
    m += (b - a) * r;
    prev = b;
  }
  return m + (t - prev);
}

// Resource checkpoints (GDD 3.1). '130-' means the state just before the 130.00 events.
export const CHECKPOINTS = [
  { t: 0, S: [100, 100, 100], J: [100, 100, 100] },
  { t: 25, S: [92, 98, 88], J: [94, 92, 90] },
  { t: 55, S: [82, 80, 65], J: [86, 73, 72] },
  { t: 90, S: [61, 58, 40], J: [68, 40, 45] },
  { t: 130, before: true, S: [31, 10, 16], J: [35, 10, 18] },
  { t: 142, S: [12, 0, 8], J: [12, 0, 8] },
  { t: 160, S: [4, 0, 0], J: [4, 0, 0] },
];
export const STAMINA = {
  sasuke: [[0, 100], [25, 88], [55, 65], [90, 40], [130, 16], [142, 8], [160, 0]],
  jinwoo: [[0, 100], [25, 90], [55, 72], [90, 45], [130, 18], [142, 8], [160, 0]],
};

// ── Event log: the single source of truth for resources, HP, forms and destruction ──
const E = [];
function ev(id, t, type, o = {}) { E.push({ id, frame: F(t), type, seed: hashStr(id), ...o }); }
export function hashStr(s) { let h = 2166136261; for (let i = 0; i < s.length; i++) { h ^= s.charCodeAt(i); h = Math.imul(h, 16777619); } return h >>> 0; }

// Abilities (costs are positive spend amounts)
ev('A1_J_dash_01', 4.20, 'ability', { actor: 'jinwoo', cost: { mana: 2 }, fx: ['dash_wake'] });
ev('A1_J_stealth', 9.60, 'ability', { actor: 'jinwoo', cost: { mana: 4 }, fx: ['stealth_wisps'], expireFrame: F(13.80) });
ev('A1_S_sharingan_focus', 11.00, 'ability', { actor: 'sasuke', cost: { chakra: 2 } });
ev('A1_J_dash_02', 15.30, 'ability', { actor: 'jinwoo', cost: { mana: 2 }, fx: ['dash_wake'] });
ev('A2_J_telekinesis', 25.60, 'ability', { actor: 'jinwoo', target: 'rock_T', cost: { mana: 6 } });
ev('A2_J_summon_igris', 30.80, 'ability', { actor: 'jinwoo', target: 'igris', cost: { mana: 10 }, fx: ['shadow_smoke'], summons: 13 });
ev('A2_S_nagashi', 37.80, 'ability', { actor: 'sasuke', cost: { chakra: 8 }, fx: ['chidori_arc', 'chidori_motes'], expireFrame: F(40.60) });
ev('A2_J_hold_igris', 41.80, 'ability', { actor: 'jinwoo', target: 'igris', cost: { mana: 3 } });
ev('A2_S_fireball', 46.20, 'ability', { actor: 'sasuke', cost: { chakra: 6 }, fx: ['fireball'], expireFrame: F(48.0) });
ev('A2_S_ems', 53.20, 'ability', { actor: 'sasuke', cost: { chakra: 4 } });
ev('A3_J_summon_beru', 55.80, 'ability', { actor: 'jinwoo', target: 'beru', cost: { mana: 8 }, fx: ['shadow_smoke'], summons: 1 });
ev('A3_S_ribs', 58.20, 'ability', { actor: 'sasuke', cost: { chakra: 8 }, fx: ['susanoo_shell'], expireFrame: F(90.00) });
ev('A3_S_amaterasu', 63.40, 'ability', { actor: 'sasuke', cost: { chakra: 8 }, fx: ['amaterasu_petals', 'kagutsuchi_spikes'] });
ev('A3_beru_rebuild_01', 67.60, 'ability', { actor: 'jinwoo', target: 'beru', cost: { mana: 8 }, worldAnchor: [3.0, 0.0, -1.5], fx: ['shadow_rebuild'], expireFrame: 4092 });
ev('A3_beru_rebuild_02', 71.80, 'ability', { actor: 'jinwoo', target: 'beru', cost: { mana: 10 }, worldAnchor: [-6.4, 0.0, -1.6], fx: ['shadow_rebuild'], expireFrame: F(71.80) + 54 });
ev('A3_S_genjutsu', 75.40, 'ability', { actor: 'sasuke', target: 'jinwoo', cost: { chakra: 6 }, expireFrame: F(78.00) });
ev('A3_J_bloodlust', 78.00, 'ability', { actor: 'jinwoo', cost: { mana: 7 } });
ev('A4_S_rinnegan_swap', 96.00, 'ability', { actor: 'sasuke', target: 'chitin_swap', cost: { chakra: 8 } });
ev('A4_S_susanoo_full', 100.80, 'ability', { actor: 'sasuke', cost: { chakra: 30 }, fx: ['susanoo_shell'], expireFrame: F(135.20) });
ev('A4_J_summon_army', 103.20, 'ability', { actor: 'jinwoo', cost: { mana: 12 }, fx: ['shadow_smoke'], summons: 82 });
ev('A4_J_formation', 116.00, 'ability', { actor: 'jinwoo', cost: { mana: 8 } });
ev('A4_S_kirin_aim', 121.00, 'ability', { actor: 'sasuke', cost: { chakra: 10 }, fx: ['kirin'] });
ev('A4_J_wedge', 125.20, 'ability', { actor: 'jinwoo', cost: { mana: 10 } });
ev('A5_S_kirin_release', 130.00, 'ability', { actor: 'sasuke', cost: { chakra: 10 } });
ev('A5_J_final_charge', 130.00, 'ability', { actor: 'jinwoo', cost: { mana: 10 } });

// HP log (GDD 3.8) — the only HP changes
export const DAMAGE_LOG = {
  sasuke: [[7.40, 3], [20.30, 5], [28.00, 4], [35.40, 6], [57.00, 7], [61.40, 6], [84.20, 8], [98.20, 9], [111.40, 12], [126.60, 9],
    [132.10, 6], [136.30, 9], [140.00, 4], [148.40, 3], [153.00, 3], [157.20, 2]],
  jinwoo: [[5.60, 2], [13.80, 4], [38.40, 5], [47.20, 3], [69.40, 6], [77.00, 4], [85.80, 8], [107.40, 10], [114.20, 9], [119.40, 6], [125.80, 8],
    [132.10, 7], [136.30, 11], [140.00, 5], [147.40, 3], [151.80, 3], [157.20, 2]],
};
for (const actor of ['sasuke', 'jinwoo']) for (const [t, hp] of DAMAGE_LOG[actor]) ev(`D_${actor === 'sasuke' ? 'S' : 'J'}_${t.toFixed(2)}`, t, 'damage', { actor, delta: { hp: -hp } });

// Contacts (one event each; never repeated)
ev('blade_contact_01', 4.60, 'contact', { actor: 'jinwoo', target: 'sasuke', fx: ['blade_sparks'], n: 18 });
ev('blade_contact_02', 13.10, 'contact', { actor: 'sasuke', target: 'jinwoo', fx: ['blade_sparks'], n: 10 });
ev('blade_contact_03', 15.80, 'contact', { actor: 'jinwoo', target: 'sasuke', fx: ['blade_sparks'], n: 20 });
ev('blade_contact_04', 17.20, 'contact', { actor: 'jinwoo', target: 'sasuke', fx: ['blade_sparks'], n: 34 });
ev('blade_contact_05', 35.40, 'contact', { actor: 'igris', target: 'sasuke', fx: ['blade_sparks'], n: 40 });
ev('contact_main', 132.10, 'contact', { actor: 'jinwoo', target: 'susanoo', fx: ['kirin', 'shock_ring'] });

// Forms (state switches, no cost)
ev('F_katana_draw_1', 4.40, 'form', { actor: 'sasuke', form: 'katana', value: 'drawn' });
ev('F_katana_sheath', 44.90, 'form', { actor: 'sasuke', form: 'katana', value: 'sheathed' });
ev('F_katana_draw_2', 53.90, 'form', { actor: 'sasuke', form: 'katana', value: 'drawn' });
ev('F_eyes_ems', 53.20, 'form', { actor: 'sasuke', form: 'eyes', value: 'ems' });
ev('F_eyes_rinnegan', 94.00, 'form', { actor: 'sasuke', form: 'eyes', value: 'rinnegan' });
ev('F_eyes_fade', 139.00, 'form', { actor: 'sasuke', form: 'eyes', value: 'spent' });
ev('F_beru_alive', 56.20, 'form', { actor: 'beru', form: 'beru', value: 'alive' });
ev('F_beru_destroyed_1', 66.40, 'destroy', { actor: 'sasuke', target: 'beru', form: 'beru', value: 'destroyed' });
ev('F_beru_alive_1', 68.20, 'form', { actor: 'beru', form: 'beru', value: 'alive' });
ev('F_beru_destroyed_2', 71.20, 'destroy', { actor: 'sasuke', target: 'beru', form: 'beru', value: 'destroyed' });
ev('F_beru_alive_2', 72.70, 'form', { actor: 'beru', form: 'beru', value: 'alive' });
ev('F_beru_lost', 135.20, 'destroy', { actor: 'sasuke', target: 'beru', form: 'beru', value: 'lost' });
ev('F_infantry_lost_12', 38.70, 'destroy', { actor: 'sasuke', target: 'infantry', count: 12 });
ev('F_infantry_lost_wave', 107.60, 'destroy', { actor: 'sasuke', target: 'infantry', count: 16 });
ev('F_infantry_lost_outer', 132.00, 'destroy', { actor: 'sasuke', target: 'infantry', count: 40 });
ev('F_army_lost', 135.20, 'destroy', { actor: 'sasuke', target: 'army', count: 'rest' });
ev('F_weapons_drop', 141.20, 'form', { actor: 'sasuke', form: 'katana', value: 'dropped' });

// World destruction (GDD 2.2)
ev('W_skid', 20.30, 'destroy', { target: 'ground', decal: 'skid' });
ev('W_rock_A', 28.00, 'destroy', { target: 'rock_A', fx: ['rock_debris'] });
ev('W_puddles_charged', 38.40, 'destroy', { target: 'puddles', decal: 'electric' });
ev('W_scorch', 47.20, 'destroy', { target: 'ground', decal: 'scorch' });
ev('W_crater_beru', 57.00, 'destroy', { target: 'ground', decal: 'crater2', fx: ['rock_debris', 'chitin_shards'] });
ev('W_black_fire', 63.40, 'destroy', { target: 'ground', decal: 'blackfire' });
ev('W_shelter_edge', 84.20, 'destroy', { target: 'slab_S', fx: ['rock_debris'] });
ev('W_footprints', 104.20, 'destroy', { target: 'ground', decal: 'footprints', fx: ['rock_debris'] });
ev('W_cliff_cut', 107.40, 'destroy', { target: 'cliff', fx: ['rock_debris'] });
ev('W_crack_open', 119.40, 'destroy', { target: 'crack', fx: ['rock_debris'] });
ev('W_shock_ring', 133.00, 'destroy', { target: 'all', fx: ['shock_ring'] });
ev('W_main_crater', 136.30, 'destroy', { target: 'ground', decal: 'mainCrater', fx: ['rock_debris'] });
ev('W_shore_gap', 138.00, 'destroy', { target: 'shore' });
ev('W_flood', 148.00, 'destroy', { target: 'bowl', decal: 'flood' });

// Sort by frame, then GDD same-frame order: form/summon → contact → resource/hp → destroy
const ORDER = { form: 0, ability: 1, contact: 2, damage: 3, destroy: 4, audio: 5 };
E.sort((a, b) => a.frame - b.frame || ORDER[a.type] - ORDER[b.type]);
export const EVENTS = E;

// Optional captions (off by default; the scene must read without them)
export const CAPTIONS = [
  [22.4, 24.4, 'Саске: «Эта сила на острове — твоя?»'],
  [50.5, 51.9, 'Джин-Ву: «Ты видишь больше, чем должен».'],
  [74.3, 75.3, 'Саске: «Смотри мне в глаза».'],
  [89.6, 90.8, 'Джин-Ву: «Ещё не всё».'],
  [143.2, 145.0, '(тяжёлое дыхание)'],
];
