// What a reel costs, counted while it is made. Every paid call asks here first, so a reel stops before it passes the limit.
import { AsyncLocalStorage } from 'node:async_hooks';
import { config } from './paths.mjs';

const now = new AsyncLocalStorage();
export class BudgetError extends Error {}
export const limit = () => config().maxCost, rupees = usd => usd * config().usdInr;
/** Runs f with a meter. spent: rupees this reel has cost before. reserve: dollars Claude must leave for the voice. */
export const metered = (spent, reserve, f) => { const m = { usd: spent / config().usdInr, reserve, slug: null }; return now.run(m, () => f(m)); };
export const meter = () => now.getStore();
export const left = (keep = false) => { const m = meter(); return m ? limit() / config().usdInr - m.usd - (keep ? m.reserve : 0) : Infinity; };
export const spend = usd => { const m = meter(); if (m) m.usd += usd; };
export const tooMuch = what => new BudgetError(`${what} would take this reel over the limit of ₹${limit()} (used so far: about ₹${Math.ceil(rupees(meter()?.usd ?? 0))}). You can raise the limit in Settings.`);

// dollars for a million tokens: input, output, input read from the cache
const PRICES = [[/haiku-5-5/, .1, .5, .01], [/sonnet-5-6/, 2, 10, .1], [/sonnet-5/, 2, 10, .2], [/opus-5-[56]/, 4, 20, .2], [/./, 10, 50, 1]];
export const price = model => PRICES.find(([re]) => re.test(model)).slice(1);
const one = (model, u) => { const [i, o, r] = price(model), all = (u.input_tokens || 0) + (u.cache_creation_input_tokens || 0) + (u.cache_read_input_tokens || 0), k = /haiku-5-5/.test(model) && all > 1e5 ? 5 : 1; return k * ((u.input_tokens || 0) * i + (u.cache_creation_input_tokens || 0) * i * 1.25 + (u.cache_read_input_tokens || 0) * r + (u.output_tokens || 0) * o) / 1e6; };
export const claudeCost = msg => (msg.usage.iterations?.length ? msg.usage.iterations.reduce((s, u) => s + one(u.model ?? msg.model, u), 0) : one(msg.model, msg.usage)) + (msg.usage.server_tool_use?.web_search_requests || 0) * .01;
/** ElevenLabs, dollars for 1,000 characters. The small model costs half and is used when the good one no longer fits. */
export const SMALL_VOICE = 'eleven_flash_v2_5', VOICE_RESERVE = .08;
export const voiceCost = (chars, model) => chars / 1000 * config().voicePrice * (/flash|turbo/.test(model) ? .5 : 1);
