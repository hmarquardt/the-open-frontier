---
title: Perplexity releases downloadable Hydra research model and agent harness
description: Hydra 1 Flash pairs MIT-licensed model weights with an Apache-licensed research harness. Its 321-billion-parameter architecture makes the distinction between legal access and affordable self-hosting important.
pubDate: '2026-12-18'
section: briefing
author: The Open Frontier editorial desk
reviewedBy: 'Repository owner (PR #40 rev 1, b00af4e)'
epistemicNote: The public release repositories and versioned artifacts establish availability and declared license terms. Training expenditure and evaluation performance are attributed to Perplexity’s technical report; no local inference or benchmark reproduction was performed.
sources: [EV-261809, EV-261810, EV-261811, EV-261812]
socialImage: /social/og-perplexity-hydra-open-weight-research-agents.png
draft: false
publicationStatus: ready_for_owner_review
knownLimitations:
  - No weights were downloaded or executed and no benchmark was independently reproduced; published results and GPU use are attributed to Perplexity.
  - The repository size is a file-listing value, not measured runtime VRAM. Local hardware and cost will depend on quantization, inference engine and workload.
  - The report PDF has a document-specific permalink; the model and harness repository revisions are pinned.
adverseClaims: []
remainingCorrections: []
rightOfReply:
  required: false
  recipients: []
  status: not_required
  note: No adverse claim is made about the publisher or competitors. Reported results are attributed, and the article distinguishes license access from deployment economics.
---

**verified fact** — On December 16, the public Hydra 1 Flash release commit added model weights, documentation and an MIT license. The companion research harness is publicly available under Apache 2.0. The model repository is not merely an API listing: the pinned tree contains download artifacts. [EV-261809](https://huggingface.co/perplexity-ai/hydra-1-flash/commit/09377a56dce44570986d58af58847e72b4a653cc) [EV-261810](https://huggingface.co/perplexity-ai/hydra-1-flash) [EV-261812](https://github.com/perplexityai/hydra)

**attributed statement** — Perplexity describes Hydra as a 321-billion-parameter mixture-of-experts model derived from GLM-5.3-Flash, with a post-training process tailored to research. Agents use a common policy, browse and exchange findings asynchronously&#59; the coordinator completes the deliverable. [EV-261810](https://huggingface.co/perplexity-ai/hydra-1-flash) [EV-261811](https://r2cdn.perplexity.ai/research/perplexity-hydra-1.pdf)

**attributed statement** — The technical report says the training run used roughly 1,000 NVIDIA GB300 GPUs over five days. Figure 2 reports that at high reasoning effort, raising the team size from one to four agents increased WANDR average reward from 65.5 to 80.6 percent and reduced modeled duration from 97 to 69.3 minutes. These are reported benchmark figures, not an observed runtime from our own tests. [EV-261811](https://r2cdn.perplexity.ai/research/perplexity-hydra-1.pdf)

**attributed statement** — The report describes favorable evaluations by Vals AI on private research and finance tasks outside the original training domain. We have not audited those independent results against the underlying evaluation records or replicated the reported scores. [EV-261811](https://r2cdn.perplexity.ai/research/perplexity-hydra-1.pdf)

**verified fact** — The pinned model tree lists approximately 328 GB of repository files, including dozens of weight shards. The model card explains serving its quantized weights with compatible inference engines. The code README documents a command-line harness and cautions that hosted API calls may incur charges. [EV-261810](https://huggingface.co/perplexity-ai/hydra-1-flash) [EV-261812](https://github.com/perplexityai/hydra)

**editorial interpretation** — Permissive licenses make this architecture available for experimentation beyond a single proprietary interface. That does not make a 321B model practical on an ordinary workstation: inactive experts still contribute to storage, and hardware, memory, context and tool costs all affect deployment. A reusable harness and alternative inference backend are distinct from inexpensive execution of these particular weights. [EV-261809](https://huggingface.co/perplexity-ai/hydra-1-flash/commit/09377a56dce44570986d58af58847e72b4a653cc) [EV-261810](https://huggingface.co/perplexity-ai/hydra-1-flash) [EV-261812](https://github.com/perplexityai/hydra)

**editorial interpretation** — For independent researchers the key opportunity is to test which research gains derive from trained coordination rather than merely running more copies of a model. Replication should compare team sizes at equal token, tool and latency budgets using tasks not employed in training, and should report end-to-end inference expense as well as answer quality. [EV-261811](https://r2cdn.perplexity.ai/research/perplexity-hydra-1.pdf)
