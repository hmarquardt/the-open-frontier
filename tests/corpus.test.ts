import assert from 'node:assert/strict';
import { describe, it } from 'node:test';

import {
  checkEvidentiaryRules,
  checkReferentialIntegrity,
  loadCorpus,
  rawCorpus,
} from '../src/lib/corpus.ts';
import type { Corpus } from '../src/lib/corpus-types.ts';

/**
 * Corpus integrity.
 *
 * These tests run against the real, committed datasets. They are the check that
 * the research actually in the repository obeys the rules the site publishes —
 * not just that the schemas would allow it.
 */

const { corpus, issues } = loadCorpus();

describe('committed corpus', () => {
  it('validates with zero issues', () => {
    assert.deepEqual(issues, []);
  });

  it('loads every dataset from disk', () => {
    const names = Object.keys(rawCorpus);
    assert.equal(names.length, 13);
    assert.ok(names.includes('funding'), 'the funding registry must load with the corpus');
    for (const name of names) {
      assert.ok(rawCorpus[name as keyof typeof rawCorpus], `${name} dataset missing`);
    }
  });

  it('reports the corpus size accurately, with no invented records', () => {
    // Phase 1: the corpus contains verified research. If these counts change, the
    // homepage counters and the Phase 1 report must change with them.
    assert.equal(corpus.evidence.length, 141);
    assert.equal(corpus.relationships.length, 9);
    assert.equal(corpus.legislation.length, 11);
    assert.equal(corpus.financialDisclosures.length, 3);
    assert.ok(corpus.organizations.length >= 10);
    assert.ok(corpus.people.length >= 5);
  });
});

describe('founding dossier', () => {
  it('contains all nine declared lines of inquiry', () => {
    assert.equal(corpus.dossierItems.length, 9);
  });

  it('numbers items 1..9 with no gaps', () => {
    const sequences = corpus.dossierItems.map((item) => item.sequence).sort((a, b) => a - b);
    assert.deepEqual(sequences, [1, 2, 3, 4, 5, 6, 7, 8, 9]);
  });

  it('never claims a status it has not earned', () => {
    for (const item of corpus.dossierItems) {
      if (item.status === 'documented') {
        assert.ok(item.evidence.length > 0, `${item.id} claims documented with no evidence`);
      }
      if (item.status === 'not_started') {
        assert.equal(item.evidence.length, 0, `${item.id} is not started but cites evidence`);
      }
    }
  });

  it('states disconfirming evidence for every item', () => {
    for (const item of corpus.dossierItems) {
      assert.ok(
        item.counterEvidenceNote.length >= 20,
        `${item.id} has no meaningful counter-evidence requirement`,
      );
    }
  });

  it('labels every claim and never asserts a fact without evidence', () => {
    for (const item of corpus.dossierItems) {
      for (const claim of item.claims) {
        if (claim.claimType === 'verified_fact') {
          assert.ok(claim.evidence.length > 0, `${item.id}/${claim.id} is an unsourced fact`);
        }
        if (claim.claimType === 'research_hypothesis' || claim.claimType === 'unknown') {
          assert.ok(claim.testNote, `${item.id}/${claim.id} has no settling test`);
        }
      }
    }
  });

  it('uses only the published claim vocabulary', () => {
    const allowed = new Set([
      'verified_fact',
      'attributed_statement',
      'disputed_claim',
      'research_hypothesis',
      'editorial_interpretation',
      'unknown',
    ]);
    for (const item of corpus.dossierItems) {
      for (const claim of item.claims) {
        assert.ok(allowed.has(claim.claimType), `unknown claim type ${claim.claimType}`);
      }
    }
  });
});

describe('source registry', () => {
  it('registers publishers with both uses and limits', () => {
    assert.ok(corpus.sources.length >= 5);
    for (const source of corpus.sources) {
      assert.ok(source.useFor.length >= 10, `${source.id} has no stated use`);
      assert.ok(source.limits.length >= 10, `${source.id} has no stated limits`);
    }
  });

  it('never registers a journalist outlet as primary for its own reporting', () => {
    for (const source of corpus.sources) {
      if (source.category === 'journalism') {
        assert.equal(source.tier, 'secondary', `${source.id} should be secondary`);
      }
    }
  });
});

/** A minimal but valid corpus used to prove the integrity checks actually fire. */
const syntheticCorpus = (overrides: Partial<Corpus> = {}): Corpus => ({
  organizations: [
    {
      id: 'acme',
      name: 'Acme Labs',
      summary: 'A synthetic organisation used only to test the integrity checks.',
      type: 'company',
      jurisdiction: 'Test',
      evidence: ['EV-0001'],
      identifiers: [],
      revisions: [{ revision: 1, date: '2026-12-01', summary: 'Test fixture record created' }],
    },
    {
      id: 'institute',
      name: 'An Institute',
      summary: 'A second synthetic organisation used only to test integrity checks.',
      type: 'think_tank',
      jurisdiction: 'Test',
      evidence: ['EV-0001'],
      identifiers: [],
      revisions: [{ revision: 1, date: '2026-12-01', summary: 'Test fixture record created' }],
    },
  ],
  people: [],
  legislation: [],
  corporatePolicies: [],
  financialDisclosures: [],
  grantsInvestments: [],
  relationships: [],
  researchRestrictions: [],
  regulatoryEvents: [],
  funding: [],
  evidence: [
    {
      id: 'EV-0001',
      title: 'A primary filing',
      kind: 'regulatory_filing',
      publisher: 'An agency',
      sourceUrl: 'https://example.gov/1',
      retrievalDate: '2026-12-01',
      summary: 'A synthetic evidence record used to exercise the integrity checks.',
      verificationStatus: 'verified_primary',
      language: 'en',
      accessRestricted: false,
      relatedRecords: [],
      revisions: [{ revision: 1, date: '2026-12-01', summary: 'Test fixture record created' }],
    },
    {
      id: 'EV-0002',
      title: 'A news report',
      kind: 'news_report',
      publisher: 'A newspaper',
      sourceUrl: 'https://news.example/1',
      retrievalDate: '2026-12-01',
      summary: 'A synthetic secondary source used to exercise the integrity checks.',
      verificationStatus: 'verified_secondary',
      language: 'en',
      accessRestricted: false,
      relatedRecords: [],
      revisions: [{ revision: 1, date: '2026-12-01', summary: 'Test fixture record created' }],
    },
  ],
  dossierItems: [],
  sources: [],
  ...overrides,
});

describe('integrity checks are not decorative', () => {
  it('passes on a clean synthetic corpus', () => {
    const corpus = syntheticCorpus();
    assert.deepEqual(checkReferentialIntegrity(corpus), []);
    assert.deepEqual(checkEvidentiaryRules(corpus), []);
  });

  it('catches a dangling evidence citation', () => {
    const corpus = syntheticCorpus();
    corpus.organizations[0]!.evidence = ['EV-9999'];
    const issues = checkReferentialIntegrity(corpus);
    assert.equal(issues.length, 1);
    assert.match(issues[0]!.message, /Unknown evidence reference/);
  });

  it('catches a documented relationship with no primary source', () => {
    const corpus = syntheticCorpus();
    corpus.relationships = [
      {
        id: 'acme-rel',
        subjectKind: 'organization',
        subjectId: 'acme',
        objectKind: 'organization',
        objectId: 'institute',
        relationType: 'board_seat',
        description: 'A documented relationship resting only on a newspaper report.',
        assertion: 'documented',
        corroboration: 'multiple_independent_sources',
        applicableFrom: '2026-01-01',
        evidence: ['EV-0002'],
        revisions: [
          { revision: 1, date: '2026-12-01', summary: 'Test fixture record created' },
        ],
      },
    ];
    const issues = checkEvidentiaryRules(corpus);
    assert.equal(issues.length, 1);
    assert.match(issues[0]!.message, /primary-tier source/);
  });
});
