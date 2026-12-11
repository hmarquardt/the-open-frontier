# Civic Response

The correspondence hub lives at `/civic-response/` and is labelled **Contact Your Legislators** in the primary navigation and footer. It pairs an evidence-backed policy library with an official congressional directory and a reader-controlled correspondence composer. The December 2026 governance timeline demonstrates the optional article panel using the AB 1 status already in the evidence corpus and a verified state address-lookup link. The California bill status is dated December 9. The official bill server returned HTTP 403 on the December 11 recheck, so the panel retains the earlier verification date. The committee eligibility date in the bill history is a procedural date, not a public comment deadline.

## Reader journey

The tools are only useful if they are reachable from the legislation a reader is already reading, so the journey is defined from the outside in and verified in that order.

1. **Legislation Tracker.** Every tracked bill row carries the official bill, the coverage we published about it, the offices that can act on it, and a message draft. The recipient path is chosen by jurisdiction: a California row offers the verified California lookup itself, next to "Find your state legislators". Rows link on the tracker's own stable ids (`ab-1-assure-act`), not on titles.
2. **Article panel.** A legislative article renders the civic panel immediately after its introduction — headline, standfirst, byline — and before the first section of the body, with a second compact entry point after the body. The only contact link is never at the foot of a long piece.
3. **State bills route to the state legislature.** The hub opens with the verified jurisdiction lookup as the primary recipient path (for both tracked California bills, `findyourrep.legislature.ca.gov`, checked 2026-12-11, EV-10008). A state draft can be prepared, edited and copied without selecting any federal office, and the draft is addressed to a state legislator until the reader chooses their own.
4. **The federal directory is a separate resource.** For state legislation the congressional directory is preserved under its own disclosure, labelled as a separate resource with a note that federal offices are not the recipients for the bill. Federal offices are not offered as the default selector, and their cards stop offering "Use in composer" while a state bill is in context.
5. **Federal bills use the congressional lookup.** With no bill, or a federal bill, the state/district lookup is the primary path: choose a state and a _confirmed_ House district and the page presents both U.S. senators and the House representative, grouped and labelled. State and district are the only inputs; no address, ZIP code or geolocation is read.
6. **Context-aware correspondence.** `?bill=<stable id>` carries the identifier, jurisdiction, session, status, lifecycle, provisions with their sources, related coverage and the bill's policy topics into the composer. Those topics appear expanded, each with its sourced facts and limitations, and each suggested question is an editable field. Nothing is selected and no stance is chosen for the reader.
7. **Drafting and lifecycle.** The reader may indicate support, a concern, a request for clarification, or simply write their own position; the stance sentence is generated only from that explicit choice and is editable. Only the questions the reader ticks, with their edits, enter the draft. Actions that read as current legislative business are gated by the same freshness and congressional-lifecycle rules as participation channels: a historical proceeding states that it is historical and its active actions close.

## Directory maintenance

The [January transition runbook](congressional-transition.md) covers automated refresh, source checks, fallback behavior and release review.

The initial federal snapshot contains 438 occupied House seats, three recorded House vacancies and 100 senators. It records each source’s publication date where available, the retrieval date and a source for each displayable contact channel.

- The [House Clerk roster](https://clerk.house.gov/xml/lists/MemberData.xml) supplies seats, officeholders, phones and committee assignments. The [official House directory](https://www.house.gov/representatives) supplies office sites. House contact pages are links published on the matching official office website.
- The [Senate contact feed](https://www.senate.gov/general/contact_information/senators_cfm.xml) and [Senate assignment feed](https://www.senate.gov/legislative/LIS_MEMBER/cvc_member_data.xml) are joined by Bioguide ID.
- An office website, official chamber directory or the Capitol switchboard supplies a fallback when a contact page is absent. The initial snapshot has no verified constituent email address. The composer offers mail-client handoff when a current office record carries an explicitly verified constituent email.
- After a source date ages past 30 days, the directory labels affected rows as stale and sends readers to the chamber directory for current contact details. At the end of the Congress, the hub stops displaying the outgoing roster. The page displays dated links to the official feeds. Committee filtering does not establish jurisdiction over a bill.
- Run `python3 scripts/refresh-civic-directory.py` and `npx prettier --write src/data/civic/directory.json`. Review the JSON diff, especially vacancies, name conflicts, websites and contact links. Run the repository checks and get the owner’s release approval. The refresh script uses the Python standard library and does not run in a reader’s browser or during a regular build.

The original Common Capacity artifact was reviewed at Junk Drawer commit `7e5254fd9771b14ac68b3ffc7944e687059f1ece`. This integration carries forward its directory filters, reader-defined position, local actions and official handoff. For constituent resolution, readers select a known state and district or use the official House lookup on its own site when a street address is needed. The tool handles no address, ZIP code or geolocation.

## Jurisdiction lookups

`src/data/civic/jurisdictions.json` (`schema_version: 1`) records the official lookup for a jurisdiction, keyed by the name in `legislation.json`. It exists so the recipient path is a fact about the jurisdiction, not a property of whichever article happened to carry metadata: every California bill resolves the same California Legislature lookup, with its evidence record and the date we checked it. A lookup's channels must resolve to a verified primary evidence record in the civic library, and the channel value must equal that record's source, so an unverified link can never become a recipient path. Adding a jurisdiction means adding a record here and an evidence item for it — not editing each bill.

## Legislative freshness and lifecycle

`src/scripts/civic-lifecycle.ts` runs on the article, tracker and hub pages and is the single implementation of the dated-record rules:

- A `[data-civic-congress]` element is re-evaluated against the clock. Its `[data-civic-proceeding-status]` sentence states the current state, and both participation actions (`data-civic-proceeding-actions`) and actions that read as current business (`data-civic-active-actions`) close unless the proceeding is pending **and** the record is inside the 31-day freshness window.
- A channel is hidden when its own check date ages past that window, including state lookup channels, which have no congressional record to gate them.
- A state bill carries no congressional attributes, so nothing gates its actions: writing to a state legislature is not congressional business. Its dated status is still shown.
- At the January rollover an open tab closes the affected actions and says "This Congress has ended. This is a historical legislative record." The same sentence is rendered at build time for a record that was already historical.

## Schemas and review

| Data                    | Version and validation                                                                                                                                                                                                                                                                                |
| ----------------------- | ----------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| Civic library           | `src/data/civic/library.json` uses `schema_version: 1`. Each topic cites evidence records using the standard evidence schema, includes a revision history and distinguishes source-backed facts from competing editorial interpretations.                                                             |
| Jurisdiction lookups    | `src/data/civic/jurisdictions.json` uses `schema_version: 1`. One record per jurisdiction with its official channels, each carrying a check date and a verified primary evidence record, plus a revision trail.                                                                                       |
| Congressional directory | `src/data/civic/directory.json` uses `schema_version: 2`. Each Congress has a revision and a half-open effective interval, independent chamber sources, confirmed offices, explicit vacancies and pending identities. Prior Congresses stay in the file and Git preserves earlier revisions.          |
| Legislation record      | `src/data/legislation.json` uses `schema_version: 1` and now carries a required `officialRecord` (`label`, `.gov` `url`, `evidence`). The citation must also be cited by the bill, and `checkEvidentiaryRules` requires the URL to equal that evidence record's `sourceUrl`.                          |
| Article civic panel     | Add optional `civicResponse` with `version: 1` and `billId` to frontmatter. The published article route resolves `billId` against the tracker and fails the build if the bill is unknown, the identifier does not name its bill number, or the jurisdiction kind contradicts the bill's jurisdiction. |
| Editorial handoff       | A v1 submission can include the same optional `civicResponse` object. The importer checks that every civic citation resolves to verified primary evidence supplied with the handoff. It copies the object into draft frontmatter and calls it out in the approval packet.                             |

The [machine-readable v1 handoff contract](../editorial/handoff-v1.schema.json) includes the extension. The article and intake code share the runtime schema in `src/schemas/civic.ts`. The optional object has these fields:

- `billId`, the tracker record this metadata belongs to. Articles, tracker rows and the correspondence context are joined on this value and never on a title.
- `identifier`, `jurisdiction` (kind, code and name), `status`, and `verifiedOn` for the filed policy and the verification date of its status.
- `evidence` for status and policy sources, `provisions` for claims with their own sources, and `topics` for known civic library IDs.
- `channels` for an official office, action label, kind, target, verification date and evidence ID. Targets are official HTTPS government URLs, published government email addresses or international phone numbers.
- For federal legislation, optional `congressional` adds `congress`, `session` (of the cited record), `measure` (for example `hr`), `number`, `state` (`pending`, `closed` or `enacted`) and an optional sourced `endsAt` instant in UTC. The ordinary `identifier` remains the display label. Legacy federal records without the extension render as dated and omit proceeding-specific actions.
- `deadlines` for date-only public participation deadlines with an official notice, label and evidence ID. The page marks passed dates and asks readers to confirm the cutoff with the issuing office. An empty list makes no deadline claim.

The jurisdiction vocabulary covers federal and state legislatures, federal regulators and other public authorities. The browsable member directory currently covers Congress. Future state or consultation coverage can use the same article channel and deadline model. The article panel shares the article’s publication gate. Intake prepares a draft with pending owner approval. Adding civic information to an existing article requires the same evidence and release review as the article.

## Verification

`npm test` covers the schema, the join and the draft builder: `tests/civic-context.test.ts` asserts that the published AB 1 article resolves to its tracker record, that a bill without editorial metadata returns `contextSource: 'record'` with no invented topics, that mismatched identifiers and jurisdictions throw, and that coverage lists every published article citing the same bill. `tests/content.test.ts` refuses a published `civicResponse` without a tracked `billId`.

`npm run check:browser` drives the journey from `/legislation-tracker/` at 1440px and 390px: it follows "Find your legislators", selects a state and confirmed district, checks the grouped senators and representative, then returns to the tracker and follows "Prepare a message about this bill". It asserts that the bill identifier, jurisdiction, provisions, sources and expanded discussion points are present; that no stance and no question is preselected; that an edited question reaches the draft and an unticked one does not; that copy and download work without a network request; that only state and district can be stored; that a stale roster and an unavailable browser store leave the tools usable; and that a congressional rollover clears the recipient while preserving an unsent draft. Screenshots are written to `artifacts/screenshots/`; the committed journey images are in [`docs/screenshots/civic-correction/`](screenshots/civic-correction/).

The published corpus tracks California bills only, so the federal branch is verified against [`tests/fixtures/federal-bill.json`](../tests/fixtures/federal-bill.json). That file is a fixture with no research content, marked as such in its own contents, never imported by `src/` and never included in a build; the browser check injects its generated view into the page's data block over the local server. Adding a real federal bill to the tracker would replace it, not extend it.

The browser check also asserts that every `#civic-EV-…` link in the article panel resolves to a listed citation — participation-channel and deadline evidence included, which is the case that used to dangle — that a state tracker row carries the verified state lookup and no congressional lifecycle, that federal cards stop offering "Use in composer" while a state bill is in context, that a state message can be built and copied with no federal office selected, and that a rollover closes `data-civic-active-actions` as well as participation channels.

## Pending editorial candidates

The pending editorial candidates (`editorial/trace-act-ai-platform-registration` and `editorial/black-forest-labs-house-ai-policy-testimony`, plus the revisions in `editorial/examples/`) carry no `civicResponse`. Nothing in this change touches them, and no migration is required for either: their handoff payloads validate against the current v1 contract and their articles carry no civic metadata to join.

A candidate that _does_ add civic metadata would need two things before it can publish, and both are enforced rather than advisory:

1. `civicResponse.billId` naming an existing tracker record. Without it the metadata still parses (v1 compatibility) but `buildCivicBillView` refuses it with "has no billId; add the tracker record id before publishing".
2. A tracker record for the bill. If the bill is not in `src/data/legislation.json`, the article route stops the build instead of rendering an action that leads nowhere. Adding the record means the full evidence rules: an `officialRecord` whose citation resolves, at least one primary evidence record, and a revision entry.

`tests/civic-context.test.ts` keeps both halves honest: v1 metadata without a bill id must still validate, and the join must refuse it.

## Privacy assessment

The composer uses in-memory controls without a submitting form. The optional browser preference stores only the state and district when readers opt in. Position, context, questions, drafts, subject, selected topics, stance and recipients are never written to browser storage. Build, edit, filter, copy and download actions issue no network requests. The site’s existing pageview instrumentation does not read composer fields. Its CSP, DNT and GPC policies apply as before.

A user may explicitly follow an official site, open a local mail draft addressed to an office's published constituent email, or invoke the device telephone handler. Contact-page links contain no draft data. Mail-draft content goes to the selected mail app when explicitly invoked. Offsite forms, browser extensions, operating-system clipboards and downloaded files have their own privacy behavior. The tool creates one draft at a time. Clipboard failure leaves editable text selected for manual copying, and storage failure leaves the directory and composer usable.
