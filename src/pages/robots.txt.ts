import type { APIRoute } from 'astro';

import { SITE_ORIGIN } from '../config/site.ts';

/**
 * robots.txt.
 *
 * Allows the published sections, and blocks nothing that does not exist — an
 * over-long disallow list is a disclosure of internal structure, and this site is
 * public by design. `/api/`, `/admin` and `/preview` are reserved for later
 * phases and listed now so the boundary is explicit before anything is built.
 */
export const GET: APIRoute = () => {
  const body = `# The Open Frontier — ${SITE_ORIGIN}
User-agent: *
Allow: /
Disallow: /api/
Disallow: /admin/
Disallow: /preview/

# No crawl-delay: static HTML, and delaying well-behaved crawlers only hurts
# readers who arrive through search.

Sitemap: ${SITE_ORIGIN}/sitemap.xml
`;

  return new Response(body, {
    headers: { 'Content-Type': 'text/plain; charset=utf-8' },
  });
};
