import assert from 'node:assert/strict';
import { existsSync, readFileSync, readdirSync, statSync } from 'node:fs';
import { join } from 'node:path';
import { describe, it } from 'node:test';

import { buildSvg, cardVariants, titleBlock } from '../scripts/generate-social-cards.mjs';

/**
 * The design system is data: two appearances of one palette, expressed as
 * semantic roles, plus a family of social cards that must stay inside its frame.
 *
 * These tests read `tokens.css` and compute contrast from the declared values.
 * They are the fast, deterministic half of the check; `npm run check:browser`
 * re-measures the same pairs from computed styles in a real browser, in both
 * appearances, which is the half that catches a rule overriding a token.
 */

const TOKENS = 'src/styles/tokens.css';
const css = readFileSync(TOKENS, 'utf8').replace(/\/\*[\s\S]*?\*\//g, '');

const block = (pattern: RegExp): Map<string, string> => {
  const match = css.match(pattern);
  assert.ok(match, `missing block ${pattern}`);
  return new Map(
    [...match[1]!.matchAll(/--([a-z0-9-]+):\s*([^;]+);/g)].map((entry) => [
      entry[1]!,
      entry[2]!.trim(),
    ]),
  );
};

const rootDecls = block(/:root\s*\{([\s\S]*?)\n\}/);
const darkDecls = block(/html\[data-theme='dark'\]\s*\{([\s\S]*?)\n\}/);
const themes: Record<'light' | 'dark', Map<string, string>> = {
  light: rootDecls,
  dark: new Map([...rootDecls, ...darkDecls]),
};

const resolve = (name: string, context: Map<string, string>, seen = 0): string => {
  assert.ok(seen < 20, `cyclic token ${name}`);
  const raw = context.get(name);
  assert.ok(raw, `undefined token --${name}`);
  const reference = raw!.match(/^var\(--([a-z0-9-]+)\)$/);
  return reference ? resolve(reference[1]!, context, seen + 1) : raw;
};

const channels = (hex: string): [number, number, number] => {
  const value = hex.replace('#', '');
  assert.match(value, /^[0-9a-fA-F]{6}$/, `expected a six-digit colour, got ${hex}`);
  return [0, 2, 4].map((offset) => parseInt(value.slice(offset, offset + 2), 16)) as [
    number,
    number,
    number,
  ];
};

const luminance = (hex: string): number => {
  const [r, g, b] = channels(hex).map((channel): number => {
    const value = channel / 255;
    return value <= 0.03928 ? value / 12.92 : ((value + 0.055) / 1.055) ** 2.4;
  }) as [number, number, number];
  return 0.2126 * r + 0.7152 * g + 0.0722 * b;
};

const contrast = (foreground: string, background: string): number => {
  const [high, low] = [luminance(foreground), luminance(background)].sort((a, b) => b - a) as [
    number,
    number,
  ];
  return (high + 0.05) / (low + 0.05);
};

describe('design tokens', () => {
  it('expresses colour as semantic roles in both appearances', () => {
    const roles = [...rootDecls.keys()].filter((name) =>
      /^(surface|text|border|accent|link|focus|tone)-/.test(name),
    );
    assert.ok(roles.length >= 20, `only ${roles.length} semantic roles found`);
    for (const role of roles) {
      // Masthead and footer are brand constants: they stay charcoal in both.
      if (['surface-masthead', 'surface-footer'].includes(role)) continue;
      assert.ok(
        darkDecls.has(role),
        `--${role} is not defined for the dark appearance, so it would keep the ivory value`,
      );
    }
    assert.equal(
      resolve('surface-masthead', themes.light),
      resolve('surface-masthead', themes.dark),
    );
    assert.equal(
      resolve('surface-footer', themes.light),
      resolve('surface-footer', themes.dark),
    );
  });

  it('keeps the historical names aliased to the roles, so components flip with the theme', () => {
    for (const legacy of [
      'ink-900',
      'ink-800',
      'ink-700',
      'ink-600',
      'paper',
      'paper-dim',
      'muted',
      'rule',
      'rule-strong',
      'paper-ground',
      'paper-ink',
      'paper-amber',
    ]) {
      assert.ok(rootDecls.has(legacy), `missing legacy token --${legacy}`);
    }
    assert.equal(resolve('paper', themes.light), resolve('text-primary', themes.light));
    assert.equal(resolve('paper', themes.dark), resolve('text-primary', themes.dark));
    assert.notEqual(resolve('ink-800', themes.light), resolve('ink-800', themes.dark));
  });

  it('meets WCAG AA in both appearances, measured from the declared values', () => {
    const pairs = [
      ['text-primary', 'surface-page', 4.5],
      ['text-primary', 'surface-raised', 4.5],
      ['text-primary', 'surface-inset', 4.5],
      ['text-secondary', 'surface-page', 4.5],
      ['text-secondary', 'surface-raised', 4.5],
      ['text-muted', 'surface-page', 4.5],
      ['text-muted', 'surface-raised', 4.5],
      ['text-muted', 'surface-inset', 4.5],
      ['accent-text', 'surface-page', 4.5],
      ['accent-text', 'surface-raised', 4.5],
      ['accent-text', 'surface-inset', 4.5],
      ['accent-strong', 'surface-page', 4.5],
      ['text-on-accent', 'accent', 4.5],
      ['text-contrast', 'surface-contrast', 4.5],
      ['text-contrast-secondary', 'surface-contrast', 4.5],
      ['accent-contrast', 'surface-contrast', 4.5],
      ['tone-verified', 'surface-page', 4.5],
      ['tone-verified', 'surface-raised', 4.5],
      ['tone-attributed', 'surface-page', 4.5],
      ['tone-disputed', 'surface-page', 4.5],
      ['tone-hypothesis', 'surface-page', 4.5],
      ['tone-interpretation', 'surface-page', 4.5],
      ['tone-unknown', 'surface-page', 4.5],
      ['text-on-dark', 'surface-masthead', 4.5],
      ['text-on-dark-muted', 'surface-masthead', 4.5],
      ['text-on-dark-muted', 'surface-footer', 4.5],
      ['border-control', 'surface-field', 3],
      ['focus-ring', 'surface-page', 3],
      ['focus-ring-on-paper', 'surface-contrast', 3],
      ['accent-underline', 'surface-page', 3],
    ];
    const failures = [];
    for (const [themeName, context] of Object.entries(themes) as [
      string,
      Map<string, string>,
    ][]) {
      for (const [foreground, background, minimum] of pairs as [string, string, number][]) {
        const ratio = contrast(resolve(foreground, context), resolve(background, context));
        if (ratio + 0.01 < minimum)
          failures.push(
            `${themeName}: ${foreground} on ${background} = ${ratio.toFixed(2)} < ${minimum}`,
          );
      }
    }
    assert.deepEqual(failures, []);
  });

  it('declares the colour-scheme for each appearance', () => {
    assert.match(css, /:root\s*\{[\s\S]*?color-scheme:\s*light;/);
    assert.match(css, /html\[data-theme='dark'\]\s*\{[\s\S]*?color-scheme:\s*dark;/);
  });

  it('keeps raw colours out of the component stylesheets', () => {
    const offenders = [];
    for (const file of ['src/styles/global.css', 'src/styles/civic.css']) {
      for (const match of readFileSync(file, 'utf8').matchAll(/#[0-9a-fA-F]{3,8}\b/g))
        offenders.push(`${file}: ${match[0]}`);
    }
    const components = readdirSync('src/components')
      .filter((name) => name.endsWith('.astro'))
      .map((name) => join('src/components', name));
    const pages = (readdirSync('src/pages', { recursive: true }) as string[])
      .filter((name) => name.endsWith('.astro'))
      .map((name) => join('src/pages', name));
    for (const file of [...components, ...pages]) {
      for (const match of readFileSync(file, 'utf8').matchAll(/#[0-9a-fA-F]{6}\b/g))
        offenders.push(`${file}: ${match[0]}`);
    }
    assert.deepEqual(offenders, [], 'colours belong in tokens.css');
  });
});

describe('reading appearance', () => {
  const script = readFileSync('public/theme.js', 'utf8');

  it('resolves the appearance from one stored preference, defaulting to ivory', () => {
    assert.match(script, /tof\.theme/);
    assert.match(script, /data-theme/);
    assert.match(script, /data-theme-preference/);
    assert.match(script, /prefers-color-scheme: dark/);
    assert.match(
      script,
      /return 'light';/,
      'the default appearance must be the hybrid ivory one',
    );
    assert.equal(
      (script.match(/localStorage\./g) ?? []).length,
      2,
      'only the preference is read and written',
    );
  });

  it('is loaded from the document head as a same-origin classic script', () => {
    const head = readFileSync('src/components/BaseHead.astro', 'utf8');
    assert.match(head, /<script is:inline src="\/theme\.js"><\/script>/);
    assert.equal(
      /<script(?![^>]*src=)[^>]*>/.test(head),
      false,
      'no inline script may be added',
    );
    assert.ok(existsSync('public/theme.js'));
  });

  it('offers three explicit choices and writes only the preference', () => {
    const component = readFileSync('src/components/ThemePreference.astro', 'utf8');
    for (const value of ['light', 'dark', 'system']) {
      assert.match(component, new RegExp(`value: '${value}'`));
    }
    assert.match(component, /<legend>Reading appearance<\/legend>/);
    assert.match(component, /role="status"/);
  });
});

describe('social cards', () => {
  const expected = {
    publication: 'og-default.png',
    article: 'og-december-2026-ai-governance-timeline.png',
    legislation: 'og-legislation-tracker.png',
    civic: 'og-civic-response.png',
    evidence: 'og-evidence-library.png',
  };

  const dimension = (file: string) => {
    const buffer = readFileSync(file);
    assert.equal(
      buffer.subarray(0, 8).toString('hex'),
      '89504e470d0a1a0a',
      `${file} is not a PNG`,
    );
    return {
      width: buffer.readUInt32BE(16),
      height: buffer.readUInt32BE(20),
      size: buffer.length,
    };
  };

  it('ships one card per variant, all 1200x630 and substantial', () => {
    assert.deepEqual(Object.keys(cardVariants).sort(), Object.keys(expected).sort());
    for (const [variant, file] of Object.entries(expected)) {
      const path = join('public/social', file);
      assert.ok(existsSync(path), `${variant} card missing: ${path}`);
      const { width, height, size } = dimension(path);
      assert.equal(width, 1200, `${file} width`);
      assert.equal(height, 630, `${file} height`);
      assert.ok(size > 10_000, `${file} is only ${size} bytes`);
      assert.ok(statSync(path).isFile());
    }
  });

  it('composes distinct layouts on one brand frame', () => {
    const sample = {
      title: 'A quiet sentence about frontier AI rules',
      eyebrow: 'ANALYSIS',
      footnote: 'Published 2026-12-09',
      tagline: 'Every claim carries its evidence.',
      label: 'THE LEDGER',
      badges: ['AB 1'],
    };
    const svgs = Object.keys(cardVariants).map((variant) => buildSvg({ ...sample, variant }));
    assert.equal(new Set(svgs).size, svgs.length, 'variants must not render identically');
    for (const svg of svgs) {
      assert.match(svg, /THE OPEN FRONTIER/);
      assert.match(svg, /theopenfrontier\.org/);
      assert.match(svg, /#F6F1E4/, 'ivory surface');
      assert.match(svg, /#12110F/, 'charcoal frame');
      assert.match(svg, /#E3A03C/, 'amber accent');
    }
  });

  it('refuses a title block that would collide with the card footer', () => {
    assert.doesNotThrow(() =>
      titleBlock('A headline that fits the card comfortably', {
        size: 72,
        top: 292,
        maxLines: 3,
      }),
    );
    assert.throws(
      () => titleBlock('A headline placed too low to fit', { size: 72, top: 460, maxLines: 3 }),
      /overflows its block/,
    );
  });

  it('versions card URLs so a release is not masked by a cached preview', () => {
    const config = readFileSync('src/config/site.ts', 'utf8');
    const version = config.match(/SOCIAL_IMAGE_VERSION = '(\d+)'/);
    assert.ok(version, 'SOCIAL_IMAGE_VERSION must be declared');
    assert.ok(
      Number(version[1]) >= 2,
      'the card family changed artwork, so the version is >= 2',
    );
    const head = readFileSync('src/components/BaseHead.astro', 'utf8');
    assert.match(head, /\?v=\$\{SOCIAL_IMAGE_VERSION\}/);
  });

  it('is referenced by the pages that carry a bespoke card', () => {
    const pages = {
      'src/pages/civic-response.astro': 'og-civic-response.png',
      'src/pages/legislation-tracker.astro': 'og-legislation-tracker.png',
      'src/pages/evidence-library.astro': 'og-evidence-library.png',
      'src/pages/follow-the-money.astro': 'og-follow-the-money.png',
    };
    for (const [page, card] of Object.entries(pages)) {
      assert.match(readFileSync(page, 'utf8'), new RegExp(card.replace('.', '\\.')), page);
    }
  });
});
