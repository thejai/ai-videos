import test from 'node:test';
import assert from 'node:assert/strict';
import http from 'node:http';
import fs from 'node:fs';
import path from 'node:path';
import { isPublic, parse, get, plain, analyse, brief, imageType } from '../src/product.mjs';
import { problems } from '../src/check.mjs';
import { loadReel, PRODUCTS, ROOT, productImage } from '../src/paths.mjs';

test('links into the own network are refused', async () => {
  for (const ip of ['127.0.0.1', '10.1.2.3', '169.254.169.254', '192.168.1.1', '172.20.0.1', '100.64.0.1', '::1', '::ffff:127.0.0.1', '::ffff:7f00:1', 'fd00::1', 'fe80::1', '64:ff9b::7f00:1', '0.0.0.0']) assert.equal(isPublic(ip), false, ip);
  for (const ip of ['8.8.8.8', '2606:4700::1111']) assert.equal(isPublic(ip), true, ip);
  for (const u of ['http://127.0.0.1/x', 'http://localhost/x', 'http://[::1]/', 'http://2130706433/', 'http://0x7f.1/', 'file:///etc/passwd', 'https://example.com:8080/']) await assert.rejects(get(u), undefined, u);
});
test('a shop page is read', () => {
  const p = parse(`<html><head><title>x</title><meta property="og:image" content="/a.jpg?x=1&amp;y=2"><script type="application/ld+json">{"@graph":[{"@type":"Product","name":"Fizz &amp; Co","brand":{"name":"B"},"image":["https://s.com/p.png"],"description":"<p>Good</p>"}]}</script><script type="application/ld+json">{broken</script></head><body><script>bad()</script><h1>Fizz</h1><img src="/img/logo.png"><img src="/img/two.webp?v=1"><p>Karela &#8377;99</p></body></html>`, 'https://s.com/products/f');
  assert.equal(p.title, 'Fizz & Co'); assert.equal(p.brand, 'B'); assert.equal(p.description, 'Good'); assert.deepEqual(p.images, ['https://s.com/p.png', 'https://s.com/a.jpg?x=1&y=2', 'https://s.com/img/two.webp?v=1']); assert.match(p.text, /Karela ₹99/); assert.doesNotMatch(p.text, /bad\(\)/); assert.equal(plain('a<br>b'), 'a\nb');
});
test('product reels: problem first, no promises, not a medicine', () => {
  const r = () => loadReel('lunch-ke-baad-routine'), has = (x, re) => assert.match(problems(x).join('\n'), re); assert.deepEqual(problems(r()), []);
  let x = r(); x.scenes[6].lines[0].cap = 'Isse sugar control mein rehti hai, roz piyo ise bhai log'; has(x, /promises an effect/);
  x = r(); delete x.scenes[0].tag; delete x.scenes[1].tag; has(x, /highlight the problem/); x = r(); x.scenes.splice(0, 0, x.scenes.splice(6, 1)[0]); has(x, /too early/);
  x = r(); x.scenes[7].lines[0].cap = 'Sugar ki goli lete ho, to pehle doctor se poochho.'; has(x, /no medicine/); x = r(); x.product.image = '../../.env'; has(x, /picture of the product/); x = r(); delete x.product; has(x, /no product/);
});
test('photo and details without a link: background off, only proven claims reach the writer', { timeout: 60000 }, async () => {
  const answer = { name: 'Test Fizz', brand: 'B', kind: 'supplement', fizzy: true, summary: 's', label: ['Karela'], claims: [{ text: 'sugar theek', quote: 'cures', risk: 'not allowed' }, { text: 'jaldi ghulta hai', quote: 'dissolves fast', risk: 'ok' }, { text: 'zz', quote: 'zz', risk: 'needs proof' }], cautions: [], problems: [{ title: 'Lunch ke baad kursi', why: 'w' }], photo: 9, questions: [{ question: 'Kiske liye?', options: ['Sab'] }] };
  const s = http.createServer((q, r) => { let b = ''; q.on('data', d => b += d); q.on('end', () => { b = JSON.parse(b); assert.equal(b.messages[0].content.filter(c => c.type === 'image').length, 1); r.writeHead(200, { 'content-type': 'text/event-stream' }); const ev = (type, d) => r.write(`event: ${type}\ndata: ${JSON.stringify({ type, ...d })}\n\n`);
    ev('message_start', { message: { id: 'm', type: 'message', role: 'assistant', model: 'claude-opus-5-6', content: [], stop_reason: null, usage: { input_tokens: 1, output_tokens: 1 } } }); ev('content_block_start', { index: 0, content_block: { type: 'text', text: '' } }); ev('content_block_delta', { index: 0, delta: { type: 'text_delta', text: JSON.stringify(answer) } }); ev('content_block_stop', { index: 0 }); ev('message_delta', { delta: { stop_reason: 'end_turn' }, usage: { output_tokens: 1 } }); ev('message_stop', {}); r.end(); }); }).listen(0, '127.0.0.1'); await new Promise(r => s.once('listening', r));
  process.env.ANTHROPIC_API_KEY = 't'; process.env.ANTHROPIC_BASE_URL = `http://127.0.0.1:${s.address().port}`; let p;
  try {
    p = await analyse({ details: 'fizz', photos: [fs.readFileSync(path.join(ROOT, 'reels/products/four-atoms-sugar-support/front.png')).toString('base64'), Buffer.from('not a picture').toString('base64')] });
    assert.equal(p.photo, 0); const b = brief(p.id, { photo: 0, problem: 'Lunch ke baad kursi', claims: [0, 1], answers: ['Sab'] }); assert.deepEqual(b.product.claims, ['jaldi ghulta hai']); assert.doesNotMatch(b.prompt.split('CLAIMS')[1], /sugar theek/); assert.match(b.prompt, /Kiske liye\? -> Sab/); assert.equal(imageType(fs.readFileSync(productImage(b.product.image))), 'image/png');
  } finally { s.close(); if (p) fs.rmSync(path.join(PRODUCTS, p.id), { recursive: true }); }
  await assert.rejects(analyse({ link: 'http://127.0.0.1/x' }), /link did not open/);
});
