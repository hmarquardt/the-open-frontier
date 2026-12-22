---
title: Mistral 5 releases open weights under a conditional commercial license
description: Mistral’s Nano and Flash previews use a modified MIT license with separate licensing triggers for model-as-a-service businesses and companies above a group revenue threshold, plus defined exclusions.
pubDate: '2026-12-18'
section: briefing
author: The Open Frontier editorial desk
reviewedBy: 'Repository owner (PR #42 rev 1, ab440d8)'
epistemicNote: The two exact-version license files establish their operative terms; model capability and hardware descriptions come from the publisher. Examples of downstream effects are conditional interpretations, not legal advice or independent benchmark results.
sources: [EV-261806, EV-261807, EV-261808]
socialImage: /social/og-mistral-5-open-weight-license-conditions.png
draft: false
publicationStatus: ready_for_owner_review
knownLimitations:
  - The license analysis is limited to the two preview revisions inspected, not legal advice about particular businesses or future releases.
  - Mistral’s announced performance and hardware claims were not reproduced; commercial agreement pricing and terms are not established.
adverseClaims: []
remainingCorrections: []
rightOfReply:
  required: false
  recipients: []
  status: not_required
  note: The dispatch paraphrases public operative license conditions and clearly marks possible downstream interpretations. It makes no allegation of improper conduct or motive.
---

**verified fact** — Mistral announced Mistral 5 Nano and Flash preview models on December 17. Their version-pinned repositories contain the Mistral 5 Ecosystem Open-Weight License. Both files have been examined independently and specify matching use conditions. This is a modified MIT license, not the standard unrestricted MIT license. [EV-261806](https://huggingface.co/mistralai/NemoChonk-Nano-95B-A7B-Preview/blob/9cd610c3f4de49ebdaed5ca745acee74757713d6/LICENSE.md) [EV-261807](https://huggingface.co/mistralai/NemoChonk-Flash-422B-A24B-Preview/blob/9f04c09b0444936bcae65aff4709310582a5650a/LICENSE.md) [EV-261808](https://mistral.ai/news/mistral-5/)

**attributed statement** — Mistral describes Nano as approximately 95 billion total parameters with 7 billion active, and Flash as 422 billion total with 24 billion active. It says the models were developed with NVIDIA and advertises Nano inference on one Hopper GPU. These performance and hardware claims are not independently benchmarked here. [EV-261808](https://mistral.ai/news/mistral-5/)

**verified fact** — The licenses generally permit running, modifying, redistributing and further training the weights or derivatives, subject to attribution and other conditions. Section 2 requires a separate commercial agreement if a licensee or affiliate operates a model-as-a-service business, or if combined group revenue surpasses US&#36;1 billion in any consecutive twelve months. [EV-261806](https://huggingface.co/mistralai/NemoChonk-Nano-95B-A7B-Preview/blob/9cd610c3f4de49ebdaed5ca745acee74757713d6/LICENSE.md) [EV-261807](https://huggingface.co/mistralai/NemoChonk-Flash-422B-A24B-Preview/blob/9f04c09b0444936bcae65aff4709310582a5650a/LICENSE.md)

**verified fact** — The definition of model-as-a-service centers on third parties being given access to inference or post-training with meaningful control. It excludes products where the model is embedded only within particular features or harnesses, and merely forwarding requests to a model hosted by another provider. [EV-261806](https://huggingface.co/mistralai/NemoChonk-Nano-95B-A7B-Preview/blob/9cd610c3f4de49ebdaed5ca745acee74757713d6/LICENSE.md) [EV-261807](https://huggingface.co/mistralai/NemoChonk-Flash-422B-A24B-Preview/blob/9f04c09b0444936bcae65aff4709310582a5650a/LICENSE.md)

**verified fact** — Section 3 exempts temporary internal evaluation or benchmarking without third-party access and use through Mistral’s own products. The commercial triggers are alternative conditions&#59; there is no stated revenue floor for the model-as-a-service trigger. [EV-261806](https://huggingface.co/mistralai/NemoChonk-Nano-95B-A7B-Preview/blob/9cd610c3f4de49ebdaed5ca745acee74757713d6/LICENSE.md) [EV-261807](https://huggingface.co/mistralai/NemoChonk-Flash-422B-A24B-Preview/blob/9f04c09b0444936bcae65aff4709310582a5650a/LICENSE.md)

**editorial interpretation** — A small developer adding model capabilities to a specific end-user tool may therefore have different licensing obligations from a startup offering general inference or fine-tuning endpoints. The latter cannot assume the billion-dollar threshold protects it&#59; the hosted model-service condition applies separately. Borderline use cases require interpretation of the exact contract. [EV-261806](https://huggingface.co/mistralai/NemoChonk-Nano-95B-A7B-Preview/blob/9cd610c3f4de49ebdaed5ca745acee74757713d6/LICENSE.md) [EV-261807](https://huggingface.co/mistralai/NemoChonk-Flash-422B-A24B-Preview/blob/9f04c09b0444936bcae65aff4709310582a5650a/LICENSE.md)

**editorial interpretation** — The release improves access to downloadable models, but technical availability, permission to redistribute weights and the right to run a competing inference business are distinct. Developers choosing a base model for a service should assess license compatibility and hardware expenditure, not merely the active parameter count or benchmark score. [EV-261806](https://huggingface.co/mistralai/NemoChonk-Nano-95B-A7B-Preview/blob/9cd610c3f4de49ebdaed5ca745acee74757713d6/LICENSE.md) [EV-261807](https://huggingface.co/mistralai/NemoChonk-Flash-422B-A24B-Preview/blob/9f04c09b0444936bcae65aff4709310582a5650a/LICENSE.md) [EV-261808](https://mistral.ai/news/mistral-5/)
