import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { describe, it } from 'node:test';
import {
  activeSnapshot,
  buildDraft,
  committeesAreCurrent,
  deadlineStatus,
  filterOffices,
  isStale,
  mailDraft,
  officeIsStale,
  stanceSentence,
} from '../src/lib/civic-browser.ts';
import { civicDirectory as directory } from '../src/lib/civic-directory.ts';
import { civicJurisdictions, civicLibrary, validateCivicResponse } from '../src/lib/civic.ts';
import {
  congressionalIdentifier,
  currentCongress,
  PROCEEDING_MESSAGES,
  proceedingIsActive,
  proceedingStatus,
} from '../src/lib/congress.ts';
import {
  CivicJurisdictionsSchema,
  CivicResponseSchema,
  DirectorySchema,
} from '../src/schemas/civic.ts';
import type { CivicSnapshot, CongressionalProceeding } from '../src/schemas/civic.ts';
import { validate, prepare } from '../scripts/editorial/import.mjs';
import { parse } from 'yaml';

const sample = () => JSON.parse(readFileSync('editorial/examples/trace-act.json', 'utf8'));
const filters = { state: '', district: '', chamber: '', committee: '', search: '' };
const civicDirectory = directory.snapshots.find((item) => item.congress === 119)!;
const rollover = Date.parse('2027-01-03T17:00:00Z');

describe('civic directory and library', () => {
  it('uses confirmed seats and reports a vacancy without converting a ZIP or guessing a district', () => {
    const seat = civicDirectory.vacancies[0]!;
    assert.deepEqual(
      filterOffices(civicDirectory.offices, {
        ...filters,
        state: seat.state,
        district: String(seat.district),
        chamber: 'house',
      }),
      [],
    );
    const offices = filterOffices(civicDirectory.offices, {
      ...filters,
      state: 'AK',
      district: '0',
    });
    assert.equal(offices.filter((o) => o.chamber === 'house').length, 1);
    assert.equal(offices.filter((o) => o.chamber === 'senate').length, 2);
    const committee = civicDirectory.committees.find((c) => c.chamber === 'senate')!;
    const selected = filterOffices(civicDirectory.offices, {
      ...filters,
      committee: committee.id,
    });
    assert.ok(
      selected.length &&
        selected.every((o) => o.chamber === 'senate' && o.committees.includes(committee.id)),
    );
  });

  it('treats old feeds and a rollover as stale and labels expired date-only deadlines', () => {
    assert.equal(isStale('2026-12-10', Date.parse('2026-12-11')), false);
    assert.equal(isStale('2026-10-10', Date.parse('2026-12-11')), true);
    assert.equal(
      officeIsStale(
        civicDirectory,
        civicDirectory.offices[0]!,
        Date.parse('2027-01-03T17:00:00Z'),
      ),
      true,
    );
    assert.equal(deadlineStatus('2026-12-10', new Date(2026, 11, 11)), 'passed');
    assert.equal(deadlineStatus('2026-12-11', new Date(2026, 11, 11)), 'today');
    assert.equal(deadlineStatus('2026-12-12', new Date(2026, 11, 11)), 'upcoming');
  });

  it('keeps evidence, competing arguments and questions on every topic', () => {
    assert.equal(civicLibrary.records.length, 10);
    for (const topic of civicLibrary.records) {
      assert.equal(topic.arguments.length, 2);
      assert.ok(
        topic.facts.length && topic.questions.every((question) => question.endsWith('?')),
      );
    }
  });

  it('toggles the active term at noon Eastern with partial, staged and delayed records', () => {
    const house = civicDirectory.offices.find((office) => office.chamber === 'house')!;
    const incoming: CivicSnapshot = {
      congress: 120,
      revision: 1,
      effectiveFrom: '2027-01-03T17:00:00Z',
      effectiveUntil: '2029-01-03T17:00:00Z',
      recordedOn: '2027-01-03',
      sources: {
        house: { congress: 120, publishedOn: '2027-01-03', verifiedOn: '2027-01-03' },
        senate: null,
        senateCommittees: null,
      },
      offices: [{ ...house, committees: [], channels: [] }],
      pendingOffices: [
        {
          id: 'T000001',
          name: 'Test pending member',
          chamber: 'house',
          state: 'CA',
          district: 12,
          source: house.source,
        },
      ],
      vacancies: [{ state: 'CA', district: 13 }],
      committees: [],
    };
    const historic = { ...directory, snapshots: [civicDirectory] };
    const testDirectory = DirectorySchema.parse({
      ...historic,
      snapshots: [civicDirectory, incoming],
    });
    assert.equal(currentCongress(rollover - 1), 119);
    assert.equal(currentCongress(rollover), 120);
    assert.equal(activeSnapshot(testDirectory, rollover - 1)?.congress, 119);
    assert.equal(activeSnapshot(historic, rollover), undefined);
    const active = activeSnapshot(testDirectory, rollover)!;
    assert.equal(active.congress, 120);
    assert.equal(active.sources.senate, null);
    assert.equal(active.offices[0]?.channels.length, 0);
    assert.equal(
      active.offices.some((office) => office.id === 'T000001'),
      false,
    );
    assert.deepEqual(active.vacancies, [{ state: 'CA', district: 13 }]);
    assert.ok(!committeesAreCurrent(active, 'senate', rollover));
    incoming.sources.house!.congress = 119;
    assert.throws(
      () => DirectorySchema.parse({ ...historic, snapshots: [civicDirectory, incoming] }),
      /cross-Congress/,
    );
  });

  it('moves a congressional measure to historical without carrying its identifier or cutoff forward', () => {
    const old: CongressionalProceeding = {
      congress: 119,
      session: 2,
      measure: 'hr',
      number: 5,
      state: 'pending',
    };
    const next: CongressionalProceeding = { ...old, congress: 120, session: 1 };
    assert.notEqual(congressionalIdentifier(old), congressionalIdentifier(next));
    assert.equal(proceedingStatus(old, rollover - 1), 'pending');
    assert.equal(proceedingStatus(old, rollover), 'historical');
    assert.equal(proceedingStatus(next, rollover - 1), 'future');
    assert.equal(proceedingStatus(next, rollover), 'pending');
    assert.equal(
      proceedingStatus({ ...old, endsAt: '2027-01-02T17:00:00Z' }, rollover - 1),
      'closed',
    );
    assert.equal(proceedingStatus({ ...old, state: 'enacted' }, rollover - 1), 'closed');
  });
});

describe('civic handoffs', () => {
  it('preserves v1 handoffs and renders civic data only in the prepared draft', async () => {
    const old = sample();
    assert.equal(validate(old).h.civicResponse, undefined);
    const input = sample();
    input.civicResponse = {
      version: 1,
      identifier: 'H.R. 11301',
      jurisdiction: {
        kind: 'federal_legislature',
        code: 'US',
        name: 'U.S. House of Representatives',
      },
      status: 'Introduced and referred.',
      verifiedOn: '2026-12-10',
      evidence: [input.evidence[0].id],
      provisions: [
        {
          text: 'Transfer registration is under consideration.',
          evidence: [input.evidence[0].id],
        },
      ],
      topics: ['privacy-civil-liberties'],
      channels: [],
      deadlines: [],
    };
    const h = validate(input).h;
    const congressional = {
      ...h.civicResponse!,
      congressional: { congress: 119, session: 2, measure: 'hr', number: 1, state: 'pending' },
    } as const;
    validateCivicResponse(congressional, h.evidence, '2026-12-11');
    assert.throws(
      () =>
        validateCivicResponse(
          {
            ...congressional,
            congressional: { ...congressional.congressional, endsAt: '2027-02-02T17:00:00Z' },
          },
          h.evidence,
          '2026-12-11',
        ),
      /match the recorded federal term/,
    );
    const files = await prepare(h);
    const front = parse(String(files.get('article.md')).split('---')[1]!);
    assert.equal(front.draft, true);
    assert.deepEqual(front.civicResponse, h.civicResponse);
    assert.match(String(files.get('REVIEW.md')), /Civic evidence/);
    assert.throws(
      () => validateCivicResponse(h.civicResponse!, [], '2026-12-11'),
      /verified primary/,
    );
    assert.throws(
      () =>
        validateCivicResponse(
          { ...h.civicResponse!, topics: ['missing-topic'] },
          h.evidence,
          '2026-12-11',
        ),
      /unknown library topic/,
    );
    assert.throws(
      () => validateCivicResponse(h.civicResponse!, h.evidence, '2026-12-09'),
      /review date/,
    );
    assert.equal(
      CivicResponseSchema.safeParse({
        ...h.civicResponse,
        channels: [
          {
            office: 'Office',
            label: 'Office contact',
            kind: 'contact',
            value: 'https://house.gov.evil.example/',
            verifiedOn: '2026-12-11',
            evidence: input.evidence[0].id,
          },
        ],
      }).success,
      false,
    );
  });
});

describe('correspondence', () => {
  const basic = {
    office: '',
    position: '',
    context: '',
    question: '',
    questions: [] as string[],
    length: 'standard' as const,
    subject: '',
  };
  it('does not insert a stance or a question the reader did not choose', () => {
    assert.equal(buildDraft(basic), '');
    const text = buildDraft({
      ...basic,
      position: 'My own position.',
      questions: ['What is measured?', 'What about costs?'],
    });
    assert.match(text, /My own position/);
    assert.match(text, /What is measured\?/);
    assert.doesNotMatch(text, /I support/);
    assert.doesNotMatch(text, /concerns about/);
    assert.match(
      buildDraft({ ...basic, subject: 'Public comments', context: 'I live locally.' }, true),
      /calling about Public comments/,
    );
  });

  it('includes only the selected questions, up to the chosen length', () => {
    const questions = ['One?', 'Two?', 'Three?', 'Four?', 'Five?'];
    const brief = buildDraft({ ...basic, questions, length: 'brief' });
    assert.match(brief, /Two\?/);
    assert.doesNotMatch(brief, /Three\?/);
    const detailed = buildDraft({ ...basic, questions, length: 'detailed' });
    assert.match(detailed, /Five\?/);
    assert.equal(
      buildDraft({ ...basic, questions: ['  ', ''] }),
      '',
      'Blank questions must not create a draft',
    );
  });

  it('adds a stance sentence only when the reader selects one', () => {
    assert.equal(stanceSentence('', 'H.R. 1'), '');
    assert.equal(stanceSentence('own', 'H.R. 1'), '');
    assert.equal(stanceSentence('support', ''), '');
    assert.equal(stanceSentence('support', 'H.R. 1'), 'I support H.R. 1.');
    const concern = buildDraft({ ...basic, stance: 'concern', identifier: 'H.R. 1' });
    assert.match(concern, /I have concerns about H\.R\. 1\./);
    assert.doesNotMatch(concern, /support/i);
  });

  it('encodes a single mail draft with no header injection', () => {
    const target = mailDraft(
      'office@example.gov',
      'Question\nBcc: unexpected@example.gov',
      'Line 1\nLine 2 & more',
    );
    const url = new URL(target);
    assert.equal(url.pathname, 'office@example.gov');
    assert.equal(url.searchParams.has('bcc'), false);
    assert.equal(url.searchParams.get('body'), 'Line 1\r\nLine 2 & more');
  });

  describe('jurisdiction lookups', () => {
    const channel = {
      office: 'California Legislature',
      label: 'Find your California Assembly and Senate representatives',
      kind: 'website',
      value: 'https://findyourrep.legislature.ca.gov/',
      verifiedOn: '2026-12-11',
      evidence: 'EV-10008',
    };
    const lookup = (overrides: Record<string, unknown> = {}) => ({
      schema_version: 1,
      records: [
        {
          jurisdiction: 'California',
          kind: 'state_legislature',
          name: 'California State Legislature',
          channels: [channel],
          revisions: [
            { revision: 1, date: '2026-12-11', summary: 'Recorded the verified state lookup.' },
          ],
          ...overrides,
        },
      ],
    });

    it('accepts a verified state lookup and rejects a duplicate jurisdiction', () => {
      assert.equal(CivicJurisdictionsSchema.safeParse(lookup()).success, true);
      const record = lookup().records[0];
      assert.equal(
        CivicJurisdictionsSchema.safeParse({ schema_version: 1, records: [record, record] })
          .success,
        false,
        'two lookups for one jurisdiction would make the recipient path ambiguous',
      );
    });

    it('rejects an unverified or non-government channel target', () => {
      assert.equal(
        CivicJurisdictionsSchema.safeParse(
          lookup({ channels: [{ ...channel, value: 'https://example.com/lookup' }] }),
        ).success,
        false,
      );
      assert.equal(
        CivicJurisdictionsSchema.safeParse(
          lookup({
            channels: [{ ...channel, value: 'http://findyourrep.legislature.ca.gov/' }],
          }),
        ).success,
        false,
      );
    });

    it('ships only lookups whose evidence is a verified primary record', () => {
      const evidence = new Map(civicLibrary.evidence.map((record) => [record.id, record]));
      for (const record of civicJurisdictions.records) {
        for (const item of record.channels) {
          assert.equal(
            evidence.get(item.evidence)?.verificationStatus,
            'verified_primary',
            `${record.jurisdiction} must cite a verified primary source`,
          );
          assert.equal(evidence.get(item.evidence)?.sourceUrl, item.value);
        }
      }
      assert.deepEqual(
        civicJurisdictions.records.map((record) => record.jurisdiction),
        ['California'],
        'the registry covers the jurisdictions the tracker actually records',
      );
    });
  });

  describe('proceeding lifecycle', () => {
    it('treats only a pending proceeding as active legislative business', () => {
      assert.equal(proceedingIsActive('pending'), true);
      for (const state of ['closed', 'historical', 'future', 'unverified'] as const) {
        assert.equal(proceedingIsActive(state), false, `${state} must not render as active`);
        assert.ok(PROCEEDING_MESSAGES[state].length > 20);
      }
      assert.match(PROCEEDING_MESSAGES.historical, /historical legislative record/);
    });

    it('addresses a state legislator when no office has been selected', () => {
      const text = buildDraft({
        office: 'state legislator',
        position: 'My own position.',
        context: '',
        question: '',
        questions: [],
        length: 'standard',
        subject: 'AB 1',
      });
      assert.match(text, /^Dear state legislator,$/m);
      assert.doesNotMatch(text, /office staff/);
    });
  });
});
