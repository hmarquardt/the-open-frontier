import { z } from 'zod';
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

const DirectoryChannel = z
  .object({ ...channelFields, source: OfficialUrl })
  .strict()
  .refine(validChannel, { message: 'Invalid official contact target' });
const state = z.string().regex(/^[A-Z]{2}$/);
const district = z.number().int().min(0).max(99);
const committeeId = z.string().regex(/^[A-Z]{2,4}\d{2}$/);
const chamber = z.enum(['house', 'senate']);

export const DirectorySchema = z
  .object({
    schema_version: z.literal(1),
    congress: z.number().int().min(119),
    verifiedOn: IsoDateSchema,
    housePublishedOn: IsoDateSchema,
    senatePublishedOn: IsoDateSchema,
    senateCommitteesOn: IsoDateSchema,
    states: z.record(state, Text(2, 70)),
    vacancies: z.array(z.object({ state, district }).strict()),
    committees: z.array(
      z.object({ id: committeeId, name: Text(3, 180), chamber, source: OfficialUrl }).strict(),
    ),
    offices: z.array(
      z
        .object({
          id: z.string().regex(/^[A-Z]\d{6}$/),
          name: Text(2, 100),
          chamber,
          state,
          district: district.optional(),
          committees: z.array(committeeId),
          source: OfficialUrl,
          address: Text(8, 160).optional(),
          channels: z.array(DirectoryChannel),
        })
        .strict(),
    ),
  })
  .strict();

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

export const CivicResponseSchema = z
  .object({
    version: z.literal(1),
    identifier: Text(2, 120),
    jurisdiction: z
      .object({
        kind: z.enum([
          'federal_legislature',
          'state_legislature',
          'federal_regulator',
          'other',
        ]),
        code: z.string().regex(/^[A-Z]{2}(?:-[A-Z0-9]{1,12})?$/),
        name: Text(2, 100),
      })
      .strict(),
    status: Text(6, 300),
    verifiedOn: IsoDateSchema,
    evidence: EvidenceRefsSchema,
    provisions: z
      .array(z.object({ text: Text(8, 400), evidence: EvidenceRefsSchema }).strict())
      .max(15),
    topics: z.array(EntityIdSchema).min(1).max(10),
    channels: z
      .array(
        z
          .object({
            ...channelFields,
            office: Text(2, 150),
            label: Text(2, 120),
            evidence: EvidenceIdSchema,
          })
          .strict()
          .refine(validChannel, { message: 'Invalid official contact target' }),
      )
      .max(12),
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
  .strict();

export type CivicResponse = z.infer<typeof CivicResponseSchema>;
export type CivicDirectory = z.infer<typeof DirectorySchema>;
export type CivicOffice = CivicDirectory['offices'][number];
export type CivicTopic = z.infer<typeof CivicLibrarySchema>['records'][number];

export const civicEvidenceIds = (response: CivicResponse) => [
  ...new Set([
    ...response.evidence,
    ...response.provisions.flatMap((record) => record.evidence),
    ...response.channels.map((record) => record.evidence),
    ...response.deadlines.map((record) => record.evidence),
  ]),
];
