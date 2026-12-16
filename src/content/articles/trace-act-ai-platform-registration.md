---
title: TRACE Act text details user ID rules, derived models and safe harbor
description: Official GPO text for H.R. 11301 (TRACE Act) shows covered platforms must verify downloader contact details and uploader government IDs or beneficial owners for covered foreign-entity models and derivatives, subject to Commerce parameter thresholds.
pubDate: '2026-12-16'
section: briefing
author: The Open Frontier editorial desk
epistemicNote: GovInfo BILLSTATUS XML and official GPO Introduced in House text establish introduction, sponsorship, and operative statutory text. H.R. 11301 is a referred bill, not enacted law, and numeric parameter thresholds await Commerce rulemaking.
sources:
  [
    EV-113010,
    EV-113011,
    EV-113012,
    EV-113013,
    EV-113014,
    EV-113015,
    EV-113016,
    EV-101526,
    EV-101527,
  ]
socialImage: /social/og-trace-act-ai-platform-registration.png
draft: false
publicationStatus: ready_for_owner_review
knownLimitations:
  - Numeric parameter thresholds for covered foundation models are delegated to a Commerce rulemaking within one year of enactment and are not specified in the statutory text.
  - No committee hearing, markup, or CBO cost estimate is recorded for H.R. 11301 as of 2026-12-14.
adverseClaims: []
remainingCorrections: []
rightOfReply:
  required: false
  recipients: []
  status: not_required
  note: The article reports public legislative actions and attributes the proposed scope. It makes no materially adverse claim about a platform.
civicResponse:
  version: 1
  identifier: H.R. 11301 (TRACE Act)
  jurisdiction:
    kind: federal_legislature
    code: US
    name: United States Congress
  status: 'Proposed legislation (not enacted law): introduced Dec 9, 2026 by Reps. Josh Gottheimer and John Moolenaar and referred to House Energy and Commerce.'
  congressional:
    congress: 119
    session: 2
    measure: hr
    number: 11301
    state: pending
  verifiedOn: '2026-12-16'
  evidence:
    - EV-113015
    - EV-113016
    - EV-101526
    - EV-101527
  provisions:
    - text: Section 2(a) directs Commerce (via OICTS within one year) to require covered platforms to collect downloader contact details and uploader government IDs or beneficial-owner records.
      evidence:
        - EV-113016
    - text: Section 2(f) covers foundation models, AI agents, and tools of foreign entities of concern and any models derived via fine-tuning, distilling, merging, or quantizing.
      evidence:
        - EV-113016
    - text: Section 2(b) and safe-harbor rules restrict data use to compliance, require two-year deletion, bar pre-upload review mandates, and cap platform fines at $50,000 per violation.
      evidence:
        - EV-113016
  topics:
    - open-weight-models
    - privacy-civil-liberties
    - developer-user-duties
  channels:
    - kind: website
      value: https://www.house.gov/representatives/find-your-representative
      verifiedOn: '2026-12-14'
      office: U.S. House of Representatives
      label: Find your U.S. House representative
      evidence: EV-101526
    - kind: website
      value: https://www.senate.gov/senators/senators-contact.htm
      verifiedOn: '2026-12-14'
      office: U.S. Senate
      label: Contact your U.S. senators
      evidence: EV-101527
  deadlines: []
  billId: us-119-hr-11301
  actionKind: numbered_legislation
  policyRef:
    recordType: legislation
    recordId: us-119-hr-11301
reviewedBy: 'Repository owner (PR #3 rev 4, 1e43992)'
---

**verified fact** — Representatives Josh Gottheimer and John Moolenaar introduced the TRACE Act &#40;H.R. 11301&#41; on December 9, 2026, and the House referred it to the Committee on Energy and Commerce&#59; the bill has not passed either chamber or become law. [EV-113010](https://gottheimer.house.gov/posts/release-gottheimer-moolenaar-introduce-bipartisan-legislation-to-stop-cybercriminals-from-using-open-source-ai-hacking-tools) [EV-113011](https://www.congress.gov/bill/119th-congress/house-bill/11301) [EV-113012](https://www.congress.gov/bill/119th-congress/house-bill/11301/cosponsors) [EV-113014](https://www.congress.gov/bill/119th-congress/house-bill/11301/all-actions) [EV-113015](https://www.govinfo.gov/bulkdata/BILLSTATUS/119/hr/BILLSTATUS-119hr11301.xml)

**verified fact** — Official GPO Introduced in House text published after initial introduction directs the Secretary of Commerce, acting through the Office of Information and Communications Technology and Services within one year, to require covered platforms to collect registration data before users upload or download covered models. [EV-113016](https://www.govinfo.gov/content/pkg/BILLS-119hr11301ih/html/BILLS-119hr11301ih.htm)

**verified fact** — Under Section 2&#40;a&#41;, downloaders must provide name, country, affiliation, verified email and phone number, and payment details if applicable, while individual uploaders must provide a government ID and organizational uploaders must submit formation records, EIN if applicable, and beneficial-owner verification. [EV-113016](https://www.govinfo.gov/content/pkg/BILLS-119hr11301ih/html/BILLS-119hr11301ih.htm)

**verified fact** — Section 2&#40;f&#41; defines covered models to include foundation models, AI agents, and tools developed or provided by a foreign entity of concern or derived from such a model via fine-tuning, distilling, merging, quantizing, or otherwise modifying weights. [EV-113016](https://www.govinfo.gov/content/pkg/BILLS-119hr11301ih/html/BILLS-119hr11301ih.htm)

**verified fact** — Foundation models are covered only if they meet parameter thresholds set annually by Commerce, are specifically designated by Commerce, or are declared trained, tuned, or marketed for offensive cyber operations or CBRN weapons. [EV-113016](https://www.govinfo.gov/content/pkg/BILLS-119hr11301ih/html/BILLS-119hr11301ih.htm)

**verified fact** — Section 2&#40;b&#41; limits platform use of registration data to compliance, bars data sales, ad targeting, and AI training, mandates deletion within two years of last account access, and restricts disclosure to law enforcement or Commerce to warrants, court orders, or subpoenas. [EV-113016](https://www.govinfo.gov/content/pkg/BILLS-119hr11301ih/html/BILLS-119hr11301ih.htm)

**verified fact** — The text authorizes civil fines up to &#36;50,000 per violation for platforms and &#36;10,000 for false user information, pairs them with a good-faith platform safe harbor requiring action within 10 business days of notice, and bars pre-upload review mandates. [EV-113016](https://www.govinfo.gov/content/pkg/BILLS-119hr11301ih/html/BILLS-119hr11301ih.htm)

**editorial interpretation** — For open-weight repositories and independent fine-tuners, extending coverage to any model derived via quantization or fine-tuning from foreign-origin weights makes provenance verification and model-card declarations decisive once Commerce sets parameter floors. [EV-113016](https://www.govinfo.gov/content/pkg/BILLS-119hr11301ih/html/BILLS-119hr11301ih.htm)
