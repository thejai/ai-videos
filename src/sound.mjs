// Music and effects are made here from plain waves: nothing to license, nothing to download.
import { SR } from './voice.mjs';
const TAU = Math.PI * 2, noise = seed => () => { seed = (seed * 1664525 + 1013904223) >>> 0; return seed / 2 ** 31 - 1; };
const make = (d, f) => { const x = new Float32Array(d * SR | 0); for (let i = 0; i < x.length; i++) x[i] = f(i / SR, i); return x; };
const FX = {
  whoosh() { const r = noise(3); let l = 0; return make(.42, t => { l += (r() - l) * (.04 + .25 * Math.sin(Math.PI * t / .42)); return l * Math.sin(Math.PI * t / .42) ** 2 * .55; }); },
  pop: () => make(.13, t => Math.sin(TAU * (420 * t + 1900 * t * t)) * Math.exp(-t / .032) * .22),
  ding: () => make(1.1, t => (Math.sin(TAU * 1318 * t) * Math.exp(-t / .26) + .5 * Math.sin(TAU * 1976 * t) * Math.exp(-t / .18)) * .11),
  boom: () => make(.8, t => Math.sin(TAU * (50 * t + 5 * (1 - Math.exp(-t * 22)))) * Math.exp(-t / .2) * .55),
  tick: () => make(.05, t => Math.sin(TAU * 1500 * t) * Math.exp(-t / .008) * .16),
  heartbeat: () => make(.55, t => [0, .2].reduce((a, d, i) => a + (t < d ? 0 : Math.sin(TAU * 54 * (t - d)) * Math.exp(-(t - d) / .06) * (i ? .4 : .6)), 0)),
};
export const SFX = Object.keys(FX);
const STYLE = { warm: [[261.6, 329.6, 392], [220, 261.6, 329.6], [174.6, 220, 261.6], [196, 246.9, 293.7]], calm: [[220, 261.6, 329.6], [174.6, 220, 261.6], [261.6, 329.6, 392], [196, 246.9, 293.7]], light: [[293.7, 370, 440], [246.9, 293.7, 370], [196, 246.9, 293.7], [220, 277.2, 329.6]], deep: [[146.8, 174.6, 220], [116.5, 146.8, 174.6], [174.6, 220, 261.6], [130.8, 164.8, 196]] };
function music(n, style) {
  const out = new Float32Array(n + SR * 4), ch = STYLE[style] || STYLE.warm, beat = { warm: .56, calm: .7, light: .5, deep: .8 }[style] || .56, put = (at, d, f) => { const o = at * SR | 0; for (let i = 0; i < d * SR && o + i < out.length; i++) out[o + i] += f(i / SR); };
  for (let b = 0; b * beat < n / SR; b++) { const c = ch[(b >> 2) % 4], t = b * beat, w = t => Math.sin(t); if (b % 4 === 0) for (const f of c) put(t, beat * 4.4, u => (w(TAU * f * u) + .3 * w(TAU * f * 2.003 * u)) * Math.min(1, u * 3) * Math.max(0, 1 - u / (beat * 4.4)) * .1); if (style !== 'calm' || b % 2 === 0) for (const k of style === 'deep' ? [0] : [0, .5]) { const f = c[(b * 2 + k * 2) % 3 | 0] * 2; put(t + k * beat, .7, u => (w(TAU * f * u) + .25 * w(TAU * f * 2 * u)) * Math.exp(-u / .16) * .17); }
    if (b % 2 === 0 && style !== 'calm') put(t, .3, u => w(TAU * (56 * u + 3 * (1 - Math.exp(-u * 30)))) * Math.exp(-u / .1) * .5); }
  return out.subarray(0, n);
}
/** clips: [{at, pcm}], fx: [[at, name]] -> 16-bit mono wav. The music steps back whenever someone speaks. */
export function mix(seconds, clips, fx, style) {
  const n = seconds * SR | 0, x = new Float32Array(n), v = new Float32Array(n), m = music(n, style); let e = 0;
  for (const c of clips) { const o = c.at * SR | 0; for (let i = 0; i < c.pcm.length && o + i < n; i++) v[o + i] += c.pcm[i]; }
  for (const [at, k] of fx) { const s = FX[k]?.(); if (s) { const o = Math.max(0, at * SR | 0); for (let i = 0; i < s.length && o + i < n; i++) x[o + i] += s[i] * .8; } }
  const fade = 1.2 * SR; for (let i = 0; i < n; i++) { const a = Math.abs(v[i]); e += (a - e) * (a > e ? .004 : .00006); const duck = 1 - .62 * Math.min(1, e / .05), y = v[i] + x[i] * (.6 + .4 * duck) + m[i] * .2 * duck * Math.min(1, (n - i) / fade); x[i] = Math.abs(y) > .7 ? Math.sign(y) * (.7 + .28 * Math.tanh((Math.abs(y) - .7) / .28)) : y; }
  const b = Buffer.alloc(44 + n * 2); b.write('RIFF', 0); b.writeUInt32LE(36 + n * 2, 4); b.write('WAVEfmt ', 8); b.writeUInt32LE(16, 16); b.writeUInt16LE(1, 20); b.writeUInt16LE(1, 22); b.writeUInt32LE(SR, 24); b.writeUInt32LE(SR * 2, 28); b.writeUInt16LE(2, 32); b.writeUInt16LE(16, 34); b.write('data', 36); b.writeUInt32LE(n * 2, 40); for (let i = 0; i < n; i++) b.writeInt16LE(x[i] * 32000 | 0, 44 + i * 2); return b;
}
