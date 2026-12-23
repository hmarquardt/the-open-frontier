import { z } from 'zod';
import { EvidenceKindSchema, EvidenceRecordSchema } from './evidence.ts';
import { Handoff, StoryKey } from './editorial-handoff.ts';
import { HttpsUrlSchema, IsoDateSchema, IsoDateTimeSchema, Text } from './primitives.ts';

export const CANDIDATE_STATES = [
  'discovered',
  'reconciling',
  'duplicate_or_covered',
  'verifying_primary',
  'blocked_source',
  'preparing_handoff',
  'ready_for_submission',
  'submitting_draft',
  'awaiting_validation',
  'remediating_validation',
  'ready_for_owner_review',
  'needs_human_escalation',
  'owner_approved_pending_release',
  'released',
  'verified_live',
  'paused',
  'archived',
] as const;

export const CandidateStateSchema = z.enum(CANDIDATE_STATES);
export type CandidateState = z.infer<typeof CandidateStateSchema>;

/**
 * States that only exist as read-only observations of explicit owner GitHub actions
 * (PR ready-for-review/merge/deploy) plus post-deploy live verification.
 * Automated preparation may never self-authorize release.
 */
export const OWNER_OBSERVED_STATES: ReadonlySet<CandidateState> = new Set([
  'owner_approved_pending_release',
  'released',
]);

export const TERMINAL_OR_HELD_STATES: ReadonlySet<CandidateState> = new Set([
  'duplicate_or_covered',
  'verified_live',
  'paused',
  'archived',
]);

export const ALLOWED_TRANSITIONS: Record<CandidateState, readonly CandidateState[]> = {
  discovered: [
    'reconciling',
    'duplicate_or_covered',
    'verifying_primary',
    'paused',
    'archived',
  ],
  reconciling: [
    'duplicate_or_covered',
    'verifying_primary',
    'needs_human_escalation',
    'paused',
    'archived',
  ],
  duplicate_or_covered: ['archived', 'reconciling'],
  verifying_primary: [
    'preparing_handoff',
    'blocked_source',
    'duplicate_or_covered',
    'needs_human_escalation',
    'paused',
    'archived',
  ],
  blocked_source: [
    'verifying_primary',
    'preparing_handoff',
    'needs_human_escalation',
    'paused',
    'archived',
  ],
  preparing_handoff: [
    'ready_for_submission',
    'blocked_source',
    'duplicate_or_covered',
    'needs_human_escalation',
    'paused',
    'archived',
  ],
  ready_for_submission: [
    'submitting_draft',
    'awaiting_validation',
    'preparing_handoff',
    'duplicate_or_covered',
    'needs_human_escalation',
    'paused',
    'archived',
  ],
  submitting_draft: [
    'awaiting_validation',
    'ready_for_submission',
    'needs_human_escalation',
    'paused',
    'archived',
  ],
  awaiting_validation: [
    'ready_for_owner_review',
    'remediating_validation',
    'needs_human_escalation',
    'owner_approved_pending_release',
    'released',
    'paused',
    'archived',
  ],
  remediating_validation: [
    'preparing_handoff',
    'ready_for_submission',
    'awaiting_validation',
    'needs_human_escalation',
    'paused',
    'archived',
  ],
  ready_for_owner_review: [
    'preparing_handoff',
    'awaiting_validation',
    'owner_approved_pending_release',
    'released',
    'needs_human_escalation',
    'paused',
    'archived',
  ],
  needs_human_escalation: [
    'verifying_primary',
    'preparing_handoff',
    'ready_for_submission',
    'awaiting_validation',
    'ready_for_owner_review',
    'paused',
    'archived',
  ],
  owner_approved_pending_release: [
    'released',
    'verified_live',
    'ready_for_owner_review',
    'paused',
    'archived',
  ],
  released: ['verified_live', 'needs_human_escalation', 'archived'],
  verified_live: ['archived'],
  paused: [
    'discovered',
    'verifying_primary',
    'preparing_handoff',
    'ready_for_submission',
    'awaiting_validation',
    'ready_for_owner_review',
    'archived',
  ],
  archived: [],
};

export const FailureKindSchema = z.enum([
  'transient_network',
  'transient_ci',
  'access_blocked',
  'schema_or_content',
  'human_edit_conflict',
  'duplicate_conflict',
  'unknown',
]);
export type FailureKind = z.infer<typeof FailureKindSchema>;

export const SourceAccessStatusSchema = z.enum(['ok', 'access_blocked', 'error', 'pending']);

export const PipelineSourceSchema = z
  .object({
    url: HttpsUrlSchema,
    title: Text(3, 300),
    kind: EvidenceKindSchema,
    publisher: Text(2, 200),
    retrievalDate: IsoDateSchema,
    publicationDate: IsoDateSchema.optional(),
    httpStatus: z.number().int().min(0).max(599),
    sha256: z
      .string()
      .regex(/^[a-f0-9]{64}$/)
      .optional(),
    accessStatus: SourceAccessStatusSchema,
    summary: Text(10, 1200),
    quote: Text(8, 700).optional(),
    archiveUrl: HttpsUrlSchema.optional(),
    excerpt: z.string().max(4000).optional(),
    metadata: z.record(z.string(), z.unknown()).optional(),
  })
  .strict();
export type PipelineSource = z.infer<typeof PipelineSourceSchema>;

export const TransitionEntrySchema = z
  .object({
    from: CandidateStateSchema.nullable(),
    to: CandidateStateSchema,
    at: IsoDateTimeSchema,
    actor: Text(2, 80),
    reason: Text(4, 500),
  })
  .strict();

export const ActionableNoteSchema = z
  .object({
    id: Text(3, 80),
    createdAt: IsoDateTimeSchema,
    message: Text(8, 600),
    sourceUrl: HttpsUrlSchema.optional(),
    resolved: z.boolean().default(false),
  })
  .strict();

export const SubmissionInfoSchema = z
  .object({
    branch: z
      .string()
      .regex(/^editorial\/[a-z][a-z0-9]*(?:-[a-z0-9]+)*$/)
      .nullable(),
    base: z.enum(['main', 'integration/editorial-intake']).default('main'),
    prNumber: z.number().int().positive().nullable(),
    prUrl: HttpsUrlSchema.nullable(),
    submittedInputSha: z
      .string()
      .regex(/^[a-f0-9]{40}$/)
      .nullable(),
    validatedHeadSha: z
      .string()
      .regex(/^[a-f0-9]{40}$/)
      .nullable(),
    validationRunUrl: HttpsUrlSchema.nullable(),
    revision: z.number().int().min(0).default(0),
    reviewSummary: z.string().max(12000).nullable().default(null),
  })
  .strict();

export const RetryStateSchema = z
  .object({
    count: z.number().int().min(0).max(50).default(0),
    maxAttempts: z.number().int().min(1).max(10).default(3),
    lastError: z.string().max(1200).nullable().default(null),
    lastFailureKind: FailureKindSchema.nullable().default(null),
    lastFailedStage: z.string().min(2).max(60).nullable().default(null),
    nextRetryAfter: IsoDateTimeSchema.nullable().default(null),
  })
  .strict();

export const CandidateRecordSchema = z
  .object({
    schemaVersion: z.literal(1),
    storyId: StoryKey,
    slug: StoryKey,
    title: Text(6, 200),
    category: z.enum([
      'legislation',
      'regulation',
      'finance',
      'institutional',
      'open-weight-research',
    ]),
    state: CandidateStateSchema,
    discoveredAt: IsoDateTimeSchema,
    updatedAt: IsoDateTimeSchema,
    leadOrigin: Text(3, 120),
    fingerprints: z
      .object({
        billKeys: z.array(z.string().min(3).max(60)).default([]),
        anchorUrls: z.array(HttpsUrlSchema).default([]),
        normalizedHeadline: Text(4, 200),
      })
      .strict(),
    sources: z.array(PipelineSourceSchema).max(40).default([]),
    handoff: Handoff.nullable().default(null),
    submission: SubmissionInfoSchema,
    retries: RetryStateSchema,
    actionableNotes: z.array(ActionableNoteSchema).max(40).default([]),
    history: z.array(TransitionEntrySchema).min(1).max(200),
  })
  .strict();
export type CandidateRecord = z.infer<typeof CandidateRecordSchema>;

export const CandidateIndexEntrySchema = z
  .object({
    storyId: StoryKey,
    slug: StoryKey,
    title: Text(6, 200),
    state: CandidateStateSchema,
    updatedAt: IsoDateTimeSchema,
    prNumber: z.number().int().positive().nullable(),
    prUrl: HttpsUrlSchema.nullable(),
    revision: z.number().int().min(0),
    actionableNoteCount: z.number().int().min(0).default(0),
  })
  .strict();

export const PipelineRunSummarySchema = z
  .object({
    runId: Text(4, 80),
    startedAt: IsoDateTimeSchema,
    finishedAt: IsoDateTimeSchema,
    mode: z.enum(['tick', 'discover', 'reconcile', 'briefing', 'seed', 'manual']),
    actor: Text(2, 80),
    resumedCount: z.number().int().min(0),
    discoveredCount: z.number().int().min(0),
    submittedCount: z.number().int().min(0),
    validatedCount: z.number().int().min(0),
    escalatedCount: z.number().int().min(0),
    notificationsSent: z.number().int().min(0),
    notificationsSuppressed: z.number().int().min(0),
    errors: z.array(z.string().max(500)).max(20).default([]),
  })
  .strict();

export const PipelineStateSchema = z
  .object({
    schemaVersion: z.literal(1),
    updatedAt: IsoDateTimeSchema,
    lastDiscoveryAt: IsoDateTimeSchema.nullable().default(null),
    lastBriefingDate: IsoDateSchema.nullable().default(null),
    discoveryIntervalMinutes: z.number().int().min(15).max(1440).default(240),
    candidates: z.record(StoryKey, CandidateIndexEntrySchema).default({}),
    lastRunSummary: PipelineRunSummarySchema.nullable().default(null),
  })
  .strict();
export type PipelineState = z.infer<typeof PipelineStateSchema>;

export const NotificationEntrySchema = z
  .object({
    dedupeKey: Text(4, 240),
    kind: z.enum(['ready_for_owner_review', 'needs_human_escalation', 'morning_briefing']),
    storyId: StoryKey.nullable(),
    sentAt: IsoDateTimeSchema,
    suppressed: z.boolean(),
    channel: Text(2, 120),
    title: Text(3, 200),
    summary: Text(10, 800),
  })
  .strict();

export const NotificationLedgerSchema = z
  .object({
    schemaVersion: z.literal(1),
    updatedAt: IsoDateTimeSchema,
    entries: z.array(NotificationEntrySchema).max(500).default([]),
  })
  .strict();
export type NotificationLedger = z.infer<typeof NotificationLedgerSchema>;

export const WatchTargetSchema = z.discriminatedUnion('kind', [
  z
    .object({
      id: StoryKey,
      kind: z.literal('congress_bill'),
      congress: z.number().int().min(119).max(130),
      chamber: z.enum(['hr', 's', 'hjres', 'sjres']),
      number: z.number().int().positive(),
      billKey: z.string().regex(/^\d{3}-(?:hr|s|hjres|sjres)-\d+$/),
      label: Text(4, 160),
      category: z.enum(['legislation', 'regulation']),
      storyId: StoryKey.optional(),
      companionBillKey: z
        .string()
        .regex(/^\d{3}-(?:hr|s|hjres|sjres)-\d+$/)
        .optional(),
      supplementalUrls: z.array(HttpsUrlSchema).max(10).default([]),
    })
    .strict(),
  z
    .object({
      id: StoryKey,
      kind: z.literal('federal_register_query'),
      url: HttpsUrlSchema,
      label: Text(4, 160),
      category: z.enum(['regulation', 'legislation']),
      keywords: z.array(Text(2, 80)).min(1).max(20),
    })
    .strict(),
  z
    .object({
      id: StoryKey,
      kind: z.literal('govinfo_bills_rss'),
      url: HttpsUrlSchema,
      label: Text(4, 160),
      category: z.literal('legislation'),
      keywords: z.array(Text(2, 80)).min(1).max(20),
    })
    .strict(),
  z
    .object({
      id: StoryKey,
      kind: z.literal('whitehouse_presidential_actions_rss'),
      url: HttpsUrlSchema,
      label: Text(4, 160),
      category: z.enum(['regulation', 'legislation', 'institutional']),
      keywords: z.array(Text(2, 80)).min(1).max(30),
      minPubDate: IsoDateSchema.optional(),
    })
    .strict(),
]);

export const WatchlistSchema = z
  .object({
    schemaVersion: z.literal(1),
    targets: z.array(WatchTargetSchema).min(1).max(100),
  })
  .strict();
export type Watchlist = z.infer<typeof WatchlistSchema>;

/**
 * Transitions a candidate along the finite state machine.
 * Enforces `ALLOWED_TRANSITIONS` and blocks any attempt by automated actors
 * to enter owner-observed approval/release states without an explicit GitHub observation.
 */
export function transitionCandidate(
  candidate: CandidateRecord,
  nextState: CandidateState,
  reason: string,
  at: string,
  actor = 'editorial-pipeline',
  options: { observedOwnerAction?: boolean } = {},
): CandidateRecord {
  if (candidate.state === nextState) {
    return CandidateRecordSchema.parse({
      ...candidate,
      updatedAt: at,
    });
  }
  const allowed = ALLOWED_TRANSITIONS[candidate.state];
  if (!allowed.includes(nextState)) {
    throw new Error(`Invalid candidate transition: ${candidate.state} -> ${nextState}`);
  }
  if (OWNER_OBSERVED_STATES.has(nextState) && !options.observedOwnerAction) {
    throw new Error(
      `Approval boundary violation: ${nextState} requires an observed owner GitHub action`,
    );
  }
  return CandidateRecordSchema.parse({
    ...candidate,
    state: nextState,
    updatedAt: at,
    history: [
      ...candidate.history,
      {
        from: candidate.state,
        to: nextState,
        at,
        actor,
        reason: reason.slice(0, 500),
      },
    ],
  });
}

const SECRET_PATTERNS: readonly RegExp[] = [
  /-----BEGIN (?:RSA |EC |OPENSSH |DSA )?PRIVATE KEY-----/,
  /\bgh[pousr]_[A-Za-z0-9]{20,}\b/,
  /\bgithub_pat_[A-Za-z0-9_]{30,}\b/,
  /\bAKIA[A-Z0-9]{16}\b/,
  /\bsk-(?:proj-|ant-)?[A-Za-z0-9_-]{24,}\b/,
  /\bAIza[0-9A-Za-z_-]{35}\b/,
  /Authorization:\s*Bearer\s+[A-Za-z0-9._-]{16,}/i,
];

const UNSAFE_CHARS = /[\u007f\u202a-\u202e\u2066-\u2069]/u;

/** Fails closed before committing any state file if a credential pattern or unsafe control char is present. */
export function assertPublicSafeText(text: string, label = 'payload'): void {
  if (UNSAFE_CHARS.test(text)) {
    throw new Error(`Unsafe control character detected in ${label}`);
  }
  for (const pattern of SECRET_PATTERNS) {
    if (pattern.test(text)) {
      throw new Error(`Potential credential pattern detected in ${label}`);
    }
  }
}

export function assertPublicSafeJson(value: unknown, label = 'state'): void {
  assertPublicSafeText(JSON.stringify(value), label);
}

/** Validates that every evidence item satisfies repository evidence rules (e.g. no secondary source marked verified_primary). */
export function validatePipelineEvidenceRecord(record: unknown) {
  return EvidenceRecordSchema.parse(record);
}
