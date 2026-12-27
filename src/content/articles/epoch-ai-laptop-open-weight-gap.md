---
title: 'Epoch AI: laptop-sized open models trail frontier capabilities by about 11 months'
description: Epoch AI estimates open-weight models under 40 billion parameters that fit a 48GB laptop match frontier ECI performance 11.2 months later on average, while lagging about 28 months on offline factual recall. The gap has widened since 2024.
pubDate: '2026-12-27'
section: briefing
author: The Open Frontier editorial desk
reviewedBy: 'Repository owner (PR #59 rev 1, 0495d36)'
epistemicNote: Epoch AI’s December 22 data insight and published ECI table/CSV establish its scores, trend estimates and stated limitations. ECI is a composite index; its estimates depend on sampled models, benchmarks and a December 21 refit. Specific benchmark lags use Epoch’s last-crossing convention and some frontier scores are missing. The mid-2027 projection is a forecast, not an observed outcome.
sources: [EV-731200, EV-731201]
socialImage: /social/og-epoch-ai-laptop-open-weight-gap.png
draft: false
publicationStatus: ready_for_owner_review
knownLimitations:
  - Epoch’s ECI is a composite index whose weighting choices shape the headline 11.2-month estimate; other benchmarks diverge sharply.
  - The analysis includes limited-access frontier models such as GPT-Ada and excludes privately hosted open-weight variants such as Qwen Flash.
  - Only a small number of under-40-billion record-setting models exist, so Epoch reports a wide confidence interval on the annual trend rate (10.9 to 14.9 ECI points).
  - The coding-agent verification used one 48GB MacBook Pro configuration and three top-scoring models; latency, quantization and usability on other devices were not tested.
  - The mid-2027 projection is conditional on the fitted trend continuing and is not an observed release date.
adverseClaims: []
remainingCorrections: []
rightOfReply:
  required: false
  recipients: []
  status: not_required
  note: Reports a primary document or public statement and labels interpretation; no materially adverse factual allegations about an identifiable third party are adopted.
---

**verified fact** — Epoch AI published a data insight on December 22, 2026 finding that the most capable open-weight models small enough to fit on a 48GB MacBook Pro matched frontier capability on its Epoch Capabilities Index 11.2 months later on average since January 2024, with a 90&#37; confidence interval of 9.8 to 12.2 months. [EV-731200](https://epoch.ai/data-insights/laptop-open-models-eci-gap)

**verified fact** — Epoch reports that the average gap widened from 6.3 months in January 2024 to 16.2 months in December 2026. It attributes this to an annual ECI improvement rate of about 13.5 points for under-40-billion open-weight models versus 17.2 points for the frontier, based on a December 21, 2026 refit. [EV-731200](https://epoch.ai/data-insights/laptop-open-models-eci-gap)

**verified fact** — Meta’s Muse Glimmer 1.5, a 30-billion-parameter model released December 18, 2026, set the under-40-billion ECI record at 156.3, near Claude Opus 4.6 and Gemini 3.1 Pro from February 2026. Since January 2026, only Google Gemma, Alibaba Qwen, Thinking Machines Inkling Mini and Meta Muse Glimmer topped that category on the ECI. [EV-731200](https://epoch.ai/data-insights/laptop-open-models-eci-gap) [EV-731201](https://epoch.ai/data/charts/laptop-open-models-eci-gap/eci_open_weight_under_40b.csv)

**verified fact** — The capability gap varies sharply by benchmark: Epoch estimates small open models are roughly five to seven months behind on agentic coding and STEM reasoning, with lags of 6.4 months on Terminal-Bench 4.1, 5.0 months on FrontierCode 2.0 and 6.7 months on CritPt v2, but about 28.5 months behind on offline factual recall measured by SimpleQA Verified. [EV-731200](https://epoch.ai/data-insights/laptop-open-models-eci-gap)

**verified fact** — Epoch reports that the best small open model on SimpleQA Verified, Qwen4 35B-A3B, scored 12.9&#37;, just above Claude 3 Opus’s February 2024 frontier score of 12.6&#37; and below GPT-4o’s August 2024 score of 26.0&#37;. It says parameter count explains much of the factual-recall variance, whereas release date has little explanatory power. [EV-731200](https://epoch.ai/data-insights/laptop-open-models-eci-gap)

**verified fact** — Epoch also tested the three top-scoring under-40-billion models in a coding-agent task on a 48GB MacBook Pro with room for a 256,000-token context window, and projected that if current trends hold a laptop-sized model could match Claude Fable 5 around mid-2027 &#40;90&#37; confidence interval May to November 2027&#41;. [EV-731200](https://epoch.ai/data-insights/laptop-open-models-eci-gap)

**verified fact** — Epoch says its comparison excludes privately hosted variants such as Qwen Flash and includes limited-access frontier models such as GPT-Ada&#59; excluding GPT-Ada changes the average gap from 11.2 to 11.1 months. Only four model families topped the under-40-billion category in 2026, which Epoch notes makes the under-40-billion trend less certain. [EV-731200](https://epoch.ai/data-insights/laptop-open-models-eci-gap)

**editorial interpretation** — For developers choosing local models, the practical split is task-dependent: coding and technical reasoning workflows are closer to frontier performance than offline world knowledge, so local models may be usable for agents and code while remaining unreliable for knowledge-recall tasks without retrieval or external tools. Hardware, quantization and context configuration can change results relative to Epoch’s single laptop test. [EV-731200](https://epoch.ai/data-insights/laptop-open-models-eci-gap)

**editorial interpretation** — For the open-weight ecosystem, record progress is concentrated among a small number of organizations and model families. That concentration could limit model diversity even as weights and local inference spread&#59; licensing, quantization support and memory requirements will shape whether laptop-class releases actually broaden independent development. [EV-731200](https://epoch.ai/data-insights/laptop-open-models-eci-gap) [EV-731201](https://epoch.ai/data/charts/laptop-open-models-eci-gap/eci_open_weight_under_40b.csv)

**editorial interpretation** — A widening frontier gap does not mean laptop models are stagnant: absolute scores rose and Epoch estimates about 13.5 ECI points of annual improvement for the under-40-billion class. Policy claims that local models are catching up depend on which benchmark is used&#59; on factual recall the lag is especially large. [EV-731200](https://epoch.ai/data-insights/laptop-open-models-eci-gap)

**unknown** — Whether the linear ECI trend continues to mid-2027, whether new architectures or training methods narrow the factual-recall gap, and whether Epoch’s laptop coding-agent results replicate on other hardware, operating systems and quantization settings.
