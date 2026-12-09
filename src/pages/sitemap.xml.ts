import type { APIRoute } from 'astro';
import { getCollection } from 'astro:content';
import { isPublishable } from '../lib/publication.ts';

import { SITE_ORIGIN, canonicalUrl } from '../config/site.ts';
import { STATIC_ROUTES } from '../lib/routes.ts';

/**
 * Hand-written sitemap.
 *
 * Only canonical, indexable, absolute URLs on the production origin — no drafts,
 * no utility routes, no query strings. `lastmod` uses the article's own date
 * rather than a build clock, so an unchanged site produces an identical sitemap.
 */
export const GET: APIRoute = async () => {
  const articles = (await getCollection('articles', ({ data }) => isPublishable(data))).sort(
    (a, b) => (a.data.pubDate < b.data.pubDate ? 1 : a.data.pubDate > b.data.pubDate ? -1 : 0),
  );

  const entries: { loc: string; lastmod?: string; changefreq: string; priority: string }[] = [
    ...STATIC_ROUTES.map((route) => ({
      loc: canonicalUrl(route.path),
      changefreq: route.changefreq,
      priority: route.priority.toFixed(1),
      ...(route.path === '/ledger/' && articles[0]?.data.pubDate
        ? { lastmod: articles[0].data.pubDate }
        : {}),
    })),
    ...articles.map((article) => ({
      loc: canonicalUrl(`/ledger/${article.id}/`),
      lastmod: article.data.updatedDate ?? article.data.pubDate,
      changefreq: 'yearly',
      priority: '0.6',
    })),
  ];

  const body = `<?xml version="1.0" encoding="UTF-8"?>
<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">
${entries
  .map(
    (entry) => `  <url>
    <loc>${entry.loc}</loc>${entry.lastmod ? `\n    <lastmod>${entry.lastmod}</lastmod>` : ''}
    <changefreq>${entry.changefreq}</changefreq>
    <priority>${entry.priority}</priority>
  </url>`,
  )
  .join('\n')}
</urlset>
`;

  if (!SITE_ORIGIN.startsWith('https://')) {
    throw new Error('Sitemap origin must be https');
  }

  return new Response(body, {
    headers: { 'Content-Type': 'application/xml; charset=utf-8' },
  });
};
