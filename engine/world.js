// Turns the "visual" of a scene into a 3D world with a camera. Every kind works in every look.
import * as THREE from 'three';
import { mat, ghost, outline, lights, look, lookId, vary } from './look.js';
import { buddy, state, mixState } from './buddy.js';
import { usual } from './emote.js';
import { V, rnd, group, ball, cyl, box, pill, ring, person, pack, pose, act as perform, place, organ, ORGANS, THINGS, SITS, CAST } from './things.js';

export const clamp = (x, a = 0, b = 1) => Math.min(b, Math.max(a, x));
export const ease = x => 1 - Math.pow(1 - clamp(x), 3);
export const smooth = x => { x = clamp(x); return x * x * (3 - 2 * x); };
export const pop = x => { x = clamp(x); return x === 0 ? 0 : 1 + 2.2 * Math.pow(x - 1, 3) + 1.2 * Math.pow(x - 1, 2); };
/** Slow, fast, slow. */
export const glide = x => { x = clamp(x); return x < .5 ? 4 * x * x * x : 1 - Math.pow(2 - 2 * x, 3) / 2; };
export const lerp = (a, b, k) => a + (b - a) * k;

const sugar = (r = .03) => new THREE.InstancedMesh(new THREE.OctahedronGeometry(r, 0), mat('#ffd23f', { glow: lookId() === 'info' ? .15 : .75, rough: .3 }), 260);
const O = new THREE.Object3D();
const put = (inst, i, x, y, z, s = 1, a = 0) => { O.position.set(x, y, z); O.scale.setScalar(Math.max(1e-4, s)); O.rotation.set(a, a * 1.3, a * .7); O.updateMatrix(); inst.setMatrixAt(i, O.matrix); };
const done = inst => { inst.instanceMatrix.needsUpdate = true; inst.frustumCulled = false; };
const level = (s, o) => lerp(o.from ?? .3, o.to ?? o.from ?? .3, smooth((s.since(o.at ?? 0) - .1) / Math.min(2.4, Math.max(.8, s.dur * .5))));
const redCell = () => { const p = []; for (let i = 0; i <= 14; i++) { const a = i / 14 * Math.PI; p.push(new THREE.Vector2(Math.max(0, .135 + .055 * Math.sin(a) - (i === 0 || i === 14 ? .135 : 0)), .055 * Math.cos(a) * (i === 0 || i === 14 ? .35 : 1))); } return new THREE.LatheGeometry(p, 22); };

const KINDS = {
  person(o) {
    const act = o.act || 'stand', where = o.place || 'studio', w = group(), p = person(o.who), set = o.half && where === 'studio' ? group() : place(where); w.add(set, p);
    const side = act === 'walk' || act === 'run', sit = SITS.includes(act); p.userData.ry = side ? 1.05 : o.turn ?? (sit ? .0 : .12);
    const J = p.userData.J, hold = (joint, thing, x, y, z, k, rx = 0) => { const t = THINGS[thing](); t.scale.setScalar(k); t.position.set(x, y, z); t.rotation.x = rx; J[joint].add(t); };
    if (act === 'phone') hold('arm3L', 'phone', -.1, -.16, .04, .24, .5); if (act === 'drink') hold('arm3R', o.thing || 'water', 0, -.12, .05, .2, 1.9); if (act === 'eat') hold('arm3R', 'roti', 0, -.08, .02, .11);
    // the product is part of the scene: on the table, or next to the person
    let item = null; if (o.product) { const table = where === 'dining' || where === 'office'; item = pack(table ? .6 : 1.05); item.position.set(table ? .4 : .62, table ? .78 : 0, table ? .98 : .35); w.add(item); }
    let sub = { c: V(0, .9, 0), w: 1.35, h: 1.95 }, eye = V(.35, .28, 1);
    if (sit) { sub = { c: V(0, .86, .1), w: 1.75, h: 1.6 }; eye = V(.38, .32, 1); }
    if (act === 'sleep') { p.position.set(0, .66, .72); sub = { c: V(0, .62, 0), w: 1.75, h: 1.9 }; eye = V(.5, .95, .95); }
    const next = o.then, tall = act === 'happy' || next?.act === 'happy'; if (tall) sub.h = 2.3; if (item) { const table = where === 'dining' || where === 'office'; sub = table ? { c: V(.12, 1.12, .2), w: 1.4, h: 1.5 } : { ...sub, w: 2, c: V(.22, sub.c.y, 0) }; }
    return { w, sub, eye, frame(s) { if (item) { const k = pop((s.since(o.productAt ?? 0) - .05) / .4); item.visible = k > 0; item.scale.setScalar(Math.max(.001, k)); }
      // the act grows out of a quiet pose, and a second act out of the first
      const q = next ? s.since(next.at ?? 1) : -1, still = act === 'sleep' ? null : sit ? (act === 'work' ? 'phone' : 'work') : 'stand'; if (q > 0) perform(p, next.act, s.t + 1, act, glide(q / .6)); else perform(p, act, s.t + 1, still, still ? glide((s.t + .12) / .55) : 1); if (act === 'sleep') p.position.set(0, .72, .74); if (['phone', 'slouch', 'chat', 'weak'].includes(act)) p.position.z = where === 'sofa' ? .06 : 0; set.userData.scroll?.(s.t * (act === 'run' ? 3 : side ? 1.35 : 0)); },
      heads: s => { const q = next ? s.since(next.at ?? 1) : -1, sc = V(); return [{ p: J.head.getWorldPosition(sc).add(V(0, .5, 0)), kind: q > 0 ? next.emote ?? usual[next.act] : o.emote ?? usual[act], t: q > 0 ? q - .3 : s.t - .4 }]; } };
  },
  // a family scene: two or three people, each with an own act; whoever speaks the line moves and opens the mouth
  people(o) {
    const w = group(), where = o.place || 'sofa', set = o.half && where === 'studio' ? group() : place(where), n = o.cast.length; w.add(set); let sat = 0, up = 0; const stands = o.cast.filter(c => !SITS.includes(c.act) && c.act !== 'sleep').length;
    const sofa = where === 'sofa', table = where === 'dining' || where === 'office', cast = o.cast.map(c => {
      const act = c.act || 'stand', sit = SITS.includes(act), go = act === 'walk' || act === 'run'; let x, z;
      if (act === 'sleep') [x, z] = [0, 0]; else if (sit) [x, z] = sofa ? [n - stands > 1 ? [-.52, .52][sat++ % 2] : (sat++, stands ? -.4 : 0), .06] : [[0, 0], [-.95, -.1], [.95, -.1]][sat++ % 3];
      else { const k = up++; if (sofa || table || where === 'bedroom') [x, z] = sofa ? [[.62, -1.15][k % 2] + (n - stands > 1 ? .5 : 0), .85] : where === 'bedroom' ? [[1.02, -1.02][k % 2], .7] : [[.86, -.88][k % 2], .12]; else { x = (k - (stands - 1) / 2) * (stands > 2 ? .82 : .98); z = go ? -.12 * (k % 2) : k % 2 ? -.08 : .05; } }
      const p = person(c.who), hold = group(p), size = CAST[c.who]?.size ?? 1; hold.scale.setScalar(size); hold.position.set(x, sit ? .53 * (1 - size) : 0, z); w.add(hold); return { c, p, hold, act, sit, go, x, z }; });
    const mid = cast.reduce((a, q) => a + q.x, 0) / n, span = Math.max(...cast.map(q => q.x)) - Math.min(...cast.map(q => q.x)); for (const q of cast) q.p.userData.ry = q.go ? 1.05 : q.act === 'sleep' ? 0 : n > 1 ? clamp((mid - q.x) * .75, -.5, .5) : .12;
    const jump = cast.some(q => q.act === 'happy' || q.c.then?.act === 'happy'), low = cast.every(q => q.sit); let run = 0; if (cast.some(q => q.go)) run = cast.some(q => q.act === 'run') ? 3 : 1.35;
    return { w, sub: { c: V(mid, low ? .86 : .9, .1), w: span + (table ? 1.25 : 1.05), h: jump ? 2.25 : low ? 1.6 : 1.95 }, eye: V(.12, .2, 1), anchor: i => cast[i]?.hold.getWorldPosition(V()),
      frame(s) { cast.forEach((q, i) => { const c = q.c, t = s.t + 1 + i * 1.9, from = c.at ? s.since(c.at) : 9, k = glide(from / .5); q.hold.visible = from > 0; q.hold.position.x = q.x + (q.x >= mid ? 1 : -1) * 1.4 * (1 - k);
          const nx = c.then ? s.since(c.then.at ?? 1) : -1, now = nx > 0 ? c.then.act : q.act, before = nx > 0 && nx < .6 ? q.act : null, say = (c.says || []).reduce((a, l) => { const d = s.since(l), L = s.lines[l]; return L ? Math.max(a, glide((d + .05) / .22) * (1 - glide((s.t - L.end) / .28))) : a; }, 0);
          if (say > .01 && now !== 'sleep' && !q.go) perform(q.p, SITS.includes(now) ? 'chat' : 'talk', t, now, say); else if (before) perform(q.p, now, t, before, glide(nx / .6)); else perform(q.p, now, t, null, 1); if (q.act === 'sleep') q.p.position.set(0, .72, .74); });
        set.userData.scroll?.(s.t * run); },
      heads: s => cast.map(q => { const c = q.c, nx = c.then ? s.since(c.then.at ?? 1) : -1; return { p: q.p.userData.J.head.getWorldPosition(V()).add(V(0, .48 * q.hold.scale.x, 0)), kind: nx > 0 ? c.then.emote ?? usual[c.then.act] : c.emote ?? usual[q.act], t: nx > 0 ? nx - .3 : (c.at ? s.since(c.at) : s.t) - .5 }; }) };
  },
  // one or two cartoon characters with a face
  buddy(o) {
    const w = group(), two = o.cast.length > 1, set = o.half ? group() : place(o.place || 'inside'); w.add(set); let wide = 3.3;
    const cast = o.cast.map((c, i) => { const b = buddy(c.who), x = two ? (i ? .74 : -.74) : 0, holder = group(b); holder.position.x = x; w.add(holder); return { b, holder, x, c, side: two ? (i ? 1 : -1) : (vary(2, 3) ? 1 : -1) }; });
    if (!two) wide = fl0(cast[0].b.userData.w, o.flow);
    const fl = o.flow, bits = fl && new THREE.InstancedMesh(fl === 'waste' ? new THREE.DodecahedronGeometry(.07, 0) : fl === 'sugar' ? new THREE.BoxGeometry(.11, .11, .11) : new THREE.SphereGeometry(.07, 14, 10), mat({ waste: '#7a5c3e', sugar: '#ffffff', water: '#5bb8ff' }[fl]), 60); if (bits) w.add(bits);
    return { w, sub: { c: V(0, .86, 0), w: wide, h: two ? 2.1 : 2 }, eye: V(0, .1, 1), anchor: i => cast[i]?.holder.getWorldPosition(V()),
      frame(s) { cast.forEach(({ b, holder, x, c, side }, i) => { const say = (c.says || []).reduce((a, l) => { const L = s.lines[l]; return L ? Math.max(a, glide((s.since(l) + .05) / .2) * (1 - glide((s.t - L.end) / .25))) : a; }, 0), from = s.since(c.at ?? 0) + (c.at ? 0 : o.first ? .5 : .25), t = s.t + i * .37 + 1, k = glide(from / .55), hop = 4 * k * (1 - k); holder.visible = from > 0; holder.position.set(x + side * 1.9 * (1 - k), .22 * hop, 0);
          const q = c.then ? s.since(c.then.at ?? 1) : -1; let p = state(c.act || 'idle', t); if (q > -.12) { p = mixState(p, state(c.then.act, t), glide(q / .45)); const n = clamp(q + .12, 0, .5) / .5; p = { ...p, sq: p.sq - .13 * Math.sin(n * Math.PI * 2) * (1 - n) }; } if (say) { const m = state('talk', t); p = mixState(p, { ...p, open: m.open, sq: p.sq + m.sq * .6, rz: p.rz + m.rz * .5, by: m.by }, say); } if (two && c.act !== 'run') p = { ...p, ry: p.ry - side * .3, px: p.px * .5 - side * .45 }; p = { ...p, rz: p.rz - side * .16 * hop, sq: p.sq + .09 * hop }; b.userData.pose(p, t); });
        if (bits) { const tx = cast[cast.length - 1].x; for (let i = 0; i < 60; i++) { const u = (rnd(i) + s.t * .26) % 1, a = rnd(i + 7) * 1.7 - .85, near = glide(u), far = i % 2 ? 2.2 : -2.2; put(bits, i, lerp(two ? -2.4 : far, tx + (two ? -.2 : Math.sign(far) * .25), near), .95 + a * (1 - near) + .06 * Math.sin(s.t * 3 + i), .75 - .1 * near, Math.sin(Math.min(1, u * 1.15) * Math.PI) * (.6 + .6 * rnd(i + 3)), s.t * 2 + i); } done(bits); } },
      heads: s => cast.map(({ b, holder, c }) => { const q = c.then ? s.since(c.then.at ?? 1) : -1; return { p: holder.getWorldPosition(V()).add(V(0, b.userData.h + .06, 0)), kind: q > 0 ? c.then.emote ?? usual[c.then.act] : c.emote ?? usual[c.act], t: q > 0 ? q - .25 : s.since(c.at ?? 0) - .5 }; }) };
  },
  body(o) {
    const w = group(), sk = ghost(look().cool, lookId() === 'cinema' ? 1.1 : 1), p = person('man', { ghost: sk }), J = p.userData.J, org = {}, hi = o.organs || []; w.add(p);
    const focus = o.focus || 'torso', F = { full: [.85, 1.1, 1.95], torso: [1.12, .78, .95], head: [1.5, .5, .55], belly: [1.0, .55, .62], heart: [1.2, .5, .5], legs: [.5, .8, 1.15] }[focus] || [1.12, .78, .95];
    for (const [n, q] of Object.entries(ORGANS)) { const g = organ(n); g.position.set(...q); J.hips.add(g); org[n] = g; g.traverse(m => { if (m.isMesh) { m.userData.c = m.material.color.clone(); m.material.transparent = true; } }); }
    const mus = group(); const mm = mat('#ff5a4e', { glow: .5 }); for (const s of ['L', 'R']) { for (const [n, r, l] of [['leg', .05, .2], ['leg2', .038, .2]]) { const c = pill(r, l, mm, 0, -.17, 0); J[n + s].add(c); (w.userData.mus ??= []).push(c); } }
    const fl = o.flow, f = fl && sugar(.0125); if (f) { f.material.depthTest = false; f.material.transparent = true; f.renderOrder = 9; w.add(f); }
    const path = to => new THREE.CatmullRomCurve3([V(0, 1.56, .12), V(0, 1.42, .05), V(.01, 1.2, .05), V(.05, 1.03, .07), V(-.03, .97, .08), V(.06, .87, .08), V(-.05, .83, .08), ...({ muscles: [V(.03, .78, .06), V(.09, .62, .02), V(.095, .3, .01)], muscles2: [V(-.03, .78, .06), V(-.09, .62, .02), V(-.095, .3, .01)], liver: [V(-.07, .92, .07), V(-.05, 1.03, .06)], brain: [V(.02, 1.0, .02), V(.03, 1.25, 0), V(0, 1.6, .01)], kidneys: [V(.02, .9, 0), V(.07, .97, -.05)] }[to] || [V(0, .86, .08)])]);
    const ways = !fl ? [] : fl.to === 'muscles' ? [path('muscles'), path('muscles2')] : [path(fl.to)];
    return { w, sub: { c: V(0, F[0], 0), w: F[1], h: F[2] }, eye: V(.12, .06, 1), anchor: n => (n === 'muscles' ? w.userData.mus[0] : org[n])?.getWorldPosition(V()),
      frame(s) {
        pose(p, 'stand', 1); p.rotation.y = .22 * Math.sin(s.t * .8);
        for (const [n, g] of Object.entries(org)) { const at = o.organsAt?.[n] ?? 0, on = hi.includes(n) ? smooth(s.since(at) / .4) : 0, dim = hi.length ? .28 : .85; const beat = n === 'heart' ? 1 + .09 * Math.pow(Math.abs(Math.sin(s.t * 3.6)), 6) : n === 'lungs' ? 1 + .05 * Math.sin(s.t * 1.8) : 1;
          g.scale.setScalar(beat * (1 + on * (.1 + .05 * Math.sin(s.t * 5)))); g.traverse(m => { if (!m.isMesh || !m.userData.c) return; m.material.opacity = lerp(dim, 1, on); m.material.emissive.copy(m.userData.c); m.material.emissiveIntensity = on * (lookId() === 'cinema' ? .12 : .34) * (1 + .5 * Math.sin(s.t * 5)); }); }
        const ma = o.muscles || hi.includes('muscles') ? smooth(s.since(o.musclesAt ?? 0) / .5) : 0; for (const m of w.userData.mus) { m.visible = ma > 0; m.scale.set(ma * (1 + .12 * Math.sin(s.t * 6)), 1, ma); }
        if (f) { const q = s.since(fl.at ?? 0); for (let i = 0; i < 260; i++) { const u = (q * .16 + i / 130) % 1, live = i < 130 * ways.length && q > 0 && q * .16 + i / 130 - 1 > 0 - (q * .16 > .99 ? 9 : 1 - 0) && (i / 130) % 1 < 1 && u <= q * .55; if (!live) { put(f, i, 0, 0, 0, 0); continue; } const c = ways[Math.floor(i / 130)].getPoint(u); put(f, i, c.x + (rnd(i) - .5) * .03, c.y + (rnd(i + 3) - .5) * .03, c.z + (rnd(i + 7) - .5) * .03, .7 + rnd(i) * .7, s.t * 2 + i); } done(f); w.updateMatrixWorld(); }
      } };
  },
  vessel(o) {
    const w = group(), curve = new THREE.CatmullRomCurve3([V(0, 0, 4), V(0, 0, 0), V(.5, .3, -6), V(-.2, .9, -12), V(-1.6, .5, -20)]), geo = new THREE.TubeGeometry(curve, 160, 1.45, 40), P = geo.attributes.position, n = geo.attributes.normal;
    for (let i = 0; i < P.count; i++) { const k = .07 * Math.sin(P.getZ(i) * 3 + 2 * P.getX(i)) * Math.sin(P.getY(i) * 4); P.setXYZ(i, P.getX(i) + n.getX(i) * k, P.getY(i) + n.getY(i) * k, P.getZ(i) + n.getZ(i) * k); } geo.computeVertexNormals();
    const wall = new THREE.Mesh(geo, new THREE.MeshStandardMaterial({ color: { info: '#ff9c92', story: '#f0665f', xray: '#a8323f', cinema: '#8c1328' }[lookId()], side: THREE.BackSide, roughness: .45 })); wall.receiveShadow = false; w.add(wall);
    const cells = new THREE.InstancedMesh(redCell(), mat('#e02b36', { rough: .35 }), 80), su = sugar(.085); w.add(cells, su); const lamp = new THREE.PointLight('#ffd9c0', 14, 16); lamp.position.set(.4, .7, 2.2); w.add(lamp); const deep = new THREE.PointLight('#ff6a4a', 26, 18); deep.position.set(0, .8, -9); w.add(deep);
    const lane = (i, t, sp) => { const u = (rnd(i) + t * sp * (.8 + .4 * rnd(i + 50))) % 1, c = curve.getPoint(1 - u), a = rnd(i + 9) * 6.283 + t * .15, q = .25 + .85 * Math.sqrt(rnd(i + 31)); return [c.x + Math.cos(a) * q, c.y + Math.sin(a) * q, c.z]; };
    return { w, inside: true, sub: { c: V(0, 0, 0), w: 2, h: 2 }, eye: V(0, 0, 1), frame(s, cam) {
      const L = level(s, o); for (let i = 0; i < 80; i++) put(cells, i, ...lane(i, s.t, .055), .95 + .35 * rnd(i + 4), s.t * .8 + i); done(cells);
      for (let i = 0; i < 260; i++) put(su, i, ...lane(i + 400, s.t, .065), smooth(L * 260 - i) * (.6 + rnd(i) * .8), s.t * 1.6 + i); done(su);
      cam.position.set(.12 * Math.sin(s.t * .7), .1 * Math.cos(s.t * .6), 3.1 - s.t * .06); cam.lookAt(.1, .15, -4); } };
  },
  muscle(o) {
    // portrait cut-away: blood above, cell doors in the middle, working muscle below
    const w = group(), at = o.at ?? 0, su = sugar(.075), cells = new THREE.InstancedMesh(redCell(), mat('#e02b36', { rough: .35 }), 26); w.add(su, cells, box(9, 6, .1, mat('#7c1d2c'), 0, 3.3, -1.2, .02), box(9, 7, .1, mat('#5b1a33'), 0, -3.2, -1.2, .02));
    const gx = [-.92, 0, .92], doors = []; for (let i = -14; i <= 14; i++) { const x = i * .19; if (gx.some(g => Math.abs(g - x) < .2)) continue; for (const [y, d] of [[.44, 1], [.12, -1]]) w.add(ball(.09, mat('#ffb3a7'), x, y, 0), cyl(.018, .018, .16, mat('#ffd9c7'), x, y - d * .1, 0)); }
    for (const x of gx) { const a = pill(.095, .42, mat('#34d17c', { glow: .25 }), x - .1, .28, .05), b = pill(.095, .42, mat('#34d17c', { glow: .25 }), x + .1, .28, .05); w.add(a, b); doors.push([a, b, x]); }
    const fib = [0, 1, 2, 3].map(i => { const g = group(), y = -.55 - i * .48; const f = pill(.215, 3.4, mat(i % 2 ? '#d64545' : '#e25555'), 0, 0, 0); f.rotation.z = Math.PI / 2; g.add(f); for (let k = -9; k <= 9; k++) { const r = ring(.217, .012, mat('#ffc2b5'), k * .2, 0, 0); r.rotation.y = Math.PI / 2; r.userData.k = k; g.add(r); } g.position.set(0, y, -.15); w.add(g); return g; });
    return { w, sub: { c: V(0, .12, 0), w: 2.5, h: 3.5 }, eye: V(.1, .1, 1), frame(s) {
      const k = s.since(at), open = smooth(k / .7); doors.forEach(([a, b, x], i) => { const q = open * (.115 + .012 * Math.sin(s.t * 4 + i)); a.position.x = x - .1 - q; b.position.x = x + .1 + q; });
      fib.forEach((g, i) => { const c = open * (.5 + .5 * Math.sin(s.t * 5 + i * .5)); g.scale.set(1 - .07 * c, 1 + .13 * c, 1 + .13 * c); });
      for (let i = 0; i < 26; i++) put(cells, i, ((rnd(i) * 5 + s.t * .55) % 5) - 2.5, .85 + 1.15 * rnd(i + 8), -.45 - .3 * rnd(i + 3), .95, s.t + i); done(cells);
      for (let i = 0; i < 260; i++) { if (i >= 72) { put(su, i, 0, 0, 0, 0); continue; } const x0 = ((rnd(i + 60) * 4.4 + s.t * .4 * (1 - open)) % 4.4) - 2.2, y0 = .78 + 1.25 * rnd(i + 90), g = gx[i % 3], q = clamp((k - .5 - i * .055) / 1.7), a = smooth(q / .4), b = smooth((q - .4) / .6); let x = lerp(x0, g, a), y = lerp(y0, .75, a); if (q > .4) { x = g + (rnd(i) - .5) * 1.5 * b; y = lerp(.75, -.5 - 1.4 * rnd(i + 5), b); } put(su, i, x, y + .025 * Math.sin(s.t * 3 + i), .18, q >= 1 ? Math.max(0, 1 - (k - 2.2 - i * .055) / 1.2) : 1, s.t * 1.5 + i); } done(su); } };
  },
  food(o) {
    const w = group(), n = o.items.length, two = n === 2, xs = n === 1 ? [[0, 0]] : two ? [[-.72, 0], [.72, 0]] : n === 3 ? [[0, .78], [-.72, -.72], [.72, -.72]] : [[-.72, .78], [.72, .78], [-.72, -.72], [.72, -.72]];
    const it = o.items.map((q, i) => { const base = group(), t = THINGS[q.name](q.n); const b = new THREE.Box3().setFromObject(t), z = b.getSize(V()), k = Math.min(1.05 / Math.max(z.x, z.z * .8), 1.08 / z.y) * (n === 1 ? 1.25 : n > 2 ? .82 : 1); t.scale.multiplyScalar(k); t.position.y = -b.min.y * k + (t.position.y * k - t.position.y); base.add(t, cyl(.62 * (n === 1 ? 1.25 : 1), .68 * (n === 1 ? 1.25 : 1), .1, mat({ good: look().good, bad: look().bad }[q.tone] || '#ffffff', { env: !q.tone }), 0, -.05, 0, 64)); base.position.set(xs[i][0], xs[i][1] - (n > 2 ? .35 : .35), 0); w.add(base); return { base, t, q }; });
    return { w, sub: { c: V(0, n > 2 ? .15 : .15, 0), w: n === 1 ? 1.95 : 2.75, h: n === 1 ? 1.9 : n > 2 ? 3.2 : 1.75 }, eye: V(0, .42, 1), slots: xs, anchor: i => it[i].base.getWorldPosition(V()),
      frame(s) { it.forEach(({ base, t, q }, i) => { const p = pop(s.since(q.at ?? 0) / .45 + (s.t > 0 && !q.at ? .15 : 0)); base.visible = p > 0; base.scale.setScalar(Math.max(.001, p)); t.rotation.y = .45 * Math.sin(s.t * .9 + i) + (n === 1 ? s.t * .25 : 0); t.userData.tick?.(s.t); t.children.forEach(c => c.userData.tick?.(s.t)); }); } };
  },
  // the product itself. act hero: on a stand. act fizz: next to a glass in which it dissolves
  product(o) {
    const w = group(), fizz = o.act === 'fizz', P = pack(1.75), W = P.userData.w; let gl, tab, bub, water; w.add(P); P.position.set(fizz ? -.5 : 0, .02, 0);
    if (!shotWide(W)) { const s = Math.min(1, (fizz ? 1 : 1.9) / W); P.scale.setScalar(s); P.userData.s = s; }
    w.add(cyl(fizz ? 1.25 : .95, fizz ? 1.32 : 1.02, .12, mat('#ffffff', { env: 1 }), 0, -.06, 0, 72)); const halo = new THREE.Mesh(new THREE.RingGeometry(.98, 1.04, 90), new THREE.MeshBasicMaterial({ color: look().accent, transparent: true })); halo.position.set(P.position.x, .95, -.6); halo.userData.plain = true; w.add(halo);
    if (fizz) { gl = THINGS.water(); gl.scale.setScalar(1.15); gl.position.set(.62, 0, .1); water = gl.children[0]; w.add(gl); tab = cyl(.13, .13, .06, mat('#f3e8ff'), .62, 1.6, .1); w.add(tab); bub = new THREE.InstancedMesh(new THREE.SphereGeometry(.028, 12, 10), mat('#ffffff', { glow: .4 }), 90); w.add(bub); water.userData.c0 = water.material.color.clone(); }
    return { w, sub: { c: V(0, .92, 0), w: 2.5, h: 2.15 }, eye: V(0, .1, 1), anchor: () => P.getWorldPosition(V()).add(V(0, .9, 0)), frame(s) {
      const k = pop((s.t + .05) / .5); P.scale.setScalar(Math.max(.001, k) * (P.userData.s ?? 1)); P.userData.card.rotation.y = .16 * Math.sin(s.t * .9); P.position.y = .02 + .025 * (1 + Math.sin(s.t * 1.7)); const u = (s.t * .5) % 1; halo.scale.setScalar(.6 + .75 * u); halo.material.opacity = .55 * (1 - u);
      if (!fizz) return; const q = s.since(o.at ?? 0), fall = clamp((q - .1) / .55), y = lerp(1.75, .28, fall * fall), dis = smooth((q - .7) / 3); tab.visible = q > -.4 && dis < .98; tab.position.y = y + (q > .65 ? .03 * Math.sin(s.t * 9) : 0); tab.rotation.set(.5 + s.t, 0, s.t * .8); tab.scale.setScalar(1 - .8 * dis); water.material.color.copy(water.userData.c0).lerp(new THREE.Color(o.color || '#b98be0'), .85 * dis);
      for (let i = 0; i < 90; i++) { const v = (rnd(i) + s.t * (.5 + .5 * rnd(i + 5))) % 1, on = q > .65 ? Math.min(1, (q - .65) * 2) : 0, a = i * 2.4; put(bub, i, .62 + Math.cos(a) * .24 * Math.sqrt(rnd(i + 9)), .1 + v * (.95 + .22 * rnd(i + 2)), .1 + Math.sin(a) * .24 * Math.sqrt(rnd(i + 9)), on * (.5 + rnd(i + 3))); } done(bub); } };
  },
  // quiet backdrop for cards, lists and graphs
  studio(o) {
    const w = group(), names = o.items?.length ? o.items.map(x => x.name ?? x) : []; const b = [...Array(9)].map((_, i) => { const m = names.length ? THINGS[names[i % names.length]]() : ball(.3 + .25 * rnd(i), mat([look().accent, look().cool, look().bad][i % 3], { env: 1 }), 0, 0, 0); const g = group(m); g.position.set((rnd(i + 1) - .5) * 3.4, 2.6 - i * .66, -1.5 - rnd(i + 2) * 1.5); g.scale.setScalar(names.length ? .55 : .7); w.add(g); return g; });
    return { w, sub: { c: V(0, 0, 0), w: 2.4, h: 3 }, eye: V(0, 0, 1), frame(s) { b.forEach((g, i) => { g.rotation.set(.3 * Math.sin(s.t * .6 + i), s.t * .3 + i, .2); g.position.y = 2.6 - i * .66 + .09 * Math.sin(s.t + i * 2); }); } };
  },
};
/** Room for one character: closer without things flying in from the sides. */
function fl0(w, flow) { return Math.max(1.55, w + .7) + (flow ? .35 : 0); }
function shotWide(w) { return w <= 1; }
export const VISUAL_KINDS = Object.keys(KINDS);

export function buildWorld(visual, half, n = 0) {
  const make = KINDS[visual.kind]; if (!make) throw new Error('unknown visual ' + visual.kind);
  const k = make({ ...visual, half, first: n === 0 }), scene = new THREE.Scene(); outline(k.w); scene.add(k.w);
  // above a card there is only room for the upper body, or for food seen closer
  if (half && visual.kind === 'person' && visual.act !== 'sleep') k.sub = { c: V(0, k.sub.h > 1.7 ? 1.22 : .98, 0), w: 1.2, h: k.sub.h > 1.7 ? 1.08 : 1.0 }; if (half && visual.kind === 'people') k.sub = { ...k.sub, c: k.sub.c.clone().setY(1.15), h: 1.2 }; if (half && visual.kind === 'buddy') k.sub = { ...k.sub, c: V(0, .98, 0), h: 1.5, w: k.sub.w * .85 }; if (half && visual.kind === 'product') k.sub = { c: V(0, .92, 0), w: 2.3, h: 1.95 }; if (half && visual.kind === 'food') k.sub = { c: V(0, .12, 0), w: k.sub.w * .86, h: visual.items.length > 2 ? 2.9 : 1.3 };
  if (visual.kind !== 'vessel' || lookId() !== 'story') lights(scene, 4); else { scene.add(new THREE.AmbientLight('#ffe9e0', 1.6)); }
  const flat = !!look().line, cam = new THREE.PerspectiveCamera(k.inside ? 62 : flat ? 14 : 27, 1080 / 1920, .05, 80), eye = k.eye.clone().normalize(), tan = Math.tan(cam.fov * Math.PI / 360);
  if (lookId() === 'cinema') scene.fog = new THREE.Fog('#0a0618', k.inside ? 5 : 1e3, k.inside ? 17 : 1e4);
  // every scene has its own slow camera move, from a list that is shuffled for every reel
  const move = (vary(5, 11) + n * 2) % 5, dir = vary(2, 20 + n) ? 1 : -1, turn = ['person', 'people', 'buddy', 'product'].includes(visual.kind) ? 1 : .45;
  return { scene, cam, anchor: k.anchor, slots: k.slots, heads: k.heads,
    frame(s, rect) {
      if (k.inside) k.frame(s, cam);
      else { k.frame(s); const h = (rect[1] - rect[0]) / 1920, u = smooth(s.t / (s.dur + .5)), push = 1 + .07 * (1 - ease(s.t / 1.1)) + [-.075 * u, .06 * u - .035, -.02 * u, -.045 * u, -.03 * u][move], d = Math.max(k.sub.h / (2 * tan * h), k.sub.w / (2 * tan * (1080 / 1920) * .94)) * push;
        const a = turn * dir * (move === 2 ? .2 * (1 - 2 * u) : .045 * Math.sin(s.t * .5)), e = eye.clone().applyAxisAngle(V(0, 1, 0), a); if (move === 3) e.y += turn * .16 * (1 - u); const c = k.sub.c.clone(); if (move === 4) c.x += dir * turn * .07 * k.sub.w * (1 - 2 * u); cam.position.copy(c).addScaledVector(e.normalize(), d); cam.lookAt(c); cam.setViewOffset(1080, 1920, 0, 960 - (rect[0] + rect[1]) / 2, 1080, 1920); }
      cam.updateMatrixWorld(); scene.updateMatrixWorld();
    },
    project(v) { const q = v.clone().project(cam); return [(q.x + 1) * 540, (1 - q.y) * 960]; } };
}
