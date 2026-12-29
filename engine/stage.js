import * as THREE from 'three';
import { setLook, setSeed, look, lookId, vary } from './look.js';
import { emote } from './emote.js';
import { buildWorld, glide, smooth } from './world.js';
import * as T from './overlay.js';
import { setProduct } from './things.js';

const cv = document.getElementById('cv'), g = cv.getContext('2d'), small = new OffscreenCanvas(270, 480), sg = small.getContext('2d');
let gl, R, TL, worlds, shot = null;
window.setup = async (reel, timeline, lookName) => {
  R = { ...reel, look: lookName }; TL = timeline; setLook(lookName); setSeed(reel.seed ?? [...reel.topic].reduce((a, c) => Math.imul(a, 31) + c.charCodeAt(0) | 0, 7));
  worlds?.forEach(w => w?.scene.traverse(o => { o.geometry?.dispose(); o.material?.dispose?.(); }));
  gl ??= new THREE.WebGLRenderer({ alpha: true, antialias: true, preserveDrawingBuffer: true }); gl.setPixelRatio(look().shadow ? .84 : 1);   // soft-shaded looks cost four times as much; nobody sees this difference
  gl.setSize(1080, 1920, false); gl.toneMapping = !look().flat ? THREE.ACESFilmicToneMapping : THREE.NoToneMapping; gl.toneMappingExposure = look().clay ? 1.3 : look().shadow ? 1.12 : 1.15; gl.shadowMap.enabled = !!look().shadow; gl.shadowMap.type = THREE.PCFShadowMap;
  await Promise.all(['800 40px "Baloo 2"', '600 40px Poppins', '700 40px Poppins', '800 40px Poppins', '400 40px Anton', '400 40px Bangers'].map(f => document.fonts.load(f)));
  shot = null; if (R.product) { shot = new Image(); shot.src = '/product/' + R.product.image; await shot.decode(); } setProduct(shot);
  worlds = R.scenes.map(() => null); return R.scenes.length;
};
const worldOf = i => { if (worlds[i]) return worlds[i]; worlds.forEach((w, k) => { if (w && k !== i - 1 && k !== i + 1) { w.scene.traverse(o => { o.geometry?.dispose(); o.material?.dispose?.(); }); worlds[k] = null; } }); return worlds[i] = buildWorld(R.scenes[i].visual || { kind: 'studio' }, !!R.scenes[i].over && T.HALF.includes(R.scenes[i].over.kind), i); };

/** What is behind the picture. It moves slowly, in the way of the look. */
function backdrop(g, t, i) {
  const C = look(), name = R.look, q = g.createLinearGradient(0, 0, 0, 1920); q.addColorStop(0, C.bg[0]); q.addColorStop(1, C.bg[1]); g.globalAlpha = 1; g.fillStyle = q; g.fillRect(0, 0, 1080, 1920);
  if (name === 'xray') { g.strokeStyle = '#4dd6ff14'; g.lineWidth = 2; g.beginPath(); const o = t * 14 % 72; for (let k = o - 72; k < 1920; k += 72) { g.moveTo(0, k); g.lineTo(1080, k); if (k < 1080) { g.moveTo(k, 0); g.lineTo(k, 1920); } } g.stroke(); }
  if (name === 'info') { g.fillStyle = '#14213d12'; const o = t * 10 % 60; for (let y = o - 30; y < 1920; y += 60) for (let x = 30; x < 1080; x += 60) g.fillRect(x, y, 5, 5); }
  if (name === 'toon') { const hue = [['#ffe45c', '#ffb02e'], ['#8ff0d0', '#2ec4b6'], ['#ffb3d1', '#ff6fa5'], ['#a9d8ff', '#4a9dff'], ['#d9c2ff', '#9b6bff']][(vary(5, 5) + i) % 5]; g.fillStyle = hue[0]; g.fillRect(0, 0, 1080, 1920); g.save(); g.translate(540, 860); g.rotate(t * .1); g.fillStyle = hue[1]; for (let k = 0; k < 12; k++) { g.rotate(Math.PI / 6); g.beginPath(); g.moveTo(0, 0); g.lineTo(-175, -1500); g.lineTo(175, -1500); g.fill(); } g.restore(); g.fillStyle = '#ffffff55'; for (let y = 0; y < 14; y++) for (let x = 0; x < 19; x++) { const r = 15 - y; if (r > 1) { g.beginPath(); g.arc(x * 60 + (y % 2) * 30, 1920 - y * 52, r, 0, 7); g.fill(); } } }
  if (name === 'clay' || name === 'story') { g.save(); for (let k = 0; k < 6; k++) { const x = 540 + 520 * Math.sin(k * 2.1 + t * .16), y = 900 + 760 * Math.cos(k * 1.7 + t * .12), r = 300 + 60 * Math.sin(k + t * .4), z = g.createRadialGradient(x, y, 0, x, y, r); z.addColorStop(0, '#ffffff38'); z.addColorStop(1, '#ffffff00'); g.fillStyle = z; g.fillRect(x - r, y - r, 2 * r, 2 * r); } g.restore(); }
}
/** One scene without its captions, at its own time. */
function scene(g, i, lt) {
  const S = R.scenes[i], L = TL.scenes[i], C = look(), id = lookId(), s = { t: lt, dur: L.dur, since: k => lt - (L.lines[k] ? L.lines[k].start : Infinity), lines: L.lines }; backdrop(g, L.start + lt, i);
  const end = i === R.scenes.length - 1 && R.end, half = S.over && T.HALF.includes(S.over.kind), top = S.title ? (S.tag ? 485 : 455) : 280, full = [top, 1285], pic = half ? [id === 'info' ? 485 : S.tag ? 470 : 435, 862] : S.over?.kind === 'stamp' ? [top, 1040] : full, low = [half && !S.visual ? top + 40 : 870, 1300];
  const w = worldOf(i); w.frame(s, end ? [300, 1300] : pic); gl.render(w.scene, w.cam); g.drawImage(gl.domElement, 0, 0, 1080, 1920);
  if (id === 'cinema') { sg.clearRect(0, 0, 270, 480); sg.filter = 'blur(9px)'; sg.drawImage(gl.domElement, 0, 0, 270, 480); g.save(); g.globalCompositeOperation = 'lighter'; g.globalAlpha = .42; g.drawImage(small, 0, 0, 1080, 1920); g.restore(); }
  if (!end && w.heads) for (const h of w.heads(s)) { const [x, y] = w.project(h.p); emote(g, h.kind, h.t, x, Math.max(pic[0] + 70, y), smooth(h.t / .3)); }
  // text stays readable on any picture
  const shade = (y0, y1, a, b) => { const z = g.createLinearGradient(0, y0, 0, y1); z.addColorStop(0, a); z.addColorStop(1, b); g.fillStyle = z; g.fillRect(0, Math.min(y0, y1), 1080, Math.abs(y1 - y0)); }, dk = id === 'info' ? '#fff6e3' : C.shade ?? C.bg[1]; if (!end) { shade(0, 560, dk + (id === 'story' ? '48' : 'e0'), dk + '00'); shade(1920, 1240, dk + (id === 'story' ? '60' : 'e8'), dk + '00'); }
  if (end) T.closing(g, s, R.end); else { T.labels(g, s, S.visual || {}, w, pic); if (S.over) T.over(g, s, S.over, half ? low : full); if (S.tag) T.mood(g, s, S.tag); T.title(g, s, S.title, i === 0 && !S.tag, !!S.tag); T.source(g, s, S.source); }
  return s;
}
const layer = () => { const c = new OffscreenCanvas(1080, 1920); return [c, c.getContext('2d')]; }, [ca, ga] = layer(), [cb, gb] = layer(), CUT = .46;
/** From one scene into the next. Both keep moving while they change places. */
const CUTS = {
  slide(p, d) { const x = glide(p) * 1080 * d; g.drawImage(ca, -x, 0); g.drawImage(cb, 1080 * d - x, 0); },
  lift(p, d) { const y = glide(p) * 1920 * d; g.drawImage(ca, 0, -y); g.drawImage(cb, 0, 1920 * d - y); },
  iris(p) { const r = glide(p) * 1260; g.drawImage(ca, 0, 0); g.save(); g.beginPath(); g.arc(540, 850, r, 0, 7); g.lineWidth = 46 * (1 - p); g.strokeStyle = look().accent; g.stroke(); g.clip(); g.drawImage(cb, 0, 0); g.restore(); },
  zoom(p) { const q = glide(p), z = (c, k, a) => { g.save(); g.globalAlpha = a; g.translate(540, 900); g.scale(k, k); g.drawImage(c, -540, -900); g.restore(); }; g.fillStyle = look().bg[1]; g.fillRect(0, 0, 1080, 1920); z(cb, .82 + .18 * q, 1); z(ca, 1 + .9 * q, 1 - smooth(p * 2)); },
  wave(p, d) { const e = glide(p), path = off => { g.beginPath(); const X = d > 0 ? -260 + e * 1600 + off : 1340 - e * 1600 - off, far = d > 0 ? -400 : 1480; g.moveTo(far, 0); for (let y = 0; y <= 1920; y += 60) g.lineTo(X + 90 * Math.sin(y / 260 + p * 5), y); g.lineTo(far, 1920); g.closePath(); }; g.drawImage(ca, 0, 0); path(110); g.fillStyle = look().accent; g.fill(); path(45); g.fillStyle = look().cool; g.fill(); g.save(); path(0); g.clip(); g.drawImage(cb, 0, 0); g.restore(); },
};
function draw(f) {
  const t = f / TL.fps, i = Math.max(0, TL.scenes.findLastIndex(s => t >= s.start - 1e-6)), L = TL.scenes[i], C = look(), lt = t - L.start; let s; g.globalAlpha = 1;
  if (i && lt < CUT) { const P = TL.scenes[i - 1]; scene(ga, i - 1, P.dur + lt); T.boxes.length = 0; s = scene(gb, i, lt); const names = lookId() === 'cinema' ? ['zoom', 'iris'] : Object.keys(CUTS); CUTS[names[(vary(names.length, 31) + i * 2 + vary(2, i)) % names.length]]((lt + .02) / CUT, vary(2, 40 + i) ? 1 : -1); g.globalAlpha = 1; }
  else { T.boxes.length = 0; s = scene(g, i, lt); }
  const li = Math.max(0, L.lines.findLastIndex(l => s.t >= l.start - .06)); T.captions(g, s, R.scenes[i].lines[li], L.lines[li].words);
  g.fillStyle = C.accent; g.fillRect(0, 0, 1080 * f / Math.max(1, TL.frames - 1), 10);
  return i;
}
window.frame = async f => { draw(f); const b = await new Promise(r => cv.toBlob(r, 'image/jpeg', .93)), a = new Uint8Array(await b.arrayBuffer()); let s = ''; for (let i = 0; i < a.length; i += 32768) s += String.fromCharCode(...a.subarray(i, i + 32768)); return btoa(s); };
/** What is wrong with this frame? Overlapping words, words outside the safe area, words too small to read. */
window.audit = f => {
  const i = draw(f), bad = [], B = T.boxes, at = `scene ${i + 1}: `;
  for (const b of B) { if (b.x0 < T.SAFE.left - 8 || b.x1 > T.SAFE.right + 8 || b.y0 < T.SAFE.top || b.y1 > T.SAFE.bottom + 30) bad.push(at + `"${b.text}" (${b.tag}) leaves the safe area`); if (b.size < (/source|disclaimer|axis/.test(b.tag) ? 26 : 34)) bad.push(at + `"${b.text}" (${b.tag}) is only ${b.size.toFixed(0)} px: shorten it`); }
  for (let a = 0; a < B.length; a++) for (let b = a + 1; b < B.length; b++) { const p = B[a], q = B[b]; if (p.tag !== q.tag && Math.min(p.x1, q.x1) - Math.max(p.x0, q.x0) > 6 && Math.min(p.y1, q.y1) - Math.max(p.y0, q.y0) > 6) bad.push(at + `"${p.text}" (${p.tag}) overlaps "${q.text}" (${q.tag})`); }
  // an empty picture: hardly any difference in the middle of the frame
  const px = gl.getContext(), buf = new Uint8Array(4 * 60 * 60); let n = 0; for (let y = 0; y < 4; y++) for (let x = 0; x < 4; x++) { px.readPixels(Math.floor((130 + x * 230) * gl.getPixelRatio()), Math.floor((700 + y * 190) * gl.getPixelRatio()), 60, 60, px.RGBA, px.UNSIGNED_BYTE, buf); for (let k = 3; k < buf.length; k += 4) if (buf[k] > 40) n++; } if (n < 400 && f / TL.fps - TL.scenes[i].start > .7 && i < R.scenes.length - 1) bad.push(at + 'the picture is empty');
  return bad;
};
/** Product photo -> the pack alone. A plain background is removed from the edges inwards; a photo with a scene stays a picture with round corners. */
window.cutout = async src => {
  const im = new Image(); im.src = src; await im.decode(); const k = Math.min(1, 1400 / Math.max(im.width, im.height)), w = Math.round(im.width * k), h = Math.round(im.height * k); if (w < 120 || h < 120) return null;
  const c = new OffscreenCanvas(w, h), x = c.getContext('2d', { willReadFrequently: true }); x.drawImage(im, 0, 0, w, h); const d = x.getImageData(0, 0, w, h), p = d.data, edge = []; for (let i = 0; i < w; i += 3) edge.push(i, (h - 1) * w + i); for (let j = 0; j < h; j += 3) edge.push(j * w, j * w + w - 1);
  const small = new OffscreenCanvas(Math.round(w * Math.min(1, 1000 / Math.max(w, h))), Math.round(h * Math.min(1, 1000 / Math.max(w, h)))), sx = small.getContext('2d'); sx.fillStyle = '#fff'; sx.fillRect(0, 0, small.width, small.height); sx.drawImage(c, 0, 0, small.width, small.height);
  const clear = edge.filter(i => p[i * 4 + 3] < 20).length / edge.length; let made = clear > .5;
  if (!made) { const mid = n => { const v = edge.map(i => p[i * 4 + n]).sort((a, b) => a - b); return v[v.length >> 1]; }, bg = [mid(0), mid(1), mid(2)], far = i => Math.max(Math.abs(p[i * 4] - bg[0]), Math.abs(p[i * 4 + 1] - bg[1]), Math.abs(p[i * 4 + 2] - bg[2]));
    if (edge.filter(i => far(i) < 22).length / edge.length > .8) { const out = new Uint8Array(w * h), q = edge.filter(i => far(i) < 22); q.forEach(i => out[i] = 1); while (q.length) { const i = q.pop(), a = i % w; for (const n of [a ? i - 1 : -1, a < w - 1 ? i + 1 : -1, i - w, i + w]) if (n >= 0 && n < w * h && !out[n] && far(n) < 22) { out[n] = 1; q.push(n); } }
      const gone = out.reduce((a, b) => a + b, 0) / out.length; if (gone > .08 && gone < .96) { made = true; for (let i = 0; i < out.length; i++) { if (out[i]) { p[i * 4 + 3] = 0; continue; } const a = i % w; let n = 0; if ((a && out[i - 1]) || (a < w - 1 && out[i + 1]) || out[i - w] || out[i + w]) n = 1; if (n) p[i * 4 + 3] = Math.min(255, 70 + far(i) * 3); } x.putImageData(d, 0, 0); } } }
  let a = 0, b = 0, e = w, f = h; if (made) { a = w; b = h; e = f = 0; for (let j = 0; j < h; j++) for (let i = 0; i < w; i++) if (p[(j * w + i) * 4 + 3] > 40) { if (i < a) a = i; if (i >= e) e = i + 1; if (j < b) b = j; if (j >= f) f = j + 1; } } if (e - a < 60 || f - b < 60) return null;
  const o = new OffscreenCanvas(e - a, f - b), ox = o.getContext('2d'); if (!made) { ox.beginPath(); ox.roundRect(0, 0, o.width, o.height, Math.min(o.width, o.height) * .07); ox.clip(); } ox.drawImage(c, -a, -b);
  const b64 = async (z, type) => { const u = new Uint8Array(await (await z.convertToBlob({ type, quality: .85 })).arrayBuffer()); let s = ''; for (let i = 0; i < u.length; i += 32768) s += String.fromCharCode(...u.subarray(i, i + 32768)); return btoa(s); };
  return { png: await b64(o, 'image/png'), small: await b64(small, 'image/jpeg'), clean: made };
};
window.ready = true;
