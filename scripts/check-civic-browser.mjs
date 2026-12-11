import assert from 'node:assert/strict';
import { readFile } from 'node:fs/promises';
import { join } from 'node:path';
import directory from '../src/data/civic/directory.json' with { type: 'json' };
import { activeSnapshot, officeIsStale } from '../src/lib/civic-browser.ts';

const snapshot = directory.snapshots.find((item) => item.congress === 119);
const rollover = Date.parse(snapshot.effectiveUntil);
const verifiedTime = new Date(
  Math.min(Date.parse(snapshot.recordedOn + 'T18:00:00Z'), rollover - 3_600_000),
);
const staleTime = new Date(rollover - 60_000);
const houseOffice = snapshot.offices.find(
  (office) =>
    office.chamber === 'house' &&
    office.state === 'CA' &&
    office.channels.some((c) => c.kind === 'contact'),
);
const vacancy = snapshot.vacancies[0];

export async function checkCivicBrowser(browser, origin, shots) {
  for (const width of [390, 1440]) {
    const context = await browser.newContext({
      viewport: { width, height: 900 },
      acceptDownloads: true,
      permissions: ['clipboard-read', 'clipboard-write'],
    });
    try {
      const page = await context.newPage();
      await page.clock.setFixedTime(verifiedTime);
      const errors = [];
      page.on('pageerror', (error) => errors.push(error.message));
      await page.goto(origin + '/civic-response/', { waitUntil: 'networkidle' });
      await page.screenshot({
        path: join(shots, `civic-response-${width}.png`),
        fullPage: true,
      });
      await checkShortcutContrast(page);
      assert.equal(await page.locator('[data-civic-topic]:checked').count(), 0);
      assert.equal(await page.locator('#civic-message').inputValue(), '');
      await page.locator('#civic-build').click();
      assert.match(
        await page.locator('#civic-draft-status').innerText(),
        /choose at least one/,
      );
      await page.locator('#civic-search').fill('no office has this name');
      assert.match(
        await page.locator('#civic-results-status').innerText(),
        /No verified offices match/,
      );
      await page.locator('#civic-search').fill('');
      if (vacancy) {
        await page.locator('#civic-state').selectOption(vacancy.state);
        await page.locator('#civic-district').selectOption(String(vacancy.district));
        assert.match(await page.locator('#civic-results-status').innerText(), /vacant/);
        assert.equal(
          await page.locator('#civic-results li').count(),
          snapshot.offices.filter((o) => o.state === vacancy.state && o.chamber === 'senate')
            .length,
        );
      }
      await page.locator('#civic-state').selectOption(houseOffice.state);
      await page.locator('#civic-district').selectOption(String(houseOffice.district));
      await page.locator('#civic-chamber').selectOption('house');
      assert.equal(await page.locator('#civic-results li').count(), 1);
      await page.getByRole('button', { name: 'Use in composer' }).click();
      assert.equal(
        await page.locator('#civic-subject').evaluate((el) => el === document.activeElement),
        true,
      );
      await page.keyboard.press('Tab');
      assert.equal(
        await page
          .locator('#civic-position')
          .evaluate(
            (el) =>
              el === document.activeElement && getComputedStyle(el).outlineStyle !== 'none',
          ),
        true,
      );

      // After the page loads, composing, copying, downloading and selecting topics
      // do not request anything. Explicit offsite contact navigation is separate.
      const requests = [];
      page.on('request', (request) => requests.push(request.url()));
      await page.locator('#civic-subject').fill('Civic audit test subject');
      await page.locator('#civic-position').fill('Private audit test position');
      await page.locator('#civic-context').fill('Private audit test context');
      await page.getByText('Choose topics', { exact: false }).first().click();
      await page.locator('[data-civic-topic][value="privacy-civil-liberties"]').check();
      await page.locator('#civic-build').click();
      assert.match(
        await page.locator('#civic-message').inputValue(),
        /Private audit test position/,
      );
      await page.locator('#civic-message').fill('Edited audit test message');
      await page.locator('#civic-copy').click();
      assert.equal(
        await page.evaluate(() => navigator.clipboard.readText()),
        'Edited audit test message',
      );
      const downloadable = page.waitForEvent('download');
      await page.locator('#civic-download').click();
      const download = await downloadable;
      assert.match(
        await readFile(await download.path(), 'utf8'),
        /Civic audit test subject\n\nEdited audit test message/,
      );
      await page.locator('#civic-phone').click();
      assert.match(
        await page.locator('#civic-message').inputValue(),
        /calling about Civic audit test subject/,
      );
      await page.locator('#civic-remember').check();
      assert.deepEqual(
        await page.evaluate(() =>
          JSON.parse(window.localStorage.getItem('tof.civic.directory.v1')),
        ),
        { state: houseOffice.state, district: String(houseOffice.district) },
      );
      assert.deepEqual(requests, []);
      assert.deepEqual(errors, []);
      assert.ok(
        await page.evaluate(
          () => document.documentElement.scrollWidth === document.documentElement.clientWidth,
        ),
      );
      const small = await page
        .locator('main .civic-button:visible, main select:visible, main textarea:visible')
        .evaluateAll(
          (els) => els.filter((el) => el.getBoundingClientRect().height < 44).length,
        );
      assert.equal(small, 0);
      // Keep screenshots free of drafted text.
      await page.reload({ waitUntil: 'networkidle' });
      assert.equal(await page.locator('#civic-message').inputValue(), '');
      await page
        .locator('#civic-results')
        .screenshot({ path: join(shots, `civic-directory-${width}.png`) });
      await page
        .locator('#composer')
        .screenshot({ path: join(shots, `civic-composer-${width}.png`) });
    } finally {
      await context.close();
    }
  }

  await checkAnalyticsIsolation(browser, origin);
  await checkRollover(browser, origin, shots);

  const context = await browser.newContext();
  try {
    await context.addInitScript(() => {
      Object.defineProperty(window, 'localStorage', {
        get() {
          throw new Error('Storage unavailable');
        },
      });
    });
    const page = await context.newPage();
    await page.clock.setFixedTime(staleTime);
    await page.goto(origin + '/civic-response/', { waitUntil: 'networkidle' });
    assert.match(
      await page.locator('#civic-storage').innerText(),
      /preferences are unavailable/,
    );
    await page.locator('#civic-state').selectOption('AK');
    if (
      snapshot.offices
        .filter((office) => office.state === 'AK')
        .every((office) => officeIsStale(snapshot, office, +staleTime))
    ) {
      assert.match(
        await page.locator('#civic-results').innerText(),
        /roster may be out of date/,
      );
      assert.equal(await page.locator('#civic-results a[href^="tel:"]').count(), 0);
      assert.ok(
        await page
          .locator('#civic-results')
          .getByRole('link', { name: 'Official chamber directory' })
          .count(),
      );
    }
    await page.locator('#civic-position').fill('Still usable.');
    await page.locator('#civic-build').click();
    assert.match(await page.locator('#civic-message').inputValue(), /Still usable/);
    await page.goto(origin + '/ledger/december-2026-ai-governance-timeline/', {
      waitUntil: 'networkidle',
    });
    assert.equal(await page.locator('#article-civic').count(), 1);
    await page.locator('.civic-article').screenshot({ path: join(shots, 'civic-article.png') });
    await page.goto(origin + '/ledger/intelligence-belongs-to-everyone/', {
      waitUntil: 'networkidle',
    });
    assert.equal(await page.locator('#article-civic').count(), 0);
    for (const slug of [
      'trace-act-ai-platform-registration',
      'black-forest-labs-house-ai-policy-testimony',
      'house-cyber-defense-authorized-ai-testing',
    ]) {
      assert.equal((await page.request.get(origin + '/ledger/' + slug + '/')).status(), 404);
      for (const feed of ['sitemap.xml', 'rss.xml'])
        assert.doesNotMatch(
          await (await page.request.get(origin + '/' + feed)).text(),
          new RegExp(slug),
        );
    }
  } finally {
    await context.close();
  }
}

function relativeLuminance(color) {
  const [red, green, blue] = color
    .match(/\d+(?:\.\d+)?/g)
    .slice(0, 3)
    .map((channel) => {
      const sRGB = Number(channel) / 255;
      return sRGB <= 0.04045 ? sRGB / 12.92 : ((sRGB + 0.055) / 1.055) ** 2.4;
    });
  return 0.2126 * red + 0.7152 * green + 0.0722 * blue;
}

async function checkShortcutPaints(link, event, interact, describe) {
  // Read the synchronous paint values from the event and keep sampling frames
  // past the site's 120 ms link transition in both directions.
  await link.evaluate((element, type) => {
    element.shortcutPaints = new Promise((resolve) => {
      element.addEventListener(
        type,
        () => {
          const start = window.performance.now();
          const paints = [];
          const sample = () => {
            const style = getComputedStyle(element);
            paints.push({
              text: style.color,
              background: style.backgroundColor,
              focusVisible: element.matches(':focus-visible'),
              outlineStyle: style.outlineStyle,
              outlineWidth: Number.parseFloat(style.outlineWidth),
              transition: style.transitionProperty,
            });
            if (window.performance.now() - start >= 170) resolve(paints);
            else window.requestAnimationFrame(sample);
          };
          sample();
        },
        { once: true },
      );
    });
  }, event);
  await interact();
  const paints = await link.evaluate((element) =>
    Promise.race([
      element.shortcutPaints,
      new Promise((_, reject) =>
        window.setTimeout(() => reject(new Error('Missing shortcut interaction')), 2000),
      ),
    ]),
  );
  const label = `${describe} ${await link.textContent()} (${event})`;
  const lowest = Math.min(
    ...paints.map(({ text, background }) => {
      const a = relativeLuminance(text);
      const b = relativeLuminance(background);
      return (Math.max(a, b) + 0.05) / (Math.min(a, b) + 0.05);
    }),
  );
  assert.ok(lowest >= 4.5, `${label} dropped to ${lowest.toFixed(2)}:1`);
  assert.ok(
    paints.every(({ transition }) => transition === 'none'),
    `${label} must switch colors together`,
  );
  if (event === 'focus') {
    assert.ok(
      paints.every(
        ({ focusVisible, outlineStyle, outlineWidth }) =>
          focusVisible && outlineStyle === 'solid' && outlineWidth >= 2,
      ),
      `${label} must keep its visible keyboard focus ring`,
    );
  }
}

async function checkShortcutContrast(page) {
  const shortcuts = page
    .getByRole('navigation', { name: 'Civic Response sections' })
    .getByRole('link');
  assert.equal(await shortcuts.count(), 3);
  for (const reducedMotion of ['no-preference', 'reduce']) {
    await page.emulateMedia({ reducedMotion });
    assert.equal(
      await page.evaluate(() => window.matchMedia('(prefers-reduced-motion: reduce)').matches),
      reducedMotion === 'reduce',
    );
    for (const link of await shortcuts.all()) {
      await checkShortcutPaints(link, 'pointerenter', () => link.hover(), reducedMotion);
      await checkShortcutPaints(
        link,
        'pointerleave',
        () => page.mouse.move(0, 0),
        reducedMotion,
      );
    }
    await shortcuts.first().focus();
    await page.keyboard.press('Shift+Tab');
    for (const link of await shortcuts.all()) {
      await checkShortcutPaints(link, 'focus', () => page.keyboard.press('Tab'), reducedMotion);
    }
  }
  await page.emulateMedia({ reducedMotion: 'no-preference' });
}

async function checkRollover(browser, origin, shots) {
  const page = await browser.newPage();
  try {
    const before = new Date(rollover - 120_000);
    await page.clock.install({ time: new Date(+before - 5000) });
    await page.clock.pauseAt(before);
    await page.goto(origin + '/civic-response/', { waitUntil: 'networkidle' });
    await page.locator('#civic-state').selectOption(houseOffice.state);
    await page.locator('#civic-district').selectOption(String(houseOffice.district));
    await page.locator('#civic-chamber').selectOption('house');
    assert.equal(await page.locator('#civic-results h3').textContent(), houseOffice.name);
    await page.getByRole('button', { name: 'Use in composer' }).click();
    await page.locator('#civic-message').fill('Preserve this unsent draft across noon.');
    await page.clock.runFor(120_000);
    const incoming = activeSnapshot(directory, rollover);
    const names = await page.locator('#civic-results h3').allTextContents();
    assert.ok(names.every((name) => incoming?.offices.some((office) => office.name === name)));
    assert.match(
      await page.locator('#civic-directory-sources').textContent(),
      /120th Congress/,
    );
    assert.equal(await page.locator('#civic-recipient').textContent(), 'No office selected');
    assert.equal(await page.locator('#civic-form').isVisible(), false);
    assert.equal(
      await page.locator('#civic-message').inputValue(),
      'Preserve this unsent draft across noon.',
    );
    if (!incoming?.sources.house) {
      assert.equal(names.length, 0);
      assert.match(
        await page.locator('#civic-directory-status').textContent(),
        /incoming House roster/,
      );
      assert.ok(
        await page.getByRole('link', { name: 'Official House district lookup' }).isVisible(),
      );
    }
    await page.locator('#directory').screenshot({ path: join(shots, 'civic-rollover.png') });
    await page.clock.setSystemTime(before);
    await page.goto(origin + '/ledger/december-2026-ai-governance-timeline/');
    await page.evaluate(() => {
      const section = document.createElement('section');
      section.dataset.civicCongress = '119';
      section.dataset.civicProceeding = 'pending';
      section.dataset.civicVerified = '2027-01-02';
      const status = document.createElement('p');
      status.dataset.civicProceedingStatus = '';
      const actions = document.createElement('div');
      actions.dataset.civicProceedingActions = '';
      actions.textContent = 'Test congressional action';
      section.append(status, actions);
      document.body.append(section);
      window.dispatchEvent(new window.Event('pageshow'));
    });
    const actions = page.getByText('Test congressional action');
    assert.equal(await actions.isVisible(), true);
    await page.clock.runFor(120_000);
    assert.equal(await actions.isVisible(), false);
    assert.match(
      await page.locator('[data-civic-proceeding-status]').textContent(),
      /historical legislative record/,
    );
  } finally {
    await page.close();
  }
}

async function checkAnalyticsIsolation(browser, origin) {
  // Serve the local build under the production hostname so the real analytics
  // host guard and CSP run. Keep the collector fully intercepted.
  const site = 'https://theopenfrontier.org';
  const collector = 'https://analytics.aismallbizguru.com/collect';
  const context = await browser.newContext();
  const events = [];
  try {
    await context.route(site + '/**', async (route) => {
      const url = new URL(route.request().url());
      const response = await route.fetch({ url: origin + url.pathname + url.search });
      await route.fulfill({ response });
    });
    await context.route(collector, async (route) => {
      if (route.request().method() === 'POST') events.push(route.request().postDataJSON());
      await route.fulfill({
        status: 204,
        headers: {
          'access-control-allow-origin': site,
          'access-control-allow-headers': 'content-type',
          'access-control-allow-methods': 'POST, OPTIONS',
        },
      });
    });
    const page = await context.newPage();
    await page.goto(site + '/civic-response/?utm_source=fixture', { waitUntil: 'networkidle' });
    const enabled = await page.locator('script[data-site]').count();
    assert.equal(events.length, enabled);
    if (enabled) {
      assert.equal(events[0].path, '/civic-response/');
      assert.equal(events[0].kind, 'pageview');
      assert.deepEqual(events[0].utm, { source: 'fixture' });
      assert.ok(
        Object.keys(events[0]).every((key) =>
          ['site', 'kind', 'name', 'path', 'session', 'event_uid', 'referrer', 'utm'].includes(
            key,
          ),
        ),
      );
    }
    await page.locator('#civic-position').fill('Private position for privacy verification');
    await page.locator('#civic-build').click();
    await page.locator('#civic-message').fill('Private edited text');
    await page.waitForLoadState('networkidle');
    assert.equal(events.length, enabled, 'Composer actions must not send analytics events');
  } finally {
    await context.close();
  }
}
