---
title: Matilda Quokka 1 releases 40B open weights by reusing trained layers
description: Maincode's public model release uses pretrained Qwen layers and reports 8,800 GPU-hours for base-model training. Its estimated compute savings exclude post-training and the cost of the upstream models.
pubDate: '2026-12-17'
section: briefing
author: The Open Frontier editorial desk
reviewedBy: 'Repository owner (PR #36 rev 1, 0cd18fc)'
epistemicNote: The public repository, version and license declaration were inspected. Compute and benchmark figures are developer-reported; the baseline is estimated rather than a matched experiment. We did not run the model, audit its data or verify the performance claims independently.
sources: [EV-200010, EV-200011, EV-200012]
socialImage: /social/og-matilda-quokka-retrofit-open-weights.png
draft: false
publicationStatus: ready_for_owner_review
knownLimitations:
  - The developer's initial public release commit is verified, but weights were not downloaded or executed.
  - 8,800 GPU-hours excludes post-training and upstream model pretraining; the from-scratch comparison is estimated.
  - Reported benchmarks and inference measurements are unreplicated; full training datasets and technical methodology have not been established.
adverseClaims: []
remainingCorrections: []
rightOfReply:
  required: false
  recipients: []
  status: not_required
  note: Reports public release artifacts and attributed results; no materially adverse claims about the publisher or competitors.
---

**verified fact** — On December 17, the public Hugging Face repository for Matilda Quokka 1 recorded its initial release. The pinned commit lists 16 weight shards alongside the tokenizer, configuration, README, LICENSE and NOTICE. The model card describes it as a dense reasoning model with approximately 39 billion parameters. [EV-200010](https://huggingface.co/Maincode/Matilda-Quokka-1-40B/commit/7b1b8040f42f5792c8185c11812ee77bcf156ba6) [EV-200011](https://huggingface.co/Maincode/Matilda-Quokka-1-40B)

**attributed statement** — Maincode says the model joins pretrained layers taken from two 27B Qwen models using a newly fitted linear bridging layer, then trains the joined architecture. Its approach illustrates reusing existing trained parameters rather than paying the full cost of training a new model from random weights. [EV-200011](https://huggingface.co/Maincode/Matilda-Quokka-1-40B) [EV-200012](https://huggingface.co/Maincode/Matilda-Quokka-1-40B/blob/main/NOTICE)

**attributed statement** — The company reports approximately 8,800 AMD MI355X GPU-hours to build the base model from the two already trained models. Its stated 240–580-fold compute saving compares that amount with its estimated scratch-pretraining counterfactual, not an executed matched experiment or a measure of total historical compute. [EV-200011](https://huggingface.co/Maincode/Matilda-Quokka-1-40B)

**attributed statement** — The developer reports a mean score of 88.1 over 24 benchmarks in its own comparison harness. On SWE-bench Verified it reports resolving 71.2 percent of tasks. The reported benchmark results reflect Maincode&#39;s methodology and do not establish superiority across every workload. [EV-200011](https://huggingface.co/Maincode/Matilda-Quokka-1-40B)

**verified fact** — The repository displays an Apache 2.0 license and an attribution notice identifying the two upstream Qwen releases. It makes weights and serving code available&#59; the reviewed artifacts do not establish that all data and training processes are openly reproducible. The release is therefore described here as open-weight rather than fully open-source AI. [EV-200010](https://huggingface.co/Maincode/Matilda-Quokka-1-40B/commit/7b1b8040f42f5792c8185c11812ee77bcf156ba6) [EV-200011](https://huggingface.co/Maincode/Matilda-Quokka-1-40B) [EV-200012](https://huggingface.co/Maincode/Matilda-Quokka-1-40B/blob/main/NOTICE)

**attributed statement** — The model card reports roughly 73 GiB of unquantized weights and around 1.48 times the per-token compute of a 27B source model. It describes extra architecture support for local serving engines and lists quantized versions. Smaller training bills therefore do not necessarily mean smaller inference bills. [EV-200011](https://huggingface.co/Maincode/Matilda-Quokka-1-40B)

**editorial interpretation** — For an independent lab, the case is interesting because reusable weights offer a different route to experimentation than purchasing enough compute to train another large foundation model from scratch. Permissively released assets can lower some development barriers, but hardware, custom serving support, post-training costs and obligations under the upstream licenses still matter. [EV-200010](https://huggingface.co/Maincode/Matilda-Quokka-1-40B/commit/7b1b8040f42f5792c8185c11812ee77bcf156ba6) [EV-200011](https://huggingface.co/Maincode/Matilda-Quokka-1-40B) [EV-200012](https://huggingface.co/Maincode/Matilda-Quokka-1-40B/blob/main/NOTICE)

**editorial interpretation** — This is evidence of a publicly inspectable model release, not proof that the same economics will generalize to other architectures. Future comparisons should account for the cost of producing the upstream models, all post-training, experimentation, inference and independent replication. [EV-200011](https://huggingface.co/Maincode/Matilda-Quokka-1-40B)
