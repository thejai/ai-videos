// Cartoon characters: an organ or a thing with a face, noodle arms and legs. Every mood is a set of numbers, so one mood
// flows into the next instead of jumping.
import * as THREE from 'three';
import { mat } from './look.js';
import { V, group, ball, box, pill, ring, tube, cyl, organ, THINGS } from './things.js';

const spiky = () => { const g = group(ball(.42, mat('#7ac74f'), 0, .5, 0)); for (let i = 0; i < 26; i++) { const y = 1 - 2 * (i + .5) / 26, r = Math.sqrt(1 - y * y), a = i * 2.4, n = V(Math.cos(a) * r, y, Math.sin(a) * r); if (n.z > .55 && Math.abs(n.y) < .6) continue; const c = cyl(.022, .035, .14, mat('#5aa636'), n.x * .47, .5 + n.y * .47, n.z * .47, 10); c.quaternion.setFromUnitVectors(V(0, 1, 0), n); g.add(c, ball(.045, mat('#a6e05a'), n.x * .56, .5 + n.y * .56, n.z * .56)); } return g; };
const BODY = {
  heart: () => organ('heart'), brain: () => organ('brain'), liver: () => organ('liver'), stomach: () => organ('stomach'),
  kidney: () => group(tube([[.1, .42, 0], [-.12, .3, 0], [-.17, 0, 0], [-.12, -.3, 0], [.1, -.42, 0]], .25, mat('#b5483f', { rough: .4 }), 50), ball(.25, mat('#b5483f', { rough: .4 }), .1, .42, 0), ball(.25, mat('#b5483f', { rough: .4 }), .1, -.42, 0)),
  sugar: () => box(1, 1, .8, mat('#fdfdff', { rough: .8 }), 0, .5, 0, .17), fat: () => group(ball(.5, mat('#ffd35c', { rough: .35 }), 0, .45, 0, 1.12, .92, .95), ball(.26, mat('#ffd35c', { rough: .35 }), -.36, .24, .06), ball(.28, mat('#ffd35c', { rough: .35 }), .36, .22, .04), ball(.2, mat('#ffe08a', { rough: .35 }), .12, .86, 0)),
  germ: spiky, cell: () => group(ball(.52, mat('#e5383b', { rough: .35 }), 0, .5, 0, 1, .92, .62), (() => { const r = ring(.36, .1, mat('#f25c5e', { rough: .35 }), 0, .5, .16); r.scale.set(1, .92, 1); return r; })()),
  ...Object.fromEntries(['apple', 'orange', 'water', 'juice', 'cola', 'milk', 'chai', 'samosa', 'phone', 'clock', 'ghee'].map(n => [n, () => THINGS[n]()])),
};
export const BUDDIES = Object.keys(BODY);

const S = Math.sin, C = Math.cos, up = x => Math.max(0, x);
// hands are measured from the shoulder: x outwards, y up, z to the viewer
const rest = t => ({ x: 0, y: 0, sq: .028 * S(t * 2.6), rx: 0, ry: .1 * S(t * .8), rz: .035 * S(t * 1.3), lx: .2, ly: -.36 + .02 * S(t * 2.6), lz: .1, Rx: .2, Ry: -.36 + .02 * S(t * 2.6 + 1), Rz: .1, fl: 0, fr: 0, sl: 0, sr: 0, eye: 1, pu: 1, px: .3 * S(t * .7), py: 0, bt: 0, by: .1, open: 0, sm: 1 });
const MOOD = {
  idle: () => ({}),
  talk: t => ({ open: .18 + .5 * Math.abs(S(t * 8.5)) * (.65 + .35 * S(t * 2.3)), sq: .03 * S(t * 8.5) * .6 + .02 * S(t * 2.6), rz: .06 * S(t * 2.1), lx: .32, ly: .02 + .12 * S(t * 3.1), lz: .3, Rx: .3, Ry: -.05 + .13 * S(t * 2.6 + 2), Rz: .3, by: .35 + .2 * S(t * 3) }),
  happy: t => { const j = Math.abs(S(t * 4.4)); return { y: .34 * j, sq: .13 * j - .2 * Math.pow(1 - j, 3), lx: .3, ly: .42 + .06 * S(t * 8.8), Rx: .3, Ry: .42 + .06 * S(t * 8.8 + 1), lz: .1, Rz: .1, fl: .12 * j, fr: .12 * j, open: .55, by: .7, rz: .08 * S(t * 4.4) }; },
  sad: t => ({ sm: -1, bt: .5, by: .1, eye: .72, py: -.5, px: .1 * S(t), sq: -.07 + .02 * S(t * 1.6), rx: .1, rz: .05 * S(t * 1.1), lx: .1, Rx: .1, ly: -.42, Ry: -.42 }),
  scared: t => ({ x: .014 * S(t * 34), sm: -1, open: .5 + .08 * S(t * 17), eye: 1.28, pu: .62, bt: .55, by: .8, sq: .07 + .015 * S(t * 17), lx: .02, ly: .2, lz: .42, Rx: .02, Ry: .2, Rz: .42 }),
  angry: t => ({ sm: -1, bt: -.6, by: -.25, eye: .85, sq: .03 * S(t * 7), rx: .1, x: .02 * S(t * 7), lx: .24, ly: -.18, lz: .14, Rx: .24, Ry: -.18, Rz: .14, fl: .1 * up(S(t * 7)), open: .12 }),
  run: t => { const u = t * 9; return { ry: .75, rx: .12, y: .07 * Math.abs(S(u)), sq: .05 * C(2 * u), sl: .3 * S(u), sr: -.3 * S(u), fl: .2 * up(C(u)), fr: .2 * up(-C(u)), lx: .16, ly: -.06, lz: .3 * S(u), Rx: .16, Ry: -.06, Rz: -.3 * S(u), open: .3, by: .4 }; },
  sleep: t => ({ eye: .05, sq: .05 * S(t * 1.5), rz: .13 + .02 * S(t * 1.5), open: .1 + .08 * S(t * 1.5), sm: .6, by: .2, ly: -.4, Ry: -.4, ry: 0 }),
  strong: t => ({ lx: .3, ly: .26 + .05 * S(t * 5), lz: .12, Rx: .3, Ry: .26 + .05 * S(t * 5), Rz: .12, sq: .05 + .05 * S(t * 5), bt: -.25, by: .2, rz: .05 * S(t * 2.5), open: .1 }),
  wave: t => ({ Rx: .3 + .12 * S(t * 9), Ry: .42, Rz: .12, rz: .07 * S(t * 3), open: .4, by: .55, y: .03 * Math.abs(S(t * 4.5)) }),
  work: t => ({ lx: -.02 + .12 * C(t * 6), ly: -.06 + .12 * S(t * 6), lz: .46, Rx: -.02 + .12 * C(t * 6 + 3.1), Ry: -.06 + .12 * S(t * 6 + 3.1), Rz: .46, sq: .035 * S(t * 12), py: -.4, bt: -.15, rz: .05 * S(t * 6) }),
  think: t => ({ Rx: -.12, Ry: .02, Rz: .44, lx: .08, ly: -.22, lz: .34, px: .55, py: .6, by: .5, sm: .3, rz: .1 + .03 * S(t * 1.6) }),
  dizzy: t => ({ rz: .2 * S(t * 3), rx: .1 * C(t * 3), px: .7 * C(t * 7), py: .7 * S(t * 7), eye: 1.15, open: .3, sm: -.4, lx: .38, ly: .1 + .1 * S(t * 3), Rx: .38, Ry: .1 - .1 * S(t * 3), x: .05 * S(t * 3) }),
};
export const MOODS = Object.keys(MOOD);
export const state = (mood, t) => ({ ...rest(t), ...(MOOD[mood] || MOOD.idle)(t) });
export const mixState = (a, b, k) => { if (k <= 0) return a; if (k >= 1) return b; const o = {}; for (const i in a) o[i] = a[i] + (b[i] - a[i]) * k; return o; };

const LEG = .36;
export function buddy(who) {
  const root = group(), inner = group(), raw = BODY[who](), b = new THREE.Box3().setFromObject(raw), z = b.getSize(V()), k = Math.min(1.12 / z.y, 1.25 / z.x), hold = group(raw); { const m = b.getCenter(V()); raw.position.set(raw.position.x - m.x, raw.position.y - b.min.y, raw.position.z - m.z); } hold.scale.setScalar(k); inner.add(hold); root.add(inner);
  const w = z.x * k, h = z.y * k; hold.updateMatrixWorld(true); const ray = new THREE.Raycaster(), front = (x, y) => { ray.set(V(x, y, 5), V(0, 0, -1)); const hit = ray.intersectObject(hold, true)[0]; return hit ? hit.point.z : null; };
  const e = Math.min(.15, w * .19), fy = h * ({ samosa: .38, chai: .62, cell: .52, liver: .5, stomach: .56, phone: .6, juice: .46, cola: .5, water: .46, milk: .46 }[who] ?? .55), zf = Math.max(front(e, fy) ?? -9, front(-e, fy) ?? -9, front(0, fy - .16) ?? -9), zz = zf > -9 ? zf : z.z * k / 2;
  const face = group(), dark = mat('#1b1216'), white = mat('#ffffff', { rough: .3 }), r = Math.min(.125, w * .15), eyes = [], brows = []; face.position.set(0, fy, zz); inner.add(face);
  for (const s of [-1, 1]) { const eye = group(ball(r, white, 0, 0, 0, .92, 1.12, .45)), pu = group(ball(r * .56, dark, 0, 0, r * .3, 1, 1.08, .5), ball(r * .17, white, r * .16, r * .22, r * .56)); eye.add(pu); eye.position.set(s * e, .045, 0); face.add(eye); eyes.push([eye, pu]); const br = pill(.017, r * 1.15, dark, s * e, .045 + r * 1.5, .03); face.add(br); brows.push([br, s]); }
  const smile = ring(.068, .0135, dark, 0, 0, .02, Math.PI), open = group(ball(.07, mat('#7f1d1d'), 0, 0, 0, 1.15, 1, .35), ball(.045, mat('#f47c7c'), 0, -.03, .012, 1, .6, .35)); smile.userData.keep = true; const mouth = group(smile, open); mouth.position.y = -.125; face.add(mouth);
  for (const s of [-1, 1]) face.add(ball(.05, mat('#ff7a7a', { opacity: .45 }), s * (e + r * .95), -.07, -.005, 1.1, .7, .3));
  const skin = mat('#2a2030'), glove = mat('#ffffff', { rough: .5 }), shoe = mat('#ef4444'), limb = () => { const m = new THREE.Mesh(new THREE.BufferGeometry(), skin); m.castShadow = true; m.userData.noodle = true; root.add(m); return m; }, arms = [limb(), limb()], legs = [limb(), limb()];
  const hands = [1, -1].map(s => { const g = group(ball(.082, glove, 0, 0, 0, 1, 1, .85), ball(.038, glove, -s * .06, .05, .02)); root.add(g); return g; }), feet = [1, -1].map(() => { const g = group(ball(.1, shoe, 0, .045, .05, .85, .62, 1.5)); root.add(g); return g; });
  const bend = (m, a, c, d, rad) => { const q = new THREE.TubeGeometry(new THREE.QuadraticBezierCurve3(a, c, d), 14, rad, 8); m.geometry.dispose(); m.geometry = q; for (const x of m.children) x.geometry = q; };
  const at = (x, y, z) => V(x, y, z).applyMatrix4(inner.matrix);
  root.userData = { w, h: h + LEG, pose(p, t) {
    const sy = 1 + p.sq, sx = 1 / Math.sqrt(sy); inner.position.set(p.x, LEG + p.y, 0); inner.rotation.set(p.rx, p.ry, p.rz); inner.scale.set(sx, sy, sx); inner.updateMatrix();
    const blink = (() => { const u = (t + who.length * .7) % 3.3; return u > 3.12 ? Math.max(.06, Math.abs(u - 3.21) / .09) : 1; })();
    for (const [eye, pu] of eyes) { eye.scale.set(1, Math.max(.05, p.eye * blink), 1); pu.position.set(p.px * r * .32, p.py * r * .36, 0); pu.scale.setScalar(p.pu); } for (const [br, s] of brows) { br.rotation.z = Math.PI / 2 - s * p.bt; br.position.y = .045 + r * (1.5 + p.by * .35); }
    const o = Math.max(0, p.open), f = Math.max(-1, Math.min(1, p.sm)); open.scale.set(.85 + .3 * o, Math.max(.001, o * 1.25), 1); open.visible = o > .1; smile.visible = o <= .1; smile.rotation.z = Math.PI; smile.scale.set(1, f, 1); smile.position.y = .034 * f;
    [[p.lx, p.ly, p.lz, 1], [p.Rx, p.Ry, p.Rz, -1]].forEach(([x, y, z, s], i) => { const a = at(s * w * .43, h * .46, 0), d = at(s * (w * .43 + x), h * .46 + y, z), c = a.clone().lerp(d, .5).add(V(s * .13, -.07, .02)); bend(arms[i], a, c, d, .031); hands[i].position.copy(d); });
    [[p.fl, p.sl, 1], [p.fr, p.sr, -1]].forEach(([lift, step, s], i) => { const a = at(s * w * .17, .05, 0), n = V(S(p.ry), 0, C(p.ry)), air = Math.max(0, p.y - .02), d = V(p.x * .3 + s * w * .19, .035 + lift + air * .85, 0).addScaledVector(n, step), c = a.clone().lerp(d, .5).addScaledVector(n, .09); bend(legs[i], a, c, d.clone().add(V(0, .03, 0)), .034); feet[i].position.copy(d).add(V(0, -.035, 0)); feet[i].rotation.set(lift * 1.6, p.ry, 0); });
  } }; return root;
}
