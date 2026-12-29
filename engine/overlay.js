// All lettering: titles, cards, graphs, labels, captions and the closing card. Every text goes through write(), which
// shrinks it to its box and records where it is, so the checker can prove that nothing overlaps or leaves the screen.
import { look, lookId } from './look.js';
import { clamp, ease, smooth, pop, lerp, glide } from './world.js';

export const SAFE = { left: 48, right: 1032, top: 200, bottom: 1560 };   // Instagram covers the rest with its own buttons
export const boxes = []; let tag = '';
const font = (size, w = look().weight, f = look().font) => `${w} ${size}px "${f}"`;
export function write(g, str, x, y, size, o = {}) {
  const k = o.scale ?? 1; if (k <= .01 || (o.alpha ?? 1) <= .01) return 0;
  g.save(); g.font = font(size, o.weight, o.font); let w = g.measureText(str).width; if (o.max && w > o.max) { size *= o.max / w; w = o.max; g.font = font(size, o.weight, o.font); }
  g.globalAlpha *= clamp(o.alpha ?? 1); g.translate(x, y); g.scale(k, k); g.textAlign = o.align || 'center'; g.textBaseline = 'middle';
  if (o.stroke) { g.lineJoin = 'round'; g.lineWidth = o.strokeW || size * .22; g.strokeStyle = o.stroke; g.strokeText(str, 0, 0); }
  g.fillStyle = o.color || look().text; g.fillText(str, 0, 0); g.restore();
  if (k > .9 && (o.alpha ?? 1) > .8) { const x0 = x - (o.align === 'left' ? 0 : o.align === 'right' ? w : w / 2); boxes.push({ x0, x1: x0 + w, y0: y - size * .36, y1: y + size * .36, size, text: str, tag }); }
  return w;
}
export const as = (name, f) => { tag = name; f(); tag = ''; };
export const card = (g, x, y, w, h, r, fill, o = {}) => { g.save(); if (o.shadow !== false && lookId() !== 'xray') { g.shadowColor = '#0004'; g.shadowBlur = 30; g.shadowOffsetY = 12; } g.fillStyle = fill; g.beginPath(); g.roundRect(x, y, w, h, r); g.fill(); g.shadowColor = '#0000'; if (o.line) { g.strokeStyle = o.line; g.lineWidth = o.lineW || 5; g.stroke(); } g.restore(); };
const edge = () => look().edge ?? ({ story: null, xray: '#4dd6ff66', info: look().ink, cinema: '#ffffff30' })[lookId()];
const tone = t => ({ good: look().good, bad: look().bad, cool: look().cool })[t] || look().accent;

/** Words into at most `rows` lines that fit in w. Words between * * are highlighted. */
export function wrap(g, text, size, w, o = {}) {
  let on = false; const toks = text.split(' ').map(x => { if (x.startsWith('*')) on = true; const q = { t: x.replace(/\*/g, ''), on }; if (x.replace(/[.,!?]+$/, '').endsWith('*')) on = false; return q; });
  g.save(); let rows; for (; ; size -= 3) { g.font = font(size, o.weight, o.font); const sp = g.measureText(' ').width * (o.gap || 1); rows = [[]]; let x = 0; for (const t of toks) { t.w = g.measureText(t.t).width; if (x && x + sp + t.w > w) { rows.push([]); x = 0; } x += (x ? sp : 0) + t.w; rows.at(-1).push({ ...t }); } if ((rows.length <= (o.rows || 2) && toks.every(t => t.w <= w)) || size < 30) break; }
  // even rows: no single short word alone on the last line
  g.font = font(size, o.weight, o.font); const sp = g.measureText(' ').width * (o.gap || 1), len = r => r.reduce((a, t) => a + t.w + sp, -sp); if (rows.length === 2) while (rows[0].length > 1 && len(rows[1]) + rows[0].at(-1).w + sp < len(rows[0]) - rows[0].at(-1).w) rows[1].unshift(rows[0].pop());
  g.restore(); return { rows, size, sp, len };
}
export function para(g, text, x, y, size, w, o = {}) {
  const b = wrap(g, text, size, w, o), lh = b.size * (o.lh || 1.14); let i = 0;
  b.rows.forEach((r, k) => { let cx = o.align === 'left' ? x : x - b.len(r) / 2; const cy = y + (k - (o.top ? -.5 : (b.rows.length - 1) / 2)) * lh; for (const t of r) { const p = o.word ? o.word(i++) : 1; if (o.hl && t.on && p > 0) o.hl(cx, cy, t.w, b.size, p); write(g, t.t, cx + t.w / 2, cy, b.size, { ...o, align: 'center', color: t.on ? o.on || tone() : o.color, scale: (o.scale ?? 1) * p }); cx += t.w + b.sp; } });
  return b.rows.length * lh;
}

export function title(g, s, text, hook, tagged) {
  if (!text) return; const L = look(), id = lookId(), y = tagged ? 364 : 315, word = i => pop((s.t + (hook ? .16 : 0) - i * .06) / .34 + .02);
  as('title', () => {
    if (id === 'story') para(g, text, 540, y, hook ? 104 : 88, 940, { word, stroke: L.stroke, color: '#fff', on: L.accent });
    else if (id === 'xray') { para(g, text, 540, y, hook ? 88 : 74, 940, { word, color: L.text, on: L.accent, lh: 1.18, stroke: '#081d26b0', strokeW: 14 }); }
    else if (id === 'info') { const b = wrap(g, text, hook ? 88 : 74, 860), h = b.rows.length * b.size * 1.18 + 56, k = ease(s.t / .35); g.save(); g.beginPath(); g.rect(0, 0, 60 + 960 * k, 1920); g.clip(); card(g, 60, y - h / 2, 960, h, 18, L.bad, { line: L.ink, lineW: 7, shadow: false }); para(g, text, 540, y + 4, b.size, 860, { color: '#fff', on: '#ffe08a', lh: 1.18 }); g.restore(); }
    else para(g, text.toUpperCase(), 540, y, hook ? 120 : 104, 940, { word, color: '#fff', on: L.accent, lh: 1.12, stroke: '#05030dc0', strokeW: 16 });
  });
}

/** Small coloured sign above the title, and a glow round the screen: red while the problem is shown, green for what helps. */
export function mood(g, s, t) {
  const c = tone(t.tone), a = t.tone === 'bad' ? .5 + .22 * Math.sin(s.t * 5) : .28; g.save(); const z = g.createRadialGradient(540, 900, 560, 540, 900, 1160); z.addColorStop(0, c + '00'); z.addColorStop(1, c); g.globalAlpha = a; g.fillStyle = z; g.fillRect(0, 0, 1080, 1920); g.restore();
  const p = pop(s.t / .3); if (p <= 0) return; g.save(); g.font = font(40, 800, 'Poppins'); const w = Math.min(700, g.measureText(t.text.toUpperCase()).width) + 72; g.translate(540, 214); g.scale(p, p); g.fillStyle = c; g.beginPath(); g.roundRect(-w / 2, -34, w, 68, 34); g.fill(); g.restore(); if (p >= 1) as('tag', () => write(g, t.text.toUpperCase(), 540, 217, 40, { color: '#fff', font: 'Poppins', weight: 800, max: 700 }));
}
const OVER = {
  // short numbered points, one per spoken line
  list(g, s, o, R) {
    const n = o.items.length, h = Math.min(132, (R[1] - R[0] - 18 * (n - 1)) / n), L = look(); let y = R[0] + (R[1] - R[0] - n * h - 18 * (n - 1)) / 2;
    o.items.forEach((q, i) => { const p = pop((s.since(q.at ?? i) - .05) / .35); if (p > 0) { g.save(); g.translate(540 + (1 - Math.min(1, p)) * -500, y + h / 2); card(g, -470, -h / 2, 940, h, 30, L.card, { line: edge() }); g.fillStyle = tone(q.tone); g.beginPath(); g.arc(-398, 0, h * .3, 0, 7); g.fill(); g.restore(); if (p >= 1) as('list' + i, () => { write(g, q.mark || String(i + 1), 142, y + h / 2 + 3, h * .4, { color: q.tone ? '#fff' : L.ink, font: 'Poppins', weight: 800 }); para(g, q.text, 208, y + h / 2 + 3, 56, 780, { align: 'left', color: L.cardInk, on: tone(q.tone), font: 'Poppins', weight: 700, lh: 1.05, rows: h > 118 ? 2 : 1 }); }); } y += h + 18; });
  },
  // shape of blood sugar after a meal. Always marked as a drawing, never as measured data.
  curve(g, s, o, R) {
    const L = look(); card(g, 60, R[0], 960, R[1] - R[0], 34, L.card, { line: edge() }); const x0 = 130, x1 = 960, y1 = R[1] - 100, y0 = R[0] + 112, f = (u, q) => q.peak * Math.pow(u / .3, 1.6) * Math.exp(1.6 * (1 - u / .3)) - (q.dip || 0) * Math.exp(-Math.pow((u - .74) / .13, 2)), Y = v => lerp(y1 - 44, y0, v);
    g.save(); g.lineCap = g.lineJoin = 'round'; g.strokeStyle = L.cardInk + '55'; g.lineWidth = 5; g.beginPath(); g.moveTo(x0, y0 - 16); g.lineTo(x0, y1); g.lineTo(x1, y1); g.stroke(); g.setLineDash([4, 16]); g.beginPath(); g.moveTo(x0, Y(0)); g.lineTo(x1, Y(0)); g.stroke(); g.setLineDash([]);
    const ends = []; o.series.forEach((q, i) => { const p = smooth((s.since(q.at ?? i) - .1) / 1.5); if (p <= 0) return; const c = tone(q.tone); g.beginPath(); for (let k = 0; k <= 100 * p; k++) { const u = k / 100; g[k ? 'lineTo' : 'moveTo'](lerp(x0, x1, u), Y(f(u, q))); } g.strokeStyle = c; g.lineWidth = 13; g.stroke(); g.save(); g.lineTo(lerp(x0, x1, Math.floor(100 * p) / 100), Y(0)); g.lineTo(x0, Y(0)); g.globalAlpha = .16; g.fillStyle = c; g.fill(); g.restore(); if (p < 1) { g.fillStyle = L.cardInk; g.beginPath(); g.arc(lerp(x0, x1, p), Y(f(p, q)), 16, 0, 7); g.fill(); } ends.push([q, c, p, i]); }); g.restore();
    for (const [q, c, p, i] of ends) as('curve' + i, () => { const a = clamp((p - .5) * 3); g.save(); g.globalAlpha = a; g.fillStyle = c; g.beginPath(); g.arc(620, y0 - 6 + i * 48, 14, 0, 7); g.fill(); g.restore(); write(g, q.label, 648, y0 - 4 + i * 48, 40, { align: 'left', color: L.cardInk, alpha: a, max: 350, font: 'Poppins', weight: 700 }); });
    as('axis', () => { write(g, o.y || 'Blood sugar', x0 - 10, R[0] + 46, 40, { align: 'left', color: L.cardInk, font: 'Poppins', weight: 700, max: 480 }); write(g, o.x0 || 'Khaana', x0, y1 + 44, 38, { align: 'left', color: L.cardInk, font: 'Poppins', weight: 600 }); write(g, o.x1 || '2-3 ghante', x1, y1 + 44, 38, { align: 'right', color: L.cardInk, font: 'Poppins', weight: 600 }); write(g, 'samjhane ke liye drawing', 1000, R[0] + 46, 34, { align: 'right', color: L.cardInk + 'bb', font: 'Poppins', weight: 600 }); });
  },
  // one real number with its source
  stat(g, s, o, R) {
    const L = look(), k = s.since(o.at ?? 0), p = pop(k / .4), c = (R[0] + R[1]) / 2; if (p <= 0) return; const m = String(o.value).match(/^(\D*)(\d+(?:\.\d+)?)(.*)$/), d = (m?.[2].split('.')[1] || '').length, v = m ? m[1] + (Number(m[2]) * ease(k / .9)).toFixed(d) + m[3] : o.value, h = Math.min(400, R[1] - R[0]);
    g.save(); g.translate(540, c); g.scale(p, p); card(g, -470, -h / 2, 940, h, 44, L.card, { line: edge() }); g.restore();
    if (p >= 1) as('stat', () => { write(g, k > .9 ? o.value : v, 540, c - h * .17, h * .46, { color: tone(o.tone), font: 'Poppins', weight: 800, max: 860 }); para(g, o.label, 540, c + h * .25, 52, 860, { color: L.cardInk, on: tone(o.tone), font: 'Poppins', weight: 700, lh: 1.08 }); });
  },
  // countdown or duration ring in the corner
  timer(g, s, o, R) { const L = look(), p = pop(s.since(o.at ?? 0) / .35), x = 850, y = R[0] + 150; if (p <= 0) return; g.save(); g.translate(x, y); g.scale(p, p); g.fillStyle = L.card; g.beginPath(); g.arc(0, 0, 142, 0, 7); g.fill(); g.lineWidth = 20; g.strokeStyle = L.cardInk + '22'; g.beginPath(); g.arc(0, 0, 122, 0, 7); g.stroke(); g.lineCap = 'round'; g.strokeStyle = L.good; g.beginPath(); g.arc(0, 0, 122, -Math.PI / 2, -Math.PI / 2 + 6.283 * smooth(s.since(o.at ?? 0) / Math.max(1.5, s.dur * .7))); g.stroke(); g.restore(); if (p >= 1) as('timer', () => { write(g, String(o.value), x, y - 14, 104, { color: L.cardInk, font: 'Poppins', weight: 800, max: 190 }); write(g, o.unit || 'min', x, y + 60, 42, { color: L.cardInk, font: 'Poppins', weight: 700, max: 180 }); }); },
  // MYTH / SACH rubber stamp
  stamp(g, s, o, R) { const L = look(), k = s.since(o.at ?? 0) / .22; if (k <= 0) return; const c = tone(o.tone || 'bad'), z = 1 + 1.4 * (1 - ease(k)), y = R[1] - 130; g.save(); g.translate(540, y); g.rotate(-.09); g.scale(z, z); g.globalAlpha = clamp(k * 2); g.font = font(140, 800, 'Poppins'); const w = Math.min(800, g.measureText(o.text).width) + 100; card(g, -w / 2, -105, w, 210, 28, lookId() === 'info' ? '#fff' : L.ink + 'e6', { line: c, lineW: 16, shadow: false }); g.fillStyle = c; g.textAlign = 'center'; g.textBaseline = 'middle'; const f = Math.min(1, 800 / g.measureText(o.text).width); g.font = font(140 * f, 800, 'Poppins'); g.fillText(o.text, 0, 10); g.restore(); if (k >= 1) boxes.push({ x0: 540 - w / 2, x1: 540 + w / 2, y0: y - 105, y1: y + 105, size: 140, text: o.text, tag: 'stamp' }); },
  // side gauge: low to high
  meter(g, s, o, R) {
    const L = look(), x = 90, y0 = R[0] + 90, y1 = R[1] - 30, v = lerp(o.from ?? .2, o.to ?? .8, smooth((s.since(o.at ?? 0) - .1) / Math.min(2.4, Math.max(.8, s.dur * .5)))); card(g, 60, R[0] + 60, 96, R[1] - R[0] - 60, 48, L.card, { line: edge() }); const q = g.createLinearGradient(0, y1, 0, y0); q.addColorStop(0, L.good); q.addColorStop(.5, L.accent); q.addColorStop(1, L.bad); g.save(); g.beginPath(); g.roundRect(x, y0, 36, y1 - y0, 18); g.fillStyle = L.cardInk + '22'; g.fill(); g.clip(); g.fillStyle = q; g.fillRect(x, lerp(y1, y0, v), 36, y1); g.restore(); g.fillStyle = '#fff'; g.strokeStyle = L.ink; g.lineWidth = 8; g.beginPath(); g.arc(x + 18, lerp(y1, y0, v), 28, 0, 7); g.fill(); g.stroke();
    as('meter', () => { const w = write(g, o.label || 'Blood sugar', -900, -900, 46, { font: 'Poppins', weight: 700 }); boxes.pop(); card(g, 60, R[0] - 28, w + 60, 76, 38, L.card, { line: edge(), shadow: false }); write(g, o.label || 'Blood sugar', 90, R[0] + 13, 46, { align: 'left', color: L.cardInk, font: 'Poppins', weight: 700 }); });
  },
};
export const OVER_KINDS = Object.keys(OVER);
export const HALF = ['list', 'curve', 'stat'];   // these need the lower half; the picture moves up
export const over = (g, s, o, R) => OVER[o.kind](g, s, o, R);

/** Names of organs, joined to them with a line; names under food. */
export function labels(g, s, visual, world, R) {
  const L = look();
  if (visual.kind === 'body') { const left = [], right = []; (visual.labels || []).forEach((q, i) => { const v = world.anchor(q.organ); if (v) { const p = world.project(v); (right.length < left.length || (p[0] > 540 && right.length <= left.length) ? right : left).push({ ...q, p, i }); } });
    for (const [list, side] of [[left, 0], [right, 1]]) { list.sort((a, b) => a.p[1] - b.p[1]); let last = R[0] - 60; for (const q of list) { const k = pop((s.since(q.at ?? 0) - .1) / .35), y = Math.max(last + 110, Math.min(R[1] - 50, q.p[1])); last = y; if (k <= 0) continue; g.font = font(50, 700, 'Poppins'); const w = Math.min(330, g.measureText(q.text).width) + 56, x = side ? 1010 - w : 70, ex = side ? x : x + w; g.save(); g.globalAlpha = clamp(k); g.strokeStyle = tone(q.tone); g.lineWidth = 6; g.beginPath(); g.moveTo(ex, y); g.lineTo(lerp(ex, q.p[0], ease(k)), lerp(y, q.p[1], ease(k))); g.stroke(); g.fillStyle = tone(q.tone); g.beginPath(); g.arc(q.p[0], q.p[1], 13, 0, 7); g.fill(); card(g, x, y - 42, w, 84, 42, L.card, { line: tone(q.tone) }); g.restore(); if (k >= 1) as('label' + q.i, () => write(g, q.text, x + w / 2, y + 3, 50, { color: L.cardInk, font: 'Poppins', weight: 700, max: 330 })); } } }
  // facts from the pack fly in on both sides of it
  if (visual.kind === 'product' && visual.act !== 'fizz') (visual.chips || []).forEach((q, i) => { const k = pop((s.since(q.at ?? 0) - .1 - i * .06) / .35); if (k <= 0) return; g.font = font(48, 700, 'Poppins'); const w = Math.min(330, g.measureText(q.text).width) + 52, x = i % 2 ? 1016 - w : 64, y = R[0] + 170 + i * 165; g.save(); g.translate(x + w / 2, y); g.scale(k, k); card(g, -w / 2, -44, w, 88, 44, L.card, { line: tone(q.tone || 'good') }); g.restore(); if (k >= 1) as('chip' + i, () => write(g, q.text, x + w / 2, y + 3, 48, { color: L.cardInk, font: 'Poppins', weight: 700, max: 330 })); });
  if (['buddy', 'people'].includes(visual.kind)) visual.cast.forEach((c, i) => { if (!c.name) return; const v = world.anchor(i), k = pop((s.since(c.at ?? 0) - .35) / .35); if (!v || k <= 0) return; const p = world.project(v), y = Math.min(R[1] - 44, p[1] + 74), x = Math.max(210, Math.min(870, p[0])); g.font = font(54, 800, 'Poppins'); const w = Math.min(400, g.measureText(c.name).width) + 60; g.save(); g.translate(x, y); g.scale(k, k); card(g, -w / 2, -46, w, 92, 46, L.card, { line: edge() }); g.restore(); if (k >= 1) as('name' + i, () => write(g, c.name, x, y + 3, 54, { color: L.cardInk, font: 'Poppins', weight: 800, max: 400 })); });
  if (visual.kind === 'food') visual.items.forEach((q, i) => { if (!q.label) return; const p = world.project(world.anchor(i)), k = pop((s.since(q.at ?? 0) - .15) / .35), one = visual.items.length === 1, w = one ? 860 : 440; if (k <= 0) return; const y = Math.min(R[1] - (q.sub ? 88 : 40), p[1] + (one ? 130 : visual.items.length > 2 ? 72 : 118)), x = one ? 540 : p[0] < 540 ? 290 : 790; card(g, x - w / 2, y - 46, w, q.sub ? 150 : 92, 30, L.card, { line: q.tone ? tone(q.tone) : edge() }); if (k >= 1) as('food' + i, () => { write(g, q.label, x, y + 3, 54, { color: L.cardInk, font: 'Poppins', weight: 800, max: w - 44 }); if (q.sub) write(g, q.sub, x, y + 64, 42, { color: q.tone ? tone(q.tone) : L.cardInk, font: 'Poppins', weight: 700, max: w - 40 }); }); });
}
export const source = (g, s, text) => text && as('source', () => write(g, 'Source: ' + text, 540, 1558, 34, { font: 'Poppins', weight: 600, max: 940, alpha: lookId() === 'info' ? 1 : .92, color: lookId() === 'story' ? '#fff' : look().text, stroke: lookId() === 'story' ? look().ink : undefined, strokeW: 8 }));

/** Captions: a line is split into short pages; the word being spoken lights up. w: [{t, a, b}] seconds in the scene. */
export function captions(g, s, line, words) {
  const L = look(), id = lookId(), big = id === 'cinema', lim = big ? 14 : 34, pages = [[]]; let n = 0;
  // pages of about the same length, broken after a comma when there is one near
  const all = words.reduce((a, w) => a + w.t.length + 1, 0), aim = all / Math.ceil(all / lim);
  words.forEach((w, i) => { const l = w.t.length + 1; if (n && (n + l > lim + 4 || n + l / 2 > aim + 1 || (n > aim * .55 && /[,?!]$/.test(words[i - 1].t))) && !(i === words.length - 1 && n + l <= lim + 4)) { pages.push([]); n = 0; } pages.at(-1).push(w); n += l; });
  let k = pages.findLastIndex(p => s.t >= p[0].a - .06); if (k < 0) return; const P = pages[k], t0 = P[0].a, y = 1408, now = P.findLastIndex(w => s.t >= w.a - .03), sc = .93 + .07 * ease((s.t - t0) / .15);
  as('caption', () => { const text = P.map(w => big ? w.t.toUpperCase() : w.t).join(' '), size = L.font === 'Bangers' ? 84 : { story: 74, xray: 62, info: 60, cinema: 128 }[id], b = wrap(g, text, size, 880, { gap: 1.45, rows: big ? 1 : 2 }), lh = b.size * (big ? 1.25 : 1.24), h = b.rows.length * lh; let i = 0;
    if (id === 'info') card(g, 60, y - h / 2 - 26, 960, h + 48, 22, L.ink, { shadow: false }); if (id === 'xray') card(g, 60, y - h / 2 - 24, 960, h + 46, 30, '#06161dcc', { shadow: false });
    const spots = b.rows.flatMap((r, q) => { let x = 540 - b.len(r) / 2; return r.map(t => { const o = { x, w: t.w, q }; x += t.w + b.sp; return o; }); }), to = spots[now], was = spots[now - 1];
    if (to && id !== 'xray') { const k = was && was.q === to.q ? ease((s.t - P[now].a + .06) / .17) : 1, x = was && k < 1 ? lerp(was.x, to.x, k) : to.x, w = was && k < 1 ? lerp(was.w, to.w, k) : to.w, cy = y + (to.q - (b.rows.length - 1) / 2) * lh, z = was && was.q === to.q ? 1 : pop((s.t - P[now].a + .06) / .18); g.save(); g.translate(x + w / 2, cy); g.scale(z, z); g.fillStyle = id === 'info' ? L.bad : L.mark ?? L.accent; g.beginPath(); g.roundRect(-w / 2 - 12, -b.size * (big ? .66 : .56), w + 24, b.size * (big ? 1.2 : 1.1), 16); g.fill(); g.restore(); }
    b.rows.forEach((r, q) => { let x = 540 - b.len(r) / 2; const cy = y + (q - (b.rows.length - 1) / 2) * lh; for (const t of r) { const on = i === now, past = i <= now; i++;
      write(g, t.t, x + t.w / 2, cy + (id === 'story' ? 4 : 2), b.size, { scale: sc, color: on ? (id === 'xray' ? L.accent : id === 'info' ? '#fff' : L.ink) : id === 'xray' && !past ? '#eafcff88' : '#fff', stroke: on ? undefined : id === 'story' ? L.stroke : big ? '#000' : undefined, strokeW: big ? 16 : 16 }); x += t.w + b.sp; } }); });
}

const ICON = { link: 'M10 14a4 4 0 0 0 6 0l4-4a4 4 0 0 0-6-6l-1 1M14 10a4 4 0 0 0-6 0l-4 4a4 4 0 0 0 6 6l1-1', save: 'M6 3h12v18l-6-5-6 5z', share: 'M21 3 3 10l7 3 3 7zM10 13 21 3', follow: 'M12 5v14M5 12h14', comment: 'M4 5h16v11H11l-5 4v-4H4z' };
/** Closing card: every button appears when its line is spoken. */
export function closing(g, s, end, img) {
  const L = look(), id = lookId(); g.fillStyle = id === 'info' ? L.bg[0] : id === 'story' ? '#2b1b3d' : L.bg[1]; g.save(); g.globalAlpha = id === 'info' ? .9 : .8; g.fillRect(0, 0, 1080, 1920); g.restore(); const col = id === 'info' ? L.ink : '#fff';
  as('end-title', () => para(g, id === 'cinema' ? end.title.toUpperCase() : end.title, 540, 400, id === 'cinema' ? 102 : 90, 920, { rows: 3, color: col, on: id === 'info' ? L.bad : L.accent, word: i => pop((s.t - .1 - i * .05) / .3), lh: 1.16 }));
  // with a product: the pack on the left, the buttons beside it
  const half = img ? 285 : 400, cx = img ? 725 : 540; if (img) { const k = Math.min(340 / img.width, 560 / img.height), p = pop(s.t / .45), w = img.width * k * p, h = img.height * k * p; g.save(); g.shadowColor = '#0007'; g.shadowBlur = 50; g.shadowOffsetY = 20; g.drawImage(img, 235 - w / 2, 890 - h / 2 + 8 * Math.sin(s.t * 2), w, h); g.restore(); }
  end.buttons.forEach((b, i) => { const k = s.since(b.at ?? i), p = pop(k / .35); if (p <= 0) return; const y = 700 + i * 185, press = b.icon === 'follow' && k > 1, c = press ? L.good : [L.accent, L.cool, L.bad][i % 3]; g.save(); g.translate(cx, y); const z = p * (1 + .02 * Math.sin(s.t * 6 + i)); g.scale(z, z); card(g, -half, -76, half * 2, 152, 76, c); g.strokeStyle = c === L.accent ? L.ink : '#fff'; g.lineWidth = 2.6; g.lineCap = g.lineJoin = 'round'; g.translate(img ? -250 : -330, -38); g.scale(3.2, 3.2); g.stroke(new Path2D(press ? 'M4 12l5 6L20 6' : ICON[b.icon] || ICON.comment)); g.restore();
    if (p >= 1) as('end' + i, () => write(g, press && b.done ? b.done : b.text, img ? 770 : 590, y + 4, img ? 52 : 62, { color: c === L.accent ? L.ink : '#fff', font: 'Poppins', weight: 800, max: img ? 400 : 580 })); });
  as('handle', () => end.handle && write(g, end.handle, 540, 1235, 60, { color: col, font: 'Poppins', weight: 700, max: 900 }));
  as('disclaimer', () => para(g, end.disclaimer, 540, 1553, 36, 900, { color: col, font: 'Poppins', weight: 600, lh: 1.2 }));
}
