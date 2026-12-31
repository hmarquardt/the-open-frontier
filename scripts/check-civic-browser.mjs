import assert from 'node:assert/strict';
import { readFile } from 'node:fs/promises';
import { join } from 'node:path';
import directory from '../src/data/civic/directory.json' with { type: 'json' };
import { activeSnapshot, officeIsStale } from '../src/lib/civic-browser.ts';
import { federalFixture } from '../tests/helpers/federal-fixture.ts';

/**
 * Rendered verification of the reader journey, beginning at the Legislation
 * Tracker rather than at the civic hub.
 *
 * The defect this check exists to prevent is a discoverability defect: the tools
 * worked in isolation, and a reader could not find them from the legislation they
 * were reading. So every assertion below starts where a reader starts — a tracker
 * row or the introduction of an article — and only then follows the links.
 *
 * The federal branch is exercised with `tests/fixtures/federal-bill.json`, which
 * is a test fixture with no research content and is never published. It is
 * injected into the page's bill index over the local server only.
 */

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
const BILL_ID = 'ab-1-assure-act';
const BILL_PATH = `/civic-response/?bill=${BILL_ID}`;

export async function checkCivicBrowser(browser, origin, shots, captureDiagnostic) {
  for (const width of [390, 1440]) {
    await checkReaderJourney(browser, origin, shots, width, captureDiagnostic);
  }
  await checkArticlePanels(browser, origin, shots, captureDiagnostic);
  await checkFederalFixture(browser, origin, shots, captureDiagnostic);
  await checkAnalyticsIsolation(browser, origin);
  await checkRollover(browser, origin, shots, captureDiagnostic);
  await checkStaleRosterAndStorageFailure(browser, origin);
}

/** Tracker → find your legislators → tracker → prepare a message, at one width. */
async function checkReaderJourney(browser, origin, shots, width, captureDiagnostic) {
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

    // 1. The journey starts on the tracker, where a reader meets the bill.
    await page.goto(`${origin}/legislation-tracker/`, { waitUntil: 'networkidle' });
    const row = page.locator('.records > li', { hasText: 'AB 1' });
    assert.equal(await row.count(), 1, 'the tracker must list AB 1');
    for (const label of [
      'Read the official bill',
      'Find your state legislators',
      'Prepare a message about this bill',
    ]) {
      assert.ok(
        await row.getByRole('link', { name: label }).isVisible(),
        `tracker row is missing "${label}"`,
      );
    }
    assert.ok(
      (await row.getByRole('link', { name: /Read related coverage/ }).count()) >= 1,
      'tracker row must link the coverage we published',
    );
    assert.match(
      await row.getByRole('link', { name: 'Read the official bill' }).getAttribute('href'),
      /^https:\/\/[^/]+\.gov\//,
      'the official bill link must be a government record',
    );
    assert.match(
      await row
        .getByRole('link', { name: /Find your California Assembly and Senate representatives/ })
        .getAttribute('href'),
      /^https:\/\/findyourrep\.legislature\.ca\.gov\//,
      'a state tracker row must carry the verified state lookup itself',
    );
    assert.match(await row.innerText(), /checked 2026-12-11/);
    assert.match(await row.innerText(), /EV-10008/);
    assert.equal(
      await row.evaluate((item) => item.hasAttribute('data-civic-congress')),
      false,
      'a state bill must not be labelled with a congressional lifecycle',
    );
    await captureDiagnostic(page, join(shots, `journey-tracker-${width}.png`));
    // Scroll the row's action block into view explicitly for a deterministic
    // viewport capture of the action controls.
    const scrolled = await page.evaluate(() => {
      const actions = [...document.querySelectorAll('.records > li')]
        .find((item) => (item.textContent ?? '').includes('AB 1'))
        ?.querySelector('.civic-actions');
      if (!actions) return false;
      const top = actions.getBoundingClientRect().top + window.scrollY - 120;
      // The site enables smooth scrolling; force the jump for a deterministic frame.
      window.scrollTo({ top: Math.max(0, top), behavior: 'instant' });
      return true;
    });
    assert.ok(scrolled, 'the tracker action block must exist');
    await page.waitForFunction(() => window.scrollY > 0);
    await captureDiagnostic(page, join(shots, `journey-tracker-row-${width}.png`));

    // 2. "Find your legislators" carries the bill and lands on the lookup, where
    // the state legislature — not Congress — is the recipient path.
    await row.getByRole('link', { name: 'Find your state legislators' }).click();
    await page.waitForLoadState('networkidle');
    assert.equal(new URL(page.url()).searchParams.get('bill'), BILL_ID);
    await checkShortcutContrast(page);
    assert.equal(await page.locator('#civic-state-context').isVisible(), true);
    assert.match(await page.locator('#civic-state-context-title').innerText(), /California/);
    assert.match(
      await page.locator('#civic-state-context-note').innerText(),
      /every .+ bill we track/i,
    );
    assert.match(
      await page.locator('#civic-state-channels a').first().getAttribute('href'),
      /^https:\/\/findyourrep\.legislature\.ca\.gov\//,
      'a state bill must offer its verified state lookup channel',
    );
    assert.match(await page.locator('#civic-state-channels').innerText(), /checked 2026-12-11/);
    assert.match(
      await page.locator('#civic-state-channels').innerText(),
      /EV-10008/,
      'channel evidence is shown',
    );
    assert.ok(
      await page.locator('#civic-state-compose').isVisible(),
      'a state bill must offer a way to prepare a message without a federal office',
    );

    // The congressional directory is preserved as a separate, closed resource.
    assert.equal(
      await page.locator('#civic-federal').evaluate((details) => details.open),
      false,
    );
    assert.match(
      await page.locator('#civic-federal-summary').innerText(),
      /separate resource/i,
    );
    // The note is inside the collapsed federal directory, so read its text content
    // rather than its rendered text.
    assert.match(
      (await page.locator('#civic-federal-note').textContent()) ?? '',
      /not the recipients/i,
    );
    await page.locator('#civic-federal').evaluate((details) => {
      details.open = true;
    });
    await page.locator('#civic-state').selectOption(houseOffice.state);
    await page.locator('#civic-district').selectOption(String(houseOffice.district));
    assert.match(
      await page.locator('#civic-results-status').innerText(),
      /2 senators and 1 representative/,
    );
    assert.equal(
      await page.locator('#civic-results ul[aria-label="Your U.S. senators"] li').count(),
      2,
    );
    assert.equal(
      await page.locator('#civic-results ul[aria-label="Your U.S. representative"] li').count(),
      1,
    );
    assert.ok(
      (await page.locator('#civic-results').innerText()).includes(houseOffice.name),
      `the confirmed district must produce its representative (${houseOffice.name}): ${(await page.locator('#civic-results').innerText()).slice(0, 200)}`,
    );
    assert.equal(
      await page
        .locator('#civic-results')
        .getByRole('button', { name: 'Use in composer' })
        .count(),
      0,
      'federal offices must not be offered as recipients for state legislation',
    );
    assert.match(await page.locator('#civic-results').innerText(), /not its recipient/);
    await captureDiagnostic(
      page.locator('#directory'),
      join(shots, `journey-find-${width}.png`),
    );

    // The state CTA reaches the composer without any federal selection.
    await page.locator('#civic-state-compose').click();
    assert.equal(await page.locator('#civic-recipient').innerText(), 'Your state legislators');
    assert.match(
      await page.locator('#civic-recipient-note').innerText(),
      /no federal office is needed/i,
    );

    // 3. Committees and the complete directory stay available as advanced options.
    await page.locator('#civic-advanced').evaluate((details) => {
      details.open = true;
    });
    await page.getByRole('button', { name: 'Show all offices' }).click();
    assert.match(await page.locator('#civic-results-status').innerText(), /Showing 12 of 538/);
    assert.equal(await page.locator('#civic-results li').count(), 12);
    await page.locator('#civic-more').click();
    assert.equal(await page.locator('#civic-results li').count(), 24);
    await page.locator('#civic-search').fill('no office has this name');
    assert.match(
      await page.locator('#civic-results-status').innerText(),
      /No verified offices match/,
    );
    await page.locator('#civic-search').fill('');
    await page.locator('#civic-chamber').selectOption('senate');
    assert.match(await page.locator('#civic-results-status').innerText(), /of 100 offices/);

    // 4. Back to the tracker: "Prepare a message" must produce a bill-specific draft.
    await page.goto(`${origin}/legislation-tracker/`, { waitUntil: 'networkidle' });
    await page
      .locator('.records > li', { hasText: 'AB 1' })
      .getByRole('link', { name: 'Prepare a message about this bill' })
      .click();
    await page.waitForLoadState('networkidle');
    assert.equal(new URL(page.url()).searchParams.get('bill'), BILL_ID);
    assert.match(await page.locator('#civic-bill-identifier').innerText(), /AB 1/);
    assert.match(await page.locator('#civic-bill-meta').innerText(), /California/);
    assert.match(await page.locator('#civic-bill-status').innerText(), /introduced/i);
    assert.ok(
      (await page.locator('#civic-bill-provisions li').count()) >= 1,
      'provisions must be present',
    );
    assert.ok(
      (await page.locator('#civic-bill-provisions a[href^="https://"]').count()) >= 1,
      'provisions must cite their evidence',
    );
    assert.equal(await page.locator('#civic-bill-topics .civic-topic-card').count(), 3);
    assert.ok(
      (await page.locator('#civic-bill-topics .civic-facts a[href^="https://"]').count()) >= 3,
      'discussion points must link their evidence rather than hide it',
    );
    assert.ok(
      await page.locator('#civic-bill-topics .civic-topic-card h4').first().isVisible(),
      'topics are visible, not collapsed behind a generic selector',
    );

    // Nothing is preselected: no stance, no question, no draft, no federal office.
    assert.equal(await page.locator('input[name="civic-stance"]:checked').count(), 0);
    assert.equal(await page.locator('[data-civic-question]:checked').count(), 0);
    assert.equal(await page.locator('#civic-message').inputValue(), '');
    assert.equal(await page.locator('#civic-recipient').innerText(), 'Your state legislators');
    assert.equal(await page.locator('input[name="civic-stance"]:checked').count(), 0);
    assert.ok(
      await page.locator('[data-civic-question-text]').first().isEditable(),
      'suggested questions must be editable',
    );

    // The reader's choices, and only those, reach the draft.
    await page.locator('[data-civic-question]').nth(0).check();
    await page.locator('[data-civic-question]').nth(1).check();
    const untouched = await page.locator('[data-civic-question-text]').nth(2).inputValue();
    await page
      .locator('[data-civic-question-text]')
      .nth(0)
      .fill('Audit: how would this provision be reviewed?');
    await page.getByRole('radio', { name: /I have concerns about this bill/ }).check();
    await page.locator('#civic-build').click();
    const draft = await page.locator('#civic-message').inputValue();
    assert.match(draft, /^Dear state legislator,$/m, 'a state draft names a state legislator');
    assert.match(draft, /I have concerns about AB 1/);
    assert.match(draft, /Audit: how would this provision be reviewed\?/);
    assert.doesNotMatch(draft, /office staff/);
    assert.doesNotMatch(
      draft,
      new RegExp(untouched.replace(/[.*+?^${}()|[\]\\]/g, '\\$&')),
      'an unchecked question must not reach the draft',
    );
    await page.locator('#civic-message').fill('Edited audit draft');
    await page.locator('#civic-copy').click();
    assert.equal(
      await page.evaluate(() => navigator.clipboard.readText()),
      'Edited audit draft',
    );
    const downloadable = page.waitForEvent('download');
    await page.locator('#civic-download').click();
    const download = await downloadable;
    assert.match(
      await readFile(await download.path(), 'utf8'),
      /Subject: AB 1[^\n]*\n\nEdited audit draft/,
    );

    // 5. Composing, editing, copying and downloading request nothing.
    const requests = [];
    page.on('request', (request) => requests.push(request.url()));
    await page.locator('#civic-message').fill('Quiet audit draft');
    await page.locator('#civic-copy').click();
    await page.locator('#civic-phone').click();
    await page.locator('[data-civic-question]').nth(2).check();
    await page.locator('#civic-copy').click();
    assert.deepEqual(requests, [], 'composer actions must not issue network requests');
    assert.deepEqual(errors, []);
    assert.ok(
      await page.evaluate(
        () => document.documentElement.scrollWidth === document.documentElement.clientWidth,
      ),
      'no horizontal overflow',
    );
    const small = await page
      .locator('main .civic-button:visible, main select:visible, main textarea:visible')
      .evaluateAll(
        (els) => els.filter((el) => el.getBoundingClientRect().height < 43.5).length,
      );
    assert.equal(small, 0, 'primary controls must stay at least 44px tall');
    // The page clips horizontal overflow, so `scrollWidth` at the document level
    // cannot see a child that spills out of its own box. Check the containers.
    const overflowing = await page.evaluate(() => {
      const skip = new Set(['INPUT', 'TEXTAREA', 'SELECT', 'PRE', 'CODE']);
      return [...document.querySelectorAll('main *')]
        .filter((el) => !skip.has(el.tagName))
        .filter((el) => el.scrollWidth > el.clientWidth + 1)
        .map((el) => `${el.tagName.toLowerCase()}.${String(el.className).slice(0, 30)}`)
        .slice(0, 5);
    });
    assert.deepEqual(overflowing, [], 'no civic panel may overflow its own container');

    // Screenshots stay free of drafted text: reload before capturing the context.
    await page.goto(`${origin}${BILL_PATH}#composer`, { waitUntil: 'networkidle' });
    await page.reload({ waitUntil: 'networkidle' });
    assert.equal(await page.locator('#civic-message').inputValue(), '');
    assert.equal(await page.locator('[data-civic-question]:checked').count(), 0);
    assert.equal(await page.locator('input[name="civic-stance"]:checked').count(), 0);
    await captureDiagnostic(
      page.locator('#civic-bill-context'),
      join(shots, `journey-context-${width}.png`),
    );
    await captureDiagnostic(
      page.locator('#composer'),
      join(shots, `journey-compose-${width}.png`),
    );
    assert.deepEqual(errors, []);
  } finally {
    await context.close();
  }
}

/** The article panel must appear after the introduction, not below the whole piece. */
async function checkArticlePanels(browser, origin, shots, captureDiagnostic) {
  const context = await browser.newContext({ viewport: { width: 1440, height: 900 } });
  try {
    const page = await context.newPage();
    await page.goto(`${origin}/ledger/december-2026-ai-governance-timeline/`, {
      waitUntil: 'networkidle',
    });
    assert.equal(await page.locator('#article-civic').count(), 1);
    assert.equal(await page.locator('#article-civic-end').count(), 1);
    const order = await page.evaluate(() => {
      // 4 is Node.DOCUMENT_POSITION_FOLLOWING; `Node` is not available to lint in
      // the page context, so compare the bit directly.
      const FOLLOWING = 4;
      const intro = document.querySelector('.civic-article--intro');
      const prose = document.querySelector('.prose');
      const end = document.querySelector('.civic-article--end');
      if (!intro || !prose || !end) return null;
      return {
        introBeforeProse: Boolean(intro.compareDocumentPosition(prose) & FOLLOWING),
        endAfterProse: Boolean(prose.compareDocumentPosition(end) & FOLLOWING),
        paragraphsBeforePanel: [...document.querySelectorAll('.prose p')].filter(
          (p) => p.compareDocumentPosition(intro) & FOLLOWING,
        ).length,
      };
    });
    assert.ok(order, 'both civic panels must render');
    assert.equal(order.introBeforeProse, true, 'the intro panel must precede the body');
    assert.equal(order.endAfterProse, true, 'the end panel must follow the body');
    assert.equal(order.paragraphsBeforePanel, 0, 'the panel must not sit under the body');
    for (const href of [`${BILL_PATH}#directory`, `${BILL_PATH}#composer`]) {
      assert.ok(
        (await page.locator(`a[href="${href}"]`).count()) >= 1,
        `the article must link the reader to ${href}`,
      );
    }
    assert.ok(
      (await page.locator('.civic-article--intro a[href^="https://"]').count()) >= 1,
      'the article panel must link the official bill',
    );
    // Every in-panel evidence citation must resolve, including the participation
    // channel source, which used to point at an anchor that was never listed.
    const dangling = await page.evaluate(() => {
      const panel = document.querySelector('.civic-article--intro');
      if (!panel) return ['missing panel'];
      return [...panel.querySelectorAll('a[href^="#civic-EV-"]')]
        .map((link) => link.getAttribute('href')?.slice(1) ?? '')
        .filter((id) => !document.getElementById(id));
    });
    assert.deepEqual(
      dangling,
      [],
      'every panel evidence link must resolve to a listed citation',
    );
    assert.ok(
      (await page.locator('.civic-article--intro a[href="#civic-EV-10008"]').count()) >= 1,
      'the participation channel cites its evidence in the panel',
    );
    await captureDiagnostic(
      page.locator('.civic-article--intro'),
      join(shots, 'journey-article.png'),
    );

    // Generalized civic-response panels on published non-bill articles (FMVA unnumbered proposal & CA EO N-16-26)
    const generalizedChecks = [
      {
        slug: 'frontier-model-visibility-act-banks-kim',
        headingRegex: /Track or contact representatives about this proposal/,
        expectedLinks: [
          '/civic-response/?policy=frontier-model-visibility-act-banks-kim#directory',
          '/civic-response/?policy=frontier-model-visibility-act-banks-kim#composer',
          'https://www.house.gov/representatives/find-your-representative',
          'https://www.senate.gov/senators/senators-contact.htm',
        ],
        mustContain: /without an assigned official bill number/i,
      },
      {
        slug: 'california-executive-order-n-16-26-ai-readiness',
        headingRegex: /Track this executive order/,
        expectedLinks: [
          '/civic-response/?policy=california-eo-n-16-26-ai-readiness#composer',
          'https://findyourrep.legislature.ca.gov/',
        ],
        mustContain: /not voted on like bills/i,
      },
    ];
    for (const check of generalizedChecks) {
      await page.goto(`${origin}/ledger/${check.slug}/`, { waitUntil: 'networkidle' });
      assert.equal(await page.locator('#article-civic').count(), 1, check.slug);
      assert.equal(await page.locator('#article-civic-end').count(), 1, check.slug);
      assert.match(await page.locator('#article-civic').innerText(), check.headingRegex);
      assert.match(
        await page.locator('.civic-article--intro').innerText(),
        check.mustContain,
        `${check.slug} must preserve policy distinction`,
      );
      for (const href of check.expectedLinks) {
        assert.ok(
          (await page.locator(`.civic-article--intro a[href="${href}"]`).count()) >= 1,
          `${check.slug} missing verified link ${href}`,
        );
      }
      const badAnchors = await page.evaluate(() => {
        const panel = document.querySelector('.civic-article--intro');
        if (!panel) return ['missing panel'];
        return [...panel.querySelectorAll('a[href^="#civic-EV-"]')]
          .map((link) => link.getAttribute('href')?.slice(1) ?? '')
          .filter((id) => !document.getElementById(id));
      });
      assert.deepEqual(badAnchors, [], `${check.slug} dangling civic panel anchors`);
    }

    await page.goto(`${origin}/ledger/intelligence-belongs-to-everyone/`, {
      waitUntil: 'networkidle',
    });
    assert.equal(await page.locator('#article-civic').count(), 0);
    assert.equal(await page.locator('.civic-article--end').count(), 0);
  } finally {
    await context.close();
  }
}

/**
 * The federal branch, exercised with the test fixture.
 *
 * No published article covers a federal bill, so the fixture is injected into
 * this page's data block over the local server. Nothing is written to `dist/`
 * and nothing here can reach production: the fixture lives in `tests/fixtures/`
 * and is marked as a fixture in its own contents.
 */
async function checkFederalFixture(browser, origin, shots, captureDiagnostic) {
  const { view } = federalFixture();
  const context = await browser.newContext({ viewport: { width: 1440, height: 900 } });
  try {
    await context.route(
      (url) => url.pathname === '/civic-response/',
      async (route) => {
        const response = await route.fetch();
        const body = (await response.text()).replace(
          /(<script type="application\/json" id="civic-bill-index"[^>]*>)([\s\S]*?)(<\/script>)/,
          (_match, open, json, close) => {
            const data = JSON.parse(json);
            if (!data.bills.some((bill) => bill.id === view.id)) data.bills.push(view);
            return open + JSON.stringify(data).replace(/</g, '\\u003c') + close;
          },
        );
        await route.fulfill({ response, body });
      },
    );
    const page = await context.newPage();
    const errors = [];
    page.on('pageerror', (error) => errors.push(error.message));
    await page.goto(`${origin}/civic-response/?bill=${view.id}#composer`, {
      waitUntil: 'networkidle',
    });
    assert.match(await page.locator('#civic-bill-identifier').innerText(), /H\.R\. 11301/);
    assert.match(await page.locator('#civic-bill-status').innerText(), /referred/);
    // A federal bill opens the congressional directory as the primary path and
    // never shows the state lookup block.
    assert.equal(await page.locator('#civic-state-context').isVisible(), false);
    assert.equal(
      await page.locator('#civic-federal').evaluate((details) => details.open),
      true,
    );
    assert.match(await page.locator('#civic-federal-summary').innerText(), /^Federal offices/);
    assert.equal(await page.locator('#civic-federal-note').isVisible(), false);
    assert.ok(
      (await page.locator('#civic-bill-topics .civic-facts a[href^="https://"]').count()) >= 1,
      'the federal fixture still carries evidence-linked discussion points',
    );
    await page.locator('#civic-state').selectOption(houseOffice.state);
    await page.locator('#civic-district').selectOption(String(houseOffice.district));
    assert.equal(
      await page.locator('#civic-results ul[aria-label="Your U.S. senators"] li').count(),
      2,
    );
    assert.equal(
      await page.locator('#civic-results ul[aria-label="Your U.S. representative"] li').count(),
      1,
    );
    assert.ok(
      (await page
        .locator('#civic-results')
        .getByRole('button', { name: 'Use in composer' })
        .count()) > 0,
      'federal bills keep the federal recipient selector',
    );
    await page.locator('[data-civic-question]').first().check();
    await page.getByRole('radio', { name: /I support this bill/ }).check();
    await page.locator('#civic-build').click();
    const draft = await page.locator('#civic-message').inputValue();
    assert.match(draft, /I support H\.R\. 11301/);
    assert.deepEqual(errors, []);
    await captureDiagnostic(
      page.locator('#civic-bill-context'),
      join(shots, 'journey-federal-context.png'),
    );

    // After the January rollover the same record must stop reading as live business.
    const after = await context.newPage();
    await after.clock.setFixedTime(new Date('2027-01-04T18:00:00Z'));
    await after.goto(`${origin}/civic-response/?bill=${view.id}#composer`, {
      waitUntil: 'networkidle',
    });
    assert.match(
      await after.locator('#civic-bill-lifecycle').innerText(),
      /historical legislative record/,
    );
    await after.close();
  } finally {
    await context.close();
  }
}

/** A stale roster and an unavailable browser store must still leave the tools usable. */
async function checkStaleRosterAndStorageFailure(browser, origin) {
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
    await page.goto(`${origin}/civic-response/`, { waitUntil: 'networkidle' });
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
    if (vacancy) {
      await page.locator('#civic-state').selectOption(vacancy.state);
      await page.locator('#civic-district').selectOption(String(vacancy.district));
      assert.match(await page.locator('#civic-results-status').innerText(), /vacant/);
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

async function checkRollover(browser, origin, shots, captureDiagnostic) {
  const page = await browser.newPage();
  const failures = [];
  page.on('pageerror', (error) => failures.push(error.message));
  try {
    const before = new Date(rollover - 120_000);
    await page.clock.install({ time: new Date(+before - 5000) });
    await page.clock.pauseAt(before);
    await page.goto(`${origin}/civic-response/`, { waitUntil: 'networkidle' });
    await page.locator('#civic-state').selectOption(houseOffice.state);
    await page.locator('#civic-district').selectOption(String(houseOffice.district));
    assert.ok((await page.locator('#civic-results').innerText()).includes(houseOffice.name));
    await page
      .locator('#civic-results')
      .getByRole('button', { name: 'Use in composer' })
      .nth(2)
      .click();
    assert.deepEqual(failures, [], 'no page errors before composing');
    assert.equal(
      await page.locator('[data-civic-composer]').getAttribute('hidden'),
      null,
      'the composer must be available after the lookup',
    );
    // The clock is paused at the boundary, so Playwright's actionability polling
    // cannot advance. Focus the field and type through the keyboard instead: the
    // value still arrives through a real input event.
    await page.evaluate(() => document.getElementById('civic-message').focus());
    await page.keyboard.insertText('Preserve this unsent draft across noon.');
    await page.clock.runFor(120_000);
    const incoming = activeSnapshot(directory, rollover);
    const names = await page.locator('#civic-results h4').allTextContents();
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
        await page
          .getByRole('link', { name: 'Official House district lookup' })
          .first()
          .isVisible(),
      );
    }
    await captureDiagnostic(page.locator('#directory'), join(shots, 'civic-rollover.png'));
    await page.clock.setSystemTime(before);
    await page.goto(`${origin}/ledger/december-2026-ai-governance-timeline/`);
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
      // The tracker and article reuse this attribute for their own actions.
      const active = document.createElement('div');
      active.dataset.civicActiveActions = '';
      active.textContent = 'Test active legislative action';
      section.append(status, actions, active);
      document.body.append(section);
      window.dispatchEvent(new window.Event('pageshow'));
    });
    const actions = page.getByText('Test congressional action');
    const activeActions = page.getByText('Test active legislative action');
    assert.equal(await actions.isVisible(), true);
    assert.equal(await activeActions.isVisible(), true);
    await page.clock.runFor(120_000);
    assert.equal(await actions.isVisible(), false);
    assert.equal(
      await activeActions.isVisible(),
      false,
      'actions that read as current business must close at the rollover',
    );
    assert.match(
      await page.locator('[data-civic-proceeding-status]').first().textContent(),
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
    await page.goto(site + BILL_PATH + '&utm_source=fixture#composer', {
      waitUntil: 'networkidle',
    });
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
    await page.locator('[data-civic-question]').first().check();
    await page.locator('#civic-build').click();
    await page.locator('#civic-message').fill('Private edited text');
    await page.waitForLoadState('networkidle');
    assert.equal(events.length, enabled, 'Composer actions must not send analytics events');
    const stored = await page.evaluate(() => Object.keys(window.localStorage));
    assert.deepEqual(stored, [], 'No composer value and no preference is stored unrequested');
  } finally {
    await context.close();
  }
}
