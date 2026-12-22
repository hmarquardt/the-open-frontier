import rawFeature from '../data/acceleration.json' with { type: 'json' };

import { AccelerationFeatureSchema } from '../schemas/acceleration.ts';
import type { AccelerationFeature, AccelerationClaim } from '../schemas/acceleration.ts';
import { tierForKind } from '../schemas/evidence.ts';
import type { EvidenceRecord } from '../schemas/evidence.ts';
import { getCorpus } from './corpus.ts';
import type { Corpus } from './corpus-types.ts';

export interface AccelerationView {
  feature: AccelerationFeature;
  evidence: EvidenceRecord[];
  shell: EvidenceRecord[];
  claims: AccelerationClaim[];
}

/** Collect every evidence reference used anywhere in the feature. */
export const referencedEvidenceIds = (feature: AccelerationFeature): string[] => {
  const ids = new Set<string>();
  const add = (refs: readonly string[]) => refs.forEach((id) => ids.add(id));

  for (const section of feature.sections) {
    for (const claim of section.claims) add(claim.evidence);
  }
  for (const row of feature.legalMatrix) add(row.evidence);
  for (const event of feature.timeline) add(event.evidence);
  for (const proposal of feature.proposals) {
    add(proposal.documents);
    add(proposal.evidence);
  }
  for (const node of feature.fundingFlows.nodes) add(node.evidence);
  for (const edge of feature.fundingFlows.edges) add(edge.evidence);
  for (const chart of feature.charts) add(chart.evidence);

  return [...ids];
};

export const referencedEvidenceIdsForClaim = (claim: AccelerationClaim): string[] =>
  claim.evidence;

/**
 * Validate the feature against the corpus and fail the build on any broken
 * citation, weak fact or unsupported claim. This mirrors the dossier's
 * evidentiary rules so a feature cannot bypass the corpus discipline.
 */
export const loadAccelerationFeature = (
  corpus: Corpus = getCorpus(),
  input: unknown = rawFeature,
): AccelerationView => {
  const parsed = AccelerationFeatureSchema.parse(input);
  const evidence = new Map(corpus.evidence.map((record) => [record.id, record]));
  const claims: AccelerationClaim[] = [];

  for (const section of parsed.sections) {
    for (const claim of section.claims) {
      claims.push(claim);
      for (const id of claim.evidence) {
        if (!evidence.has(id)) {
          throw new Error(`Acceleration claim ${section.id}/${claim.id} cites unknown ${id}`);
        }
      }
      if (claim.claimType === 'verified_fact') {
        const primary = claim.evidence.some((id) => {
          const record = evidence.get(id);
          return record ? tierForKind(record.kind) === 'primary' : false;
        });
        if (!primary) {
          throw new Error(
            `Acceleration claim ${section.id}/${claim.id} is a verified_fact without primary-tier evidence`,
          );
        }
      }
    }
  }

  for (const row of parsed.legalMatrix) {
    for (const id of row.evidence) {
      if (!evidence.has(id)) throw new Error(`Legal matrix cites unknown ${id}`);
    }
  }
  for (const event of parsed.timeline) {
    for (const id of event.evidence) {
      if (!evidence.has(id)) throw new Error(`Timeline cites unknown ${id}`);
    }
  }
  for (const proposal of parsed.proposals) {
    for (const id of [...proposal.documents, ...proposal.evidence]) {
      if (!evidence.has(id)) throw new Error(`Proposal row cites unknown ${id}`);
    }
  }
  for (const node of parsed.fundingFlows.nodes) {
    for (const id of node.evidence) {
      if (!evidence.has(id)) throw new Error(`Funding flow node cites unknown ${id}`);
    }
  }
  for (const edge of parsed.fundingFlows.edges) {
    for (const id of edge.evidence) {
      if (!evidence.has(id)) throw new Error(`Funding flow edge cites unknown ${id}`);
    }
  }
  for (const chart of parsed.charts) {
    for (const id of chart.evidence) {
      if (!evidence.has(id)) throw new Error(`Chart ${chart.id} cites unknown ${id}`);
    }
  }

  const ids = referencedEvidenceIds(parsed);
  const records = ids.map((id) => {
    const record = evidence.get(id);
    if (!record) throw new Error(`Feature cites unknown evidence record ${id}`);
    return record;
  });

  return {
    feature: parsed,
    evidence: records.sort((a, b) => a.id.localeCompare(b.id)),
    shell: records
      .filter((record) => record.kind === 'news_report')
      .sort((a, b) => a.id.localeCompare(b.id)),
    claims,
  };
};

export const evidenceIdsBySection = (feature: AccelerationFeature) => {
  const map = new Map<string, Set<string>>();
  for (const section of feature.sections) {
    const ids = new Set<string>();
    for (const claim of section.claims) claim.evidence.forEach((id) => ids.add(id));
    map.set(section.id, ids);
  }
  for (const row of feature.legalMatrix)
    row.evidence.forEach((id) => map.get('existing-law')?.add(id));
  for (const event of feature.timeline)
    event.evidence.forEach((id) => map.get('existing-law')?.add(id));
  for (const proposal of feature.proposals) {
    for (const id of [...proposal.documents, ...proposal.evidence])
      map.get('regulatory-capture')?.add(id);
  }
  for (const node of feature.fundingFlows.nodes)
    node.evidence.forEach((id) => map.get('effective-altruism')?.add(id));
  for (const edge of feature.fundingFlows.edges)
    edge.evidence.forEach((id) => map.get('effective-altruism')?.add(id));
  for (const chart of feature.charts)
    chart.evidence.forEach((id) => map.get('benefits')?.add(id));
  for (const claim of feature.sections.find((s) => s.id === 'counterarguments')?.claims ?? [])
    claim.evidence.forEach((id) => map.get('counterarguments')?.add(id));
  return map;
};
