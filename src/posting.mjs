// Daily posting: which reel goes out when. A reel is only ever posted if the owner put it into the plan (or pressed "Post now").
import fs from 'node:fs';
import path from 'node:path';
import { OUT, config, loadReel, readOwn, writeOwn } from './paths.mjs';
import { postText, complete } from './render.mjs';
import { publish, findPost, IgError } from './instagram.mjs';

const IST = 5.5 * 36e5, MIN = 6e4;
export const settings = () => ({ times: ['19:00'], auto: false, ...readOwn('posting') });
export const meta = () => readOwn('meta');
export function setMeta(slug, x) { const m = meta(); m[slug] = { ...m[slug], ...x }; for (const k in m[slug]) if (m[slug][k] === undefined) delete m[slug][k]; writeOwn('meta', m); }
export const video = (slug, look) => path.join(OUT, slug, `${slug}-${look}.mp4`);
export const fromIst = s => /^\d{4}-\d\d-\d\dT\d\d:\d\d$/.test(s) ? Date.parse(s + ':00Z') - IST : NaN;
/** The next posting time that no other reel has taken. */
export function nextSlot(times, taken, now = Date.now()) { const used = new Set(taken); for (let d = 0; d < 400; d++) { const day = new Date(now + IST + d * 864e5).toISOString().slice(0, 10); for (const t of [...times].sort()) { const at = fromIst(`${day}T${t}`); if (at > now + 5 * MIN && !used.has(at)) return at; } } return null; }
export const taken = but => Object.entries(meta()).flatMap(([k, m]) => k !== but && m.plan && m.status !== 'posted' ? [m.plan.at] : []);
/** Instagram allows 2,200 characters: a long caption keeps short sources instead of full ones. */
export function caption(reel) { const full = postText(reel).trim(); if (full.length <= 2200) return full; const short = [reel.series && `Day ${reel.series.day}: ${reel.series.name}`, reel.post.hook, reel.post.value, reel.post.question, complete(reel).end.disclaimer, 'Sources: ' + reel.sources.map(s => `${s.publisher} ${s.year}`).join(', '), config().handle, reel.post.hashtags].filter(Boolean).join('\n\n'); return short.slice(0, 2200); }

const busy = new Set(); export const posting = slug => busy.has(slug);
const done = (slug, link) => setMeta(slug, { status: 'posted', postedAt: Date.now(), plan: undefined, post: { state: 'posted', link } });
export async function post(slug, look, wait) {
  const ig = readOwn('instagram'); if (!ig.token) throw new Error('Instagram is not connected'); if (busy.has(slug)) throw new Error('This reel is being posted right now'); if (meta()[slug]?.status === 'posted') throw new Error('This reel is already posted');
  const file = video(slug, look); if (!fs.existsSync(file)) throw new Error('This video does not exist any more'); busy.add(slug); const text = caption(loadReel(slug)), old = meta()[slug]?.post, tries = (old?.state === 'failed' ? old.tries || 0 : 0) + 1, since = Date.now(); let sent = false; setMeta(slug, { post: { state: 'posting', tries, since } });
  try { const { link } = await publish(ig, fs.readFileSync(file), text, () => { sent = true; setMeta(slug, { post: { state: 'sending', tries, since } }); }, wait); done(slug, link); }
  catch (e) {
    // no answer to the last step: look whether the post is there before anyone tries again, so that nothing is posted twice
    if (sent && !e.answered) { const hit = await findPost(ig, text, since).catch(() => null); if (hit) done(slug, hit.permalink ?? null); else setMeta(slug, { post: { state: 'unsure', error: 'Instagram did not answer the last step. Look at your page: if the reel is there press "Mark posted", if not press "Post now".' } }); }
    else setMeta(slug, { post: { state: 'failed', tries: e instanceof IgError && e.final ? 9 : tries, error: e instanceof IgError ? e.message : 'Posting failed: ' + e.message, at: Date.now() } });
  } finally { busy.delete(slug); }
}
/** Called once a minute. Posts what is due; what is more than 6 hours late waits for the owner. */
export async function tick(now = Date.now(), wait) {
  if (!settings().auto || !readOwn('instagram').token) return; const due = Object.entries(meta()).filter(([k, m]) => m.plan && !m.hidden && m.status !== 'posted' && m.plan.at <= now && !busy.has(k) && !['unsure', 'posting', 'sending'].includes(m.post?.state) && !(m.post?.state === 'failed' && (m.post.tries >= 3 || now - m.post.at < 10 * MIN))).sort((a, b) => a[1].plan.at - b[1].plan.at);
  for (const [slug, m] of due) { if (now - m.plan.at > 360 * MIN) { setMeta(slug, { post: { state: 'failed', tries: 9, error: 'The posting time was missed by more than 6 hours. Choose a new time or press "Post now".', at: now } }); continue; } await post(slug, m.plan.look, wait).catch(e => setMeta(slug, { post: { state: 'failed', tries: 9, error: e.message, at: now } })); }
}
/** After a restart: a post that was cut off is never repeated blindly. */
export function recover() { for (const [slug, m] of Object.entries(meta())) if (m.post?.state === 'posting') setMeta(slug, { post: { state: 'failed', tries: m.post.tries, error: 'The server restarted while posting', at: Date.now() } }); else if (m.post?.state === 'sending') setMeta(slug, { post: { state: 'unsure', error: 'The server restarted in the last step. Look at your page: if the reel is there press "Mark posted", if not press "Post now".' } }); }
