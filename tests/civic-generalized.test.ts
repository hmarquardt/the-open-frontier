import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { join } from 'node:path';
import { describe, it } from 'node:test';
import { parse } from 'yaml';
import {
  buildCivicPolicyView,
  civicPanelSources,
  civicPolicyIndex,
} from '../src/lib/civic-context.ts';
import { loadCorpus } from '../src/lib/corpus.ts';
import { isPublishable } from '../src/lib/publication.ts';
import { ArticleFrontmatterSchema } from '../src/schemas/article.ts';
import { CivicResponseSchema } from '../src/schemas/civic.ts';
import { FIXTURE_REVIEW_DATE, federalFixture } from './helpers/federal-fixture.ts';

const { corpus } = loadCorpus();

function readArticleFrontmatter(slug: string) {
  const md = readFileSync(join('src', 'content', 'articles', `${slug}.md`), 'utf8');
  const match = md.match(/^---\r?\n([\s\S]+?)\r?\n---/);
  assert.ok(match, `${slug} missing frontmatter`);
  return ArticleFrontmatterSchema.parse(parse(match[1]!));
}

function makeNonBillResponse(overrides: Record<string, unknown>) {
  return CivicResponseSchema.parse({
    version: 1,
    policyId: 'sample-policy',
    actionKind: 'other_policy_action',
    policyRef: { recordType: 'none' },
    identifier: 'Sample Policy Action',
    jurisdiction: { kind: 'other', code: 'US', name: 'United States' },
    status: 'Published action.',
    verifiedOn: '2026-12-14',
    evidence: ['EV-162600'],
    provisions: [{ text: 'First operative requirement.', evidence: ['EV-162600'] }],
    topics: ['due-process'],
    channels: [],
    deadlines: [],
    ...overrides,
  });
}

describe('generalized civic-response support', () => {
  it('supports numbered state and federal legislation cleanly', () => {
    const timelineFront = readArticleFrontmatter('december-2026-ai-governance-timeline');
    const stateView = buildCivicPolicyView(corpus, timelineFront.civicResponse!, {
      slug: 'december-2026-ai-governance-timeline',
      reviewDate: FIXTURE_REVIEW_DATE,
    });
    assert.equal(stateView.actionKind, 'numbered_legislation');
    assert.equal(stateView.recipientMode, 'state_legislature');
    assert.equal(stateView.billNumber, 'AB 1');
    assert.equal(stateView.session, '2027-2028');

    const { corpus: fedCorpus, response: fedResponse } = federalFixture();
    const fedView = buildCivicPolicyView(fedCorpus, fedResponse, {
      slug: 'federal-fixture',
      reviewDate: FIXTURE_REVIEW_DATE,
    });
    assert.equal(fedView.actionKind, 'numbered_legislation');
    assert.equal(fedView.recipientMode, 'federal_legislature');
    assert.equal(fedView.supportsLegislatorDirectory, true);
  });

  it('restores approved civic-response metadata on FMVA and California EO N-16-26 accurately', () => {
    const fmvaFront = readArticleFrontmatter('frontier-model-visibility-act-banks-kim');
    assert.ok(fmvaFront.civicResponse);
    const fmvaView = buildCivicPolicyView(corpus, fmvaFront.civicResponse, {
      slug: 'frontier-model-visibility-act-banks-kim',
      reviewDate: '2026-12-14',
    });
    assert.equal(fmvaView.id, 'frontier-model-visibility-act-banks-kim');
    assert.equal(fmvaView.actionKind, 'unnumbered_legislative_proposal');
    assert.equal(fmvaView.recipientMode, 'federal_legislature');
    assert.equal(fmvaView.session, null);
    assert.equal(fmvaView.supportsLegislatorDirectory, true);
    assert.equal(fmvaView.supportsComposer, true);
    assert.equal(fmvaView.activeActionsHidden, false);
    assert.equal(fmvaView.channels.length, 2);
    assert.match(fmvaView.engagementGuidance, /without an assigned official bill number/i);

    const eoFront = readArticleFrontmatter('california-executive-order-n-16-26-ai-readiness');
    assert.ok(eoFront.civicResponse);
    const eoView = buildCivicPolicyView(corpus, eoFront.civicResponse, {
      slug: 'california-executive-order-n-16-26-ai-readiness',
      reviewDate: '2026-12-14',
    });
    assert.equal(eoView.id, 'california-eo-n-16-26-ai-readiness');
    assert.equal(eoView.actionKind, 'executive_order');
    assert.deepEqual(eoView.policyRef, {
      recordType: 'regulatory_event',
      recordId: 'california-eo-n-16-26-ai-readiness',
    });
    assert.equal(eoView.billNumber, 'EO N-16-26');
    assert.equal(eoView.session, null);
    assert.equal(eoView.supportsLegislatorDirectory, false);
    assert.equal(eoView.channels.length, 1);
    assert.match(eoView.engagementGuidance, /not voted on like bills/i);

    for (const view of [fmvaView, eoView]) {
      const listed = new Set(civicPanelSources(view).map((s) => s.id));
      for (const ch of view.channels) assert.ok(listed.has(ch.source.id));
      for (const p of view.provisions) {
        for (const s of p.sources) assert.ok(listed.has(s.id));
      }
      assert.ok(listed.has(view.officialRecord.source.id));
    }
  });

  it('supports executive orders without channels without inventing contacts or comment dockets', () => {
    const eo = makeNonBillResponse({
      policyId: 'california-eo-n-16-26-ai-readiness',
      actionKind: 'executive_order',
      policyRef: {
        recordType: 'regulatory_event',
        recordId: 'california-eo-n-16-26-ai-readiness',
      },
      identifier: 'California Executive Order N-16-26',
      jurisdiction: {
        kind: 'state_executive',
        code: 'US-CA',
        name: 'Governor of California',
      },
      channels: [],
      deadlines: [],
    });
    const view = buildCivicPolicyView(corpus, eo, { reviewDate: '2026-12-14' });
    assert.equal(view.actionKind, 'executive_order');
    assert.equal(view.recipientMode, 'executive_agency');
    assert.equal(view.channelsSource, 'none');
    assert.equal(view.channels.length, 0);
    assert.equal(view.supportsLegislatorDirectory, false);
    assert.equal(view.supportsComposer, false);
    assert.match(view.engagementGuidance, /not voted on like bills/i);
  });

  it('supports regulatory proceedings, open vs expired agency consultations and other policy actions', () => {
    const proceeding = makeNonBillResponse({
      policyId: 'us-pqc-migration-guidance',
      actionKind: 'regulatory_proceeding',
      policyRef: { recordType: 'regulatory_event', recordId: 'us-pqc-migration-guidance' },
      identifier: 'NIST PQC Migration Guidance',
      jurisdiction: { kind: 'federal_regulator', code: 'US', name: 'NIST' },
      evidence: ['EV-10004'],
      provisions: [
        { text: 'Framework guidance on cryptographic risk.', evidence: ['EV-10004'] },
      ],
    });
    const procView = buildCivicPolicyView(corpus, proceeding, { reviewDate: '2026-12-14' });
    assert.equal(procView.recipientMode, 'executive_agency');
    assert.equal(procView.channels.length, 0);
    assert.equal(procView.supportsComposer, false);

    const openConsultation = makeNonBillResponse({
      policyId: 'open-agency-rfi',
      actionKind: 'agency_consultation',
      policyRef: { recordType: 'none' },
      identifier: 'NTIA Open-Weight Request for Comment',
      jurisdiction: { kind: 'federal_regulator', code: 'US', name: 'NTIA' },
      evidence: ['EV-10002'],
      provisions: [{ text: 'Request for public comments.', evidence: ['EV-10002'] }],
      channels: [
        {
          kind: 'consultation',
          value: 'https://www.ntia.gov/',
          verifiedOn: '2026-12-14',
          office: 'NTIA',
          label: 'Submit public comment',
          evidence: 'EV-10002',
        },
      ],
      deadlines: [
        {
          label: 'Initial comment deadline',
          date: '2027-01-15',
          url: 'https://www.ntia.gov/',
          evidence: 'EV-10002',
        },
      ],
    });
    const openView = buildCivicPolicyView(corpus, openConsultation, {
      reviewDate: '2026-12-14',
    });
    assert.equal(openView.actionKind, 'agency_consultation');
    assert.equal(openView.recipientMode, 'public_comment');
    assert.equal(openView.hasActiveDeadlines, true);
    assert.equal(openView.hasExpiredDeadlines, false);
    assert.equal(openView.activeActionsHidden, false);
    assert.equal(openView.supportsComposer, true);

    const expiredView = buildCivicPolicyView(corpus, openConsultation, {
      reviewDate: '2027-02-01',
    });
    assert.equal(expiredView.hasActiveDeadlines, false);
    assert.equal(expiredView.hasExpiredDeadlines, true);
    assert.equal(expiredView.activeActionsHidden, true);
    assert.equal(expiredView.supportsComposer, false);
    assert.match(expiredView.lifecycleMessage ?? '', /deadline has passed/i);

    const otherAction = makeNonBillResponse({
      policyId: 'other-gov-action',
      actionKind: 'other_policy_action',
      policyRef: { recordType: 'none' },
      identifier: 'State Cybersecurity Advisory',
      jurisdiction: { kind: 'other', code: 'US-CA', name: 'California CDT' },
    });
    const otherView = buildCivicPolicyView(corpus, otherAction, { reviewDate: '2026-12-14' });
    assert.equal(otherView.actionKind, 'other_policy_action');
    assert.equal(otherView.recipientMode, 'other');
    assert.equal(otherView.channels.length, 0);
  });

  it('rejects invalid references, non-primary/missing evidence and schema inconsistencies', () => {
    assert.throws(
      () =>
        buildCivicPolicyView(
          corpus,
          makeNonBillResponse({
            billId: 'missing-bill',
            policyRef: undefined,
            policyId: undefined,
            actionKind: undefined,
          }),
          { reviewDate: '2026-12-14' },
        ),
      /does not record/,
    );

    assert.throws(
      () =>
        buildCivicPolicyView(
          corpus,
          makeNonBillResponse({
            policyId: 'missing-event',
            actionKind: 'executive_order',
            policyRef: { recordType: 'regulatory_event', recordId: 'nonexistent-eo' },
          }),
          { reviewDate: '2026-12-14' },
        ),
      /regulatory_event "nonexistent-eo"/,
    );

    assert.throws(
      () =>
        buildCivicPolicyView(
          corpus,
          makeNonBillResponse({
            policyId: undefined,
            actionKind: 'executive_order',
            policyRef: { recordType: 'none' },
          }),
          { reviewDate: '2026-12-14' },
        ),
      /must declare policyId and actionKind/,
    );

    // Secondary-only evidence record in corpus (EV-0001 / EV-0010 etc. check)
    const secondaryEv = corpus.evidence.find(
      (e) => e.verificationStatus !== 'verified_primary',
    );
    assert.ok(secondaryEv, 'Expected a non-primary record in corpus for regression check');
    assert.throws(
      () =>
        buildCivicPolicyView(
          corpus,
          makeNonBillResponse({
            evidence: [secondaryEv.id],
            provisions: [{ text: 'Unsupported secondary claim.', evidence: [secondaryEv.id] }],
          }),
          { reviewDate: '2026-12-14' },
        ),
      /verified primary evidence/,
    );

    assert.throws(
      () =>
        buildCivicPolicyView(
          corpus,
          makeNonBillResponse({
            evidence: ['EV-9999'],
          }),
          { reviewDate: '2026-12-14' },
        ),
      /verified primary evidence/,
    );

    assert.equal(
      CivicResponseSchema.safeParse({
        ...makeNonBillResponse({}),
        billId: 'ab-1-assure-act',
        policyRef: {
          recordType: 'regulatory_event',
          recordId: 'california-eo-n-16-26-ai-readiness',
        },
      }).success,
      false,
    );
  });

  it('includes both published non-bill policies in civicPolicyIndex', () => {
    const articles = [
      'december-2026-ai-governance-timeline',
      'frontier-model-visibility-act-banks-kim',
      'california-executive-order-n-16-26-ai-readiness',
    ]
      .map((slug) => ({ slug, front: readArticleFrontmatter(slug) }))
      .filter(({ front }) => isPublishable(front))
      .map(({ slug, front }) => ({
        slug,
        title: front.title,
        civicResponse: front.civicResponse,
      }));
    const index = civicPolicyIndex(corpus, articles, '2026-12-14');
    const ids = new Set(index.map((item) => item.id));
    assert.ok(ids.has('ab-1-assure-act'));
    assert.ok(ids.has('sb-27-keeping-human-control'));
    assert.ok(ids.has('frontier-model-visibility-act-banks-kim'));
    assert.ok(ids.has('california-eo-n-16-26-ai-readiness'));
  });
});
