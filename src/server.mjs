// The website. On this computer it is open; on a server (HOST=0.0.0.0) it needs APP_PASSWORD.
import http from 'node:http';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { timingSafeEqual, createHash, createHmac } from 'node:crypto';
import Anthropic from '@anthropic-ai/sdk';
import { ROOT, OUT, DRAFTS, PRODUCTS, LOOKS, KEYS, keyFrom, useSavedKeys, readOwn, writeOwn, config, loadReel, reelFile, listReels, listProducts, productImage } from './paths.mjs';
import { preview, render, postText } from './render.mjs';
import { problems } from './check.mjs';
import { analyse, brief, loadProduct } from './product.mjs';
import { write, ideas, starterIdeas, saveReel } from './writer.mjs';

const HOST = process.env.HOST || '127.0.0.1', PORT = Number(process.env.PORT) || 4600, PASS = process.env.APP_PASSWORD, LOCAL = ['127.0.0.1', 'localhost', '::1'].includes(HOST);
if (!LOCAL && !PASS) { console.error('Set APP_PASSWORD before opening the page to other computers.'); process.exit(1); }
const fail = (m, code = 400) => { throw Object.assign(new Error(m), { code }); };

// ------------------------------------------------- one job at a time: drawing uses the whole computer
const jobs = new Map(); let chain = Promise.resolve(), count = 0; const START = Date.now().toString(36);
function job(kind, about, slug, run) {
  const j = { id: `${START}-${++count}`, kind, about, slug, state: 'waiting', note: 'Line mein hai', progress: 0, at: Date.now() }; jobs.set(j.id, j); for (const [id, x] of jobs) if (jobs.size > 40 && !active(x)) jobs.delete(id);
  chain = chain.then(async () => { j.state = 'running'; j.note = 'Shuru'; try { j.result = await run(j); j.state = 'done'; } catch (e) { console.error(e); j.state = 'failed'; j.error = e.message; } }); return j;
}
const active = j => ['waiting', 'running'].includes(j.state), working = slug => [...jobs.values()].some(j => active(j) && j.slug === slug) && fail('Is par abhi kaam chal raha hai, thoda ruko');

// ------------------------------------------------- reels, videos, status
const STATUS = ['draft', 'ready', 'posted'], meta = () => readOwn('meta'), setMeta = (slug, x) => { const m = meta(); m[slug] = { ...m[slug], ...x }; writeOwn('meta', m); };
const files = slug => { const d = path.join(OUT, slug); if (!fs.existsSync(d)) return { videos: [], sheets: {} }; const f = fs.readdirSync(d), v = n => `/out/${slug}/${n}?v=${Math.round(fs.statSync(path.join(d, n)).mtimeMs)}`; return { videos: LOOKS.filter(l => f.includes(`${slug}-${l}.mp4`)).map(l => ({ look: l, url: v(`${slug}-${l}.mp4`) })), sheets: Object.fromEntries(LOOKS.filter(l => f.includes(`${l}-sheet.jpg`)).map(l => [l, v(`${l}-sheet.jpg`)])) }; };
const shown = () => { const m = meta(); return listReels().filter(r => !m[r.slug]?.hidden).flatMap(r => { try { const x = loadReel(r.slug), f = files(r.slug); return [{ ...r, topic: x.topic, product: x.product?.name, doubts: (x.review?.doubts?.length || 0) + (x.edited ? 1 : 0), status: m[r.slug]?.status || 'draft', videos: f.videos, sheet: Object.values(f.sheets)[0] }]; } catch { return []; } }); };
const products = () => listProducts().flatMap(id => { try { const p = loadProduct(id); return [{ id, name: p.name, brand: p.brand, summary: p.summary, image: `/product/${id}/${p.images[p.photo]}`, at: fs.statSync(path.join(PRODUCTS, id)).mtimeMs }]; } catch { return []; } }).sort((a, b) => b.at - a.at);
const valid = slug => { const r = loadReel(slug), bad = problems(r); if (bad.length) fail('Script mein dikkat:\n- ' + bad.join('\n- ')); return r; };
const text = (v, max, name) => { const s = String(v ?? '').trim(); if (s.length > max) fail(`${name}: ${max} letters se zyada nahi`); return s; };

const API = {
  'GET /api/state': () => { const c = config(), login = fs.existsSync(path.join(os.homedir(), '.config/anthropic')); return {
    looks: c.looks, voices: [...c.voices, ...(process.env.LOCAL_VOICE_DIR ? [{ name: 'Free test voice', id: 'local' }] : []), { name: 'Bina voice (sirf music)', id: 'silent' }], keys: { claude: keyFrom.claude ?? (process.env.ANTHROPIC_AUTH_TOKEN || login ? 'server' : null), voice: keyFrom.voice }, ideas: starterIdeas(), reels: shown(), products: products(), jobs: [...jobs.values()].reverse().slice(0, 12), password: !!PASS,
    settings: { handle: c.handle, defaultLook: c.defaultLook, defaultVoice: c.defaultVoice || c.voices[0]?.id, disclaimer: c.disclaimer, productDisclaimer: c.productDisclaimer, voices: c.voices } }; },
  'GET /api/job': (_, q) => jobs.get(q.get('id')) ?? fail('Job nahi mila. Shayad server dobara shuru hua, phir se try karo.', 404),
  'GET /api/reel': (_, q) => { const slug = q.get('slug') || '', r = loadReel(slug); return { reel: r, status: meta()[slug]?.status || 'draft', post: postText(r), ...files(slug) }; },
  'POST /api/ideas': () => job('ideas', 'Naye ideas', '', () => ideas(shown().map(r => r.topic))),
  'POST /api/write': b => { const t = String(b.topic || '').trim(); if (t.length < 4 || t.length > 200) fail('Topic likho (4 se 200 letters)'); return job('write', t, '', async j => ({ slug: await write(t, String(b.notes || '').slice(0, 1000), n => { j.note = n; }) })); },
  // product reel: 1. understand the product, 2. the owner chooses and answers, 3. the script
  'POST /api/product': b => { const link = String(b.link || '').trim().slice(0, 2000), details = String(b.details || '').trim(), photos = (Array.isArray(b.photos) ? b.photos : []).slice(0, 4); if (!link && !photos.length) fail('Product ka link paste karo, ya photo daalo'); return job('product', link || 'Product', '', j => analyse({ link, details, photos }, n => { j.note = n; })); },
  'GET /api/product': (_, q) => loadProduct(q.get('id') || ''),
  'POST /api/product/write': b => { const p = brief(String(b.id), { photo: b.photo, problem: b.problem || '', claims: Array.isArray(b.claims) ? b.claims : [], answers: Array.isArray(b.answers) ? b.answers : [], notes: b.notes }); if (p.topic.length < 4) fail('Problem chuno ya likho'); return job('write', p.topic, String(b.id), async j => ({ slug: await write(p.topic, '', n => { j.note = n; }, p) })); },
  'POST /api/product/delete': b => { const id = String(b.id); if (!listProducts().includes(id)) fail('Product nahi mila', 404); working(id); const used = shown().find(r => loadReel(r.slug).product?.image?.startsWith(id + '/')); if (used) fail(`Yeh product "${used.topic}" reel mein hai. Pehle woh reel delete karo.`); fs.rmSync(path.join(PRODUCTS, id), { recursive: true }); return { ok: true }; },
  // only the words of a reel can be edited on the page
  'POST /api/lines': b => { const r = loadReel(String(b.slug)); let changed = false; (b.lines || []).forEach(({ s, l, say, cap }) => { const x = r.scenes[s]?.lines[l]; if (x) { if (x.say !== say || x.cap !== cap) r.edited = changed = true; x.say = String(say).trim(); x.cap = String(cap).trim(); } }); const bad = problems(r); if (bad.length) fail('Save nahi hua:\n- ' + bad.join('\n- ')); if (changed) saveReel(String(b.slug), r); return { ok: true }; },
  'POST /api/status': b => { reelFile(String(b.slug)); if (!STATUS.includes(b.status)) fail('Status galat hai'); setMeta(b.slug, { status: b.status }); return { ok: true }; },
  // a reel that comes with the program is only hidden, one made here is deleted
  'POST /api/reel/delete': b => { const slug = String(b.slug), f = reelFile(slug); working(slug); fs.rmSync(path.join(OUT, slug), { recursive: true, force: true }); if (path.dirname(f) === DRAFTS) fs.rmSync(f); let left = true; try { reelFile(slug); } catch { left = false; } if (left) setMeta(slug, { hidden: true }); else { const m = meta(); delete m[slug]; writeOwn('meta', m); } return { ok: true }; },
  'POST /api/video/delete': b => { const slug = String(b.slug); reelFile(slug); working(slug); if (!LOOKS.includes(b.look)) fail('Look galat hai'); fs.rmSync(path.join(OUT, slug, `${slug}-${b.look}.mp4`), { force: true }); return { ok: true }; },
  'POST /api/preview': b => { const r = valid(String(b.slug)); return job('preview', r.topic, b.slug, async j => { const p = await preview(b.slug, r, LOOKS, n => { j.note = n; j.progress += 1 / LOOKS.length; }); if (p.problems.length) throw new Error(p.problems.join('\n')); return { slug: b.slug, seconds: p.seconds }; }); },
  'POST /api/render': b => { const r = valid(String(b.slug)); if (!LOOKS.includes(b.look)) fail('Look chuno'); if (!/^[A-Za-z0-9]{5,40}$/.test(b.voice || '')) fail('Voice chuno'); return job('render', r.topic, b.slug, async j => { j.note = 'Voice aur drawing'; const x = await render(b.slug, r, b.look, b.voice, p => { j.progress = p; j.note = `Video ban rahi hai ${Math.round(p * 100)}%`; }); return { slug: b.slug, seconds: x.seconds, look: b.look }; }); },
  'POST /api/settings': b => {
    const voices = (Array.isArray(b.voices) ? b.voices : []).map(v => ({ name: text(v?.name, 40, 'Voice ka naam'), id: String(v?.id ?? '').trim() })).filter(v => v.name || v.id); if (!voices.length || voices.length > 30) fail('Kam se kam ek voice chahiye'); for (const v of voices) if (!v.name || !/^[A-Za-z0-9]{15,40}$/.test(v.id)) fail(`Voice "${v.name || v.id}": naam aur ElevenLabs ki voice ID dono chahiye`);
    if (!LOOKS.includes(b.defaultLook)) fail('Look chuno'); const s = { handle: text(b.handle, 30, 'Page ka naam'), defaultLook: b.defaultLook, defaultVoice: voices.some(v => v.id === b.defaultVoice) ? b.defaultVoice : voices[0].id, voices, disclaimer: text(b.disclaimer, 130, 'Disclaimer'), productDisclaimer: text(b.productDisclaimer, 130, 'Product disclaimer') };
    if (!/doctor/i.test(s.disclaimer) || !/doctor/i.test(s.productDisclaimer) || !/dawa nahi|medicine nahi/i.test(s.productDisclaimer)) fail('Disclaimer mein "doctor", aur product wale mein "dawa nahi" bhi hona chahiye'); if (/[\u0900-\u097f]/.test(s.handle + s.disclaimer + s.productDisclaimer)) fail('Yeh screen par dikhta hai, English letters mein likho');
    writeOwn('settings', s); return { ok: true }; },
  // keys go in and never come out again
  'POST /api/keys': async b => { const s = readOwn('keys'); for (const k of Object.keys(KEYS)) { if (b[k] === undefined) continue; if (keyFrom[k] === 'server') fail('Yeh key server ki settings mein set hai, wahin badlo'); const v = String(b[k]).trim(); if (!v) { delete s[k]; continue; } if (!/^[\x21-\x7e]{20,300}$/.test(v)) fail('Yeh key sahi nahi lagti'); await tryKey(k, v); s[k] = v; } writeOwn('keys', s); useSavedKeys(); return { ok: true }; },
};
async function tryKey(kind, key) {
  if (kind === 'claude') { try { await new Anthropic({ apiKey: key }).models.list({ limit: 1 }); } catch (e) { if (e instanceof Anthropic.AuthenticationError) fail('Claude ne yeh key nahi maani'); if (!(e instanceof Anthropic.PermissionDeniedError)) fail('Claude se check nahi ho paaya: ' + e.message); } return; }
  const r = await fetch(`${process.env.ELEVENLABS_BASE_URL || 'https://api.elevenlabs.io'}/v1/user`, { headers: { 'xi-api-key': key }, signal: AbortSignal.timeout(20000) }).catch(() => fail('ElevenLabs se check nahi ho paaya, dobara try karo')); if (!r.ok && !(await r.text()).includes('missing_permissions')) fail('ElevenLabs ne yeh key nahi maani');   // a key that may only speak is fine
}

// ------------------------------------------------- login: a signed cookie, no session to store
const same = (a, b) => timingSafeEqual(createHash('sha256').update(a).digest(), createHash('sha256').update(b).digest()), sign = exp => `${exp}.${createHmac('sha256', 'reels:' + PASS).update(String(exp)).digest('hex')}`, tries = new Map();
function allowed(req) { if (!PASS) return true; const t = /(?:^|;\s*)reels=([^;]+)/.exec(req.headers.cookie || '')?.[1]; if (!t) return false; const exp = Number(t.split('.')[0]); return exp > Date.now() && same(t, sign(exp)); }
function login(req, res, b) {
  if (!PASS) return { ok: true }; const who = String(req.headers['x-forwarded-for'] || req.socket.remoteAddress).split(',').at(-1).trim(), now = Date.now(), old = (tries.get(who) || []).filter(t => now - t < 9e5); if (tries.size > 5000) tries.clear(); if (old.length >= 10) fail('Bahut baar galat password. 15 minute baad try karo.', 429);
  if (!same(String(b.password ?? ''), PASS)) { tries.set(who, [...old, now]); fail('Password galat hai', 401); } tries.delete(who);
  const days = 14, exp = now + days * 864e5; res.setHeader('set-cookie', `reels=${sign(exp)}; Path=/; HttpOnly; SameSite=Lax; Max-Age=${days * 86400}${req.headers['x-forwarded-proto'] === 'https' ? '; Secure' : ''}`); return { ok: true };
}
const body = req => new Promise((ok, no) => { const parts = []; let n = 0, max = allowed(req) ? 26e6 : 1e4; req.on('data', d => { n += d.length; parts.push(d); if (n > max) req.destroy(); }); req.on('end', () => { try { ok(JSON.parse(Buffer.concat(parts).toString('utf8') || '{}') ?? {}); } catch { no(Object.assign(new Error('Bad request'), { code: 400 })); } }); req.on('error', no); });
const TYPE = { '.html': 'text/html; charset=utf-8', '.css': 'text/css; charset=utf-8', '.js': 'text/javascript; charset=utf-8', '.mp4': 'video/mp4', '.jpg': 'image/jpeg', '.png': 'image/png', '.txt': 'text/plain; charset=utf-8' };
function file(req, res, f) {
  const st = fs.statSync(f, { throwIfNoEntry: false }); if (!st?.isFile()) return res.writeHead(404).end();
  const h = { 'content-type': TYPE[path.extname(f)] || 'application/octet-stream', 'accept-ranges': 'bytes', 'cache-control': 'private, no-cache' }, m = /^bytes=(\d+)-(\d*)$/.exec(req.headers.range || ''); let a = 0, b = st.size - 1;
  if (m) { a = Number(m[1]); b = Math.min(b, m[2] ? Number(m[2]) : b); if (a > b) return res.writeHead(416, { 'content-range': `bytes */${st.size}` }).end(); h['content-range'] = `bytes ${a}-${b}/${st.size}`; }
  res.writeHead(m ? 206 : 200, { ...h, 'content-length': b - a + 1 }); fs.createReadStream(f, { start: a, end: b }).on('error', () => res.destroy()).pipe(res);
}
const WEB = { '/': 'index.html', '/app.js': 'app.js', '/style.css': 'style.css' };
http.createServer(async (req, res) => {
  const json = (code, x) => { res.writeHead(code, { 'content-type': 'application/json', 'cache-control': 'no-store' }); res.end(JSON.stringify(x)); };
  for (const [k, v] of Object.entries({ 'x-content-type-options': 'nosniff', 'x-frame-options': 'DENY', 'referrer-policy': 'same-origin', 'content-security-policy': "default-src 'self'; img-src 'self' data:; style-src 'self'; script-src 'self'; frame-ancestors 'none'; base-uri 'none'; form-action 'self'" })) res.setHeader(k, v);
  try {
    const u = new URL(req.url, 'http://x'), name = (req.headers.host || '').replace(/:\d+$/, ''); if (u.pathname === '/health') return json(200, { ok: true });
    if (LOCAL && !['localhost', '127.0.0.1', '[::1]'].includes(name)) return json(403, { error: 'Not allowed' });   // other websites must not reach this page
    if (req.method === 'POST' && (!/^application\/json/.test(req.headers['content-type'] || '') || (req.headers.origin && new URL(req.headers.origin).host !== req.headers.host))) return json(403, { error: 'Not allowed' });
    if (req.method === 'GET' && Object.hasOwn(WEB, u.pathname)) return file(req, res, path.join(ROOT, 'web', WEB[u.pathname]));   // the empty page and the login hold nothing private
    if (req.method === 'POST' && u.pathname === '/api/login') return json(200, login(req, res, await body(req)));
    if (!allowed(req)) return json(401, { error: 'Pehle login karo' });
    if (req.method === 'POST' && u.pathname === '/api/logout') { res.setHeader('set-cookie', 'reels=; Path=/; HttpOnly; SameSite=Lax; Max-Age=0'); return json(200, { ok: true }); }
    const key = `${req.method} ${u.pathname}`; if (Object.hasOwn(API, key)) return json(200, await API[key](req.method === 'POST' ? await body(req) : null, u.searchParams));
    if (req.method !== 'GET') return json(404, { error: 'Not found' });
    const pic = u.pathname.startsWith('/product/') && productImage(u.pathname.slice(9)); if (pic) return file(req, res, pic); const m = /^\/out\/([a-z0-9-]+)\/([a-z0-9-]+\.(mp4|jpg|txt))$/.exec(u.pathname); if (m) return file(req, res, path.join(OUT, m[1], m[2])); json(404, { error: 'Not found' });
  } catch (e) { if (res.headersSent) return res.destroy(); json(e.code >= 400 && e.code < 600 ? e.code : /^No (reel|product)|^Bad (reel|product)/.test(e.message) ? 404 : 500, { error: e.message }); }
}).listen(PORT, HOST, () => console.log(`Health reels: http://${LOCAL ? 'localhost' : HOST}:${PORT}`));
