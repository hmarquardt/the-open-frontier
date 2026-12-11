#!/usr/bin/env node
/**
 * Deterministic static validation of the built site.
 *
 * This is the local equivalent of the portfolio's `web-standard-check`: it reads
 * `dist/` and asserts the requirements a build can actually prove — metadata
 * completeness, canonical shape, sitemap/robots/RSS correctness, internal link
 * resolution, social image dimensions, secret hygiene, heading structure — and
 * prints a machine-readable summary. It deliberately does not claim to check
 * anything it cannot see; contrast, overflow and focus are browser checks.
 *
 * Usage: node scripts/check-build.mjs [--only=links|meta|secrets|images]
 */
import { readFileSync, readdirSync, statSync, existsSync } from 'node:fs';
import { execFileSync } from 'node:child_process';
import { join, relative, sep } from 'node:path';

const DIST = 'dist';
const ORIGIN = 'https://theopenfrontier.org';
const results = [];
const only = (process.argv.find((arg) => arg.startsWith('--only=')) ?? '').split('=')[1] ?? '';

const record = (check, ok, detail) => {
  results.push({ check, ok, detail });
  const status = ok ? 'PASS' : 'FAIL';
  console.log(`[${status}] ${check}${detail ? ` — ${detail}` : ''}`);
};

const shouldRun = (group) => !only || only === group;

const walk = (dir) => {
  const out = [];
  for (const entry of readdirSync(dir)) {
    const full = join(dir, entry);
    if (statSync(full).isDirectory()) out.push(...walk(full));
    else out.push(full);
  }
  return out;
};

if (!existsSync(DIST)) {
  console.error('dist/ not found. Run `npm run build` first.');
  process.exit(1);
}

if (shouldRun('version')) {
  const head = execFileSync('git', ['rev-parse', '--verify', 'HEAD'], {
    encoding: 'utf8',
  }).trim();
  const manifest = JSON.parse(readFileSync(join(DIST, 'version.json'), 'utf8'));
  record(
    'version manifest matches the checkout',
    /^[0-9a-f]{40}$/.test(head) &&
      manifest.commit === head &&
      manifest.short === head.slice(0, 7) &&
      manifest.version === JSON.parse(readFileSync('package.json', 'utf8')).version &&
      Number.isFinite(Date.parse(manifest.built)),
    head,
  );
}
const files = walk(DIST);
const htmlFiles = files.filter((file) => file.endsWith('.html'));
const pageUrl = (file) => {
  const rel = relative(DIST, file).split(sep).join('/');
  if (rel === 'index.html') return '/';
  if (rel.endsWith('/index.html')) return `/${rel.slice(0, -'index.html'.length)}`;
  if (rel === '404.html') return '/404/';
  return `/${rel}`;
};

const metaTag = (html, attr, name) => {
  const re = new RegExp(`<meta[^>]*${attr}="${name}"[^>]*content="([^"]*)"`, 'i');
  const alt = new RegExp(`<meta[^>]*content="([^"]*)"[^>]*${attr}="${name}"`, 'i');
  return html.match(re)?.[1] ?? html.match(alt)?.[1] ?? null;
};

const tagAttr = (html, tag, attr) => {
  const scope = html.match(new RegExp(`<${tag}[^>]*>`, 'i'))?.[0] ?? '';
  return scope.match(new RegExp(`${attr}="([^"]*)"`, 'i'))?.[1] ?? null;
};

// ---------------------------------------------------------------- metadata
if (shouldRun('meta')) {
  const titles = new Map();
  const problems = [];
  const publicPages = [];

  for (const file of htmlFiles) {
    const html = readFileSync(file, 'utf8');
    const url = pageUrl(file);
    const isErrorPage = url === '/404/';
    if (!isErrorPage) publicPages.push({ url, html, file });

    const title = html.match(/<title>([^<]*)<\/title>/)?.[1] ?? '';
    if (!title.trim()) problems.push(`${url}: missing <title>`);
    else titles.set(title, (titles.get(title) ?? 0) + 1);

    if (!/^<!doctype html>/i.test(html.trimStart())) problems.push(`${url}: missing doctype`);
    if (!tagAttr(html, 'html', 'lang')) problems.push(`${url}: missing <html lang>`);
    if (!/<meta[^>]*charset="utf-8"/i.test(html)) problems.push(`${url}: missing charset`);
    if (!metaTag(html, 'name', 'viewport')) problems.push(`${url}: missing viewport`);

    // Exactly one h1, and no skipped heading levels.
    const headings = [...html.matchAll(/<h([1-6])\b/gi)].map((match) => Number(match[1]));
    const h1Count = headings.filter((level) => level === 1).length;
    if (h1Count !== 1) problems.push(`${url}: expected exactly one <h1>, found ${h1Count}`);
    let previous = 0;
    for (const level of headings) {
      if (previous && level > previous + 1) {
        problems.push(`${url}: heading level jumps h${previous} -> h${level}`);
        break;
      }
      previous = level;
    }

    // Inline SVG favicon (data URI, no external request).
    const icon = html.match(/<link[^>]*rel="icon"[^>]*href="([^"]+)"/i)?.[1] ?? '';
    if (!icon.startsWith('data:image/svg+xml,')) {
      problems.push(`${url}: favicon is not an inline SVG data URI`);
    } else {
      const svg = decodeURIComponent(icon.slice('data:image/svg+xml,'.length));
      const decodedBytes = Buffer.byteLength(svg, 'utf8');
      if (!svg.startsWith('<svg')) problems.push(`${url}: favicon data URI is not an <svg>`);
      if (!svg.includes('viewBox="0 0 32 32"'))
        problems.push(`${url}: favicon missing viewBox`);
      if (decodedBytes > 1024) problems.push(`${url}: favicon ${decodedBytes}B exceeds 1024B`);
      if (/<script|<image|xlink:href|@import|url\(http/i.test(svg)) {
        problems.push(`${url}: favicon contains a forbidden element or external reference`);
      }
    }

    const description = metaTag(html, 'name', 'description') ?? '';
    const canonical = html.match(/<link[^>]*rel="canonical"[^>]*href="([^"]+)"/i)?.[1] ?? '';

    if (isErrorPage) {
      const robots = metaTag(html, 'name', 'robots') ?? '';
      if (!robots.includes('noindex')) problems.push(`${url}: 404 page must be noindex`);
      if (/<link\b[^>]*rel="canonical"/i.test(html))
        problems.push(`${url}: 404 page must not declare a canonical URL`);
      if (/analytics\.js/.test(html)) problems.push(`${url}: 404 page must not load analytics`);
      continue;
    }

    if (description.length < 40 || description.length > 320) {
      problems.push(`${url}: meta description is ${description.length} chars (need 40-320)`);
    }
    if (!canonical) problems.push(`${url}: missing canonical`);
    else {
      if (!canonical.startsWith(`${ORIGIN}/`))
        problems.push(`${url}: canonical is not on ${ORIGIN}`);
      if (!canonical.endsWith('/'))
        problems.push(`${url}: canonical does not end with a slash`);
      if (canonical.includes('?')) problems.push(`${url}: canonical contains a query string`);
      const expected = `${ORIGIN}${url}`;
      if (canonical !== expected)
        problems.push(`${url}: canonical ${canonical} != ${expected}`);
    }

    for (const prop of [
      'og:type',
      'og:site_name',
      'og:title',
      'og:description',
      'og:url',
      'og:image',
      'og:image:alt',
    ]) {
      if (!metaTag(html, 'property', prop)) problems.push(`${url}: missing ${prop}`);
    }
    if (metaTag(html, 'property', 'og:image:width') !== '1200') {
      problems.push(`${url}: og:image:width must be 1200`);
    }
    if (metaTag(html, 'property', 'og:image:height') !== '630') {
      problems.push(`${url}: og:image:height must be 630`);
    }
    const ogImage = metaTag(html, 'property', 'og:image') ?? '';
    if (!ogImage.startsWith('https://'))
      problems.push(`${url}: og:image must be absolute https`);

    for (const name of [
      'twitter:card',
      'twitter:title',
      'twitter:description',
      'twitter:image',
      'twitter:image:alt',
    ]) {
      if (!metaTag(html, 'name', name)) problems.push(`${url}: missing ${name}`);
    }
    if (metaTag(html, 'name', 'twitter:card') !== 'summary_large_image') {
      problems.push(`${url}: twitter:card must be summary_large_image`);
    }
    if ((metaTag(html, 'name', 'twitter:image') ?? '') !== ogImage) {
      problems.push(`${url}: twitter:image must equal og:image`);
    }

    const robots = metaTag(html, 'name', 'robots') ?? '';
    if (robots.includes('noindex')) problems.push(`${url}: public page must not be noindex`);
  }

  for (const [title, count] of titles) {
    if (count > 1) problems.push(`duplicate <title> across ${count} pages: ${title}`);
  }

  record(
    'metadata: every page complete',
    problems.length === 0,
    problems.slice(0, 12).join('; '),
  );

  // Appearance and script hygiene: the theme is resolved before the stylesheet
  // loads (no flash of the wrong appearance), and nothing executable is inline
  // (the production CSP is script-src 'self').
  const appearanceProblems = [];
  for (const file of htmlFiles) {
    const html = readFileSync(file, 'utf8');
    const url = pageUrl(file);
    const themeScript = html.search(/<script[^>]*src="\/theme\.js"[^>]*><\/script>/i);
    const firstStylesheet = html.search(/<link[^>]*rel="stylesheet"/i);
    if (themeScript === -1) appearanceProblems.push(`${url}: no theme script`);
    else if (firstStylesheet !== -1 && themeScript > firstStylesheet)
      appearanceProblems.push(`${url}: theme script loads after the stylesheet`);
    const themeColours = [...html.matchAll(/<meta[^>]*name="theme-color"[^>]*>/gi)].length;
    if (themeColours !== 2)
      appearanceProblems.push(`${url}: expected 2 theme-color metas, found ${themeColours}`);
    if (!/<meta[^>]*name="color-scheme"[^>]*content="light dark"/i.test(html))
      appearanceProblems.push(`${url}: missing color-scheme meta`);
    for (const tag of html.matchAll(/<script\b([^>]*)>/gi)) {
      const attributes = tag[1] ?? '';
      if (/\bsrc=/.test(attributes)) continue;
      if (/type="application\/(ld\+)?json"/.test(attributes)) continue;
      appearanceProblems.push(`${url}: inline executable script violates script-src 'self'`);
    }
  }
  record(
    'appearance: theme resolved first, no inline scripts',
    appearanceProblems.length === 0,
    appearanceProblems.slice(0, 6).join('; ') ||
      `${htmlFiles.length} pages, ivory default, CSP-safe scripts`,
  );

  // Analytics must be absent when no public site id is configured.
  const configured = Boolean((process.env.PUBLIC_CFLAB_SITE_ID ?? '').trim());
  const withAnalytics = publicPages.filter((page) => /analytics\.js/.test(page.html));
  if (!configured) {
    record(
      'analytics: absent without a registered site id',
      withAnalytics.length === 0,
      withAnalytics.length === 0
        ? 'no analytics script emitted'
        : `${withAnalytics.length} pages emit analytics without a site id`,
    );
  } else {
    record(
      'analytics: only on indexable pages',
      withAnalytics.length === publicPages.length,
      `${withAnalytics.length}/${publicPages.length} pages`,
    );
  }
}

// ------------------------------------------------------------------- links
if (shouldRun('links')) {
  const broken = [];
  const external = new Set();
  const exists = (pathname) => {
    const clean = pathname.split('#')[0].split('?')[0];
    if (clean === '' || clean === '/') return existsSync(join(DIST, 'index.html'));
    const target = join(DIST, clean);
    if (existsSync(target) && statSync(target).isFile()) return true;
    if (existsSync(join(target, 'index.html'))) return true;
    if (existsSync(`${target}.html`)) return true;
    return false;
  };

  for (const file of htmlFiles) {
    const html = readFileSync(file, 'utf8');
    const url = pageUrl(file);
    for (const match of html.matchAll(/(?:href|src)="([^"]+)"/g)) {
      const href = match[1];
      if (href.startsWith('data:') || href.startsWith('#') || href.startsWith('mailto:'))
        continue;
      if (href.startsWith('tel:')) {
        if (!/^tel:\+[1-9]\d{7,14}$/.test(href))
          broken.push(`${url} -> invalid telephone link ${href}`);
        continue;
      }
      if (href.startsWith('http://') || href.startsWith('https://')) {
        external.add(href);
        continue;
      }
      if (href.startsWith('//')) continue;
      if (!exists(href)) broken.push(`${url} -> ${href}`);
    }
  }

  record(
    'links: every internal link resolves',
    broken.length === 0,
    broken.length === 0
      ? `${htmlFiles.length} pages crawled, ${external.size} absolute URLs`
      : broken.slice(0, 10).join('; '),
  );

  const insecure = [...external].filter((href) => href.startsWith('http://'));
  record(
    'links: no insecure absolute links',
    insecure.length === 0,
    insecure.slice(0, 5).join('; '),
  );
}

// --------------------------------------------------- robots, sitemap, RSS
if (shouldRun('meta')) {
  const robotsPath = join(DIST, 'robots.txt');
  const robots = existsSync(robotsPath) ? readFileSync(robotsPath, 'utf8') : '';
  const robotsOk =
    robots.includes(`Sitemap: ${ORIGIN}/sitemap.xml`) &&
    robots.includes('Disallow: /api/') &&
    /User-agent: \*/.test(robots);
  record(
    'robots.txt: present and correct',
    robotsOk,
    robotsOk ? 'sitemap + disallow rules' : 'missing rules',
  );

  const sitemapPath = join(DIST, 'sitemap.xml');
  const sitemap = existsSync(sitemapPath) ? readFileSync(sitemapPath, 'utf8') : '';
  const locs = [...sitemap.matchAll(/<loc>([^<]+)<\/loc>/g)].map((match) => match[1]);
  const badLocs = locs.filter((loc) => {
    if (!loc.startsWith(`${ORIGIN}/`)) return true;
    if (!loc.endsWith('/')) return true;
    if (loc.includes('/404/')) return true;
    const path = loc.slice(ORIGIN.length);
    return !existsSync(join(DIST, path, 'index.html'));
  });
  const sitemapOk = locs.length > 0 && badLocs.length === 0 && sitemap.includes('<urlset');
  record(
    'sitemap.xml: only live canonical URLs',
    sitemapOk,
    sitemapOk ? `${locs.length} URLs` : `bad: ${badLocs.slice(0, 6).join(', ')}`,
  );

  const rssPath = join(DIST, 'rss.xml');
  const rss = existsSync(rssPath) ? readFileSync(rssPath, 'utf8') : '';
  const rssLinks = [...rss.matchAll(/<link>([^<]+)<\/link>/g)].map((match) => match[1]);
  const rssItems = [...rss.matchAll(/<item>/g)].length;
  const rssBad = rssLinks
    .filter((link) => link !== `${ORIGIN}/rss.xml`)
    .filter((link) => !existsSync(join(DIST, link.replace(ORIGIN, ''), 'index.html')));
  record(
    'rss.xml: valid feed with live links',
    rss.includes('<rss') && rssItems > 0 && rssBad.length === 0,
    `${rssItems} items, ${rssBad.length} unresolved links`,
  );
}

// --------------------------------------------------------- social images
if (shouldRun('images')) {
  const socialDir = join(DIST, 'social');
  const images = existsSync(socialDir)
    ? readdirSync(socialDir).filter((name) => name.endsWith('.png'))
    : [];
  const problems = [];
  for (const name of images) {
    const buffer = readFileSync(join(socialDir, name));
    if (buffer.subarray(0, 8).toString('hex') !== '89504e470d0a1a0a') {
      problems.push(`${name}: not a PNG`);
      continue;
    }
    const width = buffer.readUInt32BE(16);
    const height = buffer.readUInt32BE(20);
    if (width !== 1200 || height !== 630) problems.push(`${name}: ${width}x${height}`);
    if (buffer.length < 10_000) problems.push(`${name}: only ${buffer.length}B, likely blank`);
  }
  record(
    'social images: real 1200x630 PNGs',
    images.length > 0 && problems.length === 0,
    problems.length === 0 ? `${images.length} images verified` : problems.join('; '),
  );

  const referenced = new Set(
    htmlFiles.flatMap((file) =>
      [...readFileSync(file, 'utf8').matchAll(/og:image"[^>]*content="([^"]+)"/g)].map(
        (match) => match[1].replace(ORIGIN, ''),
      ),
    ),
  );
  // Cards keep stable paths and carry a version query so platforms refetch new
  // artwork; existence is checked against the path, not the query.
  const unversioned = [...referenced].filter((path) => !path.includes('?v='));
  const missing = [...referenced]
    .map((path) => path.split(/[?#]/)[0])
    .filter((path) => !existsSync(join(DIST, path)));
  record(
    'social images: every referenced image exists',
    missing.length === 0,
    missing.length === 0 ? `${referenced.size} referenced` : missing.join('; '),
  );
  record(
    'social images: references are versioned for cache refresh',
    unversioned.length === 0,
    unversioned.length === 0 ? `${referenced.size} versioned` : unversioned.join('; '),
  );
}

// ------------------------------------------------------- security headers
if (shouldRun('meta')) {
  const shipped = join(DIST, '_headers');
  const problems = [];
  if (!existsSync(shipped)) problems.push('dist/_headers is missing');
  else {
    const text = readFileSync(shipped, 'utf8');
    const csp = text
      .split('\n')
      .find((line) => line.trim().toLowerCase().startsWith('content-security-policy:'));
    if (!csp) problems.push('no Content-Security-Policy shipped');
    else {
      const script = csp
        .split(';')
        .map((p) => p.trim())
        .find((p) => p.startsWith('script-src'));
      if (!script?.includes("'self'")) problems.push('script-src lost self');
      if (!script?.includes('https://static.cloudflareinsights.com'))
        problems.push('script-src is missing the analytics beacon origin');
      if (/\*/.test(script ?? '')) problems.push('script-src gained a wildcard');
      if (/'unsafe-(inline|eval)'/.test(script ?? ''))
        problems.push('script-src gained unsafe-inline/unsafe-eval');
    }
  }
  // The 404 page must stay analytics-free even though the edge injects the
  // beacon into every HTML response, so it carries its own tightening policy.
  const notFoundPath = join(DIST, '404.html');
  const notFound = existsSync(notFoundPath) ? readFileSync(notFoundPath, 'utf8') : '';
  const notFoundPolicy = notFound.includes(
    '<meta http-equiv="Content-Security-Policy" content="script-src \'self\'">',
  );
  const elsewhere = htmlFiles.filter(
    (file) =>
      !file.endsWith(join(DIST, '404.html')) &&
      readFileSync(file, 'utf8').includes('http-equiv="Content-Security-Policy"'),
  );
  record(
    'security: 404 carries a page-level policy that refuses third-party scripts',
    notFoundPolicy && elsewhere.length === 0,
    notFoundPolicy
      ? elsewhere.length
        ? 'policy leaked to ' + elsewhere[0]
        : 'only on 404'
      : 'missing on 404',
  );

  record(
    'security: edge headers ship the reviewed CSP',
    problems.length === 0,
    problems.join('; ') || 'CSP copied to dist with the single beacon origin',
  );
}

// --------------------------------------------------------------- funding
if (shouldRun('meta')) {
  // The funding policy forbids payment processing, solicitation and pricing in
  // Phase 1. Enforce that on the built page, not just in a document.
  const fundingPath = join(DIST, 'funding', 'index.html');
  const html = existsSync(fundingPath) ? readFileSync(fundingPath, 'utf8').toLowerCase() : '';
  const forbidden = ['stripe', 'paypal', 'braintree', 'ko-fi', 'patreon', 'gofundme', '<form'];
  const hits = forbidden.filter((term) => html.includes(term));
  record(
    'funding: no payment or solicitation infrastructure',
    html.length > 0 && hits.length === 0,
    hits.length === 0 ? 'no processor, form or checkout reference' : hits.join(', '),
  );

  const fundingJson = join(DIST, 'data', 'funding.json');
  const registry = existsSync(fundingJson) ? readFileSync(fundingJson, 'utf8') : '';
  record(
    'funding: registry published as downloadable data',
    registry.includes('"sourceKind"') && registry.includes('independenceTerms'),
    registry.length > 0 ? `${Math.round(registry.length / 1024)}KB` : 'missing',
  );
}

// --------------------------------------------------------------- secrets
if (shouldRun('secrets')) {
  const patterns = [
    [/cfut_[A-Za-z0-9_-]{10,}/, 'Cloudflare API token'],
    [/AKIA[0-9A-Z]{12,}/, 'AWS access key id'],
    [/-----BEGIN [A-Z ]*PRIVATE KEY-----/, 'private key block'],
    [/sk-[A-Za-z0-9]{20,}/, 'provider secret key'],
    [/ghp_[A-Za-z0-9]{20,}/, 'GitHub token'],
    [/CLOUDFLARE_API_TOKEN\s*=/, 'token assignment'],
    [/api[_-]?key\s*[:=]\s*["'][A-Za-z0-9]{16,}/i, 'api key assignment'],
  ];
  const hits = [];
  for (const file of files) {
    if (/\.(png|jpg|jpeg|webp|woff2?|ico)$/i.test(file)) continue;
    const text = readFileSync(file, 'utf8');
    for (const [pattern, label] of patterns) {
      if (pattern.test(text)) hits.push(`${relative(DIST, file)}: ${label}`);
    }
  }
  record(
    'secrets: no credentials in build output',
    hits.length === 0,
    hits.slice(0, 6).join('; '),
  );

  const leaked = files.filter((file) => /(^|\/)\.env($|\.)/.test(relative(DIST, file)));
  record('secrets: no .env files shipped', leaked.length === 0, leaked.join('; '));
}

// --------------------------------------------------------------- summary
const failed = results.filter((result) => !result.ok);
console.log(`\n${results.length - failed.length}/${results.length} checks passed.`);
if (failed.length > 0) {
  console.error(`\n${failed.length} check(s) failed.`);
  process.exit(1);
}
