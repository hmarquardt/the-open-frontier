import type { EvidenceRecord } from '../schemas/evidence.ts';
import type { Legislation, RegulatoryEvent } from '../schemas/policy.ts';
import type {
  CivicResponse,
  CivicTopic,
  PolicyActionKind,
  PolicyReference,
} from '../schemas/civic.ts';
import type { Corpus } from './corpus.ts';
import { deadlineStatus } from './civic-browser.ts';
import { civicLibrary, stateLookup, validateCivicResponse } from './civic.ts';
import { PROCEEDING_MESSAGES, proceedingIsActive, proceedingStatus } from './congress.ts';
import type { ProceedingState } from './congress.ts';

/**
 * Policy-specific context shared across tracker rows, article panels, and the
 * correspondence hub.
 *
 * One shape, keyed by stable policy identifier (`Legislation.id` for tracked
 * bills, `policyId` / typed record id for executive orders, unnumbered
 * proposals, regulatory proceedings and consultations), so every surface shows
 * consistent status, sources, channels and guidance without inventing actions.
 */

export interface CivicSourceView {
  id: string;
  title: string;
  url: string;
  retrievalDate: string;
}

export interface CivicTopicView {
  id: string;
  title: string;
  explanation: string;
  facts: { text: string; sources: CivicSourceView[] }[];
  arguments: [string, string];
  limitations: string;
  questions: string[];
}

export interface CivicProvisionView {
  text: string;
  sources: CivicSourceView[];
}

export interface CivicChannelView {
  office: string;
  label: string;
  kind: CivicResponse['channels'][number]['kind'];
  value: string;
  verifiedOn: string;
  source: CivicSourceView;
}

export interface CivicDeadlineView {
  label: string;
  date: string;
  url: string;
  source: CivicSourceView;
}

export interface CivicCoverageView {
  title: string;
  href: string;
}

export type CivicRecipientMode =
  'state_legislature' | 'federal_legislature' | 'executive_agency' | 'public_comment' | 'other';

export interface CivicBillView {
  id: string;
  identifier: string;
  billNumber: string;
  title: string;
  session: string | null;
  chamber: Legislation['chamber'] | null;
  status: string;
  statusDate: string;
  lastVerified: string;
  verifiedOn: string;
  statusText: string;
  actionKind: PolicyActionKind;
  actionCategoryLabel: string;
  engagementGuidance: string;
  policyRef: PolicyReference;
  jurisdictionKind: CivicResponse['jurisdiction']['kind'];
  jurisdictionName: string;
  /** `editorial` when an article carries Civic Response metadata; `record` when falling back to a tracker record. */
  contextSource: 'editorial' | 'record';
  /** Where official recipient paths come from; never synthesized when absent. */
  channelsSource: 'editorial' | 'jurisdiction' | 'none';
  recipientMode: CivicRecipientMode;
  supportsLegislatorDirectory: boolean;
  supportsComposer: boolean;
  /** Congressional lifecycle at review time. Absent outside numbered congressional measures. */
  lifecycle?: ProceedingState;
  lifecycleMessage?: string;
  /** True when congressional rollovers or closed comment windows bar active action links. */
  activeActionsHidden: boolean;
  hasActiveDeadlines: boolean;
  hasExpiredDeadlines: boolean;
  officialRecord: { label: string; url: string; source: CivicSourceView };
  provisions: CivicProvisionView[];
  topics: CivicTopicView[];
  channels: CivicChannelView[];
  deadlines: CivicDeadlineView[];
  congressional?: CivicResponse['congressional'];
  coverage: CivicCoverageView[];
}

export type CivicPolicyView = CivicBillView;

const STATUS_LABELS: Record<Legislation['status'], string> = {
  introduced: 'Introduced',
  in_committee: 'In committee',
  passed_one_chamber: 'Passed one chamber',
  passed_legislature: 'Passed the legislature',
  signed: 'Signed',
  vetoed: 'Vetoed',
  failed: 'Failed',
  withdrawn: 'Withdrawn',
  unknown: 'Status unknown',
};

const ACTION_CATEGORY_LABELS: Record<PolicyActionKind, string> = {
  numbered_legislation: 'Legislation',
  unnumbered_legislative_proposal: 'Proposed legislation (unnumbered)',
  executive_order: 'Executive order',
  regulatory_proceeding: 'Regulatory proceeding',
  agency_consultation: 'Agency consultation',
  other_policy_action: 'Governmental policy action',
};

/** Federal vs. state is read from the jurisdiction name recorded on a bill. */
export const legislatureKind = (
  jurisdiction: string,
): 'federal_legislature' | 'state_legislature' =>
  /^(united states|u\.s\.|federal)\b/i.test(jurisdiction.trim())
    ? 'federal_legislature'
    : 'state_legislature';

const sourceView = (record: EvidenceRecord): CivicSourceView => ({
  id: record.id,
  title: record.title,
  url: record.sourceUrl,
  retrievalDate: record.retrievalDate,
});

const evidenceIndex = (corpus: Corpus) =>
  new Map([...corpus.evidence, ...civicLibrary.evidence].map((record) => [record.id, record]));

const resolveSources = (
  ids: readonly string[],
  index: Map<string, EvidenceRecord>,
  where: string,
): CivicSourceView[] =>
  ids.map((id) => {
    const record = index.get(id);
    if (!record) throw new Error(`Civic metadata ${where} cites unknown evidence ${id}`);
    return sourceView(record);
  });

function summarizeDeadlines(deadlines: readonly CivicDeadlineView[], reviewDate: string) {
  const reviewDay = new Date(`${reviewDate}T12:00:00Z`);
  return {
    hasActiveDeadlines: deadlines.some(
      (deadline) => deadlineStatus(deadline.date, reviewDay) !== 'passed',
    ),
    hasExpiredDeadlines: deadlines.some(
      (deadline) => deadlineStatus(deadline.date, reviewDay) === 'passed',
    ),
  };
}

function buildActionGuidance(
  actionKind: PolicyActionKind,
  jurisdictionKind: CivicResponse['jurisdiction']['kind'],
  jurisdictionName: string,
  channelCount: number,
  deadlineCount: number,
  activeActionsHidden: boolean,
): string {
  switch (actionKind) {
    case 'numbered_legislation':
      return jurisdictionKind === 'state_legislature'
        ? `${jurisdictionName} bill. Choose your own state legislators at the verified state lookup; no federal office is required to prepare a message.`
        : 'Federal bill before Congress. Use the congressional directory to find your senators and representative and prepare a message.';
    case 'unnumbered_legislative_proposal':
      return 'Proposed legislation without an assigned official bill number yet. Review the draft text, follow official introduction status, or contact your representatives about this proposal.';
    case 'executive_order':
      return jurisdictionKind === 'state_legislature' && channelCount > 0
        ? 'Executive orders bind government agencies and are not voted on like bills, and no public-comment docket applies here. Use the verified legislative lookup below only to contact state representatives about linked pending bills.'
        : 'Executive orders bind government agencies and are not voted on like bills. Review the signed order below; no separate legislative vote or public-comment docket is recorded here.';
    case 'agency_consultation':
      return activeActionsHidden
        ? 'Formal agency consultation whose recorded public-comment deadline has passed. Review the official notice for post-comment agency updates.'
        : 'Formal agency consultation accepting public input. Use the verified agency notice or comment channel below before the listed deadline.';
    case 'regulatory_proceeding':
      return channelCount > 0 || deadlineCount > 0
        ? 'Executive or regulatory agency proceeding (distinct from a legislative vote). Review the official record and any verified agency channels or comment deadlines below.'
        : 'Executive or regulatory agency proceeding (distinct from a legislative vote). No direct comment or contact channel is recorded for this proceeding.';
    case 'other_policy_action':
      return channelCount > 0
        ? 'Verified governmental policy action. Review the primary record and only the verified contact or participation channels listed below.'
        : 'Verified governmental policy action. Review the primary record; no direct contact channel or comment deadline is recorded.';
  }
}

function recipientModeForAction(
  actionKind: PolicyActionKind,
  jurisdictionKind: CivicResponse['jurisdiction']['kind'],
  channels: readonly CivicResponse['channels'][number][],
  deadlines: readonly CivicResponse['deadlines'][number][],
): CivicRecipientMode {
  if (actionKind === 'agency_consultation') return 'public_comment';
  if (jurisdictionKind === 'federal_regulator' || jurisdictionKind === 'state_regulator') {
    return channels.some((c) => c.kind === 'consultation') || deadlines.length > 0
      ? 'public_comment'
      : 'executive_agency';
  }
  if (jurisdictionKind === 'federal_executive' || jurisdictionKind === 'state_executive') {
    return 'executive_agency';
  }
  if (jurisdictionKind === 'state_legislature') return 'state_legislature';
  if (jurisdictionKind === 'federal_legislature') return 'federal_legislature';
  return 'other';
}

function pickPrimaryOfficialSource(records: readonly EvidenceRecord[]): CivicSourceView {
  const gov = records.find((record) => {
    try {
      return new URL(record.sourceUrl).hostname.endsWith('.gov');
    } catch {
      return false;
    }
  });
  return sourceView(gov ?? records[0]!);
}

/**
 * Build the reader-facing context for one tracked bill (`src/data/legislation.json`).
 * Preserves all existing invariants for bill-backed civic metadata and fallback views.
 */
export function buildCivicBillView(
  corpus: Corpus,
  bill: Legislation,
  response?: CivicResponse,
  coverage: CivicCoverageView[] = [],
  reviewDate = new Date().toISOString().slice(0, 10),
): CivicBillView {
  const index = evidenceIndex(corpus);

  if (response && !response.billId) {
    throw new Error(
      `Civic metadata for ${bill.id} has no billId; add the tracker record id before publishing`,
    );
  }
  if (response?.billId && response.billId !== bill.id) {
    throw new Error(`Civic metadata for ${response.billId} was given bill ${bill.id}`);
  }
  if (response && !response.identifier.includes(bill.billNumber)) {
    throw new Error(
      `Civic identifier "${response.identifier}" does not name ${bill.billNumber}`,
    );
  }
  if (
    response &&
    (response.jurisdiction.kind === 'federal_legislature' ||
      response.jurisdiction.kind === 'state_legislature')
  ) {
    const expected = legislatureKind(bill.jurisdiction);
    if (response.jurisdiction.kind !== expected) {
      throw new Error(
        `Civic metadata calls ${bill.id} ${response.jurisdiction.kind} but the tracker records ${bill.jurisdiction}`,
      );
    }
  }

  const officialSource = resolveSources(
    bill.officialRecord.evidence,
    index,
    `${bill.id}.officialRecord`,
  ).find((source) => source.url === bill.officialRecord.url);
  if (!officialSource) {
    throw new Error(`The official record for ${bill.id} has no matching evidence record`);
  }

  const jurisdictionKind = response
    ? response.jurisdiction.kind
    : legislatureKind(bill.jurisdiction);

  const lookup =
    jurisdictionKind === 'state_legislature' ? stateLookup(bill.jurisdiction) : undefined;
  const editorialChannels = response?.channels ?? [];
  const jurisdictionChannels = lookup?.channels ?? [];
  const mergedChannels = [
    ...new Map(
      [...editorialChannels, ...jurisdictionChannels].map((channel) => [
        `${channel.kind}:${channel.value}`,
        channel,
      ]),
    ).values(),
  ];
  if (mergedChannels.some((channel) => channel.verifiedOn > reviewDate)) {
    throw new Error(`Civic channel for ${bill.id} is verified after the review date`);
  }

  const lifecycle: ProceedingState | undefined = response?.congressional
    ? proceedingStatus(response.congressional, Date.parse(`${reviewDate}T12:00:00Z`))
    : undefined;
  const activeActionsHidden = lifecycle ? !proceedingIsActive(lifecycle) : false;

  const channelsSource: CivicBillView['channelsSource'] =
    editorialChannels.length > 0
      ? 'editorial'
      : jurisdictionChannels.length > 0
        ? 'jurisdiction'
        : 'none';

  const recipientMode: CivicRecipientMode =
    jurisdictionKind === 'state_legislature' || jurisdictionKind === 'federal_legislature'
      ? jurisdictionKind
      : 'other';

  const actionKind: PolicyActionKind = response?.actionKind ?? 'numbered_legislation';
  const jurisdictionName = response ? response.jurisdiction.name : bill.jurisdiction;

  const base = {
    id: bill.id,
    billNumber: bill.billNumber,
    title: bill.title,
    session: bill.session,
    chamber: bill.chamber,
    status: bill.status,
    statusDate: bill.statusDate,
    lastVerified: bill.lastVerified,
    actionKind,
    actionCategoryLabel: ACTION_CATEGORY_LABELS[actionKind],
    engagementGuidance: buildActionGuidance(
      actionKind,
      jurisdictionKind,
      jurisdictionName,
      mergedChannels.length,
      response?.deadlines.length ?? 0,
      activeActionsHidden,
    ),
    policyRef: response?.policyRef ?? { recordType: 'legislation' as const, recordId: bill.id },
    jurisdictionKind,
    jurisdictionName,
    recipientMode,
    supportsLegislatorDirectory:
      recipientMode === 'federal_legislature' || recipientMode === 'state_legislature',
    supportsComposer: true,
    lifecycle,
    lifecycleMessage: lifecycle ? PROCEEDING_MESSAGES[lifecycle] : undefined,
    activeActionsHidden,
    channelsSource,
    channels: mergedChannels.map((channel) => ({
      office: channel.office,
      label: channel.label,
      kind: channel.kind,
      value: channel.value,
      verifiedOn: channel.verifiedOn,
      source: resolveSources([channel.evidence], index, `${bill.id}.channels`)[0]!,
    })),
    officialRecord: {
      label: bill.officialRecord.label,
      url: bill.officialRecord.url,
      source: officialSource,
    },
    coverage,
  };

  if (!response) {
    const recordSources = resolveSources(
      bill.officialRecord.evidence,
      index,
      `${bill.id}.provisions`,
    );
    return {
      ...base,
      identifier: `${bill.billNumber} — ${bill.title}`,
      verifiedOn: bill.lastVerified,
      statusText: `${STATUS_LABELS[bill.status]} — status as of ${bill.statusDate}.`,
      contextSource: 'record',
      provisions: bill.keyProvisions.map((text) => ({ text, sources: recordSources })),
      topics: [],
      deadlines: [],
      hasActiveDeadlines: false,
      hasExpiredDeadlines: false,
    };
  }

  const checked = validateCivicResponse(
    response,
    [...corpus.evidence, ...civicLibrary.evidence],
    reviewDate,
  );
  const mappedDeadlines = response.deadlines
    .map((deadline) => ({
      label: deadline.label,
      date: deadline.date,
      url: deadline.url,
      source: resolveSources([deadline.evidence], index, `${bill.id}.deadlines`)[0]!,
    }))
    .sort((a, b) => a.date.localeCompare(b.date));

  return {
    ...base,
    identifier: response.identifier,
    verifiedOn: response.verifiedOn,
    statusText: response.status,
    contextSource: 'editorial',
    provisions: response.provisions.map((provision) => ({
      text: provision.text,
      sources: resolveSources(provision.evidence, index, `${bill.id}.provisions`),
    })),
    topics: checked.topics.map((topic) => topicView(topic, index)),
    deadlines: mappedDeadlines,
    ...summarizeDeadlines(mappedDeadlines, reviewDate),
    congressional: response.congressional,
  };
}

function resolveNonBillReference(
  corpus: Corpus,
  response: CivicResponse,
): {
  ref: PolicyReference;
  title: string;
  labelNumber: string;
  status: string;
  date: string;
  inferredKind?: PolicyActionKind;
} {
  const ref: PolicyReference = response.policyRef ?? { recordType: 'none' };
  if (ref.recordType === 'regulatory_event') {
    const event: RegulatoryEvent | undefined = corpus.regulatoryEvents.find(
      (item) => item.id === ref.recordId,
    );
    if (!event) {
      throw new Error(
        `Civic metadata names regulatory_event "${ref.recordId}", which the corpus does not record`,
      );
    }
    return {
      ref,
      title: event.title,
      labelNumber: event.docketId ?? response.identifier,
      status: event.status,
      date: event.date,
      inferredKind: event.docketId?.toUpperCase().startsWith('EO')
        ? 'executive_order'
        : 'regulatory_proceeding',
    };
  }
  if (ref.recordType === 'corporate_policy') {
    const policy = corpus.corporatePolicies.find((item) => item.id === ref.recordId);
    if (!policy) {
      throw new Error(
        `Civic metadata names corporate_policy "${ref.recordId}", which the corpus does not record`,
      );
    }
    return {
      ref,
      title: policy.title,
      labelNumber: response.identifier,
      status: policy.policyType,
      date: policy.announcedDate,
    };
  }
  if (ref.recordType === 'research_restriction') {
    const restriction = corpus.researchRestrictions.find((item) => item.id === ref.recordId);
    if (!restriction) {
      throw new Error(
        `Civic metadata names research_restriction "${ref.recordId}", which the corpus does not record`,
      );
    }
    return {
      ref,
      title: restriction.description,
      labelNumber: response.identifier,
      status: restriction.scope,
      date: restriction.effectiveDate,
    };
  }
  return {
    ref: { recordType: 'none' },
    title: response.identifier,
    labelNumber: response.identifier,
    status: response.status,
    date: response.verifiedOn,
  };
}

/**
 * Generalized resolver for any published Civic Response block: numbered
 * federal/state legislation, unnumbered legislative proposals, executive
 * orders, regulatory proceedings, agency consultations and other policy actions.
 */
export function buildCivicPolicyView(
  corpus: Corpus,
  response: CivicResponse,
  {
    slug,
    coverage = [],
    reviewDate = new Date().toISOString().slice(0, 10),
  }: { slug?: string; coverage?: CivicCoverageView[]; reviewDate?: string } = {},
): CivicPolicyView {
  if (response.billId || response.policyRef?.recordType === 'legislation') {
    const targetBillId = response.billId ?? response.policyRef?.recordId;
    if (!targetBillId) {
      throw new Error(
        `Civic metadata for ${slug ?? response.identifier} references legislation without a bill id`,
      );
    }
    const bill = corpus.legislation.find((record) => record.id === targetBillId);
    if (!bill) {
      throw new Error(
        `${slug ?? response.identifier}: civicResponse names bill "${targetBillId}", which the tracker does not record`,
      );
    }
    const normalized: CivicResponse = response.billId
      ? response
      : { ...response, billId: targetBillId };
    return buildCivicBillView(corpus, bill, normalized, coverage, reviewDate);
  }

  const policyId = response.policyId ?? response.policyRef?.recordId;
  if (!policyId || !response.actionKind) {
    throw new Error(
      `${slug ?? response.identifier}: non-bill civicResponse must declare policyId and actionKind`,
    );
  }
  if (response.actionKind === 'numbered_legislation') {
    throw new Error(
      `${slug ?? policyId}: numbered_legislation civicResponse must reference a tracked bill via billId`,
    );
  }

  const index = evidenceIndex(corpus);
  const checked = validateCivicResponse(
    response,
    [...corpus.evidence, ...civicLibrary.evidence],
    reviewDate,
  );
  const resolvedRef = resolveNonBillReference(corpus, response);
  const actionKind: PolicyActionKind =
    response.actionKind ?? resolvedRef.inferredKind ?? 'other_policy_action';
  const primaryOfficial = pickPrimaryOfficialSource(
    response.evidence.map((id) => index.get(id)!).filter(Boolean),
  );

  const mappedDeadlines = response.deadlines
    .map((deadline) => ({
      label: deadline.label,
      date: deadline.date,
      url: deadline.url,
      source: resolveSources([deadline.evidence], index, `${policyId}.deadlines`)[0]!,
    }))
    .sort((a, b) => a.date.localeCompare(b.date));
  const deadlineFlags = summarizeDeadlines(mappedDeadlines, reviewDate);
  const deadlineClosed =
    mappedDeadlines.length > 0 &&
    !deadlineFlags.hasActiveDeadlines &&
    (actionKind === 'agency_consultation' || actionKind === 'regulatory_proceeding');

  const lifecycleMessage = deadlineClosed
    ? 'The recorded public-comment deadline has passed. Check the official notice before submitting.'
    : undefined;

  const recipientMode = recipientModeForAction(
    actionKind,
    response.jurisdiction.kind,
    response.channels,
    response.deadlines,
  );
  const supportsLegislatorDirectory =
    actionKind === 'unnumbered_legislative_proposal' &&
    (response.jurisdiction.kind === 'federal_legislature' ||
      response.jurisdiction.kind === 'state_legislature');
  const supportsComposer =
    !deadlineClosed && (supportsLegislatorDirectory || response.channels.length > 0);

  return {
    id: policyId,
    identifier: response.identifier,
    billNumber: resolvedRef.labelNumber,
    title: resolvedRef.title,
    session: null,
    chamber: null,
    status: resolvedRef.status,
    statusDate: resolvedRef.date,
    lastVerified: response.verifiedOn,
    verifiedOn: response.verifiedOn,
    statusText: response.status,
    actionKind,
    actionCategoryLabel: ACTION_CATEGORY_LABELS[actionKind],
    engagementGuidance: buildActionGuidance(
      actionKind,
      response.jurisdiction.kind,
      response.jurisdiction.name,
      response.channels.length,
      response.deadlines.length,
      deadlineClosed,
    ),
    policyRef: resolvedRef.ref,
    jurisdictionKind: response.jurisdiction.kind,
    jurisdictionName: response.jurisdiction.name,
    contextSource: 'editorial',
    channelsSource: response.channels.length > 0 ? 'editorial' : 'none',
    recipientMode,
    supportsLegislatorDirectory,
    supportsComposer,
    lifecycle: undefined,
    lifecycleMessage,
    activeActionsHidden: deadlineClosed,
    ...deadlineFlags,
    channels: response.channels.map((channel) => ({
      office: channel.office,
      label: channel.label,
      kind: channel.kind,
      value: channel.value,
      verifiedOn: channel.verifiedOn,
      source: resolveSources([channel.evidence], index, `${policyId}.channels`)[0]!,
    })),
    officialRecord: {
      label: primaryOfficial.title,
      url: primaryOfficial.url,
      source: primaryOfficial,
    },
    provisions: response.provisions.map((provision) => ({
      text: provision.text,
      sources: resolveSources(provision.evidence, index, `${policyId}.provisions`),
    })),
    topics: checked.topics.map((topic) => topicView(topic, index)),
    deadlines: mappedDeadlines,
    congressional: undefined,
    coverage,
  };
}

/**
 * Every evidence record the article panel links to.
 *
 * Participation channels and deadlines are citations too: their `#civic-EV-…`
 * anchors must resolve to a listed source, so the panel and this helper share one
 * definition and a test can assert there is no dangling anchor.
 */
export const civicPanelSources = (view: CivicBillView): CivicSourceView[] => [
  ...new Map(
    [
      view.officialRecord.source,
      ...view.provisions.flatMap((provision) => provision.sources),
      ...view.channels.map((channel) => channel.source),
      ...view.deadlines.map((deadline) => deadline.source),
    ].map((source) => [source.id, source]),
  ).values(),
];

export interface CivicArticleRef {
  slug: string;
  title: string;
  civicResponse?: CivicResponse;
}

export function civicPolicyKey(response: CivicResponse): string | undefined {
  return response.billId ?? response.policyId ?? response.policyRef?.recordId;
}

/** Published articles that carry the same stable bill id. */
export const civicCoverage = (
  billId: string,
  articles: readonly CivicArticleRef[],
  exclude?: string,
): CivicCoverageView[] =>
  articles
    .filter((article) => article.civicResponse?.billId === billId && article.slug !== exclude)
    .map((article) => ({ title: article.title, href: `/ledger/${article.slug}/` }));

/** Published articles referencing the same policy action (bill or non-bill). */
export const civicPolicyCoverage = (
  policyKey: string,
  articles: readonly CivicArticleRef[],
  exclude?: string,
): CivicCoverageView[] =>
  articles
    .filter((article) => {
      if (!article.civicResponse || article.slug === exclude) return false;
      return civicPolicyKey(article.civicResponse) === policyKey;
    })
    .map((article) => ({ title: article.title, href: `/ledger/${article.slug}/` }));

/**
 * Every tracked bill, keyed by its stable id, with the article metadata that
 * describes it when one exists.
 */
export function civicBillIndex(
  corpus: Corpus,
  articles: readonly CivicArticleRef[],
  reviewDate?: string,
): CivicBillView[] {
  return [...corpus.legislation]
    .sort((a, b) => (a.statusDate < b.statusDate ? 1 : -1))
    .map((bill) =>
      buildCivicBillView(
        corpus,
        bill,
        articles.find((article) => article.civicResponse?.billId === bill.id)?.civicResponse,
        civicCoverage(bill.id, articles),
        reviewDate,
      ),
    );
}

/**
 * Full civic index combining tracked legislation with published non-bill policy
 * actions (executive orders, unnumbered proposals, regulatory proceedings,
 * agency consultations) so the correspondence hub handles `?bill=` and `?policy=`.
 */
export function civicPolicyIndex(
  corpus: Corpus,
  articles: readonly CivicArticleRef[],
  reviewDate?: string,
): CivicPolicyView[] {
  const bills = civicBillIndex(corpus, articles, reviewDate);
  const seen = new Set(bills.map((bill) => bill.id));
  const extra: CivicPolicyView[] = [];
  for (const article of articles) {
    const response = article.civicResponse;
    if (!response || response.billId || response.policyRef?.recordType === 'legislation') {
      continue;
    }
    const key = civicPolicyKey(response);
    if (!key || seen.has(key)) continue;
    seen.add(key);
    extra.push(
      buildCivicPolicyView(corpus, response, {
        slug: article.slug,
        coverage: civicPolicyCoverage(key, articles),
        reviewDate,
      }),
    );
  }
  return [...bills, ...extra];
}

const topicView = (topic: CivicTopic, index: Map<string, EvidenceRecord>): CivicTopicView => ({
  id: topic.id,
  title: topic.title,
  explanation: topic.explanation,
  facts: topic.facts.map((fact) => ({
    text: fact.text,
    sources: resolveSources(fact.evidence, index, `topic ${topic.id}`),
  })),
  arguments: topic.arguments,
  limitations: topic.limitations,
  questions: topic.questions,
});
