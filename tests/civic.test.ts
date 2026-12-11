import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { describe, it } from 'node:test';
import {
  buildDraft,
  deadlineStatus,
  filterOffices,
  isStale,
  mailDraft,
  officeIsStale,
} from '../src/lib/civic-browser.ts';
import { civicDirectory } from '../src/lib/civic-directory.ts';
import { civicLibrary, validateCivicResponse } from '../src/lib/civic.ts';
import { CivicResponseSchema } from '../src/schemas/civic.ts';
import { validate, prepare } from '../scripts/editorial/import.mjs';
import { parse } from 'yaml';

const sample = () => JSON.parse(readFileSync('editorial/examples/trace-act.json', 'utf8'));
const filters = { state: '', district: '', chamber: '', committee: '', search: '' };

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
    questions: [],
    length: 'standard' as const,
    subject: '',
  };
  it('does not insert a stance by default and uses only selected questions and reader text', () => {
    assert.equal(buildDraft(basic), '');
    const text = buildDraft({
      ...basic,
      position: 'My own position.',
      questions: [['What is measured?', 'What about costs?']],
    });
    assert.match(text, /My own position/);
    assert.match(text, /What is measured/);
    assert.doesNotMatch(text, /What about costs/);
    assert.match(
      buildDraft({ ...basic, subject: 'Public comments', context: 'I live locally.' }, true),
      /calling about Public comments/,
    );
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
});
