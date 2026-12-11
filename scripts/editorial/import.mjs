import assert from 'node:assert/strict';
import { isDeepStrictEqual } from 'node:util';
import { stringify } from 'yaml';
import sharp from 'sharp';
import { civicEvidenceIds } from '../../src/schemas/civic.ts';
import { validateCivicResponse } from '../../src/lib/civic.ts';
import { Handoff } from '../../src/schemas/editorial-handoff.ts';
import { ArticleFrontmatterSchema } from '../../src/schemas/article.ts';
import { EvidenceRecordSchema } from '../../src/schemas/evidence.ts';
import { isPublishable } from '../../src/lib/publication.ts';
import { renderCard } from '../generate-social-cards.mjs';

// Only generated syntax becomes Markdown. External prose is a single literal paragraph.
const literal = (s) =>
  s
    .replace(/[^\p{L}\p{N} ,.:’–—-]/gu, (c) => '&#' + c.codePointAt(0) + ';')
    .replace(/^([-0-9. ]+)/, (m) => [...m].map((c) => '&#' + c.codePointAt(0) + ';').join(''));
const unique = (values, message) => assert.equal(new Set(values).size, values.length, message);
const json = (value) => JSON.stringify(value, null, 2) + '\n';
const anchor = (h) => h.evidence.find((e) => e.id === h.anchorEvidence)?.sourceUrl;
function urlOf(value) {
  const u = new URL(value);
  assert.ok(
    u.protocol === 'https:' && !u.username && !u.password && !/[\s<>\\]/u.test(value),
    'A citation must be a credential-free HTTPS URL',
  );
  return u.href.replace(/[()]/g, (c) => (encodeURIComponent(c) === '(' ? '%28' : '%29'));
}
function evidenceHistory(old, next) {
  if (isDeepStrictEqual(old, next)) return;
  assert.ok(
    next &&
      old.sourceUrl === next.sourceUrl &&
      next.revisions.length === old.revisions.length + 1 &&
      isDeepStrictEqual(old.revisions, next.revisions.slice(0, -1)),
    'Changed evidence needs the same source and an appended revision',
  );
}
/** @typedef {import('zod').infer<typeof Handoff>} Submission */
/**
 * @param {unknown} input
 * @param {{history?: Submission[], candidates?: Submission[], articles?: {slug:string,title:string,urls:string[]}[], corpus?: unknown[]}} state
 */
export function validate(
  input,
  { history = [], candidates = [], articles = [], corpus = [] } = {},
) {
  const h = Handoff.parse(input);
  if (h.civicResponse)
    validateCivicResponse(h.civicResponse, h.evidence, h.discoveredAt.slice(0, 10));
  const records = new Map(h.evidence.map((e) => [e.id, e]));
  unique(
    h.evidence.map((e) => e.id),
    'Repeated evidence ID',
  );
  unique(
    h.evidence.map((e) => e.sourceUrl),
    'Repeated evidence URL',
  );
  unique(
    h.body.map((c) => c.id),
    'Repeated claim ID',
  );
  assert.ok(
    Date.parse(h.eventAt) <= Date.parse(h.discoveredAt),
    'Discovery precedes the event',
  );
  for (const c of h.body)
    assert.ok(!/[\r\n\t]/u.test(c.text), 'Use one plain-text paragraph per claim');
  const allText = JSON.stringify(h);
  assert.ok(
    !/[\u007f\u202a-\u202e\u2066-\u2069]/u.test(allText) &&
      !/-----BEGIN (?:RSA |EC |OPENSSH )?PRIVATE KEY-----|\b(?:gh[pousr]_[A-Za-z0-9]{20,}|github_pat_[A-Za-z0-9_]{30,}|AKIA[A-Z0-9]{16})/.test(
        allText,
      ),
    'Unsafe control characters or possible credentials',
  );
  for (const e of h.evidence) {
    urlOf(e.sourceUrl);
    assert.ok(e.archiveUrl, 'Provide an archive or immutable source permalink for each record');
    urlOf(e.archiveUrl);
    const byId = corpus.find((c) => c.id === e.id);
    const byUrl = corpus.find((c) => c.sourceUrl === e.sourceUrl);
    assert.ok(!byUrl || byUrl.id === e.id, 'Existing source has a different permanent ID');
    const existing = byId && EvidenceRecordSchema.parse(byId);
    assert.ok(
      isDeepStrictEqual(e.relatedRecords, existing?.relatedRecords ?? []),
      'Preserve existing related records and propose new changes through recordUpdates',
    );
    if (existing && !isDeepStrictEqual(existing, e)) {
      assert.ok(
        e.sourceUrl === existing.sourceUrl &&
          e.revisions.length > existing.revisions.length &&
          isDeepStrictEqual(
            existing.revisions,
            e.revisions.slice(0, existing.revisions.length),
          ),
        'Proposed evidence must extend the existing corpus history',
      );
    }
  }
  for (const claim of h.body) {
    for (const id of claim.evidence)
      assert.ok(
        records.has(id) && records.get(id).verificationStatus !== 'retracted',
        'Unresolved or retracted claim citation',
      );
    if (claim.claimType === 'verified_fact')
      assert.ok(
        claim.evidence.some((id) => records.get(id).verificationStatus === 'verified_primary'),
        'Verified fact requires verified primary evidence',
      );
    if (['unknown', 'research_hypothesis'].includes(claim.claimType))
      assert.ok(claim.testNote, 'State what would settle the question');
  }
  for (const update of h.recordUpdates)
    for (const id of update.evidence)
      assert.ok(records.has(id), 'Unresolved record update citation');
  if (h.anchorEvidence !== null)
    assert.ok(records.has(h.anchorEvidence), 'Anchor citation missing');
  if (h.disposition === 'news_dispatch')
    assert.ok(
      h.body.some((c) => c.claimType === 'verified_fact') &&
        records.get(h.anchorEvidence)?.verificationStatus === 'verified_primary',
      'News requires a verified event and a verified primary anchor',
    );
  const reply = h.rightOfReply;
  assert.ok(
    !h.adverseClaims.length || reply.required,
    'Adverse claims require a right-of-reply assessment',
  );
  assert.ok(
    reply.required
      ? reply.recipients.length && reply.status !== 'not_required'
      : !reply.recipients.length && reply.status === 'not_required',
    'Inconsistent reply status',
  );
  for (const item of articles)
    assert.ok(
      item.slug !== h.slug &&
        item.title !== h.headline &&
        !(anchor(h) && item.urls.includes(anchor(h)) && !h.relatedStories.includes(item.slug)),
      'Existing article or draft overlap: relate distinct follow-up coverage or request editorial reconciliation',
    );
  for (const other of candidates.filter((c) => c.storyId !== h.storyId)) {
    assert.ok(
      other.slug !== h.slug &&
        other.headline !== h.headline &&
        !(anchor(h) && anchor(h) === anchor(other)),
      'Story already has a candidate',
    );
    for (const e of other.evidence) {
      const found = h.evidence.find((x) => x.id === e.id || x.sourceUrl === e.sourceUrl);
      if (found)
        assert.ok(isDeepStrictEqual(found, e), 'Evidence conflicts with an existing candidate');
    }
  }
  for (const id of h.relatedStories)
    assert.ok(
      id !== h.storyId &&
        (articles.some((a) => a.slug === id) || candidates.some((c) => c.storyId === id)),
      'Unresolved related story',
    );
  const same = history.find((x) => x.revision === h.revision);
  if (same) {
    assert.ok(isDeepStrictEqual(h, same), 'Conflicting content for an existing revision');
    return { h, duplicate: true };
  }
  const last = history.at(-1);
  assert.equal(
    h.revision,
    (last?.revision ?? 0) + 1,
    'Submit the next consecutive story revision',
  );
  if (last) {
    assert.ok(
      last.slug === h.slug &&
        last.eventAt === h.eventAt &&
        Date.parse(last.discoveredAt) <= Date.parse(h.discoveredAt),
      'Preserve the story slug, event and discovery ordering',
    );
    for (const e of last.evidence) evidenceHistory(e, records.get(e.id));
  }
  return { h, duplicate: false };
}

/** @param {Submission} h @returns {Promise<Map<string,string|Buffer>>} */
export async function prepare(h) {
  const status = h.rightOfReply.required
    ? 'pending_right_of_reply'
    : {
        news_dispatch: 'ready_for_owner_review',
        research_investigation: 'continuing_investigation',
        verification_queue: 'pending_verification',
      }[h.disposition];
  const front = ArticleFrontmatterSchema.parse({
    title: h.headline,
    description: h.summary,
    pubDate: h.discoveredAt.slice(0, 10),
    section: h.disposition === 'research_investigation' ? 'analysis' : 'briefing',
    author: 'The Open Frontier editorial desk',
    epistemicNote: h.epistemicNote,
    sources: h.evidence.map((e) => e.id),
    socialImage: '/social/og-' + h.slug + '.png',
    draft: true,
    publicationStatus: status,
    knownLimitations: h.knownLimitations,
    adverseClaims: h.adverseClaims,
    rightOfReply: h.rightOfReply,
    civicResponse: h.civicResponse,
  });
  assert.ok(!isPublishable(front));
  const body = h.body.map((c) => {
    const sources = c.evidence.map(
      (id) => '[' + id + '](' + urlOf(h.evidence.find((e) => e.id === id).sourceUrl) + ')',
    );
    return (
      '**' +
      c.claimType.replaceAll('_', ' ') +
      '** — ' +
      literal(c.text) +
      ' ' +
      sources.join(' ')
    );
  });
  const image = await renderCard({
    title: h.socialCard.title,
    eyebrow: h.category,
    footnote: 'Event dated ' + h.eventAt.slice(0, 10),
  });
  const meta = await sharp(image).metadata();
  assert.ok(meta.format === 'png' && meta.width === 1200 && meta.height === 630);
  const packet = [
    '# Owner review',
    '',
    literal(h.headline),
    '',
    'Revision ' + h.revision + ' · ' + literal(h.revisionNote),
    '',
    'Disposition: ' +
      h.disposition +
      '. Editorial status: ' +
      status +
      '. Release authorization: pending.',
    '',
    '[Draft article](article.md) · [Evidence records](evidence.json) · [Social preview](card.png) · [Complete submission and draft distribution copy](handoff.json)',
    '',
    '## Evidence and open questions',
    '',
    literal(h.epistemicNote),
    '',
    ...[...h.knownLimitations, ...h.unresolvedQuestions].map((s) => '- ' + literal(s)),
    '',
    '## Right of reply',
    '',
    literal(h.rightOfReply.note),
    '',
    'Status: ' +
      h.rightOfReply.status +
      '. Recipients: ' +
      (h.rightOfReply.recipients.map(literal).join(', ') || 'none') +
      '.',
    '',
    ...(h.civicResponse
      ? [
          '## Civic response',
          '',
          'Review the policy status, cited provisions, office channels, deadlines and verification dates in the draft frontmatter.',
          'Civic evidence: ' + civicEvidenceIds(h.civicResponse).join(', '),
          '',
        ]
      : []),
    '## Proposed record changes',
    '',
    ...(h.recordUpdates.length ? [] : ['No record changes proposed.']),
    ...h.recordUpdates.map(
      (r) =>
        '- ' +
        r.recordType +
        ' / ' +
        r.recordKey +
        ' — ' +
        literal(r.proposedChange) +
        ' (' +
        r.evidence.join(', ') +
        ')',
    ),
    '',
    '## Draft distribution copy',
    '',
    ...h.distributionCopy.map(
      (item) =>
        literal(item.channel) +
        ' — ' +
        literal(item.text) +
        ' https://theopenfrontier.org/ledger/' +
        h.slug +
        '/',
    ),
    '',
    '## Decision',
    '',
    'Review the cited primary material, declared limitations, conflicts and reply obligations. Record the owner’s decision on this exact revision. A separate owner-authorized release change promotes eligible material and its card into the publication. Investigations and verification leads stay in the queue.',
  ];
  return new Map([
    [
      'article.md',
      '---\n' + stringify(front, { lineWidth: 0 }) + '---\n\n' + body.join('\n\n') + '\n',
    ],
    ['handoff.json', json(h)],
    ['evidence.json', json({ schema_version: 1, records: h.evidence })],
    ['card.png', image],
    ['REVIEW.md', packet.join('\n') + '\n'],
  ]);
}
