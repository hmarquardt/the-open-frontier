---
title: OpenBMB releases MiniCPM-o 5.5 open weights and claims M4 iPad run
description: OpenBMB released a 35B-A3B full-duplex omni-modal model under Apache 2.0 with BF16, GGUF and other quantized weights. Official claims of a 7.58 GiB, 0.88 s M4 iPad demo are vendor-run and not yet independently reproduced.
pubDate: '2026-12-30'
section: briefing
author: The Open Frontier editorial desk
reviewedBy: 'Repository owner (PR #69 rev 1, dbcc553)'
epistemicNote: The model card, version-pinned repositories, GitHub release commit and inference code establish availability, license, architecture and file sizes. Benchmark scores, memory and latency figures are OpenBMB’s own claims; we did not download or execute the model. The distinction between the public weights and the iPad demonstration is based on the project’s public scripts and documentation as retrieved.
sources:
  [EV-732602, EV-732600, EV-732601, EV-732603, EV-732604, EV-732605, EV-732606, EV-732607]
socialImage: /social/og-openbmb-minicpm-o-5-5-open-weights-2026.png
draft: false
publicationStatus: ready_for_owner_review
knownLimitations:
  - We did not download weights, run inference or reproduce any benchmark; architecture, file sizes and licenses come from the public repositories and metadata.
  - Memory and latency figures (42.4 → 7.58 GiB and 2.28 → 0.88 s on M4 iPad) are OpenBMB claims; the dedicated LES 2.0 technical report page says “Coming soon.”
  - The public iOS README and install scripts show local developer paths and custom quantized/CoreML artifacts; no independent iPad reproduction was located.
  - Official benchmark tables are embedded as images; scores are quoted from the model card text and were not independently audited.
  - The model repository metadata shows creation on December 28, 2026, while the public open-source release commit, README and video are dated December 29; secondary coverage dated December 30 is not the release date.
  - Download figures and likes change; we did not assess downstream commercial use or training-data provenance.
adverseClaims: []
remainingCorrections: []
rightOfReply:
  required: false
  recipients: []
  status: not_required
  note: Reports a primary document or public statement and labels interpretation; no materially adverse factual allegations about an identifiable third party are adopted.
---

**verified fact** — OpenBMB opened MiniCPM-o 5.5 on December 29, 2026: the release pull request was merged at 15:15 UTC, the README dated the open-source release December 29, and weights and deployment guides appeared on Hugging Face, ModelScope, GitHub and the project’s December 29 YouTube demo. Some secondary coverage is dated December 30. [EV-732602](https://github.com/OpenBMB/MiniCPM-o/pull/1182) [EV-732600](https://huggingface.co/openbmb/MiniCPM-o-5_5) [EV-732601](https://huggingface.co/openbmb/MiniCPM-o-5_5-gguf)

**verified fact** — The BF16 repository’s safetensors metadata lists 35,944,829,138 parameters &#40;marketed as a 35B-A3B mixture-of-experts model&#41;, with 256 routed experts and 8 experts per token in the configuration. The weights and code are licensed under Apache 2.0&#59; the llama.cpp-omni engine is MIT-licensed. [EV-732600](https://huggingface.co/openbmb/MiniCPM-o-5_5) [EV-732603](https://github.com/OpenBMB/llama.cpp-omni)

**verified fact** — Official public repositories provide BF16 weights &#40;about 71.9 GB total&#41; and GGUF, GPTQ, AWQ, INT4 and VL-only DSpark variants. The GGUF repository’s LLM files include Q4&#95;K&#95;M at about 21.2 GB, Q8&#95;0 at about 36.9 GB, mix&#95;q3gud&#95;im at about 15.5 GB and a split BF16 set at about 69.4 GB, plus audio, vision, TTS and token2wav modules&#59; LCO streaming variants are also present. [EV-732601](https://huggingface.co/openbmb/MiniCPM-o-5_5-gguf) [EV-732600](https://huggingface.co/openbmb/MiniCPM-o-5_5)

**attributed statement** — OpenBMB describes MiniCPM-o 5.5 as a native full-duplex omni-modal agent model with OmniAgent-Flow tool calling, DuFlex interaction controls and parallel foreground&#47;background agent execution through CPM-o Desktop with Codex and Claude Code. The model card reports scores of 76.6 on Omni-StreamingEval, 86.4 on FDB v1.5 and 60.0 on FDB v3, calling it sub-100B state of the art&#59; these are vendor-reported figures. [EV-732600](https://huggingface.co/openbmb/MiniCPM-o-5_5)

**attributed statement** — OpenBMB says Lookahead Expert Scheduling 2.0 reduces memory footprint from 42.4 GiB to 7.58 GiB &#40;82&#37;&#41; and P95 frame-level decision latency from 2.28 seconds to 0.88 seconds, enabling real-time local full-duplex interaction on an M4 iPad. The claim appears in the model card, the llama.cpp-omni README and the release video description&#59; the dedicated LES 2.0 technical report page still says &#8220;Coming soon.&#8221; [EV-732600](https://huggingface.co/openbmb/MiniCPM-o-5_5) [EV-732603](https://github.com/OpenBMB/llama.cpp-omni) [EV-732604](https://github.com/OpenBMB/llama.cpp-omni/blob/de250a94fbeb31711891e702b12963002bf676a7/docs/les/lookahead-expert-scheduling-2.0.md)

**verified fact** — OpenBMB’s public deployment guide for llama.cpp-omni on Apple Silicon Macs says it was tested on an M5 Mac with 32 GB, recommends at least 32 GB RAM, lists Q4&#95;K&#95;M weights at about 20 GB and requires at least 35 GB of disk with one engine instance at a time. [EV-732606](https://github.com/OpenBMB/llama.cpp-omni/blob/de250a94fbeb31711891e702b12963002bf676a7/docs/SKILL.md)

**verified fact** — The public iPad path is not turnkey. The iOS install-o5.sh script copies custom LES quantized weights, CoreML vision and audio models, fixtures and reference audio from local developer paths, using filenames such as MiniCPM-o-5-Q3mix-p192-LES.gguf not listed among the released Hugging Face GGUF files. The iOS README describes a phone-layout app whose current stage is vision and text models running for real, says other services are stubs and that iPad and macOS layouts come later, while the repository also contains duplex code. [EV-732605](https://github.com/OpenBMB/llama.cpp-omni/blob/de250a94fbeb31711891e702b12963002bf676a7/app/ios/scripts/install-o5.sh) [EV-732607](https://github.com/OpenBMB/llama.cpp-omni/blob/de250a94fbeb31711891e702b12963002bf676a7/app/ios/README.md)

**editorial interpretation** — The release is a genuine open-weight release: Apache-2.0 terms and downloadable BF16 and quantized weights make local experimentation and redistribution legally straightforward. But storage and memory remain substantial: even the smallest official LLM GGUF is about 15.5 GB plus separate audio, vision and TTS modules, Q4&#95;K&#95;M is about 21.2 GB, and the public Mac guide recommends 32 GB RAM. The 7.58 GiB M4 iPad result depends on LES 2.0 and custom deployment artifacts, not a generic phone or laptop baseline. [EV-732601](https://huggingface.co/openbmb/MiniCPM-o-5_5-gguf) [EV-732603](https://github.com/OpenBMB/llama.cpp-omni) [EV-732606](https://github.com/OpenBMB/llama.cpp-omni/blob/de250a94fbeb31711891e702b12963002bf676a7/docs/SKILL.md) [EV-732605](https://github.com/OpenBMB/llama.cpp-omni/blob/de250a94fbeb31711891e702b12963002bf676a7/app/ios/scripts/install-o5.sh)

**editorial interpretation** — The M4 iPad demonstration shows what a controlled vendor setup can achieve, not what independent users should expect from the public download alone. Benchmark and latency claims are self-reported&#59; the LES 2.0 technical report is pending and the exact iPad weights and CoreML artifacts are not the public Hugging Face files. Independent tests on matched hardware, prompts and input streams are needed to establish reproducibility and real-world latency. [EV-732604](https://github.com/OpenBMB/llama.cpp-omni/blob/de250a94fbeb31711891e702b12963002bf676a7/docs/les/lookahead-expert-scheduling-2.0.md) [EV-732605](https://github.com/OpenBMB/llama.cpp-omni/blob/de250a94fbeb31711891e702b12963002bf676a7/app/ios/scripts/install-o5.sh) [EV-732600](https://huggingface.co/openbmb/MiniCPM-o-5_5)

**editorial interpretation** — For independent and open-weight developers, the most useful parts are the permissive license, the multiple serving paths and the released inference engine and app code rather than the headline benchmark scores. The 35B-A3B design activates a fraction of experts per token but still needs all experts stored&#59; the Apple on-device path and server GPU path have different hardware requirements. Open weights let developers audit and fine-tune, but the vendor’s benchmark and M4 iPad claims should be treated as starting points for evaluation. [EV-732600](https://huggingface.co/openbmb/MiniCPM-o-5_5) [EV-732601](https://huggingface.co/openbmb/MiniCPM-o-5_5-gguf) [EV-732603](https://github.com/OpenBMB/llama.cpp-omni) [EV-732606](https://github.com/OpenBMB/llama.cpp-omni/blob/de250a94fbeb31711891e702b12963002bf676a7/docs/SKILL.md)

**unknown** — Whether independent users can reproduce the 7.58 GiB memory footprint and 0.88-second P95 frame-level latency on an M4 iPad from public artifacts, which quantization and CoreML builds the demo used, and when the LES 2.0 technical report and any missing iPad deployment scripts or weights will be published.
