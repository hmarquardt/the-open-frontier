#!/usr/bin/env node
/**
 * Editorial social artwork for The Case for Acceleration and its companion
 * graphics. Flat, high-contrast editorial illustration built from the site's
 * four-colour print palette: no gradients, no drop shadows, no stock imagery.
 *
 * Outputs:
 *   public/social/og-case-for-acceleration.png              flagship 1200x630
 *   public/social/acceleration/*.png                        companion 1200x630 + 1080 square
 *   editorial/research/case-for-acceleration/contact-sheet.png
 *   editorial/research/case-for-acceleration/artwork/ai-not-operating-in-legal-vacuum-1200x630.png
 *
 * Run: npm run social:artwork
 */
import { mkdirSync, writeFileSync } from 'node:fs';
import { dirname } from 'node:path';
import sharp from 'sharp';

const CHARCOAL = '#12110F';
const CHARCOAL_SOFT = '#1C1915';
const IVORY = '#F6F1E4';
const IVORY_SOFT = '#F4EFE4';
const INK = '#1C1915';
const INK_SOFT = '#443D32';
const BRONZE = '#8A5A12';
const AMBER = '#E3A03C';
const AMBER_DEEP = '#B87B22';
const RULE_ON_IVORY = '#DCD2BE';
const RULE_ON_CHARCOAL = '#3A352C';
const SERIF = "Georgia, 'Times New Roman', serif";
const SANS = "'Helvetica Neue', Helvetica, Arial, sans-serif";

const esc = (value) =>
  String(value)
    .replaceAll('&', '&amp;')
    .replaceAll('<', '&lt;')
    .replaceAll('>', '&gt;')
    .replaceAll('"', '&quot;')
    .replaceAll("'", '&apos;');

const text = (
  x,
  y,
  value,
  { size = 24, fill = INK, family = SANS, weight, spacing = 0, anchor = 'start' } = {},
) =>
  `<text x="${x}" y="${y}" font-family="${family}" font-size="${size}"${weight ? ` font-weight="${weight}"` : ''}${spacing ? ` letter-spacing="${spacing}"` : ''}${anchor === 'end' ? ' text-anchor="end"' : anchor === 'middle' ? ' text-anchor="middle"' : ''} fill="${fill}">${esc(value)}</text>`;

const lines = (x, startY, height, values, opts) =>
  values.map((value, index) => text(x, startY + index * height, value, opts)).join('\n');

const brandMark = (x, y, scale = 1, dark = false) => `
  <g transform="translate(${x} ${y}) scale(${scale})">
    <path d="M16 5.5 22.5 19h-13z" fill="${AMBER}"/>
    <path d="M3 23h26" stroke="${dark ? CHARCOAL : AMBER}" stroke-width="2.4" stroke-linecap="round"/>
    <path d="M16 19v4" stroke="${AMBER}" stroke-width="2"/>
  </g>`;

const brand = (x, y, dark, rightLabel = '', rightX = 1136) => {
  const wordFill = dark ? CHARCOAL_SOFT : IVORY_SOFT;
  const ruleFill = dark ? BRONZE : textFillMuted(false);
  return `
    ${brandMark(x, y, 1.05, dark)}
    ${text(x + 40, y + 21, 'THE OPEN FRONTIER', { size: 19, fill: wordFill, spacing: 3.4, weight: 700 })}
    ${rightLabel ? text(rightX, y + 21, rightLabel, { size: 15, fill: ruleFill, spacing: 1.7, anchor: 'end', weight: 700 }) : ''}
  `;
};

const textFillMuted = (dark) => (dark ? BRONZE : '#C9C2B2');

const frameLines = (dark, y = 104) =>
  `<rect x="64" y="${y}" width="1072" height="1" fill="${dark ? RULE_ON_IVORY : RULE_ON_CHARCOAL}"/>`;

const footer = (dark, left = 'theopenfrontier.org', right = '') => {
  const color = dark ? INK_SOFT : '#C9C2B2';
  return `
    <rect x="64" y="548" width="64" height="4" fill="${AMBER}"/>
    ${text(64, 586, left, { size: 18, fill: color })}
    ${right ? text(1136, 586, right, { size: 13, fill: color, spacing: 1.8, anchor: 'end', weight: 700 }) : ''}
  `;
};

const footerSquare = (dark, w = 1080, left = 'theopenfrontier.org', right = '') => {
  const color = dark ? INK_SOFT : '#C9C2B2';
  return `
    <rect x="64" y="${w - 104}" width="64" height="4" fill="${AMBER}"/>
    ${text(64, w - 64, left, { size: 19, fill: color })}
    ${right ? text(w - 64, w - 64, right, { size: 13, fill: color, spacing: 1.8, anchor: 'end', weight: 700 }) : ''}
  `;
};

const wrapSvg = (w, h, body) =>
  `<svg xmlns="http://www.w3.org/2000/svg" width="${w}" height="${h}" viewBox="0 0 ${w} ${h}">${body}</svg>`;

const render = (svg) => sharp(Buffer.from(svg)).png({ compressionLevel: 9 }).toBuffer();

const burst = (cx, cy, outer, inner, points, fill) => {
  const pts = [];
  const count = points * 2;
  for (let i = 0; i < count; i += 1) {
    const angle = (Math.PI * 2 * i) / count - Math.PI / 2;
    const radius = i % 2 === 0 ? outer : inner;
    pts.push(`${cx + Math.cos(angle) * radius},${cy + Math.sin(angle) * radius}`);
  }
  return `<polygon points="${pts.join(' ')}" fill="${fill}"/>`;
};

/* ------------------------------------------------------------------ */
/* 1. Flagship — The Case for Acceleration                            */
/* ------------------------------------------------------------------ */

const flagshipStairs = (xStart, floorY, stepW, stepCount, startTop, rise) => {
  let out = '';
  for (let index = 0; index < stepCount; index += 1) {
    const x = xStart + index * stepW;
    const y = startTop - index * rise;
    out += `<rect x="${x}" y="${y}" width="${stepW + 2}" height="${floorY - y}" fill="${IVORY}"/>`;
    out += `<rect x="${x}" y="${y}" width="${stepW + 2}" height="6" fill="${AMBER}"/>`;
  }
  return out;
};

const flagshipLandscape = () => {
  const W = 1200;
  const H = 630;
  const body = `
    <rect width="${W}" height="${H}" fill="${CHARCOAL}"/>
    <circle cx="1015" cy="250" r="132" fill="${AMBER}"/>
    <circle cx="1015" cy="250" r="108" fill="none" stroke="${AMBER_DEEP}" stroke-width="2"/>
    ${flagshipStairs(560, 630, 94, 7, 540, 62)}
    <rect x="560" y="548" width="640" height="4" fill="${AMBER_DEEP}"/>
    ${brand(64, 48, false, 'RESEARCH FEATURE · 22 DEC 2026')}
    ${frameLines(false)}
    ${text(64, 168, 'THE AFFIRMATIVE CASE', { size: 18, fill: AMBER, spacing: 3.2, weight: 700 })}
    ${lines(64, 284, 92, ['The Case for', 'Acceleration'], {
      size: 84,
      fill: IVORY,
      family: SERIF,
      weight: 600,
    })}
    ${lines(
      64,
      454,
      30,
      ['Progress, accountability and open competition', 'belong together.'],
      {
        size: 22,
        fill: IVORY_SOFT,
      },
    )}
    ${footer(false)}
  `;
  return wrapSvg(W, H, body);
};

const flagshipSquare = () => {
  const W = 1080;
  const body = `
    <rect width="${W}" height="${W}" fill="${CHARCOAL}"/>
    <circle cx="780" cy="760" r="176" fill="${AMBER}"/>
    <circle cx="780" cy="760" r="146" fill="none" stroke="${AMBER_DEEP}" stroke-width="2"/>
    ${flagshipStairs(330, 1080, 108, 7, 920, 58)}
    <rect x="330" y="992" width="750" height="4" fill="${AMBER_DEEP}"/>
    ${brand(64, 54, false, '22 DEC 2026', 1016)}
    ${frameLines(false, 112)}
    ${text(64, 190, 'THE AFFIRMATIVE CASE', { size: 20, fill: AMBER, spacing: 3.4, weight: 700 })}
    ${lines(64, 330, 106, ['The Case for', 'Acceleration'], {
      size: 100,
      fill: IVORY,
      family: SERIF,
      weight: 600,
    })}
    ${lines(
      64,
      522,
      34,
      ['Progress, accountability and open competition', 'belong together.'],
      {
        size: 25,
        fill: IVORY_SOFT,
      },
    )}
    ${footerSquare(false, W)}
  `;
  return wrapSvg(W, W, body);
};

/* ------------------------------------------------------------------ */
/* 2. News card — AI Is Not Operating in a Legal Vacuum               */
/* ------------------------------------------------------------------ */

const gavel = (cx, cy, scale, rotate, bx, by, bw) => `
  <g transform="translate(${cx} ${cy}) rotate(${rotate}) scale(${scale})">
    <rect x="-122" y="-118" width="142" height="224" fill="${CHARCOAL}"/>
    <rect x="-98" y="-96" width="10" height="180" fill="${AMBER}"/>
    <rect x="-18" y="-96" width="10" height="180" fill="${AMBER}"/>
    <rect x="10" y="-20" width="250" height="38" fill="${CHARCOAL}"/>
    <rect x="10" y="-6" width="250" height="5" fill="${AMBER}"/>
    <rect x="245" y="-30" width="34" height="58" fill="${AMBER}"/>
  </g>
  <rect x="${bx}" y="${by}" width="${bw}" height="34" fill="${CHARCOAL}"/>
  <rect x="${bx}" y="${by + 38}" width="${bw}" height="5" fill="${AMBER}"/>
`;

// Gavel geometry above is authored around (900,350) in a 1200-wide frame.
const newsLandscape = () => {
  const W = 1200;
  const H = 630;
  const body = `
    <rect width="${W}" height="${H}" fill="${IVORY}"/>
    <circle cx="914" cy="334" r="186" fill="${IVORY_SOFT}"/>
    ${burst(906, 486, 112, 48, 12, AMBER)}
    ${gavel(930, 318, 0.94, -26, 778, 500, 354)}
    ${brand(64, 48, true, 'VERIFICATION QUEUE · 22 DEC 2026')}
    ${frameLines(true)}
    ${text(64, 174, 'LAW & ENFORCEMENT', { size: 18, fill: BRONZE, spacing: 3.1, weight: 700 })}
    ${lines(64, 282, 88, ['AI Is Not', 'Operating in a', 'Legal Vacuum'], {
      size: 78,
      fill: INK,
      family: SERIF,
      weight: 600,
    })}
    ${footer(true, 'theopenfrontier.org', 'DRAFT · PENDING PRIMARY DOCUMENT')}
  `;
  return wrapSvg(W, H, body);
};

const newsSquare = () => {
  const W = 1080;
  const body = `
    <rect width="${W}" height="${W}" fill="${IVORY}"/>
    <circle cx="724" cy="760" r="230" fill="${IVORY_SOFT}"/>
    ${burst(700, 930, 140, 58, 12, AMBER)}
    ${gavel(720, 748, 1.08, -26, 590, 902, 390)}
    ${brand(64, 54, true, 'VERIFICATION QUEUE', 1016)}
    ${frameLines(true, 112)}
    ${text(64, 190, 'LAW & ENFORCEMENT', { size: 20, fill: BRONZE, spacing: 3.3, weight: 700 })}
    ${lines(64, 330, 108, ['AI Is Not', 'Operating in a', 'Legal Vacuum'], {
      size: 96,
      fill: INK,
      family: SERIF,
      weight: 600,
    })}
    ${footerSquare(true, W, 'theopenfrontier.org', '22 DEC 2026')}
  `;
  return wrapSvg(W, W, body);
};

/* ------------------------------------------------------------------ */
/* 3. Existing laws — ivory key on charcoal                           */
/* ------------------------------------------------------------------ */

const key = (tx, ty, scale, rotate) => `
  <g transform="translate(${tx} ${ty}) rotate(${rotate}) scale(${scale})">
    <circle cx="0" cy="0" r="100" fill="${AMBER}"/>
    <circle cx="0" cy="0" r="44" fill="${CHARCOAL}"/>
    <rect x="95" y="-28" width="286" height="56" fill="${IVORY}"/>
    <rect x="90" y="-42" width="24" height="84" fill="${IVORY}"/>
    <rect x="166" y="26" width="28" height="68" fill="${IVORY}"/>
    <rect x="228" y="26" width="28" height="86" fill="${IVORY}"/>
    <rect x="290" y="26" width="28" height="60" fill="${IVORY}"/>
    <rect x="350" y="26" width="28" height="78" fill="${IVORY}"/>
    <rect x="126" y="-28" width="8" height="56" fill="${AMBER}"/>
  </g>
`;

const lawsLandscape = () => {
  const W = 1200;
  const H = 630;
  const body = `
    <rect width="${W}" height="${H}" fill="${CHARCOAL}"/>
    ${key(835, 300, 0.86, -20)}
    ${brand(64, 48, false, 'EXISTING LAWS')}
    ${frameLines(false)}
    ${text(64, 176, 'EXISTING LAWS & ENFORCEMENT', { size: 18, fill: AMBER, spacing: 2.7, weight: 700 })}
    ${lines(64, 288, 92, ['Enforce the law', 'we already have.'], {
      size: 76,
      fill: IVORY,
      family: SERIF,
      weight: 600,
    })}
    ${text(64, 512, 'FTC · DOJ · EEOC · FCC · SEC', { size: 18, fill: '#C9C2B2', spacing: 2.4, weight: 700 })}
    ${footer(false)}
  `;
  return wrapSvg(W, H, body);
};

const lawsSquare = () => {
  const W = 1080;
  const body = `
    <rect width="${W}" height="${W}" fill="${CHARCOAL}"/>
    ${key(482, 712, 1.34, -19)}
    ${brand(64, 54, false, 'EXISTING LAWS', 1016)}
    ${frameLines(false, 112)}
    ${text(64, 194, 'EXISTING LAWS & ENFORCEMENT', { size: 20, fill: AMBER, spacing: 2.9, weight: 700 })}
    ${lines(64, 330, 108, ['Enforce the law', 'we already have.'], {
      size: 92,
      fill: IVORY,
      family: SERIF,
      weight: 600,
    })}
    ${text(64, 492, 'FTC · DOJ · EEOC · FCC · SEC', { size: 19, fill: '#C9C2B2', spacing: 2.3, weight: 700 })}
    ${footerSquare(false, W)}
  `;
  return wrapSvg(W, W, body);
};

/* ------------------------------------------------------------------ */
/* 4. Effective altruism funding — reservoir and channels             */
/* ------------------------------------------------------------------ */

const fundingStream = (cx, cy, outY, spread, dark) => {
  const recipients = [cx - spread, cx, cx + spread];
  const streams = recipients
    .map(
      (x, index) =>
        `<path d="M ${cx} ${cy + 74} C ${cx} ${cy + 150}, ${x} ${outY - 130}, ${x} ${outY}" fill="none" stroke="${AMBER}" stroke-width="${index === 1 ? 24 : 18}"/>`,
    )
    .join('');
  const blocks = recipients
    .map(
      (x) => `
      <rect x="${x - 52}" y="${outY}" width="104" height="92" fill="${CHARCOAL}"/>
      <rect x="${x - 52}" y="${outY}" width="104" height="8" fill="${AMBER}"/>
    `,
    )
    .join('');
  return `
    ${streams}
    ${blocks}
    <circle cx="${cx}" cy="${cy}" r="86" fill="${AMBER}"/>
    <circle cx="${cx}" cy="${cy}" r="62" fill="${dark ? IVORY : IVORY_SOFT}"/>
    <circle cx="${cx}" cy="${cy}" r="55" fill="none" stroke="${AMBER_DEEP}" stroke-width="3"/>
    <circle cx="${cx}" cy="${cy}" r="21" fill="${AMBER}"/>
  `;
};

const fundingLandscape = () => {
  const W = 1200;
  const H = 630;
  const body = `
    <rect width="${W}" height="${H}" fill="${IVORY}"/>
    ${fundingStream(970, 186, 466, 138, true)}
    ${brand(64, 48, true, 'EFFECTIVE ALTRUISM & AI GOVERNANCE')}
    ${frameLines(true)}
    ${text(64, 176, 'EFFECTIVE ALTRUISM & FUNDING', { size: 18, fill: BRONZE, spacing: 2.5, weight: 700 })}
    ${lines(64, 288, 94, ['Who funds', 'the rules?'], {
      size: 84,
      fill: INK,
      family: SERIF,
      weight: 600,
    })}
    ${text(64, 486, 'Documented grants. Stated purposes.', { size: 22, fill: INK_SOFT })}
    ${footer(true)}
  `;
  return wrapSvg(W, H, body);
};

const fundingSquare = () => {
  const W = 1080;
  const body = `
    <rect width="${W}" height="${W}" fill="${IVORY}"/>
    ${fundingStream(540, 624, 902, 240, true)}
    ${brand(64, 54, true, 'EFFECTIVE ALTRUISM', 1016)}
    ${frameLines(true, 112)}
    ${text(64, 190, 'EFFECTIVE ALTRUISM & FUNDING', { size: 20, fill: BRONZE, spacing: 2.8, weight: 700 })}
    ${lines(64, 326, 106, ['Who funds', 'the rules?'], {
      size: 94,
      fill: INK,
      family: SERIF,
      weight: 600,
    })}
    ${text(64, 520, 'Documented grants. Stated purposes.', { size: 24, fill: INK_SOFT })}
    ${footerSquare(true, W)}
  `;
  return wrapSvg(W, W, body);
};

/* ------------------------------------------------------------------ */
/* 5. Regulatory capture — portcullis and incumbent tower            */
/* ------------------------------------------------------------------ */

const gate = (tx, ty, scale) => `
  <g transform="translate(${tx} ${ty}) scale(${scale})">
    <rect x="0" y="10" width="380" height="32" fill="${IVORY}"/>
    <rect x="-10" y="38" width="28" height="330" fill="${IVORY}"/>
    <rect x="362" y="38" width="28" height="330" fill="${IVORY}"/>
    <rect x="0" y="10" width="380" height="8" fill="${AMBER}"/>
    <rect x="126" y="78" width="128" height="286" fill="${AMBER}"/>
    <rect x="158" y="122" width="22" height="34" fill="${CHARCOAL}"/>
    <rect x="202" y="122" width="22" height="34" fill="${CHARCOAL}"/>
    <rect x="158" y="206" width="22" height="34" fill="${CHARCOAL}"/>
    <rect x="202" y="206" width="22" height="34" fill="${CHARCOAL}"/>
    <rect x="52" y="66" width="14" height="260" fill="${IVORY}"/>
    <rect x="102" y="66" width="14" height="260" fill="${IVORY}"/>
    <rect x="152" y="66" width="14" height="260" fill="${IVORY}"/>
    <rect x="214" y="66" width="14" height="260" fill="${IVORY}"/>
    <rect x="264" y="66" width="14" height="260" fill="${IVORY}"/>
    <rect x="314" y="66" width="14" height="260" fill="${IVORY}"/>
    <rect x="0" y="214" width="380" height="14" fill="${IVORY}"/>
    <polygon points="52,326 66,326 59,356" fill="${AMBER}"/>
    <polygon points="102,326 116,326 109,356" fill="${AMBER}"/>
    <polygon points="152,326 166,326 159,356" fill="${AMBER}"/>
    <polygon points="214,326 228,326 221,356" fill="${AMBER}"/>
    <polygon points="264,326 278,326 271,356" fill="${AMBER}"/>
    <polygon points="314,326 328,326 321,356" fill="${AMBER}"/>
    <rect x="-22" y="406" width="424" height="6" fill="${AMBER_DEEP}"/>
    <polygon points="-62,384 -36,384 -49,342" fill="${IVORY}"/>
    <rect x="-82" y="384" width="34" height="22" fill="${IVORY}"/>
    <rect x="-38" y="396" width="28" height="10" fill="${IVORY}"/>
  </g>
`;

const captureLandscape = () => {
  const W = 1200;
  const H = 630;
  const body = `
    <rect width="${W}" height="${H}" fill="${CHARCOAL}"/>
    ${gate(786, 114, 0.92)}
    ${brand(64, 48, false, 'REGULATORY CAPTURE & COMPETITION')}
    ${frameLines(false)}
    ${text(64, 176, 'REGULATORY CAPTURE & COMPETITION', { size: 18, fill: AMBER, spacing: 2.5, weight: 700 })}
    ${lines(64, 288, 94, ['Rules can', 'build moats.'], {
      size: 84,
      fill: IVORY,
      family: SERIF,
      weight: 600,
    })}
    ${lines(64, 472, 30, ['Thresholds and compliance costs', 'shape who can compete.'], {
      size: 22,
      fill: IVORY_SOFT,
    })}
    ${footer(false)}
  `;
  return wrapSvg(W, H, body);
};

const captureSquare = () => {
  const W = 1080;
  const body = `
    <rect width="${W}" height="${W}" fill="${CHARCOAL}"/>
    ${gate(342, 560, 1.04)}
    ${brand(64, 54, false, 'REGULATORY CAPTURE', 1016)}
    ${frameLines(false, 112)}
    ${text(64, 190, 'REGULATORY CAPTURE & COMPETITION', { size: 20, fill: AMBER, spacing: 2.7, weight: 700 })}
    ${lines(64, 326, 106, ['Rules can', 'build moats.'], {
      size: 96,
      fill: IVORY,
      family: SERIF,
      weight: 600,
    })}
    ${lines(64, 530, 34, ['Thresholds and compliance costs', 'shape who can compete.'], {
      size: 25,
      fill: IVORY_SOFT,
    })}
    ${footerSquare(false, W)}
  `;
  return wrapSvg(W, W, body);
};

/* ------------------------------------------------------------------ */
/* 6. Demonstrated benefits — open book and rising sun                */
/* ------------------------------------------------------------------ */

const book = (tx, ty, scale) => `
  <g transform="translate(${tx} ${ty}) scale(${scale})">
    <circle cx="0" cy="-64" r="128" fill="${AMBER}"/>
    <path d="M 0 150 L 0 -76 L -252 -156 L -252 78 Z" fill="${CHARCOAL}"/>
    <path d="M 0 150 L 0 -76 L 252 -156 L 252 78 Z" fill="${CHARCOAL}"/>
    <path d="M 0 -76 L -252 -156" stroke="${AMBER}" stroke-width="5"/>
    <path d="M 0 -76 L 252 -156" stroke="${AMBER}" stroke-width="5"/>
    <path d="M -208 -78 L -48 -22 M -208 -34 L -48 22 M -208 10 L -128 36 M 48 -22 L 208 -78 M 48 22 L 208 -34 M 128 36 L 208 10" stroke="${IVORY}" stroke-width="4"/>
    <rect x="-10" y="-70" width="20" height="220" fill="${CHARCOAL}"/>
  </g>
`;

const benefitsLandscape = () => {
  const W = 1200;
  const H = 630;
  const body = `
    <rect width="${W}" height="${H}" fill="${IVORY}"/>
    ${book(962, 302, 0.84)}
    ${brand(64, 48, true, 'THE DEMONSTRATED BENEFITS OF AI')}
    ${frameLines(true)}
    ${text(64, 176, 'THE DEMONSTRATED BENEFITS OF AI', { size: 18, fill: BRONZE, spacing: 2.4, weight: 700 })}
    ${lines(64, 288, 94, ['Benefits,', 'measured.'], {
      size: 88,
      fill: INK,
      family: SERIF,
      weight: 600,
    })}
    ${text(64, 478, 'Trials, clinics and adoption data.', { size: 22, fill: INK_SOFT })}
    ${footer(true)}
  `;
  return wrapSvg(W, H, body);
};

const benefitsSquare = () => {
  const W = 1080;
  const body = `
    <rect width="${W}" height="${W}" fill="${IVORY}"/>
    ${book(540, 780, 1.01)}
    ${brand(64, 54, true, 'DEMONSTRATED BENEFITS', 1016)}
    ${frameLines(true, 112)}
    ${text(64, 190, 'THE DEMONSTRATED BENEFITS OF AI', { size: 20, fill: BRONZE, spacing: 2.7, weight: 700 })}
    ${lines(64, 326, 106, ['Benefits,', 'measured.'], {
      size: 100,
      fill: INK,
      family: SERIF,
      weight: 600,
    })}
    ${text(64, 520, 'Trials, clinics and adoption data.', { size: 24, fill: INK_SOFT })}
    ${footerSquare(true, W)}
  `;
  return wrapSvg(W, W, body);
};

/* ------------------------------------------------------------------ */
/* 7. Cost of delay — hourglass                                       */
/* ------------------------------------------------------------------ */

const hourglass = (tx, ty, scale) => `
  <g transform="translate(${tx} ${ty}) scale(${scale})">
    <rect x="-160" y="-188" width="320" height="26" fill="${IVORY}"/>
    <rect x="-160" y="162" width="320" height="26" fill="${IVORY}"/>
    <path d="M -142 -148 C -142 -42 -42 -16 -8 0 C -42 16 -142 42 -142 148 L 142 148 C 142 42 42 16 8 0 C 42 -16 142 -42 142 -148 Z" fill="none" stroke="${IVORY}" stroke-width="8"/>
    <path d="M -112 -102 L 112 -102 C 98 -46 44 -18 10 0 L -10 0 C -44 -18 -98 -46 -112 -102 Z" fill="${AMBER}"/>
    <rect x="-5" y="4" width="10" height="100" fill="${AMBER}"/>
    <circle cx="0" cy="38" r="6" fill="${AMBER}"/>
    <circle cx="0" cy="66" r="6" fill="${AMBER}"/>
    <path d="M -142 148 C -130 94 -56 64 0 64 C 56 64 130 94 142 148 Z" fill="${AMBER}"/>
    <rect x="-160" y="-188" width="320" height="7" fill="${AMBER}"/>
    <rect x="-160" y="162" width="320" height="7" fill="${AMBER}"/>
  </g>
`;

const delayLandscape = () => {
  const W = 1200;
  const H = 630;
  const body = `
    <rect width="${W}" height="${H}" fill="${CHARCOAL}"/>
    ${hourglass(964, 306, 0.92)}
    ${brand(64, 48, false, 'THE OPPORTUNITY COST OF WAITING')}
    ${frameLines(false)}
    ${text(64, 176, 'THE OPPORTUNITY COST OF WAITING', { size: 18, fill: AMBER, spacing: 2.3, weight: 700 })}
    ${lines(64, 288, 94, ['Delay has', 'a cost.'], {
      size: 90,
      fill: IVORY,
      family: SERIF,
      weight: 600,
    })}
    ${lines(64, 478, 30, ['Benefits deferred are', 'benefits foregone.'], {
      size: 22,
      fill: IVORY_SOFT,
    })}
    ${footer(false)}
  `;
  return wrapSvg(W, H, body);
};

const delaySquare = () => {
  const W = 1080;
  const body = `
    <rect width="${W}" height="${W}" fill="${CHARCOAL}"/>
    ${hourglass(540, 760, 1.04)}
    ${brand(64, 54, false, 'COST OF DELAY', 1016)}
    ${frameLines(false, 112)}
    ${text(64, 190, 'THE OPPORTUNITY COST OF WAITING', { size: 20, fill: AMBER, spacing: 2.5, weight: 700 })}
    ${lines(64, 326, 106, ['Delay has', 'a cost.'], {
      size: 100,
      fill: IVORY,
      family: SERIF,
      weight: 600,
    })}
    ${text(64, 536, 'Benefits deferred are benefits foregone.', { size: 24, fill: IVORY_SOFT })}
    ${footerSquare(false, W)}
  `;
  return wrapSvg(W, W, body);
};

/* ------------------------------------------------------------------ */
/* 8. Principles — compass rose                                       */
/* ------------------------------------------------------------------ */

const compass = (tx, ty, scale) => {
  const ticks = Array.from({ length: 24 }, (_, index) => {
    const angle = (Math.PI * 2 * index) / 24;
    const inner = index % 2 === 0 ? 142 : 152;
    const outer = 170;
    return `<line x1="${Math.cos(angle) * inner}" y1="${Math.sin(angle) * inner}" x2="${Math.cos(angle) * outer}" y2="${Math.sin(angle) * outer}" stroke="${index % 2 === 0 ? AMBER : '#C9C2B2'}" stroke-width="${index % 2 === 0 ? 4 : 2}"/>`;
  }).join('');
  return `
    <g transform="translate(${tx} ${ty}) scale(${scale})">
      <circle cx="0" cy="0" r="180" fill="${CHARCOAL}"/>
      <circle cx="0" cy="0" r="176" fill="none" stroke="${AMBER}" stroke-width="4"/>
      ${ticks}
      <polygon points="0,-196 24,-20 0,0 -24,-20" fill="${AMBER}"/>
      <polygon points="0,196 24,20 0,0 -24,20" fill="${IVORY}"/>
      <polygon points="196,0 20,24 0,0 20,-24" fill="${IVORY}"/>
      <polygon points="-196,0 -20,24 0,0 -20,-24" fill="${IVORY}"/>
      <polygon points="118,-118 24,-12 0,0 12,-24" fill="${BRONZE}"/>
      <polygon points="-118,-118 -12,-24 0,0 -24,-12" fill="${BRONZE}"/>
      <polygon points="118,118 12,24 0,0 24,12" fill="${BRONZE}"/>
      <polygon points="-118,118 -24,12 0,0 -12,24" fill="${BRONZE}"/>
      <circle cx="0" cy="0" r="22" fill="${IVORY}"/>
      <circle cx="0" cy="0" r="9" fill="${AMBER}"/>
    </g>
  `;
};

const principlesLandscape = () => {
  const W = 1200;
  const H = 630;
  const body = `
    <rect width="${W}" height="${H}" fill="${IVORY}"/>
    ${compass(958, 306, 0.88)}
    ${brand(64, 48, true, 'PRINCIPLES FOR RESPONSIBLE ACCELERATION')}
    ${frameLines(true)}
    ${text(64, 176, 'PRINCIPLES FOR RESPONSIBLE ACCELERATION', { size: 18, fill: BRONZE, spacing: 2.1, weight: 700 })}
    ${lines(64, 288, 94, ['Accelerate with', 'principles.'], {
      size: 80,
      fill: INK,
      family: SERIF,
      weight: 600,
    })}
    ${text(64, 486, 'Enforce. Demonstrate. Protect. Accelerate.', { size: 22, fill: INK_SOFT })}
    ${footer(true)}
  `;
  return wrapSvg(W, H, body);
};

const principlesSquare = () => {
  const W = 1080;
  const body = `
    <rect width="${W}" height="${W}" fill="${IVORY}"/>
    ${compass(540, 736, 1.04)}
    ${brand(64, 54, true, 'RESPONSIBLE ACCELERATION', 1016)}
    ${frameLines(true, 112)}
    ${text(64, 190, 'PRINCIPLES FOR RESPONSIBLE ACCELERATION', { size: 20, fill: BRONZE, spacing: 2.4, weight: 700 })}
    ${lines(64, 326, 106, ['Accelerate with', 'principles.'], {
      size: 94,
      fill: INK,
      family: SERIF,
      weight: 600,
    })}
    ${text(64, 520, 'Enforce. Demonstrate. Protect. Accelerate.', { size: 24, fill: INK_SOFT })}
    ${footerSquare(true, W)}
  `;
  return wrapSvg(W, W, body);
};

/* ------------------------------------------------------------------ */

const cards = [
  {
    id: 'flagship',
    label: 'The Case for Acceleration — flagship',
    landscape: flagshipLandscape,
    square: flagshipSquare,
    landscapePath: 'public/social/og-case-for-acceleration.png',
    squarePath: 'public/social/acceleration/case-for-acceleration-square.png',
  },
  {
    id: 'news',
    label: 'AI Is Not Operating in a Legal Vacuum',
    landscape: newsLandscape,
    square: newsSquare,
    landscapePath:
      'editorial/research/case-for-acceleration/artwork/ai-not-operating-in-legal-vacuum-1200x630.png',
    squarePath:
      'editorial/research/case-for-acceleration/artwork/ai-not-operating-in-legal-vacuum-square.png',
  },
  {
    id: 'existing-laws',
    label: 'Existing laws and enforcement',
    landscape: lawsLandscape,
    square: lawsSquare,
    landscapePath: 'public/social/acceleration/existing-laws-1200x630.png',
    squarePath: 'public/social/acceleration/existing-laws-square.png',
  },
  {
    id: 'effective-altruism-funding',
    label: 'Effective altruism funding',
    landscape: fundingLandscape,
    square: fundingSquare,
    landscapePath: 'public/social/acceleration/effective-altruism-funding-1200x630.png',
    squarePath: 'public/social/acceleration/effective-altruism-funding-square.png',
  },
  {
    id: 'regulatory-capture',
    label: 'Regulatory capture and competition',
    landscape: captureLandscape,
    square: captureSquare,
    landscapePath: 'public/social/acceleration/regulatory-capture-1200x630.png',
    squarePath: 'public/social/acceleration/regulatory-capture-square.png',
  },
  {
    id: 'demonstrated-benefits',
    label: 'Demonstrated benefits',
    landscape: benefitsLandscape,
    square: benefitsSquare,
    landscapePath: 'public/social/acceleration/demonstrated-benefits-1200x630.png',
    squarePath: 'public/social/acceleration/demonstrated-benefits-square.png',
  },
  {
    id: 'cost-of-delay',
    label: 'The opportunity cost of delay',
    landscape: delayLandscape,
    square: delaySquare,
    landscapePath: 'public/social/acceleration/cost-of-delay-1200x630.png',
    squarePath: 'public/social/acceleration/cost-of-delay-square.png',
  },
  {
    id: 'principles',
    label: 'Principles for responsible acceleration',
    landscape: principlesLandscape,
    square: principlesSquare,
    landscapePath:
      'public/social/acceleration/responsible-acceleration-principles-1200x630.png',
    squarePath: 'public/social/acceleration/responsible-acceleration-principles-square.png',
  },
];

export { cards };

async function main() {
  const buffers = new Map();
  for (const card of cards) {
    for (const [kind, svgFn, width, height] of [
      ['landscape', card.landscape, 1200, 630],
      ['square', card.square, 1080, 1080],
    ]) {
      const png = await render(svgFn());
      const meta = await sharp(png).metadata();
      if (meta.width !== width || meta.height !== height) {
        throw new Error(
          `${card.id} ${kind}: expected ${width}x${height}, got ${meta.width}x${meta.height}`,
        );
      }
      const path = kind === 'landscape' ? card.landscapePath : card.squarePath;
      mkdirSync(dirname(path), { recursive: true });
      writeFileSync(path, png);
      buffers.set(`${card.id}:${kind}`, png);
      console.log(`wrote ${path} (${width}x${height}, ${png.length} bytes)`);
    }
  }

  await writeContactSheet(buffers);
}

async function writeContactSheet(buffers) {
  const W = 1800;
  const margin = 56;
  const gap = 36;
  const cellW = (W - margin * 2 - gap) / 2;
  const headerH = 150;
  const rowH = 326;
  const rows = Math.ceil(cards.length / 2);
  const H = headerH + rows * rowH + margin;
  const base = sharp({
    create: { width: W, height: H, channels: 4, background: IVORY },
  });
  const composites = [];
  const labels = [];
  labels.push(
    `<text x="${margin}" y="72" font-family="${SERIF}" font-size="48" font-weight="600" fill="${INK}">The Case for Acceleration</text>`,
    `<text x="${margin}" y="108" font-family="${SANS}" font-size="18" letter-spacing="2.4" font-weight="700" fill="${BRONZE}">ARTWORK CONTACT SHEET · LANDSCAPE 1200×630 + SQUARE 1080×1080</text>`,
  );
  for (const [index, card] of cards.entries()) {
    const col = index % 2;
    const row = Math.floor(index / 2);
    const x = margin + col * (cellW + gap);
    const y = headerH + row * rowH;
    const landscape = buffers.get(`${card.id}:landscape`);
    const square = buffers.get(`${card.id}:square`);
    const landW = 410;
    const landH = Math.round((landW * 630) / 1200);
    const sq = 214;
    const landBuf = await sharp(landscape).resize(landW, landH).png().toBuffer();
    const sqBuf = await sharp(square).resize(sq, sq).png().toBuffer();
    labels.push(
      `<text x="${x}" y="${y + 22}" font-family="${SANS}" font-size="17" font-weight="700" letter-spacing="1.1" fill="${INK}">${esc(card.label.toUpperCase())}</text>`,
    );
    composites.push({ input: landBuf, left: x, top: y + 36 });
    composites.push({ input: sqBuf, left: x + landW + 14, top: y + 36 });
  }
  const overlay = Buffer.from(
    wrapSvg(W, H, `<rect width="${W}" height="${H}" fill="none"/>${labels.join('')}`),
  );
  const out = await base
    .composite([...composites, { input: overlay, left: 0, top: 0 }])
    .png({ compressionLevel: 9 })
    .toBuffer();
  const sheetPath = 'editorial/research/case-for-acceleration/contact-sheet.png';
  writeFileSync(sheetPath, out);
  mkdirSync('artifacts/screenshots', { recursive: true });
  writeFileSync('artifacts/screenshots/acceleration-contact-sheet.png', out);
  console.log(`wrote ${sheetPath} (${W}x${H}, ${out.length} bytes)`);
}

if (import.meta.main) await main();
