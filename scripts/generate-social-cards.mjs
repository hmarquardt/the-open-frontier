#!/usr/bin/env node
/**
 * Deterministic 1200x630 social card generator.
 *
 * Run locally with `npm run social:cards`. The PNGs are committed, so the release
 * build never depends on a native rasteriser, a system font, or the clock: the
 * same title always produces the same artwork for a given machine, and the bytes
 * that ship are the bytes that were reviewed.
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

const INK = '#12110F';
const PAPER = '#F4EFE4';
const PAPER_DIM = '#C9C2B2';
const AMBER = '#E3A03C';
const RULE = '#2F2B24';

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

const brandMark = (x, y, scale) => `
  <g transform="translate(${x} ${y}) scale(${scale})">
    <path d="M16 5.5 22.5 19h-13z" fill="${AMBER}"/>
    <path d="M3 23h26" stroke="${AMBER}" stroke-width="2.4" stroke-linecap="round"/>
    <path d="M16 19v4" stroke="${AMBER}" stroke-width="2"/>
  </g>`;

const buildSvg = ({ title, eyebrow, footnote }) => {
  const titleLines = wrap(title, 66, 990, 3);
  const lineHeight = 78;
  const blockCenter = 362;
  const firstBaseline = blockCenter - ((titleLines.length - 1) * lineHeight) / 2 + 22;
  const titleMarkup = titleLines
    .map(
      (line, index) =>
        `<text x="100" y="${Math.round(firstBaseline + index * lineHeight)}" font-family="Georgia, 'Times New Roman', serif" font-size="66" fill="${PAPER}">${escapeXml(line)}</text>`,
    )
    .join('\n  ');

  return `<svg xmlns="http://www.w3.org/2000/svg" width="${WIDTH}" height="${HEIGHT}" viewBox="0 0 ${WIDTH} ${HEIGHT}">
  <rect width="${WIDTH}" height="${HEIGHT}" fill="${INK}"/>
  <rect x="0" y="0" width="${WIDTH}" height="6" fill="${AMBER}"/>
  ${brandMark(96, 74, 1.6)}
  <text x="158" y="106" font-family="Helvetica, Arial, sans-serif" font-size="23" letter-spacing="5.6" fill="${AMBER}">THE OPEN FRONTIER</text>
  <text x="100" y="182" font-family="Helvetica, Arial, sans-serif" font-size="20" letter-spacing="3.2" fill="${PAPER_DIM}">${escapeXml(eyebrow.toUpperCase())}</text>
  ${titleMarkup}
  <rect x="100" y="520" width="1000" height="1" fill="${RULE}"/>
  <text x="100" y="568" font-family="Helvetica, Arial, sans-serif" font-size="23" fill="${AMBER}">Evidence, money and rules in frontier AI.</text>
  <text x="100" y="600" font-family="Helvetica, Arial, sans-serif" font-size="20" fill="${PAPER_DIM}">${escapeXml(footnote)}</text>
  <text x="1100" y="600" text-anchor="end" font-family="Helvetica, Arial, sans-serif" font-size="20" fill="${PAPER_DIM}">theopenfrontier.org</text>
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

async function generateAll() {
  const cards = [
    {
      file: 'og-default.png',
      title: 'Intelligence belongs to everyone.',
      eyebrow: 'Independent publication & research observatory',
      footnote: 'Phase 0 — foundation build.',
    },
    {
      file: 'og-civic-response.png',
      title: 'Civic Response',
      eyebrow: 'Policy library & congressional directory',
      footnote: 'theopenfrontier.org/civic-response/',
    },
  ];

  for (const name of readdirSync(ARTICLE_DIR)
    .filter((file) => file.endsWith('.md'))
    .sort()) {
    const front = readFrontmatter(readFileSync(join(ARTICLE_DIR, name), 'utf8'));
    if (!front.title) continue;
    cards.push({
      file: `og-${name.replace(/\.md$/, '')}.png`,
      title: front.title,
      eyebrow: front.section ? front.section : 'The Open Frontier',
      footnote: front.pubDate ? `Published ${front.pubDate}` : 'theopenfrontier.org',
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
      `wrote ${OUT_DIR}/${card.file} (${png.length} bytes, ${meta.width}x${meta.height})`,
    );
  }

  console.log(`\n${written} social card(s) written. Commit them; the build only reads them.`);
}
if (import.meta.main) await generateAll();
