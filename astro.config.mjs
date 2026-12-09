// @ts-check
import { defineConfig } from 'astro/config';

/**
 * The Open Frontier — static configuration.
 *
 * Phase 0 decisions (see ARCHITECTURE.md):
 *  - `output: 'static'` — every route is pre-rendered. No adapter, no runtime.
 *  - `trailingSlash: 'always'` — one canonical shape per route, so sitemap,
 *    canonical links and internal hrefs can never disagree.
 *  - `build.format: 'directory'` — `/about/index.html`, matching the trailing
 *    slash canonical and working on any static host.
 *  - `prefetch` disabled — no client-side routing, no speculative JavaScript.
 *  - No third-party integrations. Sitemap, robots and RSS are hand-written
 *    endpoints so their output is directly reviewable in this repository.
 */
export default defineConfig({
  site: 'https://theopenfrontier.org',
  output: 'static',
  trailingSlash: 'always',
  build: {
    format: 'directory',
    inlineStylesheets: 'auto',
  },
  prefetch: false,
  devToolbar: { enabled: false },
  compressHTML: true,
  vite: {
    build: {
      // A single small stylesheet; assets stay inspectable.
      assetsInlineLimit: 2048,
    },
  },
});
