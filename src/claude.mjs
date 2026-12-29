import Anthropic from '@anthropic-ai/sdk';
const MODEL = process.env.CLAUDE_MODEL || 'claude-opus-5-6';
const client = () => { try { return new Anthropic(); } catch { throw new Error('Claude is not connected: ANTHROPIC_API_KEY is not set. See README.'); } };
export async function send(body) {
  const msg = await client().beta.messages.stream({ model: MODEL, max_tokens: 64000, output_config: { effort: 'high' }, cache_control: { type: 'ephemeral' }, betas: ['server-side-fallback-2026-07-01'], fallbacks: 'default', ...body }).finalMessage();
  if (msg.stop_reason === 'refusal') throw new Error('Claude declined this topic. Try another wording or another topic.');
  if (msg.stop_reason === 'max_tokens') throw new Error('The answer was cut off. Please try again.');
  return msg;
}
