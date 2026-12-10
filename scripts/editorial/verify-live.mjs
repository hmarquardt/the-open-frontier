// Read-only, exact-revision verification after an authorized release.
import assert from 'node:assert/strict';
import sharp from 'sharp';
import { chromium } from '@playwright/test';
import { StoryKey } from '../../src/schemas/editorial-handoff.ts';
const slug = StoryKey.parse(process.argv[2]);
const sha = process.argv[3];
assert.match(sha, /^[a-f0-9]{40}$/);
const site = 'https://theopenfrontier.org';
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
  const img = site + '/social/og-' + slug + '.png';
  assert.equal(await meta('og:image'), img);
  assert.equal(await meta('twitter:image'), img);
  const res = await get(img);
  assert.ok(res.headers.get('content-type')?.startsWith('image/'));
  const info = await sharp(Buffer.from(await res.arrayBuffer())).metadata();
  assert.deepEqual([info.width, info.height], [1200, 630]);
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
