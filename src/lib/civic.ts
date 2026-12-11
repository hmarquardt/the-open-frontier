import libraryJson from '../data/civic/library.json' with { type: 'json' };
import jurisdictionsJson from '../data/civic/jurisdictions.json' with { type: 'json' };
import {
  CivicJurisdictionsSchema,
  CivicLibrarySchema,
  civicEvidenceIds,
} from '../schemas/civic.ts';
import type { CivicJurisdictions, CivicResponse } from '../schemas/civic.ts';
import type { EvidenceRecord } from '../schemas/evidence.ts';
import { congressStart } from './congress.ts';

const library = CivicLibrarySchema.parse(libraryJson);
const jurisdictions: CivicJurisdictions = CivicJurisdictionsSchema.parse(jurisdictionsJson);
const topics = new Map(library.records.map((topic) => [topic.id, topic]));
const evidence = new Map(library.evidence.map((record) => [record.id, record]));

if (topics.size !== library.records.length || evidence.size !== library.evidence.length) {
  throw new Error('Duplicate civic information library identifier');
}

for (const topic of library.records) {
  for (const id of topic.evidence) {
    if (evidence.get(id)?.verificationStatus !== 'verified_primary') {
      throw new Error(`Topic ${topic.id} needs verified civic evidence for ${id}`);
    }
  }
  for (const fact of topic.facts) {
    if (fact.evidence.some((id) => !topic.evidence.includes(id))) {
      throw new Error(`Civic fact in ${topic.id} needs evidence declared by the topic`);
    }
  }
}

// A jurisdiction lookup is an official-resource claim in its own right: its
// evidence must resolve, and it must be primary. An unverified link is never
// allowed to become the recipient path for a bill.
for (const record of jurisdictions.records) {
  for (const channel of record.channels) {
    if (evidence.get(channel.evidence)?.verificationStatus !== 'verified_primary') {
      throw new Error(
        `Jurisdiction ${record.jurisdiction} needs verified civic evidence for ${channel.evidence}`,
      );
    }
  }
}

export const civicLibrary = library;
export const civicJurisdictions = jurisdictions;

/** The verified official lookup for a jurisdiction, by tracker jurisdiction name. */
export const stateLookup = (jurisdiction: string) =>
  jurisdictions.records.find((record) => record.jurisdiction === jurisdiction);

export function validateCivicResponse(
  response: CivicResponse,
  records: readonly EvidenceRecord[],
  latestDate: string,
) {
  const index = new Map(records.map((record) => [record.id, record]));
  for (const id of civicEvidenceIds(response)) {
    if (index.get(id)?.verificationStatus !== 'verified_primary') {
      throw new Error(`Civic response needs verified primary evidence for ${id}`);
    }
  }
  if (response.topics.some((topic) => !topics.has(topic))) {
    throw new Error('Civic response contains an unknown library topic');
  }
  const proceeding = response.congressional;
  if (proceeding) {
    const start = congressStart(proceeding.congress);
    const end = congressStart(proceeding.congress + 1);
    const cutoff = proceeding.endsAt && Date.parse(proceeding.endsAt);
    if (
      response.jurisdiction.kind !== 'federal_legislature' ||
      response.jurisdiction.code !== 'US' ||
      (cutoff && (cutoff < start || cutoff > end)) ||
      response.verifiedOn < new Date(start).toISOString().slice(0, 10)
    )
      throw new Error(
        'Congressional references and cutoffs must match the recorded federal term',
      );
  }
  if (
    response.verifiedOn > latestDate ||
    response.channels.some((c) => c.verifiedOn > latestDate)
  ) {
    throw new Error('Civic verification dates exceed the review date');
  }
  return {
    topics: response.topics.map((id) => topics.get(id)!),
    evidence: civicEvidenceIds(response).map((id) => index.get(id)!),
  };
}
