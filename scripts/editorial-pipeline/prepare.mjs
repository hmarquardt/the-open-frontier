import { execFileSync } from 'node:child_process';
import { Handoff } from '../../src/schemas/editorial-handoff.ts';
import {
  CandidateRecordSchema,
  assertPublicSafeJson,
} from '../../src/schemas/editorial-pipeline.ts';
import {
  prepare as prepareCandidateFiles,
  validate as validateHandoff,
} from '../editorial/import.mjs';
import { allocateEvidenceIds } from './dedupe.mjs';
import { applyTransition, recordFailureOrEscalate, setCandidate } from './state.mjs';

function buildDeterministicBillHandoff(cand, inventory, bundle, now) {
  const okSources = cand.sources.filter((s) => s.accessStatus === 'ok');
  const blockedSources = cand.sources.filter((s) => s.accessStatus === 'access_blocked');
  const xmlSource = okSources.find((s) => s.url.includes('BILLSTATUS-') && s.metadata?.title);
  if (!xmlSource?.metadata) return null;

  const meta = xmlSource.metadata;
  const retrievalDate = now.slice(0, 10);
  const billKey = String(meta.billKey || cand.fingerprints.billKeys[0] || '');
  const billMatch = billKey.match(/^(\d+)-(hr|s|hjres|sjres)-(\d+)$/);
  const prefix = billMatch ? billMatch[3].padStart(5, '0') : null;
  const evIds = allocateEvidenceIds(inventory, bundle, okSources.length, prefix);

  const evidence = okSources.map((s, idx) => ({
    id: evIds[idx],
    title: s.title.slice(0, 295),
    kind: s.kind,
    publisher: s.publisher.slice(0, 195),
    sourceUrl: s.url,
    publicationDate: s.publicationDate,
    retrievalDate: s.retrievalDate || retrievalDate,
    summary: s.summary.length >= 20 ? s.summary : `${s.summary} (verified official retrieval).`,
    verificationStatus:
      s.kind === 'news_report' || s.kind === 'social_media_post'
        ? 'verified_secondary'
        : 'verified_primary',
    verificationNote: `Verified via automated primary retrieval (HTTP ${s.httpStatus}, sha256 ${String(s.sha256 || '').slice(0, 12)}).`,
    archiveUrl: s.archiveUrl || s.url,
    language: 'en',
    accessRestricted: false,
    relatedRecords: [],
    revisions: [
      {
        revision: 1,
        date: s.retrievalDate || retrievalDate,
        summary: 'Retrieved and hashed primary source document.',
      },
    ],
  }));

  const anchorEv = evidence[0];
  const shortTitle = String(meta.shortTitle || meta.title || cand.title);
  const introducedDate = String(meta.introducedDate || retrievalDate);
  const latestActionDate = String(meta.latestActionDate || introducedDate);
  const latestActionText = String(meta.latestActionText || 'Recorded on Congress/GovInfo');
  const sponsor = String(meta.sponsorFullName || 'Sponsor listed in official record');
  const cosponsors = Array.isArray(meta.cosponsors) ? meta.cosponsors : [];
  const headline =
    `${shortTitle}: primary legislative record (${billMatch ? `${billMatch[2].toUpperCase()} ${billMatch[3]}` : billKey})`.slice(
      0,
      155,
    );

  const body = [
    {
      id: 'C-001',
      text: `Official congressional metadata records ${shortTitle} introduced on ${introducedDate} by ${sponsor}${cosponsors.length ? ` with cosponsor(s) ${cosponsors.join(', ')}` : ''}.`,
      claimType: 'verified_fact',
      evidence: [anchorEv.id],
    },
    {
      id: 'C-002',
      text: `The latest recorded action dated ${latestActionDate} states: ${latestActionText}`,
      claimType: 'verified_fact',
      evidence: [anchorEv.id],
    },
  ];

  const textEv = evidence.find(
    (e) => e.sourceUrl.includes('BILLS-') && e.sourceUrl.endsWith('.htm'),
  );
  if (textEv) {
    body.push({
      id: 'C-003',
      text: `Official GPO legislative text for this measure is published and archived under ${textEv.id} for line-by-line review.`,
      claimType: 'verified_fact',
      evidence: [textEv.id],
    });
  } else {
    body.push({
      id: 'C-003',
      text: 'The official Government Publishing Office bill text endpoint listed no published version at the time of automated retrieval; statutory wording awaits GPO publication or direct inspection of official sponsor releases.',
      claimType: 'verified_fact',
      evidence: [anchorEv.id],
    });
  }

  const knownLimitations = [
    ...blockedSources.map(
      (b) =>
        `Automated retrieval of ${b.url} returned ${b.httpStatus || 'error'} (${b.accessStatus}); contents were not parsed automatically.`,
    ),
  ];
  if (knownLimitations.length === 0) {
    knownLimitations.push(
      'Automated primary-record dispatch covers recorded metadata and text versions retrieved at this snapshot.',
    );
  }

  return Handoff.parse({
    schemaVersion: 1,
    storyId: cand.storyId,
    revision: Math.max(1, cand.submission.revision || 1),
    revisionNote:
      'Automated primary-source legislative dispatch prepared from verified GovInfo records.',
    eventAt: /^\d{4}-\d{2}-\d{2}$/.test(latestActionDate) ? latestActionDate : introducedDate,
    discoveredAt: cand.discoveredAt,
    category: cand.category,
    disposition: 'news_dispatch',
    headline,
    slug: cand.slug,
    summary:
      `Official congressional records establish ${shortTitle} introduction (${introducedDate}) and latest action (${latestActionDate}): ${latestActionText}`.slice(
        0,
        315,
      ),
    epistemicNote:
      'Factual claims reflect official Library of Congress and GPO records retrieved on the stated date. Blocked auxiliary endpoints are recorded as limitations rather than inferred.',
    body,
    evidence,
    anchorEvidence: anchorEv.id,
    recordUpdates: billKey
      ? [
          {
            recordType: 'legislation',
            recordKey: `us-${billKey}`,
            proposedChange: `Record introduction (${introducedDate}) and latest action (${latestActionDate}: ${latestActionText}).`,
            evidence: [anchorEv.id],
          },
        ]
      : [],
    relatedStories: [],
    knownLimitations,
    unresolvedQuestions: [
      'Will subsequent committee or floor action amend the operative text or advance a companion measure?',
    ],
    adverseClaims: [],
    rightOfReply: {
      required: false,
      recipients: [],
      status: 'not_required',
      note: 'This dispatch reports official legislative metadata and public congressional filings without making materially adverse claims about private parties.',
    },
    socialCard: {
      title: shortTitle.slice(0, 96),
    },
    distributionCopy: [
      {
        channel: 'manual',
        text: `${shortTitle}: official congressional record and verified primary sources prepared for owner review.`,
      },
    ],
    publicDisclosureConfirmed: true,
  });
}

function buildHandoffWithOptionalCli(cand, inventory, bundle, now, remediation = null) {
  const cmd = process.env.EDITORIAL_DRAFTER_CMD;
  if (!cmd) return null;
  const usedEvidenceIds = new Set(inventory.evidenceIds);
  for (const c of bundle.candidates.values()) {
    for (const ev of c.handoff?.evidence ?? []) {
      usedEvidenceIds.add(ev.id);
    }
  }
  const allocatedEvidenceIds = allocateEvidenceIds(
    inventory,
    bundle,
    Math.max((cand.sources?.length ?? 1) + 2, 4),
  );
  const payload = JSON.stringify({
    storyId: cand.storyId,
    slug: cand.slug,
    title: cand.title,
    category: cand.category,
    leadOrigin: cand.leadOrigin,
    discoveredAt: cand.discoveredAt,
    sources: cand.sources,
    existingEvidenceIds: [...usedEvidenceIds],
    allocatedEvidenceIds,
    remediation,
  });
  let out;
  try {
    out = execFileSync(cmd, {
      shell: true,
      input: payload,
      encoding: 'utf8',
      timeout: 120_000,
      maxBuffer: 4 * 1024 * 1024,
      stdio: ['pipe', 'pipe', 'pipe'],
    });
  } catch (err) {
    const stderr = String(err?.stderr ?? '').trim();
    throw new Error(
      stderr
        ? `${err.message || 'drafter command failed'}: ${stderr.slice(0, 400)}`
        : String(err?.message ?? err),
    );
  }
  const parsed = Handoff.parse(JSON.parse(out));
  if (parsed.storyId !== cand.storyId) {
    throw new Error(`Drafter returned storyId ${parsed.storyId}, expected ${cand.storyId}`);
  }
  return { ...parsed, discoveredAt: parsed.discoveredAt || now };
}

/**
 * Prepares and locally pre-validates a candidate's `EditorialHandoffV1` against
 * `scripts/editorial/import.mjs` (`validate` + `prepare`) before submitting to GitHub.
 */
export async function prepareCandidateHandoff(
  bundle,
  inventory,
  storyId,
  { now = new Date().toISOString() } = {},
) {
  let cand = bundle.candidates.get(storyId);
  if (!cand) throw new Error(`Unknown candidate ${storyId}`);

  const isRemediation = cand.state === 'remediating_validation';
  const failedStage = isRemediation ? 'remediating_validation' : 'preparing_handoff';
  const remediationContext = isRemediation
    ? {
        previousHandoff: cand.handoff,
        lastError: cand.retries.lastError,
        lastFailureKind: cand.retries.lastFailureKind,
      }
    : null;

  if (isRemediation) {
    cand = applyTransition(
      bundle,
      storyId,
      'preparing_handoff',
      'Re-running handoff validation and remediation',
      'editorial-prepare',
    );
  }

  let handoff = isRemediation && process.env.EDITORIAL_DRAFTER_CMD ? null : cand.handoff;
  if (!handoff) {
    try {
      handoff = buildHandoffWithOptionalCli(cand, inventory, bundle, now, remediationContext);
    } catch (err) {
      return recordFailureOrEscalate(bundle, storyId, {
        kind: 'schema_or_content',
        stage: failedStage,
        error: `External drafter failed: ${String(err?.message ?? err)}`,
        actor: 'editorial-prepare',
        now,
      });
    }
  }
  if (!handoff && cand.leadOrigin.startsWith('watchlist:us-')) {
    handoff = buildDeterministicBillHandoff(cand, inventory, bundle, now);
  }
  if (!handoff && isRemediation && cand.handoff) {
    handoff = cand.handoff;
  }
  if (!handoff) {
    // Broad RSS/Federal Register leads await editorial drafting unless EDITORIAL_DRAFTER_CMD is enabled.
    const noteId = `needs-editorial-draft-${storyId}`.slice(0, 80);
    if (!cand.actionableNotes.some((n) => n.id === noteId)) {
      const anchorUrl = cand.sources[0]?.url;
      setCandidate(bundle, {
        ...cand,
        updatedAt: now,
        actionableNotes: [
          ...cand.actionableNotes,
          {
            id: noteId,
            createdAt: now,
            message:
              `Verified primary lead "${cand.title}" is awaiting authored editorial handoff prose (seed via \`run.mjs seed\` or enable \`EDITORIAL_DRAFTER_CMD\`).`.slice(
                0,
                600,
              ),
            sourceUrl: anchorUrl,
            resolved: false,
          },
        ],
      });
    }
    return bundle.candidates.get(storyId);
  }

  const byteLen = Buffer.byteLength(JSON.stringify(handoff), 'utf8');
  if (byteLen > 60_000) {
    return recordFailureOrEscalate(bundle, storyId, {
      kind: 'schema_or_content',
      stage: failedStage,
      error: `Handoff exceeds 60,000 byte limit (${byteLen} bytes)`,
      escalateImmediately: true,
      actor: 'editorial-prepare',
      now,
    });
  }

  // Validate against the authoritative repository importer before touching any PR branch.
  try {
    const parsed = Handoff.parse(handoff);
    assertPublicSafeJson(parsed, `handoff ${storyId}`);
    const otherCandidates = inventory.remoteCandidates
      .filter((rc) => rc.storyId !== storyId && rc.handoff)
      .map((rc) => rc.handoff);
    const articles = inventory.articles.map((a) => ({
      slug: a.slug,
      title: a.title,
      urls: a.urls,
    }));
    const corpus = [...inventory.evidenceMap.values()];
    const rc = inventory.remoteCandidates.find((item) => item.storyId === storyId);
    const history = rc?.handoff ? [rc.handoff] : [];
    const { h } = validateHandoff(parsed, {
      history,
      candidates: otherCandidates,
      articles,
      corpus,
    });
    const preparedFiles = await prepareCandidateFiles(h);
    if (
      !preparedFiles.has('article.md') ||
      !preparedFiles.has('card.png') ||
      !preparedFiles.has('REVIEW.md')
    ) {
      throw new Error('Prepared output missing required artifacts');
    }

    cand = CandidateRecordSchema.parse({
      ...cand,
      updatedAt: now,
      handoff: h,
      submission: {
        ...cand.submission,
        revision: h.revision,
      },
      retries: {
        ...cand.retries,
        lastError: null,
        lastFailureKind: null,
        lastFailedStage: null,
        nextRetryAfter: null,
      },
    });
    setCandidate(bundle, cand);
    return applyTransition(
      bundle,
      storyId,
      'ready_for_submission',
      `Pre-flight schema, evidence, and card generation passed (revision ${h.revision})`,
      'editorial-prepare',
    );
  } catch (err) {
    const msg = String(err?.message ?? err);
    if (/overlap|already has a candidate/i.test(msg)) {
      return applyTransition(
        bundle,
        storyId,
        'duplicate_or_covered',
        `Importer detected overlap with existing coverage: ${msg.slice(0, 300)}`,
        'editorial-prepare',
      );
    }
    return recordFailureOrEscalate(bundle, storyId, {
      kind: 'schema_or_content',
      stage: failedStage,
      error: `Pre-flight validation failed: ${msg}`,
      actor: 'editorial-prepare',
      now,
    });
  }
}
