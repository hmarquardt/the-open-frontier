---
title: 'Who evaluates the evaluators?'
description: 'California wants state-assigned evaluators inside frontier labs. Anthropic wants embedded auditors with employee-like access. Neither has published how those people are chosen, paid or fired.'
pubDate: '2026-12-09'
section: analysis
author: 'The Open Frontier editorial desk'
epistemicNote: 'Governance arrangements described here are documented from company and legislative sources. The observation that appointment and removal mechanics are unpublished is a documented absence, not an inference about intent. Our assessment of the stakes is labelled interpretation.'
sources: [EV-0001, EV-0002, EV-0009, EV-0010, EV-0013, EV-0015, EV-0019, EV-0021]
socialImage: /social/og-who-evaluates-the-evaluators.png
draft: false
publicationStatus: pending_right_of_reply
knownLimitations:
  [
    'The four original questions on evaluator appointment, access sanctions, appeal outcomes and cooling-off are answered only partially by the introduced text.',
    'No evaluator has been appointed, so no practice exists to observe.',
  ]
adverseClaims:
  [
    'That the introduced text drafts appointment mechanics for embedded evaluators but not independence mechanics such as removal for cause or a post-employment bar.',
    "That Anthropic's proposal for embedded evaluators is a proposal made by a company that would be supervised.",
  ]
remainingCorrections:
  ['Record any removal, recusal or cooling-off language in a later bill version.']
rightOfReply:
  {
    'required': true,
    'recipients': ['Anthropic', 'Assemblymember Rebecca Bauer-Kahan'],
    'status': 'draft_prepared',
    'note': 'Adverse claims are about drafting, not intent, and the letters ask for correction rather than agreement.',
  }
---

A regime that governs AI research by measuring it depends on an unglamorous question that almost nobody is asking in public: who appoints the measurer, who pays them, and who can remove them?

## Three different claims of independence

**The company's version.** Anthropic's chief science officer writes that "having embedded evaluators with employee-like access to audit developers' measures and commitments is one of the most critical things we can do" (EV-0002). Employee-like access is a real concession: it implies visibility into training runs, internal evaluations and commitments that an outside auditor typically does not receive.

**The legislature's version.** AB 1 as described by its author "mandates independent oversight of large frontier developers through state-assigned embedded evaluators" (EV-0009). State-assigned is a different structure from company-hosted: the appointment power moves to an agency, which is precisely the design choice that determines whether the evaluator reports to the regulator or to the regulated.

**The third-party version.** METR, a nonprofit, publishes independent analysis of capability trends, including an estimate that OpenAI's pretraining loss has been falling several times faster since early 2026 than in the preceding years (EV-0013). Its authority rests on doing the work in public, not on an appointment.

These are three genuinely different models. Only one of them has published selection criteria.

## What is on the record about governance

Anthropic publishes a governance structure that is unusual for a company of its size. Its board of directors is "elected by stockholders and our Long-Term Benefit Trust", and the trust's trustees are named: Ben Bernanke, Richard Fontaine, Neil Buddy Shah and Christopher Stubbs (EV-0015).

That is the most concrete independence arrangement we found in this phase, and it is worth being precise about what it does and does not establish. It establishes that a body separate from shareholders has a documented role in electing directors. It does not establish the trust's appointment mechanics, removal powers, term limits, veto rights, or what happens if it disagrees with management. None of that is on the page we retrieved.

[editorial interpretation] A governance body whose charter is not published is, from a reader's perspective, an assertion rather than a structure. That is not an accusation; most corporate charters are not published. It is a statement about what a publication can verify, and therefore about what a claim of independence can currently mean.

## The measurement problem underneath

Embedded evaluators inherit the weaknesses of whatever they are asked to evaluate. Jared Kaplan's own post is unusually candid about these: pretraining loss "misses a lot about what makes models capable", is "easy to game or Goodhart", and a limit on pretraining alone would push labs to "scale up RL instead" (EV-0002).

A state-assigned evaluator auditing a gameable metric has two options: accept the number, or demand access to the process that produced it. Only the second is real oversight, and it requires a statutory right of access, a technical staff, and a dispute procedure.

AB 1's summary mentions embedded evaluators, emergency orders, whistleblower protections and a lowered harm threshold. It does not, in the material we obtained, describe how an evaluator is credentialed, what happens when a developer disputes a finding, or how an evaluator's own conflicts are handled (EV-0009, EV-0010).

Those are not small omissions. They are the provisions that decide whether the mechanism constrains the company or decorates it.

## What would settle it

Four questions, answerable from documents:

1. Who appoints and removes an embedded evaluator, and by what standard?
2. Does the evaluator have a statutory right of access to training runs, weights, telemetry and internal evaluations, or is access contractual?
3. Is there a published appeal route for a developer, and a published record of outcomes?
4. Are evaluators barred from future employment by the firms they evaluate, and for how long?

We do not have answers. When we do, they will be recorded as facts with citations, and this article will carry a dated revision.

## Update, 2026-12-09: what the introduced text actually says about evaluators

Two things changed after we retrieved the introduced bills from the official record.

**First, AB 1 does not leave evaluator appointment to the imagination.** The introduced text creates a
state-assigned embedded evaluator function: the office assigns an evaluator to a large frontier
developer; the developer may object to an assignment, but only on stated grounds; the evaluator may
ask the office to replace it; the evaluator may access the developer's records; and where the
evaluator disagrees with a claim in a risk report — including the developer's overall assessment of
risk for a category — the mechanism contemplates that disagreement being recorded rather than
resolved privately. Evaluators are treated as performing a new state function and may be independent
contractors (EV-0019).

**Second, the essay behind the bill says what independence is for.** Anthropic proposes "roughly
employee-like access" for embedded evaluators, who may come "directly from the government, or could
be private organizations licensed by governments", and points to bank supervision as the model
(EV-0001). That is a serious proposal, and it is still a proposal made by a company that would be
supervised.

What the text still does not answer — and these were the four questions we set out above:

1. **Who removes an evaluator, and on what standard?** The bill provides for the evaluator to request
   replacement and the developer to object to an assignment. It does not, in the introduced text we
   retrieved, set out removal for cause.
2. **Is access a statutory right or a contractual arrangement?** The text contemplates access to
   records. The sanctions for denying it are not visible in the sections we read.
3. **Is there a published appeal route for a developer, and a record of outcomes?** Not established.
4. **Is there a cooling-off period?** No explicit post-employment bar was identified in either
   introduced text. Absence in an introduced bill is not absence in the enacted version.

So the answer to our headline question is now narrower and more useful: California has drafted the
appointment mechanics, and has not yet drafted the independence mechanics. Appointment is the easy
half. Removal and recusal are the half that decides whether an embedded evaluator is a supervisor or
a houseguest.
