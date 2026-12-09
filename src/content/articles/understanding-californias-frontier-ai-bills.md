---
title: "Understanding California's new frontier AI bills"
description: 'AB 1 and SB 27, announced on 7 December 2026, would give California novel powers over frontier model training and release. What the documents say, and what we could not obtain.'
pubDate: '2026-12-09'
section: briefing
author: 'The Open Frontier editorial desk'
epistemicNote: 'Provision summaries come from the authoring legislator and Attorney General press materials. The bills themselves were not retrieved: the official state database refused automated access. Nothing here should be relied on as statutory text.'
sources:
  [EV-0004, EV-0009, EV-0010, EV-0011, EV-0017, EV-0018, EV-0019, EV-0020, EV-0021, EV-0022]
socialImage: /social/og-understanding-californias-frontier-ai-bills.png
draft: false
publicationStatus: pending_verification
knownLimitations:
  [
    "The web version of the introduced bills carries no insertion or deletion markup, so the operative large frontier developer threshold rests on the Legislative Counsel's Digest rather than the styled PDF.",
    'No committee analysis or independent fiscal estimate for either bill has been retrieved.',
    'Whether the required reports are published publicly or filed only with the state is unresolved.',
  ]
adverseClaims:
  [
    "That no waiting-period provision appears in either California bill as introduced, which bears on a characterisation made publicly by Anthropic's chief executive.",
  ]
remainingCorrections:
  [
    'Confirm the operative AB 1 threshold against the styled PDF and replace the digest-based reading if it differs.',
  ]
rightOfReply:
  {
    'required': true,
    'recipients': ['Anthropic'],
    'status': 'draft_prepared',
    'note': 'Limited to the waiting-period characterisation. The bills themselves are public records and require no right of reply.',
  }
---

**Status, plainly stated:** two bills were announced on 7 December 2026. Neither has become law. AB 1 "has been introduced and can be acted on after the state's 30-day in-print rule" (EV-0009).

**Read this first:** California's official legislative database returned HTTP 403 to our automated requests on 9 December 2026 (EV-0017, EV-0018). Everything below is drawn from the authoring legislator's office and the Attorney General's office. We have not read the statutory text, so we describe provisions as _described by their authors_, not as they are written.

## Existing law, for contrast

Both bills build on SB 53, the Transparency in Frontier Artificial Intelligence Act, enacted in 2025. As characterised by AB 1's author, SB 53 "primarily required frontier AI developers to publish safety plans and to notify the government of any critical safety incidents" — and it is unclear whether incidents over the past year met the reporting threshold (EV-0010).

That is the gap the new bills claim to close: from disclosure to substantive obligation.

## AB 1 — the ASSURE Act

Introduced by Assemblymember Rebecca Bauer-Kahan, with Assembly Speaker Rivas and Senator Padilla as coauthors. Sponsored by Encode AI, Secure AI Project and Attorney General Bonta (EV-0009).

| Provision                  | As described by the author                                                                                                                                   |
| -------------------------- | ------------------------------------------------------------------------------------------------------------------------------------------------------------ |
| Scope                      | Applies to "frontier developers"; strongest requirements apply to "large frontier developers", which spend more than $100M/year on frontier AI R&D (EV-0010) |
| Pre-deployment             | Developers must "assess, test and mitigate" frontier models for catastrophic risk "prior to using them internally or releasing them" (EV-0009)               |
| Human oversight            | "Active and continuous human oversight of models during research, development, assessment, use, and release" (EV-0009)                                       |
| Recursive self-improvement | "Ensures that RSI cannot outpace human oversight" (EV-0009)                                                                                                  |
| Harm threshold             | Lowers the "catastrophic risk" threshold "from 50 to 1 death or serious injury" (EV-0009)                                                                    |
| Incident reporting         | From 15 days to 24 hours; to one hour "if lives are at imminent risk" (EV-0009)                                                                              |
| Evaluators                 | "Independent oversight of large frontier developers through state-assigned embedded evaluators" (EV-0009)                                                    |
| Emergency power            | Empowers CalOES to issue emergency orders, "including suspending the training, use, or release of a model" (EV-0009)                                         |
| Whistleblowers             | Protections extended to employees, former employees, contractors, subcontractors, unpaid advisors, board members and officers (EV-0009)                      |

## SB 27 — the Keeping Human Control of AI Act

Announced by Attorney General Bonta, authored by Senator Josh Becker. The Attorney General's office describes it as authorising CalOES "to pace new AI development when capabilities outrun developers' ability to manage risk", with "important reporting and transparency provisions" that are not itemised in the announcement we retrieved (EV-0011).

In his own words, Becker says the bill "establishes transparency, accountability, and a mechanism to pace AI development when capabilities outpace safety" (EV-0011).

## What changed in the industry's own framing

Anthropic's chief executive responded the next evening. He wrote that it is "too early for us to take a position on them", then identified elements he reads as positive: a compute threshold reduced "from 10^26 to 10^25", combined in one bill with "a spending or revenue threshold ($1B/year)", embedded evaluators, whistleblower protections, no liability shield, an RSI waiting period, release-blocking authority, and public redacted risk reports including for internal models (EV-0004).

He also flagged concerns: "perverse incentives" and places where "our operational experience doesn't match the assumptions of a given provision" (EV-0004).

## Three numbers to watch

1. **10^25 FLOP.** The compute line named by Anthropic's CEO as the threshold in multiple bills. Note that Anthropic's own Responsible Scaling Officer says most of its 2026 models were trained below 10^26 (EV-0003) — so the line's height determines whether the company is inside its own preferred rule.
2. **$100M/year** of frontier AI R&D, the author's stated definition of a "large frontier developer" (EV-0010).
3. **$1B/year** in spending or revenue, the size threshold Anthropic's CEO attributes to "one of the bills" (EV-0004).

Numbers two and three are not the same test, and we could not confirm from primary text which bill contains which. That is a gap, not a nuance.

## What we still need

- The introduced text of both bills, with definitions and exemptions verbatim.
- Committee referrals and any amendments after 7 December 2026.
- The evaluator credentialing, access and appeal provisions.
- Any opposition, in writing, from developers, academia or civil society.

Until those are in hand, treat every provision above as the sponsors' description of their own bill — which is a source, but not the statute.

## Update, 2026-12-09: the statute was retrieved

The original caveat above was that the official record refused automated access. That has been
resolved. Using an authorized browser session, we retrieved both bills as introduced from the
California Legislative Information system (the official record, not a reproduction), together with
both status pages.

**This supersedes the following in the original text:** where it says the provisions are known only
from the sponsors' summaries, they are now read from the introduced text; and where it says the
session is unconfirmed, it is confirmed as 2027-2028.

What the introduced text establishes (EV-0019, EV-0020, EV-0021, EV-0022):

- **AB 1** is "An act to amend Sections 22757.10, 22757.11, 22757.12, 22757.13, 22757.14,
  22757.15, and 22757.16 of, and to add Sections 22757.12.3, 22757.12.7, 22757.13.3, 22757.13.5,
  and 22757.13.7 to, the Business and Professions Code, to add Section 8586.51 to the Government
  Code, and to amend Sections 1107.1 and 1107.2 of, and to repeal and add Section 1107 of, the
  Labor Code".
- **AB 1 defines a frontier model by compute**: trained with more than 10^25 integer or
  floating-point operations, counting the original run plus fine-tuning, reinforcement learning,
  material modifications and synthetic-data compute — and separately captures models with dangerous
  capabilities regardless of compute.
- **AB 1 defines a large frontier developer financially**: the introduced text carries both an
  affiliate-wide revenue test and a frontier R&D expenditure test. The sponsor describes the
  operative line as more than $100M per year on frontier AI R&D.
- **AB 1 creates state-assigned embedded evaluators**, with a route for a developer to object to an
  assignment and for the evaluator to request replacement, and adds a Government Code section for
  emergency orders.
- **SB 27's official topic is not its sponsors' name.** The statute reads "Very large frontier
  developers: research and development reports"; "Keeping Human Control of AI Act" is the campaign
  name. It defines a very large frontier developer as incurring more than $1,000,000,000 in
  affiliate-wide expenditures for research, development, evaluation, security or related activities
  in the preceding 12 months, and replaces 10^26 with 10^25 in the compute definition.
- **Neither bill is law.** Both were introduced 7 December 2026, both are "Active Bill - Pending
  Referral", and both may be acted on from 7 January 2027, the 31st day in print. Both are urgency
  measures requiring a two-thirds vote.
- **No waiting-period provision appears in either introduced text.** The claim that a bill contains a
  waiting period before a model may be used to improve future models is therefore uncorroborated by
  the statute at this stage, and is recorded as an open question rather than a finding.

One thing the official text cannot settle: plain-text retrieval loses the introduced bill's
strike-and-insert formatting, so where AB 1 shows both a revenue test and an expenditure test we
cannot yet say which is operative. The formatted PDF will settle it. We have flagged that rather
than picking the one that suits the story.
