#!/usr/bin/env node
/**
 * Reproducible source retrieval (Phase 1.1, Task 9).
 *
 * Some official sources refuse plain HTTP clients but serve a normal browser
 * session. This script performs an authorized retrieval in headless Chromium,
 * records the retrieval metadata a citation needs (timestamp, exact URL, HTTP
 * status, document version strings, content hash), and writes the extracted
 * *text* to a scratch directory for analysis.
 *
 * It deliberately does not commit or republish the retrieved documents: the
 * repository stores hashes, metadata and short excerpts, not third-party content.
 *
 * Usage: node scripts/fetch-source.mjs [--out <dir>]
 */
import { createHash } from 'node:crypto';
import { mkdirSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';
import { chromium } from '@playwright/test';

const TARGETS = [
  {
    id: 'leginfo-ab1-introduced',
    url: 'https://leginfo.legislature.ca.gov/faces/billTextClient.xhtml?bill_id=202720280AB1',
    note: 'AB 1 as introduced, California Legislative Information (official record)',
  },
  {
    id: 'leginfo-sb27-introduced',
    url: 'https://leginfo.legislature.ca.gov/faces/billTextClient.xhtml?bill_id=202720280SB27',
    note: 'SB 27 as introduced, California Legislative Information (official record)',
  },
  {
    id: 'leginfo-ab1-status',
    url: 'https://leginfo.legislature.ca.gov/faces/billStatusClient.xhtml?bill_id=202720280AB1',
    note: 'AB 1 status and history, official record',
  },
  {
    id: 'leginfo-sb27-status',
    url: 'https://leginfo.legislature.ca.gov/faces/billStatusClient.xhtml?bill_id=202720280SB27',
    note: 'SB 27 status and history, official record',
  },
  {
    id: 'amodei-pace-part-2',
    url: 'https://darioamodei.com/post/we-must-pace-the-frontier-part-2',
    note: 'Essay by Anthropic chief executive',
  },
];

const outIndex = process.argv.indexOf('--out');
const OUT = outIndex > -1 ? process.argv[outIndex + 1] : 'artifacts/sources';

mkdirSync(OUT, { recursive: true });

const browser = await chromium.launch();
const context = await browser.newContext({
  userAgent:
    'Mozilla/5.0 (Macintosh; Intel Mac OS X 10_15_7) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/141.0.0.0 Safari/537.36',
});
const page = await context.newPage();

const manifest = [];

for (const target of TARGETS) {
  const retrievedAt = new Date().toISOString();
  try {
    const response = await page.goto(target.url, {
      waitUntil: 'domcontentloaded',
      timeout: 60000,
    });
    await page.waitForTimeout(1500);
    const status = response?.status() ?? 0;
    const title = await page.title();
    const text = (await page.evaluate(() => document.body?.innerText ?? ''))
      .replace(/[ \t]+/g, ' ')
      .replace(/\n{3,}/g, '\n\n')
      .trim();
    const hash = createHash('sha256').update(text, 'utf8').digest('hex');

    writeFileSync(join(OUT, `${target.id}.txt`), `${text}\n`, 'utf8');

    manifest.push({
      id: target.id,
      url: target.url,
      note: target.note,
      retrievedAt,
      httpStatus: status,
      pageTitle: title,
      textBytes: Buffer.byteLength(text, 'utf8'),
      sha256: hash,
      versionMarkers: [...new Set(text.match(/\b\d{2}\/\d{2}\/\d{2}\b/g) ?? [])].slice(0, 6),
    });
    console.log(
      `ok   ${target.id}  HTTP ${status}  ${text.length} chars  ${hash.slice(0, 12)}`,
    );
  } catch (error) {
    manifest.push({
      id: target.id,
      url: target.url,
      note: target.note,
      retrievedAt,
      httpStatus: 0,
      error: String(error.message).slice(0, 200),
    });
    console.log(`FAIL ${target.id}: ${String(error.message).slice(0, 120)}`);
  }
}

writeFileSync(join(OUT, 'manifest.json'), `${JSON.stringify(manifest, null, 2)}\n`, 'utf8');
console.log(`\nmanifest written to ${OUT}/manifest.json`);
await browser.close();
