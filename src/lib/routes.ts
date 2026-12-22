/**
 * The published route table.
 *
 * Sitemap and internal link checking both read this list, so a route can never
 * be reachable but unlisted, or listed but 404. Utility routes (`/404/`) are
 * deliberately excluded: they must never be indexed.
 */
export interface StaticRoute {
  path: string;
  changefreq: 'daily' | 'weekly' | 'monthly' | 'yearly';
  priority: number;
}

export const STATIC_ROUTES: readonly StaticRoute[] = [
  { path: '/', changefreq: 'weekly', priority: 1 },
  { path: '/ledger/', changefreq: 'weekly', priority: 0.9 },
  { path: '/case-for-acceleration/', changefreq: 'monthly', priority: 0.9 },
  { path: '/dossier/', changefreq: 'weekly', priority: 0.9 },
  { path: '/evidence-library/', changefreq: 'weekly', priority: 0.8 },
  { path: '/legislation-tracker/', changefreq: 'weekly', priority: 0.8 },
  { path: '/civic-response/', changefreq: 'weekly', priority: 0.8 },
  { path: '/follow-the-money/', changefreq: 'weekly', priority: 0.8 },
  { path: '/influence-map/', changefreq: 'weekly', priority: 0.8 },
  { path: '/research-freedom/', changefreq: 'weekly', priority: 0.7 },
  { path: '/regulatory-analysis/', changefreq: 'weekly', priority: 0.7 },
  { path: '/regulatory-framework/', changefreq: 'monthly', priority: 0.7 },
  { path: '/briefings/', changefreq: 'weekly', priority: 0.7 },
  { path: '/about/', changefreq: 'monthly', priority: 0.6 },
  { path: '/methodology/', changefreq: 'monthly', priority: 0.6 },
  { path: '/corrections/', changefreq: 'monthly', priority: 0.5 },
  { path: '/funding/', changefreq: 'monthly', priority: 0.5 },
];

/** Routes that exist but must never appear in the sitemap or carry analytics. */
export const UTILITY_ROUTES: readonly string[] = ['/404/'];
