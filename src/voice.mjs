// The narrator. ElevenLabs records all lines as one take, so it sounds like one person talking, and returns the time of
// every letter. The take is cut into lines at the quietest moment, and the captions use the real time of each word.
import fs from 'node:fs';
import path from 'node:path';
import { left, spend, tooMuch, voiceCost, SMALL_VOICE } from './cost.mjs';
import { createHash } from 'node:crypto';
import { execFileSync, spawn } from 'node:child_process';
import { CACHE, ROOT, config } from './paths.mjs';

export const SR = 44100;
const API = () => process.env.ELEVENLABS_BASE_URL || 'https://api.elevenlabs.io';
const sha = x => createHash('sha1').update(JSON.stringify(x)).digest('hex');
const close = t => /[।.!?…,]$/.test(t) ? t : t + '।';

async function ask(voice, body) {
  const key = process.env.ELEVENLABS_API_KEY;
  if (!key) throw new Error('ELEVENLABS_API_KEY is not set. Add it to .env (or to the cloud environment), or use the voice "local" or "silent" for a test.');
  for (let n = 0; ; n++) {
    let why, again = true;
    try {
      const r = await fetch(`${API()}/v1/text-to-speech/${voice}/with-timestamps?output_format=mp3_44100_128`, { method: 'POST', headers: { 'xi-api-key': key, 'content-type': 'application/json' }, body: JSON.stringify(body), signal: AbortSignal.timeout(180000) });
      if (r.ok) return await r.json();
      why = `ElevenLabs ${r.status}: ${(await r.text()).slice(0, 300)}`; again = (r.status === 429 || r.status >= 500) && !why.includes('quota_exceeded');
    } catch (e) { why = 'ElevenLabs could not be reached: ' + (e.cause?.message || e.message); }
    if (!again || n >= 3) throw new Error(why);
    await new Promise(r => setTimeout(r, 2000 * 2 ** n));
  }
}
const decode = mp3 => { const b = execFileSync('ffmpeg', ['-v', 'error', '-i', '-', '-ac', '1', '-ar', String(SR), '-f', 'f32le', '-'], { input: mp3, maxBuffer: 1 << 30 }); return new Float32Array(b.buffer.slice(b.byteOffset, b.byteOffset + b.length)); };

/** Trim silence and even out loudness. words are moved along with the cut. */
function tidy(x, words, gain) {
  let a = 0, b = x.length - 1; while (a < b && Math.abs(x[a]) < .012) a++; while (b > a && Math.abs(x[b]) < .012) b--;
  a = Math.max(0, a - 900); b = Math.min(x.length, b + 2600); const y = x.slice(a, b), n = Math.min(220, y.length >> 1);
  for (let i = 0; i < y.length; i++) y[i] *= gain * Math.min(1, i / n, (y.length - i) / n); const d = y.length / SR;
  return { pcm: y, words: words.map(w => ({ a: Math.min(d, Math.max(0, w.a - a / SR)), b: Math.min(d, Math.max(0, w.b - a / SR)) })) };
}
const gainOf = x => { let s = 0, n = 0; for (const v of x) if (Math.abs(v) > .02) { s += v * v; n++; } return n ? .16 / Math.sqrt(s / n) : 1; };

export function cutTake(x, al, lines) {
  const ch = al.characters, S = al.character_start_times_seconds, E = al.character_end_times_seconds, total = lines.join(' ').length;
  const at = k => Math.min(ch.length - 1, Math.round(k * ch.length / total)), gain = gainOf(x), win = SR / 50 | 0; const out = []; let pos = 0, from = 0;
  const quiet = (i, j) => { let best = i, low = Infinity; for (let p = i; p < j; p += win >> 2) { let e = 0; for (let k = p; k < Math.min(x.length, p + win); k++) e += x[k] * x[k]; if (e < low) { low = e; best = p + (win >> 1); } } return best; };
  lines.forEach((t, n) => {
    const last = n === lines.length - 1, end = pos + t.length; let to = x.length;
    if (!last) { const i = Math.max(from + 1, (E[at(end - 1)] - .1) * SR | 0), j = Math.min(x.length, (S[at(end + 1)] + .08) * SR | 0); to = j > i ? quiet(i, j) : i; }
    const words = []; let p = pos; for (const w of t.split(' ')) { words.push({ a: S[at(p)] - from / SR, b: E[at(p + w.length - 1)] - from / SR }); p += w.length + 1; }
    out.push(tidy(x.slice(from, to), words, gain)); from = to; pos = end + 1;
  });
  return out;
}
/** When only the length of a line is known: words share it by their length. */
const spread = (t, a, b) => { const w = t.split(' '), n = w.reduce((s, x) => s + x.length + 1.5, 0); let c = 0; return w.map(x => { const q = { a: a + (b - a) * c / n }; c += x.length + 1.5; q.b = a + (b - a) * c / n; return q; }); };

const tight = lines => lines.map(t => close(t.trim().replace(/\s+/g, ' ')));
/** One request to ElevenLabs and the file that keeps its answer. */
const take = (L, voice, model) => { const { model: _, ...settings } = config().voice, body = { text: L.join(' '), model_id: model, voice_settings: { ...settings, use_speaker_boost: true } }; return { body, file: path.join(CACHE, `el-${sha([voice, body])}.json`) }; };
/** The good voice model if what is not recorded yet fits into the cost limit, else the one for half the price, for the whole reel. */
function pick(lines, voice, second, by) {
  const good = config().voice.model; if (['silent', 'local', 'local2'].includes(voice)) return good; const runs = []; tight(lines).forEach((t, i) => { const who = second && by[i] ? second : voice; runs.at(-1)?.who === who ? runs.at(-1).L.push(t) : runs.push({ who, L: [t] }); });
  const cost = m => runs.reduce((s, r) => { const { body, file } = take(r.L, r.who, m); return s + (fs.existsSync(file) ? 0 : voiceCost(body.text.length, m)); }, 0); return cost(good) <= left() ? good : SMALL_VOICE;
}

/** lines: spoken text of every line -> [{pcm, words: [{a, b}]}]. voice: an ElevenLabs voice id, "local" or "silent". */
export async function speak(lines, voice, second = null, by = [], model = null) {
  model ??= pick(lines, voice, second, by);
  if (second && by.some(Boolean)) {   // a talk: neighbouring lines of one speaker are still one take
    const out = []; for (let i = 0; i < lines.length;) { let j = i; while (j < lines.length && !!by[j] === !!by[i]) j++; out.push(...await speak(lines.slice(i, j), by[i] ? second : voice, null, [], model)); i = j; } return out;
  }
  const v = config().voice, L = tight(lines);
  if (voice === 'silent') return L.map(t => { const d = Math.max(.7, t.length * .072 / v.speed); return { pcm: new Float32Array(d * SR | 0), words: spread(t, .05, d - .1) }; });
  fs.mkdirSync(CACHE, { recursive: true });
  if (voice === 'local' || voice === 'local2') {
    const dir = path.join(CACHE, 'local-' + sha([L, v.speed, voice]).slice(0, 12)), home = process.env.LOCAL_VOICE_DIR;
    if (!fs.existsSync(path.join(dir, 'done'))) { if (!home) throw new Error('The free test voice needs LOCAL_VOICE_DIR, see README'); fs.mkdirSync(dir, { recursive: true }); await new Promise((ok, no) => { const p = spawn(path.join(home, 'venv/bin/python'), [path.join(ROOT, 'tools/localvoice.py'), home, dir, String(v.speed), voice === 'local2' ? '33' : '31'], { stdio: ['pipe', 'ignore', 'pipe'] }); let err = ''; p.stderr.on('data', d => err += d); p.on('error', no); p.on('close', c => c ? no(new Error('Local voice failed: ' + err.slice(-400))) : ok()); p.stdin.on('error', () => {}).end(JSON.stringify(L)); }); fs.writeFileSync(path.join(dir, 'done'), ''); }
    return L.map((t, i) => { const x = decode(fs.readFileSync(path.join(dir, i + '.wav'))), r = tidy(x, [], gainOf(x)); return { pcm: r.pcm, words: spread(t, .02, r.pcm.length / SR - .07) }; });
  }
  const { body, file } = take(L, voice, model);
  if (!fs.existsSync(file)) { const cost = voiceCost(body.text.length, model); if (cost > left()) throw tooMuch('Recording the voice'); const got = await ask(voice, body); spend(cost); if (!got.audio_base64 || !got.alignment?.characters?.length) throw new Error('ElevenLabs sent no word timing'); fs.writeFileSync(file + '.tmp', JSON.stringify(got)); fs.renameSync(file + '.tmp', file); }
  const got = JSON.parse(fs.readFileSync(file, 'utf8'));   // kept: rendering again, or in another look, costs nothing
  return cutTake(decode(Buffer.from(got.audio_base64, 'base64')), got.alignment, L);
}
/** The voice of the second speaker: the one the writer chose, else one that sounds different from the first. */
export function secondVoice(voice, name) { if (voice === 'silent') return null; if (voice === 'local') return 'local2'; const all = config().voices, own = all.find(v => v.name === name), me = all.find(v => v.id === voice); return (own && own.id !== voice ? own : all.find(v => v.id !== voice && v.gender !== me?.gender) ?? all.find(v => v.id !== voice))?.id ?? null; }
/** Caption words (Roman) take the time of the spoken words (Devanagari). Same count: one to one, else in proportion. */
export function captionWords(cap, words, from) {
  const c = cap.split(' ').filter(Boolean), n = words.length, t = k => { const q = k * n / c.length, i = Math.min(n - 1, Math.floor(q)); return q >= n ? words[n - 1].b : words[i].a + (words[i].b - words[i].a) * (q - i); };
  return c.map((w, i) => ({ t: w, a: from + t(i), b: from + t(i + 1) }));
}
