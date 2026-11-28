// Checks the timeline against the GDD acceptance criteria that can be verified without a browser.
// Run: node demos/jeju-shadow/tools/validate.mjs
import { SHOTS, ACTS, EVENTS, CHECKPOINTS, TOTAL_FRAMES, F, DAMAGE_LOG } from '../js/data.js';
import { snapshot } from '../js/state.js';

let fail = 0;
const ok = (cond, msg) => { if (!cond) { fail++; console.log('FAIL', msg); } };

// 1. 40 contiguous shots covering [0, 9600), 5 act borders
ok(SHOTS.length === 40, `40 shots (got ${SHOTS.length})`);
let cursor = 0;
for (const s of SHOTS) {
  ok(F(s.a) === cursor, `shot ${s.id} starts at F${F(s.a)}, expected F${cursor}`);
  ok(F(s.b) > F(s.a), `shot ${s.id} has positive length`);
  cursor = F(s.b);
  for (const k of s.cam) ok(k.t >= s.a - 1e-9 && k.t <= s.b + 1e-9, `shot ${s.id} camera key ${k.t} inside shot`);
}
ok(cursor === TOTAL_FRAMES, `shots end at F${cursor}`);
ok(JSON.stringify(ACTS.map(a => a.a).concat(160)) === JSON.stringify([0, 25, 55, 90, 130, 160]), 'act borders 0/25/55/90/130/160');

// 8. unique, stable ids; frames in range
const ids = new Set();
for (const e of EVENTS) { ok(!ids.has(e.id), `duplicate id ${e.id}`); ids.add(e.id); ok(Number.isInteger(e.frame) && e.frame >= 0 && e.frame < TOTAL_FRAMES, `${e.id} frame ${e.frame}`); }

// 5/9. checkpoints
const close = (a, b) => Math.abs(a - b) < 1e-6;
for (const c of CHECKPOINTS) {
  const s = snapshot(c.t, { before: !!c.before });
  const got = { S: [s.S.hp, s.S.chakra, s.S.e], J: [s.J.hp, s.J.mana, s.J.e] };
  for (const who of ['S', 'J']) ok(got[who].every((v, i) => close(v, c[who][i])), `checkpoint ${c.t}${c.before ? '−' : ''} ${who}: got ${got[who].map(v => +v.toFixed(2))} want ${c[who]}`);
}
const s130 = snapshot(130.0);
ok(s130.S.chakra === 0 && s130.J.mana === 0, `state at 130.0 after events is C0/M0 (got C${s130.S.chakra}/M${s130.J.mana})`);
for (const t of [24.9, 25.0, 54.9, 55.0, 89.9, 90.0, 129.9, 130.0, 142.0, 160.0]) {
  const s = snapshot(t);
  ok(s.errors.length === 0, `no errors at ${t}: ${s.errors}`);
  console.log(`  ${t.toFixed(1).padStart(5)}  S HP${s.S.hp} C${s.S.chakra} E${s.S.e.toFixed(1)}   J HP${s.J.hp} M${s.J.mana} E${s.J.e.toFixed(1)}`);
}
// HP never reaches 0, no negatives anywhere
for (let f = 0; f <= TOTAL_FRAMES; f += 6) {
  const s = snapshot(f / 60);
  if (s.S.hp <= 0 || s.J.hp <= 0 || s.S.chakra < 0 || s.J.mana < 0) { ok(false, `invalid resources at F${f}`); break; }
}
// 4. Beru: exactly two rebuilds, 8 and 10 mana, 36 and 54 frames
const rb = EVENTS.filter(e => e.id.startsWith('A3_beru_rebuild'));
ok(rb.length === 2, 'two Beru rebuilds');
ok(rb[0].cost.mana === 8 && rb[1].cost.mana === 10, 'rebuild costs 8/10');
ok(rb[0].expireFrame - rb[0].frame === 36 && rb[1].expireFrame - rb[1].frame === 54, 'rebuild durations 36/54 frames');
ok(rb[0].frame === 4056 && rb[0].expireFrame === 4092, 'first rebuild F4056–F4092');
// 10. last magic before 142 → ≥18 s without new magic attacks
const lastAbility = Math.max(...EVENTS.filter(e => e.type === 'ability').map(e => e.frame));
ok((TOTAL_FRAMES - lastAbility) / 60 >= 18, `≥18 s without new techniques at the end (last ability F${lastAbility})`);
// damage log totals
for (const a of ['sasuke', 'jinwoo']) ok(100 - DAMAGE_LOG[a].reduce((s, [, v]) => s + v, 0) === 4, `${a} ends at HP4`);
ok(EVENTS.find(e => e.id === 'blade_contact_01').frame === 276, 'blade_contact_01 at F276');

console.log(fail ? `\n${fail} check(s) failed` : '\nAll timeline checks passed');
process.exit(fail ? 1 : 0);
