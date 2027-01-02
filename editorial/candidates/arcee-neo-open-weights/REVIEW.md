# Owner review

Arcee releases 426B and 206B Neo base weights under OpenMDW after withholding admission

Revision 1 · Initial dispatch on Arcee&#39;s January 1 Neo base-model releases, OpenMDW license and CTO withholding statement.

Disposition: news_dispatch. Editorial status: ready_for_owner_review. Release authorization: pending.

[Draft article](article.md) · [Evidence records](evidence.json) · [Social preview](card.png) · [Complete submission and draft distribution copy](handoff.json)

## Evidence and open questions

Architecture, training and benchmark figures are Arcee&#39;s own statements and model cards&#59; repository availability and the OpenMDW-1.1 text were checked directly. The CTO statement documents the company&#39;s admitted withholding and audit commitment, not an independent verification of the incidents.

- We did not download or run the weights or reproduce any Arcee training or benchmark claim&#59; the technical report was still forthcoming.
- The model cards give tested hardware and download sizes, not a minimum deployment specification for every configuration.
- The CTO statement describes two &#39;model privacy incidents&#39; without detail&#59; we did not independently investigate them or verify the audit results.
- The OpenMDW-1.1 summary is a reading of the license, not legal advice.
- Arcee is the source of the architecture, token-count, hardware and benchmark descriptions&#59; independent evaluations were not located.
- What exactly were the two &#39;model privacy incidents&#39; Arcee&#39;s CTO referred to, and what did the promised audit of private Hugging Face repositories find&#63;
- Will the upcoming technical report substantiate the training-token, hardware and benchmark claims, and will independent evaluators reproduce them&#63;
- When will Arcee release post-trained Neo models, and will they carry the same license&#63;
- How do Neo-Flash-Base and Neo-Lite-Base perform on third-party benchmarks outside Arcee&#39;s internal suite&#63;
- What practical throughput and memory use result from serving the 512K-context models on available multi-GPU configurations&#63;

## Right of reply

Reports Arcee&#39;s own release, model cards, license and CTO statement&#59; no adverse factual allegation beyond the company&#39;s public acknowledgment is adopted.

Status: not_required. Recipients: none.

## Proposed record changes

No record changes proposed.

## Draft distribution copy

x — Arcee released 426B Neo-Flash-Base and 206B Neo-Lite-Base under OpenMDW-1.1 on Jan. 1—and its CTO apologized for withholding them, citing two &#39;model privacy incidents&#39; and promising an audit. We separate specs, claims and the license. https:&#47;&#47;theopenfrontier.org&#47;ledger&#47;arcee-neo-open-weights&#47;&#63;utm&#95;source&#61;x&#38;utm&#95;medium&#61;social&#38;utm&#95;campaign&#61;jan02&#95;editorial https://theopenfrontier.org/ledger/arcee-neo-open-weights/

## Decision

Review the cited primary material, declared limitations, conflicts and reply obligations. Record the owner’s decision on this exact revision. A separate owner-authorized release change promotes eligible material and its card into the publication. Investigations and verification leads stay in the queue.
