import test from 'node:test';
import assert from 'node:assert/strict';
import { problems, style, madeUpSources } from '../src/check.mjs';
import { captionWords, cutTake, SR } from '../src/voice.mjs';
import { loadReel } from '../src/paths.mjs';
const reel = () => loadReel('khaane-ke-baad-walk'), has = (r, re) => assert.match(problems(r).join('\n'), re);

test('the sample reels are fine', () => { for (const s of ['papa-ki-thakaan', 'detox-juice-aur-liver', 'khaane-ke-baad-walk', 'fruit-ya-juice']) assert.deepEqual(problems(loadReel(s)), []); });
test('dangerous words are refused', () => {
  for (const [cap, re] of [['Isse diabetes jad se khatam hoga', /cure/], ['Insulin lena band karo', /stop a medicine/], ['Roz 500 mg lo', /dose/], ['7 din mein 5 kg kam', /weight loss/]]) { const r = reel(); r.scenes[1].lines[0].cap = cap; has(r, re); }
});
test('claims need sources, risky topics need a doctor line', () => {
  let r = reel(); r.facts[0].sources = ['blog']; has(r, /must name sources/);
  r = reel(); delete r.scenes[6].source; has(r, /needs source/);
  r = reel(); r.scenes.pop(); has(r, /ask a doctor/);
  assert.equal(madeUpSources(reel(), ['https://pubmed.ncbi.nlm.nih.gov/27747394']).length, 3);
});
test('wrong names and broken shapes give a message, not a crash', () => {
  let r = reel(); r.scenes[0].visual.act = 'dance'; has(r, /act must be/); r = reel(); r.scenes[1].visual.organs = ['spleen']; has(r, /organs must be/); r = loadReel('detox-juice-aur-liver'); r.scenes[0].visual.cast[0].who = 'pizza'; r.scenes[1].visual.cast[0].act = 'fly'; r.scenes[5].visual.then.act = 'run'; for (const re of [/unknown character/, /act must be/, /keep the person sitting/]) has(r, re);
  for (const x of [null, {}, { scenes: [{}] }, { scenes: [{ lines: [{}], visual: { kind: 'food' }, over: { kind: 'list' } }], facts: 'x', sources: 'y' }]) assert.ok(problems(x).length);
});
test('caption words follow the real words', () => {
  const w = [{ a: 0, b: .4 }, { a: .5, b: 1 }]; assert.deepEqual(captionWords('ek do', w, 10).map(x => x.a), [10, 10.5]); const c = captionWords('ek do teen char', w, 0); assert.equal(c.at(-1).b, 1); assert.ok(c.every((x, i) => !i || x.a >= c[i - 1].a));
});
test('one ElevenLabs take is cut into lines with word times', () => {
  // two lines of tone with silence between; one letter is 0.1 s
  const lines = ['aa bb', 'cc dd'], text = lines.join(' '), x = new Float32Array(text.length * .1 * SR); const al = { characters: [...text], character_start_times_seconds: [], character_end_times_seconds: [] };
  [...text].forEach((c, i) => { al.character_start_times_seconds.push(i * .1); al.character_end_times_seconds.push((i + 1) * .1); if (c !== ' ') for (let k = Math.round(i * .1 * SR); k < (i + 1) * .1 * SR; k++) x[k] = .3 * Math.sin(k * .06); });
  const r = cutTake(x, al, lines); assert.equal(r.length, 2); for (const c of r) { assert.ok(Math.abs(c.pcm.length / SR - .55) < .09, 'length ' + c.pcm.length / SR); assert.ok(Math.abs(c.words[1].a - c.words[0].a - .3) < .02); }
});
test('new product stories show the product once, briefly, and go on', () => {
  const r = () => loadReel('papa-ki-thakaan'), bad = (x, re) => assert.match(style(x).join('\n'), re); assert.deepEqual(style(r()), []); assert.deepEqual(problems(r()), []); assert.deepEqual(style(loadReel('detox-juice-aur-liver')), []);
  let x = r(); x.scenes[7].visual = { kind: 'product', act: 'hero' }; bad(x, /exactly one scene/); x = r(); x.scenes[4].lines[0].cap = 'Saath mein ye Sugar Support roz piyo sab log'; bad(x, /1 to 2 seconds/); x = r(); x.scenes.splice(5, 2); bad(x, /story must go on/); x = r(); x.scenes[7].lines[0].cap = 'Sugar Support ke saath!'; bad(x, /only in its own scene/);
  x = r(); x.auto.second = x.auto.voice; bad(x, /another voice/); x = r(); x.scenes[0].visual.cast[0].says = [9]; assert.match(problems(x).join(), /says is a list/); x = r(); x.scenes[2].visual.cast[1].act = 'eat'; assert.match(problems(x).join(), /only one chair/);
});
