---
title: River-1-Base releases 2.66T open weights under a custom license revised twice
description: River AI released River-1-Base, a 2.66T-parameter, 52.8B-active base model with a native 1M-token context, on December 31. Its Hugging Face license changed three times in one day, ending with a custom Apache-style open-model license that adds a River naming condition and acceptable-use rules.
pubDate: 2027-01-02
section: briefing
author: The Open Frontier editorial desk
epistemicNote: Architecture, hardware and benchmark figures are attributed to River AI's post and model card; we verified repository structure, file counts and license history directly from Hugging Face. We did not run the model or reproduce any benchmark, and license analysis is not legal advice.
sources:
  - EV-970301
  - EV-970302
  - EV-970303
  - EV-970304
  - EV-970305
  - EV-970306
socialImage: /social/og-river-1-base-open-weights.png
draft: true
publicationStatus: ready_for_owner_review
knownLimitations:
  - We did not download or run the weights or reproduce any training, cost or benchmark claim; all performance and training-cost figures are River AI's own.
  - River's multi-trillion-parameter model requires substantial multi-GPU memory; the model card gives serving estimates, not a tested minimum hardware specification for every deployment.
  - The license changed three times on December 31; copies obtained during the brief second-license window may carry different terms.
  - This is a license summary, not legal advice; we did not obtain an outside legal opinion on OSI status or enforceability.
  - The model is a base checkpoint, not an instruction-tuned chat model, and no independent post-training or evaluation was reviewed.
adverseClaims: []
remainingCorrections: []
rightOfReply:
  required: false
  recipients: []
  status: not_required
  note: Reports River AI's own release post, model card and license history; no adverse factual allegation beyond the documents is adopted.
---

**attributed statement** — River AI published River-1-Base on Hugging Face on December 31, 2026. The company describes it as a 2.66-trillion-parameter mixture-of-experts base model with 52.8 billion active parameters per token and a native 1,048,576-token context, trained on 15.42 trillion tokens. Those architectural and training figures are company-reported specifications, not independent measurements. [EV-970301](https://river.ai/river-1-base) [EV-970302](https://huggingface.co/riverai-org/River-1-Base/blob/89ec1a28776df17cd27a4289a83b4ff00e93e298/README.md)

**verified fact** — The public repository contains 254 safetensors shards totaling about 5.32 TB in BF16, along with tokenizer, configuration and reference code, and is ungated. The model card warns that River-1-Base is a pretrained base checkpoint, not an instruction-tuned or chat model, and tells users to use raw document or code-completion prompts with explicit BOS token ID 128000. [EV-970302](https://huggingface.co/riverai-org/River-1-Base/blob/89ec1a28776df17cd27a4289a83b4ff00e93e298/README.md) [EV-970306](https://huggingface.co/riverai-org/River-1-Base/commits/main)

**verified fact** — River&#39;s model card says the full checkpoint is stored in BF16 with selected FP32 components and that serving requires distributing the routed experts across GPUs. Its serving notes estimate roughly 1.88 TB of GPU memory when weights are packed in NVFP4&#47;MXFP8 across 16-way expert parallelism, plus about 469 GB of host DRAM for the two Engram tables. It warns that device&#95;map&#61;&#39;auto&#39; alone is not sufficient for the full 2.66T model. [EV-970302](https://huggingface.co/riverai-org/River-1-Base/blob/89ec1a28776df17cd27a4289a83b4ff00e93e298/README.md)

**attributed statement** — River reports that a four-person team trained the model in about 60 days on 2,304 NVIDIA GB300 GPUs for roughly 1.38 million GPU-hours, at an illustrative &#36;5.45-per-hour market rate yielding about &#36;7.5 million, with 57.3&#37; BF16-equivalent model-FLOP utilization and 97.7&#37; median rolling 24-hour goodput. River says the estimate excludes many real costs and is not an audited invoice&#59; no independent reproduction was located. [EV-970301](https://river.ai/river-1-base)

**attributed statement** — River&#39;s own benchmark comparisons, including reported SWE-bench Verified Func, MATH, GPQA Diamond, MMLU-Pro, HumanEval&#43; and long-context results and a private post-cutoff evaluation set, were run by River against selected base models. River also disclosed trade-offs on SimpleQA, TriviaQA and non-English recall and said 25.5&#37; of SwiGLU units in the first 20 layers remained dormant. We did not independently reproduce any result. [EV-970301](https://river.ai/river-1-base)

**verified fact** — The license changed three times on release day. The first commit at 12:30 UTC carried the short River-1 Permissive Model License, which allowed commercial use, fine-tuning, distillation and redistribution but required &#39;River&#39; in the name of any publicly distributed or hosted derivative model. [EV-970304](https://huggingface.co/riverai-org/River-1-Base/blob/5cda25dec1406aad29c73dbe2c087a0ec05225ba/LICENSE) [EV-970306](https://huggingface.co/riverai-org/River-1-Base/commits/main)

**verified fact** — At 17:29 UTC River replaced that license with the River-1 Open Model License Agreement, a Llama-style agreement. It required &#39;River-1&#39; at the beginning of any AI model trained, fine-tuned or otherwise improved using the materials or their outputs, did not limit that naming condition to publicly released models, allowed River to terminate for any breach, and required deletion of materials after termination. That text governed downloads made during that window and was itself replaced about five hours later. [EV-970305](https://huggingface.co/riverai-org/River-1-Base/blob/ddbd2d063c14c2d8f905eba3088f02e3214776cc/LICENSE) [EV-970306](https://huggingface.co/riverai-org/River-1-Base/commits/main)

**verified fact** — At 22:41 UTC River published the current River Open Model License Agreement. It uses Apache-style copyright and patent grants, permits reproduction, modification, distribution and sublicensing with notice, attribution and change-marking conditions, and does not impose restrictions on outputs generated by the model alone. Section 10 requires any AI model that is externally released, published or distributed after being created, trained, fine-tuned or otherwise improved using the Work or Derivative Works to include &#39;River&#39; in its name. Section 11 incorporates an acceptable-use policy. [EV-970303](https://huggingface.co/riverai-org/River-1-Base/blob/89ec1a28776df17cd27a4289a83b4ff00e93e298/LICENSE) [EV-970306](https://huggingface.co/riverai-org/River-1-Base/commits/main)

**editorial interpretation** — The current naming condition is narrower than the second license: it applies to models externally released, published or distributed, not expressly to purely internal models, and it requires &#39;River&#39; rather than &#39;River-1&#39; at the start. The current text retains termination language for patent litigation and adds acceptable-use restrictions&#59; it is a custom open-model license, not an OSI-approved open-source license, and commercial users must review those conditions rather than treat &#39;open weights&#39; as unconditional permission. [EV-970303](https://huggingface.co/riverai-org/River-1-Base/blob/89ec1a28776df17cd27a4289a83b4ff00e93e298/LICENSE) [EV-970305](https://huggingface.co/riverai-org/River-1-Base/blob/ddbd2d063c14c2d8f905eba3088f02e3214776cc/LICENSE)

**editorial interpretation** — The current license permits commercial use, modification, fine-tuning, distillation and redistribution subject to notice, naming and acceptable-use terms&#59; River&#39;s release post describes it as allowing unrestricted commercial use, research, fine-tuning, reinforcement learning and distillation by organizations of any size while requiring distributed derivatives to carry &#39;River&#39; in the name. [EV-970301](https://river.ai/river-1-base) [EV-970303](https://huggingface.co/riverai-org/River-1-Base/blob/89ec1a28776df17cd27a4289a83b4ff00e93e298/LICENSE)

**editorial interpretation** — The text does not explicitly offer patent peace beyond its patent grant, and the acceptable-use policy bars illegal and harmful uses, unauthorized actions, privacy violations, non-consensual likeness or sexual content, and safeguard circumvention. [EV-970301](https://river.ai/river-1-base) [EV-970303](https://huggingface.co/riverai-org/River-1-Base/blob/89ec1a28776df17cd27a4289a83b4ff00e93e298/LICENSE)

**editorial interpretation** — The release is significant because the full weights are immediately downloadable and the license changed from a restrictive, terminable form to a broadly permissive Apache-style form with a branding condition and acceptable-use policy in a single day. Developers who downloaded the checkpoint during the 17:29-22:41 UTC window should check which license text accompanied their copy, because the repository history shows materially different terms applying to the same weights. [EV-970303](https://huggingface.co/riverai-org/River-1-Base/blob/89ec1a28776df17cd27a4289a83b4ff00e93e298/LICENSE) [EV-970304](https://huggingface.co/riverai-org/River-1-Base/blob/5cda25dec1406aad29c73dbe2c087a0ec05225ba/LICENSE) [EV-970305](https://huggingface.co/riverai-org/River-1-Base/blob/ddbd2d063c14c2d8f905eba3088f02e3214776cc/LICENSE) [EV-970306](https://huggingface.co/riverai-org/River-1-Base/commits/main)

**editorial interpretation** — For independent developers, the model is not a drop-in laptop or small-server deployment: the full BF16 checkpoint is about 5.32 TB and the model card&#39;s packed serving estimate is still about 1.88 TB of GPU memory plus host DRAM. The release is better suited to teams with multi-GPU or multi-node capacity that intend to fine-tune or specialize a base model, and those teams should preserve the applicable license file and plan for the naming condition on any distributed derivative. [EV-970302](https://huggingface.co/riverai-org/River-1-Base/blob/89ec1a28776df17cd27a4289a83b4ff00e93e298/README.md) [EV-970303](https://huggingface.co/riverai-org/River-1-Base/blob/89ec1a28776df17cd27a4289a83b4ff00e93e298/LICENSE) [EV-970305](https://huggingface.co/riverai-org/River-1-Base/blob/ddbd2d063c14c2d8f905eba3088f02e3214776cc/LICENSE)

**editorial interpretation** — No independent evaluation, reproduction of the training hardware or cost claims, or external legal review of the license was located in the sources reviewed. The benchmark numbers and the four-person, 60-day and &#36;7.5 million figures should be treated as River&#39;s stated claims, not as established results. [EV-970301](https://river.ai/river-1-base) [EV-970302](https://huggingface.co/riverai-org/River-1-Base/blob/89ec1a28776df17cd27a4289a83b4ff00e93e298/README.md)
