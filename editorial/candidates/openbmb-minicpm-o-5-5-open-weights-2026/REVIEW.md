# Owner review

OpenBMB releases MiniCPM-o 5.5 open weights and claims M4 iPad run

Revision 1 · Initial dispatch on the verified primary record.

Disposition: news_dispatch. Editorial status: ready_for_owner_review. Release authorization: pending.

[Draft article](article.md) · [Evidence records](evidence.json) · [Social preview](card.png) · [Complete submission and draft distribution copy](handoff.json)

## Evidence and open questions

The model card, version-pinned repositories, GitHub release commit and inference code establish availability, license, architecture and file sizes. Benchmark scores, memory and latency figures are OpenBMB’s own claims&#59; we did not download or execute the model. The distinction between the public weights and the iPad demonstration is based on the project’s public scripts and documentation as retrieved.

- We did not download weights, run inference or reproduce any benchmark&#59; architecture, file sizes and licenses come from the public repositories and metadata.
- Memory and latency figures &#40;42.4 &#8594; 7.58 GiB and 2.28 &#8594; 0.88 s on M4 iPad&#41; are OpenBMB claims&#59; the dedicated LES 2.0 technical report page says &#8220;Coming soon.&#8221;
- The public iOS README and install scripts show local developer paths and custom quantized&#47;CoreML artifacts&#59; no independent iPad reproduction was located.
- Official benchmark tables are embedded as images&#59; scores are quoted from the model card text and were not independently audited.
- The model repository metadata shows creation on December 28, 2026, while the public open-source release commit, README and video are dated December 29&#59; secondary coverage dated December 30 is not the release date.
- Download figures and likes change&#59; we did not assess downstream commercial use or training-data provenance.
- Can independent teams reproduce the 7.58 GiB and 0.88 s M4 iPad results with public weights, CoreML artifacts and scripts&#63;
- Which exact quantization, runtime, context and hardware configuration produced the reported iPad figures&#63;
- When will the LES 2.0 technical report and any missing public deployment artifacts appear, and do they match the demo&#63;
- How do the released benchmarks perform on non-Apple hardware and on long-running tool-calling tasks&#63;
- What data and safety evaluation govern the model card’s capabilities and limitations&#63;

## Right of reply

Reports a primary document or public statement and labels interpretation&#59; no materially adverse factual allegations about an identifiable third party are adopted.

Status: not_required. Recipients: none.

## Proposed record changes

No record changes proposed.

## Draft distribution copy

x — OpenBMB released MiniCPM-o 5.5, a 35B-A3B full-duplex omni model under Apache 2.0, with BF16 and quantized weights. Its M4 iPad memory&#47;latency claims remain vendor-run&#59; the public iPad path uses custom local artifacts. https:&#47;&#47;theopenfrontier.org&#47;ledger&#47;openbmb-minicpm-o-5-5-open-weights-2026&#47;&#63;utm&#95;source&#61;x&#38;utm&#95;medium&#61;social&#38;utm&#95;campaign&#61;dec30&#95;editorial https://theopenfrontier.org/ledger/openbmb-minicpm-o-5-5-open-weights-2026/

## Decision

Review the cited primary material, declared limitations, conflicts and reply obligations. Record the owner’s decision on this exact revision. A separate owner-authorized release change promotes eligible material and its card into the publication. Investigations and verification leads stay in the queue.
