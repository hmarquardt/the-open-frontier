---
title: Arcee releases 426B and 206B Neo base weights under OpenMDW after withholding admission
description: Arcee AI released Neo-Flash-Base (426B) and Neo-Lite-Base (206B) as open-weight base models under OpenMDW-1.1 on January 1, 2027. Its CTO apologized for withholding the weights and said Arcee identified two 'model privacy incidents' and will audit private Hugging Face repositories.
pubDate: '2027-01-02'
section: briefing
author: The Open Frontier editorial desk
reviewedBy: 'Repository owner (PR #91 rev 1, 8464e90)'
epistemicNote: Architecture, training and benchmark figures are Arcee's own statements and model cards; repository availability and the OpenMDW-1.1 text were checked directly. The CTO statement documents the company's admitted withholding and audit commitment, not an independent verification of the incidents.
sources: [EV-971201, EV-971202, EV-971203, EV-971204, EV-971205, EV-971206]
socialImage: /social/og-arcee-neo-open-weights.png
draft: false
publicationStatus: ready_for_owner_review
knownLimitations:
  - We did not download or run the weights or reproduce any Arcee training or benchmark claim; the technical report was still forthcoming.
  - The model cards give tested hardware and download sizes, not a minimum deployment specification for every configuration.
  - The CTO statement describes two 'model privacy incidents' without detail; we did not independently investigate them or verify the audit results.
  - The OpenMDW-1.1 summary is a reading of the license, not legal advice.
  - Arcee is the source of the architecture, token-count, hardware and benchmark descriptions; independent evaluations were not located.
adverseClaims: []
remainingCorrections: []
rightOfReply:
  required: false
  recipients: []
  status: not_required
  note: Reports Arcee's own release, model cards, license and CTO statement; no adverse factual allegation beyond the company's public acknowledgment is adopted.
---

**verified fact** — Arcee AI released two pretrained base models on January 1, 2027: Neo-Flash-Base, a 426-billion-parameter looped sparse mixture-of-experts model, and Neo-Lite-Base, a 206-billion-parameter sparse mixture-of-experts model. Both are available on Hugging Face with 512K-token context windows under the OpenMDW-1.1 license. [EV-971201](https://arcee.ai/blog/introducing-neo-flash-base-and-neo-lite-base) [EV-971202](https://huggingface.co/arcee-ai/Neo-Flash-Base) [EV-971203](https://huggingface.co/arcee-ai/Neo-Lite-Base) [EV-971204](https://openmdw.ai/license/1-1)

**verified fact** — Arcee&#39;s model cards say Neo-Flash-Base has 48 transformer layers, with its middle 24 layers repeated three times to give an effective depth of 96&#59; 576 routed experts and one shared expert per MoE layer&#59; four active routed experts per token&#59; and 7.04B active parameters in a single pass, or 13.19B weight activations per token counting the looping passes. Neo-Lite-Base has 40 layers, 512 routed experts plus one shared expert, four active routed experts and 4.07B active parameters per token. [EV-971202](https://huggingface.co/arcee-ai/Neo-Flash-Base) [EV-971203](https://huggingface.co/arcee-ai/Neo-Lite-Base)

**attributed statement** — Arcee reports training Neo-Flash-Base on 18 trillion tokens in under 19 days across 2,016 NVIDIA GB300 GPUs and Neo-Lite-Base on 65 trillion tokens, which it calls the largest publicly reported training budget for an open-weight language model. It says Neo-Flash was pretrained at 64K context, followed by 3T tokens of mid-training at 512K, and that code was about 40&#37; of pretraining tokens. These training claims are Arcee&#39;s own, and a detailed technical report was not yet published. [EV-971201](https://arcee.ai/blog/introducing-neo-flash-base-and-neo-lite-base) [EV-971202](https://huggingface.co/arcee-ai/Neo-Flash-Base) [EV-971203](https://huggingface.co/arcee-ai/Neo-Lite-Base)

**verified fact** — The repositories are public and ungated. Neo-Flash-Base&#39;s model card lists an approximately 852 GB BF16 download and 340 GB prepacked EP4 download&#59; Neo-Lite-Base lists about 413 GB BF16 and 215 GB prepacked EP4. Arcee says it tested the loading configurations on four NVIDIA GB300 GPUs and provides vLLM commands with expert parallelism, so neither model is a consumer-GPU or laptop deployment. [EV-971202](https://huggingface.co/arcee-ai/Neo-Flash-Base) [EV-971203](https://huggingface.co/arcee-ai/Neo-Lite-Base) [EV-971206](https://huggingface.co/arcee-ai/Neo-Flash-Base/tree/main)

**verified fact** — Both model cards describe the releases as base models for text completion and fine-tuning rather than instruction-tuned chat models. Arcee says post-trained Neo models are coming soon. Developers can fine-tune or post-train the base weights now, but a raw checkpoint requires their own training and evaluation work before it behaves as a chat or agent product. [EV-971201](https://arcee.ai/blog/introducing-neo-flash-base-and-neo-lite-base) [EV-971202](https://huggingface.co/arcee-ai/Neo-Flash-Base) [EV-971203](https://huggingface.co/arcee-ai/Neo-Lite-Base)

**verified fact** — OpenMDW-1.1 grants permission free of charge to use, reproduce, modify and distribute the model materials under copyright, patent, database and trade-secret rights, subject to retaining the license and notices on redistribution. It does not restrict use, modification or sharing of outputs. If a licensee files or maintains a patent or copyright suit alleging the model materials infringe, its rights terminate unless the suit is a response to a corresponding prior suit. [EV-971204](https://openmdw.ai/license/1-1)

**attributed statement** — Arcee&#39;s blog reports its own evaluations: Neo-Flash-Base achieved a lower code loss on Uncheatable Eval than earlier Arcee models, a 5.16-point improvement over Trinity Large on Arcee&#39;s code benchmark suite using about 24&#37; less estimated training compute, and gains from layer looping across its internal scaling ladder. The comparisons are vendor-run and use Arcee&#39;s own test suite&#59; we did not independently reproduce them, and the full technical report is still forthcoming. [EV-971201](https://arcee.ai/blog/introducing-neo-flash-base-and-neo-lite-base) [EV-971202](https://huggingface.co/arcee-ai/Neo-Flash-Base)

**attributed statement** — In the same January 1 announcement, Arcee CTO Lucas Atkins apologized for withholding the Neo weights and said the company had identified two separate &#39;model privacy incidents&#39;, including that it trained 206B and 426B parameter base models without sharing them publicly. He said Arcee would audit all of its private Hugging Face repositories and publicly disclose any additional findings, and would increase investment in headcount and compute. The company did not describe the second incident or explain what it meant by &#39;model privacy incidents&#39; in the cited materials. [EV-971205](https://x.com/arcee_ai/status/2139048862539010536)

**editorial interpretation** — The CTO&#39;s apology and audit commitment are the company&#39;s own statements. We did not independently verify the nature or scope of the two incidents, whether any models remained private, or what the audit will cover&#59; the statement itself is a public acknowledgment by the company, not a regulatory finding. [EV-971205](https://x.com/arcee_ai/status/2139048862539010536)

**editorial interpretation** — The license and model cards support calling these &#39;open-weight&#39; releases under a custom open-model license. OpenMDW-1.1 is broader than a use-restricted companion license and places no restriction on outputs, but it retains notice obligations and a patent&#47;copyright-litigation termination clause&#59; developers should read the actual license file in their downloaded repository rather than relying on the shorthand &#39;open source&#39;. [EV-971202](https://huggingface.co/arcee-ai/Neo-Flash-Base) [EV-971203](https://huggingface.co/arcee-ai/Neo-Lite-Base) [EV-971204](https://openmdw.ai/license/1-1)

**editorial interpretation** — For independent developers, the release is notable less for local inference than as a pair of large, commercially usable base checkpoints for teams with multi-GPU infrastructure. The 426B Flash model offers a looped architecture with a 512K context, while the 206B Lite model has a larger reported training-token budget&#59; both remain raw text-completion models requiring post-training. The audit promise is a governance item to watch for follow-up disclosures. [EV-971201](https://arcee.ai/blog/introducing-neo-flash-base-and-neo-lite-base) [EV-971202](https://huggingface.co/arcee-ai/Neo-Flash-Base) [EV-971203](https://huggingface.co/arcee-ai/Neo-Lite-Base) [EV-971205](https://x.com/arcee_ai/status/2139048862539010536)
