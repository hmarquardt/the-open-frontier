import assert from 'node:assert/strict';
import { existsSync, readFileSync, statSync } from 'node:fs';
import { join } from 'node:path';
import { describe, it } from 'node:test';

import { readFileSync as read } from 'node:fs';

const dims = (file: string) => {
  const buffer = read(file);
  assert.equal(
    buffer.subarray(0, 8).toString('hex'),
    '89504e470d0a1a0a',
    `${file} is not a PNG`,
  );
  return {
    width: buffer.readUInt32BE(16),
    height: buffer.readUInt32BE(20),
    bytes: buffer.length,
  };
};

const companions = [
  'existing-laws',
  'effective-altruism-funding',
  'regulatory-capture',
  'demonstrated-benefits',
  'cost-of-delay',
  'responsible-acceleration-principles',
];

describe('The Case for Acceleration editorial artwork', () => {
  it('ships the flagship 1200x630 card at the page metadata path', () => {
    const file = 'public/social/og-case-for-acceleration.png';
    const { width, height, bytes } = dims(file);
    assert.equal(width, 1200);
    assert.equal(height, 630);
    assert.ok(bytes > 30_000, `flagship is only ${bytes} bytes`);
    const page = readFileSync('src/pages/case-for-acceleration.astro', 'utf8');
    assert.match(page, /socialImage="\/social\/og-case-for-acceleration\.png"/);
  });

  it('ships landscape and square variants of every companion graphic', () => {
    for (const slug of companions) {
      for (const [suffix, width, height] of [
        ['-1200x630.png', 1200, 630],
        ['-square.png', 1080, 1080],
      ] as const) {
        const file = join('public/social/acceleration', slug + suffix);
        assert.ok(existsSync(file), `${file} missing`);
        const size = dims(file);
        assert.equal(size.width, width, `${file} width`);
        assert.equal(size.height, height, `${file} height`);
        assert.ok(size.bytes > 25_000, `${file} is only ${size.bytes} bytes`);
      }
    }
    const square = dims('public/social/acceleration/case-for-acceleration-square.png');
    assert.deepEqual([square.width, square.height], [1080, 1080]);
  });

  it('ships the separate legal-vacuum card at both canonical and square sizes', () => {
    for (const [file, width, height] of [
      [
        'editorial/research/case-for-acceleration/artwork/ai-not-operating-in-legal-vacuum-1200x630.png',
        1200,
        630,
      ],
      [
        'editorial/research/case-for-acceleration/artwork/ai-not-operating-in-legal-vacuum-square.png',
        1080,
        1080,
      ],
    ] as const) {
      assert.ok(existsSync(file), `${file} missing`);
      const size = dims(file);
      assert.deepEqual([size.width, size.height], [width, height]);
      assert.ok(size.bytes > 30_000, `${file} is only ${size.bytes} bytes`);
    }
  });

  it('ships a contact sheet in the approval packet and artifacts', () => {
    for (const file of [
      'editorial/research/case-for-acceleration/contact-sheet.png',
      'artifacts/screenshots/acceleration-contact-sheet.png',
    ]) {
      assert.ok(existsSync(file), `${file} missing`);
      const size = dims(file);
      assert.ok(size.width >= 1600 && size.height >= 1200);
      assert.ok(size.bytes > 100_000);
    }
  });

  it('keeps the generator and downloadable links wired in the page', () => {
    assert.ok(existsSync('scripts/generate-acceleration-artwork.mjs'));
    const pkg = JSON.parse(readFileSync('package.json', 'utf8')) as {
      scripts: Record<string, string>;
    };
    assert.match(pkg.scripts['social:artwork'] ?? '', /generate-acceleration-artwork\.mjs/);
    const page = readFileSync('src/pages/case-for-acceleration.astro', 'utf8');
    assert.match(page, /id="artwork"/);
    for (const slug of companions) {
      assert.match(page, new RegExp(`${slug}`, 'i'));
    }
    assert.match(page, /artworkSlug\(art\.slug\)}-square\.png/);
    assert.match(
      page,
      /href="\/social\/acceleration\/case-for-acceleration-square\.png" download/,
    );
    assert.ok(statSync('public/social/acceleration').isDirectory());
  });
});
