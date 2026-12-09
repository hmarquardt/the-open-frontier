---
title: 'From product safety to research governance'
description: 'The December 2026 proposals do not regulate what AI products do. They regulate how models are trained, measured and released — a different kind of power, with different failure modes.'
pubDate: '2026-12-09'
section: analysis
author: 'The Open Frontier editorial desk'
epistemicNote: 'Provisions and quotations here are documented from primary sources cited at the foot. The framing — that a shift from product to research governance is the significant change, and that it deserves scrutiny — is our interpretation, labelled as such.'
sources: [EV-0001, EV-0002, EV-0004, EV-0009, EV-0010]
socialImage: /social/og-from-product-safety-to-research-governance.png
draft: false
publicationStatus: ready_for_owner_review
knownLimitations:
  [
    'An argument about regulatory framing, supported by corpus records but not itself an empirical finding.',
  ]
adverseClaims: []
remainingCorrections: []
rightOfReply:
  {
    'required': false,
    'recipients': [],
    'status': 'not_required',
    'note': 'Analytical framing rather than a factual allegation about an institution.',
  }
---

Almost every AI law written before this year regulated a product: what a system outputs, who it may advise, whether it must disclose that it is a machine. The California package announced on 7 December 2026 does something different, and the difference is the story.

## What changed

AB 1, the ASSURE Act, is described by its author as requiring developers to "assess, test and mitigate their frontier models for catastrophic risk prior to using them internally or releasing them", to maintain "active and continuous human oversight of models during research, development, assessment, use, and release", and to accept "independent oversight of large frontier developers through state-assigned embedded evaluators" (EV-0009).

Read those three clauses together. Internal use is now in scope. The research phase is now in scope. And the observer is a state-assigned person sitting inside the company.

That is not product safety. That is research governance. [editorial interpretation]

The bill also empowers the California Office of Emergency Services to issue emergency orders "including suspending the training, use, or release of a model" (EV-0009), and lowers the catastrophic-risk threshold from 50 deaths or serious injuries to one.

## Why the distinction matters

Product rules are testable after the fact: you can inspect an output, a disclosure, a recommendation. Research rules are not. A rule that reaches internal training and pre-release assessment depends on measurements the regulator cannot independently reproduce, conducted by people whose access is negotiated.

This is not an argument that such rules are wrong. It is an argument that their failure modes are different and less visible. A bad product rule produces bad outcomes you can see. A bad research rule produces _permission_: a determination that a model was safe, made by someone with partial access, on the basis of evidence you cannot inspect.

Anthropic's own chief science officer makes a version of this argument from the other direction. In publishing his company's pretraining loss curve, Jared Kaplan writes that "having embedded evaluators with employee-like access to audit developers' measures and commitments is one of the most critical things we can do" (EV-0002). The company is asking for the thing that grants the access. That is a coherent position, and it carries a **potential conflict of interest** that is structural rather than demonstrated: a firm advocating an oversight regime it will be subject to, and whose shape it has had a hand in proposing. We have no evidence that any provision was drafted to suit the company, and we do not claim one. The distinction matters, because a structural incentive is a reason to read the design closely, not a finding about anyone's conduct.

## What the threshold debate reveals

The most concrete number in this debate is not a safety threshold. It is a size threshold.

AB 1's strongest requirements, according to its author, "apply only to 'large frontier developers,' which spend more than $100M/year on frontier AI R&D" (EV-0010). Separately, Anthropic's chief executive describes bills that "reduce the compute threshold for frontier models from 10^26 to 10^25" and combine it with "a spending or revenue threshold ($1B/year in one of the bills)", concluding that "most startups will continue to be exempt while Anthropic and other large players will be covered" (EV-0004).

A regime that deliberately exempts small developers is not, on its face, a barrier to entry. It is the opposite, and we should say so plainly rather than score the exemption as a cost.

But entry and expansion are different questions, and the exemption only answers the first. A startup below the threshold can enter untouched; the same firm, on growing past $100M a year of frontier research and development or past the compute line, meets the obligations all at once. Whether that creates a barrier to _expansion_ — a cliff rather than a slope — is a real question, and it is the one worth testing. It is not answered by the size of the compliance bill, and it is certainly not evidence of intent. The version of the capture thesis that would matter is narrower than the version usually argued: not that safety rules stop small firms starting, but that a threshold turns scaling into a regulatory event.

We have not yet done that work. It is item 7 of our dossier, and it is marked as a hypothesis rather than a finding.

## The honest summary

Three things are simultaneously true.

The proposals would create real, novel state power over internal research. That power is new, and it is being designed now, in language most readers will never see.

The proposals also contain explicit carve-outs that protect small developers and academic-scale work, which is evidence against the simplest version of a capture story.

And the companies asking for this regime have stated publicly, on the record, that a stricter version would cost them more than it costs their competitors (EV-0003). Either that statement is true, in which case the capture story needs revising, or it is not, in which case someone should test it.

Our next job is the second one. Until then, this remains an argument about institutional design, not a finding about motive.
