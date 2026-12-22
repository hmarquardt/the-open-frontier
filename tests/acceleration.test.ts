import assert from 'node:assert/strict';
import { existsSync, readFileSync } from 'node:fs';
import { describe, it } from 'node:test';

import { loadAccelerationFeature, referencedEvidenceIds } from '../src/lib/acceleration.ts';
import { getCorpus } from '../src/lib/corpus.ts';
import { tierForKind } from '../src/schemas/evidence.ts';
import { STATIC_ROUTES } from '../src/lib/routes.ts';

const corpus = getCorpus();
const view = loadAccelerationFeature(corpus);
const { feature, evidence, claims } = view;
const evidenceById = new Map(evidence.map((record) => [record.id, record]));

describe('The Case for Acceleration feature', () => {
  it('loads and validates against the research corpus', () => {
    assert.equal(feature.slug, 'case-for-acceleration');
    assert.equal(feature.sections.length, 8);
    assert.equal(claims.length, 76);
    assert.equal(feature.status, 'approved_for_publication');
    assert.equal(feature.rightOfReply.status, 'not_required');
    assert.equal(evidence.length, 57);
    for (const id of ['EV-900013', 'EV-900014', 'EV-900049']) {
      assert.ok(!corpus.evidence.some((record) => record.id === id));
      assert.ok(!referencedEvidenceIds(feature).includes(id));
    }
  });

  it('keeps the requested section anchors in order', () => {
    assert.deepEqual(
      feature.sections.map((section) => section.id),
      [
        'overview',
        'existing-law',
        'effective-altruism',
        'regulatory-capture',
        'benefits',
        'cost-of-delay',
        'counterarguments',
        'principles',
      ],
    );
  });

  it('never calls a claim a verified fact without primary-tier evidence', () => {
    for (const claim of claims) {
      if (claim.claimType !== 'verified_fact') continue;
      assert.ok(claim.evidence.length > 0, `${claim.id} has no citation`);
      const hasPrimary = claim.evidence.some((id) => {
        const record = evidenceById.get(id);
        return record ? tierForKind(record.kind) === 'primary' : false;
      });
      assert.ok(hasPrimary, `${claim.id} has no primary-tier source`);
    }
  });

  it('keeps unknown claims empty and testable', () => {
    const unknowns = claims.filter((claim) => claim.claimType === 'unknown');
    assert.ok(unknowns.length >= 4);
    for (const claim of unknowns) {
      assert.equal(claim.evidence.length, 0, `${claim.id} cites evidence while unknown`);
      assert.ok((claim.testNote ?? '').length >= 8, `${claim.id} has no settling test`);
    }
  });

  it('requires a settling test for every research hypothesis', () => {
    for (const claim of claims.filter((c) => c.claimType === 'research_hypothesis')) {
      assert.ok((claim.testNote ?? '').length >= 8, `${claim.id} has no settling test`);
    }
  });

  it('resolves every substantive citation to a real record', () => {
    for (const id of referencedEvidenceIds(feature)) {
      assert.ok(
        corpus.evidence.some((record) => record.id === id),
        `unknown evidence ${id}`,
      );
      assert.ok(evidenceById.has(id), `view omitted ${id}`);
    }
  });

  it('marks secondary reporting as secondary and never upgrades it', () => {
    for (const record of evidence.filter((r) => r.kind === 'news_report')) {
      assert.notEqual(record.verificationStatus, 'verified_primary');
    }
    const ap = evidenceById.get('EV-900001');
    assert.equal(ap?.kind, 'news_report');
    assert.equal(ap?.verificationStatus, 'verified_secondary');
  });

  it('retains the primary memorandum limitation explicitly', () => {
    const claimsText = claims.map((claim) => claim.text).join(' ');
    assert.match(claimsText, /primary text was not obtained|not publicly released/i);
    assert.match(
      feature.epistemicNote,
      /not available as a primary document|attributed to secondary reporting/i,
    );
  });

  it('distinguishes allegations, settlements, rulings and staff reports in the matrix', () => {
    const stages = feature.legalMatrix.map((row) => row.stage).join(' ');
    assert.match(stages, /allegation/i);
    assert.match(stages, /settlement/i);
    assert.match(stages, /ruling|interpretation/i);
    assert.match(stages, /staff report/i);
    for (const row of feature.legalMatrix) {
      assert.ok(row.evidence.length > 0, `${row.harm} has no evidence`);
    }
  });

  it('draws only evidenced funding-flow edges and avoids an inferred developer-funder link', () => {
    for (const edge of feature.fundingFlows.edges) {
      assert.ok(edge.evidence.length > 0, `${edge.from}->${edge.to} has no evidence`);
    }
    const inferred = feature.fundingFlows.edges.some(
      (edge) =>
        ['anthropic', 'openai', 'microsoft', 'google', 'meta'].includes(edge.from) &&
        edge.to === 'coefficient-giving',
    );
    assert.equal(inferred, false);
    assert.match(feature.fundingFlows.note, /not rendered as coordination|not coordination/i);
  });

  it('provides comparable charts with numeric data and evidence', () => {
    for (const chart of feature.charts) {
      assert.ok(chart.evidence.length > 0, `${chart.id} has no citation`);
      for (const panel of chart.panels) {
        assert.ok(panel.rows.length >= 2, `${chart.id}/${panel.label} is not a comparison`);
        for (const row of panel.rows) assert.equal(typeof row.value, 'number');
      }
    }
  });

  it('registers the public route, social card and progressive enhancement script', () => {
    assert.ok(STATIC_ROUTES.some((route) => route.path === '/case-for-acceleration/'));
    assert.ok(existsSync('public/acceleration.js'));
    assert.ok(existsSync('public/social/og-case-for-acceleration.png'));
    const page = readFileSync('src/pages/case-for-acceleration.astro', 'utf8');
    assert.match(page, /socialImage="\/social\/og-case-for-acceleration\.png"/);
    assert.match(page, /<script is:inline defer src="\/acceleration\.js"><\/script>/);
  });
});
