import * as THREE from 'three';
import { setLook, look, lookId } from './look.js';
import { buildWorld, clamp, ease, smooth } from './world.js';
import * as T from './overlay.js';
import { setProduct } from './things.js';

const cv = document.getElementById('cv'), g = cv.getContext('2d'), small = new OffscreenCanvas(270, 480), sg = small.getContext('2d');
let gl, R, TL, worlds, shot = null;
window.setup = async (reel, timeline, lookName) => {
  R = reel; TL = timeline; setLook(lookName);
  gl ??= new THREE.WebGLRenderer({ alpha: true, antialias: true, preserveDrawingBuffer: true }); gl.setPixelRatio(1); gl.setSize(1080, 1920, false); gl.toneMapping = lookName === 'story' || lookName === 'cinema' ? THREE.ACESFilmicToneMapping : THREE.NoToneMapping; gl.toneMappingExposure = lookName === 'story' ? 1.12 : 1.15; gl.shadowMap.enabled = lookName === 'story'; gl.shadowMap.type = THREE.PCFShadowMap;
  await Promise.all(['800 40px "Baloo 2"', '600 40px Poppins', '700 40px Poppins', '800 40px Poppins', '400 40px Anton'].map(f => document.fonts.load(f)));
  shot = null; if (R.product) { shot = new Image(); shot.src = '/product/' + R.product.image; await shot.decode(); } setProduct(shot);
  worlds = R.scenes.map(() => null); return R.scenes.length;
};
const worldOf = i => { if (worlds[i]) return worlds[i]; worlds.forEach((w, k) => { if (w && Math.abs(k - i) > 0) { w.scene.traverse(o => { o.geometry?.dispose(); o.material?.dispose?.(); }); worlds[k] = null; } }); return worlds[i] = buildWorld(R.scenes[i].visual || { kind: 'studio' }, !!R.scenes[i].over && T.HALF.includes(R.scenes[i].over.kind)); };

function draw(f) {
  const t = f / TL.fps, i = Math.max(0, TL.scenes.findLastIndex(s => t >= s.start - 1e-6)), S = R.scenes[i], L = TL.scenes[i], C = look(), id = lookId();
  const s = { t: t - L.start, dur: L.dur, since: k => t - L.start - (L.lines[k] ? L.lines[k].start : Infinity), lines: L.lines }; T.boxes.length = 0;
  const q = g.createLinearGradient(0, 0, 0, 1920); q.addColorStop(0, C.bg[0]); q.addColorStop(1, C.bg[1]); g.globalAlpha = 1; g.fillStyle = q; g.fillRect(0, 0, 1080, 1920);
  if (id === 'xray') { g.strokeStyle = '#4dd6ff14'; g.lineWidth = 2; g.beginPath(); for (let k = 0; k < 1920; k += 72) { g.moveTo(0, k); g.lineTo(1080, k); if (k < 1080) { g.moveTo(k, 0); g.lineTo(k, 1920); } } g.stroke(); }
  if (id === 'info') { g.fillStyle = '#14213d12'; for (let y = 30; y < 1920; y += 60) for (let x = 30; x < 1080; x += 60) g.fillRect(x, y, 5, 5); }
  const end = i === R.scenes.length - 1 && R.end, half = S.over && T.HALF.includes(S.over.kind), top = S.title ? (S.tag ? 485 : 455) : 280, full = [top, 1285], pic = half ? [id === 'info' ? 485 : S.tag ? 470 : 435, 862] : S.over?.kind === 'stamp' ? [top, 1040] : full, low = [half && !S.visual ? top + 40 : 870, 1300];
  const w = worldOf(i); w.frame(s, end ? [300, 1300] : pic); gl.render(w.scene, w.cam); g.drawImage(gl.domElement, 0, 0);
  if (id === 'cinema') { sg.clearRect(0, 0, 270, 480); sg.filter = 'blur(9px)'; sg.drawImage(gl.domElement, 0, 0, 270, 480); g.save(); g.globalCompositeOperation = 'lighter'; g.globalAlpha = .42; g.drawImage(small, 0, 0, 1080, 1920); g.restore(); }
  // text stays readable on any picture
  const shade = (y0, y1, a, b) => { const z = g.createLinearGradient(0, y0, 0, y1); z.addColorStop(0, a); z.addColorStop(1, b); g.fillStyle = z; g.fillRect(0, Math.min(y0, y1), 1080, Math.abs(y1 - y0)); }, dk = id === 'info' ? '#fff6e3' : id === 'story' ? '#3a1d3f' : C.bg[1]; if (!end) { shade(0, 560, dk + (id === 'story' ? '58' : 'e0'), dk + '00'); shade(1920, 1240, dk + (id === 'story' ? '70' : 'e8'), dk + '00'); }
  if (half && !end) { const inn = smooth(s.t / .25); g.globalAlpha = inn; }
  if (end) T.closing(g, s, R.end, shot); else { T.labels(g, s, S.visual || {}, w, pic); if (S.over) T.over(g, s, S.over, half ? low : full); if (S.tag) T.mood(g, s, S.tag); T.title(g, s, S.title, i === 0 && !S.tag, !!S.tag); T.source(g, s, S.source); }
  g.globalAlpha = 1; const li = Math.max(0, L.lines.findLastIndex(l => s.t >= l.start - .06)); T.captions(g, s, S.lines[li], L.lines[li].words);
  // cut between scenes: a quick sweep in the colour of the look
  const wipe = p => { g.fillStyle = C.accent; const x = p * 1500; g.beginPath(); g.moveTo(x - 1500, 0); g.lineTo(x - 210, 0); g.lineTo(x - 420, 1920); g.lineTo(x - 1710, 1920); g.fill(); };
  if (i && s.t < .2) { if (id === 'cinema') { g.fillStyle = `rgba(255,236,210,${.75 * (1 - s.t / .2)})`; g.fillRect(0, 0, 1080, 1920); } else { const p = s.t / .2; g.fillStyle = C.accent; const x = ease(p) * 1500; g.beginPath(); g.moveTo(x, 0); g.lineTo(1080, 0); g.lineTo(1080, 1920); g.lineTo(x - 210, 1920); g.fill(); } }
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
  const px = gl.getContext(), buf = new Uint8Array(4 * 60 * 60); let n = 0; for (let y = 0; y < 4; y++) for (let x = 0; x < 4; x++) { px.readPixels(130 + x * 230, 700 + y * 190, 60, 60, px.RGBA, px.UNSIGNED_BYTE, buf); for (let k = 3; k < buf.length; k += 4) if (buf[k] > 40) n++; } if (n < 400 && f / TL.fps - TL.scenes[i].start > .7 && i < R.scenes.length - 1) bad.push(at + 'the picture is empty');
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
