// Everything that can be proven wrong about a reel without drawing it.
import { ACTIONS, SITS, PLACES, CAST, THINGS, ORGANS } from '../engine/things.js';
import { VISUAL_KINDS } from '../engine/world.js';
import { OVER_KINDS } from '../engine/overlay.js';
import { BUDDIES, MOODS } from '../engine/buddy.js';
import { EMOTES } from '../engine/emote.js';
import { SFX } from './sound.mjs';
import { productImage, config } from './paths.mjs';

export const VOCAB = { visual: VISUAL_KINDS, over: OVER_KINDS, act: ACTIONS, place: PLACES, who: Object.keys(CAST), things: Object.keys(THINGS), organs: Object.keys(ORGANS), buddies: BUDDIES, moods: MOODS, emotes: EMOTES, sfx: SFX };
const FLOW = ['muscles', 'liver', 'brain', 'kidneys'], FOCUS = ['full', 'torso', 'head', 'belly', 'heart', 'legs'], TONES = ['good', 'bad', 'cool'];
// Promises and advice a health page must never give, in Hinglish and Hindi
const NEVER = [
  [/\b(guarantee[d]?|gaurantee|100 ?% (safe|theek|result|ilaaj)|pakka (ilaaj|result)|jad se (khatam|theek)|hamesha ke liye (theek|khatam)|miracle|chamatkar\w*|cure[sd]?)\b/i, 'promises a cure or a sure result'],
  [/\b(dawa\w*|medicine|insulin|goli|tablet)\b[^.?!]{0,24}\b(band kar|chhod|mat lo|ki zaroorat nahi|bina doctor)/i, 'tells people to stop a medicine'],
  [/\b\d+ ?(mg|mcg|iu|ml dawa)\b/i, 'gives a dose'],
  [/\b(\d+ (din|hafte|week)\w* (mein|me) \d+ ?kg|crash diet)\b/i, 'promises fast weight loss'],
  [/\b(mota|moti|motu|fatty)\b(?! ?liver)/i, 'shames a body'],
  [/(गारंटी|जड़ से (ख़त्म|खत्म)|चमत्कार|दवा\S* (बंद कर|छोड़ दो))/, 'promises a cure or tells people to stop a medicine'],
];
const RISK = /diabet|insulin|blood pressure|\bbp\b|heart|dil ki|kidney|gurde|thyroid|pregnan|garbh|asthma|cholesterol|fasting|upwas/i;
// what may not be said next to a product, also not by its place in the story
const PROMISE = /\b(sugar|diabetes|bp|blood pressure|cholesterol|wazan|weight|motapa|thyroid|kabz|constipation|dard|bimari|neend|thakan)\b[^.?!]{0,28}\b(theek|control|kam ho|kam kar|ghat\w*|khatam|normal|gayab|chali|door|reverse)/i;
const bare = s => String(s ?? '').replace(/\*/g, '');

export function problems(r) {
  const bad = [], no = (c, m) => c && bad.push(m), str = v => typeof v === 'string' && v.trim();
  if (!r || typeof r !== 'object' || !Array.isArray(r.scenes)) return ['the reel has no scenes'];
  for (const k of ['topic', 'key_idea', 'end_title']) no(!str(r[k]), k + ' is missing');
  no(bare(r.end_title).length > 44, 'end_title is over 40 characters');
  for (const k of ['hook', 'value', 'question', 'hashtags']) no(!str(r.post?.[k]), `post.${k} is missing`);
  no(!Array.isArray(r.sources) || !r.sources.length, 'sources is empty'); no(!Array.isArray(r.facts) || !r.facts.length, 'facts is empty');
  const S = Array.isArray(r.sources) ? r.sources : [], ids = S.map(s => s?.id);
  S.forEach((s, i) => { no(!str(s?.id) || !str(s?.title) || !str(s?.publisher) || !s?.year, `source ${i + 1}: needs id, title, publisher and year`); no(!/^https:\/\/[\w.-]+\.\w+\//.test(s?.url || ''), `source ${i + 1}: needs a full https address`); });
  (Array.isArray(r.facts) ? r.facts : []).forEach((f, i) => { no(!str(f?.claim), `fact ${i + 1}: claim is missing`); no(!f?.sources?.length || f.sources.some(x => !ids.includes(x)), `fact ${i + 1}: must name sources from the list`); });
  no(r.scenes.length < 4 || r.scenes.length > 10, 'a reel has 4 to 10 scenes');
  let words = 0;
  r.scenes.forEach((s, i) => {
    const at = `scene ${i + 1}: `, n = s?.lines?.length || 0, v = s?.visual, o = s?.over, idx = (x, what) => no(x !== undefined && !(Number.isInteger(x) && x >= 0 && x < n), at + `${what} "at" must be a line from 0 to ${n - 1}`), says = c => no(c?.says !== undefined && (!Array.isArray(c.says) || c.says.some(x => !(Number.isInteger(x) && x >= 0 && x < n))), at + `says is a list of lines from 0 to ${n - 1}`), mood = (c, list) => { no(c.act !== undefined && !list.includes(c.act), at + 'act must be one of ' + list.join(', ')); no(c.emote !== undefined && !EMOTES.includes(c.emote), at + 'emote must be one of ' + EMOTES.join(', ')); }, tone = t => no(t !== undefined && !TONES.includes(t), at + 'tone must be ' + TONES.join(', '));
    if (!n) return bad.push(at + 'has no lines'); no(bare(s.title).length > 34, at + 'title is over 32 characters'); no(n > 4, at + 'more than 4 lines'); no(bare(s.source).length > 48, at + 'source is over 44 characters'); if (s.tag) { no(!str(s.tag.text) || s.tag.text.length > 22, at + 'tag text has at most 22 characters'); tone(s.tag.tone); }
    for (const l of s.lines) {
      if (!str(l?.say) || !str(l?.cap)) { bad.push(at + 'a line needs say and cap'); continue; }
      no(/[A-Za-z0-9%₹$=+]/.test(l.say), at + `say must be Devanagari words only: "${l.say}"`); no(!/[\u0900-\u097f]/.test(l.say), at + `say must be Devanagari: "${l.say}"`); no(/[\u0900-\u097f]/.test(l.cap), at + `cap must be Roman letters: "${l.cap}"`); no(l.cap.length > 100, at + `cap is over 90 characters: "${l.cap}"`); no(l.cap.split(' ').some(w => w.length > 20), at + 'a word in cap is too long');
      const a = l.say.trim().split(/\s+/).length, b = l.cap.trim().split(/\s+/).length; words += a; no(Math.abs(a - b) > Math.max(3, a * .4), at + `say and cap must be the same words in the same order: "${l.cap}"`);
      no(l.sfx !== undefined && !SFX.includes(l.sfx), at + 'sfx must be one of ' + SFX.join(', ')); no(l.by !== undefined && l.by !== 'second', at + 'by can only be "second"'); no(l.pause !== undefined && !(l.pause >= 0 && l.pause <= 1.5), at + 'pause must be 0 to 0.8');
    }
    if (!VISUAL_KINDS.includes(v?.kind)) bad.push(at + 'visual.kind must be one of ' + VISUAL_KINDS.join(', '));
    else if (v.kind === 'person') { no(!CAST[v.who], at + 'who must be one of ' + Object.keys(CAST).join(', ')); no(!ACTIONS.includes(v.act), at + 'act must be one of ' + ACTIONS.join(', ')); no(!PLACES.includes(v.place), at + 'place must be one of ' + PLACES.join(', ')); no(v.act === 'sleep' && v.place !== 'bedroom', at + 'sleep needs the bedroom'); no(v.thing !== undefined && !THINGS[v.thing], at + 'unknown thing ' + v.thing); mood(v, ACTIONS); if (v.then) { mood(v.then, ACTIONS); idx(v.then.at, 'then'); const seat = a => SITS.includes(a) ? 'sit' : ['sleep', 'walk', 'run'].includes(a) ? a : 'stand'; no(seat(v.act) !== seat(v.then.act), at + 'then.act must keep the person sitting, or standing'); } }
    else if (v.kind === 'people') { const K = v.cast, seat = a => SITS.includes(a) ? 'sit' : ['sleep', 'walk', 'run'].includes(a) ? a : 'stand'; no(!Array.isArray(K) || K.length < 2 || K.length > 3, at + 'people needs a cast of 2 or 3'); no(!PLACES.includes(v.place), at + 'place must be one of ' + PLACES.join(', ')); for (const c of Array.isArray(K) ? K : []) { no(!CAST[c?.who], at + 'who must be one of ' + Object.keys(CAST).join(', ')); mood(c || {}, ACTIONS); idx(c?.at, 'cast'); says(c); no((c?.name || '').length > 14, at + 'a name has at most 12 characters'); no(SITS.includes(c?.act) && !['sofa', 'dining', 'office'].includes(v.place), at + `${c?.act} needs a seat: sofa, dining or office`); no(c?.act === 'sleep' && v.place !== 'bedroom', at + 'sleep needs the bedroom'); if (c?.then) { mood(c.then, ACTIONS); idx(c.then.at, 'then'); no(seat(c.act) !== seat(c.then.act), at + 'then.act must keep the person sitting, or standing'); } } no(['dining', 'office'].includes(v.place) && (Array.isArray(K) ? K : []).filter(c => SITS.includes(c?.act)).length > 1, at + 'only one chair here: one person sits, the others stand'); }
    else if (v.kind === 'buddy') { const K = v.cast; no(!Array.isArray(K) || !K.length || K.length > 2, at + 'buddy needs a cast of 1 or 2'); no(v.place !== undefined && !PLACES.includes(v.place), at + 'place must be one of ' + PLACES.join(', ')); no(v.flow !== undefined && !['waste', 'sugar', 'water'].includes(v.flow), at + 'flow must be waste, sugar or water'); for (const c of Array.isArray(K) ? K : []) { no(!BUDDIES.includes(c?.who), at + `unknown character "${c?.who}": use ${BUDDIES.join(', ')}`); mood(c || {}, MOODS); idx(c?.at, 'cast'); says(c); no((c?.name || '').length > 14, at + 'a name has at most 12 characters'); if (c?.then) { mood(c.then, MOODS); idx(c.then.at, 'then'); } } }
    else if (v.kind === 'body') { const O = v.organs || []; no(!Array.isArray(O) || O.some(x => !ORGANS[x] && x !== 'muscles'), at + 'organs must be from ' + Object.keys(ORGANS).join(', ')); no(v.focus !== undefined && !FOCUS.includes(v.focus), at + 'focus must be one of ' + FOCUS.join(', ')); no(v.flow && !FLOW.includes(v.flow.to), at + 'flow.to must be one of ' + FLOW.join(', ')); no((v.labels || []).length > 3, at + 'at most 3 labels'); for (const l of v.labels || []) { no(!(O.includes(l.organ) || (l.organ === 'muscles' && v.muscles)), at + `label ${l.organ}: the organ is not in organs`); no(!str(l.text) || l.text.length > 12, at + 'a label has 1 to 10 characters'); idx(l.at, 'label'); tone(l.tone); } idx(v.flow?.at, 'flow'); Object.values(v.organsAt || {}).forEach(x => idx(x, 'organsAt')); idx(v.musclesAt, 'muscles'); }
    else if (v.kind === 'food') { const I = v.items; no(!Array.isArray(I) || !I.length || I.length > 4, at + 'food needs 1 to 4 items'); for (const q of Array.isArray(I) ? I : []) { no(!THINGS[q?.name], at + `unknown thing "${q?.name}": use ${Object.keys(THINGS).join(', ')}`); no((q?.label || '').length > (I.length > 1 ? 16 : 30), at + 'label is too long'); no((q?.sub || '').length > 22, at + 'sub is over 22 characters'); idx(q?.at, 'item'); tone(q?.tone); no(q?.n !== undefined && !(q.n >= 1 && q.n <= 30), at + 'n must be 1 to 30'); } }
    else if (v.kind === 'product') { no(!['hero', 'fizz'].includes(v.act), at + 'act must be hero or fizz'); no(v.act === 'fizz' && r.product && !r.product.fizzy, at + 'fizz is only for something that dissolves in water'); no(v.color !== undefined && !/^#[\da-f]{6}$/i.test(v.color), at + 'color must be like #b98be0'); no((v.chips || []).length > 4 || (v.act === 'fizz' && v.chips?.length), at + 'at most 4 chips, none with fizz'); for (const c of v.chips || []) { no(!str(c?.text) || c.text.length > 16, at + 'a chip has at most 16 characters'); idx(c?.at, 'chip'); tone(c?.tone); } idx(v.at, 'fizz'); }
    else if (v.kind === 'studio') no((v.items || []).some(x => !THINGS[x?.name ?? x]), at + 'studio: unknown thing');
    else if (v.kind === 'vessel') { no([v.from, v.to].some(x => x !== undefined && !(x >= 0 && x <= 1)), at + 'from and to must be 0 to 1'); idx(v.at, 'vessel'); } else idx(v.at, 'muscle');
    if (o) {
      if (!OVER_KINDS.includes(o.kind)) bad.push(at + 'over.kind must be one of ' + OVER_KINDS.join(', '));
      else { idx(o.at, 'over'); tone(o.tone);
        if (o.kind === 'list') { no(!(o.items?.length >= 2 && o.items.length <= 3), at + 'a list has 2 or 3 points'); for (const q of o.items || []) { no(!str(q?.text) || bare(q.text).length > 42, at + 'a point has at most 38 characters'); idx(q?.at, 'point'); tone(q?.tone); no((q?.mark || '').length > 2, at + 'mark is one or two characters'); } no(!!o.items?.some((q, k) => q.at === undefined && k >= n), at + 'a list needs a line for every point, or "at"'); }
        if (o.kind === 'curve') { no(!(o.series?.length >= 1 && o.series.length <= 2), at + 'a curve has 1 or 2 series'); for (const q of o.series || []) { no(!(q?.peak >= .2 && q.peak <= 1), at + 'peak must be 0.3 to 1'); no(!str(q?.label) || q.label.length > 18, at + 'series label has at most 18 characters'); idx(q?.at, 'series'); tone(q?.tone); } no(!!o.series?.some((q, k) => q.at === undefined && k >= n), at + 'a curve needs a line for every series, or "at"'); }
        if (o.kind === 'stat') { no(!str(String(o.value ?? '')) || String(o.value).length > 10, at + 'stat needs a value of at most 10 characters'); no(!str(o.label) || bare(o.label).length > 80, at + 'stat needs a label of at most 80 characters'); no(!str(s.source), at + 'a number on screen needs source'); }
        if (o.kind === 'timer') no(o.value === undefined || String(o.value).length > 4, at + 'timer needs a short value'); if (o.kind === 'stamp') no(!str(o.text) || o.text.length > 12, at + 'stamp text has at most 12 characters'); if (o.kind === 'meter') no((o.label || '').length > 22, at + 'meter label is over 22 characters');
        no(['list', 'curve', 'stat'].includes(o.kind) && (v?.labels?.length || v?.chips?.length || v?.items?.some?.(q => q?.label) || v?.cast?.some?.(q => q?.name)), at + `with a ${o.kind}, leave the labels in the picture out`); no(o.kind === 'stamp' && v?.kind === 'food' && v.items?.length > 2, at + 'a stamp needs a picture with 1 or 2 things'); no(o.kind === 'meter' && (v?.labels?.length || v?.chips?.length || v?.items?.length), at + 'a meter needs a picture without labels'); }
    }
    no(/\d ?%|\blakh\b|\bcrore\b/i.test(s.lines.map(l => l?.cap).join(' ')) && !str(s.source), at + 'a number from a study or guideline needs source');
  });
  const shows = s => s?.visual?.kind === 'product' || s?.visual?.product === true;
  if (r.product) {
    const p = r.product, where = r.scenes.flatMap((s, i) => shows(s) ? [i] : []), said = r.scenes.flatMap(s => shows(s) ? (s.lines || []).map(l => l?.cap || '') : []);
    no(!str(p.name), 'product.name is missing'); no(!productImage(p.image), 'the picture of the product is missing');
    no(!where.length, 'the product is never shown: use the product visual, or "product": true in a person scene'); no(where[0] < 2, 'the product comes too early: first the problem, at least 2 scenes'); no(where.length > 3, 'the product is in more than 3 scenes: it is one part of the story');
    no(r.scenes[0]?.tag?.tone !== 'bad' && r.scenes[1]?.tag?.tone !== 'bad', 'highlight the problem: scene 1 or 2 needs "tag" with tone bad'); no(!r.scenes.some(s => !shows(s) && s?.tag?.tone === 'good'), 'show at least one free habit that helps, without the product, with "tag" tone good');
    const promise = said.find(c => PROMISE.test(c) && !(p.claims || []).some(k => k.toLowerCase().includes(c.match(PROMISE)[0].toLowerCase()))); no(promise, `"${promise}" promises an effect that is not in the proven claims`);
    if (['supplement', 'food'].includes(p.kind)) no(p.kind === 'supplement' && !/(dawa|dawai|medicine) nahi/i.test(r.scenes.flatMap(s => s.lines || []).map(l => l?.cap).join(' ')), 'one line must say that it is no medicine ("ye dawa nahi hai")');
  } else no(r.scenes.some(shows), 'there is no product in this reel');
  no(words > 125, `${words} spoken words is too long: at most 100 is the aim, 125 the limit`);
  const text = JSON.stringify([r.scenes, r.post, r.end_title]).replace(/\*/g, ''); for (const [re, why] of NEVER) { const m = text.match(re); if (m) bad.push(`"${m[0]}" ${why}`); }
  const caps = r.scenes.flatMap(s => (s?.lines || []).map(l => l?.cap || '')).join(' '); no(RISK.test(text) && !/doctor/i.test(caps), 'the topic touches an illness or medicine: one line must say who should ask a doctor');
  return bad;
}
const EMPTY = /^#(viral\w*|fyp\w*|foryou\w*|trending\w*|explore\w*|instagood|reels?|insta\w*|follow\w*|like\w*)$|cure|ilaaj|treatment|guarantee/i, plain = s => bare(s).toLowerCase().replace(/[^a-z0-9]+/g, ' ').trim();
/** The Instagram caption: short, findable, and Instagram's limit of 5 hashtags. */
export function postProblems(r) {
  const p = r?.post ?? {}, bad = [], no = (c, m) => c && bad.push(m), T = k => typeof p[k] === 'string' ? p[k].trim() : '', all = ['hook', 'value', 'question'].map(T).join(' ');
  for (const [k, max] of [['hook', 60], ['value', 110], ['question', 60]]) { no(!T(k), `post.${k} is missing`); no([...T(k)].length > max, `post.${k} has ${[...T(k)].length} characters, at most ${max}`); } no(/[\u0900-\u097f]/.test(all), 'the caption uses Roman letters');
  const tags = T('hashtags').split(/\s+/).filter(Boolean); no(tags.length < 3 || tags.length > 5, 'post.hashtags: 3 to 5 hashtags'); no(new Set(tags.map(t => t.toLowerCase())).size < tags.length, 'post.hashtags: one stands there twice'); for (const t of tags) { no(!/^#[a-z0-9_]{3,30}$/i.test(t), `"${t}" is no hashtag`); no(EMPTY.test(t), `"${t}" says nothing about the topic or promises a cure`); }
  const K = (Array.isArray(p.keywords) ? p.keywords : []).map(plain).filter(Boolean), has = (s, k) => ` ${plain(s)} `.includes(` ${k} `), reel = (r?.scenes ?? []).flatMap(s => [s?.title, ...(s?.lines ?? []).map(l => l?.cap)]); no(K.length < 2 || K.length > 4 || K.some(k => k.split(' ').length > 4), 'post.keywords: 2 to 4 phrases of 1 to 4 words'); no(K.length && !K.some(k => has(T('hook') + ' ' + T('value'), k)), 'one of post.keywords must stand word for word in post.hook or post.value'); no(K.length && !K.some(k => reel.some(s => has(s, k))), 'one of post.keywords must stand word for word in a title or cap of the reel');
  if (r?.product) { no(all.toLowerCase().includes(String(r.product.name).toLowerCase()), 'leave the product out of the caption, its line is added by the program'); const m = all.match(PROMISE); no(m, `"${m?.[0]}" sounds like a promise for the product`); }
  return bad;
}
/** The way reels are told now. Only new scripts must follow it, older reels stay as they are. */
export function style(r) {
  const bad = [], no = (c, m) => c && bad.push(m), S = Array.isArray(r?.scenes) ? r.scenes : [], c = config(), names = c.voices.map(v => v.name);
  no(!c.looks[r?.auto?.look], 'auto.look must be one of ' + Object.keys(c.looks).join(', ')); no(!names.includes(r?.auto?.voice), 'auto.voice must be one of ' + names.join(', ')); no(S.some(s => s?.lines?.some(l => l?.by)) && (!names.includes(r?.auto?.second) || r.auto.second === r.auto.voice), 'auto.second must be another voice than auto.voice');
  bad.push(...postProblems(r)); no((S[0]?.lines?.[0]?.cap ?? '').trim().split(/\s+/).length > 10, 'the first line decides who stays: at most 10 words');
  const who = new Set(S.flatMap(s => s?.visual?.cast?.map(c => c.who) ?? [s?.visual?.who]).filter(Boolean)); no(who.size < 2, 'use at least 2 different characters in the reel'); no(S.filter(s => ['people', 'person', 'buddy'].includes(s?.visual?.kind)).length < Math.ceil(S.length / 2), 'at least half of the scenes need characters');
  if (r?.product) { const at = S.flatMap((s, i) => s?.visual?.kind === 'product' || s?.visual?.product === true ? [i] : []), p = S[at[0]], w = (p?.lines ?? []).map(l => l.cap).join(' ').trim().split(/\s+/).length;
    no(at.length !== 1, 'the product is shown in exactly one scene'); no(p && (p.lines.length !== 1 || w > 6), 'the product scene lasts 1 to 2 seconds: one line of at most 6 words'); no(at.length === 1 && S.length - 1 - at[0] < 2, 'the story must go on after the product: at least 2 more scenes'); const short = r.product.name.toLowerCase().split(' ')[0], n = S.filter((s, i) => i !== at[0] && s.lines?.some(l => l?.cap?.toLowerCase().includes(r.product.name.toLowerCase()))).length; no(n > 0, `say the name of the product only in its own scene (${short}...)`); }
  return bad;
}
/** Web addresses must come from the search the writer really did, not from memory. */
export const madeUpSources = (reel, seen) => { const norm = u => u.replace(/^https?:\/\/(www\.)?/, '').replace(/[#?].*$/, '').replace(/\/$/, '').toLowerCase(), known = new Set([...seen].map(norm)); return (reel?.sources || []).filter(s => s?.url && !known.has(norm(s.url))).map(s => `source ${s.id}: ${s.url} was not found in your searches: open it or use one you did find`); };
