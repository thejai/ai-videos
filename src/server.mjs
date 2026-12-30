// The website. On this computer it is open; on a server (HOST=0.0.0.0) it needs APP_PASSWORD.
import http from 'node:http';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { timingSafeEqual, createHash, createHmac } from 'node:crypto';
import Anthropic from '@anthropic-ai/sdk';
import { ROOT, OUT, DRAFTS, PRODUCTS, LOOKS, KEYS, keyFrom, useSavedKeys, readOwn, writeOwn, config, loadReel, reelFile, listReels, listProducts, productImage } from './paths.mjs';
import { preview, render } from './render.mjs';
import { postText, rewrite } from './caption.mjs';
import { problems, postProblems } from './check.mjs';
import { metered, rupees, VOICE_RESERVE } from './cost.mjs';
import { analyse, brief, loadProduct } from './product.mjs';
import * as P from './posting.mjs';
import { account } from './instagram.mjs';
import { write, ideas, starterIdeas, saveReel } from './writer.mjs';

const HOST = process.env.HOST || '127.0.0.1', PORT = Number(process.env.PORT) || 4600, PASS = process.env.APP_PASSWORD, LOCAL = ['127.0.0.1', 'localhost', '::1'].includes(HOST);
if (!LOCAL && !PASS) { console.error('Set APP_PASSWORD before opening the page to other computers.'); process.exit(1); }
const fail = (m, code = 400) => { throw Object.assign(new Error(m), { code }); };

// ------------------------------------------------- one job at a time: drawing uses the whole computer
const jobs = new Map(); let chain = Promise.resolve(), count = 0; const START = Date.now().toString(36);
function job(kind, about, slug, run) {
  const j = { id: `${START}-${++count}`, kind, about, slug, state: 'waiting', note: 'Waiting', progress: 0, at: Date.now() }; jobs.set(j.id, j); for (const [id, x] of jobs) if (jobs.size > 40 && !active(x)) jobs.delete(id);
  chain = chain.then(async () => { j.state = 'running'; j.note = 'Starting'; try { j.result = await run(j); j.state = 'done'; } catch (e) { console.error(e); j.state = 'failed'; j.error = e.message; } }); return j;
}
/** Runs a paid step inside the cost limit of a reel and adds what it cost to that reel. */
const paid = (slug, reserve, run) => metered(slug ? meta()[slug]?.cost || 0 : 0, reserve, async m => { try { return await run(); } catch (e) { if (!m.slug && !slug && m.usd > .005) e.message += ` (This try cost about ₹${Math.ceil(rupees(m.usd))}.)`; throw e; } finally { const s = m.slug ?? slug; if (s) setMeta(s, { cost: Math.round(rupees(m.usd) * 10) / 10 }); } });
const active = j => ['waiting', 'running'].includes(j.state), working = slug => (P.posting(slug) || [...jobs.values()].some(j => active(j) && j.slug === slug)) && fail('This is being worked on right now, wait a moment');

/** The whole way without a question: product (if any) -> script -> characters, look and voices chosen by the writer -> video. */
const auto = (j, x) => paid(null, VOICE_RESERVE, () => whole(j, x));
async function whole(j, { item = null, topic = '', notes = '', series = null }) {
  const slug = await write(topic, notes, n => { j.note = n; }, item, series), r = loadReel(slug); j.slug = slug; j.about = r.topic;
  if (!process.env.ELEVENLABS_API_KEY) return { slug, note: 'The script is ready. Add an ElevenLabs key in Settings to get the video too.' };
  const c = config(), voice = (c.voices.find(v => v.name === r.auto?.voice) ?? c.voices[0]).id, look = c.looks[r.auto?.look] ? r.auto.look : c.defaultLook; j.note = 'Recording the voices';
  try { await render(slug, r, look, voice, p => { j.progress = p; j.note = `Making the video ${Math.round(p * 100)}%`; }, 60); } catch (e) { return { slug, note: 'The script is ready, but the video failed: ' + e.message }; } return { slug, look };
}
/** What the program decides when nobody is asked: the best photo, no unproven claim, and each time the next problem. */
function autoBrief(id) { const p = loadProduct(id), old = shown().filter(r => r.product === p.name), problem = p.problems[old.length % Math.max(1, p.problems.length)]?.title ?? p.summary; const b = brief(id, { photo: p.photo, problem, claims: [], answers: [], notes: old.length ? `Tell another story than in these reels: ${old.map(r => r.topic).join('; ')}` : '' }); return { item: b, topic: b.topic }; }

// ------------------------------------------------- reels, videos, status
const STATUS = ['draft', 'ready', 'posted'], { meta, setMeta } = P;
const files = slug => { const d = path.join(OUT, slug); if (!fs.existsSync(d)) return { videos: [], sheets: {} }; const f = fs.readdirSync(d), v = n => `/out/${slug}/${n}?v=${Math.round(fs.statSync(path.join(d, n)).mtimeMs)}`; return { videos: LOOKS.filter(l => f.includes(`${slug}-${l}.mp4`)).map(l => ({ look: l, url: v(`${slug}-${l}.mp4`) })), sheets: Object.fromEntries(LOOKS.filter(l => f.includes(`${l}-sheet.jpg`)).map(l => [l, v(`${l}-sheet.jpg`)])) }; };
const shown = () => { const m = meta(); return listReels().filter(r => !m[r.slug]?.hidden).flatMap(r => { try { const x = loadReel(r.slug), f = files(r.slug); return [{ ...r, topic: x.topic, product: x.product?.name, doubts: (x.review?.doubts?.length || 0) + (x.edited ? 1 : 0), at: Date.parse(x.made) || r.at, series: x.series, status: m[r.slug]?.status || 'draft', postedAt: m[r.slug]?.postedAt, plan: m[r.slug]?.plan, post: m[r.slug]?.post, videos: f.videos, sheet: Object.values(f.sheets)[0] }]; } catch { return []; } }).sort((a, b) => b.at - a.at); };
// ------------------------------------------------- series: one reel a day about one subject
const day = t => new Date(t + 5.5 * 36e5).toISOString().slice(0, 10), rawSeries = () => readOwn('series').list || [], saveSeries = list => writeOwn('series', { list });   // days as in India
const seriesNow = reels => rawSeries().map(s => { const mine = reels.filter(r => r.series?.id === s.id), today = mine.find(r => day(r.at) === day(Date.now())), j = [...jobs.values()].reverse().find(j => j.series === s.id); return { ...s, made: mine.length, posted: mine.filter(r => r.status === 'posted').length, day: Math.max(0, ...mine.map(r => r.series.day)), today: j && active(j) ? 'making' : today ? (today.status === 'posted' ? 'posted' : today.videos.length ? 'ready' : 'script') : j?.state === 'failed' && day(j.at) === day(Date.now()) ? 'failed' : 'none', todaySlug: today?.slug }; });
const oneSeries = id => rawSeries().find(s => s.id === id) ?? fail('Series not found', 404);
const topics = reels => { const made = new Set(reels.map(r => r.topic.toLowerCase())); return [...(readOwn('topics').list || []), ...starterIdeas()].map(t => ({ ...t, used: made.has(t.topic.toLowerCase()) })); };
const products = () => listProducts().flatMap(id => { try { const p = loadProduct(id); return [{ id, name: p.name, brand: p.brand, summary: p.summary, image: `/product/${id}/${p.images[p.photo]}`, at: fs.statSync(path.join(PRODUCTS, id)).mtimeMs }]; } catch { return []; } }).sort((a, b) => b.at - a.at);
const valid = slug => { const r = loadReel(slug), bad = problems(r); if (bad.length) fail('Problems in the script:\n- ' + bad.join('\n- ')); return r; };
const text = (v, max, name) => { const s = String(v ?? '').trim(); if (s.length > max) fail(`${name}: at most ${max} characters`); return s; };

const API = {
  'GET /api/state': () => { const c = config(), login = fs.existsSync(path.join(os.homedir(), '.config/anthropic')), reels = shown(); return {
    looks: c.looks, voices: [...c.voices, ...(process.env.LOCAL_VOICE_DIR ? [{ name: 'Free test voice', id: 'local' }] : []), { name: 'No voice (music only)', id: 'silent' }], keys: { claude: keyFrom.claude ?? (process.env.ANTHROPIC_AUTH_TOKEN || login ? 'server' : null), voice: keyFrom.voice }, topics: topics(reels), series: seriesNow(reels), today: day(Date.now()), reels: reels.map(r => ({ ...r, day: day(r.at), postedDay: r.postedAt && day(r.postedAt), planDay: r.plan && day(r.plan.at) })), products: products(), jobs: [...jobs.values()].reverse().slice(0, 12), password: !!PASS, posting: P.settings(), instagram: readOwn('instagram').username ?? null,
    settings: { maxCost: c.maxCost, handle: c.handle, defaultLook: c.defaultLook, defaultVoice: c.defaultVoice || c.voices[0]?.id, disclaimer: c.disclaimer, productDisclaimer: c.productDisclaimer, voices: c.voices } }; },
  'GET /api/job': (_, q) => jobs.get(q.get('id')) ?? fail('This job is gone. The server may have restarted, please try again.', 404),
  'GET /api/reel': (_, q) => { const slug = q.get('slug') || '', r = loadReel(slug); return { reel: r, status: meta()[slug]?.status || 'draft', cost: meta()[slug]?.cost || 0, post: postText(r), ...files(slug) }; },
  'POST /api/ideas': () => job('ideas', 'New topics', '', async () => { const reels = shown(), old = readOwn('topics').list || [], fresh = (await ideas([...reels.map(r => r.topic), ...topics(reels).map(t => t.topic)])).slice(0, 12); writeOwn('topics', { list: [...fresh, ...old].slice(0, 200) }); return { count: fresh.length }; }),
  'POST /api/series': b => { const list = rawSeries(), name = text(b.name, 40, 'Name'), about = text(b.about, 400, 'About'), total = Number(b.total); if (name.length < 3) fail('Give the series a name'); if (!Number.isInteger(total) || total < 1 || total > 365) fail('Days must be 1 to 365'); if (!/^#[0-9a-f]{6}$/i.test(b.color || '')) fail('Choose a colour'); if (!/[a-z0-9]/i.test(name)) fail('Please use English letters in the name'); const s = { name, about, total, color: b.color, active: b.active !== false };
    if (b.id) { Object.assign(list.find(x => x.id === b.id) ?? fail('Series not found', 404), s); saveSeries(list); return { id: b.id }; } if (list.length >= 30) fail('At most 30 series'); const base = name.toLowerCase().normalize('NFKD').replace(/[^a-z0-9]+/g, '-').replace(/^-|-$/g, '').slice(0, 24).replace(/-$/, ''); const id = `${base}-${Date.now().toString(36).slice(-4)}`; saveSeries([...list, { id, ...s }]); return { id }; },
  'POST /api/series/delete': b => { const s = oneSeries(b.id); if ([...jobs.values()].some(j => active(j) && j.series === s.id)) fail('This is being worked on right now, wait a moment'); saveSeries(rawSeries().filter(x => x.id !== s.id)); return { ok: true }; },
  'POST /api/series/make': b => { const s = seriesNow(shown()).find(x => x.id === b.id) ?? fail('Series not found', 404); if (s.today === 'making') fail('The next day is already being made'); if (s.day >= s.total) fail('This series is complete. Raise the number of days to go on.'); const n = s.day + 1, j = job('auto', `${s.name}, day ${n}`, '', j => auto(j, { topic: s.name, series: { ...s, day: n, done: shown().filter(r => r.series?.id === s.id).map(r => r.topic) } })); j.series = s.id; return j; },
  'POST /api/write': b => { const t = String(b.topic || '').trim(); if (t.length < 4 || t.length > 200) fail('Write a topic (4 to 200 characters)'); return job('write', t, '', j => paid(null, VOICE_RESERVE, async () => ({ slug: await write(t, String(b.notes || '').slice(0, 1000), n => { j.note = n; }) }))); },
  // everything automatic: a topic, a product link, or a saved product
  'POST /api/auto': b => { const link = String(b.link || '').trim().slice(0, 2000), details = String(b.details || '').trim(), photos = (Array.isArray(b.photos) ? b.photos : []).slice(0, 4), topic = String(b.topic || '').trim();
    if (b.id) { const p = loadProduct(String(b.id)); return job('auto', p.name, String(b.id), j => auto(j, autoBrief(p.id ?? String(b.id)))); } if (link || photos.length) return job('auto', link || 'Product', '', j => paid(null, VOICE_RESERVE, async () => { const p = await analyse({ link, details, photos }, n => { j.note = n; }); j.about = p.name; return whole(j, autoBrief(p.id)); }));
    if (topic.length < 4 || topic.length > 200) fail('Write a topic (4 to 200 characters), or paste a product link'); return job('auto', topic, '', j => auto(j, { topic, notes: String(b.notes || '').slice(0, 1000) })); },
  // product reel: 1. understand the product, 2. the owner chooses and answers, 3. the script
  'POST /api/product': b => { const link = String(b.link || '').trim().slice(0, 2000), details = String(b.details || '').trim(), photos = (Array.isArray(b.photos) ? b.photos : []).slice(0, 4); if (!link && !photos.length) fail('Paste a product link or add a photo'); return job('product', link || 'Product', '', j => analyse({ link, details, photos }, n => { j.note = n; })); },
  'GET /api/product': (_, q) => loadProduct(q.get('id') || ''),
  'POST /api/product/write': b => { const p = brief(String(b.id), { photo: b.photo, problem: b.problem || '', claims: Array.isArray(b.claims) ? b.claims : [], answers: Array.isArray(b.answers) ? b.answers : [], notes: b.notes }); if (p.topic.length < 4) fail('Choose or write a problem'); return job('write', p.topic, String(b.id), j => paid(null, VOICE_RESERVE, async () => ({ slug: await write(p.topic, '', n => { j.note = n; }, p) }))); },
  'POST /api/product/delete': b => { const id = String(b.id); if (!listProducts().includes(id)) fail('Product not found', 404); working(id); const used = shown().find(r => loadReel(r.slug).product?.image?.startsWith(id + '/')); if (used) fail(`This product is used in the reel "${used.topic}". Delete that reel first.`); fs.rmSync(path.join(PRODUCTS, id), { recursive: true }); return { ok: true }; },
  // only the words of a reel can be edited on the page
  'POST /api/lines': b => { const r = loadReel(String(b.slug)); let changed = false; (b.lines || []).forEach(({ s, l, say, cap }) => { const x = r.scenes[s]?.lines[l]; if (x) { if (x.say !== say || x.cap !== cap) r.edited = changed = true; x.say = String(say).trim(); x.cap = String(cap).trim(); } }); const bad = problems(r); if (bad.length) fail('Not saved:\n- ' + bad.join('\n- ')); if (changed) saveReel(String(b.slug), r); return { ok: true }; },
  // the Instagram caption: written new by Claude (one reel, or all that are not posted yet), or changed by hand
  'POST /api/caption': b => { const all = b.slug === undefined, list = all ? shown().filter(r => r.status !== 'posted').map(r => r.slug) : [String(b.slug)]; if (!list.length) fail('There is no reel that still has to be posted'); if ([...jobs.values()].some(j => active(j) && j.kind === 'caption')) fail('Captions are already being written'); if (!all) { reelFile(list[0]); working(list[0]); }
    return job('caption', all ? `${list.length} captions` : loadReel(list[0]).topic, all ? '' : list[0], async j => { const bad = []; let n = 0; for (const slug of list) { j.note = all ? `Writing caption ${++n} of ${list.length}` : 'Writing a new caption'; try { const post = await paid(slug, 0, () => rewrite(loadReel(slug))); saveReel(slug, { ...loadReel(slug), post }); } catch (e) { bad.push(e.message); if (bad.length > 2 || !all) break; } j.progress = n / list.length; } if (bad.length) throw new Error((all ? `${bad.length} captions were not changed. ` : '') + bad[0]); return all ? { count: n } : { slug: list[0] }; }); },
  'POST /api/caption/save': b => { const slug = String(b.slug), r = loadReel(slug); working(slug); const post = { ...r.post, ...Object.fromEntries(['hook', 'value', 'question', 'hashtags'].map(k => [k, String(b[k] ?? '').trim()])) }, next = { ...r, post }, bad = [...postProblems(next).filter(p => !p.includes('keywords')), ...problems(next).filter(p => !problems(r).includes(p))]; if (bad.length) fail('Not saved:\n- ' + [...new Set(bad)].join('\n- ')); saveReel(slug, next); return { ok: true, post: postText(next) }; },
  'POST /api/status': b => { reelFile(String(b.slug)); if (!STATUS.includes(b.status)) fail('Unknown status'); working(b.slug); setMeta(b.slug, { status: b.status, postedAt: b.status === 'posted' ? Date.now() : undefined, post: undefined, ...(b.status === 'posted' && { plan: undefined }) }); return { ok: true }; },
  // a reel that comes with the program is only hidden, one made here is deleted
  'POST /api/reel/delete': b => { const slug = String(b.slug), f = reelFile(slug); working(slug); fs.rmSync(path.join(OUT, slug), { recursive: true, force: true }); if (path.dirname(f) === DRAFTS) fs.rmSync(f); let left = true; try { reelFile(slug); } catch { left = false; } if (left) setMeta(slug, { hidden: true, plan: undefined, post: undefined }); else { const m = meta(); delete m[slug]; writeOwn('meta', m); } return { ok: true }; },
  'POST /api/video/delete': b => { const slug = String(b.slug); reelFile(slug); working(slug); if (!LOOKS.includes(b.look)) fail('Unknown look'); fs.rmSync(path.join(OUT, slug, `${slug}-${b.look}.mp4`), { force: true }); if (meta()[slug]?.plan?.look === b.look) setMeta(slug, { plan: undefined, post: undefined }); return { ok: true }; },
  // daily posting
  'POST /api/post/plan': b => { const slug = String(b.slug); reelFile(slug); working(slug); if (!LOOKS.includes(b.look) || !fs.existsSync(P.video(slug, b.look))) fail('Make a video first'); if (meta()[slug]?.status === 'posted') fail('This reel is already posted'); const at = b.at ? P.fromIst(String(b.at)) : P.nextSlot(P.settings().times, P.taken(slug)); if (!at) fail('Choose a date and time'); if (at < Date.now() - 6e4) fail('This time is in the past'); setMeta(slug, { status: 'ready', plan: { at, look: b.look }, post: undefined }); return { at }; },
  'POST /api/post/unplan': b => { const slug = String(b.slug); reelFile(slug); working(slug); setMeta(slug, { plan: undefined, post: undefined }); return { ok: true }; },
  'POST /api/post/now': b => { const slug = String(b.slug); reelFile(slug); working(slug); if (!readOwn('instagram').token) fail('Instagram is not connected. Do it in Settings.'); if (!LOOKS.includes(b.look) || !fs.existsSync(P.video(slug, b.look))) fail('Make a video first'); if (meta()[slug]?.status === 'posted') fail('This reel is already posted'); P.post(slug, b.look).catch(e => console.error(e.message)); return { ok: true }; },
  'POST /api/post/settings': b => { const times = [...new Set(Array.isArray(b.times) ? b.times : [])].sort(); if (!times.length || times.length > 10 || times.some(t => !/^([01]\d|2[0-3]):[0-5]\d$/.test(t))) fail('Give 1 to 10 posting times'); if (b.auto && !readOwn('instagram').token) fail('Connect Instagram in Settings before you turn on automatic posting'); writeOwn('posting', { times, auto: !!b.auto }); return { ok: true }; },
  'POST /api/instagram': async b => { if (b.remove) { writeOwn('instagram', {}); writeOwn('posting', { ...P.settings(), auto: false }); return { ok: true }; } const user = String(b.user ?? '').trim(), token = String(b.token ?? '').trim(); if (!/^\d{5,25}$/.test(user)) fail('The account ID is a long number'); if (!/^[\x21-\x7e]{20,600}$/.test(token)) fail('This does not look like an access token'); const username = await account(user, token).catch(e => fail(e.message)); if (!username) fail('Instagram did not name an account for this ID'); writeOwn('instagram', { user, token, username }); return { username }; },
  'POST /api/preview': b => { const r = valid(String(b.slug)); return job('preview', r.topic, b.slug, async j => { const p = await preview(b.slug, r, LOOKS, n => { j.note = n; j.progress += 1 / LOOKS.length; }); if (p.problems.length) throw new Error(p.problems.join('\n')); return { slug: b.slug, seconds: p.seconds }; }); },
  'POST /api/render': b => { const r = valid(String(b.slug)); const list = b.look === 'all' ? LOOKS : [b.look], fps = b.smooth ? 60 : 30; if (list.some(l => !LOOKS.includes(l))) fail('Choose a look'); if (!/^[A-Za-z0-9]{5,40}$/.test(b.voice || '')) fail('Choose a voice'); if ([...jobs.values()].some(j => active(j) && j.kind === 'render' && j.slug === b.slug)) fail('A video of this reel is already being made'); return list.map(look => job('render', list.length > 1 ? `${r.topic} (${config().looks[look].name})` : r.topic, b.slug, async j => { j.note = 'Voice and drawing'; const x = await paid(b.slug, 0, () => render(b.slug, r, look, b.voice, p => { j.progress = p; j.note = `Making the video ${Math.round(p * 100)}%`; }, fps)); return { slug: b.slug, seconds: x.seconds, look }; })).at(-1); },
  // another version of the same script: other clothes, colours, camera moves and scene changes
  'POST /api/shuffle': b => { const slug = String(b.slug), r = valid(slug); working(slug); r.seed = 1 + Math.floor(Math.random() * 1e9); saveReel(slug, r); return { ok: true }; },
  'POST /api/settings': b => {
    const voices = (Array.isArray(b.voices) ? b.voices : []).map(v => ({ name: text(v?.name, 40, 'Voice name'), id: String(v?.id ?? '').trim() })).filter(v => v.name || v.id); if (!voices.length || voices.length > 30) fail('At least one voice is needed'); const known = Object.fromEntries(config().voices.map(v => [v.id, v])); for (const v of voices) Object.assign(v, { gender: known[v.id]?.gender, about: known[v.id]?.about }); for (const v of voices) if (!v.name || !/^[A-Za-z0-9]{15,40}$/.test(v.id)) fail(`Voice "${v.name || v.id}": needs a name and an ElevenLabs voice ID`);
    if (!LOOKS.includes(b.defaultLook)) fail('Choose a look'); const maxCost = Number(b.maxCost ?? config().maxCost); if (!(maxCost >= 15 && maxCost <= 1000)) fail('The cost limit must be ₹15 to ₹1000'); const s = { maxCost, handle: text(b.handle, 30, 'Page name'), defaultLook: b.defaultLook, defaultVoice: voices.some(v => v.id === b.defaultVoice) ? b.defaultVoice : voices[0].id, voices, disclaimer: text(b.disclaimer, 130, 'Disclaimer'), productDisclaimer: text(b.productDisclaimer, 130, 'Product disclaimer') };
    if (!/doctor/i.test(s.disclaimer) || !/doctor/i.test(s.productDisclaimer) || !/dawa nahi|medicine nahi/i.test(s.productDisclaimer)) fail('Both disclaimers must mention "doctor", and the product one also "dawa nahi"'); if (/[\u0900-\u097f]/.test(s.handle + s.disclaimer + s.productDisclaimer)) fail('This is shown in the video, please use English letters');
    writeOwn('settings', s); return { ok: true }; },
  // keys go in and never come out again
  'POST /api/keys': async b => { const s = readOwn('keys'); for (const k of Object.keys(KEYS)) { if (b[k] === undefined) continue; if (keyFrom[k] === 'server') fail('This key is set on the server, change it there'); const v = String(b[k]).trim(); if (!v) { delete s[k]; continue; } if (!/^[\x21-\x7e]{20,300}$/.test(v)) fail('This does not look like a key'); await tryKey(k, v); s[k] = v; } writeOwn('keys', s); useSavedKeys(); return { ok: true }; },
};
async function tryKey(kind, key) {
  if (kind === 'claude') { try { await new Anthropic({ apiKey: key }).models.list({ limit: 1 }); } catch (e) { if (e instanceof Anthropic.AuthenticationError) fail('Claude did not accept this key'); if (!(e instanceof Anthropic.PermissionDeniedError)) fail('The key could not be checked with Claude: ' + e.message); } return; }
  const r = await fetch(`${process.env.ELEVENLABS_BASE_URL || 'https://api.elevenlabs.io'}/v1/user`, { headers: { 'xi-api-key': key }, signal: AbortSignal.timeout(20000) }).catch(() => fail('The key could not be checked with ElevenLabs, try again')); if (!r.ok && !(await r.text()).includes('missing_permissions')) fail('ElevenLabs did not accept this key');   // a key that may only speak is fine
}

// ------------------------------------------------- login: a signed cookie, no session to store
const same = (a, b) => timingSafeEqual(createHash('sha256').update(a).digest(), createHash('sha256').update(b).digest()), sign = exp => `${exp}.${createHmac('sha256', 'reels:' + PASS).update(String(exp)).digest('hex')}`, tries = new Map();
function allowed(req) { if (!PASS) return true; const t = /(?:^|;\s*)reels=([^;]+)/.exec(req.headers.cookie || '')?.[1]; if (!t) return false; const exp = Number(t.split('.')[0]); return exp > Date.now() && same(t, sign(exp)); }
function login(req, res, b) {
  if (!PASS) return { ok: true }; const who = String(req.headers['x-forwarded-for'] || req.socket.remoteAddress).split(',').at(-1).trim(), now = Date.now(), old = (tries.get(who) || []).filter(t => now - t < 9e5); if (tries.size > 5000) tries.clear(); if (old.length >= 10) fail('Too many wrong passwords. Try again in 15 minutes.', 429);
  if (!same(String(b.password ?? ''), PASS)) { tries.set(who, [...old, now]); fail('Wrong password', 401); } tries.delete(who);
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
P.recover(); let ticking = false; setInterval(async () => { if (ticking) return; ticking = true; try { await P.tick(); } catch (e) { console.error('posting:', e.message); } finally { ticking = false; } }, 6e4).unref();
http.createServer(async (req, res) => {
  const json = (code, x) => { res.writeHead(code, { 'content-type': 'application/json', 'cache-control': 'no-store' }); res.end(JSON.stringify(x)); };
  for (const [k, v] of Object.entries({ 'x-content-type-options': 'nosniff', 'x-frame-options': 'DENY', 'referrer-policy': 'same-origin', 'content-security-policy': "default-src 'self'; img-src 'self' data:; style-src 'self'; script-src 'self'; frame-ancestors 'none'; base-uri 'none'; form-action 'self'" })) res.setHeader(k, v);
  try {
    const u = new URL(req.url, 'http://x'), name = (req.headers.host || '').replace(/:\d+$/, ''); if (u.pathname === '/health') return json(200, { ok: true });
    if (LOCAL && !['localhost', '127.0.0.1', '[::1]'].includes(name)) return json(403, { error: 'Not allowed' });   // other websites must not reach this page
    if (req.method === 'POST' && (!/^application\/json/.test(req.headers['content-type'] || '') || (req.headers.origin && new URL(req.headers.origin).host !== req.headers.host))) return json(403, { error: 'Not allowed' });
    if (req.method === 'GET' && Object.hasOwn(WEB, u.pathname)) return file(req, res, path.join(ROOT, 'web', WEB[u.pathname]));   // the empty page and the login hold nothing private
    if (req.method === 'POST' && u.pathname === '/api/login') return json(200, login(req, res, await body(req)));
    if (!allowed(req)) return json(401, { error: 'Please log in' });
    if (req.method === 'POST' && u.pathname === '/api/logout') { res.setHeader('set-cookie', 'reels=; Path=/; HttpOnly; SameSite=Lax; Max-Age=0'); return json(200, { ok: true }); }
    const key = `${req.method} ${u.pathname}`; if (Object.hasOwn(API, key)) return json(200, await API[key](req.method === 'POST' ? await body(req) : null, u.searchParams));
    if (req.method !== 'GET') return json(404, { error: 'Not found' });
    const pic = u.pathname.startsWith('/product/') && productImage(u.pathname.slice(9)); if (pic) return file(req, res, pic); const m = /^\/out\/([a-z0-9-]+)\/([a-z0-9-]+\.(mp4|jpg|txt))$/.exec(u.pathname); if (m) return file(req, res, path.join(OUT, m[1], m[2])); json(404, { error: 'Not found' });
  } catch (e) { if (res.headersSent) return res.destroy(); json(e.code >= 400 && e.code < 600 ? e.code : /^No (reel|product)|^Bad (reel|product)/.test(e.message) ? 404 : 500, { error: e.message }); }
}).listen(PORT, HOST, () => console.log(`Health reels: http://${LOCAL ? 'localhost' : HOST}:${PORT}`));
