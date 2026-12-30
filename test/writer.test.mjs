// The whole writing loop against a pretend Claude and a pretend ElevenLabs: no key, no internet, no cost.
import test from 'node:test';
import assert from 'node:assert/strict';
import http from 'node:http';
import fs from 'node:fs';
import path from 'node:path';
import { loadReel, DRAFTS, CACHE } from '../src/paths.mjs';

const sse = (res, content, stop, usage = { input_tokens: 1000, output_tokens: 500 }, model = 'claude-sonnet-5-6') => { res.writeHead(200, { 'content-type': 'text/event-stream' }); const ev = (type, d) => res.write(`event: ${type}\ndata: ${JSON.stringify({ type, ...d })}\n\n`);
  ev('message_start', { message: { id: 'm', type: 'message', role: 'assistant', model, content: [], stop_reason: null, usage } });
  content.forEach((b, index) => { ev('content_block_start', { index, content_block: b.type === 'tool_use' ? { ...b, input: {} } : b.type === 'text' ? { type: 'text', text: '' } : b }); if (b.type === 'text') ev('content_block_delta', { index, delta: { type: 'text_delta', text: b.text } }); if (b.type === 'tool_use') ev('content_block_delta', { index, delta: { type: 'input_json_delta', partial_json: JSON.stringify(b.input) } }); ev('content_block_stop', { index }); });
  ev('message_delta', { delta: { stop_reason: stop }, usage }); ev('message_stop', {}); res.end(); };
const listen = f => new Promise(ok => { const s = http.createServer((q, r) => { let b = ''; q.on('data', d => b += d); q.on('end', () => f(q, r, JSON.parse(b || '{}'))); }).listen(0, '127.0.0.1', () => ok({ s, url: `http://127.0.0.1:${s.address().port}` })); });

// a pretend Claude: searches, writes and checks. `plan` says what each step answers.
const claude = (r, b, plan, n) => { const names = (b.tools ?? []).map(t => t.name), step = names.includes('save_research') ? 'find' : names.includes('save_reel') ? 'write' : 'check'; n[step]++; n.models[step] = b.model; n.log.push([step, b]); const out = plan[step](n[step], b); return step === 'check' ? sse(r, [{ type: 'text', text: JSON.stringify({ problems: out }) }], 'end_turn', n.usage, b.model) : sse(r, out.content ?? [{ type: 'tool_use', id: step + n[step], ...out }], out.stop ?? 'tool_use', n.usage, b.model); };
const good = loadReel('detox-juice-aur-liver'), Q = 'Healthy kidneys filter about a half cup of blood every minute, removing wastes.', S = good.sources, facts = good.facts.map((f, i) => ({ id: 'f' + (i + 1), claim: f.claim, source: f.sources[0], quote: Q }));
const opened = [{ type: 'web_search_tool_result', tool_use_id: 's1', content: S.map(s => ({ type: 'web_search_result', url: s.url, title: s.title, encrypted_content: 'x', page_age: null })) }, { type: 'web_fetch_tool_result', tool_use_id: 's2', content: { type: 'web_fetch_result', url: S[0].url, retrieved_at: null, content: { type: 'document', title: 'x', citations: null, source: { type: 'text', media_type: 'text/plain', data: `Intro. Healthy kidneys filter about a half cup of blood\n every minute, removing wastes. More.` } } } }];
const uses = [{ type: 'server_tool_use', id: 's1', name: 'web_search', input: {} }, opened[0], { type: 'server_tool_use', id: 's2', name: 'web_fetch', input: {} }, opened[1]], found = x => ({ name: 'save_research', input: { topic: 'zz test reel', sources: S, facts, cautions: [], ...x } }), raw = () => { const { sources, facts: _, made, ...r } = structuredClone(good); return { ...r, facts: ['f1', 'f2', 'f3'] }; };
const start = async (plan, usage) => { const n = { find: 0, write: 0, check: 0, models: {}, log: [], usage }, { s, url } = await listen((q, r, b) => claude(r, b, plan, n)); process.env.ANTHROPIC_API_KEY = 'test'; process.env.ANTHROPIC_BASE_URL = url; process.env.NO_PROXY = '127.0.0.1'; return { n, s }; };
const clean = slug => { if (slug) { fs.rmSync(path.join(DRAFTS, slug + '.json'), { force: true }); fs.rmSync(path.resolve('out', slug), { recursive: true, force: true }); } };

test('writer: made-up source and quote are refused, single places are repaired, doubts are corrected', { timeout: 900000 }, async () => {
  const bad = raw(); bad.scenes[0].visual.cast[0].who = 'pizza';
  const { n, s } = await start({ find: i => i === 1 ? { content: uses, stop: 'pause_turn' } : i === 2 ? found({ sources: [{ ...S[0], url: 'https://www.nih.gov/made-up/page' }, ...S.slice(1)] }) : i === 3 ? found({ facts: [{ ...facts[0], quote: 'Kidneys are wonderful and never need any help at all.' }, facts[1], facts[2]] }) : found(),
    write: i => i === 1 ? { name: 'save_reel', input: { reel: bad } } : i === 2 ? { name: 'change_reel', input: { changes: [{ path: 'scenes.0.visual.cast.0.who', value: good.scenes[0].visual.cast[0].who }] } } : { name: 'change_reel', input: { changes: [{ path: 'key_idea', value: 'weaker' }] } }, check: i => i === 1 ? ['line 3 is too strong'] : [] });
  const { write } = await import('../src/writer.mjs'), { metered, rupees } = await import('../src/cost.mjs'); let slug, used;
  try { await metered(0, .08, async m => { slug = await write('ZZ', '', () => {}, null, { id: 'zz-test', name: 'ZZ', about: 'x', total: 5, day: 2, done: ['old topic'] }); used = rupees(m.usd); assert.equal(m.slug, slug); });
    const saved = JSON.parse(fs.readFileSync(path.join(DRAFTS, slug + '.json'))), text = i => JSON.stringify(n.log[i][1].messages.at(-1)); assert.equal(slug, 'zz-test-day-2'); assert.deepEqual([n.find, n.write, n.check], [4, 3, 2]); assert.match(n.models.find, /haiku/); assert.match(n.models.write, /sonnet/); assert.ok(used > 0 && used < 30);
    assert.match(text(0), /day 2 of 5.*old topic/); assert.match(text(2), /not found in your searches/); assert.match(text(3), /not on a page you opened/); assert.match(JSON.stringify(n.log[5][1].messages.at(-1)), /pizza/); assert.match(JSON.stringify(n.log.filter(l => l[0] === 'write')[2][1].messages.at(-1)), /too strong/);
    assert.equal(saved.key_idea, 'weaker'); assert.deepEqual(saved.review.doubts, []); assert.deepEqual(saved.series, { id: 'zz-test', name: 'ZZ', day: 2 }); assert.equal(saved.facts[0].quote, Q); assert.deepEqual(saved.sources, S.filter(s => facts.some(f => f.source === s.id))); assert.ok(Date.now() - Date.parse(saved.made) < 9e5); assert.equal(saved.doubts, undefined); }
  finally { s.close(); clean(slug); }
});

test('cost: stops before the limit, keeps a complete reel, leaves money for the voice', { timeout: 900000 }, async () => {
  const { write } = await import('../src/writer.mjs'), { metered, rupees, limit } = await import('../src/cost.mjs'); assert.equal(limit(), 30); let slug;
  const plan = { find: i => i === 1 ? { content: uses, stop: 'pause_turn' } : found(), write: () => ({ name: 'save_reel', input: { reel: raw() } }), check: () => ['x is too strong'] };
  // the two calls of the better model cost about 20 rupees: there is nothing left for a third and the reel is kept with its open point
  let { n, s } = await start(plan, { input_tokens: 10000, output_tokens: 8700 }); try { await metered(0, .08, async m => { slug = await write('zz cost', '', () => {}); assert.ok(rupees(m.usd) <= 30 - .08 * 95, rupees(m.usd)); }); assert.equal(n.check, 1); assert.deepEqual(loadReel(slug).review.doubts, ['x is too strong']); } finally { s.close(); clean(slug); }
  ({ n, s } = await start(plan)); try { await assert.rejects(metered(29, .08, () => write('zz cost', '', () => {})), /limit of ₹30/); assert.equal(n.log.length, 0); } finally { s.close(); }
});

test('repairs reach only places of the reel', async () => { const { change } = await import('../src/writer.mjs'), r = { a: [{ b: 1 }, { b: 2 }] }; assert.deepEqual(change(r, [{ path: 'a.0.b', value: 5 }, { path: 'a[1]', value: null }]), []); assert.deepEqual(r, { a: [{ b: 5 }] }); assert.equal(change(r, [{ path: '__proto__.x', value: 1 }, { path: 'a.7.b', value: 1 }, { path: 'a.9', value: 1 }]).length, 3); assert.equal({}.x, undefined); });

test('ElevenLabs: one request, key in the header, second time from the cache', async () => {
  let calls = 0; const text = 'नमस्ते दोस्तो, पानी पियो।', { s, url } = await listen((q, r, b) => { calls++; assert.equal(q.headers['xi-api-key'], 'k'); assert.match(q.url, /with-timestamps/); assert.equal(b.text, text);
    const n = Math.round(44100 * text.length * .1), wav = Buffer.alloc(44 + n * 2); wav.write('RIFF', 0); wav.writeUInt32LE(36 + n * 2, 4); wav.write('WAVEfmt ', 8); wav.writeUInt32LE(16, 16); wav.writeUInt16LE(1, 20); wav.writeUInt16LE(1, 22); wav.writeUInt32LE(44100, 24); wav.writeUInt32LE(88200, 28); wav.writeUInt16LE(2, 32); wav.writeUInt16LE(16, 34); wav.write('data', 36); wav.writeUInt32LE(n * 2, 40); for (let i = 0; i < n; i++) wav.writeInt16LE(9000 * Math.sin(i * .05), 44 + i * 2);
    r.end(JSON.stringify({ audio_base64: wav.toString('base64'), alignment: { characters: [...text], character_start_times_seconds: [...text].map((_, i) => i * .1), character_end_times_seconds: [...text].map((_, i) => i * .1 + .1) } })); });
  process.env.ELEVENLABS_API_KEY = 'k'; process.env.ELEVENLABS_BASE_URL = url; const { speak } = await import('../src/voice.mjs'), voice = 'testvoice' + process.pid, before = new Set(fs.existsSync(CACHE) ? fs.readdirSync(CACHE) : []);
  try { for (let i = 0; i < 2; i++) { const r = await speak(['नमस्ते दोस्तो,', 'पानी पियो'], voice); assert.equal(r.length, 2); assert.equal(r[0].words.length, 2); } assert.equal(calls, 1); }
  finally { s.close(); for (const f of fs.readdirSync(CACHE)) if (!before.has(f) && f.startsWith('el-')) fs.rmSync(path.join(CACHE, f)); }
});

test('voice: the cheaper model when little is left, nothing when nothing is left', async () => {
  const seen = []; const { s, url } = await listen((q, r, b) => { seen.push(b.model_id); r.writeHead(400).end('stop here'); }); process.env.ELEVENLABS_API_KEY = 'k'; process.env.ELEVENLABS_BASE_URL = url; const { speak } = await import('../src/voice.mjs'), { metered } = await import('../src/cost.mjs'), line = ['पानी '.repeat(160)], run = spent => metered(spent, 0, () => speak(line, 'testvoice' + process.pid));
  try { await assert.rejects(run(0), /stop here/); await assert.rejects(run(24), /stop here/); await assert.rejects(run(28), /limit of ₹30/); assert.deepEqual(seen, ['eleven_multilingual_v2', 'eleven_flash_v2_5']); } finally { s.close(); }
});
