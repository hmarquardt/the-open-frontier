#!/usr/bin/env node
/**
 * Rendered-browser verification.
 *
 * Static analysis cannot see layout. This script serves `dist/` and drives a real
 * Chromium to check the things the standard requires a browser for: zero
 * horizontal overflow at five widths, a visible focus ring on keyboard focus,
 * 44px primary interaction targets, WCAG AA text contrast computed from the
 * actual rendered colours, and a clean console. It also writes diagnostic
 * viewport screenshots to `artifacts/screenshots/` so a human can look. Capture
 * failures are reported as warnings and never fail functional checks.
 *
 * Usage: node scripts/check-browser.mjs [--screenshots-only]
 */
import { createServer } from 'node:http';
import { readFileSync, existsSync, mkdirSync, statSync } from 'node:fs';
import { extname, join, normalize } from 'node:path';
import { checkCivicBrowser } from './check-civic-browser.mjs';
import { chromium } from '@playwright/test';

const DIST = 'dist';
const csp = readFileSync('public/_headers', 'utf8').match(/Content-Security-Policy: (.+)/)?.[1];
const PORT = 4399;
const ORIGIN = `http://127.0.0.1:${PORT}`;
const SHOT_DIR = 'artifacts/screenshots';
const SCREENSHOT_TIMEOUT_MS = 15_000;
const VIEWPORTS = [
  { name: 'mobile-320', width: 320, height: 720 },
  { name: 'mobile-390', width: 390, height: 844 },
  { name: 'tablet-768', width: 768, height: 1024 },
  { name: 'laptop-1024', width: 1024, height: 768 },
  { name: 'desktop-1440', width: 1440, height: 900 },
  { name: 'wide-1920', width: 1920, height: 1080 },
];

const ROUTES = [
  '/',
  '/case-for-acceleration/',
  '/ledger/',
  '/civic-response/',
  '/ledger/december-2026-ai-governance-timeline/',
  '/ledger/intelligence-belongs-to-everyone/',
  '/dossier/',
  '/dossier/frontier-pacing-proposal/',
  '/influence-map/',
  '/evidence-library/',
  '/methodology/',
  '/follow-the-money/',
  '/legislation-tracker/',
  '/about/',
  '/funding/',
  '/404/',
];

const MIME = {
  '.html': 'text/html; charset=utf-8',
  '.css': 'text/css; charset=utf-8',
  '.js': 'text/javascript; charset=utf-8',
  '.png': 'image/png',
  '.svg': 'image/svg+xml',
  '.xml': 'application/xml; charset=utf-8',
  '.txt': 'text/plain; charset=utf-8',
};

const results = [];
const record = (check, ok, detail) => {
  results.push({ check, ok, detail });
  console.log(`[${ok ? 'PASS' : 'FAIL'}] ${check}${detail ? ` — ${detail}` : ''}`);
};

const diagnosticScreenshotFailures = [];
const formatError = (error) =>
  error instanceof Error ? `${error.name}: ${error.message.split('\n')[0]}` : String(error);

/** Diagnostic captures are bounded, viewport-only and never fail functional checks. */
const captureDiagnostic = async (target, path) => {
  let url = 'unknown URL';
  try {
    const isPage = typeof target.url === 'function';
    const page = isPage ? target : target.page();
    url = page.url();
    await target.screenshot({
      path,
      timeout: SCREENSHOT_TIMEOUT_MS,
      animations: 'disabled',
      ...(isPage ? { fullPage: false } : {}),
    });
  } catch (error) {
    const failure = { path, url, detail: formatError(error) };
    diagnosticScreenshotFailures.push(failure);
    console.warn(
      `[WARN] diagnostic screenshot failed: ${failure.path} (${failure.url}): ${failure.detail}`,
    );
  }
};

const serve = () =>
  new Promise((resolve) => {
    const server = createServer((request, response) => {
      if (csp) response.setHeader('Content-Security-Policy', csp);
      const rawPath = decodeURIComponent((request.url ?? '/').split('?')[0]);
      let filePath = join(DIST, normalize(rawPath));
      if (existsSync(filePath) && statSync(filePath).isDirectory()) {
        filePath = join(filePath, 'index.html');
      }
      if (!existsSync(filePath) && existsSync(`${filePath}.html`)) {
        filePath = `${filePath}.html`;
      }
      if (!existsSync(filePath)) {
        const notFound = join(DIST, '404.html');
        response.writeHead(404, { 'Content-Type': MIME['.html'] });
        response.end(existsSync(notFound) ? readFileSync(notFound) : 'Not found');
        return;
      }
      response.writeHead(200, {
        'Content-Type': MIME[extname(filePath)] ?? 'application/octet-stream',
      });
      response.end(readFileSync(filePath));
    });
    server.listen(PORT, '127.0.0.1', () => resolve(server));
  });

/** Contrast probe, evaluated inside the page against real computed styles. */
const CONTRAST_PROBE = `(() => {
  const parse = (value) => {
    const nums = String(value).match(/[\\d.]+/g);
    if (!nums) return null;
    return { r: Number(nums[0]), g: Number(nums[1]), b: Number(nums[2]), a: nums[3] === undefined ? 1 : Number(nums[3]) };
  };
  const lum = ({ r, g, b }) => {
    const channel = (c) => {
      const v = c / 255;
      return v <= 0.03928 ? v / 12.92 : Math.pow((v + 0.055) / 1.055, 2.4);
    };
    return 0.2126 * channel(r) + 0.7152 * channel(g) + 0.0722 * channel(b);
  };
  const ratio = (a, b) => {
    const [l1, l2] = [lum(a), lum(b)].sort((x, y) => y - x);
    return (l1 + 0.05) / (l2 + 0.05);
  };
  const backgroundOf = (element) => {
    let node = element;
    while (node && node !== document.documentElement) {
      const bg = parse(getComputedStyle(node).backgroundColor);
      if (bg && bg.a > 0.9) return bg;
      node = node.parentElement;
    }
    return { r: 18, g: 17, b: 15, a: 1 };
  };
  const selectors = [
    '.hero h1', '.hero__lede', '.hero__meta', 'main p', '.page-head__lede',
    '.page-head__count', '.record__body', '.record__meta', '.record__title', '.index-list__blurb',
    '.site-nav a', '.site-footer a', '.site-footer__statement', '.chip', 'th', 'td', 'caption',
    '.empty p', '.epistemic-note', '.prose li', '.brand__tagline', '.article-head__meta',
    '.meta-list dt', '.civic-meta', '.civic-article__bill', '.civic-button',
    '.civic-question__check', '.civic-topic summary', '.civic-federal > summary',
    '.theme-choice__label', '.theme-choice__hint',
  ];
  const out = [];
  for (const selector of selectors) {
    for (const element of document.querySelectorAll(selector)) {
      const style = getComputedStyle(element);
      const fg = parse(style.color);
      if (!fg) continue;
      const value = ratio(fg, backgroundOf(element));
      const size = parseFloat(style.fontSize);
      const weight = Number(style.fontWeight) || 400;
      const large = size >= 24 || (size >= 18.66 && weight >= 700);
      const threshold = large ? 3 : 4.5;
      if (value + 0.01 < threshold) {
        out.push({ selector, value: Number(value.toFixed(2)), threshold, size, weight });
      }
      break;
    }
  }
  return out;
})()`;

const OVERFLOW_PROBE = `(() => {
  const de = document.documentElement;
  const offenders = [];
  for (const element of document.querySelectorAll('body *')) {
    const rect = element.getBoundingClientRect();
    if (rect.width === 0) continue;
    if (rect.right > de.clientWidth + 1.5) {
      offenders.push({ tag: element.tagName.toLowerCase(), cls: String(element.className || '').slice(0, 40) });
      if (offenders.length > 4) break;
    }
  }
  return { scrollWidth: de.scrollWidth, clientWidth: de.clientWidth, offenders };
})()`;

const server = await serve();
let browser;
try {
  browser = await chromium.launch();
  const screenshotsOnly = process.argv.includes('--screenshots-only');

  mkdirSync(SHOT_DIR, { recursive: true });

  const consoleErrors = [];
  const overflowFailures = [];
  const contrastFailures = [];
  const errorPageStatus = [];
  const themeFailures = [];

  /** Runs the page matrix for one appearance. */
  const verifyThemes = async ({ theme, viewports, probeContrast }) => {
    for (const viewport of viewports) {
      const context = await browser.newContext({
        viewport: { width: viewport.width, height: viewport.height },
        deviceScaleFactor: 1,
        reducedMotion: 'reduce',
      });
      try {
        const page = await context.newPage();
        // A stored reading preference, exactly as a returning reader would have it.
        await page.addInitScript((value) => {
          try {
            window.localStorage.setItem('tof.theme', value);
          } catch {
            /* storage unavailable: the default applies */
          }
        }, theme);
        let currentRoute = '/';
        page.on('console', (message) => {
          if (message.type() !== 'error') return;
          // The error page is served with HTTP 404 by design; that response is
          // asserted explicitly below, not treated as a console failure.
          if (currentRoute === '/404/' && /status of 404/.test(message.text())) return;
          consoleErrors.push(`${viewport.name}[${theme}] ${currentRoute}: ${message.text()}`);
        });
        page.on('pageerror', (error) =>
          consoleErrors.push(`${viewport.name}[${theme}] ${currentRoute}: ${error.message}`),
        );

        for (const route of ROUTES) {
          currentRoute = route;
          const response = await page.goto(`${ORIGIN}${route}`, { waitUntil: 'load' });
          if (route === '/404/' && response?.status() !== 404) {
            errorPageStatus.push(
              `${viewport.name}[${theme}]: /404/ returned ${response?.status()}`,
            );
          }
          const overflow = await page.evaluate(OVERFLOW_PROBE);
          if (overflow.scrollWidth > overflow.clientWidth + 1) {
            overflowFailures.push(
              `${viewport.name}[${theme}] ${route}: ${overflow.scrollWidth} > ${overflow.clientWidth} ${JSON.stringify(overflow.offenders)}`,
            );
          }
          const applied = await page.evaluate(() => ({
            theme: document.documentElement.dataset.theme,
            preference: document.documentElement.dataset.themePreference,
            scheme: getComputedStyle(document.documentElement).colorScheme,
          }));
          if (applied.theme !== theme || applied.preference !== theme)
            themeFailures.push(`${viewport.name} ${route}: applied ${JSON.stringify(applied)}`);
          if (!applied.scheme.includes(theme === 'dark' ? 'dark' : 'light'))
            themeFailures.push(`${viewport.name} ${route}: color-scheme ${applied.scheme}`);
          if (probeContrast && !screenshotsOnly) {
            for (const item of await page.evaluate(CONTRAST_PROBE)) {
              contrastFailures.push(
                `${viewport.name}[${theme}] ${route} ${item.selector}: ${item.value} < ${item.threshold}`,
              );
            }
          }
        }

        await page.goto(`${ORIGIN}/`, { waitUntil: 'load' });
        await captureDiagnostic(page, join(SHOT_DIR, `home-${viewport.name}-${theme}.png`));
      } finally {
        await context.close();
      }
    }
  };

  // The default appearance everywhere; the dark appearance at the two widths this
  // project treats as its principal reading sizes.
  await verifyThemes({ theme: 'light', viewports: VIEWPORTS, probeContrast: true });
  await verifyThemes({
    theme: 'dark',
    viewports: VIEWPORTS.filter((viewport) =>
      ['mobile-390', 'desktop-1440'].includes(viewport.name),
    ),
    probeContrast: true,
  });

  record(
    'layout: zero horizontal overflow',
    overflowFailures.length === 0,
    overflowFailures.slice(0, 4).join(' | ') ||
      `${VIEWPORTS.length} widths x ${ROUTES.length} routes, both appearances`,
  );
  record(
    'contrast: WCAG AA from rendered colours',
    contrastFailures.length === 0,
    contrastFailures.slice(0, 6).join(' | ') || 'all probed pairs pass in both appearances',
  );
  record(
    'theme: stored appearance applied with no mismatch',
    themeFailures.length === 0,
    themeFailures.slice(0, 4).join(' | ') || 'ivory and charcoal, incl. color-scheme',
  );
  record(
    'console: no errors',
    consoleErrors.length === 0,
    consoleErrors.slice(0, 4).join(' | ') || 'clean',
  );
  record(
    'error page: serves HTTP 404',
    errorPageStatus.length === 0,
    errorPageStatus.join(' | ') || '404 status confirmed at every width',
  );

  // Keyboard focus visibility and interaction target size.
  const focusFailures = [];
  const context = await browser.newContext({ viewport: { width: 1280, height: 900 } });
  try {
    const page = await context.newPage();
    await page.goto(`${ORIGIN}/`, { waitUntil: 'load' });

    let focusStops = 0;
    for (let step = 0; step < 6; step += 1) {
      await page.keyboard.press('Tab');
      const focused = await page.evaluate(() => {
        const element = document.activeElement;
        if (!element || element === document.body) return null;
        const style = getComputedStyle(element);
        return {
          tag: element.tagName.toLowerCase(),
          label: (element.textContent || '').trim().slice(0, 40),
          outlineWidth: parseFloat(style.outlineWidth) || 0,
          outlineStyle: style.outlineStyle,
        };
      });
      if (!focused) continue;
      focusStops += 1;
      if (focused.outlineWidth < 2 || focused.outlineStyle === 'none') {
        focusFailures.push(
          `${focused.tag} "${focused.label}": ${focused.outlineStyle} ${focused.outlineWidth}px`,
        );
      }
    }
    record(
      'focus: visible ring on keyboard focus',
      focusFailures.length === 0 && focusStops > 0,
      focusFailures.join(' | ') || `${focusStops} tab stops probed`,
    );

    const targets = await page.evaluate(() => {
      const selectors = [
        '.site-nav a',
        '.brand',
        '.site-footer a',
        '.index-list a',
        '.skip-link',
        '.theme-choice__option',
        '.civic-actions .civic-button',
      ];
      const small = [];
      for (const selector of selectors) {
        for (const element of document.querySelectorAll(selector)) {
          const rect = element.getBoundingClientRect();
          if (rect.width === 0 && rect.height === 0) continue;
          if (rect.height < 43.5) {
            small.push({
              selector,
              text: (element.textContent || '').trim().slice(0, 28),
              height: Math.round(rect.height),
            });
          }
        }
      }
      return small;
    });
    record(
      'targets: 44px primary interaction targets',
      targets.length === 0,
      targets
        .slice(0, 5)
        .map((item) => `${item.selector} "${item.text}" ${item.height}px`)
        .join(' | ') || 'all primary targets >= 44px',
    );

    // Reading-appearance control: default, persistence and system-follow behaviour.
    const themeOutcomes = [];
    {
      const toggleContext = await browser.newContext({
        viewport: { width: 1280, height: 900 },
      });
      try {
        const togglePage = await toggleContext.newPage();
        await togglePage.goto(`${ORIGIN}/`, { waitUntil: 'load' });
        const initial = await togglePage.evaluate(() => ({
          theme: document.documentElement.dataset.theme,
          preference: document.documentElement.dataset.themePreference,
          checked: document.querySelector('input[name="theme"]:checked')?.value,
        }));
        if (
          initial.theme !== 'light' ||
          initial.preference !== 'light' ||
          initial.checked !== 'light'
        )
          themeOutcomes.push(`default ${JSON.stringify(initial)}`);

        await togglePage.getByRole('radio', { name: /Charcoal/ }).check();
        const chosen = await togglePage.evaluate(() => ({
          theme: document.documentElement.dataset.theme,
          stored: window.localStorage.getItem('tof.theme'),
        }));
        if (chosen.theme !== 'dark' || chosen.stored !== 'dark')
          themeOutcomes.push(`choice ${JSON.stringify(chosen)}`);

        await togglePage.reload({ waitUntil: 'load' });
        const persisted = await togglePage.evaluate(
          () => document.documentElement.dataset.theme,
        );
        if (persisted !== 'dark') themeOutcomes.push(`reload ${persisted}`);

        await togglePage.emulateMedia({ colorScheme: 'light' });
        await togglePage.getByRole('radio', { name: /Match system/ }).check();
        const systemLight = await togglePage.evaluate(
          () => document.documentElement.dataset.theme,
        );
        await togglePage.emulateMedia({ colorScheme: 'dark' });
        await togglePage
          .waitForFunction(() => document.documentElement.dataset.theme === 'dark', undefined, {
            timeout: 2000,
          })
          .catch(() => {});
        const systemDark = await togglePage.evaluate(
          () => document.documentElement.dataset.theme,
        );
        if (systemLight !== 'light' || systemDark !== 'dark')
          themeOutcomes.push(`system ${systemLight}/${systemDark}`);

        await togglePage.evaluate(() => window.localStorage.removeItem('tof.theme'));
      } finally {
        await toggleContext.close();
      }
    }
    record(
      'theme control: default, persistence and system follow',
      themeOutcomes.length === 0,
      themeOutcomes.join(' | ') || 'ivory default, charcoal persisted, system honoured',
    );

    await captureDiagnostic(page, join(SHOT_DIR, 'home-keyboard-focus.png'));
    await page.goto(`${ORIGIN}/ledger/intelligence-belongs-to-everyone/`, {
      waitUntil: 'load',
    });
    await captureDiagnostic(page, join(SHOT_DIR, 'article-intelligence.png'));
    await page.goto(`${ORIGIN}/evidence-library/`, { waitUntil: 'load' });
    await captureDiagnostic(page, join(SHOT_DIR, 'evidence-library.png'));
    await page.goto(`${ORIGIN}/case-for-acceleration/`, { waitUntil: 'load' });
    await captureDiagnostic(page, join(SHOT_DIR, 'case-for-acceleration-desktop.png'));
    await page.goto(`${ORIGIN}/influence-map/`, { waitUntil: 'load' });
    await captureDiagnostic(page, join(SHOT_DIR, 'influence-map.png'));
    await page.goto(`${ORIGIN}/funding/`, { waitUntil: 'load' });
    await captureDiagnostic(page, join(SHOT_DIR, 'funding.png'));
  } finally {
    await context.close();
  }

  // Research feature: no-JS fallback, progressive enhancement and deep links.
  const featureOutcomes = [];
  {
    const noJsContext = await browser.newContext({
      viewport: { width: 390, height: 844 },
      javaScriptEnabled: false,
    });
    try {
      const noJsPage = await noJsContext.newPage();
      await noJsPage.goto(`${ORIGIN}/case-for-acceleration/`, { waitUntil: 'load' });
      const noJs = await noJsPage.evaluate(() => ({
        h1: document.querySelectorAll('h1').length,
        sections: document.querySelectorAll('.feature-section').length,
        cards: document.querySelectorAll('[data-citation-card]').length,
        controlsHidden: document.getElementById('citation-controls')?.hidden === true,
        firstClaimVisible:
          (document.querySelector('.claim-block__text')?.textContent ?? '').length > 20,
      }));
      if (noJs.h1 !== 1) featureOutcomes.push(`no-js h1=${noJs.h1}`);
      if (noJs.sections < 9) featureOutcomes.push(`no-js sections=${noJs.sections}`);
      if (noJs.cards < 50) featureOutcomes.push(`no-js cards=${noJs.cards}`);
      if (!noJs.controlsHidden) featureOutcomes.push('no-js filter controls were visible');
      if (!noJs.firstClaimVisible) featureOutcomes.push('no-js claim text missing');
      await captureDiagnostic(
        noJsPage,
        join(SHOT_DIR, 'case-for-acceleration-mobile-nojs.png'),
      );
    } finally {
      await noJsContext.close();
    }

    const jsContext = await browser.newContext({ viewport: { width: 1440, height: 900 } });
    try {
      const jsPage = await jsContext.newPage();
      await jsPage.goto(`${ORIGIN}/case-for-acceleration/`, { waitUntil: 'load' });
      await jsPage.waitForFunction(
        () => document.getElementById('citation-controls')?.hidden === false,
        undefined,
        { timeout: 3000 },
      );
      const total = await jsPage.locator('[data-citation-card]').count();
      await jsPage.locator('#citation-search').fill('METR');
      await jsPage.waitForTimeout(100);
      const filtered = await jsPage.locator('[data-citation-card]:visible').count();
      if (!(filtered > 0 && filtered < total)) {
        featureOutcomes.push(`filter METR yielded ${filtered}/${total}`);
      }
      await jsPage.locator('#citation-search').fill('');
      await jsPage.locator('#citation-tier').selectOption('secondary');
      await jsPage.waitForTimeout(100);
      const secondary = await jsPage.locator('[data-citation-card]:visible').count();
      if (secondary < 1 || secondary >= total) {
        featureOutcomes.push(`tier filter yielded ${secondary}/${total}`);
      }
      const artwork = await jsPage.evaluate(async () => {
        const images = Array.from(document.querySelectorAll('#artwork img'));
        for (const image of images) image.setAttribute('loading', 'eager');
        await Promise.all(images.map((image) => image.decode().catch(() => undefined)));
        return {
          count: images.length,
          loaded: images.every(
            (image) =>
              image.complete && image.naturalWidth === 1200 && image.naturalHeight === 630,
          ),
          downloads: document.querySelectorAll('#artwork a[download]').length,
        };
      });
      if (artwork.count < 7 || !artwork.loaded) {
        featureOutcomes.push(`artwork images ${JSON.stringify(artwork)}`);
      }
      if (artwork.downloads < 14) {
        featureOutcomes.push(`artwork downloads=${artwork.downloads}`);
      }
      await jsPage.goto(`${ORIGIN}/case-for-acceleration/#EV-900001`, { waitUntil: 'load' });
      await jsPage.waitForFunction(
        () => document.getElementById('EV-900001')?.querySelector('details')?.open === true,
        undefined,
        { timeout: 3000 },
      );
      await jsPage.goto(`${ORIGIN}/case-for-acceleration/`, { waitUntil: 'load' });
      await captureDiagnostic(jsPage, join(SHOT_DIR, 'case-for-acceleration-desktop.png'));
      await captureDiagnostic(
        jsPage.locator('#artwork'),
        join(SHOT_DIR, 'case-for-acceleration-artwork.png'),
      );
    } finally {
      await jsContext.close();
    }
  }
  record(
    'feature: no-js fallback, filters and deep links',
    featureOutcomes.length === 0,
    featureOutcomes.join(' | ') || 'sections, citations, filters and hash deep links verified',
  );

  if (!screenshotsOnly) {
    try {
      await checkCivicBrowser(browser, ORIGIN, SHOT_DIR, captureDiagnostic);
      record('civic interaction, privacy and draft exclusion', true, 'desktop and mobile');
    } catch (error) {
      record(
        'civic interaction, privacy and draft exclusion',
        false,
        String(error.stack ?? error),
      );
    }
  }
  const failed = results.filter((result) => !result.ok);
  console.log(`\n${results.length - failed.length}/${results.length} browser checks passed.`);
  console.log(`Screenshots written to ${SHOT_DIR}`);
  if (diagnosticScreenshotFailures.length > 0) {
    console.warn(
      `[WARN] ${diagnosticScreenshotFailures.length} diagnostic screenshot capture(s) failed; functional browser checks are unaffected.`,
    );
  }
  if (failed.length > 0) process.exitCode = 1;
} finally {
  await browser?.close().catch((error) => {
    console.warn(`[WARN] failed to close browser cleanly: ${formatError(error)}`);
  });
  server.closeAllConnections?.();
  await new Promise((resolve) => server.close(() => resolve()));
}
