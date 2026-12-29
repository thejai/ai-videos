import path from 'node:path';
import fs from 'node:fs';
export const ROOT = path.resolve(import.meta.dirname, '..');
export const OUT = path.join(ROOT, 'out');
export const CACHE = path.join(ROOT, '.cache');
export const DRAFTS = path.join(ROOT, 'reels', 'drafts');
if (fs.existsSync(path.join(ROOT, '.env'))) process.loadEnvFile(path.join(ROOT, '.env'));
export const config = () => JSON.parse(fs.readFileSync(path.join(ROOT, 'config.json'), 'utf8'));
export const LOOKS = Object.keys(config().looks);
const SLUG = /^[a-z0-9][a-z0-9-]{0,60}$/;
export function reelFile(slug) {
  if (!SLUG.test(slug)) throw new Error('Bad reel name: ' + slug);
  return [path.join(DRAFTS, slug + '.json'), path.join(ROOT, 'reels', slug + '.json')].find(f => fs.existsSync(f)) ?? (() => { throw new Error('No reel called ' + slug); })();
}
export const loadReel = slug => JSON.parse(fs.readFileSync(reelFile(slug), 'utf8'));
export const listReels = () => [DRAFTS, path.join(ROOT, 'reels')].flatMap(d => fs.existsSync(d) ? fs.readdirSync(d).filter(f => f.endsWith('.json')).map(f => ({ slug: f.slice(0, -5), at: fs.statSync(path.join(d, f)).mtimeMs })) : []).filter((r, i, a) => a.findIndex(x => x.slug === r.slug) === i).sort((a, b) => b.at - a.at);
