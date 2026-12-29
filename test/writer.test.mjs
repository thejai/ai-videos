// The whole writing loop against a pretend Claude and a pretend ElevenLabs: no key, no internet, no cost.
import test from 'node:test';
import assert from 'node:assert/strict';
import http from 'node:http';
import fs from 'node:fs';
import path from 'node:path';
import { loadReel, DRAFTS, CACHE } from '../src/paths.mjs';

const sse = (res, content, stop) => { res.writeHead(200, { 'content-type': 'text/event-stream' }); const ev = (type, d) => res.write(`event: ${type}\ndata: ${JSON.stringify({ type, ...d })}\n\n`);
  ev('message_start', { message: { id: 'm', type: 'message', role: 'assistant', model: 'claude-opus-5-6', content: [], stop_reason: null, usage: { input_tokens: 1, output_tokens: 1 } } });
  content.forEach((b, index) => { ev('content_block_start', { index, content_block: b.type === 'tool_use' ? { ...b, input: {} } : b }); if (b.type === 'tool_use') ev('content_block_delta', { index, delta: { type: 'input_json_delta', partial_json: JSON.stringify(b.input) } }); ev('content_block_stop', { index }); });
  ev('message_delta', { delta: { stop_reason: stop }, usage: { output_tokens: 1 } }); ev('message_stop', {}); res.end(); };
const listen = f => new Promise(ok => { const s = http.createServer((q, r) => { let b = ''; q.on('data', d => b += d); q.on('end', () => f(q, r, JSON.parse(b || '{}'))); }).listen(0, '127.0.0.1', () => ok({ s, url: `http://127.0.0.1:${s.address().port}` })); });

test('writer: bad reel is sent back, made-up source is refused, doubts are corrected', { timeout: 900000 }, async () => {
  const good = loadReel('detox-juice-aur-liver'), long = structuredClone(good), fake = structuredClone(good), log = []; good.topic = 'zz test reel'; long.scenes[0].visual.cast[0].who = 'pizza'; fake.sources[0].url = 'https://www.nih.gov/made-up/page';
  const search = { type: 'web_search_tool_result', tool_use_id: 's1', content: good.sources.map(s => ({ type: 'web_search_result', url: s.url, title: s.title, encrypted_content: 'x', page_age: null })) }, use = { type: 'server_tool_use', id: 's1', name: 'web_search', input: {} };
  let write = 0, check = 0, first = ''; const { s, url } = await listen((q, r, b) => {
    assert.deepEqual(b.tools.map(t => t.name).slice(0, 2), ['web_search', 'web_fetch']); assert.equal(b.fallbacks, 'default');
    if (b.tools.some(t => t.name === 'save_review')) { check++; return sse(r, [{ type: 'tool_use', id: 'r' + check, name: 'save_review', input: { problems: check === 1 ? ['line 3 is too strong'] : [] } }], 'tool_use'); }
    first ||= b.messages[0].content; write++; const last = b.messages.at(-1); if (write > 2) log.push(JSON.stringify(last.content));
    if (write === 1) return sse(r, [use, search], 'pause_turn'); if (write === 2) assert.equal(last.role, 'assistant');
    sse(r, [{ type: 'tool_use', id: 'w' + write, name: 'save_reel', input: { reel: write === 2 ? long : write === 3 ? fake : good } }], 'tool_use'); });
  process.env.ANTHROPIC_API_KEY = 'test'; process.env.ANTHROPIC_BASE_URL = url; process.env.NO_PROXY = '127.0.0.1';
  const { write: run } = await import('../src/writer.mjs'); let slug;
  try { slug = await run('ZZ', '', () => {}, null, { id: 'zz-test', name: 'ZZ', about: 'x', total: 5, day: 2, done: ['old topic'] }); assert.equal(slug, 'zz-test-day-2'); const saved = JSON.parse(fs.readFileSync(path.join(DRAFTS, slug + '.json'))); assert.equal(check, 2); assert.equal(write, 5); assert.deepEqual(saved.review.doubts, []); assert.deepEqual(saved.series, { id: 'zz-test', name: 'ZZ', day: 2 }); assert.match(first, /day 2 of 5.*old topic/); assert.ok(Date.now() - Date.parse(saved.made) < 3e5); assert.match(log[0], /pizza/); assert.match(log[1], /not found in your searches/); assert.match(log[2], /too strong/); }
  finally { s.close(); if (slug) { fs.rmSync(path.join(DRAFTS, slug + '.json')); fs.rmSync(path.resolve('out', slug), { recursive: true, force: true }); } }
});

test('ElevenLabs: one request, key in the header, second time from the cache', async () => {
  let calls = 0; const text = 'नमस्ते दोस्तो, पानी पियो।', { s, url } = await listen((q, r, b) => { calls++; assert.equal(q.headers['xi-api-key'], 'k'); assert.match(q.url, /with-timestamps/); assert.equal(b.text, text);
    const n = Math.round(44100 * text.length * .1), wav = Buffer.alloc(44 + n * 2); wav.write('RIFF', 0); wav.writeUInt32LE(36 + n * 2, 4); wav.write('WAVEfmt ', 8); wav.writeUInt32LE(16, 16); wav.writeUInt16LE(1, 20); wav.writeUInt16LE(1, 22); wav.writeUInt32LE(44100, 24); wav.writeUInt32LE(88200, 28); wav.writeUInt16LE(2, 32); wav.writeUInt16LE(16, 34); wav.write('data', 36); wav.writeUInt32LE(n * 2, 40); for (let i = 0; i < n; i++) wav.writeInt16LE(9000 * Math.sin(i * .05), 44 + i * 2);
    r.end(JSON.stringify({ audio_base64: wav.toString('base64'), alignment: { characters: [...text], character_start_times_seconds: [...text].map((_, i) => i * .1), character_end_times_seconds: [...text].map((_, i) => i * .1 + .1) } })); });
  process.env.ELEVENLABS_API_KEY = 'k'; process.env.ELEVENLABS_BASE_URL = url; const { speak } = await import('../src/voice.mjs'), voice = 'testvoice' + process.pid, before = new Set(fs.existsSync(CACHE) ? fs.readdirSync(CACHE) : []);
  try { for (let i = 0; i < 2; i++) { const r = await speak(['नमस्ते दोस्तो,', 'पानी पियो'], voice); assert.equal(r.length, 2); assert.equal(r[0].words.length, 2); } assert.equal(calls, 1); }
  finally { s.close(); for (const f of fs.readdirSync(CACHE)) if (!before.has(f) && f.startsWith('el-')) fs.rmSync(path.join(CACHE, f)); }
});
