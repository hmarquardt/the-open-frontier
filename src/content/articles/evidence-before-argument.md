---
title: 'Evidence before argument: how this observatory works'
description: 'Our research method in plain language: claim types, evidence tiers, relationship rules, and the mechanical checks that stop an overclaim from being published.'
pubDate: '2026-12-09'
section: methodology
author: 'The Open Frontier editorial desk'
epistemicNote: 'A description of our own internal process. It makes no claims about any subject we cover, and it is verifiable by reading the schemas and tests in our repository.'
sources: []
socialImage: /social/og-evidence-before-argument.png
draft: false
publicationStatus: ready_for_owner_review
knownLimitations:
  ["Describes the publication's own method and makes no claim about any third party."]
adverseClaims: []
remainingCorrections: []
rightOfReply:
  {
    'required': false,
    'recipients': [],
    'status': 'not_required',
    'note': 'Method statement; no external subject, so right of reply does not apply.',
  }
---

Most publications have a methodology. Fewer have one that a computer can enforce. This piece describes ours in plain language; the [methodology page](/methodology/) lists the machine-readable rules.

## Six labels, no seventh

Every assertion in our corpus carries exactly one claim type:

- **Verified fact** — confirmed against a primary document we have read.
- **Attributed statement** — some named party said this. We report that they said it, not that it is true.
- **Disputed claim** — credible sources conflict, or a named party contests it.
- **Research hypothesis** — our conjecture, offered to be tested.
- **Editorial interpretation** — our judgement, labelled as ours.
- **Unknown** — we looked, and we could not establish it.

There is no "miscellaneous" label. If a sentence cannot be filed under one of those six, it does not belong in a research record.

## Tiers that cannot be self-assigned

An evidence record's tier is derived from what the artefact _is_, not from how much we like it. Filings, court records, statutory text, corporate policies, datasets and transcripts are primary. News reports, social posts and commentary are secondary.

This has an immediate consequence that we consider non-negotiable: a social media post can never be verified as primary evidence. A post can prove that someone said something. It cannot prove that the something is true. The schema rejects the attempt rather than trusting an editor to remember.

## Relationships require actions, not vibes

Our relationship vocabulary contains no type for ideological alignment, shared worldview, or implied coordination — because those are not relationships, they are inferences. What we record are things that happened: an employment, a board seat, a grant, a lobbying engagement, a contract, a filing signed by both parties.

A relationship marked _documented_ must cite at least one primary source, and a single secondary source can never be enough. Where a link is only attributed or hypothesised, we name who asserts it. Our build fails if any of this is violated.

## Money has filing periods

A disclosed figure without a period cannot be compared to anything, so we refuse to store one. Where an amount is not published, we record `null` with a note explaining the gap. We never write zero to mean "unknown", because "gave nothing" and "we could not find it" are different findings and a reader deserves to know which one they are looking at.

## What the machine checks, and what it cannot

The build rejects: broken evidence citations, verified facts resting only on secondary sources, documented relationships lacking a primary source, dossier items marked complete with no evidence, hypotheses with no stated test, and revisions that move backwards in time.

The build cannot check whether we have been fair. It cannot check whether we looked hard enough for the document that would ruin our thesis. Those remain human obligations, and they are the reason item eight of the founding dossier is _counterarguments and challenging evidence_ rather than an afterthought.

## If we are wrong

Corrections are published with dates and retained alongside the original claim. A retracted evidence record stays in the library, marked retracted, with a note saying why. Deleting a citation that turned out to be wrong would break every page that leaned on it — and would hide the error from the reader best placed to catch the next one.
