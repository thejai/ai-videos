// Publishing a reel with the Instagram API: prepare -> upload the file -> wait -> publish. The token is never logged or shown.
const graph = () => `${process.env.META_GRAPH_URL || 'https://graph.facebook.com'}/${process.env.META_GRAPH_VERSION || 'v27.0'}`, upload = () => `${process.env.META_UPLOAD_URL || 'https://rupload.facebook.com'}/ig-api-upload/${process.env.META_GRAPH_VERSION || 'v27.0'}`;
/** final: trying again cannot help. answered: Instagram did reply, so nothing was posted. */
export class IgError extends Error { constructor(m, o = {}) { super(m); this.final = !!o.final; this.answered = !!o.answered; } }
async function call(step, url, token, init = {}) {
  let r; try { r = await fetch(url, { signal: AbortSignal.timeout(180000), ...init, headers: { Authorization: `Bearer ${token}`, ...init.headers } }); } catch { throw new IgError(`${step}: Instagram could not be reached`); }
  const j = await r.json().catch(() => null); if (r.ok && j && !j.error) return j; const e = j?.error ?? {}, m = `${step}: ${String(e.error_user_msg || e.message || 'HTTP ' + r.status).slice(0, 300)}`;
  if (e.code === 190) throw new IgError(`The Instagram login has expired. Connect it again in Settings. (${m})`, { final: true, answered: true });
  if (e.code === 10 || (e.code >= 200 && e.code < 300)) throw new IgError(`Instagram gave no permission to post. The token needs instagram_content_publish. (${m})`, { final: true, answered: true });
  throw new IgError(m, { answered: r.status < 500 && !!e.message });
}
const form = o => ({ method: 'POST', body: new URLSearchParams(o) });
export const account = (user, token) => call('Reading the account', `${graph()}/${user}?fields=username`, token).then(j => j.username);
export async function publish({ user, token }, mp4, caption, onSending, wait = 5000) {
  const { id } = await call('Preparing the post', `${graph()}/${user}/media`, token, form({ media_type: 'REELS', upload_type: 'resumable', caption, share_to_feed: 'true' })); if (!id) throw new IgError('Preparing the post: Instagram sent no answer');
  await call('Uploading the video', `${upload()}/${id}`, token, { method: 'POST', headers: { Authorization: `OAuth ${token}`, offset: '0', file_size: String(mp4.length) }, body: mp4 });
  for (let n = 0; ; n++) { const s = await call('Checking the upload', `${graph()}/${id}?fields=status_code,status`, token); if (s.status_code === 'FINISHED') break; if (['ERROR', 'EXPIRED'].includes(s.status_code)) throw new IgError(`Instagram refused the video: ${String(s.status ?? '').slice(0, 200)}`); if (n > 120) throw new IgError('Instagram is still working on the video after 10 minutes'); await new Promise(r => setTimeout(r, wait)); }
  onSending(); const p = await call('Publishing', `${graph()}/${user}/media_publish`, token, form({ creation_id: id }));
  return p.id ? { link: await call('Reading the link', `${graph()}/${p.id}?fields=permalink`, token).then(j => j.permalink ?? null, () => null) } : { link: null };
}
/** The post of a publish call whose answer never arrived. */
export async function findPost({ user, token }, caption, since) { const j = await call('Finding the post', `${graph()}/${user}/media?fields=id,caption,timestamp,permalink&limit=10`, token), same = s => String(s ?? '').replace(/\s+/g, ' ').trim().slice(0, 80); return (j.data ?? []).find(m => Date.parse(m.timestamp) > since - 60000 && same(m.caption) === same(caption)) ?? null; }
