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
