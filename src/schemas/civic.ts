import { z } from 'zod';
import { congressStart } from '../lib/congress.ts';
import { EvidenceRecordSchema } from './evidence.ts';
import {
  EntityIdSchema,
  EvidenceIdSchema,
  EvidenceRefsSchema,
  IsoDateSchema,
  RevisionTrailSchema,
  Text,
} from './primitives.ts';

export const OfficialUrl = z
  .string()
  .url()
  .refine((value) => {
    const url = new URL(value);
    return (
      url.protocol === 'https:' &&
      url.hostname.endsWith('.gov') &&
      !url.username &&
      !url.password
    );
  }, 'Use an official HTTPS government URL');

const ChannelKind = z.enum(['contact', 'website', 'phone', 'email', 'consultation', 'hearing']);

function validChannel({ kind, value }: { kind: string; value: string }) {
  if (kind === 'phone') return /^\+[1-9]\d{7,14}$/.test(value);
  if (kind === 'email') return /^[A-Z0-9._+%-]+@[A-Z0-9.-]+\.gov$/i.test(value);
  return OfficialUrl.safeParse(value).success;
}

const channelFields = {
  kind: ChannelKind,
  value: Text(4, 600),
  verifiedOn: IsoDateSchema,
};

/**
 * An official participation channel. Shared by article metadata and the
 * jurisdiction registry so a state lookup verified once can serve every tracked
 * bill in that jurisdiction without being copied into each article.
 */
const CivicChannel = z
  .object({
    ...channelFields,
    office: Text(2, 150),
    label: Text(2, 120),
    evidence: EvidenceIdSchema,
  })
  .strict()
  .refine(validChannel, { message: 'Invalid official contact target' });

const DirectoryChannel = z
  .object({ ...channelFields, source: OfficialUrl })
  .strict()
  .refine(validChannel, { message: 'Invalid official contact target' });
const state = z.string().regex(/^[A-Z]{2}$/);
const district = z.number().int().min(0).max(99);
const committeeId = z.string().regex(/^[A-Z]{2,4}\d{2}$/);
const chamber = z.enum(['house', 'senate']);
const congressNumber = z.number().int().min(1).max(999);
const officialSource = z
  .object({ congress: congressNumber, publishedOn: IsoDateSchema, verifiedOn: IsoDateSchema })
  .strict();
const officeIdentity = {
  id: z.string().regex(/^[A-Z]\d{6}$/),
  name: Text(2, 100),
  chamber,
  state,
  district: district.optional(),
  source: OfficialUrl,
};

const DirectorySnapshot = z
  .object({
    congress: congressNumber.min(119),
    revision: z.number().int().positive(),
    effectiveFrom: z.string().datetime(),
    effectiveUntil: z.string().datetime(),
    recordedOn: IsoDateSchema,
    sources: z
      .object({
        house: officialSource.nullable(),
        senate: officialSource.nullable(),
        senateCommittees: officialSource.nullable(),
      })
      .strict(),
    vacancies: z.array(z.object({ state, district }).strict()),
    committees: z.array(
      z.object({ id: committeeId, name: Text(3, 180), chamber, source: OfficialUrl }).strict(),
    ),
    offices: z.array(
      z
        .object({
          ...officeIdentity,
          committees: z.array(committeeId),
          address: Text(8, 160).optional(),
          channels: z.array(DirectoryChannel),
        })
        .strict(),
    ),
    pendingOffices: z.array(z.object(officeIdentity).strict()),
  })
  .strict();

export const DirectorySchema = z
  .object({
    schema_version: z.literal(2),
    states: z.record(state, Text(2, 70)),
    snapshots: z.array(DirectorySnapshot).min(1),
  })
  .strict()
  .superRefine(({ states, snapshots }, context) => {
    const congresses = new Set<number>();
    for (const [index, snapshot] of snapshots.entries()) {
      const { congress, sources } = snapshot;
      const issue = (message: string) =>
        context.addIssue({ code: 'custom', path: ['snapshots', index], message });
      if (
        congresses.has(congress) ||
        Date.parse(snapshot.effectiveFrom) !== congressStart(congress) ||
        Date.parse(snapshot.effectiveUntil) !== congressStart(congress + 1)
      )
        issue('Duplicate Congress or invalid constitutional term');
      congresses.add(congress);
      for (const source of Object.values(sources)) {
        if (!source) continue;
        if (
          source.congress !== congress ||
          source.publishedOn > source.verifiedOn ||
          source.verifiedOn > snapshot.recordedOn ||
          source.publishedOn < snapshot.effectiveFrom.slice(0, 10) ||
          source.publishedOn > snapshot.effectiveUntil.slice(0, 10)
        )
          issue('Invalid or cross-Congress source');
      }
      const seats = new Set<string>();
      const people = new Set<string>();
      const committees = new Map(snapshot.committees.map((item) => [item.id, item.chamber]));
      if (committees.size !== snapshot.committees.length) issue('Duplicate committee');
      if (
        (sources.senateCommittees && !sources.senate) ||
        (snapshot.vacancies.length && !sources.house) ||
        snapshot.committees.some(
          (item) => !sources[item.chamber === 'senate' ? 'senateCommittees' : 'house'],
        )
      )
        issue('Missing source for published vacancies or committees');
      for (const row of [
        ...snapshot.vacancies,
        ...snapshot.offices,
        ...snapshot.pendingOffices,
      ]) {
        if (!Object.hasOwn(states, row.state)) issue(`Unknown jurisdiction ${row.state}`);
        if (row.district !== undefined) {
          const key = `${row.state}-${row.district}`;
          if (seats.has(key)) issue(`Duplicate district ${key}`);
          seats.add(key);
        }
        if ('chamber' in row) {
          if (people.has(row.id) || (row.chamber === 'house') !== (row.district !== undefined))
            issue(`Invalid or duplicate office ${row.id}`);
          people.add(row.id);
        }
      }
      for (const office of snapshot.offices) {
        const source = sources[office.chamber];
        if (
          !source ||
          office.committees.some((id) => committees.get(id) !== office.chamber) ||
          office.channels.some((channel) => channel.verifiedOn > source.verifiedOn)
        )
          issue(`Invalid source or committee for office ${office.id}`);
      }
    }
  });

export const CivicLibrarySchema = z
  .object({
    schema_version: z.literal(1),
    evidence: z.array(EvidenceRecordSchema),
    records: z
      .array(
        z
          .object({
            id: EntityIdSchema,
            title: Text(5, 100),
            explanation: Text(20, 600),
            facts: z
              .array(z.object({ text: Text(10, 600), evidence: EvidenceRefsSchema }).strict())
              .min(1),
            arguments: z.tuple([Text(15, 600), Text(15, 600)]),
            limitations: Text(12, 600),
            questions: z.array(Text(12, 300)).min(1).max(5),
            evidence: EvidenceRefsSchema,
            revisions: RevisionTrailSchema,
          })
          .strict(),
      )
      .min(1),
  })
  .strict();

const CongressionalProceeding = z
  .object({
    congress: congressNumber,
    session: z.union([z.literal(1), z.literal(2)]),
    measure: z.enum(['hr', 's', 'hjres', 'sjres', 'hconres', 'sconres', 'hres', 'sres']),
    number: z.number().int().positive(),
    state: z.enum(['pending', 'closed', 'enacted']),
    endsAt: z.string().datetime().optional(),
  })
  .strict();

export const PolicyActionKindSchema = z.enum([
  'numbered_legislation',
  'unnumbered_legislative_proposal',
  'executive_order',
  'regulatory_proceeding',
  'agency_consultation',
  'other_policy_action',
]);

export type PolicyActionKind = z.infer<typeof PolicyActionKindSchema>;

export const PolicyReferenceSchema = z
  .object({
    recordType: z.enum([
      'legislation',
      'regulatory_event',
      'corporate_policy',
      'research_restriction',
      'none',
    ]),
    recordId: EntityIdSchema.optional(),
  })
  .strict()
  .superRefine((ref, ctx) => {
    if (ref.recordType === 'none' && ref.recordId !== undefined) {
      ctx.addIssue({
        code: z.ZodIssueCode.custom,
        path: ['recordId'],
        message: 'recordId must be omitted when recordType is "none"',
      });
    }
    if (ref.recordType !== 'none' && ref.recordId === undefined) {
      ctx.addIssue({
        code: z.ZodIssueCode.custom,
        path: ['recordId'],
        message: `recordId is required when recordType is "${ref.recordType}"`,
      });
    }
  });

export type PolicyReference = z.infer<typeof PolicyReferenceSchema>;

export const CivicResponseSchema = z
  .object({
    version: z.literal(1),
    /**
     * Stable legislative identifier of the tracker record this metadata belongs
     * to (`src/data/legislation.json`). Retained for full backward compatibility.
     */
    billId: EntityIdSchema.optional(),
    /**
     * Stable identifier for generalized non-bill policy actions (or an explicit
     * identifier aligned with `policyRef.recordId`).
     */
    policyId: EntityIdSchema.optional(),
    actionKind: PolicyActionKindSchema.optional(),
    policyRef: PolicyReferenceSchema.optional(),
    identifier: Text(2, 120),
    jurisdiction: z
      .object({
        kind: z.enum([
          'federal_legislature',
          'state_legislature',
          'federal_executive',
          'state_executive',
          'federal_regulator',
          'state_regulator',
          'other',
        ]),
        code: z.string().regex(/^[A-Z]{2}(?:-[A-Z0-9]{1,12})?$/),
        name: Text(2, 100),
      })
      .strict(),
    status: Text(6, 300),
    congressional: CongressionalProceeding.optional(),
    verifiedOn: IsoDateSchema,
    evidence: EvidenceRefsSchema,
    provisions: z
      .array(z.object({ text: Text(8, 400), evidence: EvidenceRefsSchema }).strict())
      .max(15),
    topics: z.array(EntityIdSchema).min(1).max(10),
    channels: z.array(CivicChannel).max(12),
    deadlines: z
      .array(
        z
          .object({
            label: Text(4, 160),
            date: IsoDateSchema,
            url: OfficialUrl,
            evidence: EvidenceIdSchema,
          })
          .strict(),
      )
      .max(8),
  })
  .strict()
  .superRefine((response, ctx) => {
    if (
      response.billId &&
      response.policyRef &&
      (response.policyRef.recordType !== 'legislation' ||
        response.policyRef.recordId !== response.billId)
    ) {
      ctx.addIssue({
        code: z.ZodIssueCode.custom,
        path: ['policyRef'],
        message:
          'When billId is present, policyRef must reference that exact legislation record',
      });
    }
    if (
      response.congressional &&
      response.actionKind &&
      response.actionKind !== 'numbered_legislation'
    ) {
      ctx.addIssue({
        code: z.ZodIssueCode.custom,
        path: ['actionKind'],
        message:
          'congressional proceedings metadata requires actionKind "numbered_legislation"',
      });
    }
  });

export type CivicResponse = z.infer<typeof CivicResponseSchema>;
export type CivicChannel = z.infer<typeof CivicChannel>;

/**
 * Verified official lookup resources, keyed by the jurisdiction name recorded on
 * a tracker bill.
 *
 * This exists so the appropriate lookup is chosen by *jurisdiction*, not by
 * whether an article happened to carry metadata: every California bill resolves
 * the California Legislature's own lookup, with the evidence record and the date
 * we checked it. It makes no claim about a bill.
 */
export const CivicJurisdictionsSchema = z
  .object({
    schema_version: z.literal(1),
    records: z
      .array(
        z
          .object({
            jurisdiction: Text(2, 80),
            kind: z.enum(['state_legislature', 'federal_legislature', 'other']),
            name: Text(2, 100),
            channels: z.array(CivicChannel).min(1).max(6),
            revisions: RevisionTrailSchema,
          })
          .strict(),
      )
      .min(1),
  })
  .strict()
  .superRefine(({ records }, context) => {
    const seen = new Set<string>();
    records.forEach((record, index) => {
      if (seen.has(record.jurisdiction)) {
        context.addIssue({
          code: 'custom',
          path: ['records', index],
          message: `Duplicate lookup for ${record.jurisdiction}`,
        });
      }
      seen.add(record.jurisdiction);
      if (record.kind === 'state_legislature' && record.channels.length === 0) {
        context.addIssue({
          code: 'custom',
          path: ['records', index],
          message: 'A state lookup needs at least one official channel',
        });
      }
    });
  });

export type CivicJurisdictions = z.infer<typeof CivicJurisdictionsSchema>;
export type CongressionalProceeding = z.infer<typeof CongressionalProceeding>;
export type CivicDirectory = z.infer<typeof DirectorySchema>;
export type CivicSnapshot = CivicDirectory['snapshots'][number];
export type CivicOffice = CivicSnapshot['offices'][number];
export type CivicTopic = z.infer<typeof CivicLibrarySchema>['records'][number];

export const civicEvidenceIds = (response: CivicResponse) => [
  ...new Set([
    ...response.evidence,
    ...response.provisions.flatMap((record) => record.evidence),
    ...response.channels.map((record) => record.evidence),
    ...response.deadlines.map((record) => record.evidence),
  ]),
];
