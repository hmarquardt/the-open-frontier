import { z } from 'zod';
import {
  EntityIdSchema,
  EvidenceRefsSchema,
  HttpsUrlSchema,
  IsoDateSchema,
  RevisionTrailSchema,
  Text,
} from './primitives.ts';

/**
 * Bills, regulatory events, corporate policies and research restrictions.
 *
 * Every one of these records must cite at least one evidence item, and every one
 * carries an explicit `lastVerified` date (or a revision trail) so a reader can
 * tell a stale record from a current one. Status vocabularies are closed, which
 * prevents free-text status drift ("kind of passed").
 */

export const LegislationStatusSchema = z.enum([
  'introduced',
  'in_committee',
  'passed_one_chamber',
  'passed_legislature',
  'signed',
  'vetoed',
  'failed',
  'withdrawn',
  'unknown',
]);

export const SponsorSchema = z
  .object({
    name: Text(2, 160),
    personId: EntityIdSchema.optional(),
    role: z.enum(['author', 'coauthor', 'sponsor', 'cosponsor', 'committee']).default('author'),
    evidence: EvidenceRefsSchema,
  })
  .strict();

export const LegislationSchema = z
  .object({
    id: EntityIdSchema,
    billNumber: Text(2, 40),
    title: Text(4, 300),
    jurisdiction: Text(2, 80),
    chamber: z.enum(['upper', 'lower', 'unicameral', 'ballot', 'other']),
    session: Text(2, 40),
    status: LegislationStatusSchema,
    statusDate: IsoDateSchema,
    introducedDate: IsoDateSchema.optional(),
    /** Plain-language provisions. Paraphrase, not statutory text. */
    keyProvisions: z.array(Text(10, 400)).min(1),
    sponsors: z.array(SponsorSchema).min(1),
    relatedRegulatoryEvents: z.array(EntityIdSchema).default([]),
    lastVerified: IsoDateSchema,
    evidence: EvidenceRefsSchema,
    revisions: RevisionTrailSchema,
  })
  .strict()
  .superRefine((bill, ctx) => {
    if (bill.introducedDate && bill.introducedDate > bill.statusDate) {
      ctx.addIssue({
        code: z.ZodIssueCode.custom,
        path: ['statusDate'],
        message: 'The status date cannot precede introduction',
      });
    }
    if (bill.lastVerified < bill.statusDate) {
      ctx.addIssue({
        code: z.ZodIssueCode.custom,
        path: ['lastVerified'],
        message: 'lastVerified cannot predate the status it claims to reflect',
      });
    }
  });

export type Legislation = z.infer<typeof LegislationSchema>;

export const RegulatoryEventSchema = z
  .object({
    id: EntityIdSchema,
    jurisdiction: Text(2, 80),
    /** Agency, regulator, court or legislative body that acted. */
    body: Text(2, 160),
    eventType: z.enum([
      'proposed_rule',
      'final_rule',
      'guidance',
      'hearing',
      'comment_period',
      'enforcement',
      'legislative_action',
      'study',
      'request_for_information',
      'withdrawal',
    ]),
    title: Text(4, 300),
    date: IsoDateSchema,
    docketId: Text(2, 80).optional(),
    status: z.enum(['announced', 'open_comment', 'closed', 'pending', 'enacted', 'withdrawn']),
    relatedLegislation: z.array(EntityIdSchema).default([]),
    evidence: EvidenceRefsSchema,
    revisions: RevisionTrailSchema,
  })
  .strict();

export type RegulatoryEvent = z.infer<typeof RegulatoryEventSchema>;

export const CorporatePolicyTypeSchema = z.enum([
  'usage_policy',
  'acceptable_use',
  'frontier_framework',
  'safety_policy',
  'terms_of_service',
  'lobbying_disclosure',
  'privacy_policy',
  'other',
]);

export const CorporatePolicySchema = z
  .object({
    id: EntityIdSchema,
    organizationId: EntityIdSchema,
    title: Text(4, 300),
    policyType: CorporatePolicyTypeSchema,
    announcedDate: IsoDateSchema,
    effectiveDate: IsoDateSchema.optional(),
    url: HttpsUrlSchema.optional(),
    /** What changed relative to the prior version. Never a characterisation of motive. */
    changeSummary: Text(20, 900),
    /** Ids of policies this one replaces or amends. */
    supersedes: z.array(EntityIdSchema).default([]),
    evidence: EvidenceRefsSchema,
    revisions: RevisionTrailSchema,
  })
  .strict()
  .superRefine((policy, ctx) => {
    if (policy.effectiveDate && policy.effectiveDate < policy.announcedDate) {
      ctx.addIssue({
        code: z.ZodIssueCode.custom,
        path: ['effectiveDate'],
        message: 'A policy cannot take effect before it is announced',
      });
    }
    if (policy.supersedes.includes(policy.id)) {
      ctx.addIssue({
        code: z.ZodIssueCode.custom,
        path: ['supersedes'],
        message: 'A policy cannot supersede itself',
      });
    }
  });

export type CorporatePolicy = z.infer<typeof CorporatePolicySchema>;

/**
 * A documented constraint on publication, measurement or research access.
 *
 * This schema records what a source documents. It does not evaluate whether a
 * restriction is legitimate; that judgement belongs in analysis, labelled as
 * interpretation.
 */
export const ResearchRestrictionSchema = z
  .object({
    id: EntityIdSchema,
    /** Institution imposing the restriction, when identifiable. */
    organizationId: EntityIdSchema.optional(),
    scope: z.enum([
      'publication_review',
      'api_access',
      'terms_prohibition',
      'export_control',
      'employment_agreement',
      'data_access',
      'benchmark_restriction',
      'instrumentation_access',
      'other',
    ]),
    description: Text(20, 900),
    /** Who or what is constrained: roles, researchers, customers, grantees. */
    appliesTo: z.array(Text(2, 120)).min(1),
    effectiveDate: IsoDateSchema,
    endDate: IsoDateSchema.optional(),
    jurisdiction: Text(2, 80).optional(),
    evidence: EvidenceRefsSchema,
    revisions: RevisionTrailSchema,
  })
  .strict()
  .superRefine((restriction, ctx) => {
    if (restriction.endDate && restriction.endDate < restriction.effectiveDate) {
      ctx.addIssue({
        code: z.ZodIssueCode.custom,
        path: ['endDate'],
        message: 'A restriction cannot end before it begins',
      });
    }
  });

export type ResearchRestriction = z.infer<typeof ResearchRestrictionSchema>;
