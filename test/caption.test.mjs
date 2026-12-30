import test from 'node:test';
import assert from 'node:assert/strict';
import http from 'node:http';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
process.env.DATA_DIR = fs.mkdtempSync(path.join(os.tmpdir(), 'cap-')); test.after(() => fs.rmSync(process.env.DATA_DIR, { recursive: true }));
const { loadReel, listReels } = await import('../src/paths.mjs'), { postProblems, problems, style } = await import('../src/check.mjs'), { rewrite, postText } = await import('../src/caption.mjs');
const has = (r, change, re) => assert.match(postProblems({ ...r, post: { ...r.post, ...change } }).join('\n'), re);

test('captions of all reels are good', () => { for (const { slug } of listReels()) { const r = loadReel(slug); assert.deepEqual([...postProblems(r), ...problems(r)], [], slug); assert.ok(postText(r).length < 480, slug); } for (const s of ['detox-juice-aur-liver', 'papa-ki-thakaan']) assert.deepEqual(style(loadReel(s)), []); });
test('bad captions are found', () => { const r = loadReel('papa-ki-thakaan'); has(r, { hook: 'x'.repeat(61) }, /at most 60/); has(r, { hashtags: '#a11 #b11 #c11 #d11 #e11 #f11' }, /3 to 5/); has(r, { hashtags: '#viral #thakaan #papa' }, /#viral/); has(r, { hashtags: '#diabetescure #thakaan #papa' }, /cure/); has(r, { keywords: ['keto diet', 'gym'] }, /post.hook or post.value/); has(r, { value: r.product.name + ' lo' }, /leave the product out/); has(r, { value: 'Sugar control ho jaati hai' }, /promise/); });
test('new caption: bad ones go back, a claim outside the facts goes back', async () => {
  const r = loadReel('fruit-ya-juice'), good = r.post, seen = []; const s = http.createServer((q, res) => { let b = ''; q.on('data', d => b += d); q.on('end', () => { b = JSON.parse(b); seen.push(b); const check = !!b.output_config.format.schema.properties.problems, n = seen.filter(x => !!x.output_config.format.schema.properties.problems === check).length, out = check ? { problems: n === 1 ? ['not in the facts'] : [] } : n === 1 ? { ...good, hashtags: '#viral' } : good;
    res.writeHead(200, { 'content-type': 'text/event-stream' }); const ev = (type, d) => res.write(`event: ${type}\ndata: ${JSON.stringify({ type, ...d })}\n\n`); ev('message_start', { message: { id: 'm', type: 'message', role: 'assistant', model: 'claude-opus-5-6', content: [], stop_reason: null, usage: { input_tokens: 1, output_tokens: 1 } } }); ev('content_block_start', { index: 0, content_block: { type: 'text', text: '' } }); ev('content_block_delta', { index: 0, delta: { type: 'text_delta', text: JSON.stringify(out) } }); ev('content_block_stop', { index: 0 }); ev('message_delta', { delta: { stop_reason: 'end_turn' }, usage: { output_tokens: 1 } }); ev('message_stop', {}); res.end(); }); });
  await new Promise(ok => s.listen(0, '127.0.0.1', ok)); process.env.ANTHROPIC_API_KEY = 'test'; process.env.ANTHROPIC_BASE_URL = `http://127.0.0.1:${s.address().port}`; process.env.NO_PROXY = '127.0.0.1';
  try { assert.deepEqual(await rewrite(r), good); assert.equal(seen.length, 5); assert.match(JSON.stringify(seen[1].messages), /#viral/); assert.match(JSON.stringify(seen[3].messages), /not in the facts/); } finally { s.close(); }
});
