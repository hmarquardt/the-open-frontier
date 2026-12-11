import type { EvidenceRecord } from '../schemas/evidence.ts';
import type { Legislation } from '../schemas/policy.ts';
import type { CivicResponse, CivicTopic } from '../schemas/civic.ts';
import type { Corpus } from './corpus.ts';
import { civicLibrary, stateLookup, validateCivicResponse } from './civic.ts';
import { PROCEEDING_MESSAGES, proceedingIsActive, proceedingStatus } from './congress.ts';
import type { ProceedingState } from './congress.ts';

/**
 * The bill-specific context carried from a tracker row or an article into the
 * correspondence experience.
 *
 * One shape, one join key (`Legislation.id`), so a reader who arrives from an
 * article, from the tracker or with a shared `?bill=` link sees the same
 * identifier, jurisdiction, provisions, sources and topics. Everything here is
 * plain JSON: the same object renders the article panel on the server and ships
 * to the browser as the bill index, so the two cannot drift.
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

export interface CivicBillView {
  id: string;
  identifier: string;
  billNumber: string;
  title: string;
  jurisdictionKind: CivicResponse['jurisdiction']['kind'];
  jurisdictionName: string;
  session: string;
  chamber: Legislation['chamber'];
  status: Legislation['status'];
  statusDate: string;
  lastVerified: string;
  verifiedOn: string;
  statusText: string;
  /** `editorial` when the article carries Civic Response metadata; `record` when
   *  the view falls back to the tracker record and says so. */
  contextSource: 'editorial' | 'record';
  /** Where the official recipient path comes from. A state bill resolves the
   *  jurisdiction lookup even when no article recorded channels. */
  channelsSource: 'editorial' | 'jurisdiction' | 'none';
  /** The kind of public office a reader should be routed to for this bill. */
  recipientMode: 'state_legislature' | 'federal_legislature' | 'other';
  /** Congressional lifecycle at review time. Absent for non-congressional bills. */
  lifecycle?: ProceedingState;
  lifecycleMessage?: string;
  /** True when a congressional record is not pending: active actions must not render as live. */
  activeActionsHidden: boolean;
  officialRecord: { label: string; url: string; source: CivicSourceView };
  provisions: CivicProvisionView[];
  topics: CivicTopicView[];
  channels: CivicChannelView[];
  deadlines: CivicDeadlineView[];
  congressional?: CivicResponse['congressional'];
  coverage: CivicCoverageView[];
}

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

/** Federal vs. state is read from the jurisdiction name recorded on the bill. */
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

/**
 * Build the reader-facing context for one bill.
 *
 * When `response` is absent the view is derived from the tracker record alone and
 * reports `contextSource: 'record'`: the provisions are our paraphrase of the
 * official text, there are no recorded policy topics, and the reader is told so
 * rather than being given invented ones.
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
    // The schema and the integrity rules already require this to resolve; the
    // throw keeps a renderer from silently printing a link with no source.
    throw new Error(`The official record for ${bill.id} has no matching evidence record`);
  }

  const jurisdictionKind = response
    ? response.jurisdiction.kind
    : legislatureKind(bill.jurisdiction);

  /**
   * The recipient path is chosen by jurisdiction. An article may add its own
   * verified channel, but a California bill resolves the California lookup even
   * when it carries no editorial metadata at all, so the reader is never routed
   * to federal offices for state legislation.
   */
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

  const channelsSource: CivicBillView['channelsSource'] =
    editorialChannels.length > 0
      ? 'editorial'
      : jurisdictionChannels.length > 0
        ? 'jurisdiction'
        : 'none';

  const recipientMode: CivicBillView['recipientMode'] =
    jurisdictionKind === 'state_legislature' || jurisdictionKind === 'federal_legislature'
      ? jurisdictionKind
      : 'other';

  const base = {
    id: bill.id,
    billNumber: bill.billNumber,
    title: bill.title,
    session: bill.session,
    chamber: bill.chamber,
    status: bill.status,
    statusDate: bill.statusDate,
    lastVerified: bill.lastVerified,
    jurisdictionKind,
    recipientMode,
    lifecycle,
    lifecycleMessage: lifecycle ? PROCEEDING_MESSAGES[lifecycle] : undefined,
    activeActionsHidden: lifecycle ? !proceedingIsActive(lifecycle) : false,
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
      jurisdictionName: bill.jurisdiction,
      verifiedOn: bill.lastVerified,
      statusText: `${STATUS_LABELS[bill.status]} — status as of ${bill.statusDate}.`,
      contextSource: 'record',
      provisions: bill.keyProvisions.map((text) => ({ text, sources: recordSources })),
      topics: [],
      deadlines: [],
    };
  }

  // Reuse the rules that already gate published civic metadata: every cited
  // record must be primary, every topic must exist, and the federal term must
  // match the recorded Congress.
  const checked = validateCivicResponse(
    response,
    [...corpus.evidence, ...civicLibrary.evidence],
    reviewDate,
  );

  return {
    ...base,
    identifier: response.identifier,
    jurisdictionName: response.jurisdiction.name,
    verifiedOn: response.verifiedOn,
    statusText: response.status,
    contextSource: 'editorial',
    provisions: response.provisions.map((provision) => ({
      text: provision.text,
      sources: resolveSources(provision.evidence, index, `${bill.id}.provisions`),
    })),
    topics: checked.topics.map((topic) => topicView(topic, index)),
    deadlines: response.deadlines
      .map((deadline) => ({
        label: deadline.label,
        date: deadline.date,
        url: deadline.url,
        source: resolveSources([deadline.evidence], index, `${bill.id}.deadlines`)[0]!,
      }))
      .sort((a, b) => a.date.localeCompare(b.date)),
    congressional: response.congressional,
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

/** Published articles that carry the same stable bill id. */
export const civicCoverage = (
  billId: string,
  articles: readonly CivicArticleRef[],
  exclude?: string,
): CivicCoverageView[] =>
  articles
    .filter((article) => article.civicResponse?.billId === billId && article.slug !== exclude)
    .map((article) => ({ title: article.title, href: `/ledger/${article.slug}/` }));

/**
 * Every tracked bill, keyed by its stable id, with the article metadata that
 * describes it when one exists. The tracker, the article panel and the
 * correspondence hub all read this, so a bill cannot appear in one and be
 * unknown to the others.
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
