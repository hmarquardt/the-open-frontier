# Domain Registration Record — theopenfrontier.org

Registration of `theopenfrontier.org` through the existing Elastic Banana
Cloudflare account. Authorized by the owner with a maximum initial spend of
USD 15.00 for one year.

Scope of this document: **registration record only.** No website, Worker, DNS
record, or other infrastructure has been deployed or configured.

## Summary

| Field                    | Value                                                          |
| ------------------------ | -------------------------------------------------------------- |
| Domain                   | `theopenfrontier.org`                                          |
| Registration status      | Active — registration workflow `succeeded` (`completed: true`) |
| Registrar                | Cloudflare, Inc. (IANA registrar ID `1910`)                    |
| Registry                 | Public Interest Registry (`.org`)                              |
| Registered at (UTC)      | 2026-12-09T00:50:38Z                                           |
| Expires at (UTC)         | 2027-12-09T00:50:38Z                                           |
| Registration term        | 1 year                                                         |
| Quoted first-year cost   | USD 8.50                                                       |
| Renewal price (per year) | USD 11.20                                                      |
| Auto-renewal             | Enabled                                                        |
| WHOIS privacy            | Enabled — `privacy_mode: redaction`                            |
| Transfer lock            | Enabled (`clientTransferProhibited`)                           |
| Cloudflare zone ID       | `e31a1c162d3ed1b525dbae1d2b1cf719`                             |
| Zone status              | `active` (activated 2026-12-09T00:50:42Z)                      |
| Assigned nameservers     | `fattouche.ns.cloudflare.com`, `magnolia.ns.cloudflare.com`    |
| DNS records in zone      | 0 (none created)                                               |

## Method

Registration was performed through the **Cloudflare Registrar API** (beta
registration endpoint), not the dashboard:

- `POST /accounts/{account_id}/registrar/domain-check` — authoritative registry
  availability and pricing check.
- `POST /accounts/{account_id}/registrar/registrations` — billable registration,
  called exactly once.

Credentials were reused from the established private location outside any
repository (`~/.config/elasticbanana/cloudflare.env`), supplying the account ID
and an existing API token. No new API token was created and no token permissions
were expanded. Credential values, the account ID, payment information, and
registrant details are deliberately omitted from this document.

The request used Cloudflare's **express mode**, so the account's existing
default address book entry supplied the registrant contact, and the account's
default payment method was charged:

```json
{
  "domain_name": "theopenfrontier.org",
  "years": 1,
  "auto_renew": true,
  "privacy_mode": "redaction"
}
```

Response: `201 Created`, `state: succeeded`, `completed: true`.

## Pre-registration evidence

`domain-check` (real-time registry query, not cached search) returned:

```json
{
  "name": "theopenfrontier.org",
  "registrable": true,
  "tier": "standard",
  "pricing": { "currency": "USD", "registration_cost": "8.50", "renewal_cost": "11.20" }
}
```

- `tier: standard` — not a premium domain, so the standard (non-premium) path applied.
- Registry RDAP returned HTTP `404` immediately before purchase, confirming the
  domain was genuinely unregistered.
- Account held 3 of the 500 permitted domains before this purchase.

## Post-registration verification

**Cloudflare Registrar** — `GET /registrar/registrations/theopenfrontier.org`:

```json
{
  "domain_name": "theopenfrontier.org",
  "status": "active",
  "created_at": "2026-12-09T00:50:38Z",
  "expires_at": "2027-12-09T00:50:38Z",
  "auto_renew": true,
  "privacy_mode": "redaction",
  "locked": true
}
```

**Independent registry verification** — RDAP via the PIR registry endpoint
(`https://rdap.publicinterestregistry.org/rdap/domain/theopenfrontier.org`,
HTTP `200`) and `rdap.org` (HTTP `200`) agree with Cloudflare:

- registrar handle `1910`, `fn: "Cloudflare, Inc."`
- status: `client transfer prohibited`, `add period`
- registration event `2026-12-09T00:50:38.344Z`
- expiration event `2027-12-09T00:50:38.344Z` (matches Cloudflare exactly)
- nameservers: `fattouche.ns.cloudflare.com`, `magnolia.ns.cloudflare.com`

**WHOIS redaction verified:** the published RDAP response contains exactly one
entity — the registrar. No registrant, administrative, or technical entity is
published, so no private registrant details are exposed publicly.

## Renewal details

- Next renewal due: **2027-12-09T00:50:38Z**
- Renewal price: **USD 11.20/year** (registry rate, subject to change at renewal)
- Auto-renewal: **enabled**. Cloudflare may charge the account's default payment
  method up to 30 days before expiry (on or after approximately 2027-11-09Z).
  The renewal amount is within the owner's USD 15.00 ceiling.
- Renewals are **not** available through the Registrar API beta; manage them in
  `https://dash.cloudflare.com/<account_id>/domains/registrations`.
- To change auto-renewal via API: `PATCH /registrar/registrations/theopenfrontier.org`.

## Cost accounting and evidence limits

- The **quoted** first-year charge is USD 8.50. Applicable sales tax may be added
  at invoicing; the maximum authorized total is USD 15.00.
- The **actual invoiced amount could not be confirmed via API**: both
  `GET /accounts/{id}/billing/profile` and `GET /accounts/{id}/billing/history`
  returned HTTP `403 Authentication error` with the existing token. Those
  responses prove only that this token lacks Billing read scope. They are not
  evidence that a payment method is missing or that the charge failed — the
  registration is confirmed by the registry itself.
- Only one billable request was submitted; no retries were issued.
- No registrant contact data can be read or updated through the API beta
  (contact updates are a documented limitation), so the use of the account's
  default address book entry is inferred from express-mode behavior rather than
  independently read.

## Infrastructure left untouched

- No DNS records created in `theopenfrontier.org` (zone is active with 0 records).
- No Workers, Pages projects, R2 buckets, or additional services provisioned.
- No existing domains, DNS records, Workers, or sibling-project infrastructure
  modified. All other zones were inspected read-only.

## Required owner actions

1. Verify the invoice amount and tax in **Billing → Invoices** in the Cloudflare
   dashboard, since the API token cannot read billing data.
2. Confirm the registrant contact shown for the domain matches the intended
   Elastic Banana default address book entry.
3. Confirm auto-renewal should remain enabled (renewal USD 11.20/year from
   2027-12-09) — disable it if an annual recurring charge is not wanted.
