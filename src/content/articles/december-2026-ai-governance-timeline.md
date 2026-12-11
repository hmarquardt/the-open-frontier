---
title: 'The December 2026 AI governance timeline'
description: 'Twenty days in which a cryptography finding, two lab essays, a nine-company statement and a California bill package landed in sequence. Every entry is dated and sourced.'
pubDate: '2026-12-09'
section: analysis
author: 'The Open Frontier editorial desk'
epistemicNote: 'A factual chronology, with each item drawn from a primary document cited at the foot. Where a date could not be confirmed from the source itself, we say so. Interpretation is confined to the closing section and labelled.'
sources:
  [
    EV-0019,
    EV-0020,
    EV-0021,
    EV-0022,
    EV-0024,
    EV-0029,
    EV-0014,
    EV-0012,
    EV-0013,
    EV-0001,
    EV-0007,
    EV-0002,
    EV-0003,
    EV-0004,
    EV-0005,
    EV-0006,
    EV-0009,
    EV-0011,
  ]
socialImage: /social/og-december-2026-ai-governance-timeline.png
draft: false
publicationStatus: ready_for_owner_review
knownLimitations:
  [
    'A chronological record of events sourced to each item; it draws no inference from sequencing.',
  ]
adverseClaims: []
remainingCorrections: []
rightOfReply:
  {
    'required': false,
    'recipients': [],
    'status': 'not_required',
    'note': 'Records dated public events without adverse characterisation, so the policy test is not met.',
  }
civicResponse:
  version: 1
  billId: ab-1-assure-act
  identifier: 'AB 1 (2027–2028), ASSURE Act'
  jurisdiction:
    kind: state_legislature
    code: US-CA
    name: California State Assembly
  status: 'Introduced and pending committee referral in the last verified legislative record.'
  verifiedOn: '2026-12-09'
  evidence: [EV-0019, EV-0020]
  provisions:
    - text: 'The introduced text calls for advance notice before specified frontier model training and provides for state-assigned evaluators.'
      evidence: [EV-0019]
  topics: [regulatory-capture, proportionate-safety, due-process]
  channels:
    - office: California Legislature
      label: Find your California Assembly and Senate representatives
      kind: website
      value: https://findyourrep.legislature.ca.gov/
      verifiedOn: '2026-12-11'
      evidence: EV-10008
  deadlines: []
---

This is the sequence we can document. It matters because the proposals now in front of California legislators did not appear from nowhere; they arrived on a specific calendar, next to specific technical disclosures.

## 19–22 November: capital, then measurement

**19 November.** Anthropic's Class A common stock begins trading on the Nasdaq Global Select Market under the symbol ANT.

**20 November.** The offering closes: 1,127,000,000 Class A shares at $83.00, approximately $93.5 billion in aggregate gross proceeds. Of that, approximately $91.6 billion was payable to the company on the 1,103,351,354 shares it sold, and approximately $1.96 billion to selling stockholders on their 23,648,646 shares — proceeds the company did not receive. A concurrent private placement of 313,253,007 Class N shares added approximately $26.0 billion, bringing the disclosed aggregate to roughly $119.5 billion before underwriting discounts and offering expenses (EV-0024).

**22 November.** OpenAI's chief scientist, Jakub Pachocki, publishes "Perplexity and Intelligence", releasing OpenAI's pretraining loss trend from GPT-3.5 onward and arguing for perplexity as a shared metric to "inform shared safety standards" (EV-0012).

**24 November.** METR publishes an analysis of that data, estimating that OpenAI's loss has been falling "roughly 4 to 10 times" faster since early 2026 than in 2022–2025, while cautioning that the interpretation is genuinely contested (EV-0013).

## 30 November: the policy essay

Dario Amodei publishes "We Must Pace the Frontier, Part 2". The essay proposes principles for AI legislation, describes voluntary internal actions Anthropic has taken, and states that Anthropic "blocked the pretraining of the next generation of frontier models until we could meet desired safety and security goals" (EV-0001).

_Date note:_ the essay prints only "November 2026". We date it 30 November on the basis of independent coverage published that day, and we flag the discrepancy rather than smoothing it.

## 2 December: the cryptography thread becomes public

Nine companies — Amazon, Anthropic, Apple, Cloudflare, Google, Meta, Microsoft, OpenAI and Oracle — issue a joint statement supporting US government guidance urging migration to the NIST post-quantum standards (EV-0007).

## 4 December: measurement, and a threshold argument

Anthropic publishes its own pretraining loss curve. Jared Kaplan argues loss is a far better guide than total training compute, lists three reasons it is still insufficient, and endorses embedded evaluators (EV-0002).

That same day, Anthropic's Responsible Scaling Officer states publicly that most Claude models released this year were trained with less than 1e26 FLOPs, that "rules that only start at 1e26 can miss really powerful models", and that Anthropic has proposed coverage from 1e25 since June — a line that "would likely hit us _harder_ than most" (EV-0003).

## 5 December: two labs, one finding

Anthropic and OpenAI publish a joint statement disclosing that researchers at both companies separately found weaknesses in widely used cryptography while testing unreleased models. The weaknesses "are in the underlying mathematics and have always existed"; the companies reported them to the US government, restricted access to the findings, and are not publishing methods or discovery timelines (EV-0006).

## 7 December: California moves

Attorney General Rob Bonta announces an initial package of AI bills, including SB 27, the Keeping Human Control of AI Act, authored by Senator Josh Becker, which would authorise the Office of Emergency Services "to pace new AI development when capabilities outrun developers' ability to manage risk" (EV-0011).

Assemblymember Rebecca Bauer-Kahan introduces AB 1, the ASSURE Act, with Assembly Speaker Rivas and Senator Padilla as coauthors and with Encode AI, Secure AI Project and the Attorney General as sponsors. The listed provisions include pre-use and pre-release assessment, continuous human oversight, state-assigned embedded evaluators, emergency suspension powers and strengthened whistleblower protections (EV-0009).

## 8 December: the policy change

Anthropic updates its Usage Policy and expands cyber safeguards. The company states that the policy "will prohibit using Claude to develop novel or improved methods to break widely used cryptography, or to solve the mathematical problems its security relies on" (EV-0005).

That evening, Amodei comments on the California bills: it is "too early for us to take a position", but he lists elements he reads as positive, including a 10^25 compute threshold combined with a size threshold, embedded evaluators, whistleblower protections, no liability shield, a waiting period before using AI to improve AI, and authority to block release (EV-0004).

## What the sequence does and does not show

Three documents landed within six days: a disclosure that AI systems had found weaknesses in real cryptography, a research post arguing about how to measure capability, and a usage-policy change restricting one class of mathematical work. Then, one day after a state bill package was announced, the policy change took effect and its chief executive endorsed several of the bills' mechanisms.

That ordering is a fact. What it means is not settled. A sequence is not a causation, and a company endorsing rules that also cover its competitors is not automatically evidence of capture — especially when the same company argues publicly that a stricter version of those rules would hurt it more than its peers (EV-0003).

[editorial interpretation] Our reading is narrower than the timeline is dramatic: the _measurement_ fight came first, and the legislation is arriving second. Whoever defines the measure that triggers a legal threshold holds a lever that no amount of transparency reporting replaces. That is where we will be looking next.

## Two honesty notes

First, the 3 December joint statement by major technology companies calling for frontier AI safeguards, referenced in the AB 1 announcement, was not retrieved in this phase; we have recorded it as a claim made by the bill's author, not as a document we read.

Second, the chronology above is complete only for the sources we could obtain.

**Correction, 9 December 2026.** An earlier version of this note said that no entry here rested on statutory text, because the state's legislative database had refused our automated retrieval. That refusal was real but temporary and client-specific: the same URLs were then retrieved successfully in an authorised browser session, giving us both bills as introduced together with their status records and Legislative Counsel's Digests (EV-0019 to EV-0022). The refusal itself is kept in the record as EV-0017 and EV-0018, rather than deleted.

That retrieval changed the substance in three places. AB 1 requires **30 days' advance notice** before a large frontier developer first begins training a model reasonably likely to qualify as a frontier model, and requires embedded evaluators to be assigned within 30 days of that notice, reporting unredacted at least every 90 days from 1 April 2027, alongside an annual safety investment ratio due 1 February 2028. SB 27 requires a **monthly frontier visibility report** from 5 May 2027 and imposes a limit, from 1 April 2027, on the share of computing power a very large frontier developer may use for certain research and development. That percentage is **left blank in the introduced text**, which is itself the most important fact about the provision: the cap exists, and its severity is undecided.

One limitation survives and is stated rather than hidden. The web version of the bills carries no insertion or deletion markup, and no PDF text extractor was available in our environment, so the operative wording rests on each bill's Legislative Counsel's Digest and on the residual punctuation of the amended sections (EV-0029).
