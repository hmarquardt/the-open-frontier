import { createHash } from 'node:crypto';
import { readFileSync } from 'node:fs';
import {
  CandidateRecordSchema,
  WatchlistSchema,
  assertPublicSafeJson,
} from '../../src/schemas/editorial-pipeline.ts';
import { findDuplicate, normalizeTextKey } from './dedupe.mjs';
import { setCandidate } from './state.mjs';

export const USER_AGENT =
  'TheOpenFrontier-EditorialPipeline/1.0 (+https://theopenfrontier.org)';

export async function politeFetch(url, { timeoutMs = 15000, fetchImpl = fetch } = {}) {
  const controller = new globalThis.AbortController();
  const timer = setTimeout(() => controller.abort(), timeoutMs);
  try {
    const res = await fetchImpl(url, {
      redirect: 'follow',
      signal: controller.signal,
      headers: {
        'user-agent': USER_AGENT,
        accept:
          'application/xml, text/xml, application/json, text/html, application/pdf;q=0.9, */*;q=0.8',
      },
    });
    const cfMitigated = res.headers.get('cf-mitigated');
    const datadome = res.headers.get('x-datadome-cid') || res.headers.get('x-dd-b');
    const contentType = res.headers.get('content-type') || '';
    const buf = Buffer.from(await res.arrayBuffer());
    const textSample = contentType.includes('pdf')
      ? ''
      : buf.subarray(0, 4096).toString('utf8');
    const isChallenge =
      res.status === 403 ||
      Boolean(cfMitigated) ||
      Boolean(datadome) ||
      /Just a moment\.\.\.|cf-browser-verification|challenges\.cloudflare\.com/i.test(
        textSample,
      );

    if (isChallenge) {
      return {
        ok: false,
        status: res.status || 403,
        accessStatus: 'access_blocked',
        contentType,
        buffer: buf,
        sha256: createHash('sha256').update(buf).digest('hex'),
        finalUrl: res.url || url,
        reason: cfMitigated
          ? `Cloudflare challenge (${cfMitigated})`
          : datadome
            ? 'DataDome anti-bot HTTP 403'
            : `HTTP ${res.status} access restricted`,
      };
    }
    if (!res.ok) {
      return {
        ok: false,
        status: res.status,
        accessStatus: 'error',
        contentType,
        buffer: buf,
        sha256: createHash('sha256').update(buf).digest('hex'),
        finalUrl: res.url || url,
        reason: `HTTP ${res.status}`,
      };
    }
    return {
      ok: true,
      status: res.status,
      accessStatus: 'ok',
      contentType,
      buffer: buf,
      sha256: createHash('sha256').update(buf).digest('hex'),
      finalUrl: res.url || url,
      reason: null,
    };
  } catch (error) {
    return {
      ok: false,
      status: 0,
      accessStatus: 'error',
      contentType: '',
      buffer: Buffer.alloc(0),
      sha256: null,
      finalUrl: url,
      reason: String(error?.message ?? error).slice(0, 200),
    };
  } finally {
    clearTimeout(timer);
  }
}

export function parseBillStatusXml(xml) {
  const pick = (tag, scope = xml) => {
    const m = scope.match(new RegExp(`<${tag}>([\\s\\S]*?)</${tag}>`));
    return m ? m[1].trim() : '';
  };
  const decode = (s) =>
    s
      .replace(/<!\[CDATA\[([\s\S]*?)\]\]>/g, '$1')
      .replace(/&amp;/g, '&')
      .replace(/&lt;/g, '<')
      .replace(/&gt;/g, '>')
      .replace(/&quot;/g, '"')
      .replace(/&#39;/g, "'")
      .replace(/\s+/g, ' ')
      .trim();

  const title = decode(pick('title'));
  const shortTitles = [
    ...xml.matchAll(
      /<titleType>Short Title\(s\)[^<]*<\/titleType>[\s\S]*?<title>([^<]+)<\/title>/g,
    ),
  ].map((m) => decode(m[1]));
  const introducedDate = decode(pick('introducedDate'));
  const updateDate = decode(pick('updateDate'));
  const legislationUrl = decode(pick('legislationUrl'));
  const latestActionScope = pick('latestAction');
  const latestActionDate = decode(pick('actionDate', latestActionScope));
  const latestActionText = decode(pick('text', latestActionScope));

  const sponsorScope = pick('sponsors');
  const sponsorFullName = decode(pick('fullName', sponsorScope));
  const cosponsors = [...xml.matchAll(/<cosponsors>[\s\S]*?<\/cosponsors>/g)].flatMap((blk) =>
    [...blk[0].matchAll(/<fullName>([^<]+)<\/fullName>/g)].map((m) => decode(m[1])),
  );

  const textVersionUrls = [...xml.matchAll(/<textVersions>[\s\S]*?<\/textVersions>/g)].flatMap(
    (blk) => [...blk[0].matchAll(/<url>([^<]+)<\/url>/g)].map((m) => m[1].trim()),
  );
  const cboItems = [...xml.matchAll(/<cboCostEstimates>[\s\S]*?<\/cboCostEstimates>/g)].flatMap(
    (blk) =>
      [...blk[0].matchAll(/<item>([\s\S]*?)<\/item>/g)].map((m) => ({
        pubDate: decode(pick('pubDate', m[1])),
        title: decode(pick('title', m[1])),
        url: decode(pick('url', m[1])),
        description: decode(pick('description', m[1])),
      })),
  );
  const actions = [...xml.matchAll(/<actions>[\s\S]*?<\/actions>/g)].flatMap((blk) =>
    [...blk[0].matchAll(/<item>([\s\S]*?)<\/item>/g)].map((m) => ({
      actionDate: decode(pick('actionDate', m[1])),
      text: decode(pick('text', m[1])),
      type: decode(pick('type', m[1])),
    })),
  );

  return {
    title,
    shortTitle: shortTitles[0] || null,
    introducedDate,
    updateDate,
    legislationUrl,
    latestActionDate,
    latestActionText,
    sponsorFullName,
    cosponsors,
    textVersionUrls,
    cboItems,
    actions,
  };
}

export function loadWatchlist(path = 'config/editorial-watchlist.json') {
  return WatchlistSchema.parse(JSON.parse(readFileSync(path, 'utf8')));
}

export function isDiscoveryDue(pipeline, now = new Date().toISOString(), force = false) {
  if (force || !pipeline.lastDiscoveryAt) return true;
  const elapsedMs = Date.parse(now) - Date.parse(pipeline.lastDiscoveryAt);
  return elapsedMs >= pipeline.discoveryIntervalMinutes * 60 * 1000;
}

export function decodeFeedText(value) {
  return String(value ?? '')
    .replace(/<!\[CDATA\[([\s\S]*?)\]\]>/g, '$1')
    .replace(/<[^>]+>/g, ' ')
    .replace(/&amp;nbsp;|&nbsp;|&#160;/gi, ' ')
    .replace(/&amp;/g, '&')
    .replace(/&lt;/g, '<')
    .replace(/&gt;/g, '>')
    .replace(/&quot;/g, '"')
    .replace(/&#39;/g, "'")
    .replace(/\s+/g, ' ')
    .trim();
}

export function slugify(value, maxLen = 72) {
  let slug = String(value ?? '')
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/^-+|-+$/g, '');
  if (!/^[a-z]/.test(slug)) {
    slug = `lead-${slug}`;
  }
  slug = slug.slice(0, maxLen).replace(/-+$/, '');
  return /^[a-z][a-z0-9]*(?:-[a-z0-9]+)*$/.test(slug) ? slug : 'lead-item';
}

function appendActionableNote(bundle, storyId, note, now) {
  const cand = bundle.candidates.get(storyId);
  if (!cand) return false;
  if (cand.actionableNotes.some((n) => n.id === note.id)) return false;
  setCandidate(bundle, {
    ...cand,
    updatedAt: now,
    actionableNotes: [...cand.actionableNotes, note],
  });
  return true;
}

export async function runDiscovery(
  bundle,
  inventory,
  {
    watchlistPath = 'config/editorial-watchlist.json',
    fetchImpl = fetch,
    now = new Date().toISOString(),
    force = false,
  } = {},
) {
  if (!isDiscoveryDue(bundle.pipeline, now, force)) {
    return { ran: false, discovered: [], notesAdded: 0, errors: [] };
  }

  const watchlist = loadWatchlist(watchlistPath);
  const discovered = [];
  let notesAdded = 0;
  const errors = [];
  const retrievalDate = now.slice(0, 10);

  for (const target of watchlist.targets) {
    if (target.kind === 'congress_bill') {
      const xmlUrl = `https://www.govinfo.gov/bulkdata/BILLSTATUS/${target.congress}/${target.chamber}/BILLSTATUS-${target.congress}${target.chamber}${target.number}.xml`;
      const res = await politeFetch(xmlUrl, { fetchImpl });
      if (!res.ok) {
        errors.push(`${target.id}: ${res.reason}`);
        continue;
      }
      const parsed = parseBillStatusXml(res.buffer.toString('utf8'));
      const billTitle = parsed.shortTitle || parsed.title || target.label;

      // Check existing candidate by storyId or duplicate fingerprint.
      const existingById = target.storyId ? bundle.candidates.get(target.storyId) : null;
      if (existingById) {
        // For existing candidates (e.g. PR #3 TRACE Act), detect substantive official updates without overwriting human/PR work.
        if (
          target.billKey === '119-hr-11301' &&
          parsed.textVersionUrls.length > 0 &&
          existingById.handoff?.knownLimitations.some((l) =>
            /no versions|zero versions/i.test(l),
          )
        ) {
          const added = appendActionableNote(
            bundle,
            existingById.storyId,
            {
              id: `text-available-${target.billKey}-v${parsed.textVersionUrls.length}`,
              createdAt: now,
              message: `GovInfo BILLSTATUS for H.R. 11301 now lists ${parsed.textVersionUrls.length} bill text version(s) (updated ${parsed.updateDate.slice(0, 10)}). Review whether to file revision 3 on PR #${existingById.submission.prNumber ?? 3} after checking the text.`,
              sourceUrl: xmlUrl,
              resolved: false,
            },
            now,
          );
          if (added) notesAdded++;
        }
        continue;
      }

      const leadStoryId = target.storyId || slugify(`${target.id}-${billTitle}`);
      const dup = findDuplicate(
        {
          storyId: leadStoryId,
          slug: leadStoryId,
          title: billTitle,
          billKeys: [
            target.billKey,
            ...(target.companionBillKey ? [target.companionBillKey] : []),
          ],
          anchorUrls: [xmlUrl, parsed.legislationUrl].filter(Boolean),
        },
        inventory,
        bundle,
      );
      if (dup.duplicate) {
        if (dup.matchedBy?.startsWith('candidate') && dup.target) {
          const targetCand = bundle.candidates.get(dup.target);
          if (
            targetCand &&
            parsed.latestActionDate > targetCand.discoveredAt.slice(0, 10) &&
            parsed.latestActionText
          ) {
            const added = appendActionableNote(
              bundle,
              dup.target,
              {
                id: `action-${target.billKey}-${parsed.latestActionDate}`,
                createdAt: now,
                message: `New legislative action recorded for ${target.billKey} on ${parsed.latestActionDate}: ${parsed.latestActionText}`,
                sourceUrl: xmlUrl,
                resolved: false,
              },
              now,
            );
            if (added) notesAdded++;
          }
        }
        continue;
      }

      const candidate = CandidateRecordSchema.parse({
        schemaVersion: 1,
        storyId: leadStoryId,
        slug: leadStoryId,
        title: `${billTitle} (${target.congress}th Congress)`,
        category: target.category,
        state: 'discovered',
        discoveredAt: now,
        updatedAt: now,
        leadOrigin: `watchlist:${target.id}`,
        fingerprints: {
          billKeys: [
            target.billKey,
            ...(target.companionBillKey ? [target.companionBillKey] : []),
          ],
          anchorUrls: [xmlUrl, parsed.legislationUrl].filter(Boolean),
          normalizedHeadline: normalizeTextKey(billTitle),
        },
        sources: [
          {
            url: xmlUrl,
            title: `${billTitle} official BILLSTATUS XML`,
            kind: 'public_record',
            publisher: 'U.S. Government Publishing Office / Library of Congress',
            retrievalDate,
            httpStatus: res.status,
            sha256: res.sha256,
            accessStatus: 'ok',
            summary: `Official BILLSTATUS XML: sponsor ${parsed.sponsorFullName || 'unknown'}, latest action ${parsed.latestActionDate} (${parsed.latestActionText}).`,
            metadata: {
              ...parsed,
              billKey: target.billKey,
              congress: target.congress,
              chamber: target.chamber,
              number: target.number,
              supplementalUrls: target.supplementalUrls,
            },
          },
        ],
        handoff: null,
        submission: {
          branch: null,
          base: 'main',
          prNumber: null,
          prUrl: null,
          submittedInputSha: null,
          validatedHeadSha: null,
          validationRunUrl: null,
          revision: 0,
          reviewSummary: null,
        },
        retries: {
          count: 0,
          maxAttempts: 3,
          lastError: null,
          lastFailureKind: null,
          nextRetryAfter: null,
        },
        actionableNotes: [],
        history: [
          {
            from: null,
            to: 'discovered',
            at: now,
            actor: 'editorial-discover',
            reason: `Discovered official primary record via watchlist target ${target.id}`,
          },
        ],
      });
      assertPublicSafeJson(candidate);
      setCandidate(bundle, candidate);
      discovered.push(candidate.storyId);
    } else if (target.kind === 'federal_register_query') {
      const res = await politeFetch(target.url, { fetchImpl });
      if (!res.ok) {
        errors.push(`${target.id}: ${res.reason}`);
        continue;
      }
      let json;
      try {
        json = JSON.parse(res.buffer.toString('utf8'));
      } catch (err) {
        errors.push(`${target.id}: invalid JSON (${String(err?.message ?? err)})`);
        continue;
      }
      for (const doc of json.results ?? []) {
        const docTitle = String(doc.title ?? '').trim();
        const docUrl = String(doc.html_url ?? '').trim();
        const pubDate = String(doc.publication_date ?? '').trim();
        const docNum = String(doc.document_number ?? '').trim();
        if (!docTitle || !docUrl.startsWith('https://') || !docNum) continue;
        // Require at least one AI-governance keyword AND open/frontier relevance in title/abstract.
        const hay = `${docTitle} ${doc.abstract ?? ''}`.toLowerCase();
        const matchesAi =
          hay.includes('artificial intelligence') || hay.includes('frontier model');
        const matchesKeyword = target.keywords.some((kw) => hay.includes(kw.toLowerCase()));
        if (!matchesAi || !matchesKeyword) continue;
        // Only surface documents published on or after 2026-12-09 to avoid historical backfill noise.
        if (pubDate && pubDate < '2026-12-09') continue;

        const leadStoryId = slugify(`fr-${docNum}-${docTitle}`);
        const dup = findDuplicate(
          {
            storyId: leadStoryId,
            slug: leadStoryId,
            title: docTitle,
            billKeys: [],
            anchorUrls: [docUrl],
          },
          inventory,
          bundle,
        );
        if (dup.duplicate) continue;

        try {
          const candidate = CandidateRecordSchema.parse({
            schemaVersion: 1,
            storyId: leadStoryId,
            slug: leadStoryId,
            title: docTitle.slice(0, 195),
            category: target.category,
            state: 'discovered',
            discoveredAt: now,
            updatedAt: now,
            leadOrigin: `watchlist:${target.id}`,
            fingerprints: {
              billKeys: [],
              anchorUrls: [docUrl],
              normalizedHeadline: normalizeTextKey(docTitle),
            },
            sources: [
              {
                url: docUrl,
                title: docTitle.slice(0, 295),
                kind: 'regulatory_filing',
                publisher: 'Federal Register',
                retrievalDate,
                publicationDate: /^\d{4}-\d{2}-\d{2}$/.test(pubDate) ? pubDate : undefined,
                httpStatus: res.status,
                sha256: res.sha256,
                accessStatus: 'ok',
                summary: String(doc.abstract || docTitle).slice(0, 1180),
                metadata: {
                  documentNumber: docNum,
                  agencies: (doc.agencies ?? []).map((a) => a.name).filter(Boolean),
                  type: doc.type,
                },
              },
            ],
            handoff: null,
            submission: {
              branch: null,
              base: 'main',
              prNumber: null,
              prUrl: null,
              submittedInputSha: null,
              validatedHeadSha: null,
              validationRunUrl: null,
              revision: 0,
              reviewSummary: null,
            },
            retries: {
              count: 0,
              maxAttempts: 3,
              lastError: null,
              lastFailureKind: null,
              nextRetryAfter: null,
            },
            actionableNotes: [],
            history: [
              {
                from: null,
                to: 'discovered',
                at: now,
                actor: 'editorial-discover',
                reason: `Discovered Federal Register document ${docNum}`,
              },
            ],
          });
          setCandidate(bundle, candidate);
          discovered.push(candidate.storyId);
        } catch (err) {
          errors.push(
            `${target.id} item skipped (${leadStoryId}): ${String(err?.message ?? err).slice(0, 160)}`,
          );
        }
      }
    } else if (target.kind === 'govinfo_bills_rss') {
      const res = await politeFetch(target.url, { fetchImpl });
      if (!res.ok) {
        errors.push(`${target.id}: ${res.reason}`);
        continue;
      }
      const rss = res.buffer.toString('utf8');
      for (const itemMatch of rss.matchAll(/<item>([\s\S]*?)<\/item>/g)) {
        const item = itemMatch[1];
        const title = decodeFeedText(item.match(/<title>([\s\S]*?)<\/title>/)?.[1] ?? '');
        const link = (item.match(/<link>([\s\S]*?)<\/link>/)?.[1] ?? '').trim();
        if (!title || !link.startsWith('https://')) continue;
        const lower = title.toLowerCase();
        if (!target.keywords.some((kw) => lower.includes(kw.toLowerCase()))) continue;

        const billMatch = link.match(/BILLS-(\d+)(hr|s|hjres|sjres)(\d+)/i);
        const billKeys = billMatch
          ? [`${billMatch[1]}-${billMatch[2].toLowerCase()}-${billMatch[3]}`]
          : [];
        const leadStoryId = slugify(billKeys[0] ? `${billKeys[0]}-${title}` : title);
        const dup = findDuplicate(
          {
            storyId: leadStoryId,
            slug: leadStoryId,
            title,
            billKeys,
            anchorUrls: [link],
          },
          inventory,
          bundle,
        );
        if (dup.duplicate) continue;

        try {
          const candidate = CandidateRecordSchema.parse({
            schemaVersion: 1,
            storyId: leadStoryId,
            slug: leadStoryId,
            title: title.slice(0, 195),
            category: 'legislation',
            state: 'discovered',
            discoveredAt: now,
            updatedAt: now,
            leadOrigin: `watchlist:${target.id}`,
            fingerprints: {
              billKeys,
              anchorUrls: [link],
              normalizedHeadline: normalizeTextKey(title),
            },
            sources: [
              {
                url: link,
                title: title.slice(0, 295),
                kind: 'public_record',
                publisher: 'U.S. Government Publishing Office',
                retrievalDate,
                httpStatus: res.status,
                sha256: res.sha256,
                accessStatus: 'ok',
                summary: `GovInfo Congressional Bills RSS item: ${title}`.slice(0, 1180),
              },
            ],
            handoff: null,
            submission: {
              branch: null,
              base: 'main',
              prNumber: null,
              prUrl: null,
              submittedInputSha: null,
              validatedHeadSha: null,
              validationRunUrl: null,
              revision: 0,
              reviewSummary: null,
            },
            retries: {
              count: 0,
              maxAttempts: 3,
              lastError: null,
              lastFailureKind: null,
              nextRetryAfter: null,
            },
            actionableNotes: [],
            history: [
              {
                from: null,
                to: 'discovered',
                at: now,
                actor: 'editorial-discover',
                reason: `Discovered GovInfo RSS item ${billKeys[0] || leadStoryId}`,
              },
            ],
          });
          setCandidate(bundle, candidate);
          discovered.push(candidate.storyId);
        } catch (err) {
          errors.push(
            `${target.id} item skipped (${leadStoryId}): ${String(err?.message ?? err).slice(0, 160)}`,
          );
        }
      }
    } else if (target.kind === 'whitehouse_presidential_actions_rss') {
      const res = await politeFetch(target.url, { fetchImpl });
      if (!res.ok) {
        errors.push(`${target.id}: ${res.reason}`);
        continue;
      }
      const rss = res.buffer.toString('utf8');
      for (const itemMatch of rss.matchAll(/<item>([\s\S]*?)<\/item>/g)) {
        const item = itemMatch[1];
        const title = decodeFeedText(item.match(/<title>([\s\S]*?)<\/title>/)?.[1] ?? '');
        const link = (item.match(/<link>([\s\S]*?)<\/link>/)?.[1] ?? '').trim();
        const pubDateRaw = decodeFeedText(
          item.match(/<pubDate>([\s\S]*?)<\/pubDate>/)?.[1] ?? '',
        );
        const parsedPubMs = pubDateRaw ? Date.parse(pubDateRaw) : NaN;
        const pubDateIso = Number.isFinite(parsedPubMs)
          ? new Date(parsedPubMs).toISOString().slice(0, 10)
          : undefined;
        if (!title || !link.startsWith('https://')) continue;
        if (target.minPubDate && pubDateIso && pubDateIso < target.minPubDate) continue;

        const descText = decodeFeedText(
          item.match(/<description>([\s\S]*?)<\/description>/)?.[1] ?? '',
        );
        const contentText = decodeFeedText(
          item.match(/<content:encoded>([\s\S]*?)<\/content:encoded>/)?.[1] ?? '',
        );
        const bodyText = contentText || descText;
        const hay = `${title} ${bodyText}`.toLowerCase();
        const matchesKeyword = target.keywords.some((kw) => {
          const needle = kw.toLowerCase();
          if (needle === 'super intelligence') {
            return /\bsuper\s+intelligence\b/i.test(hay);
          }
          return hay.includes(needle);
        });
        if (!matchesKeyword) continue;

        const subjectMatch = bodyText.match(
          /SUBJECT:\s*(.+?)(?=\s+(?:By the authority|Section\s+1\.|MEMORANDUM\s+FOR)\b|$)/i,
        );
        const subject = subjectMatch?.[1]?.trim();
        const displayTitle = subject
          ? `${title}: ${subject}`.slice(0, 195)
          : title.slice(0, 195);
        const pathSeg = new URL(link).pathname.split('/').filter(Boolean).pop() || '';
        const leadStoryId = slugify(pathSeg || title);
        const dup = findDuplicate(
          {
            storyId: leadStoryId,
            slug: leadStoryId,
            title: displayTitle,
            billKeys: [],
            anchorUrls: [link],
          },
          inventory,
          bundle,
        );
        if (dup.duplicate) continue;

        try {
          const candidate = CandidateRecordSchema.parse({
            schemaVersion: 1,
            storyId: leadStoryId,
            slug: leadStoryId,
            title: displayTitle,
            category: target.category,
            state: 'discovered',
            discoveredAt: now,
            updatedAt: now,
            leadOrigin: `watchlist:${target.id}`,
            fingerprints: {
              billKeys: [],
              anchorUrls: [link],
              normalizedHeadline: normalizeTextKey(displayTitle),
            },
            sources: [
              {
                url: link,
                title: displayTitle,
                kind: 'primary_document',
                publisher: 'The White House',
                retrievalDate,
                publicationDate: pubDateIso,
                httpStatus: 0,
                accessStatus: 'pending',
                summary: `White House Presidential Actions RSS item: ${displayTitle}`.slice(
                  0,
                  1180,
                ),
              },
            ],
            handoff: null,
            submission: {
              branch: null,
              base: 'main',
              prNumber: null,
              prUrl: null,
              submittedInputSha: null,
              validatedHeadSha: null,
              validationRunUrl: null,
              revision: 0,
              reviewSummary: null,
            },
            retries: {
              count: 0,
              maxAttempts: 3,
              lastError: null,
              lastFailureKind: null,
              lastFailedStage: null,
              nextRetryAfter: null,
            },
            actionableNotes: [],
            history: [
              {
                from: null,
                to: 'discovered',
                at: now,
                actor: 'editorial-discover',
                reason: `Discovered White House presidential action ${leadStoryId}`,
              },
            ],
          });
          assertPublicSafeJson(candidate);
          setCandidate(bundle, candidate);
          discovered.push(candidate.storyId);
        } catch (err) {
          errors.push(
            `${target.id} item skipped (${leadStoryId}): ${String(err?.message ?? err).slice(0, 160)}`,
          );
        }
      }
    }
  }

  bundle.pipeline.lastDiscoveryAt = now;
  return { ran: true, discovered, notesAdded, errors };
}
