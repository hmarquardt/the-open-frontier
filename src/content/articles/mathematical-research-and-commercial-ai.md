---
title: 'Mathematical research and the commercial AI interface'
description: "Anthropic's 8 December policy bars Claude from developing novel methods to break widely used cryptography, or solving the maths its security relies on. Here is exactly what it says — and what it leaves open."
pubDate: '2026-12-09'
section: analysis
author: 'The Open Frontier editorial desk'
epistemicNote: 'The prohibition and exceptions are quoted from Anthropic documents. The comparison with OpenAI is explicitly limited by a partial retrieval and is labelled as incomplete. Judgements about what the policy means for research freedom are interpretation.'
sources: [EV-0005, EV-0006, EV-0008, EV-0016]
socialImage: /social/og-mathematical-research-and-commercial-ai.png
draft: false
publicationStatus: pending_right_of_reply
knownLimitations:
  [
    'Whether the cryptanalysis restriction applies to internal employee use of Anthropic models, and not only to customers, is unresolved.',
    'No instance of a refused or blocked research request has been documented, so effects on research practice are unobserved.',
  ]
adverseClaims:
  [
    "That Anthropic's Usage Policy effective 8 December 2026 prohibits using Claude to develop novel or improved methods to break widely used cryptography.",
    'That the policy contains no published appeal route with recorded outcomes for that specific prohibition.',
  ]
remainingCorrections:
  [
    'Ask Anthropic whether an appeal path exists and whether any appeal has succeeded; reflect the answer before publication.',
  ]
rightOfReply:
  {
    'required': true,
    'recipients': ['Anthropic', 'OpenAI'],
    'status': 'draft_prepared',
    'note': 'OpenAI is included only to confirm an absence claim about its own policies, which our truncated retrieval cannot settle.',
  }
---

On 8 December 2026, Anthropic changed its Usage Policy. The operative sentence, in the company's own words: the policy "will prohibit using Claude to develop novel or improved methods to break widely used cryptography, or to solve the mathematical problems its security relies on" (EV-0005).

Note the second clause. The first clause is about applied attack work. The second is about _solving the mathematical problems the security relies on_ — which is closer to a description of cryptanalysis as a mathematical discipline than of an exploit.

That is why this change matters beyond the security community.

## What is covered

According to the announcement, the expanded safeguards are live on Claude Opus 5.5, Fable 5.2 and Mythos 5.2, and cover "research aimed at finding new ways to break widely used cryptography, such as attacks on today's standard algorithms, their post-quantum replacements, or the design of secure communication protocols" (EV-0005).

Two details are worth flagging because they are unusual for a commercial acceptable-use policy:

- **It applies to all customers, "including those in the Cyber Verification Program"** — a program that exists specifically to give vetted security professionals reduced blocking (EV-0005).
- **It reaches post-quantum replacements.** Most cryptographic policy discussion is about legacy algorithms. This one explicitly covers the newer standards.

## What the company says is not covered

Anthropic states that the changes "aren't intended to restrict adding encryption to an app, developing non-cryptographic quantum algorithms, or finding bugs in cryptography code", and that customers should still be able to fix outdated cipher suites, weak random seeds and other implementation flaws (EV-0005).

It also concedes a cost: the safeguards "may block some non-violative work, including the design of new cryptography" — an acknowledgement that a classifier cannot reliably separate offensive cryptanalysis from defensive mathematics.

## Contractual, technical, or mandated?

All the evidence points to contract and classification, not statute. The restriction is a term in a private usage policy with an effective date, enforced through real-time safeguards and a new "cryptanalysis" category in product reporting (EV-0005, EV-0008).

The closest thing to a government element is upstream and different in kind. A joint statement from Anthropic and OpenAI says both companies separately found weaknesses in widely used cryptography, reported them to the US government, consulted on disclosure, restricted access to the findings, and are not publishing methods or timelines (EV-0006). A separate nine-company statement endorsed government guidance urging migration to post-quantum standards (EV-0007).

That distinction matters legally and politically. A commercial provider may restrict what its service does; that is ordinary contract. A government may restrict what a person may research; that is a different exercise of power with constitutional dimensions. **The December 2026 restriction is the former.** Anyone describing it as state censorship is describing something the documents do not show.

## The comparison, and its limit

We wanted to compare this against OpenAI's policies directly. OpenAI's usage policies, effective 20 November 2026, contain a general prohibition on "destruction, compromise, or breach of another's system or property, including malicious or abusive cyber activity", a prohibition on circumventing safeguards, and an appeal route for enforcement decisions (EV-0016).

In the sections we retrieved, there is no cryptanalysis- or mathematics-specific research prohibition.

We are not willing to state that as a finding. The retrieved text was truncated mid-document, so absence from _our copy_ is not absence from the policy. It is recorded in our methodology as an open gap rather than a comparison, and it will stay that way until someone reads the whole document.

## What remains unknown

- How many requests are blocked, and what share are false positives.
- Whether a researcher can appeal a block, and whether any appeal has succeeded.
- Whether the policy binds employees' internal use of models, or only customers.
- How the prohibition interacts with academic publication norms in a field where "novel method" is the definition of a contribution.

[editorial interpretation] The narrow reading is that a company is entitled to decide what its product does, and this is a product decision with an unusual subject matter. The broader reading is that as model access consolidates, private acceptable-use policy becomes the de facto regulator of which mathematical research is convenient to attempt — not because anyone banned it, but because the instrument most researchers can actually afford to use declines to help.

Both readings can be true. The second is only worth asserting if access is in fact consolidating in a way that leaves no substitute, and we have not yet measured that.
