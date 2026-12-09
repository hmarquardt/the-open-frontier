import type { EvidenceKind } from '../schemas/evidence.ts';
import type { ClaimType, VerificationStatus } from '../schemas/primitives.ts';

/**
 * Plain-language descriptions of the closed vocabularies.
 *
 * These maps are typed against the schema enums, so adding a new claim type or
 * relation type without describing it is a TypeScript error. Tests assert the
 * same coverage at runtime, and the Influence Map renders them directly, which
 * means the published glossary can never drift from the data model.
 */

export const claimDescriptions: Record<ClaimType, string> = {
  verified_fact:
    'Confirmed against a primary document we retrieved and read. At least one primary-tier source is required.',
  attributed_statement:
    'A named party said or wrote this. We report that they said it. We do not report that it is true.',
  disputed_claim:
    'Credible sources conflict, or a named party contests the claim. Both sides are recorded when available.',
  research_hypothesis:
    'Our conjecture, offered for testing. Every hypothesis states what evidence would settle it.',
  editorial_interpretation:
    'Our judgement or framing, labelled as ours. Interpretation never appears in a fact field.',
  unknown:
    'We looked and could not establish it. The gap is published with the document we still need.',
};

export const verificationDescriptions: Record<VerificationStatus, string> = {
  verified_primary: 'Checked directly against a primary document or record that we read.',
  verified_secondary:
    'Consistent across independent secondary reporting, without the primary document.',
  attributed: 'Reported as someone else’s statement; independently unverified.',
  disputed: 'Contested by a named party or contradicted by another credible source.',
  unverified: 'Collected but not yet checked. Not used to support a finding.',
  retracted:
    'Withdrawn. Retained so existing citations keep resolving, with a note explaining why.',
};

export const evidenceKindLabels: Record<EvidenceKind, string> = {
  primary_document: 'Primary document (PDF, page, or archived copy)',
  public_record: 'Public record (registry, docket, official database)',
  regulatory_filing: 'Regulatory filing',
  financial_disclosure: 'Financial disclosure filing',
  corporate_statement: 'Corporate statement or published policy',
  legal_filing: 'Court or legal filing',
  dataset: 'Dataset',
  interview_transcript: 'Interview transcript',
  news_report: 'News report',
  social_media_post: 'Social media post',
  other: 'Other',
};

/**
 * What each relationship type asserts, in the narrowest terms the source
 * supports. Note what is absent: there is no entry for shared ideology, shared
 * funder, or implied coordination. Those are not relationships in this model.
 */
export const relationDescriptions = {
  employment: 'A person is or was employed by the organization, in a named role.',
  executive_role: 'A person held a named executive or officer position.',
  board_seat: 'A person sat on a board, with the term documented.',
  advisory_role: 'A person served on a named advisory body, with a stated term.',
  funding_grant: 'A grant was made from one organization to another, with a stated purpose.',
  equity_investment:
    'One organization invested equity in another, as documented in a filing or statement.',
  contract: 'A contract or procurement relationship is documented between the parties.',
  membership: 'An organization is a documented member of another body.',
  lobbying_engagement:
    'An organization engaged a registered lobbyist or firm, per a lobbying filing.',
  public_statement_of_support:
    'A party publicly endorsed a named position, document, or campaign.',
  co_authorship: 'Two parties are jointly credited on a document, paper, or public letter.',
  shared_director:
    'The same person held board or officer roles at both organizations, with dates.',
  litigation:
    'The parties are documented as opposing, or jointly involved, in a named proceeding.',
  regulatory_comment:
    'A party submitted a comment or position to a named docket, per the docket record.',
  shared_investor: 'The same named investor holds documented equity in both organizations.',
  governance_role:
    'A body holds a documented governance power over an organization, such as electing its board.',
  independent_evaluation:
    'One organization is documented as assessing another organization’s models, research or claims from outside it.',
} as const;

export type RelationTypeName = keyof typeof relationDescriptions;
