# Civic Response

The hub at `/civic-response/` pairs an evidence-backed library with an official congressional directory and a reader-controlled correspondence composer. The December 2026 governance timeline demonstrates the optional article panel using the AB 1 status already in the evidence corpus and a verified state address-lookup link. The California bill status is dated December 9. The official bill server returned HTTP 403 on the December 11 recheck, so the panel retains the earlier verification date. The committee eligibility date in the bill history is a procedural date, not a public comment deadline.

## Directory maintenance

The [January transition runbook](congressional-transition.md) covers automated refresh, source checks, fallback behavior and release review.

The initial federal snapshot contains 438 occupied House seats, three recorded House vacancies and 100 senators. It records each source’s publication date where available, the retrieval date and a source for each displayable contact channel.

- The [House Clerk roster](https://clerk.house.gov/xml/lists/MemberData.xml) supplies seats, officeholders, phones and committee assignments. The [official House directory](https://www.house.gov/representatives) supplies office sites. House contact pages are links published on the matching official office website.
- The [Senate contact feed](https://www.senate.gov/general/contact_information/senators_cfm.xml) and [Senate assignment feed](https://www.senate.gov/legislative/LIS_MEMBER/cvc_member_data.xml) are joined by Bioguide ID.
- An office website, official chamber directory or the Capitol switchboard supplies a fallback when a contact page is absent. The initial snapshot has no verified constituent email address. The composer offers mail-client handoff when a current office record carries an explicitly verified constituent email.
- After a source date ages past 30 days, the directory labels affected rows as stale and sends readers to the chamber directory for current contact details. At the end of the Congress, the hub stops displaying the outgoing roster. The page displays dated links to the official feeds. Committee filtering does not establish jurisdiction over a bill.
- Run `python3 scripts/refresh-civic-directory.py` and `npx prettier --write src/data/civic/directory.json`. Review the JSON diff, especially vacancies, name conflicts, websites and contact links. Run the repository checks and get the owner’s release approval. The refresh script uses the Python standard library and does not run in a reader’s browser or during a regular build.

The original Common Capacity artifact was reviewed at Junk Drawer commit `7e5254fd9771b14ac68b3ffc7944e687059f1ece`. This integration carries forward its directory filters, reader-defined position, local actions and official handoff. For constituent resolution, readers select a known state and district or use the official House lookup on its own site when a street address is needed. The tool handles no address, ZIP code or geolocation.

## Schemas and review

| Data                    | Version and validation                                                                                                                                                                                                                                                                       |
| ----------------------- | -------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| Civic library           | `src/data/civic/library.json` uses `schema_version: 1`. Each topic cites evidence records using the standard evidence schema, includes a revision history and distinguishes source-backed facts from competing editorial interpretations.                                                    |
| Congressional directory | `src/data/civic/directory.json` uses `schema_version: 2`. Each Congress has a revision and a half-open effective interval, independent chamber sources, confirmed offices, explicit vacancies and pending identities. Prior Congresses stay in the file and Git preserves earlier revisions. |
| Article civic panel     | Add optional `civicResponse` with `version: 1` to frontmatter. The published article route validates its civic sources and library IDs.                                                                                                                                                      |
| Editorial handoff       | A v1 submission can include the same optional `civicResponse` object. The importer checks that every civic citation resolves to verified primary evidence supplied with the handoff. It copies the object into draft frontmatter and calls it out in the approval packet.                    |

The [machine-readable v1 handoff contract](../editorial/handoff-v1.schema.json) includes the extension. The article and intake code share the runtime schema in `src/schemas/civic.ts`. The optional object has these fields:

- `identifier`, `jurisdiction` (kind, code and name), `status`, and `verifiedOn` for the filed policy and the verification date of its status.
- `evidence` for status and policy sources, `provisions` for claims with their own sources, and `topics` for known civic library IDs.
- `channels` for an official office, action label, kind, target, verification date and evidence ID. Targets are official HTTPS government URLs, published government email addresses or international phone numbers.
- For federal legislation, optional `congressional` adds `congress`, `session` (of the cited record), `measure` (for example `hr`), `number`, `state` (`pending`, `closed` or `enacted`) and an optional sourced `endsAt` instant in UTC. The ordinary `identifier` remains the display label. Legacy federal records without the extension render as dated and omit proceeding-specific actions.
- `deadlines` for date-only public participation deadlines with an official notice, label and evidence ID. The page marks passed dates and asks readers to confirm the cutoff with the issuing office. An empty list makes no deadline claim.

The jurisdiction vocabulary covers federal and state legislatures, federal regulators and other public authorities. The browsable member directory currently covers Congress. Future state or consultation coverage can use the same article channel and deadline model. The article panel shares the article’s publication gate. Intake prepares a draft with pending owner approval. Adding civic information to an existing article requires the same evidence and release review as the article.

## Privacy assessment

The composer uses in-memory controls without a submitting form. The optional browser preference stores only the state and district when readers opt in. Position, context, questions, drafts, subject, selected topics and recipients are never written to browser storage. Build, edit, filter, copy and download actions issue no network requests. The site’s existing pageview instrumentation does not read composer fields. Its CSP, DNT and GPC policies apply as before.

A user may explicitly follow an official site, open a local mail draft addressed to an office's published constituent email, or invoke the device telephone handler. Contact-page links contain no draft data. Mail-draft content goes to the selected mail app when explicitly invoked. Offsite forms, browser extensions, operating-system clipboards and downloaded files have their own privacy behavior. The tool creates one draft at a time. Clipboard failure leaves editable text selected for manual copying, and storage failure leaves the directory and composer usable.
