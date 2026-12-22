import { z } from 'zod';
import { ClaimTypeSchema, EvidenceIdSchema, IsoDateSchema, Text } from './primitives.ts';

/**
 * The Case for Acceleration — feature data schema.
 *
 * The feature is a permanent research page rather than an article. Its claims
 * use the same closed epistemic vocabulary as the dossier: every substantive
 * assertion carries a claim type and, where required, evidence records. The
 * loader checks evidence references against the validated corpus, and the tests
 * pin the same integrity rules the rest of the publication uses.
 */
export const AccelerationClaimSchema = z
  .object({
    id: z.string().regex(/^C-\d{3}$/, 'Expected a claim id such as C-001'),
    text: Text(10, 600),
    claimType: ClaimTypeSchema,
    evidence: z.array(EvidenceIdSchema).max(12).default([]),
    testNote: Text(8, 400).optional(),
  })
  .strict()
  .superRefine((claim, ctx) => {
    const needsEvidence = ['verified_fact', 'attributed_statement', 'disputed_claim'].includes(
      claim.claimType,
    );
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
    if (
      (claim.claimType === 'unknown' || claim.claimType === 'research_hypothesis') &&
      !claim.testNote
    ) {
      ctx.addIssue({
        code: z.ZodIssueCode.custom,
        path: ['testNote'],
        message: 'State what would settle the claim',
      });
    }
    if (new Set(claim.evidence).size !== claim.evidence.length) {
      ctx.addIssue({
        code: z.ZodIssueCode.custom,
        path: ['evidence'],
        message: 'Duplicate evidence reference',
      });
    }
  });

export const AccelerationSectionSchema = z
  .object({
    id: z.string().regex(/^[a-z][a-z0-9]*(?:-[a-z0-9]+)*$/),
    number: z.string().regex(/^\d{2}$/),
    title: Text(4, 120),
    standfirst: Text(20, 320),
    claims: z.array(AccelerationClaimSchema).min(1),
  })
  .strict();

export const LegalMatrixRowSchema = z
  .object({
    harm: Text(4, 200),
    authority: Text(4, 200),
    agency: Text(2, 200),
    case: Text(4, 500),
    stage: Text(4, 200),
    limitations: Text(10, 600),
    evidence: z.array(EvidenceIdSchema).min(1),
  })
  .strict();

export const TimelineEventSchema = z
  .object({
    date: z.string().regex(/^\d{4}-\d{2}(?:-\d{2})?$/),
    title: Text(4, 140),
    text: Text(10, 400),
    evidence: z.array(EvidenceIdSchema).min(1),
  })
  .strict();

export const ProposalRowSchema = z
  .object({
    company: Text(2, 80),
    documents: z.array(EvidenceIdSchema).min(1),
    preRelease: Text(10, 500),
    independentEvals: Text(10, 500),
    embeddedAuditors: Text(2, 500),
    thresholds: Text(4, 400),
    openWeights: Text(4, 400),
    entryEffects: Text(4, 400),
    evidence: z.array(EvidenceIdSchema).min(1),
  })
  .strict();

export const FundingFlowSchema = z
  .object({
    nodes: z
      .array(
        z
          .object({
            id: z.string().regex(/^[a-z][a-z0-9-]*$/),
            label: Text(2, 160),
            evidence: z.array(EvidenceIdSchema).min(1),
          })
          .strict(),
      )
      .min(2),
    edges: z
      .array(
        z
          .object({
            from: z.string().min(1),
            to: z.string().min(1),
            label: Text(8, 400),
            evidence: z.array(EvidenceIdSchema).min(1),
          })
          .strict(),
      )
      .min(1),
    note: Text(20, 500),
  })
  .strict()
  .superRefine((flows, ctx) => {
    const ids = new Set(flows.nodes.map((node) => node.id));
    for (const [index, edge] of flows.edges.entries()) {
      if (!ids.has(edge.from) || !ids.has(edge.to)) {
        ctx.addIssue({
          code: z.ZodIssueCode.custom,
          path: ['edges', index],
          message: 'Funding-flow edge references an unknown node',
        });
      }
      if (edge.from === edge.to) {
        ctx.addIssue({
          code: z.ZodIssueCode.custom,
          path: ['edges', index],
          message: 'A funding-flow edge cannot loop on one node',
        });
      }
    }
  });

export const ChartPanelSchema = z
  .object({
    label: Text(4, 200),
    unit: Text(1, 60),
    rows: z
      .array(
        z
          .object({
            label: Text(2, 120),
            value: z.number(),
            detail: Text(2, 200).optional(),
          })
          .strict(),
      )
      .min(2),
  })
  .strict();

export const FeatureChartSchema = z
  .object({
    id: z.string().regex(/^[a-z][a-z0-9-]*$/),
    title: Text(6, 200),
    caption: Text(20, 600),
    evidence: z.array(EvidenceIdSchema).min(1),
    panels: z.array(ChartPanelSchema).min(1),
  })
  .strict();

export const AccelerationFeatureSchema = z
  .object({
    schema_version: z.literal(1),
    slug: z.literal('case-for-acceleration'),
    title: Text(4, 160),
    subtitle: Text(10, 240),
    publishedDate: IsoDateSchema,
    updatedDate: IsoDateSchema,
    status: z.enum(['draft_for_owner_review', 'approved_for_publication']),
    epistemicNote: Text(40, 900),
    rightOfReply: z
      .object({
        assessment: Text(20, 1000),
        recipients: z.array(z.string().min(2).max(120)).max(20),
        status: z.enum([
          'not_required',
          'draft_prepared_not_sent',
          'sent',
          'responded',
          'declined',
        ]),
      })
      .strict(),
    sections: z.array(AccelerationSectionSchema).min(1),
    legalMatrix: z.array(LegalMatrixRowSchema).min(1),
    timeline: z.array(TimelineEventSchema).min(1),
    proposals: z.array(ProposalRowSchema).min(1),
    fundingFlows: FundingFlowSchema,
    charts: z.array(FeatureChartSchema).min(1),
  })
  .strict();

export type AccelerationClaim = z.infer<typeof AccelerationClaimSchema>;
export type AccelerationFeature = z.infer<typeof AccelerationFeatureSchema>;
