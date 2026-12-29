const $ = s => document.querySelector(s), el = (t, p = {}, ...c) => { const e = Object.assign(document.createElement(t), p); e.append(...c.filter(x => x != null)); return e; };
let S, cur, look, P, busy = null, filter = 'all'; const STATUS = { draft: 'Draft', ready: 'Ready', posted: 'Posted' };
async function api(u, b) { const r = await fetch(u, b ? { method: 'POST', headers: { 'content-type': 'application/json' }, body: JSON.stringify(b) } : {}); const j = await r.json().catch(() => ({ error: 'Server ne jawab nahi diya' })); if (r.status === 401 && u !== '/api/login') { $('#app').hidden = true; $('#login').hidden = false; } if (!r.ok) throw Error(j.error); return j; }
const safe = (where, f) => async e => { e?.preventDefault?.(); where.textContent = ''; try { await f(e); } catch (x) { where.textContent = x.message; where.scrollIntoView({ block: 'nearest' }); } };
const go = h => { if (location.hash === h) route(); else location.hash = h; };

// ---- jobs: one at a time, the bar stays on every page
async function follow(j, then) {
  busy = j.id; lock(); $('#job').hidden = false; let lost = 0;
  try { for (;;) { $('#job span').textContent = `${j.about || ''}: ${j.note || ''}`; if (j.progress) $('#job progress').value = j.progress; else $('#job progress').removeAttribute('value'); if (j.state === 'done') break; if (j.state === 'failed') throw Error(j.error); await new Promise(r => setTimeout(r, 1200)); try { j = await api('/api/job?id=' + j.id); lost = 0; } catch (e) { if (++lost > 4 || /Job nahi mila|login/.test(e.message)) throw e; } } }
  finally { busy = null; $('#job').hidden = true; await load().catch(() => {}); }
  await then?.(j.result);
}
const lock = () => { for (const b of ['#write', '#more', '#make', '#draw', '#save', '#read', '#pwrite', '#remove']) $(b).disabled = !!busy || (['#write', '#more', '#read', '#pwrite'].includes(b) && !S?.keys.claude); };

// ---- pages
const poster = r => r.videos[0] ? el('video', { src: r.videos[0].url + '#t=2', preload: 'metadata', muted: true, playsInline: true }) : r.sheet ? el('img', { src: r.sheet, alt: '', loading: 'lazy' }) : 'Preview nahi bana';
const card = r => el('a', { href: '#reel/' + r.slug }, el('div', { className: 'pic' }, poster(r)), el('div', { className: 'txt' }, el('b', { textContent: r.topic }), el('div', { className: 'row' }, el('span', { className: 'tag ' + r.status, textContent: STATUS[r.status] }), r.product ? el('span', { className: 'tag look', textContent: r.product }) : null, el('span', { className: 'muted', textContent: r.videos.length ? r.videos.length + ' video' : 'Script' }))));
const none = (t, h, a) => el('p', { className: 'muted' }, t + ' ', el('a', { href: h, textContent: a }));
const showIdeas = list => $('#ideas').replaceChildren(...list.map(i => el('button', { onclick() { $('#topic').value = i.topic; $('#topic').focus(); } }, i.topic, el('small', { textContent: i.why || i.category }))));
const JOB = { ideas: 'Ideas', write: 'Script', product: 'Product', preview: 'Preview', render: 'Video' }, STATE = { waiting: 'line mein', running: 'chal raha hai', done: 'ho gaya', failed: 'nahi hua' };
function paint() {
  const miss = [!S.keys.claude && 'Claude (script ke liye)', !S.keys.voice && 'ElevenLabs (voice ke liye)'].filter(Boolean); $('#keywarn').hidden = !miss.length; $('#keywarn').replaceChildren(`Key baaki hai: ${miss.join(' aur ')}. `, el('a', { href: '#settings', textContent: 'Settings mein daalo' }));
  $('#out').hidden = !S.password; $('#novoice').hidden = !!S.keys.voice; if (!$('#ideas').children.length) showIdeas(S.ideas);
  const n = f => S.reels.filter(f).length; $('#nums').replaceChildren(...[[S.reels.length, 'reels'], [S.reels.reduce((a, r) => a + r.videos.length, 0), 'videos'], [n(r => r.status === 'ready'), 'ready'], [n(r => r.status === 'posted'), 'posted'], [S.products.length, 'products']].map(([a, b]) => el('div', {}, el('b', { textContent: a }), b)));
  $('#recent').replaceChildren(...S.reels.slice(0, 4).map(card)); if (!S.reels.length) $('#recent').append(none('Abhi koi reel nahi hai.', '#new', 'Pehli reel banao'));
  $('#jobsh').hidden = $('#jobs').hidden = !S.jobs.length; $('#jobs').replaceChildren(...S.jobs.map(j => { const at = j.result?.slug; return el('div', {}, at ? el('a', { href: '#reel/' + at, textContent: j.about }) : j.about, el('small', { textContent: `${JOB[j.kind]}: ${STATE[j.state]}, ${new Date(j.at).toLocaleString('en-IN', { dateStyle: 'medium', timeStyle: 'short' })}` }), j.error ? el('small', { className: 'err', textContent: j.error }) : null); }));
  $('#filter').replaceChildren(...[['all', 'Sab'], ...Object.entries(STATUS)].map(([k, t]) => { const b = el('button', { textContent: t, onclick() { filter = k; paintReels(); } }); b.dataset.k = k; return b; })); paintReels();
  $('#plist').replaceChildren(...S.products.map(p => el('div', {}, el('div', { className: 'pic' }, el('img', { className: 'fit', src: p.image, alt: '', loading: 'lazy' })), el('div', { className: 'txt' }, el('b', { textContent: p.name }), el('span', { className: 'muted', textContent: p.summary }), el('div', { className: 'row' }, el('a', { className: 'btn', href: '#product/' + p.id, textContent: 'Reel banao' }), el('button', { className: 'del', textContent: 'Delete', async onclick() { if (!confirm(`"${p.name}" delete karna hai?`)) return; try { await api('/api/product/delete', { id: p.id }); await load(); } catch (e) { alert(e.message); } } })))))); if (!S.products.length) $('#plist').append(none('Jo product link se padha jaayega, woh yahan save rahega.', '#product', 'Link paste karo'));
  lock();
}
function paintReels() { const q = $('#find').value.toLowerCase(), list = S.reels.filter(r => (filter === 'all' || r.status === filter) && `${r.topic} ${r.product || ''}`.toLowerCase().includes(q)); for (const b of $('#filter').children) b.setAttribute('aria-pressed', b.dataset.k === filter); $('#reels').replaceChildren(...list.map(card)); if (!list.length) $('#reels').append(el('p', { className: 'muted', textContent: 'Yahan koi reel nahi mili.' })); }
$('#find').oninput = paintReels;
async function load() { S = await api('/api/state'); look ??= S.settings.defaultLook; $('#login').hidden = true; $('#app').hidden = false; paint(); }

async function open(slug) {
  const d = await api('/api/reel?slug=' + encodeURIComponent(slug)), r = d.reel; if (cur !== slug) for (const x of ['#err2', '#saved']) $(x).textContent = ''; cur = slug; $('#name').textContent = r.topic; $('#idea').textContent = r.key_idea; $('#post').textContent = d.post; $('#status').value = d.status;
  const w = [...(r.review?.doubts || [])]; if (r.edited) w.push('Script haath se badli gayi hai. Facts dobara dekh lo.'); $('#doubt').hidden = !w.length; $('#doubt').replaceChildren(el('b', { textContent: 'Post karne se pehle dekho:' }), ...w.map(x => el('div', { textContent: x })));
  const pic = () => { const u = d.sheets[look]; $('#sheet').hidden = !u; $('#nosheet').hidden = !!u; if (u) $('#sheet').src = u; for (const b of $('#looks').children) b.setAttribute('aria-pressed', b.dataset.id === look); };
  $('#looks').replaceChildren(...Object.entries(S.looks).map(([id, l]) => { const b = el('button', { onclick() { look = id; pic(); } }, l.name, el('small', { textContent: l.about })); b.dataset.id = id; return b; })); pic();
  const v = $('#voice').value; $('#voice').replaceChildren(...S.voices.map(v => el('option', { value: v.id, textContent: v.name }))); $('#voice').value = v && S.voices.some(x => x.id === v) ? v : S.keys.voice ? S.settings.defaultVoice : S.voices.find(v => v.id === 'local') ? 'local' : 'silent';
  $('#vbox').hidden = !d.videos.length; $('#vids').replaceChildren(...d.videos.map(v => el('div', {}, el('video', { src: v.url, controls: true, preload: 'metadata', playsInline: true }), el('div', { className: 'row' }, el('span', { className: 'tag look', textContent: S.looks[v.look].name }), el('a', { href: v.url, download: `${slug}-${v.look}.mp4`, textContent: 'Download' }), el('button', { className: 'del', textContent: 'Delete', async onclick() { if (!confirm('Yeh video delete karna hai?')) return; try { await api('/api/video/delete', { slug, look: v.look }); await load(); await open(slug); } catch (e) { $('#err2').textContent = e.message; } } })))));
  $('#script').replaceChildren(...r.scenes.flatMap((s, i) => [el('h3', { textContent: `${i + 1}. ${(s.title || '').replace(/\*/g, '')}` }), ...s.lines.map((l, k) => { const a = el('textarea', { rows: 2, value: l.cap, ariaLabel: 'Caption' }), b = el('textarea', { rows: 2, value: l.say, ariaLabel: 'Voice' }), x = el('div', { className: 'line' }, a, b); x.dataset.s = i; x.dataset.l = k; return x; })]));
  $('#facts').replaceChildren(...r.facts.map(f => el('p', {}, f.claim, el('br'), ...f.sources.flatMap(id => { const s = r.sources.find(x => x.id === id); return s ? [el('a', { href: /^https:/.test(s.url) ? s.url : '#', target: '_blank', rel: 'noreferrer', textContent: `${s.publisher} ${s.year}` }), ' '] : []; }))));
}
const here = () => { const [p, id] = location.hash.slice(1).split('/'); return [$(`[data-page="${CSS.escape(p)}"]`) ? p : 'home', id]; };
async function route() {
  let [page, id] = here(); if (page === 'reel') try { await open(id); } catch { return go('#reels'); }
  if (page === 'product' && id && P?.id !== id) try { showProduct(await api('/api/product?id=' + encodeURIComponent(id))); } catch { return go('#products'); }
  if (page === 'settings') paintSettings(); for (const s of document.querySelectorAll('[data-page]')) s.hidden = s.dataset.page !== page; for (const a of document.querySelectorAll('aside a')) a.toggleAttribute('aria-current', false); document.querySelector(`aside a[href="#${page === 'reel' ? 'reels' : page}"]`)?.setAttribute('aria-current', 'page'); scrollTo(0, 0);
}
addEventListener('hashchange', () => S && route());

// ---- making
$('#write').onclick = safe($('#err'), async () => follow(await api('/api/write', { topic: $('#topic').value, notes: $('#notes').value }), r => { $('#topic').value = $('#notes').value = ''; go('#reel/' + r.slug); }));
$('#more').onclick = safe($('#err'), async () => follow(await api('/api/ideas', {}), showIdeas));
const opt = (type, name, value, text, sub, on) => el('label', { className: 'opt' }, el('input', { type, name, value, checked: !!on }), el('span', {}, text, sub ? el('small', { textContent: sub }) : null));
function showProduct(p) {
  P = p; $('#pform').hidden = false; $('#pname').textContent = p.name; $('#psum').textContent = p.summary; $('#pother').value = $('#pnotes').value = ''; $('#err4').textContent = '';
  $('#ppics').replaceChildren(...p.images.map((f, i) => el('label', {}, el('input', { type: 'radio', name: 'photo', value: i, checked: i === p.photo, ariaLabel: 'Photo ' + (i + 1) }), el('img', { src: `/product/${p.id}/${f}`, alt: '' }))));
  $('#pprob').replaceChildren(...p.problems.map((x, i) => opt('radio', 'prob', x.title, x.title, x.why, !i)));
  $('#pclaimbox').hidden = !p.claims.length; $('#pclaims').replaceChildren(...p.claims.map((x, i) => { const no = x.risk === 'not allowed', o = opt('checkbox', 'claim', i, x.text, no ? 'Ye bimari ka daava hai, reel mein nahi bol sakte' : `Page par: "${x.quote}"`); o.firstChild.disabled = no; return o; }));
  $('#pqbox').hidden = !p.questions.length; $('#pqs').replaceChildren(...p.questions.map((q, i) => { const box = el('input', { id: 'q' + i }); return el('div', {}, el('label', { htmlFor: 'q' + i, textContent: q.question }), box, el('div', { className: 'chips' }, ...q.options.map(o => el('button', { type: 'button', textContent: o, onclick() { box.value = o; } })))); }));
}
const data = f => new Promise((ok, no) => { const r = new FileReader(); r.onload = () => ok(r.result); r.onerror = no; r.readAsDataURL(f); });
$('#read').onclick = safe($('#err3'), async () => { const fs = [...$('#photos').files].slice(0, 4); if (fs.some(f => f.size > 4e6)) throw Error('Har photo 4 MB se chhoti honi chahiye'); try { await follow(await api('/api/product', { link: $('#link').value, details: $('#details').value, photos: await Promise.all(fs.map(data)) }), p => { showProduct(p); go('#product/' + p.id); $('#pform').scrollIntoView({ block: 'start' }); }); } catch (e) { $('#own').open = true; throw e; } });
$('#pform').onsubmit = safe($('#err4'), async () => { const v = n => [...document.querySelectorAll(`[name=${n}]:checked`)].map(x => x.value); await follow(await api('/api/product/write', { id: P.id, photo: +(v('photo')[0] ?? P.photo), problem: $('#pother').value.trim() || v('prob')[0], claims: v('claim').map(Number), answers: P.questions.map((_, i) => $('#q' + i).value), notes: $('#pnotes').value }), r => go('#reel/' + r.slug)); });

// ---- one reel
const save = () => api('/api/lines', { slug: cur, lines: [...document.querySelectorAll('.line')].map(x => ({ s: +x.dataset.s, l: +x.dataset.l, cap: x.children[0].value, say: x.children[1].value })) });
const back = slug => async () => { const [p, id] = here(); if (p === 'reel' && id === slug) await open(slug); };
$('#save').onclick = safe($('#err2'), async () => { await save(); await load(); await open(cur); $('#saved').textContent = 'Save ho gaya'; setTimeout(() => $('#saved').textContent = '', 2500); });
$('#draw').onclick = safe($('#err2'), async () => { const c = cur; await save(); await follow(await api('/api/preview', { slug: c }), back(c)); });
$('#make').onclick = safe($('#err2'), async () => { const c = cur; await save(); await follow(await api('/api/render', { slug: c, look, voice: $('#voice').value }), back(c)); });
$('#status').onchange = safe($('#err2'), async () => { await api('/api/status', { slug: cur, status: $('#status').value }); await load(); });
$('#remove').onclick = safe($('#err2'), async () => { if (!confirm(`"${$('#name').textContent}" aur uske videos delete karne hain? Yeh wapas nahi aayenge.`)) return; await api('/api/reel/delete', { slug: cur }); await load(); go('#reels'); });
$('#copy').onclick = async () => { await navigator.clipboard.writeText($('#post').textContent); $('#copy').textContent = 'Copy ho gaya'; setTimeout(() => $('#copy').textContent = 'Copy karo', 1500); };

// ---- settings
const voiceRow = v => { const r = el('div', { className: 'voice' }, el('input', { value: v.name, placeholder: 'Naam', ariaLabel: 'Voice ka naam' }), el('input', { value: v.id, placeholder: 'ElevenLabs voice ID', ariaLabel: 'Voice ID' }), el('button', { type: 'button', textContent: 'Hatao', onclick() { r.remove(); } })); return r; };
function paintKeys() { $('#keys').replaceChildren(...[['claude', 'Claude API key', 'script, fact check, product samajhna'], ['voice', 'ElevenLabs API key', 'voice']].map(([k, name, what]) => { const from = S.keys[k], box = el('input', { id: 'k-' + k, type: 'password', autocomplete: 'off', placeholder: from ? 'Nayi key' : 'Key yahan paste karo' }), err = el('p', { className: 'err', role: 'alert' }); const send = v => safe(err, async () => { await api('/api/keys', { [k]: v() }); await load(); paintKeys(); }); return el('div', {}, el('label', { htmlFor: box.id, textContent: name }), el('p', { className: 'muted', textContent: `Kaam: ${what}. ${from === 'server' ? 'Server par set hai.' : from ? 'Save hai.' : 'Abhi nahi hai.'}` }), ...(from === 'server' ? [] : [box, err, el('p', { className: 'row' }, el('button', { type: 'button', textContent: 'Key save karo', onclick: send(() => { if (!box.value.trim()) throw Error('Pehle key paste karo'); return box.value; }) }), from ? el('button', { type: 'button', className: 'del', textContent: 'Key hatao', onclick: send(() => '') }) : null)])); })); }
function paintSettings() { const s = S.settings; paintKeys(); $('#handle').value = s.handle; $('#disc').value = s.disclaimer; $('#pdisc').value = s.productDisclaimer; $('#dlook').replaceChildren(...Object.entries(S.looks).map(([value, l]) => el('option', { value, textContent: l.name }))); $('#dlook').value = s.defaultLook; $('#svoices').replaceChildren(...s.voices.map(voiceRow)); $('#dvoice').replaceChildren(...s.voices.map(v => el('option', { value: v.id, textContent: v.name }))); $('#dvoice').value = s.defaultVoice; }
$('#addvoice').onclick = () => { const r = voiceRow({ name: '', id: '' }); $('#svoices').append(r); r.firstChild.focus(); };
$('#sform').onsubmit = safe($('#sform .err'), async () => { await api('/api/settings', { handle: $('#handle').value, defaultLook: $('#dlook').value, defaultVoice: $('#dvoice').value, disclaimer: $('#disc').value, productDisclaimer: $('#pdisc').value, voices: [...$('#svoices').children].map(r => ({ name: r.children[0].value, id: r.children[1].value })) }); await load(); paintSettings(); look = S.settings.defaultLook; const o = $('#sform .ok'); o.textContent = 'Save ho gaya'; setTimeout(() => o.textContent = '', 2500); });

// ---- start
const start = async () => { await load(); await route(); const j = S.jobs.find(j => ['running', 'waiting'].includes(j.state)); if (j && !busy) follow(j, r => r?.slug && back(r.slug)()).catch(() => {}); };
$('#login form').onsubmit = safe($('#login .err'), async () => { await api('/api/login', { password: $('#pw').value }); $('#pw').value = ''; await start(); });
$('#out').onclick = async () => { await api('/api/logout', {}).catch(() => {}); location.reload(); };
start().catch(e => { if ($('#login').hidden) document.body.prepend(el('p', { className: 'err', textContent: e.message })); });
