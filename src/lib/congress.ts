import type { CongressionalProceeding } from '../schemas/civic.ts';

export function congressStart(congress: number) {
  // Twentieth Amendment. January 3 noon Eastern is 17:00 UTC.
  return Date.UTC(1789 + (congress - 1) * 2, 0, 3, 17);
}

export function currentCongress(now = Date.now()) {
  const term = Math.floor((new Date(now).getUTCFullYear() - 1789) / 2) + 1;
  return now < congressStart(term) ? term - 1 : term;
}

const measureLabels = {
  hr: 'H.R.',
  s: 'S.',
  hjres: 'H.J.Res.',
  sjres: 'S.J.Res.',
  hconres: 'H.Con.Res.',
  sconres: 'S.Con.Res.',
  hres: 'H.Res.',
  sres: 'S.Res.',
};

export function congressionalIdentifier(record: CongressionalProceeding) {
  return `${record.congress}th Congress, session ${record.session} · ${measureLabels[record.measure]} ${record.number}`;
}

export function proceedingStatus(
  record: Pick<CongressionalProceeding, 'congress' | 'state' | 'endsAt'>,
  now = Date.now(),
) {
  if (now < congressStart(record.congress)) return 'future';
  if (now >= congressStart(record.congress + 1)) return 'historical';
  if (record.state !== 'pending' || (record.endsAt && now >= Date.parse(record.endsAt)))
    return 'closed';
  return 'pending';
}

/**
 * The honest sentence for each lifecycle state. Kept in one place so the server
 * render, the browser re-check and the tests cannot disagree about what a reader
 * is told after a congressional rollover.
 */
export const PROCEEDING_MESSAGES = {
  unverified: 'The Congress for this dated record is unverified. Consult the official source.',
  future: 'The recorded Congress has not begun.',
  historical: 'This Congress has ended. This is a historical legislative record.',
  closed: 'This proceeding is closed. Consult the official record for its outcome.',
  pending: 'Check the official record for the latest action and participation details.',
} as const;

export type ProceedingState = keyof typeof PROCEEDING_MESSAGES;

/** Only a pending proceeding may present itself as active legislative business. */
export const proceedingIsActive = (status: ProceedingState): boolean => status === 'pending';
