#!/usr/bin/env node
/**
 * Deterministic 1200x630 social card generator.
 *
 * Run locally with `npm run social:cards`. The PNGs are committed, so the release
 * build never depends on a native rasteriser, a system font, or the clock: the
 * same input always produces the same artwork for a given machine, and the bytes
 * that ship are the bytes that were reviewed.
 *
 * The family follows the hybrid editorial identity: charcoal frame, warm ivory
 * surface, amber hairline, bronze eyebrow, serif title. Five variants share that
 * frame and differ in composition, so a preview says which part of the
 * publication it belongs to without reading the small print:
 *
 *   publication  home and anything without a bespoke card
 *   article      one editorial piece, with its section and publication date
 *   legislation  the tracker, with the bill numbers it covers
 *   civic        the Contact Your Legislators page
 *   evidence     the evidence library and Follow the Money
 *
 * Text is rendered through librsvg via sharp, which resolves fonts through the
 * host font database. That makes this an authoring step, not a CI step — see
 * DESIGN_SYSTEM.md, which records the font requirement honestly rather than
 * pretending the output is portable.
 */
import { readFileSync, readdirSync, writeFileSync, mkdirSync } from 'node:fs';
import { join } from 'node:path';
import sharp from 'sharp';

const WIDTH = 1200;
const HEIGHT = 630;
const OUT_DIR = 'public/social';
const ARTICLE_DIR = 'src/content/articles';

const CHARCOAL = '#12110F';
const IVORY = '#F6F1E4';
const INK = '#1C1915';
const INK_SOFT = '#443D32';
const BRONZE = '#8A5A12';
const AMBER = '#E3A03C';
const RULE = '#DCD2BE';

const SERIF = "Georgia, 'Times New Roman', serif";
const SANS = 'Helvetica, Arial, sans-serif';

const escapeXml = (value) =>
  String(value)
    .replaceAll('&', '&amp;')
    .replaceAll('<', '&lt;')
    .replaceAll('>', '&gt;')
    .replaceAll('"', '&quot;')
    .replaceAll("'", '&apos;');

/** Greedy wrap using a conservative average glyph width for the serif face. */
const wrap = (text, fontSize, maxWidth, maxLines) => {
  const perChar = fontSize * 0.485;
  const maxChars = Math.max(8, Math.floor(maxWidth / perChar));
  const words = String(text).split(/\s+/);
  const lines = [];
  let current = '';
  for (const word of words) {
    const candidate = current ? `${current} ${word}` : word;
    if (candidate.length <= maxChars) {
      current = candidate;
    } else {
      if (current) lines.push(current);
      current = word;
    }
  }
  if (current) lines.push(current);
  if (lines.length > maxLines) {
    const kept = lines.slice(0, maxLines);
    const last = kept[maxLines - 1];
    kept[maxLines - 1] = `${last.slice(0, Math.max(0, maxChars - 1)).trimEnd()}…`;
    return kept;
  }
  return lines;
};

const text = (
  x,
  y,
  value,
  { size = 20, fill = INK_SOFT, family = SANS, spacing = 0, anchor = 'start', weight } = {},
) =>
  `<text x="${x}" y="${y}" font-family="${family}" font-size="${size}"${spacing ? ` letter-spacing="${spacing}"` : ''}${anchor === 'end' ? ' text-anchor="end"' : ''}${weight ? ` font-weight="${weight}"` : ''} fill="${fill}">${escapeXml(value)}</text>`;

const brandMark = (x, y, scale) => `
  <g transform="translate(${x} ${y}) scale(${scale})">
    <path d="M16 5.5 22.5 19h-13z" fill="${AMBER}"/>
    <path d="M3 23h26" stroke="${AMBER}" stroke-width="2.4" stroke-linecap="round"/>
    <path d="M16 19v4" stroke="${AMBER}" stroke-width="2"/>
  </g>`;

/** The shared frame: charcoal surround, ivory surface, amber hairline, masthead. */
const frame = ({ label, labelFill = BRONZE }) => `
  <rect width="${WIDTH}" height="${HEIGHT}" fill="${CHARCOAL}"/>
  <rect x="28" y="28" width="${WIDTH - 56}" height="${HEIGHT - 56}" fill="${IVORY}"/>
  <rect x="28" y="28" width="${WIDTH - 56}" height="6" fill="${AMBER}"/>
  ${brandMark(64, 66, 1.15)}
  ${text(106, 90, 'THE OPEN FRONTIER', { size: 21, fill: INK, spacing: 4.4, weight: 700 })}
  ${text(1136, 90, label, { size: 18, fill: labelFill, spacing: 2.6, anchor: 'end', weight: 700 })}
  <rect x="64" y="122" width="1072" height="1" fill="${RULE}"/>
`;

const titleBlock = (
  title,
  { size = 64, top = 244, maxLines = 3, color = INK, align = 64 } = {},
) => {
  const lines = wrap(title, size, 1010, maxLines);
  const lineHeight = Math.round(size * 1.16);
  const lastBaseline = top + (lines.length - 1) * lineHeight;
  // The footer rule sits at y=516. A title that would reach it is a layout bug in
  // the card, not a reason to clip text in the exported PNG.
  if (lastBaseline > 492) {
    throw new Error(`Card title overflows its block: last baseline ${lastBaseline} > 492`);
  }
  return lines
    .map((line, index) =>
      text(align, top + index * lineHeight, line, {
        size,
        family: SERIF,
        fill: color,
        weight: 600,
      }),
    )
    .join('\n  ');
};

const footerRule = `<rect x="64" y="516" width="1072" height="1" fill="${RULE}"/>`;
const domain = text(1136, 566, 'theopenfrontier.org', {
  size: 19,
  fill: INK_SOFT,
  anchor: 'end',
});

const variants = {
  publication: (card) => `
    ${frame({ label: card.label ?? 'INDEPENDENT PUBLICATION' })}
    ${text(64, 178, card.eyebrow ?? 'INDEPENDENT PUBLICATION & RESEARCH OBSERVATORY', { size: 20, fill: BRONZE, spacing: 3.2, weight: 700 })}
    <rect x="64" y="198" width="72" height="5" fill="${AMBER}"/>
    ${titleBlock(card.title, { size: 72, top: 292, maxLines: 3 })}
    ${footerRule}
    ${text(64, 558, card.tagline ?? 'Our evidence is public. Our corrections are dated.', { size: 21, fill: BRONZE })}
    ${text(64, 590, card.footnote ?? 'Everyone can check every claim.', { size: 19, fill: INK_SOFT })}
    ${domain}
  `,

  article: (card) => `
    ${frame({ label: card.label ?? 'THE LEDGER' })}
    ${text(64, 178, card.eyebrow ?? 'ANALYSIS', { size: 20, fill: BRONZE, spacing: 3.2, weight: 700 })}
    <rect x="64" y="200" width="6" height="252" fill="${AMBER}"/>
    ${titleBlock(card.title, { size: 60, top: 258, maxLines: 4, align: 92 })}
    ${footerRule}
    ${text(64, 558, card.footnote ?? '', { size: 20, fill: INK_SOFT })}
    ${text(64, 590, card.tagline ?? 'An independent publication. Every claim carries its evidence.', { size: 19, fill: BRONZE })}
    ${domain}
  `,

  legislation: (card) => `
    ${frame({ label: card.label ?? 'LEGISLATION TRACKER' })}
    ${text(64, 178, card.eyebrow ?? 'BILLS WE TRACK', { size: 20, fill: BRONZE, spacing: 3.2, weight: 700 })}
    ${(card.badges ?? [])
      .map((badge, index) => {
        const x = 64 + index * 138;
        return `<rect x="${x}" y="196" width="124" height="40" fill="none" stroke="${BRONZE}" stroke-width="1.5"/>${text(x + 62, 223, badge, { size: 19, fill: BRONZE, spacing: 1.6, anchor: 'middle', weight: 700 })}`;
      })
      .join('\n    ')}
    ${titleBlock(card.title, { size: 58, top: 306, maxLines: 3 })}
    ${footerRule}
    ${text(64, 558, card.footnote ?? '', { size: 20, fill: INK_SOFT })}
    ${text(64, 590, card.tagline ?? 'Status dates, provisions and the official record for every bill.', { size: 19, fill: BRONZE })}
    ${domain}
  `,

  civic: (card) => `
    ${frame({ label: card.label ?? 'CONTACT YOUR LEGISLATORS' })}
    ${text(64, 178, card.eyebrow ?? 'CIVIC RESPONSE', { size: 20, fill: BRONZE, spacing: 3.2, weight: 700 })}
    <rect x="64" y="198" width="72" height="5" fill="${AMBER}"/>
    ${titleBlock(card.title, { size: 64, top: 292, maxLines: 3 })}
    ${footerRule}
    ${text(64, 558, card.footnote ?? 'Find your senators, representative and state legislators.', { size: 21, fill: INK_SOFT })}
    ${text(64, 590, card.tagline ?? 'Draft in your own words. Nothing is sent automatically.', { size: 19, fill: BRONZE })}
    ${domain}
  `,

  evidence: (card) => `
    ${frame({ label: card.label ?? 'EVIDENCE LIBRARY' })}
    ${text(64, 178, card.eyebrow ?? 'EVIDENCE', { size: 20, fill: BRONZE, spacing: 3.2, weight: 700 })}
    <rect x="64" y="198" width="72" height="5" fill="${AMBER}"/>
    ${titleBlock(card.title, { size: 62, top: 292, maxLines: 3 })}
    ${footerRule}
    ${text(64, 558, card.footnote ?? '', { size: 21, fill: INK_SOFT })}
    ${text(64, 590, card.tagline ?? 'Dated, citable and checkable at the source.', { size: 19, fill: BRONZE })}
    ${domain}
  `,
};

const buildSvg = (card) => {
  // Callers that predate the card family (the editorial importer) render an
  // article card; it is the variant their content belongs to.
  const variant = variants[card.variant ?? 'article'];
  if (!variant) throw new Error(`Unknown card variant: ${card.variant}`);
  return `<svg xmlns="http://www.w3.org/2000/svg" width="${WIDTH}" height="${HEIGHT}" viewBox="0 0 ${WIDTH} ${HEIGHT}">
  ${variant(card)}
</svg>`;
};

/** Minimal frontmatter read: no YAML dependency for a build-side authoring script. */
const readFrontmatter = (source) => {
  const match = source.match(/^---\r?\n([\s\S]*?)\r?\n---/);
  if (!match) return {};
  const out = {};
  for (const line of match[1].split(/\r?\n/)) {
    const pair = line.match(/^([a-zA-Z]+):\s*(.*)$/);
    if (!pair) continue;
    out[pair[1]] = pair[2].trim().replace(/^['"]|['"]$/g, '');
  }
  return out;
};

export async function renderCard(card) {
  return sharp(Buffer.from(buildSvg(card)))
    .png({ compressionLevel: 9, adaptiveFiltering: true })
    .toBuffer();
}

export { buildSvg, titleBlock, variants as cardVariants };

const corpus = (file) => JSON.parse(readFileSync(join('src', 'data', file), 'utf8')).records;

async function generateAll() {
  const evidenceCount = corpus('evidence.json').length;
  const bills = corpus('legislation.json');

  const cards = [
    {
      file: 'og-default.png',
      variant: 'publication',
      title: 'Intelligence belongs to everyone.',
      eyebrow: 'INDEPENDENT PUBLICATION & RESEARCH OBSERVATORY',
      tagline: 'We document who shapes the rules for frontier AI.',
      footnote: 'Our evidence is public. Our corrections are dated.',
    },
    {
      file: 'og-case-for-acceleration.png',
      variant: 'article',
      title: 'The Case for Acceleration',
      eyebrow: 'RESEARCH FEATURE · DECLARED POSITION',
      label: 'RESEARCH FEATURE',
      footnote: 'Published 2026-12-22 · enforced law, evidence, open competition',
      tagline: 'Progress and accountability belong together.',
    },
    {
      file: 'og-civic-response.png',
      variant: 'civic',
      title: 'Contact your legislators',
      eyebrow: 'CIVIC RESPONSE',
      footnote: 'Find your senators, representative and state legislators.',
      tagline: 'Read the evidence, then write in your own words.',
    },
    {
      file: 'og-legislation-tracker.png',
      variant: 'legislation',
      title: 'Every bill we track, with its status date and official record',
      eyebrow: 'LEGISLATION TRACKER',
      badges: bills.map((bill) => bill.billNumber),
      footnote: `${bills.length} bills tracked · introduced, not enacted`,
      tagline: 'Read the official bill, the coverage and your legislators.',
    },
    {
      file: 'og-evidence-library.png',
      variant: 'evidence',
      title: 'The primary documents behind everything we publish',
      eyebrow: 'EVIDENCE LIBRARY',
      label: 'EVIDENCE LIBRARY',
      footnote: `${evidenceCount} evidence records · dated and citable`,
      tagline: 'Retrieved, read and recorded — not inferred.',
    },
    {
      file: 'og-follow-the-money.png',
      variant: 'evidence',
      title: 'Disclosed lobbying, grants and investments',
      eyebrow: 'FOLLOW THE MONEY',
      label: 'FOLLOW THE MONEY',
      footnote: 'Filing periods, amounts and the documents behind them',
      tagline: 'Money is a fact about money. It is not motive.',
    },
  ];

  const sectionLabel = {
    statement: 'DECLARED POSITION',
    analysis: 'ANALYSIS',
    briefing: 'BRIEFING',
    methodology: 'METHODOLOGY',
    correction: 'CORRECTION',
  };

  for (const name of readdirSync(ARTICLE_DIR)
    .filter((file) => file.endsWith('.md'))
    .sort()) {
    const front = readFrontmatter(readFileSync(join(ARTICLE_DIR, name), 'utf8'));
    if (!front.title) continue;
    cards.push({
      file: `og-${name.replace(/\.md$/, '')}.png`,
      variant: 'article',
      title: front.title,
      eyebrow: sectionLabel[front.section] ?? 'THE LEDGER',
      footnote: front.pubDate ? `Published ${front.pubDate}` : '',
      tagline: 'An independent publication. Every claim carries its evidence.',
    });
  }

  mkdirSync(OUT_DIR, { recursive: true });

  let written = 0;
  for (const card of cards) {
    const png = await renderCard(card);
    const meta = await sharp(png).metadata();
    if (meta.width !== WIDTH || meta.height !== HEIGHT) {
      throw new Error(
        `${card.file}: expected ${WIDTH}x${HEIGHT}, got ${meta.width}x${meta.height}`,
      );
    }
    writeFileSync(join(OUT_DIR, card.file), png);
    written += 1;
    console.log(
      `wrote ${OUT_DIR}/${card.file} (${card.variant}, ${png.length} bytes, ${meta.width}x${meta.height})`,
    );
  }

  console.log(`\n${written} social card(s) written. Commit them; the build only reads them.`);
}
if (import.meta.main) await generateAll();
