// Everything that can stand in a scene: people, food, objects, furniture, organs. Built from simple shapes, no image files.
import * as THREE from 'three';
import { mat, ghost, look, lookId, vary } from './look.js';

export const V = (x, y, z) => new THREE.Vector3(x, y, z);
export const rnd = i => { const x = Math.sin(i * 127.1 + 11.7) * 43758.5453; return x - Math.floor(x); };
const mesh = (geo, m, x = 0, y = 0, z = 0) => { const o = new THREE.Mesh(geo, m); o.position.set(x, y, z); o.castShadow = o.receiveShadow = true; return o; };
export const group = (...c) => { const g = new THREE.Group(); c.flat().forEach(x => x && g.add(x)); return g; };
export const ball = (r, m, x, y, z, sx = 1, sy = 1, sz = 1) => { const o = mesh(new THREE.SphereGeometry(r, 36, 26), m, x, y, z); o.scale.set(sx, sy, sz); return o; };
export const cyl = (a, b, h, m, x, y, z, seg = 40) => mesh(new THREE.CylinderGeometry(a, b, h, seg), m, x, y, z);
export const pill = (r, h, m, x, y, z) => mesh(new THREE.CapsuleGeometry(r, h, 10, 26), m, x, y, z);
export function box(w, h, d, m, x, y, z, r = .03) {
  r = Math.min(r, w / 2.01, h / 2.01, d / 2.01); const s = new THREE.Shape(), a = w / 2 - r, b = h / 2 - r;
  s.absarc(a, b, r, 0, Math.PI / 2); s.absarc(-a, b, r, Math.PI / 2, Math.PI); s.absarc(-a, -b, r, Math.PI, Math.PI * 1.5); s.absarc(a, -b, r, Math.PI * 1.5, Math.PI * 2);
  const bevel = Math.min(r * .5, d * .2), g = new THREE.ExtrudeGeometry(s, { depth: d - 2 * bevel, bevelEnabled: true, bevelSize: bevel, bevelOffset: -bevel, bevelThickness: bevel, bevelSegments: 3, curveSegments: 8 });
  g.translate(0, 0, -(d - 2 * bevel) / 2); return mesh(g, m, x, y, z);
}
export const ring = (R, r, m, x, y, z, arc = Math.PI * 2) => mesh(new THREE.TorusGeometry(R, r, 14, 48, arc), m, x, y, z);
const curved = (pts, n = 48) => new THREE.SplineCurve(pts.map(p => new THREE.Vector2(...p))).getPoints(n).map(p => [Math.max(0, p.x), p.y]);
export const lathe = (pts, m, x, y, z) => mesh(new THREE.LatheGeometry(pts.map(p => new THREE.Vector2(...p)), 48), m, x, y, z);
export const tube = (pts, r, m, seg = 90) => mesh(new THREE.TubeGeometry(new THREE.CatmullRomCurve3(pts.map(p => V(...p))), seg, r, 16), m);
const turn = (o, x = 0, y = 0, z = 0) => { o.rotation.set(x, y, z); return o; };
const at = (o, x, y, z, s = 1) => { o.position.set(x, y, z); o.scale.setScalar(s); return o; };
/** Uneven surface: brain folds, samosa, liver. */
function lumpy(o, amount, freq) {
  const p = o.geometry.attributes.position, v = new THREE.Vector3();
  for (let i = 0; i < p.count; i++) { v.fromBufferAttribute(p, i); const n = Math.sin(v.x * freq + 1.3 * Math.sin(v.y * freq)) * Math.sin(v.y * freq * 1.1 + 1.7 * Math.sin(v.z * freq)) * Math.cos(v.z * freq * .9); v.multiplyScalar(1 + n * amount); p.setXYZ(i, v.x, v.y, v.z); }
  o.geometry.computeVertexNormals(); return o;
}

// ---------------------------------------------------------------- people
export const CAST = {
  man: { skin: '#c98a5e', hair: '#2a1d1a', top: '#f59e0b', bottom: '#334a7d', shoe: '#ef4444' },
  woman: { skin: '#d39a6e', hair: '#2b1a1c', top: '#e0457b', bottom: '#3c3a6b', shoe: '#ffffff', long: true },
  uncle: { skin: '#bd7f55', hair: '#5b5654', top: '#4f9d8f', bottom: '#4a4038', shoe: '#3b2a20', belly: 1.32, tash: true },
  beti: { skin: '#d39a6e', hair: '#2b1a1c', top: '#ec4899', bottom: '#3b5b8f', shoe: '#ffffff', long: true, size: .82 },
  beta: { skin: '#c98a5e', hair: '#231815', top: '#22a06b', bottom: '#46506b', shoe: '#ef4444', size: .78 },
  dada: { skin: '#b97a50', hair: '#e8e6e3', top: '#f3ead8', bottom: '#8a7f72', shoe: '#5b3a24', tash: true, specs: true, size: .96 },
  dadi: { skin: '#c08458', hair: '#dcd9d6', top: '#b45375', bottom: '#8c3a58', shoe: '#7c2d12', bun: true, specs: true, belly: 1.12, size: .92 },
  aunty: { skin: '#c98d62', hair: '#3a2b2b', top: '#8b5cf6', bottom: '#5b3aa8', shoe: '#7c2d12', belly: 1.16, bun: true, long: true },
};
CAST.papa = CAST.uncle; CAST.mummy = CAST.aunty;
/** A jointed cartoon person, 1.75 tall, looking to +z. real: body proportions of an adult, for the see-through body. */
export function person(who = 'man', o = {}) {
  const wear = { man: ['#f59e0b', '#3b82f6', '#10b981', '#ef4444', '#8b5cf6'], woman: ['#e0457b', '#14b8a6', '#f97316', '#6366f1', '#eab308'], uncle: ['#4f9d8f', '#b45309', '#64748b', '#7c3aed', '#be123c'], aunty: ['#8b5cf6', '#db2777', '#0d9488', '#ea580c', '#4f46e5'], beti: ['#ec4899', '#eab308', '#f97316', '#8b5cf6'], beta: ['#22a06b', '#3b82f6', '#ef4444', '#f59e0b'] }[{ papa: 'uncle', mummy: 'aunty' }[who] ?? who] || [(CAST[who] || CAST.man).top], c = { ...(CAST[who] || CAST.man), top: wear[vary(wear.length, 7)] }, g = !!o.ghost, sk = g ? o.ghost : mat(c.skin), top = g ? sk : mat(c.top), bot = g ? sk : mat(c.bottom), shoe = g ? sk : mat(c.shoe), hair = g ? sk : mat(c.hair), dark = mat('#1b1216');
  const J = {}, root = group(), hips = J.hips = group(); hips.position.y = .8; root.add(hips);
  const chest = J.chest = group(); hips.add(chest); const b = c.belly || 1;
  if (g) chest.add(lathe(curved([[0, -.13], [.12, -.12], [.17, -.04], [.163, .08], [.15, .2], [.172, .34], [.19, .44], [.165, .53], [.085, .575], [.052, .62], [.05, .68]]), sk));
  else {
    chest.add(lathe(curved([[0, -.1], [.15, -.09], [.178, 0], [.172 * b, .1], [.165 * (1 + (b - 1) * .6), .22], [.175, .36], [.165, .46], [.1, .53], [0, .545]]), top)); hips.add(ball(.172, bot, 0, -.03, 0, 1, .62, .86));
    chest.add(cyl(.062, .07, .12, sk, 0, .56, 0)); chest.add(turn(ring(.078, .02, top, 0, .535, 0), Math.PI / 2));
  }
  chest.children[0].scale.z = .84;
  const head = J.head = group(); head.position.y = g ? .64 : .59; chest.add(head);
  if (g) { head.add(ball(.125, sk, 0, .14, 0, .92, 1.18, 1)); }
  else {
    const H = group(); H.position.y = .2; head.add(H); H.add(ball(.215, sk, 0, 0, 0, 1, .98, .94), ball(.045, sk, -.212, -.02, 0, .6, 1, .8), ball(.045, sk, .212, -.02, 0, .6, 1, .8), ball(.028, sk, 0, -.035, .208, 1, .85, 1));
    const cap = mesh(new THREE.SphereGeometry(.228, 36, 26, 0, 7, 0, Math.PI * .5), hair, 0, .02, -.02); cap.rotation.x = -.38; H.add(cap);
    for (let i = 0; i < 5; i++) H.add(ball(.062, hair, -.12 + i * .06, .165 + .02 * Math.sin(i * 2), .13 - Math.abs(i - 2) * .02, 1.25, .75, .8));
    if (c.long) H.add(ball(.2, hair, 0, -.1, -.1, 1.12, 1.3, .62), ball(.07, hair, -.19, -.16, -.02, .8, 2.1, .9), ball(.07, hair, .19, -.16, -.02, .8, 2.1, .9));
    if (c.bun) H.add(ball(.1, hair, 0, .235, -.1), ball(.022, mat('#dc2626'), 0, .062, .203));
    J.eyes = group(); for (const s of [-1, 1]) { const e = group(ball(.03, dark, 0, 0, 0, .85, 1.15, .5), ball(.009, mat('#ffffff', { glow: .6 }), .009, .013, .014)); e.position.set(s * .078, .012, .192); J.eyes.add(e); } H.add(J.eyes);
    J.brows = group(); for (const s of [-1, 1]) { const e = pill(.0085, .05, hair, s * .08, .075, .2); e.rotation.z = Math.PI / 2; e.userData.s = s; J.brows.add(e); } H.add(J.brows);
    J.mouth = group(); J.smile = ring(.045, .0085, dark, 0, .02, 0, Math.PI); J.smile.rotation.z = Math.PI; J.open = ball(.034, mat('#7f1d1d'), 0, 0, 0, 1.15, 1, .35); J.mouth.add(J.smile, J.open); J.mouth.position.set(0, -.095, .19); J.mouth.rotation.x = .25; H.add(J.mouth);
    if (c.specs) { const f = mat('#3a2f2a'); H.add(ring(.05, .008, f, -.078, .012, .212), ring(.05, .008, f, .078, .012, .212), pill(.006, .05, f, 0, .02, .22)); H.children.at(-1).rotation.z = Math.PI / 2; }
    if (c.tash) H.add(turn(ball(.034, hair, -.03, -.068, .2, 1.2, .5, .5), 0, 0, .25), turn(ball(.034, hair, .03, -.068, .2, 1.2, .5, .5), 0, 0, -.25));
    for (const s of [-1, 1]) H.add(ball(.034, mat('#e8795f', { opacity: .35 }), s * .125, -.055, .165, 1, .7, .4));
  }
  const limb = (name, s, parent, x, y, r, a, bLen, m1, m2, tip) => {
    const j = J[name + s] = group(); j.position.set(x, y, 0); parent.add(j); j.add(pill(r, a - r, m1, 0, -a / 2, 0));
    const k = J[name + '2' + s] = group(); k.position.y = -a; j.add(k); k.add(pill(r * .86, bLen - r, m2, 0, -bLen / 2, 0)); const t = J[name + '3' + s] = group(tip()); t.position.y = -bLen; k.add(t);
  };
  for (const [s, d] of [['L', 1], ['R', -1]]) {
    limb('arm', s, chest, d * (g ? .215 : .2), .455, g ? .042 : .056, .28, .25, top, sk, () => ball(g ? .042 : .056, sk, 0, -.02, 0, .9, 1.15, .8));
    limb('leg', s, hips, d * .092, -.06, g ? .073 : .08, .36, .34, bot, bot, () => group(ball(.075, shoe, 0, -.01, .045, .85, .62, 1.55)));
  }
  root.userData.J = J; return root;
}
/** act: what the person does. k 0..1 blends into it. Returns nothing, only moves the joints. */
export function pose(p, act, t) {
  const J = p.userData.J, r = (n, x = 0, y = 0, z = 0) => J[n]?.rotation.set(x, y, z), S = Math.sin, br = S(t * 2.1); p.position.y = 0; p.rotation.set(0, p.userData.ry ?? 0, 0);
  J.hips.position.y = .8; J.hips.rotation.set(0, 0, 0); r('chest', .02 * br); r('head', .03 * br, .08 * S(t * .9)); for (const s of ['L', 'R']) { const d = s === 'L' ? 1 : -1; r('arm' + s, .04 * br, 0, d * .13); r('arm2' + s, -.22); r('leg' + s); r('leg2' + s); r('leg3' + s); }
  const sit = () => { J.hips.position.y = .53; for (const [s, d] of [['L', 1], ['R', -1]]) { r('leg' + s, -1.5, 0, d * .07); r('leg2' + s, 1.5); } };
  const face = (brow, smile, open = 0) => { if (!J.eyes) return; J.eyes.scale.y = t % 3.4 > 3.27 ? .12 : 1; J.brows.position.y = brow * .02; J.brows.children.forEach(b => b.rotation.z = Math.PI / 2 + b.userData.s * brow * -.0 + b.userData.s * (smile < 0 ? -.3 : .06)); J.smile.visible = !open; J.open.visible = !!open; J.smile.rotation.z = smile < 0 ? 0 : Math.PI; J.smile.position.y = smile < 0 ? -.03 : .02; J.open.scale.y = Math.max(.15, open); };
  const cyc = (sp, a) => { const u = t * sp; for (const [s, d] of [['L', 1], ['R', -1]]) { const w = S(u) * d; r('leg' + s, -w * a); r('leg2' + s, .07 + a * 1.75 * Math.pow((1 + Math.cos(u - .35) * d) / 2, 2.4)); r('leg3' + s, a * (.28 * w - .22 * Math.cos(u) * d)); r('arm' + s, w * a * 1.05, 0, d * .1); r('arm2' + s, -.35 - a * .75 - .22 * a * S(u - .6) * d); } J.hips.position.y = .775 - .022 * Math.cos(2 * u); J.hips.rotation.set(0, S(u) * .1, S(u) * .035); r('chest', .05 + a * .08, S(u) * .09); r('head', -.03, -S(u) * .06); };
  face(1, 1);
  if (act === 'walk') cyc(6.2, .55); else if (act === 'run') { cyc(9.5, .95); face(1, 1, .5); }
  else if (act === 'eat') { sit(); const u = (S(t * 2.6) + 1) / 2; r('armR', -.55 - .5 * u, 0, -.1 + .28 * u); r('arm2R', -.95 - 1.15 * u); r('armL', -.62, 0, .1); r('arm2L', -.95); r('head', .1 + .1 * (1 - u)); face(1, 1, u > .82 ? .9 : .25 + .2 * Math.abs(S(t * 9))); }
  else if (act === 'drink') { r('armR', -1.05, 0, .28); r('arm2R', -1.75 + .1 * S(t * 2)); r('head', -.16); face(1, 1, .4); }
  else if (act === 'phone' || act === 'slouch') { sit(); r('chest', act === 'slouch' ? -.3 : -.12); r('head', .38); if (act === 'phone') { for (const [s, d] of [['L', 1], ['R', -1]]) { r('arm' + s, -.5, 0, d * -.12); r('arm2' + s, -1.35 + .03 * S(t * 7 + d)); } face(0, 1); } else { r('head', .12, 0, .16 + .02 * br); r('armL', .1, 0, .5); r('armR', .1, 0, -.5); r('arm2L', -.2); r('arm2R', -.2); face(-1, -1); if (J.eyes) J.eyes.scale.y = .35; } }
  else if (act === 'chat') { sit(); r('head', .03 * br, .1 * S(t * 1.7)); r('armR', -.75 + .16 * S(t * 3), 0, -.12); r('arm2R', -1.15 + .22 * S(t * 4.1)); r('armL', -.6 + .1 * S(t * 2.4), 0, .12); r('arm2L', -1); face(1, 1, .25 + .5 * Math.abs(S(t * 9))); }
  else if (act === 'weak') { sit(); r('chest', .3 + .03 * br); r('head', .34, 0, .1 * S(t * .7)); r('armL', -.55, 0, -.12); r('arm2L', -.85); r('armR', -.95, 0, .3); r('arm2R', -1.95); face(-1, -1); if (J.eyes) J.eyes.scale.y = .4; }
  else if (act === 'worried') { r('chest', .06); r('head', .12, .06 * S(t * 1.3)); for (const [s, d] of [['L', 1], ['R', -1]]) { r('arm' + s, -.38, 0, d * -.3); r('arm2' + s, -1.35 + .05 * S(t * 5)); } face(1, -1); }
  else if (act === 'comfort') { r('chest', .04, .1, -.05); r('head', .08, .12 * S(t * .9)); r('armR', -.55 + .05 * S(t * 3), 0, -.95); r('arm2R', -.35); r('armL', -.4, 0, .1); r('arm2L', -.9); face(1, 1); }
  else if (act === 'work') { sit(); r('chest', .12); r('head', .1); for (const [s, d] of [['L', 1], ['R', -1]]) { r('arm' + s, -.75, 0, d * -.06); r('arm2' + s, -.85 + .06 * S(t * 11 + d * 2)); } face(0, 1); }
  else if (act === 'tired') { r('chest', .22 + .03 * br); r('head', .3, 0, .1 * S(t * .8)); r('armR', -1.0, 0, .32); r('arm2R', -2.0); face(-1, -1); if (J.eyes) J.eyes.scale.y = .4; }
  else if (act === 'sleep') { p.rotation.set(-Math.PI / 2, 0, 0); r('armL', -.35, 0, -.35); r('arm2L', -1.5); r('armR', 0, 0, -.2); if (J.eyes) J.eyes.scale.y = .08; J.smile.visible = true; J.open.visible = false; J.chest.scale.setScalar(1 + .012 * br); }
  else if (act === 'happy') { const h = Math.abs(S(t * 4.2)); p.position.y = .07 * h; r('armL', 0, 0, 2.55 + .15 * S(t * 8)); r('armR', 0, 0, -2.55 - .15 * S(t * 8)); r('arm2L'); r('arm2R'); face(1, 1, 1); }
  else if (act === 'think') { r('armR', -.85, 0, .42); r('arm2R', -2.05); r('armL', -.45, 0, -.5); r('arm2L', -1.35); r('head', -.06, .16, .13 + .03 * br); face(1, 1); }
  else if (act === 'point') { r('armR', -.4, 0, -1.55 + .06 * S(t * 3)); r('arm2R', -.1); face(1, 1, .3 + .35 * Math.abs(S(t * 8))); }
  else if (act === 'squat') { const u = (1 - Math.cos(t * 3)) / 2; J.hips.position.y = .8 - .3 * u; for (const s of ['L', 'R']) { r('leg' + s, -1.35 * u, 0, (s === 'L' ? 1 : -1) * .16); r('leg2' + s, 1.75 * u); r('leg3' + s, -.4 * u); r('arm' + s, -1.45 * u); r('arm2' + s, -.1); } r('chest', .42 * u); r('head', -.3 * u); }
  else if (act === 'stretch') { const u = .5 + .5 * S(t * 1.3); r('armL', 0, 0, 2.9); r('armR', 0, 0, -2.9); r('arm2L'); r('arm2R'); r('chest', -.05, 0, .2 * (u - .5)); }
  else if (act === 'talk') { r('armR', -.6 + .15 * S(t * 3), 0, -.15); r('arm2R', -1.1 + .2 * S(t * 4.1)); r('armL', -.4, 0, .15); r('arm2L', -.9 + .2 * S(t * 3.3)); face(1, 1, .3 + .5 * Math.abs(S(t * 9))); }
}
/** Any act at time t, flowing out of the act before it: k 0..1. Hands and head arrive a little later than the body. */
export function act(p, now, t, before, k) {
  const J = p.userData.J, all = Object.values(J).filter(j => j?.isObject3D), snap = () => all.map(j => [j.rotation.x, j.rotation.y, j.rotation.z, j.position.y, j.scale.x, j.scale.y, j.visible]), late = Object.entries(J).filter(([n]) => /^(arm2|arm3|head)/.test(n)).map(([, j]) => j);
  pose(p, now, t - .07); const lag = late.map(j => [j.rotation.x, j.rotation.y, j.rotation.z]); pose(p, now, t); late.forEach((j, i) => j.rotation.set((j.rotation.x + lag[i][0]) / 2, (j.rotation.y + lag[i][1]) / 2, (j.rotation.z + lag[i][2]) / 2)); if (!before || k >= 1) return;
  const b = snap(), at = p.position.y, br = p.rotation.clone(); pose(p, before, t); const a = snap(), m = (x, y) => x + (y - x) * k; all.forEach((j, i) => { j.rotation.set(m(a[i][0], b[i][0]), m(a[i][1], b[i][1]), m(a[i][2], b[i][2])); j.position.y = m(a[i][3], b[i][3]); j.scale.set(m(a[i][4], b[i][4]), m(a[i][5], b[i][5]), j.scale.z); j.visible = k > .5 ? b[i][6] : a[i][6]; });
  p.position.y = m(p.position.y, at); p.rotation.set(m(p.rotation.x, br.x), m(p.rotation.y, br.y), m(p.rotation.z, br.z));
}
export const ACTIONS = ['stand', 'walk', 'run', 'eat', 'drink', 'phone', 'slouch', 'work', 'tired', 'sleep', 'happy', 'think', 'point', 'squat', 'stretch', 'talk', 'chat', 'weak', 'worried', 'comfort'];
/** Acts done sitting down. */
export const SITS = ['eat', 'phone', 'slouch', 'work', 'chat', 'weak'];

// ---------------------------------------------------------------- food and objects, about 1 unit big, standing on y = 0
const bowl = (fill, c = '#e2e8f0') => group(lathe([[0, 0], [.2, 0], [.24, .03], [.42, .2], [.48, .36], [.45, .37], [.39, .22], [.2, .06], [0, .05]], mat(c, { side: THREE.DoubleSide })), fill && cyl(.44, .4, .06, mat(fill), 0, .29, 0));
const glass = (fill, level = .72, h = .95) => group(cyl(.27, .215, h * level, mat(fill, { rough: .2 }), 0, h * level / 2 + .03, 0), cyl(.31, .245, h, mat('#cfefff', { opacity: .13, rough: .05 }), 0, h / 2, 0), turn(ring(.31, .012, mat('#ffffff', { opacity: .7 }), 0, h, 0), Math.PI / 2));
const cubes = n => { const g = group(), m = mat('#ffffff', { rough: .8 }); let i = 0; for (let y = 0; i < n; y++) { const w = Math.max(1, Math.ceil(Math.sqrt(n)) - y); for (let a = 0; a < w && i < n; a++) for (let b = 0; b < w && i < n; b++, i++) g.add(turn(at(box(.2, .2, .2, m, 0, 0, 0, .03), (a - (w - 1) / 2) * .235, .1 + y * .21, (b - (w - 1) / 2) * .235), 0, (rnd(i) - .5) * .5)); } return g; };
const fruit = (c, sy = .95) => group(ball(.42, mat(c), 0, .4, 0, 1, sy, 1), cyl(.018, .024, .14, mat('#6b4423'), 0, .84, 0), turn(ball(.11, mat('#4d9a3a'), .12, .86, 0, 1.3, .25, .65), 0, 0, .4));
export const THINGS = {
  orange: () => { const g = fruit('#ff8c1a'); g.add(...[...Array(26)].map((_, i) => { const a = i * 2.4, y = 1 - 2 * (i + .5) / 26, q = Math.sqrt(1 - y * y); return ball(.012, mat('#e8740c'), Math.cos(a) * q * .418, .4 + y * .397, Math.sin(a) * q * .418); })); return g; },
  apple: () => fruit('#e23b3b', .88),
  juice: () => { const g = glass('#ff9d1f'); g.add(turn(cyl(.022, .022, 1.1, mat('#ef4444'), .1, .72, 0), 0, 0, -.22)); const s = turn(cyl(.2, .2, .04, mat('#ff8c1a'), .3, .96, .05), Math.PI / 2, 0, .3); s.add(cyl(.165, .165, .046, mat('#ffc46b'), 0, 0, 0)); g.add(s); return g; },
  water: () => glass('#7cd3ff', .8), milk: () => glass('#ffffff', .82), lassi: () => glass('#fff3da', .85),
  cola: () => { const g = glass('#3b1509', .8); for (let i = 0; i < 9; i++) g.add(ball(.02, mat('#c98b6a'), (rnd(i) - .5) * .34, .2 + rnd(i + 9) * .5, .23)); return g; },
  chai: () => group(lathe([[0, 0], [.2, 0], [.22, .1], [.18, .25], [.26, .52], [.24, .52], [.16, .25], [0, .05]], mat('#d9f1ff', { opacity: .4, side: THREE.DoubleSide })), lathe([[0, .04], [.19, .05], [.2, .12], [.165, .25], [.235, .46], [0, .46]], mat('#b8733a'))),
  banana: () => { const g = group(); for (const s of [-.16, 0, .16]) { const b = tube([[-.42, .5, 0], [-.3, .22, 0], [0, .1, 0], [.3, .2, 0], [.46, .42, 0]], .085, mat('#ffd43b')); b.position.z = s; b.rotation.y = s * 1.2; g.add(b); } g.add(ball(.07, mat('#7a5a20'), .47, .46, 0)); return g; },
  roti: () => { const g = group(); for (let i = 0; i < 4; i++) { const r = cyl(.5, .5, .035, mat('#e9bf85'), (rnd(i) - .5) * .05, .03 + i * .045, (rnd(i + 5) - .5) * .05); g.add(r); } for (let i = 0; i < 12; i++) g.add(cyl(.035 + .03 * rnd(i), .04, .008, mat('#9a6433'), (rnd(i + 20) - .5) * .65, .185, (rnd(i + 40) - .5) * .65)); return g; },
  rice: () => { const g = bowl(null, '#f59e0b'); g.add(ball(.41, mat('#ffffff'), 0, .3, 0, 1, .62, 1)); for (let i = 0; i < 90; i++) { const a = i * 2.4, q = Math.sqrt(i / 90) * .38; g.add(turn(pill(.011, .035, mat('#fffdf2'), Math.cos(a) * q, .3 + .25 * Math.sqrt(1 - (q / .41) ** 2), Math.sin(a) * q), rnd(i) * 3, rnd(i + 1) * 3, 0)); } return g; },
  dal: () => { const g = bowl('#eaa21f'); for (let i = 0; i < 7; i++) g.add(ball(.035, mat(i % 2 ? '#3f8f3a' : '#c2410c'), Math.cos(i * 2.2) * .24, .33, Math.sin(i * 2.2) * .24, 1.4, .35, 1)); return g; },
  sabzi: () => { const g = bowl('#6b9a35'); for (let i = 0; i < 16; i++) g.add(ball(.085, mat(['#4d9a3a', '#ff7a2f', '#ffd43b', '#79b93c'][i % 4]), Math.cos(i * 2.4) * .31 * Math.sqrt(i / 16), .36, Math.sin(i * 2.4) * .31 * Math.sqrt(i / 16))); return g; },
  salad: () => { const g = bowl('#8fcf5a', '#ffffff'); for (let i = 0; i < 9; i++) g.add(turn(cyl(.11, .11, .03, mat(i % 3 ? (i % 3 === 1 ? '#a6dd7c' : '#ff8a3d') : '#ef4444'), Math.cos(i * 2.4) * .25, .38 + .02 * (i % 3), Math.sin(i * 2.4) * .25), .3, i, .2)); return g; },
  curd: () => bowl('#ffffff', '#c2693d'),
  thali: () => { const g = group(cyl(.95, .88, .06, mat('#d7dde5', { metal: .3, rough: .3 }), 0, .03, 0), turn(ring(.93, .025, mat('#eef2f6', { metal: .3, rough: .3 }), 0, .07, 0), Math.PI / 2)); [['dal', -.5, -.36], ['sabzi', .04, -.6], ['curd', .54, -.32]].forEach(([n, x, z]) => g.add(at(THINGS[n](), x, .06, z, .5))); g.add(at(THINGS.roti(), -.36, .06, .34, .68), at(ball(.3, mat('#ffffff'), 0, 0, 0, 1, .6, 1), .38, .1, .34)); return g; },
  sweets: () => { const g = bowl('#c9782f', '#f8fafc'); for (let i = 0; i < 5; i++) g.add(ball(.155, mat('#7a3413', { rough: .25 }), Math.cos(i * 1.257) * .22, .4 + (i === 4 ? .12 : 0), Math.sin(i * 1.257) * .22)); return g; },
  samosa: () => { const f = x => { const o = lumpy(mesh(new THREE.ConeGeometry(.36, .58, 3, 8), mat('#dc9a45')), .05, 14); o.rotation.y = x; return o; }; return group(at(f(.4), -.2, .29, 0), at(f(1.3), .27, .26, .12, .9)); },
  egg: () => group(at(ball(.27, mat('#fff6ea'), 0, 0, 0, 1, 1.28, 1), -.24, .34, 0), turn(ball(.27, mat('#ffffff'), .3, .16, .12, 1.25, .55, 1), 0, .3), ball(.14, mat('#ffb01f'), .3, .28, .14, 1, .5, 1)),
  nuts: () => { const g = bowl(null, '#8b5e3c'); g.add(cyl(.42, .38, .1, mat('#a86a3a'), 0, .28, 0)); for (let i = 0; i < 30; i++) g.add(turn(ball(.062, mat(i % 3 ? '#b5723c' : '#e8c48e'), Math.cos(i * 2.4) * .36 * Math.sqrt(i / 30), .37, Math.sin(i * 2.4) * .36 * Math.sqrt(i / 30), 1.6, .75, 1), 0, i)); return g; },
  sugar: n => cubes(n || 6),
  ghee: () => group(cyl(.34, .34, .52, mat('#ffcf4a', { rough: .25 }), 0, .29, 0), cyl(.37, .37, .66, mat('#ffffff', { opacity: .22 }), 0, .33, 0), cyl(.39, .39, .12, mat('#a16207'), 0, .71, 0)),
  phone: () => { const p = box(.5, 1, .07, mat('#1f2937'), 0, .5, 0, .06); p.add(box(.44, .9, .01, mat('#60a5fa', { glow: .7 }), 0, 0, .037, .04)); for (let i = 0; i < 3; i++) p.add(box(.34, .17, .01, mat('#dbeafe', { glow: .4 }), 0, .28 - i * .25, .046, .03)); return group(p); },
  dumbbell: () => { const m = mat('#334155', { metal: .4, rough: .35 }), g = group(turn(cyl(.045, .045, .8, mat('#cbd5e1', { metal: .6, rough: .3 }), 0, .3, 0), 0, 0, Math.PI / 2)); for (const s of [-1, 1]) for (const [d, r] of [[.3, .28], [.4, .22]]) g.add(turn(cyl(r, r, .1, m, s * d, .3, 0), 0, 0, Math.PI / 2)); return g; },
  shoe: () => group(box(1, .11, .36, mat('#ffffff'), 0, .055, 0, .05), ball(.2, mat('#ef4444'), .2, .15, 0, 1.45, .75, .84), ball(.2, mat('#ef4444'), -.24, .24, 0, 1.05, 1.15, .8), turn(cyl(.13, .17, .2, mat('#ef4444'), -.2, .42, 0), 0, 0, .15), turn(ring(.125, .03, mat('#ffffff'), -.22, .52, 0), 1.57, .15), ...[0, 1, 2].map(i => turn(pill(.016, .17, mat('#ffffff'), .0 + i * .085, .345 - i * .035, 0), Math.PI / 2, 0, 0)), turn(pill(.022, .3, mat('#ffffff'), -.12, .17, .155), 0, 0, 1)),
  clock: () => { const g = group(turn(cyl(.5, .5, .12, mat('#ef4444'), 0, .52, 0), Math.PI / 2), turn(cyl(.42, .42, .13, mat('#ffffff'), 0, .52, .004), Math.PI / 2)); for (let i = 0; i < 12; i++) g.add(ball(.02, mat('#14213d'), Math.sin(i * Math.PI / 6) * .35, .52 + Math.cos(i * Math.PI / 6) * .35, .075, 1, 1, .4)); const h = group(box(.035, .22, .02, mat('#14213d'), 0, .11, 0, .01)), m = group(box(.028, .32, .02, mat('#ef4444'), 0, .16, 0, .01)); h.position.set(0, .52, .08); m.position.set(0, .52, .09); g.add(h, m); g.userData.tick = t => { m.rotation.z = -t * 1.6; h.rotation.z = -1 - t * .13; }; return g; },
  bed: () => at(bed(), 0, 0, 0, .5), pillow: () => ball(.4, mat('#e0f2fe'), 0, .16, 0, 1.3, .4, .85),
  moon: () => { const s = new THREE.Shape(); s.absarc(0, 0, .45, .7, Math.PI * 2 - .7, false); s.absarc(.3, 0, .33, Math.PI * 2 - 1.08, 1.08, true); const m = mesh(new THREE.ExtrudeGeometry(s, { depth: .08, bevelSize: .03, bevelThickness: .03, bevelSegments: 4, curveSegments: 30 }), mat('#ffe08a', { glow: .5 }), 0, .5, 0); return group(m); },
  heart: () => at(organ('heart'), 0, .5, 0, 4.6), brain: () => at(organ('brain'), 0, .4, 0, 4.3), liver: () => at(organ('liver'), 0, .4, 0, 4), kidneys: () => at(organ('kidneys'), 0, .5, 0, 4.2), stomach: () => at(organ('stomach'), 0, .5, 0, 4),
};

// ---------------------------------------------------------------- the product: its real photo, never redrawn
let shot = null; export const setProduct = img => { shot = img; };
/** The photo standing in the scene, h high. Its colours are left alone, so the pack looks as it does in the shop. */
export function pack(h = 1) {
  if (!shot) return group(box(.5, h, .3, mat('#cbd5e1'), 0, h / 2, 0)); const w = h * shot.width / shot.height, t = new THREE.Texture(shot); t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = 8; t.needsUpdate = true;
  const p = new THREE.Mesh(new THREE.PlaneGeometry(w, h), new THREE.MeshBasicMaterial({ map: t, transparent: true, alphaTest: .04, toneMapped: false })); p.position.y = h / 2; p.userData.plain = true; p.renderOrder = 3;
  const sh = new THREE.Mesh(new THREE.CircleGeometry(.5, 40), new THREE.MeshBasicMaterial({ color: '#000000', transparent: true, opacity: .22, depthWrite: false })); sh.rotation.x = -Math.PI / 2; sh.scale.set(w * 1.15, .3 * h, 1); sh.position.y = .006; sh.userData.plain = true; const g = group(sh, p); g.userData.w = w; g.userData.card = p; return g;
}
// ---------------------------------------------------------------- places
const bed = () => { const e = { env: 1 }, g = group(box(1.35, .3, 2.2, mat('#a16b43', e), 0, .2, 0), box(1.28, .22, 2.12, mat('#f8fafc', e), 0, .44, 0, .08), box(1.4, .95, .1, mat('#8a5836', e), 0, .55, -1.12), ball(.33, mat('#dbeafe'), 0, .6, -.82, 1.3, .32, .7)); return g; };
const plant = (x, z, s = 1) => at(group(cyl(.16, .12, .26, mat('#c2693d', { env: 1 }), 0, .13, 0), ...[...Array(7)].map((_, i) => turn(ball(.1, mat('#3f8f57', { env: 1 }), Math.cos(i * .9) * .13, .48 + .1 * (i % 3), Math.sin(i * .9) * .13, .7, 2.5, .35), .2, i, .5 - (i % 3) * .5))), x, 0, z, s);
const tree = (x, z, s = 1) => at(group(cyl(.09, .13, 1, mat('#8a5a3a', { env: 1 }), 0, .5, 0), ball(.55, mat('#4fae5c', { env: 1 }), 0, 1.35, 0), ball(.4, mat('#66c46e', { env: 1 }), .32, 1.15, .15), ball(.42, mat('#429a50', { env: 1 }), -.33, 1.2, .05)), x, 0, z, s);
function room(wall, floor) {
  const e = { env: 1 }, g = group(box(14, .1, 9, mat(floor, e), 0, -.05, 0, .01), box(14, 8, .1, mat(wall, e), 0, 4, -2.2, .01), box(14, .14, .06, mat('#ffffff', e), 0, .07, -2.13, .02));
  return g;
}
const windowOf = (night, x) => { const e = { env: 1 }, g = group(box(1.15, 1.35, .06, mat('#ffffff', e), 0, 0, 0), box(1, 1.2, .07, mat(night ? '#1e2a5a' : '#a9e0ff', { glow: night ? .1 : .35 }), 0, 0, .01), box(.05, 1.2, .1, mat('#ffffff', e), 0, 0, .01), box(1, .05, .1, mat('#ffffff', e), 0, 0, .01)); if (night) g.add(at(THINGS.moon(), .22, -.1, .06, .42)); g.position.set(x, 2.1, -2.1); return g; };
export function place(name) {
  const e = { env: 1 }, legs = (w, d, h, c) => [[-1, -1], [1, -1], [-1, 1], [1, 1]].map(([a, b]) => cyl(.04, .035, h, mat(c, e), a * w, h / 2, b * d)); let g;
  if (name === 'dining') { g = room('#ffe0b8', '#d79a68'); g.add(windowOf(false, -1.25), at(group(box(.75, .55, .05, mat('#e76f51', e)), box(.6, .42, .06, mat('#ffe8cc', e), 0, 0, .004)), .95, 2.25, -2.1), plant(1.75, -1.6, 1.4)); g.add(box(.62, .08, .55, mat('#a35f34', e), 0, .4, -.02), box(.62, .85, .07, mat('#a35f34', e), 0, .85, -.3), ...legs(.26, .22, .4, '#8a4d28')); g.add(box(1.9, .07, .78, mat('#b8753f', e), 0, .74, .72), ...[[-.85, .45], [.85, .45], [-.85, 1], [.85, 1]].map(([x, z]) => cyl(.045, .04, .72, mat('#94592c', e), x, .36, z)), at(THINGS.thali(), 0, .78, .7, .37), at(THINGS.water(), .62, .78, .62, .26)); }
  else if (name === 'sofa') { const c = mat('#5b8def', e), d = mat('#4877d6', e); g = room('#ffd3c2', '#c78f6c'); g.add(windowOf(true, -1.3), plant(1.7, -1.5, 1.5), box(2.3, .3, .85, d, 0, .28, -.1, .1), box(2.1, .16, .8, c, 0, .44, -.05, .07), box(2.3, .85, .26, d, 0, .75, -.5, .12), box(.25, .62, .9, c, -1.15, .45, -.08, .12), box(.25, .62, .9, c, 1.15, .45, -.08, .12), turn(box(.42, .4, .14, mat('#ffc857', e), .75, .7, -.28, .07), -.2, 0, .2), turn(cyl(1.3, 1.3, .02, mat('#ffe9d6', e), 0, .01, .9), 0)); }
  else if (name === 'bedroom') { g = room('#8ea4e8', '#7a6a9e'); g.add(windowOf(true, -.95), bed(), at(group(box(.45, .5, .42, mat('#a16b43', e), 0, .25, 0), cyl(.03, .05, .22, mat('#f8fafc', e), 0, .61, 0), cyl(.1, .18, .2, mat('#ffdf8a', { glow: .7 }), 0, .8, 0)), 1.1, 0, -.95)); }
  else if (name === 'office') { g = room('#d7e8ee', '#b9a48c'); g.add(windowOf(false, 1.2), plant(-1.7, -1.5, 1.5), box(.62, .09, .55, mat('#334155', e), 0, .4, -.02), box(.55, .8, .08, mat('#334155', e), 0, .9, -.32), cyl(.05, .05, .36, mat('#64748b', e), 0, .2, 0), box(1.9, .07, .75, mat('#d9a066', e), 0, .74, .72), box(.08, .72, .7, mat('#c98d55', e), -.88, .36, .72), box(.08, .72, .7, mat('#c98d55', e), .88, .36, .72), box(.6, .02, .4, mat('#94a3b8'), 0, .79, .66), turn(box(.6, .4, .02, mat('#94a3b8'), 0, .97, .9), .25), at(THINGS.chai(), .62, .78, .7, .3)); }
  else if (name === 'park') {
    g = group(box(30, .1, 14, mat('#9bd46a', e), 0, -.06, 0, .01), box(30, .1, 1.5, mat('#f0d9ae', e), 0, -.045, 0, .01)); const mv = group(), sky = new THREE.Mesh(new THREE.PlaneGeometry(60, 30), new THREE.MeshBasicMaterial({ color: { story: '#a8e2ff', xray: '#0f3b46', info: '#dff3f7', cinema: '#1a1440' }[lookId()] })); sky.position.set(0, 8, -8); g.add(mv, sky);
    for (let i = 0; i < 12; i++) mv.add(tree(i * 2.1 - 12, -2.6 - 1.2 * rnd(i), 1.25 + .5 * rnd(i + 5))); for (let i = 0; i < 26; i++) mv.add(at(group(ball(.05, mat(['#ff7aa2', '#ffd43b', '#ffffff'][i % 3], e), 0, .12, 0), cyl(.008, .008, .12, mat('#4d9a3a', e), 0, .06, 0)), i - 13 + rnd(i), 0, i % 2 ? 1.05 + rnd(i) * .5 : -1.1)); for (let i = 0; i < 24; i++) mv.add(box(.35, .012, .06, mat('#fff6df', e), i * 1.05 - 12.6, .008, 0));
    for (let i = 0; i < 4; i++) g.add(group(ball(.45, mat('#ffffff', e), i * 3 - 4.5, 4.3 + rnd(i), -5, 1.6, .6, .6), ball(.32, mat('#ffffff', e), i * 3 - 4, 4.55 + rnd(i), -5, 1.3, .7, .6))); g.add(ball(.55, mat('#ffe066', { glow: .8 }), 1.7, 4.4, -5.5)); g.userData.scroll = d => { mv.position.x = -(d % 2.1); };
  } else if (name === 'inside') { const s = new THREE.SphereGeometry(6, 72, 54), P = s.attributes.position, v = V(); for (let i = 0; i < P.count; i++) { v.fromBufferAttribute(P, i); v.multiplyScalar(1 + .05 * Math.sin(v.x * 2.3 + 1) * Math.sin(v.y * 2.1) * Math.cos(v.z * 1.9)); P.setXYZ(i, v.x, v.y, v.z); } s.computeVertexNormals(); const m = mat('#f08a8f', { side: THREE.BackSide }); m.color.lerp(new THREE.Color(look().bg[1]), lookId() === 'story' ? 0 : .45); const c = new THREE.Mesh(s, m); c.position.y = 1.6; c.userData.plain = true; g = group(c, cyl(1.7, 1.9, .16, mat('#f7b2ad'), 0, -.08, 0, 64)); for (let i = 0; i < 9; i++) g.add(ball(.05 + .07 * rnd(i), mat('#e5686f'), Math.cos(i * 2.4) * 2.4, .1 + rnd(i + 3) * 3.2, -2.4 - rnd(i))); }
  else if (name === 'gym') { g = room('#ffe1d0', '#9aa7b8'); g.add(box(2.1, .04, 1.2, mat('#7c5cff', e), 0, .02, 0, .02), at(THINGS.dumbbell(), -1.15, 0, -.7, .6), at(THINGS.dumbbell(), 1.2, 0, -.9, .6), windowOf(false, -1.2)); }
  else { g = group(cyl(1.5, 1.6, .12, mat('#ffffff', e), 0, -.06, 0, 64)); }
  return g;
}
export const PLACES = ['dining', 'sofa', 'bedroom', 'office', 'park', 'gym', 'inside', 'studio'];

// ---------------------------------------------------------------- organs, in body coordinates (0,0,0 = hips)
export function organ(name) {
  const m = (c, o) => mat(c, { rough: .4, ...o }); let g;
  if (name === 'brain') { g = group(); for (const s of [-1, 1]) g.add(at(lumpy(ball(.062, m('#f29ab0'), 0, 0, 0), .11, 78), s * .03, 0, 0)); g.children.forEach(c => c.scale.set(.82, .95, 1.35)); g.add(ball(.032, m('#d97f97'), 0, -.05, -.05, 1.4, .8, 1), cyl(.012, .012, .07, m('#e7a6a0'), 0, -.075, -.02)); }
  else if (name === 'heart') { g = group(ball(.036, m('#d92d3a'), -.018, .014, 0), ball(.036, m('#d92d3a'), .02, .014, 0), lathe(curved([[0, -.085], [.014, -.074], [.036, -.036], [.052, .0], [.046, .026], [.02, .042], [0, .044]]), m('#d92d3a'), .001, 0, 0), tube([[.0, .03, 0], [.0, .075, 0], [.03, .09, 0], [.05, .07, -.01]], .012, m('#ff7a7a'), 30), tube([[-.022, .03, 0], [-.026, .08, 0]], .011, m('#4f7fe0'), 20)); g.rotation.z = .12; }
  else if (name === 'lungs') { g = group(); for (const s of [-1, 1]) { const l = ball(.07, m('#f0a3a0'), s * .078, 0, 0, .78, 1.62, .8); l.rotation.z = -s * .12; g.add(l); } g.add(cyl(.012, .012, .1, m('#ffd9cf'), 0, .12, 0)); }
  else if (name === 'liver') { const a = lumpy(ball(.075, m('#9c3b2b'), -.04, 0, 0, 1.25, .75, .8), .06, 30), b = ball(.05, m('#ac4633'), .045, .018, .008, 1.3, .6, .7); g = group(a, b); }
  else if (name === 'stomach') { const c = [[.01, .075, 0], [.035, .05, 0], [.05, .01, .005], [.03, -.035, .01], [-.02, -.045, .012], [-.055, -.03, .01]]; g = group(ball(.046, m('#f2a37e'), .038, .02, 0, 1, 1.25, .85), ball(.037, m('#f2a37e'), .02, -.03, .006, 1.35, .85, .85), tube(c, .02, m('#f2a37e'), 40), cyl(.01, .01, .16, m('#e8b7a0'), .01, .15, 0)); }
  else if (name === 'pancreas') { g = group(); for (let i = 0; i < 9; i++) g.add(ball(.021 - i * .0011, m('#ffc24d', { glow: .15 }), -.055 + i * .0165, .004 * Math.sin(i * 2) + i * .0028, 0)); }
  else if (name === 'intestine') { const p = []; for (let i = 0; i <= 70; i++) { const v = i / 70, row = Math.floor(v * 5), f = v * 5 - row; p.push([(row % 2 ? 1 - 2 * f : 2 * f - 1) * .062, .055 - v * .125, .012 * Math.sin(i * 1.9)]); } g = group(tube(p, .0155, m('#f5a9a0'), 260), tube([[-.085, -.075, 0], [-.09, 0, 0], [-.085, .075, 0], [0, .083, .008], [.085, .075, 0], [.09, 0, 0], [.08, -.08, 0], [.01, -.1, 0]], .021, m('#d97a6c'), 90)); }
  else if (name === 'kidneys') { g = group(); for (const s of [-1, 1]) g.add(tube([[s * .062, .04, 0], [s * .082, .015, 0], [s * .082, -.015, 0], [s * .062, -.04, 0]], .023, m('#a8403a'), 24), ball(.023, m('#a8403a'), s * .062, .04, 0), ball(.023, m('#a8403a'), s * .062, -.04, 0), tube([[s * .055, 0, 0], [s * .03, -.06, 0], [s * .012, -.16, 0]], .006, m('#ffd27a'), 20)); }
  else throw new Error('unknown organ ' + name);
  return g;
}
export const ORGANS = { brain: [0, .795, .01], lungs: [0, .4, .02], heart: [.02, .37, .085], liver: [-.045, .235, .045], stomach: [.05, .215, .06], pancreas: [.015, .165, .075], intestine: [0, .055, .06], kidneys: [0, .17, -.05] };
