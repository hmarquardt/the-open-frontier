# Owner review

River-1-Base releases 2.66T open weights under a custom license revised twice

Revision 1 · Initial dispatch on the River-1-Base release, model card and three same-day license versions.

Disposition: news_dispatch. Editorial status: ready_for_owner_review. Release authorization: pending.

[Draft article](article.md) · [Evidence records](evidence.json) · [Social preview](card.png) · [Complete submission and draft distribution copy](handoff.json)

## Evidence and open questions

Architecture, hardware and benchmark figures are attributed to River AI&#39;s post and model card&#59; we verified repository structure, file counts and license history directly from Hugging Face. We did not run the model or reproduce any benchmark, and license analysis is not legal advice.

- We did not download or run the weights or reproduce any training, cost or benchmark claim&#59; all performance and training-cost figures are River AI&#39;s own.
- River&#39;s multi-trillion-parameter model requires substantial multi-GPU memory&#59; the model card gives serving estimates, not a tested minimum hardware specification for every deployment.
- The license changed three times on December 31&#59; copies obtained during the brief second-license window may carry different terms.
- This is a license summary, not legal advice&#59; we did not obtain an outside legal opinion on OSI status or enforceability.
- The model is a base checkpoint, not an instruction-tuned chat model, and no independent post-training or evaluation was reviewed.
- Will independent evaluators reproduce the reported SWE-bench, MATH, GPQA, long-context and private-set results&#63;
- Which license text governs a copy downloaded during the December 31 17:29-22:41 UTC interval, and how will River treat derivatives made under the earlier text&#63;
- Will River publish the promised downstream post-trained models or additional technical detail on the training run and cost estimate&#63;
- How will the naming and acceptable-use conditions be applied to models trained on River outputs rather than directly on the weights&#63;
- What practical serving throughput and memory use result from running the current model on available GPU clusters&#63;

## Right of reply

Reports River AI&#39;s own release post, model card and license history&#59; no adverse factual allegation beyond the documents is adopted.

Status: not_required. Recipients: none.

## Proposed record changes

No record changes proposed.

## Draft distribution copy

x — River-1-Base shipped 2.66T open weights and a 1M-token context, but its custom license changed three times on launch day. Our dispatch separates verified artifacts from River&#39;s own performance and cost claims. https:&#47;&#47;theopenfrontier.org&#47;ledger&#47;river-1-base-open-weights&#47;&#63;utm&#95;source&#61;x&#38;utm&#95;medium&#61;social&#38;utm&#95;campaign&#61;jan02&#95;editorial https://theopenfrontier.org/ledger/river-1-base-open-weights/

## Decision

Review the cited primary material, declared limitations, conflicts and reply obligations. Record the owner’s decision on this exact revision. A separate owner-authorized release change promotes eligible material and its card into the publication. Investigations and verification leads stay in the queue.
