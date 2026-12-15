// Read-only, exact-revision verification after an authorized release.
import assert from 'node:assert/strict';
import { pathToFileURL } from 'node:url';
import sharp from 'sharp';
import { chromium } from '@playwright/test';
import {
  SITE_ORIGIN,
  SOCIAL_IMAGE_HEIGHT,
  SOCIAL_IMAGE_VERSION,
  SOCIAL_IMAGE_WIDTH,
} from '../../src/config/site.ts';
import { StoryKey } from '../../src/schemas/editorial-handoff.ts';

/** Canonical social-card URL including the configured cache-busting version. */
export function expectedSocialImageUrl(
  slug,
  { site = SITE_ORIGIN, version = SOCIAL_IMAGE_VERSION } = {},
) {
  return `${site}/social/og-${slug}.png?v=${version}`;
}

/** Verify Open Graph and X card image tags match the canonical versioned URL. */
export function assertSocialImageMeta({
  ogImage,
  twitterImage,
  slug,
  site = SITE_ORIGIN,
  version = SOCIAL_IMAGE_VERSION,
}) {
  const expected = expectedSocialImageUrl(slug, { site, version });
  assert.equal(ogImage, expected, `og:image mismatch: expected ${expected}, got ${ogImage}`);
  assert.equal(
    twitterImage,
    expected,
    `twitter:image mismatch: expected ${expected}, got ${twitterImage}`,
  );
  return expected;
}

/**
 * Fetch and verify both the social-card metadata tags and the underlying 1200x630
 * PNG asset at the exact versioned URL.
 */
export async function verifySocialImageAsset({
  ogImage,
  twitterImage,
  slug,
  site = SITE_ORIGIN,
  version = SOCIAL_IMAGE_VERSION,
  fetchImpl = fetch,
}) {
  const img = assertSocialImageMeta({ ogImage, twitterImage, slug, site, version });
  const res = await fetchImpl(img, {
    redirect: 'error',
    signal: globalThis.AbortSignal.timeout(20000),
  });
  assert.equal(res.status, 200, 'HTTP ' + img);
  const contentType = res.headers.get('content-type') ?? '';
  assert.ok(
    contentType.startsWith('image/png'),
    `Expected image/png on ${img}, got ${contentType}`,
  );
  const info = await sharp(Buffer.from(await res.arrayBuffer())).metadata();
  assert.deepEqual(
    [info.width, info.height],
    [SOCIAL_IMAGE_WIDTH, SOCIAL_IMAGE_HEIGHT],
    `Unexpected social card dimensions on ${img}`,
  );
  return { img, width: info.width, height: info.height, contentType };
}

async function main() {
  const slug = StoryKey.parse(process.argv[2]);
  const sha = process.argv[3];
  assert.match(sha, /^[a-f0-9]{40}$/);
  const site = SITE_ORIGIN;
  const canonical = site + '/ledger/' + slug + '/';
  async function get(url) {
    const res = await fetch(url, {
      redirect: 'error',
      signal: globalThis.AbortSignal.timeout(20000),
    });
    assert.equal(res.status, 200, 'HTTP ' + url);
    return res;
  }
  assert.equal(
    (await (await get(site + '/version.json')).json()).commit,
    sha,
    'Deployed revision',
  );
  const browser = await chromium.launch();
  try {
    const page = await browser.newPage();
    const response = await page.goto(canonical);
    assert.equal(response?.status(), 200);
    assert.equal(page.url(), canonical);
    assert.equal(await page.locator('link[rel="canonical"]').getAttribute('href'), canonical);
    const meta = (key) =>
      page
        .locator('meta[property="' + key + '"],meta[name="' + key + '"]')
        .getAttribute('content');
    assert.equal(await meta('og:url'), canonical);
    assert.equal(await meta('twitter:card'), 'summary_large_image');
    for (const key of [
      'og:title',
      'og:description',
      'og:image:alt',
      'twitter:title',
      'twitter:description',
      'twitter:image:alt',
    ])
      assert.ok(await meta(key), key);
    const { img } = await verifySocialImageAsset({
      ogImage: await meta('og:image'),
      twitterImage: await meta('twitter:image'),
      slug,
      site,
      version: SOCIAL_IMAGE_VERSION,
    });
    for (const [file, selector] of [
      ['rss.xml', 'item > link'],
      ['sitemap.xml', 'url > loc'],
    ]) {
      const xml = await (await get(site + '/' + file)).text();
      const found = await page.evaluate(
        ({ xml, selector, canonical }) => {
          const doc = new window.DOMParser().parseFromString(xml, 'application/xml');
          return Array.from(doc.querySelectorAll(selector)).some(
            (el) => el.textContent === canonical,
          );
        },
        { xml, selector, canonical },
      );
      assert.ok(found, file);
    }
    console.log(
      JSON.stringify({ canonical, commit: sha, rss: true, sitemap: true, socialImage: img }),
    );
  } finally {
    await browser.close();
  }
}

if (process.argv[1] && import.meta.url === pathToFileURL(process.argv[1]).href) {
  await main();
}
