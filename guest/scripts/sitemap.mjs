/**
 * Writes dist/sitemap.xml after `vite build`: static sections + every published festival, place,
 * nature trip, experience and quest from the public API (demo records skipped).
 * Never fails the build — if the API is unreachable only the static sections are written.
 *   SITE_URL     default https://visitca-trip.uz
 *   SITEMAP_API  default https://visitca-nam-back-production.up.railway.app/api/v1
 */
import { writeFileSync, existsSync } from 'node:fs';

const SITE = (process.env.SITE_URL || 'https://visitca-trip.uz').replace(/\/$/, '');
const API = (process.env.SITEMAP_API || 'https://visitca-nam-back-production.up.railway.app/api/v1').replace(/\/$/, '');
const STATIC = [
  ['/', 'daily', '1.0'],
  ['/festivals', 'daily', '0.9'],
  ['/map', 'weekly', '0.8'],
  ['/quests', 'weekly', '0.8'],
  ['/nature', 'weekly', '0.7'],
  ['/experiences', 'weekly', '0.7'],
  ['/next', 'weekly', '0.5'],
];
const PATH = { festival: 'festivals', experience: 'experiences', nature: 'nature', quest: 'quests', place: 'places' };

async function get(path) {
  const res = await fetch(`${API}${path}`, { signal: AbortSignal.timeout(10_000), headers: { accept: 'application/json' } });
  if (!res.ok) throw new Error(`${path} → ${res.status}`);
  return res.json();
}

async function all(path, type) {
  const out = [];
  let cursor = '';
  for (let page = 0; page < 40; page += 1) {
    const sep = path.includes('?') ? '&' : '?';
    const r = await get(`${path}${sep}limit=50${cursor ? `&cursor=${encodeURIComponent(cursor)}` : ''}`);
    out.push(...(r.items || []).map((x) => ({ ...x, type: x.type || type })));
    if (!r.nextCursor) break;
    cursor = r.nextCursor;
  }
  return out;
}

const esc = (s) => s.replace(/&/g, '&amp;').replace(/</g, '&lt;');
const entry = (loc, changefreq, priority, lastmod) => `  <url><loc>${esc(SITE + loc)}</loc>${lastmod ? `<lastmod>${lastmod.slice(0, 10)}</lastmod>` : ''}<changefreq>${changefreq}</changefreq><priority>${priority}</priority></url>`;

const urls = STATIC.map(([p, c, pr]) => entry(p, c, pr));
const seen = new Set(STATIC.map(([p]) => p));
const sources = [['/catalog', null], ['/experiences', 'experience'], ['/quests', 'quest']];
for (const [path, type] of sources) {
  try {
    for (const x of await all(path, type)) {
      if (x.isDemo || !PATH[x.type]) continue;
      const key = x.type === 'quest' ? x.id : x.slug || x.id;
      const loc = `/${PATH[x.type]}/${encodeURIComponent(key)}`;
      if (seen.has(loc)) continue;
      seen.add(loc);
      urls.push(entry(loc, x.type === 'festival' ? 'daily' : 'weekly', x.type === 'festival' ? '0.9' : '0.7', x.updatedAt));
    }
  } catch (e) {
    console.warn(`[sitemap] ${path} skipped: ${e.message}`);
  }
}

if (!existsSync('dist')) throw new Error('[sitemap] run after vite build');
writeFileSync('dist/sitemap.xml', `<?xml version="1.0" encoding="UTF-8"?>\n<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">\n${urls.join('\n')}\n</urlset>\n`);
console.log(`[sitemap] ${urls.length} URLs → dist/sitemap.xml`);
