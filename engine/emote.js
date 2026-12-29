// Small cartoon signs next to a head: they loop smoothly and never count as text to read.
const TAU = Math.PI * 2, S = Math.sin;
const ink = (g, fill, w = 7) => { g.lineWidth = w; g.lineJoin = g.lineCap = 'round'; g.strokeStyle = '#1b1030'; g.stroke(); if (fill) { g.fillStyle = fill; g.fill(); } };
const at = (g, x, y, r, k, a, f) => { if (k <= .01 || a <= .01) return; g.save(); g.globalAlpha *= Math.min(1, a); g.translate(x, y); g.rotate(r); g.scale(k, k); f(); g.restore(); };
const life = u => Math.min(1, u * 5) * Math.min(1, (1 - u) * 3.5);   // fades in and out, so a loop has no seam
const glyph = (g, t, c) => { g.font = '400 96px Bangers'; g.textAlign = 'center'; g.textBaseline = 'middle'; g.lineJoin = 'round'; g.lineWidth = 16; g.strokeStyle = '#1b1030'; g.strokeText(t, 0, 0); g.fillStyle = c; g.fillText(t, 0, 0); };
const star = (g, r, n = 4, q = .36) => { g.beginPath(); for (let i = 0; i < n * 2; i++) { const a = i * Math.PI / n - Math.PI / 2, d = i % 2 ? r * q : r; g[i ? 'lineTo' : 'moveTo'](Math.cos(a) * d, S(a) * d); } g.closePath(); };
const heart = g => { g.beginPath(); g.moveTo(0, 30); g.bezierCurveTo(-62, -12, -30, -58, 0, -24); g.bezierCurveTo(30, -58, 62, -12, 0, 30); };
const loop = (t, n, speed, f) => { for (let i = 0; i < n; i++) f((t * speed + i / n) % 1, i); };
const EMOTE = {
  zzz: (g, t, x, y) => loop(t, 3, .42, (u, i) => at(g, x + 80 + 95 * u + 14 * S(u * 7), y - 10 - 190 * u, -.15 + .2 * S(u * 6), .45 + .6 * u, life(u), () => glyph(g, 'Z', '#8fd3ff'))),
  sweat: (g, t, x, y) => loop(t, 4, .95, (u, i) => { const d = i % 2 ? 1 : -1; at(g, x + d * (95 + 85 * u), y + 45 - 110 * u + 190 * u * u, d * (.7 + u), .8, life(u), () => { g.beginPath(); g.moveTo(0, -26); g.bezierCurveTo(22, 2, 18, 24, 0, 24); g.bezierCurveTo(-18, 24, -22, 2, 0, -26); ink(g, '#6cc8ff', 6); }); }),
  idea: (g, t, x, y) => { const k = 1 + .06 * S(t * 5); at(g, x + 120, y - 95, .12 * S(t * 2), k, t * 4, () => { for (let i = 0; i < 7; i++) { const a = -Math.PI + i * Math.PI / 6, r = 66 + 7 * S(t * 7 + i); g.beginPath(); g.moveTo(Math.cos(a) * r, S(a) * r - 8); g.lineTo(Math.cos(a) * (r + 22), S(a) * (r + 22) - 8); ink(g, null, 9); } g.beginPath(); g.arc(0, -8, 42, 2.2, Math.PI + 4.08 - Math.PI + 3.2); g.lineTo(16, 48); g.lineTo(-16, 48); g.closePath(); ink(g, '#ffe14d'); }); },
  love: (g, t, x, y) => loop(t, 4, .5, (u, i) => at(g, x + (i % 2 ? 1 : -1) * (80 + 40 * S(u * 5 + i)), y + 20 - 210 * u, .25 * S(u * 6 + i), .55 + .6 * u, life(u), () => { heart(g); ink(g, '#ff4d6d'); })),
  angry: (g, t, x, y) => loop(t, 4, 1.05, (u, i) => { const d = i % 2 ? 1 : -1; at(g, x + d * (105 + 95 * u), y - 5 - 55 * u, 0, .45 + .8 * u, life(u), () => { g.beginPath(); g.arc(-20, 4, 22, 0, TAU); g.arc(8, -10, 26, 0, TAU); g.arc(28, 8, 18, 0, TAU); g.fillStyle = '#ffffffdd'; g.fill(); }); }),
  question: (g, t, x, y) => { for (const [dx, dy, s, p] of [[135, -80, 1.15, 0], [-140, -35, .75, 2]]) at(g, x + dx, y + dy + 12 * S(t * 2.6 + p), .16 * S(t * 2 + p), s, t * 3 - p * .4, () => glyph(g, '?', '#ffe14d')); },
  alert: (g, t, x, y) => { const q = .5 + .5 * S(t * 9); for (const [dx, r] of [[-70, -.22], [0, 0], [70, .22]]) at(g, x + dx * 1.5, y - 70 + Math.abs(dx) * .4, r, .9 + .16 * q, t * 6, () => glyph(g, '!', '#ff4d5e')); },
  sparkle: (g, t, x, y) => { for (let i = 0; i < 7; i++) { const u = (t * .7 + i * .37) % 1, a = i * 2.4; at(g, x + Math.cos(a) * (215 + 26 * (i % 3)), y + 70 + S(a) * 175, u * 1.2, S(u * Math.PI) * (.7 + .25 * (i % 3)), 1, () => { star(g, 40); ink(g, i % 2 ? '#ffffff' : '#ffe14d', 6); }); } },
  dizzy: (g, t, x, y) => { for (let i = 0; i < 4; i++) { const a = t * 3.6 + i * TAU / 4; at(g, x + Math.cos(a) * 135, y - 25 + S(a) * 34, a, .55 + .15 * S(a), 1, () => { star(g, 40, 5, .48); ink(g, '#ffe14d', 6); }); } },
  speed: (g, t, x, y) => loop(t, 7, 1.5, (u, i) => { const yy = y + 60 + i * 62, xx = x - 110 - 330 * u, w = 170 * S(u * Math.PI); g.save(); g.globalAlpha *= .8 * S(u * Math.PI); g.lineCap = 'round'; g.lineWidth = 11; g.strokeStyle = '#ffffff'; g.beginPath(); g.moveTo(xx, yy); g.lineTo(xx - w, yy); g.stroke(); g.restore(); }),
};
export const EMOTES = [...Object.keys(EMOTE), 'none'];
/** What a mood shows when the reel does not say. */
export const usual = { sleep: 'zzz', tired: 'sweat', weak: 'dizzy', worried: 'sweat', scared: 'sweat', think: 'question', happy: 'sparkle', angry: 'angry', dizzy: 'dizzy', run: 'speed', strong: 'sparkle' };
export const emote = (g, kind, t, x, y, k) => { if (!EMOTE[kind] || k <= 0 || t < 0) return; g.save(); g.globalAlpha = k; EMOTE[kind](g, t, x, y); g.restore(); };
