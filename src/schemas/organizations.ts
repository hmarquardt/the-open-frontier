import { z } from 'zod';
import {
  ClaimTypeSchema,
  EntityIdSchema,
  EvidenceRefsSchema,
  IsoDateSchema,
  RevisionTrailSchema,
  Text,
} from './primitives.ts';

/**
 * A single assertion, labelled with its epistemic type and backed by evidence.
 *
 * Claims are the only way prose-level assertions enter the corpus. Anything that
 * cannot be labelled — or that has no supporting evidence — is represented as
 * `claimType: 'unknown'` with an empty evidence list, which the UI renders as an
 * explicit gap rather than as a finding.
 */
export const ClaimSchema = z
  .object({
    id: z.string().regex(/^C-\d{3,5}$/, 'Expected a claim id such as C-001'),
    text: Text(10, 600),
    claimType: ClaimTypeSchema,
    /** May be empty only for `research_hypothesis`, `editorial_interpretation`, `unknown`. */
    evidence: z.array(z.string().regex(/^EV-\d{4,6}$/)).default([]),
    /** Short note on what would settle a hypothesis or an unknown. */
    testNote: Text(8, 400).optional(),
  })
  .strict()
  .superRefine((claim, ctx) => {
    const needsEvidence =
      claim.claimType === 'verified_fact' ||
      claim.claimType === 'attributed_statement' ||
      claim.claimType === 'disputed_claim';
    if (needsEvidence && claim.evidence.length === 0) {
      ctx.addIssue({
        code: z.ZodIssueCode.custom,
        path: ['evidence'],
        message: `A "${claim.claimType}" claim requires at least one evidence reference`,
      });
    }
    if (claim.claimType === 'unknown' && claim.evidence.length > 0) {
      ctx.addIssue({
        code: z.ZodIssueCode.custom,
        path: ['evidence'],
        message: 'An "unknown" claim cannot cite evidence that resolves it',
      });
    }
  });

export type Claim = z.infer<typeof ClaimSchema>;

/** Shared shape for the identity fields every entity record needs. */
const entityBase = {
  id: EntityIdSchema,
  name: Text(2, 200),
  summary: Text(20, 900),
  evidence: EvidenceRefsSchema,
  revisions: RevisionTrailSchema,
};

export const OrganizationTypeSchema = z.enum([
  'company',
  'nonprofit',
  'think_tank',
  'university',
  'government_agency',
  'legislative_body',
  'standards_body',
  'investment_fund',
  'philanthropic_foundation',
  'advocacy_group',
  'other',
]);

export const OrganizationIdentifierSchema = z
  .object({
    scheme: z.enum([
      'ein',
      'sec_cik',
      'lei',
      'open_corporates',
      'wikidata',
      'companies_house',
      'other',
    ]),
    value: Text(2, 64),
  })
  .strict();

export const OrganizationSchema = z
  .object({
    ...entityBase,
    type: OrganizationTypeSchema,
    shortName: Text(2, 60).optional(),
    jurisdiction: Text(2, 80),
    foundedYear: z.number().int().min(1600).max(2100).optional(),
    headquarters: Text(2, 120).optional(),
    website: z.string().url().optional(),
    identifiers: z.array(OrganizationIdentifierSchema).default([]),
  })
  .strict();

export type Organization = z.infer<typeof OrganizationSchema>;

export const PublicRoleSchema = z
  .object({
    title: Text(2, 160),
    organizationId: EntityIdSchema,
    startDate: IsoDateSchema.optional(),
    endDate: IsoDateSchema.optional(),
    /** `true` when the role is a formal, publicly documented institutional position. */
    publicInstitutionalRole: z.boolean().default(true),
    evidence: EvidenceRefsSchema,
  })
  .strict()
  .superRefine((role, ctx) => {
    if (role.startDate && role.endDate && role.endDate < role.startDate) {
      ctx.addIssue({
        code: z.ZodIssueCode.custom,
        path: ['endDate'],
        message: 'A role cannot end before it starts',
      });
    }
  });

export const PersonSchema = z
  .object({
    ...entityBase,
    roles: z.array(PublicRoleSchema).min(1),
    publicProfiles: z.array(z.string().url()).default([]),
  })
  .strict();

export type Person = z.infer<typeof PersonSchema>;

/**
 * Documented relationship between two entities.
 *
 * The relation vocabulary is closed and contains **no** type expressing
 * ideological affinity, shared worldview or implied coordination. Affinity is
 * not a relationship this project can record. Where sources document joint
 * action, that is expressed as a specific, evidenced relation
 * (`lobbying_engagement`, `regulatory_comment`, `co_authorship`, …) with dates
 * and citations — never inferred from funding, employment or agreement.
 */
export const RelationTypeSchema = z.enum([
  'employment',
  'executive_role',
  'board_seat',
  'advisory_role',
  'funding_grant',
  'equity_investment',
  'contract',
  'membership',
  'lobbying_engagement',
  'public_statement_of_support',
  'co_authorship',
  'shared_director',
  'litigation',
  'regulatory_comment',
  'shared_investor',
  /*
   * Added in Phase 1 because documentary evidence required them: the Long-Term
   * Benefit Trust elects Anthropic's board (a governance role, not a board seat),
   * and METR assesses Anthropic's research (independent evaluation, not an
   * advisory role). Both name a documented action; neither implies affinity.
   */
  'governance_role',
  'independent_evaluation',
]);

/** How strongly the corpus itself asserts the link. */
export const AssertionSchema = z.enum(['documented', 'attributed', 'disputed', 'hypothesized']);

export const RelationshipSchema = z
  .object({
    id: EntityIdSchema,
    subjectKind: z.enum(['organization', 'person']),
    subjectId: EntityIdSchema,
    objectKind: z.enum(['organization', 'person']),
    objectId: EntityIdSchema,
    relationType: RelationTypeSchema,
    description: Text(20, 600),
    assertion: AssertionSchema,
    corroboration: z.enum([
      'primary_document',
      'multiple_independent_sources',
      'single_secondary_source',
    ]),
    /** Date the relationship is documented, or the earliest known date. */
    applicableFrom: IsoDateSchema,
    applicableTo: IsoDateSchema.optional(),
    /** Required for `hypothesized` and `attributed` links: who asserts it. */
    assertedBy: Text(2, 200).optional(),
    evidence: EvidenceRefsSchema,
    revisions: RevisionTrailSchema,
  })
  .strict()
  .superRefine((relationship, ctx) => {
    if (relationship.subjectId === relationship.objectId) {
      ctx.addIssue({
        code: z.ZodIssueCode.custom,
        path: ['objectId'],
        message: 'A relationship cannot point at the same entity twice',
      });
    }
    if (relationship.applicableTo && relationship.applicableTo < relationship.applicableFrom) {
      ctx.addIssue({
        code: z.ZodIssueCode.custom,
        path: ['applicableTo'],
        message: 'A relationship cannot end before it begins',
      });
    }
    if (
      relationship.assertion === 'documented' &&
      relationship.corroboration === 'single_secondary_source'
    ) {
      ctx.addIssue({
        code: z.ZodIssueCode.custom,
        path: ['corroboration'],
        message: 'A single secondary source cannot establish a documented relationship',
      });
    }
    if (
      (relationship.assertion === 'hypothesized' || relationship.assertion === 'attributed') &&
      !relationship.assertedBy
    ) {
      ctx.addIssue({
        code: z.ZodIssueCode.custom,
        path: ['assertedBy'],
        message: 'State who makes this claim',
      });
    }
  });

export type Relationship = z.infer<typeof RelationshipSchema>;
