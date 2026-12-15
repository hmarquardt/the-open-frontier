import { deadlineStatus, isStale } from '../lib/civic-browser.ts';
import { congressStart, PROCEEDING_MESSAGES, proceedingStatus } from '../lib/congress.ts';
import type { CongressionalProceeding } from '../schemas/civic.ts';

/**
 * Freshness and lifecycle checks for every civic surface: the article panels, the
 * tracker rows and the correspondence context.
 *
 * A dated record must not keep presenting itself as live. Each element opts in
 * with `data-civic-congress*`; this script then:
 *
 *   - rewrites the status sentence for the current proceeding state;
 *   - closes `[data-civic-proceeding-actions]` (participation channels and
 *     deadlines) unless the proceeding is pending *and* the record is fresh;
 *   - closes `[data-civic-active-actions]` (the tracker/article/composer actions
 *     that read as current legislative business) on the same rule;
 *   - hides a channel whose own check date has aged past the freshness window.
 *
 * A state bill has no congressional record, so this script never gates it: its
 * actions are not congressional business. Its lookup channels are still covered,
 * because channel freshness is checked by the channel's own date.
 */
let timer: ReturnType<typeof setTimeout>;

function checkProceedings() {
  clearTimeout(timer);
  const now = Date.now();
  let checkAt = now + 60_000;

  for (const item of document.querySelectorAll<HTMLElement>('[data-civic-deadline]')) {
    const status = deadlineStatus(item.dataset.civicDeadline ?? '');
    item.textContent =
      status === 'passed'
        ? 'Deadline passed'
        : status === 'today'
          ? 'Listed for today. Confirm the cutoff with the office.'
          : 'Confirm the cutoff with the office';
  }

  for (const item of document.querySelectorAll<HTMLElement>('[data-civic-freshness]')) {
    item.textContent = isStale(item.dataset.civicFreshness ?? '')
      ? 'This status is dated. Check the official record before relying on it.'
      : '';
  }

  for (const section of document.querySelectorAll<HTMLElement>('[data-civic-congress]')) {
    const notice = section.querySelector<HTMLElement>('[data-civic-proceeding-status]');
    const congress = Number(section.dataset.civicCongress);
    const state = section.dataset.civicProceeding as CongressionalProceeding['state'];
    const endsAt = section.dataset.civicEndsAt;
    const status = congress ? proceedingStatus({ congress, state, endsAt }, now) : 'unverified';
    for (const boundary of [
      congressStart(congress),
      congressStart(congress + 1),
      Date.parse(endsAt ?? ''),
    ]) {
      if (boundary > now) checkAt = Math.min(checkAt, boundary);
    }
    const fresh = !isStale(section.dataset.civicVerified ?? '', now);
    if (notice) {
      notice.textContent =
        status === 'pending' && !fresh
          ? 'Current proceedings could not be verified. Check the official record.'
          : PROCEEDING_MESSAGES[status];
    }
    const actionsOpen = status === 'pending' && fresh;
    for (const actions of section.querySelectorAll<HTMLElement>(
      '[data-civic-proceeding-actions]',
    ))
      actions.hidden = !actionsOpen;
    for (const actions of section.querySelectorAll<HTMLElement>('[data-civic-active-actions]'))
      actions.hidden = !actionsOpen;
  }

  // Channel freshness is per channel, including channels on state bills that have
  // no congressional record to gate them.
  for (const channel of document.querySelectorAll<HTMLElement>('[data-civic-channel-checked]'))
    channel.hidden = isStale(channel.dataset.civicChannelChecked ?? '', now);

  // Close consultation action CTAs in the browser if all recorded deadlines have passed.
  for (const panel of document.querySelectorAll<HTMLElement>('[data-civic-consultation]')) {
    const deadlines = [...panel.querySelectorAll<HTMLElement>('[data-civic-deadline]')];
    if (
      deadlines.length > 0 &&
      deadlines.every((d) => deadlineStatus(d.dataset.civicDeadline ?? '') === 'passed')
    ) {
      for (const actions of panel.querySelectorAll<HTMLElement>('[data-civic-active-actions]'))
        actions.hidden = true;
    }
  }

  timer = setTimeout(checkProceedings, Math.max(1, checkAt - now));
}

checkProceedings();
window.addEventListener('pageshow', checkProceedings);
document.addEventListener('visibilitychange', checkProceedings);
document.addEventListener(
  'click',
  (event) => {
    if (!(event.target instanceof Element)) return;
    const gated = event.target.closest<HTMLElement>(
      '[data-civic-proceeding-actions], [data-civic-active-actions]',
    );
    if (!gated) return;
    checkProceedings();
    if (
      gated.hidden ||
      event.target.closest<HTMLElement>('[data-civic-channel-checked]')?.hidden
    )
      event.preventDefault();
  },
  true,
);
