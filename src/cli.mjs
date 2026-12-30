import { config, loadReel, listReels, LOOKS } from './paths.mjs';
import { preview, render } from './render.mjs';
import { problems } from './check.mjs';
const [cmd, name, look = config().defaultLook, voice] = process.argv.slice(2), HELP = `npm run reel -- list
npm run reel -- write "topic"                 research and write a new reel (needs a Claude key)
npm run reel -- preview <reel>                draw it in all looks
npm run reel -- make <reel> [look] [voice] [--60]    looks: ${LOOKS.join(', ')}
voice: a name from config.json, an ElevenLabs voice id, "silent" or "local"`;
const voiceId = v => { const V = config().voices; if (!v) return V[0].id; return ['silent', 'local'].includes(v) ? v : V.find(x => x.name.toLowerCase() === v.toLowerCase())?.id ?? (/^[A-Za-z0-9]{15,40}$/.test(v) ? v : (() => { throw new Error('No voice called ' + v); })()); };
const checked = n => { const r = loadReel(n), bad = problems(r); if (bad.length) throw new Error('Problems in the reel:\n- ' + bad.join('\n- ')); return r; };
try {
  if (cmd === 'list') listReels().forEach(r => console.log(r.slug));
  else if (cmd === 'write' && name) { const { write } = await import('./writer.mjs'); const { metered, rupees, VOICE_RESERVE } = await import('./cost.mjs'); await metered(0, VOICE_RESERVE, async m => { console.log('Saved:', await write(name, '', x => console.log(x)), `about ₹${rupees(m.usd).toFixed(1)}`); }); }
  else if (cmd === 'preview' && name) { const r = await preview(name, checked(name), LOOKS, console.log); console.log(`${r.seconds.toFixed(0)} seconds`, Object.values(r.sheets).join('\n')); if (r.problems.length) throw new Error('Layout problems:\n- ' + r.problems.join('\n- ')); }
  else if (cmd === 'make' && name) { if (!LOOKS.includes(look)) throw new Error('Looks: ' + LOOKS.join(', ')); let p = -1; const r = await render(name, checked(name), look, voiceId(voice), x => { const q = Math.floor(x * 10); if (q > p) { p = q; console.log(`${q * 10}%`); } }, process.argv.includes('--60') ? 60 : 30); console.log(r.mp4, `${r.seconds.toFixed(1)} s`); }
  else console.log(HELP);
} catch (e) { console.error(e.message); process.exitCode = 1; }
