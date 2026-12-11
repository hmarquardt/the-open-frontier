import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { describe, it } from 'node:test';

/**
 * Security headers are configuration that ships to the edge, so they are tested
 * like code: one exact golden CSP string plus the invariants that make the
 * allowlist defensible. A future change that widens script execution or drops a
 * protection fails here rather than in production.
 */
const headers = readFileSync('public/_headers', 'utf8');

const directive = (source: string, name: string): string | undefined =>
  source
    .split(';')
    .map((part) => part.trim())
    .find((part) => part.toLowerCase().startsWith(`${name.toLowerCase()} `))
    ?.slice(name.length)
    .trim();

const cspLine = headers
  .split('\n')
  .find((line) => line.trim().toLowerCase().startsWith('content-security-policy:'));
assert.ok(cspLine, 'public/_headers must declare a Content-Security-Policy');
const csp = cspLine.slice(cspLine.indexOf(':') + 1).trim();

const sources = (name: string): string[] =>
  (directive(csp, name) ?? '').split(/\s+/).filter(Boolean);

describe('content security policy', () => {
  it('is the exact reviewed policy', () => {
    assert.equal(
      csp,
      "default-src 'self'; img-src 'self' data:; style-src 'self' 'unsafe-inline'; " +
        "script-src 'self' https://static.cloudflareinsights.com; " +
        "connect-src 'self' https://analytics.aismallbizguru.com; " +
        "base-uri 'self'; form-action 'none'; frame-ancestors 'none'",
    );
  });

  it('allows exactly one third-party script origin: the analytics beacon host', () => {
    assert.deepEqual(sources('script-src'), [
      "'self'",
      'https://static.cloudflareinsights.com',
    ]);
  });

  it('allows no wildcard, no unsafe script evaluation and no inline script', () => {
    const script = sources('script-src').join(' ');
    assert.doesNotMatch(script, /\*/);
    assert.doesNotMatch(script, /'unsafe-inline'/);
    assert.doesNotMatch(csp, /'unsafe-eval'/);
    assert.doesNotMatch(csp, /(^|\s)\*(\s|;|$)/);
    assert.doesNotMatch(csp, /https?:\/\/\*\./);
  });

  it('keeps the beacon data endpoint same-origin, as automatic injection requires', () => {
    assert.deepEqual(sources('connect-src'), [
      "'self'",
      'https://analytics.aismallbizguru.com',
    ]);
    assert.equal(sources('default-src').join(' '), "'self'");
    assert.equal(sources('base-uri').join(' '), "'self'");
    assert.equal(sources('form-action').join(' '), "'none'");
    assert.equal(sources('frame-ancestors').join(' '), "'none'");
    assert.deepEqual(sources('img-src'), ["'self'", 'data:']);
  });

  it('keeps the 404 page analytics-free with a page-level policy', () => {
    const page = readFileSync('src/pages/404.astro', 'utf8');
    assert.match(
      page,
      /<meta http-equiv="Content-Security-Policy" content="script-src 'self'" \/>/,
      'the 404 page must refuse the edge-injected beacon',
    );
    const layout = readFileSync('src/layouts/BaseLayout.astro', 'utf8');
    assert.match(layout, /<slot name="head" \/>/, 'the layout must expose a head slot');
    assert.doesNotMatch(page, /unsafe-inline|unsafe-eval/);
  });

  it('preserves every other security header', () => {
    for (const header of [
      'X-Content-Type-Options: nosniff',
      'X-Frame-Options: DENY',
      'Referrer-Policy: strict-origin-when-cross-origin',
      'Permissions-Policy: geolocation=(), microphone=(), camera=(), interest-cohort=()',
      'Strict-Transport-Security: max-age=31536000; includeSubDomains',
      'Cross-Origin-Opener-Policy: same-origin',
    ]) {
      assert.ok(headers.includes(header), `missing header: ${header}`);
    }
  });
});
