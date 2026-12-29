// The small web page. Runs on this computer only, unless HOST and APP_PASSWORD are set.
import http from 'node:http';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { timingSafeEqual, createHash } from 'node:crypto';
import { ROOT, OUT, LOOKS, config, loadReel, listReels, productImage } from './paths.mjs';
import { preview, render, postText } from './render.mjs';
import { problems } from './check.mjs';
import { analyse, brief, loadProduct } from './product.mjs';
import { write, ideas, starterIdeas, saveReel } from './writer.mjs';

const HOST = process.env.HOST || '127.0.0.1', PORT = Number(process.env.PORT) || 4600, PASS = process.env.APP_PASSWORD, LOCAL = ['127.0.0.1', 'localhost', '::1'].includes(HOST);
if (!LOCAL && !PASS) { console.error('Set APP_PASSWORD before opening the page to other computers.'); process.exit(1); }
const jobs = new Map(); let chain = Promise.resolve(), count = 0;
/** One job at a time: drawing uses the whole computer. */
function job(kind, slug, run) { const j = { id: String(++count), kind, slug, state: 'waiting', note: 'Line mein hai', progress: 0 }; jobs.set(j.id, j); for (const id of [...jobs.keys()].slice(0, -40)) jobs.delete(id); chain = chain.then(async () => { j.state = 'running'; j.note = 'Shuru'; try { j.result = await run(j); j.state = 'done'; } catch (e) { console.error(e); j.state = 'failed'; j.error = e.message; } }); return j; }
const files = slug => { const d = path.join(OUT, slug); if (!fs.existsSync(d)) return { videos: [], sheets: {} }; const f = fs.readdirSync(d), v = n => `/out/${slug}/${n}?v=${Math.round(fs.statSync(path.join(d, n)).mtimeMs)}`; return { videos: f.filter(n => n.endsWith('.mp4')).map(n => ({ look: LOOKS.find(l => n.endsWith(`-${l}.mp4`)), url: v(n) })), sheets: Object.fromEntries(LOOKS.filter(l => f.includes(`${l}-sheet.jpg`)).map(l => [l, v(`${l}-sheet.jpg`)])) }; };
const body = req => new Promise((ok, no) => { const parts = []; let n = 0; req.on('data', d => { n += d.length; parts.push(d); if (n > 26e6) req.destroy(); }); req.on('end', () => { try { ok(JSON.parse(Buffer.concat(parts).toString('utf8') || '{}')); } catch { no(Object.assign(new Error('Bad request'), { code: 400 })); } }); req.on('error', no); });
const same = (a, b) => timingSafeEqual(createHash('sha256').update(a).digest(), createHash('sha256').update(b).digest());
const fail = (m, code = 400) => { throw Object.assign(new Error(m), { code }); };
const valid = slug => { const r = loadReel(slug), bad = problems(r); if (bad.length) fail('Script mein dikkat:\n- ' + bad.join('\n- ')); return r; };

const API = {
  'GET /api/state': () => { const c = config(); return { looks: c.looks, voices: [...c.voices, ...(process.env.LOCAL_VOICE_DIR ? [{ name: 'Free test voice', id: 'local' }] : []), { name: 'Bina voice (sirf music)', id: 'silent' }], keys: { claude: !!(process.env.ANTHROPIC_API_KEY || process.env.ANTHROPIC_AUTH_TOKEN || fs.existsSync(path.join(os.homedir(), '.config/anthropic'))), voice: !!process.env.ELEVENLABS_API_KEY }, ideas: starterIdeas(), reels: listReels().map(r => { try { return { ...r, ...(({ topic, product }) => ({ topic, product: product?.name }))(loadReel(r.slug)), videos: files(r.slug).videos.length }; } catch { return null; } }).filter(Boolean), jobs: [...jobs.values()].filter(j => ['waiting', 'running'].includes(j.state)) }; },
  'GET /api/job': (_, q) => jobs.get(q.get('id')) ?? fail('Job nahi mila', 404),
  'GET /api/reel': (_, q) => { const r = loadReel(q.get('slug') || ''); return { reel: r, post: postText(r), ...files(q.get('slug')) }; },
  'POST /api/ideas': () => job('ideas', '', () => ideas(listReels().map(r => r.slug))),
  'POST /api/write': b => { const t = String(b.topic || '').trim(); if (t.length < 4 || t.length > 200) fail('Topic likho (4 se 200 letters)'); return job('write', '', async j => ({ slug: await write(t, String(b.notes || '').slice(0, 1000), n => { j.note = n; }) })); },
  // product reel: 1. understand the product, 2. the owner chooses and answers, 3. the script
  'POST /api/product': b => { const link = String(b.link || '').trim().slice(0, 2000), details = String(b.details || '').trim(), photos = (Array.isArray(b.photos) ? b.photos : []).slice(0, 4); if (!link && !photos.length) fail('Product ka link paste karo, ya photo daalo'); return job('product', '', j => analyse({ link, details, photos }, n => { j.note = n; })); },
  'GET /api/product': (_, q) => loadProduct(q.get('id') || ''),
  'POST /api/product/write': b => { const p = brief(String(b.id), { photo: b.photo, problem: b.problem || '', claims: Array.isArray(b.claims) ? b.claims : [], answers: Array.isArray(b.answers) ? b.answers : [], notes: b.notes }); if (p.topic.length < 4) fail('Problem chuno ya likho'); return job('write', '', async j => ({ slug: await write(p.topic, '', n => { j.note = n; }, p) })); },
  // only the words of a reel can be edited on the page
  'POST /api/lines': b => { const r = loadReel(String(b.slug)); let changed = false; (b.lines || []).forEach(({ s, l, say, cap }) => { const x = r.scenes[s]?.lines[l]; if (x) { if (x.say !== say || x.cap !== cap) r.edited = changed = true; x.say = String(say).trim(); x.cap = String(cap).trim(); } }); const bad = problems(r); if (bad.length) fail('Save nahi hua:\n- ' + bad.join('\n- ')); if (changed) saveReel(String(b.slug), r); return { ok: true }; },
  'POST /api/preview': b => { const r = valid(String(b.slug)); return job('preview', b.slug, async j => { const p = await preview(b.slug, r, LOOKS, n => { j.note = n; j.progress += 1 / LOOKS.length; }); if (p.problems.length) throw new Error(p.problems.join('\n')); return { seconds: p.seconds }; }); },
  'POST /api/render': b => { const r = valid(String(b.slug)); if (!LOOKS.includes(b.look)) fail('Look chuno'); if (!/^[A-Za-z0-9]{5,40}$/.test(b.voice || '')) fail('Voice chuno'); return job('render', b.slug, async j => { j.note = 'Voice aur drawing'; const x = await render(b.slug, r, b.look, b.voice, p => { j.progress = p; j.note = `Video ban rahi hai ${Math.round(p * 100)}%`; }); return { seconds: x.seconds, look: b.look }; }); },
};
const TYPE = { '.html': 'text/html; charset=utf-8', '.mp4': 'video/mp4', '.jpg': 'image/jpeg', '.png': 'image/png', '.txt': 'text/plain; charset=utf-8' };
function file(req, res, f) {
  const st = fs.statSync(f, { throwIfNoEntry: false }); if (!st?.isFile()) return res.writeHead(404).end();
  const h = { 'content-type': TYPE[path.extname(f)] || 'application/octet-stream', 'accept-ranges': 'bytes', 'cache-control': 'no-cache', 'x-content-type-options': 'nosniff' }, m = /^bytes=(\d+)-(\d*)$/.exec(req.headers.range || ''); let a = 0, b = st.size - 1;
  if (m) { a = Number(m[1]); b = Math.min(b, m[2] ? Number(m[2]) : b); if (a > b) return res.writeHead(416, { 'content-range': `bytes */${st.size}` }).end(); h['content-range'] = `bytes ${a}-${b}/${st.size}`; }
  res.writeHead(m ? 206 : 200, { ...h, 'content-length': b - a + 1 }); fs.createReadStream(f, { start: a, end: b }).pipe(res);
}
http.createServer(async (req, res) => {
  const json = (code, x) => { res.writeHead(code, { 'content-type': 'application/json' }); res.end(JSON.stringify(x)); };
  try {
    const u = new URL(req.url, 'http://x'), name = (req.headers.host || '').replace(/:\d+$/, '');
    if (LOCAL && !['localhost', '127.0.0.1', '[::1]'].includes(name)) return json(403, { error: 'Not allowed' });   // other websites must not reach this page
    if (PASS) { const got = Buffer.from((req.headers.authorization || '').replace(/^Basic /, ''), 'base64').toString().replace(/^[^:]*:/, ''); if (!same(got, PASS)) return res.writeHead(401, { 'www-authenticate': 'Basic realm="Health reels"' }).end(); }
    if (req.method === 'POST' && (!/^application\/json/.test(req.headers['content-type'] || '') || (req.headers.origin && new URL(req.headers.origin).host !== req.headers.host))) return json(403, { error: 'Not allowed' });
    const h = API[`${req.method} ${u.pathname}`]; if (h) return json(200, await h(req.method === 'POST' ? await body(req) : null, u.searchParams));
    if (req.method !== 'GET') return json(404, { error: 'Not found' }); if (u.pathname === '/') return file(req, res, path.join(ROOT, 'web/index.html'));
    const pic = u.pathname.startsWith('/product/') && productImage(u.pathname.slice(9)); if (pic) return file(req, res, pic); const m = /^\/out\/([a-z0-9-]+)\/([a-z0-9-]+\.(mp4|jpg|txt))$/.exec(u.pathname); if (m) return file(req, res, path.join(OUT, m[1], m[2])); json(404, { error: 'Not found' });
  } catch (e) { json(e.code >= 400 && e.code < 600 ? e.code : /^No (reel|product)|^Bad (reel|product)/.test(e.message) ? 404 : 500, { error: e.message }); }
}).listen(PORT, HOST, () => console.log(`Health reels: http://${LOCAL ? 'localhost' : HOST}:${PORT}`));
