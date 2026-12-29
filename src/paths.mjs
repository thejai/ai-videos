import path from 'node:path';
import fs from 'node:fs';
export const ROOT = path.resolve(import.meta.dirname, '..');
if (fs.existsSync(path.join(ROOT, '.env'))) process.loadEnvFile(path.join(ROOT, '.env'));
const DATA = process.env.DATA_DIR ? path.resolve(process.env.DATA_DIR) : null;   // a disk that stays, when the page runs on a server
export const OUT = path.join(DATA ?? ROOT, 'out');
export const CACHE = path.join(DATA ?? ROOT, '.cache');
export const DRAFTS = path.join(DATA ?? path.join(ROOT, 'reels'), 'drafts');
export const PRODUCTS = path.join(DATA ?? path.join(ROOT, 'reels'), 'drafts-products');
/** Small files the page writes itself: settings, keys, status of the reels. Never in git. */
const own = name => path.join(DATA ?? path.join(ROOT, 'data'), name + '.json');
export const readOwn = name => { try { return JSON.parse(fs.readFileSync(own(name), 'utf8')); } catch (e) { if (e.code === 'ENOENT') return {}; throw e; } };
export function writeOwn(name, x) { const f = own(name); fs.mkdirSync(path.dirname(f), { recursive: true }); fs.writeFileSync(f + '.tmp', JSON.stringify(x, null, 1), { mode: 0o600 }); fs.renameSync(f + '.tmp', f); }
/** Keys: a variable of the server wins, else what was saved on the settings page. */
export const KEYS = { claude: 'ANTHROPIC_API_KEY', voice: 'ELEVENLABS_API_KEY' };
export const keyFrom = Object.fromEntries(Object.entries(KEYS).map(([k, v]) => [k, process.env[v] ? 'server' : null]));
export function useSavedKeys() { const s = readOwn('keys'); for (const [k, v] of Object.entries(KEYS)) if (keyFrom[k] !== 'server') { if (s[k]) { process.env[v] = s[k]; keyFrom[k] = 'saved'; } else { delete process.env[v]; keyFrom[k] = null; } } }
useSavedKeys();
export const config = () => ({ ...JSON.parse(fs.readFileSync(path.join(ROOT, 'config.json'), 'utf8')), ...readOwn('settings') });
export const LOOKS = Object.keys(config().looks);
const SLUG = /^[a-z0-9][a-z0-9-]{0,60}$/;
export function reelFile(slug) {
  if (!SLUG.test(slug)) throw new Error('Bad reel name: ' + slug);
  return [path.join(DRAFTS, slug + '.json'), path.join(ROOT, 'reels', slug + '.json')].find(f => fs.existsSync(f)) ?? (() => { throw new Error('No reel called ' + slug); })();
}
export function productDir(id) { if (!SLUG.test(id)) throw new Error('Bad product name'); return [path.join(PRODUCTS, id), path.join(ROOT, 'reels/products', id)].find(d => fs.existsSync(d)) ?? (() => { throw new Error('No product called ' + id); })(); }
/** "product/picture.png" -> the file, or null. */
export function productImage(ref) { const m = /^([a-z0-9-]+)\/([a-z0-9-]+\.png)$/.exec(ref || ''); if (!m) return null; try { const f = path.join(productDir(m[1]), m[2]); return fs.existsSync(f) ? f : null; } catch { return null; } }
export const loadReel = slug => JSON.parse(fs.readFileSync(reelFile(slug), 'utf8'));
export const listProducts = () => fs.existsSync(PRODUCTS) ? fs.readdirSync(PRODUCTS).filter(d => SLUG.test(d) && fs.existsSync(path.join(PRODUCTS, d, 'product.json'))) : [];
export const listReels = () => [DRAFTS, path.join(ROOT, 'reels')].flatMap(d => fs.existsSync(d) ? fs.readdirSync(d).filter(f => f.endsWith('.json')).map(f => ({ slug: f.slice(0, -5), at: fs.statSync(path.join(d, f)).mtimeMs })) : []).filter((r, i, a) => a.findIndex(x => x.slug === r.slug) === i).sort((a, b) => b.at - a.at);
