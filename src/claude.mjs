import Anthropic from '@anthropic-ai/sdk';
import { left, spend, price, claudeCost, tooMuch } from './cost.mjs';
/** write: scripts, captions, fact check. read: searches and reads pages and products, 20 times cheaper. */
export const MODELS = { write: process.env.CLAUDE_MODEL || 'claude-sonnet-5-6', read: process.env.CLAUDE_READ_MODEL || 'claude-haiku-5-5' };
const client = () => { try { return new Anthropic(); } catch { throw new Error('Claude is not connected: ANTHROPIC_API_KEY is not set. See README.'); } };
/** Rough size of a request. Pictures count about 1,600 tokens each. */
const size = body => { let pics = 0; const s = JSON.stringify([body.system, body.tools, body.messages], (k, v) => k === 'data' && typeof v === 'string' && v.length > 5000 && /^[\w+/=]+$/.test(v.slice(0, 200)) ? (pics++, '') : v); return s.length / 3 + pics * 1600; };
export async function send({ job = 'write', ...body }) {
  const model = MODELS[job], [pin, pout] = price(model), web = (body.tools || []).find(t => t.name === 'web_search')?.max_uses || 0, again = body.messages.length > 1 ? .4 : 1.25;   // later rounds read most from the cache
  const want = body.max_tokens ?? 16000, room = left(true) - size(body) * pin * again / 1e6 - web * .01, most = Math.floor(room / pout * 1e6); if (most < 2500) throw tooMuch('The next step');
  const msg = await client().beta.messages.stream({ model, output_config: { effort: 'medium' }, cache_control: { type: 'ephemeral' }, ...(!/haiku/.test(model) && { betas: ['server-side-fallback-2026-07-01'], fallbacks: 'default' }), ...body, max_tokens: Math.min(want, most) }).finalMessage().catch(e => { if (e instanceof Anthropic.AuthenticationError) throw new Error('Claude did not accept the API key. Check it in Settings.'); if (e instanceof Anthropic.RateLimitError) throw new Error('Claude is busy or your limit is reached. Try again in a few minutes.'); throw e; });
  spend(claudeCost(msg));
  if (msg.stop_reason === 'refusal') throw new Error('Claude declined this topic. Try another wording or another topic.');
  if (msg.stop_reason === 'max_tokens') throw most < want ? tooMuch('Finishing this step') : new Error('The answer was cut off. Please try again.');
  return msg;
}
