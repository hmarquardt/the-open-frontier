import { deadlineStatus, isStale } from '../lib/civic-browser.ts';
import { congressStart, proceedingStatus } from '../lib/congress.ts';
import type { CongressionalProceeding } from '../schemas/civic.ts';

/**
 * Freshness and rollover checks for the article civic panel.
 *
 * The panel is dated. A reader who keeps the tab open across a deadline or across
 * the January congressional rollover must not be shown a live-looking action that
 * has expired, so the same checks that run at build time run again here and the
 * action blocks close themselves.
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
    const messages = {
      unverified:
        'The Congress for this dated record is unverified. Consult the official source.',
      future: 'The recorded Congress has not begun.',
      historical: 'This Congress has ended. This is a historical legislative record.',
      closed: 'This proceeding is closed. Consult the official record for its outcome.',
      pending: 'Check the official record for the latest action and participation details.',
    };
    const fresh = !isStale(section.dataset.civicVerified ?? '', now);
    if (notice) {
      notice.textContent =
        status === 'pending' && !fresh
          ? 'Current proceedings could not be verified. Check the official record.'
          : messages[status];
    }
    for (const actions of section.querySelectorAll<HTMLElement>(
      '[data-civic-proceeding-actions]',
    ))
      actions.hidden = status !== 'pending' || !fresh;
    for (const channel of section.querySelectorAll<HTMLElement>('[data-civic-channel-checked]'))
      channel.hidden = isStale(channel.dataset.civicChannelChecked ?? '', now);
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
    const actions = event.target.closest<HTMLElement>('[data-civic-proceeding-actions]');
    if (!actions) return;
    checkProceedings();
    if (
      actions.hidden ||
      event.target.closest<HTMLElement>('[data-civic-channel-checked]')?.hidden
    )
      event.preventDefault();
  },
  true,
);
