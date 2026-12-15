import assert from 'node:assert/strict';
import { describe, it } from 'node:test';
import sharp from 'sharp';
import {
  SITE_ORIGIN,
  SOCIAL_IMAGE_HEIGHT,
  SOCIAL_IMAGE_VERSION,
  SOCIAL_IMAGE_WIDTH,
} from '../src/config/site.ts';
import {
  assertSocialImageMeta,
  expectedSocialImageUrl,
  verifySocialImageAsset,
} from '../scripts/editorial/verify-live.mjs';

const SLUG = 'frontier-model-visibility-act-banks-kim';

async function pngBuffer(width = SOCIAL_IMAGE_WIDTH, height = SOCIAL_IMAGE_HEIGHT) {
  return sharp({
    create: {
      width,
      height,
      channels: 4,
      background: { r: 18, g: 17, b: 15, alpha: 1 },
    },
  })
    .png()
    .toBuffer();
}

describe('verify-live social image verification', () => {
  it('accepts exact configured SOCIAL_IMAGE_VERSION, PNG content type and 1200x630 dimensions', async () => {
    const validUrl = expectedSocialImageUrl(SLUG);
    assert.equal(validUrl, `${SITE_ORIGIN}/social/og-${SLUG}.png?v=${SOCIAL_IMAGE_VERSION}`);
    const body = await pngBuffer();
    let requestedUrl = '';
    const result = await verifySocialImageAsset({
      ogImage: validUrl,
      twitterImage: validUrl,
      slug: SLUG,
      fetchImpl: async (url) => {
        requestedUrl = String(url);
        return new Response(new Uint8Array(body), {
          status: 200,
          headers: { 'content-type': 'image/png' },
        });
      },
    });
    assert.equal(requestedUrl, validUrl);
    assert.deepEqual([result.width, result.height], [SOCIAL_IMAGE_WIDTH, SOCIAL_IMAGE_HEIGHT]);
    assert.equal(result.img, validUrl);
  });

  it('rejects a missing version query parameter', () => {
    const unversioned = `${SITE_ORIGIN}/social/og-${SLUG}.png`;
    assert.throws(
      () =>
        assertSocialImageMeta({
          ogImage: unversioned,
          twitterImage: unversioned,
          slug: SLUG,
        }),
      /og:image mismatch/,
    );
  });

  it('rejects an outdated version parameter', () => {
    const outdatedVersion = String(Math.max(1, Number(SOCIAL_IMAGE_VERSION) - 1));
    assert.notEqual(outdatedVersion, SOCIAL_IMAGE_VERSION, 'Test assumes bumped version > 1');
    const outdatedUrl = `${SITE_ORIGIN}/social/og-${SLUG}.png?v=${outdatedVersion}`;
    assert.throws(
      () =>
        assertSocialImageMeta({
          ogImage: outdatedUrl,
          twitterImage: outdatedUrl,
          slug: SLUG,
        }),
      /og:image mismatch/,
    );
  });

  it('rejects incorrect version parameters, extra query params and OG/X mismatch', () => {
    const valid = expectedSocialImageUrl(SLUG);
    for (const bad of [
      `${SITE_ORIGIN}/social/og-${SLUG}.png?v=999`,
      `${SITE_ORIGIN}/social/og-${SLUG}.png?v=latest`,
      `${valid}&cache=bypass`,
      `${SITE_ORIGIN}/social/other.png?v=${SOCIAL_IMAGE_VERSION}`,
    ]) {
      assert.throws(
        () =>
          assertSocialImageMeta({
            ogImage: bad,
            twitterImage: bad,
            slug: SLUG,
          }),
        /mismatch/,
      );
    }
    assert.throws(
      () =>
        assertSocialImageMeta({
          ogImage: valid,
          twitterImage: `${SITE_ORIGIN}/social/og-${SLUG}.png`,
          slug: SLUG,
        }),
      /twitter:image mismatch/,
    );
  });

  it('rejects non-200 HTTP responses, non-PNG content types and wrong dimensions', async () => {
    const valid = expectedSocialImageUrl(SLUG);
    const validPng = await pngBuffer();
    const wrongSizePng = await pngBuffer(600, 315);

    await assert.rejects(
      () =>
        verifySocialImageAsset({
          ogImage: valid,
          twitterImage: valid,
          slug: SLUG,
          fetchImpl: async () => new Response('missing', { status: 404 }),
        }),
      /HTTP/,
    );

    await assert.rejects(
      () =>
        verifySocialImageAsset({
          ogImage: valid,
          twitterImage: valid,
          slug: SLUG,
          fetchImpl: async () =>
            new Response(new Uint8Array(validPng), {
              status: 200,
              headers: { 'content-type': 'text/html' },
            }),
        }),
      /Expected image\/png/,
    );

    await assert.rejects(
      () =>
        verifySocialImageAsset({
          ogImage: valid,
          twitterImage: valid,
          slug: SLUG,
          fetchImpl: async () =>
            new Response(new Uint8Array(wrongSizePng), {
              status: 200,
              headers: { 'content-type': 'image/png' },
            }),
        }),
      /Unexpected social card dimensions/,
    );
  });
});
