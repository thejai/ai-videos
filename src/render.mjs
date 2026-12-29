import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { spawn } from 'node:child_process';
import { chromium } from 'playwright-core';
import { ROOT, OUT, config, LOOKS, productImage } from './paths.mjs';
import { speak, secondVoice, captionWords, SR } from './voice.mjs';
import { mix } from './sound.mjs';

export const FPS = 30;
const TYPES = { '.png': 'image/png', '.html': 'text/html', '.js': 'text/javascript', '.woff2': 'font/woff2' };

/** The reel plus its closing scene, which is the same for the whole page and comes from config.json. */
export function complete(reel) {
  const c = config(), scenes = structuredClone(reel.scenes), last = scenes.at(-1);
  if (reel.series && !scenes[0].tag) scenes[0].tag = { text: 'Day ' + reel.series.day, tone: 'cool' };
  const end = reel.product ? c.productEnd : c.end; scenes.push({ visual: last.visual, lines: end.map(l => ({ say: l.say, cap: l.cap, sfx: 'pop', pause: .12 })) });
  return { ...reel, scenes, end: { title: reel.end_title, buttons: end.map(({ icon, text, done }) => ({ icon, text, done })), handle: c.handle, disclaimer: reel.product && ['supplement', 'food'].includes(reel.product.kind) ? c.productDisclaimer : c.disclaimer} };
}
/** Voice first, then every time in the reel follows from it. */
export async function timeline(reel, voice, style, fps = FPS) {
  const all = reel.scenes.flatMap(s => s.lines), clips = await speak(all.map(l => l.say), voice, secondVoice(voice, reel.auto?.second), all.map(l => l.by === 'second')), placed = [], fx = [], scenes = []; let t = 0, n = 0;
  reel.scenes.forEach((s, i) => { const start = t; if (i) fx.push([Math.max(0, t - .1), 'whoosh']); t += i ? .22 : .1; const lines = s.lines.map(l => { const c = clips[n++], d = c.pcm.length / SR, a = t - start; placed.push({ at: t, pcm: c.pcm }); if (l.sfx) fx.push([t - .06, l.sfx]); t += d + (l.pause ?? .14); return { start: a, end: a + d, words: captionWords(l.cap, c.words, a) }; }); t += i === reel.scenes.length - 1 ? 1.4 : .1; scenes.push({ start, dur: t - start, lines }); });
  return { fps, frames: Math.floor(t * fps), seconds: t, scenes, wav: () => mix(t, placed, fx, style) };
}

export async function open(count) {
  const exe = [process.env.CHROME_PATH, '/opt/pw-browsers/chromium', '/usr/bin/google-chrome', '/usr/bin/chromium', '/Applications/Google Chrome.app/Contents/MacOS/Google Chrome', 'C:/Program Files/Google/Chrome/Application/chrome.exe'].find(p => p && fs.existsSync(p));
  if (!exe) throw new Error('Google Chrome was not found. Install it, or put its path in CHROME_PATH.');
  const gpu = process.env.GPU === '1' ? [] : ['--use-gl=angle', '--use-angle=swiftshader', '--enable-unsafe-swiftshader'], bs = await Promise.all([...Array(count)].map(() => chromium.launch({ executablePath: exe, args: ['--no-sandbox', ...gpu] })));
  const pages = await Promise.all(bs.map(async b => {
    const p = await b.newPage({ viewport: { width: 1080, height: 1920 } }); p.errors = []; p.on('pageerror', e => p.errors.push(e.message)); p.on('console', m => m.type() === 'error' && p.errors.push(m.text()));
    // the page can read the engine and its libraries, nothing else: no internet
    await p.route('**/*', r => { const u = new URL(r.request().url()), img = u.host === 'stage' && u.pathname.startsWith('/product/') && productImage(u.pathname.slice(9)); if (img) return r.fulfill({ body: fs.readFileSync(img), contentType: 'image/png' }); const f = path.join(ROOT, path.normalize(decodeURIComponent(u.pathname))); if (u.host !== 'stage' || !/^\/(engine|node_modules)\//.test(path.posix.normalize(u.pathname)) || !fs.existsSync(f)) return r.fulfill({ status: 404, body: '' }); return r.fulfill({ body: fs.readFileSync(f), contentType: TYPES[path.extname(f)] || 'application/octet-stream' }); });
    await p.goto('http://stage/engine/stage.html'); await p.waitForFunction(() => window.ready, null, { timeout: 30000 }).catch(() => { throw new Error('The animation engine did not start: ' + p.errors.join('; ')); }); return p;
  }));
  return { pages, close: () => Promise.all(bs.map(b => b.close())) };
}
/** Product photos (data addresses) -> the pack without its plain background, cropped, as PNG and as a small JPEG to look at. */
export async function cutouts(list) { const st = await open(1); try { const out = []; for (const x of list) { const r = await st.pages[0].evaluate(x => cutout(x), x).catch(() => null); if (r) out.push(r); } return out; } finally { await st.close(); } }
const plain = tl => ({ fps: tl.fps, frames: tl.frames, scenes: tl.scenes });
const moments = tl => [...Array(Math.floor(tl.seconds / .45))].map((_, i) => Math.min(tl.frames - 1, Math.floor((i * .45 + .3) * tl.fps)));

/** Draws the reel in one or more looks without recording: finds layout problems and saves pictures. */
export async function preview(slug, reel, looks = LOOKS, log = () => {}) {
  const full = complete(reel), tl = await timeline(full, 'silent', 'warm'), dir = path.join(OUT, slug); fs.mkdirSync(dir, { recursive: true }); const problems = [], sheets = {}, st = await open(Math.min(looks.length, 4, Number(process.env.RENDER_TABS) || 4)); let next = 0;
  try {
    await Promise.all(st.pages.map(async p => { while (next < looks.length) { const id = looks[next++]; await p.evaluate(([r, t, l]) => setup(r, t, l), [full, plain(tl), id]);
      const seen = new Set(); for (const f of moments(tl)) for (const x of await p.evaluate(f => audit(f), f)) if (!seen.has(x)) { seen.add(x); problems.push(`${id}: ${x}`); }
      const shots = []; for (const s of tl.scenes) shots.push(await p.evaluate(f => frame(f), Math.floor((s.start + s.dur * .8) * FPS))); if (p.errors.length) problems.push(...new Set(p.errors.map(e => `${id}: ${e}`)));
      const files = shots.map((b, i) => { const f = path.join(dir, `${id}-${i}.jpg`); fs.writeFileSync(f, Buffer.from(b, 'base64')); return f; }); sheets[id] = path.join(dir, `${id}-sheet.jpg`); await ff(['-i', path.join(dir, `${id}-%d.jpg`), '-frames:v', '1', '-vf', `scale=360:-1,tile=${Math.min(5, files.length)}x${Math.ceil(files.length / 5)}:padding=8:color=white`, '-q:v', '3', sheets[id]]); files.forEach(f => fs.rmSync(f)); log(`${id}: ${files.length} scenes drawn`); } }));
  } finally { await st.close(); }
  return { seconds: tl.seconds, problems, sheets };
}
const ff = (args, input) => new Promise((ok, no) => { const p = spawn('ffmpeg', ['-v', 'error', '-y', ...args], { stdio: [input ? 'pipe' : 'ignore', 'ignore', 'pipe'] }); let err = ''; p.stderr.on('data', d => err += d); p.on('error', no); p.on('close', c => c ? no(new Error('ffmpeg: ' + err.slice(-400))) : ok()); input?.(p.stdin); });

/** The finished video. Frames go straight into ffmpeg, in order, so nothing fills the disk. */
export async function render(slug, reel, lookId, voice, progress = () => {}, fps = FPS) {
  const full = complete(reel), tl = await timeline(full, voice, config().looks[lookId].music, fps), dir = path.join(OUT, slug); fs.mkdirSync(dir, { recursive: true }); const wav = path.join(dir, `${lookId}.wav`), mp4 = path.join(dir, `${slug}-${lookId}.mp4`); fs.writeFileSync(wav, tl.wav());
  const n = Number(process.env.RENDER_TABS) || Math.min(6, Math.max(1, os.cpus().length)), st = await open(n), ready = new Map(); let next = 0, sent = 0, wake = () => {}, pipe, failed;
  try {
    await Promise.all(st.pages.map(p => p.evaluate(([r, t, l]) => setup(r, t, l), [full, plain(tl), lookId])));
    // drawing must not give up silently: the exact timing of the real voice is checked too
    const problems = new Set(); const M = moments(tl); let k = 0; await Promise.all(st.pages.map(async p => { while (k < M.length) for (const x of await p.evaluate(f => audit(f), M[k++])) problems.add(x); })); if (problems.size) throw new Error('LAYOUT PROBLEMS:\n- ' + [...problems].join('\n- '));
    const enc = ff(['-f', 'image2pipe', '-c:v', 'mjpeg', '-framerate', String(fps), '-i', '-', '-i', wav, '-c:v', 'libx264', '-preset', 'medium', '-crf', '19', '-pix_fmt', 'yuv420p', '-af', 'loudnorm=I=-14:TP=-1.5', '-ar', '48000', '-c:a', 'aac', '-b:a', '192k', '-movflags', '+faststart', '-shortest', mp4], s => { pipe = s; s.on('error', () => {}); }); enc.catch(e => { failed = e; wake(); });
    await Promise.all(st.pages.map(async p => { while (next < tl.frames && !failed) { const f = next++; while (f - sent > n * 12 && !failed) await new Promise(r => setTimeout(r, 15)); ready.set(f, Buffer.from(await p.evaluate(f => frame(f), f), 'base64')); while (ready.has(sent)) { const b = ready.get(sent); ready.delete(sent++); if (!pipe.write(b)) await new Promise(r => { wake = r; pipe.once('drain', r); }); if (sent % 30 === 0) progress(sent / tl.frames); } if (p.errors.length) throw new Error('Drawing failed: ' + p.errors[0]); } }));
    pipe.end(); await enc;
  } finally { await st.close(); }
  fs.rmSync(wav); fs.writeFileSync(path.join(dir, 'post.txt'), postText(reel)); fs.writeFileSync(path.join(dir, 'script.txt'), scriptText(reel)); progress(1); return { mp4, seconds: tl.seconds };
}
export const postText = r => { const c = config(), used = r.sources.map(s => `• ${s.title} (${s.publisher}, ${s.year}) ${s.url}`); return [r.series && `Day ${r.series.day}: ${r.series.name}`, r.post.hook, r.post.value, r.post.question, complete(r).end.disclaimer, 'Sources:\n' + used.join('\n'), r.product?.link ? `${r.product.name}: link bio mein` : '', c.handle, r.post.hashtags].filter(Boolean).join('\n\n') + '\n'; };
export const scriptText = r => { const full = complete(r); return `${r.topic}\n\n` + full.scenes.map((s, i) => `Scene ${i + 1}${s.title ? ': ' + s.title.replace(/\*/g, '') : ''}\n` + s.lines.map(l => `  ${l.cap}\n  (${l.say})`).join('\n')).join('\n\n') + '\n\nFacts\n' + r.facts.map(f => `- ${f.claim}\n  ${r.sources.filter(s => f.sources.includes(s.id)).map(s => `${s.title}, ${s.publisher} ${s.year}: ${s.url}`).join('\n  ')}`).join('\n') + '\n'; };
