# Owner review

Matilda Quokka 1 releases 40B open weights by reusing trained layers

Revision 1 · Initial report on December 17 public weight release with pinned repository commit and attributed training claims.

Disposition: news_dispatch. Editorial status: ready_for_owner_review. Release authorization: pending.

[Draft article](article.md) · [Evidence records](evidence.json) · [Social preview](card.png) · [Complete submission and draft distribution copy](handoff.json)

## Evidence and open questions

The public repository, version and license declaration were inspected. Compute and benchmark figures are developer-reported&#59; the baseline is estimated rather than a matched experiment. We did not run the model, audit its data or verify the performance claims independently.

- The developer&#39;s initial public release commit is verified, but weights were not downloaded or executed.
- &#56;,800 GPU-hours excludes post-training and upstream model pretraining&#59; the from-scratch comparison is estimated.
- Reported benchmarks and inference measurements are unreplicated&#59; full training datasets and technical methodology have not been established.
- What was the total post-training and experimentation cost&#63;
- How do independently reproduced evaluations compare with the developer&#39;s harness&#63;
- What data, code and methods are available to reproduce the full training process&#63;
- How does quantized inference compare in quality, memory requirements and cost&#63;

## Right of reply

Reports public release artifacts and attributed results&#59; no materially adverse claims about the publisher or competitors.

Status: not_required. Recipients: none.

## Proposed record changes

No record changes proposed.

## Draft distribution copy

manual — Maincode released Matilda Quokka 1, a 40B open-weight model assembled from existing pretrained layers. Its 8,800 GPU-hour base-model figure is promising, but excludes post-training and prior model compute. The distinction matters for independent labs. https://theopenfrontier.org/ledger/matilda-quokka-retrofit-open-weights/

## Decision

Review the cited primary material, declared limitations, conflicts and reply obligations. Record the owner’s decision on this exact revision. A separate owner-authorized release change promotes eligible material and its card into the publication. Investigations and verification leads stay in the queue.
