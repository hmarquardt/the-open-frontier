import { readFileSync } from 'node:fs';
import { CivicResponseSchema } from '../../src/schemas/civic.ts';
import { EvidenceRecordSchema } from '../../src/schemas/evidence.ts';
import { LegislationSchema } from '../../src/schemas/policy.ts';
import { buildCivicBillView } from '../../src/lib/civic-context.ts';
import type { CivicBillView } from '../../src/lib/civic-context.ts';
import { loadCorpus } from '../../src/lib/corpus.ts';
import type { Corpus } from '../../src/lib/corpus.ts';
import type { CivicResponse } from '../../src/schemas/civic.ts';
import type { Legislation } from '../../src/schemas/policy.ts';

/**
 * The federal fixture, used by the civic context tests and the browser journey.
 *
 * It is a fixture, not research: `tests/fixtures/federal-bill.json` says so and
 * no page imports it. It exists because the published corpus tracks California
 * bills only, and the federal branch of the context (a recorded Congress, a
 * federal identifier, no state lookup channel) still has to be tested against the
 * same schema, the same validators and the same renderer.
 */
export const FIXTURE_REVIEW_DATE = '2026-12-11';

export interface FederalFixture {
  corpus: Corpus;
  bill: Legislation;
  response: CivicResponse;
  view: CivicBillView;
}

export function federalFixture(): FederalFixture {
  const raw = JSON.parse(
    readFileSync(new URL('../fixtures/federal-bill.json', import.meta.url), 'utf8'),
  ) as { bill: unknown; response: unknown; evidence: unknown };
  const evidence = [raw.evidence].flat().map((record) => EvidenceRecordSchema.parse(record));
  const bill = LegislationSchema.parse(raw.bill);
  const response = CivicResponseSchema.parse(raw.response);
  const { corpus } = loadCorpus();
  const fixtureCorpus: Corpus = {
    ...corpus,
    evidence: [...corpus.evidence, ...evidence],
    legislation: [...corpus.legislation, bill],
  };
  return {
    corpus: fixtureCorpus,
    bill,
    response,
    view: buildCivicBillView(
      fixtureCorpus,
      bill,
      response,
      [{ title: 'Fixture coverage', href: '/ledger/fixture/' }],
      FIXTURE_REVIEW_DATE,
    ),
  };
}
