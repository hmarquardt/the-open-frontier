import { execFileSync } from 'node:child_process';
import { mkdtempSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { CandidateRecordSchema } from '../../src/schemas/editorial-pipeline.ts';
import { parseBillStatusXml, politeFetch } from './discover.mjs';
import { applyTransition, recordFailureOrEscalate, setCandidate } from './state.mjs';

function extractTextFromPdfBuffer(buf) {
  const dir = mkdtempSync(join(tmpdir(), 'of-pdf-'));
  const pdfPath = join(dir, 'doc.pdf');
  try {
    writeFileSync(pdfPath, buf);
    try {
      return execFileSync('pdftotext', [pdfPath, '-'], {
        encoding: 'utf8',
        maxBuffer: 8 * 1024 * 1024,
      });
    } catch {
      return execFileSync(
        'python3',
        [
          '-c',
          'import sys, pypdf; r = pypdf.PdfReader(sys.argv[1]); print("\\n".join(p.extract_text() or "" for p in r.pages))',
          pdfPath,
        ],
        { encoding: 'utf8', maxBuffer: 8 * 1024 * 1024 },
      );
    }
  } catch {
    return '';
  } finally {
    rmSync(dir, { recursive: true, force: true });
  }
}

function stripHtmlToText(html) {
  return html
    .replace(/<script[\s\S]*?<\/script>|<style[\s\S]*?<\/style>/gi, ' ')
    .replace(/<[^>]+>/g, '\n')
    .replace(/&amp;/g, '&')
    .replace(/&lt;/g, '<')
    .replace(/&gt;/g, '>')
    .replace(/&quot;/g, '"')
    .replace(/&#39;|&#039;|&#8217;/g, "'")
    .replace(/&#8220;|&#8221;/g, '"')
    .replace(/&#8211;/g, '–')
    .replace(/&#8212;/g, '—')
    .replace(/&nbsp;/g, ' ')
    .replace(/\n\s*\n+/g, '\n')
    .trim();
}

function inferKindAndPublisher(url) {
  const host = new URL(url).hostname.toLowerCase();
  if (host.endsWith('whitehouse.gov')) {
    return { kind: 'primary_document', publisher: 'The White House' };
  }
  if (host.endsWith('presidency.ucsb.edu')) {
    return {
      kind: 'public_record',
      publisher: 'The American Presidency Project (UC Santa Barbara)',
    };
  }
  if (host.endsWith('cisa.gov')) {
    return {
      kind: 'primary_document',
      publisher: 'Cybersecurity and Infrastructure Security Agency (CISA)',
    };
  }
  if (host.endsWith('nist.gov')) {
    return {
      kind: 'primary_document',
      publisher: 'National Institute of Standards and Technology (NIST)',
    };
  }
  if (host.endsWith('gov.ca.gov')) {
    return { kind: 'primary_document', publisher: 'Office of Governor Gavin Newsom' };
  }
  if (host.endsWith('govinfo.gov') || host.endsWith('congress.gov')) {
    return {
      kind: 'public_record',
      publisher: 'Library of Congress / U.S. Government Publishing Office',
    };
  }
  if (host.endsWith('cbo.gov')) {
    return { kind: 'public_record', publisher: 'Congressional Budget Office' };
  }
  if (host.endsWith('senate.gov') || host.endsWith('house.gov')) {
    return { kind: 'primary_document', publisher: `Official Congressional Office (${host})` };
  }
  if (host.endsWith('federalregister.gov')) {
    return { kind: 'regulatory_filing', publisher: 'Federal Register' };
  }
  return { kind: 'other', publisher: host };
}

/**
 * Verifies primary sources for a candidate in `discovered` / `verifying_primary`
 * (or retryable `blocked_source`). Records HTTP 403/anti-bot challenges honestly as
 * `access_blocked` and never bypasses access controls.
 */
export async function verifyCandidateSources(
  bundle,
  storyId,
  { fetchImpl = fetch, now = new Date().toISOString() } = {},
) {
  let cand = bundle.candidates.get(storyId);
  if (!cand) throw new Error(`Unknown candidate ${storyId}`);
  if (cand.state === 'discovered' || cand.state === 'blocked_source') {
    cand = applyTransition(
      bundle,
      storyId,
      'verifying_primary',
      'Starting primary-source verification',
      'editorial-verify',
    );
  }

  // If the candidate already carries a complete, pre-verified handoff, refresh/check only missing source hashes if needed.
  const retrievalDate = now.slice(0, 10);
  const urlsToCheck = new Map();
  for (const s of cand.sources) {
    urlsToCheck.set(s.url, s);
  }

  // Expand companion bills / bill text URLs / supplemental URLs discovered in metadata.
  for (const s of cand.sources) {
    const meta = s.metadata ?? {};
    for (const tvUrl of Array.isArray(meta.textVersionUrls) ? meta.textVersionUrls : []) {
      const htmlUrl = String(tvUrl).replace(/\/xml\/([^/]+)\.xml$/, '/html/$1.htm');
      if (!urlsToCheck.has(htmlUrl)) {
        urlsToCheck.set(htmlUrl, null);
      }
    }
    for (const sup of Array.isArray(meta.supplementalUrls) ? meta.supplementalUrls : []) {
      if (!urlsToCheck.has(sup)) urlsToCheck.set(sup, null);
    }
    for (const cbo of Array.isArray(meta.cboItems) ? meta.cboItems : []) {
      if (cbo?.url && !urlsToCheck.has(cbo.url)) urlsToCheck.set(cbo.url, null);
    }
  }
  for (const billKey of cand.fingerprints.billKeys) {
    const m = billKey.match(/^(\d+)-(hr|s|hjres|sjres)-(\d+)$/);
    if (m) {
      const xmlUrl = `https://www.govinfo.gov/bulkdata/BILLSTATUS/${m[1]}/${m[2]}/BILLSTATUS-${m[1]}${m[2]}${m[3]}.xml`;
      if (!urlsToCheck.has(xmlUrl)) urlsToCheck.set(xmlUrl, null);
    }
  }

  const verifiedSources = [];
  let okCount = 0;
  let blockedCount = 0;
  let transientErrorCount = 0;

  for (const [url, existing] of urlsToCheck) {
    if (existing && existing.accessStatus === 'ok' && existing.sha256) {
      verifiedSources.push(existing);
      okCount++;
      continue;
    }
    const res = await politeFetch(url, { fetchImpl });
    const inferred = inferKindAndPublisher(url);
    if (!res.ok) {
      if (res.accessStatus === 'access_blocked') blockedCount++;
      else transientErrorCount++;
      verifiedSources.push({
        url,
        title:
          existing?.title ||
          `Blocked or unavailable official target (${new URL(url).hostname})`,
        kind: existing?.kind || inferred.kind,
        publisher: existing?.publisher || inferred.publisher,
        retrievalDate,
        publicationDate: existing?.publicationDate,
        httpStatus: res.status,
        sha256: res.sha256 || undefined,
        accessStatus: res.accessStatus,
        summary: `Retrieval check on ${retrievalDate} returned ${res.reason || `HTTP ${res.status}`}. Recorded without bypassing access controls.`,
        metadata: existing?.metadata,
      });
      continue;
    }

    okCount++;
    let excerpt = existing?.excerpt || '';
    let metadata = existing?.metadata;
    let title = existing?.title || url;
    let summary =
      existing?.summary ||
      `Retrieved ${res.contentType || 'official document'} (${res.buffer.length} bytes).`;

    if (url.endsWith('.xml') && url.includes('BILLSTATUS-')) {
      const parsed = parseBillStatusXml(res.buffer.toString('utf8'));
      metadata = { ...(metadata ?? {}), ...parsed };
      title = `${parsed.shortTitle || parsed.title || title} (${url.split('/').at(-1)})`;
      summary = `Official GovInfo BILLSTATUS XML: sponsor ${parsed.sponsorFullName || 'unlisted'}, introduced ${parsed.introducedDate || 'unknown'}, latest action ${parsed.latestActionDate} (${parsed.latestActionText}).`;
      excerpt = JSON.stringify({
        title: parsed.title,
        shortTitle: parsed.shortTitle,
        introducedDate: parsed.introducedDate,
        sponsor: parsed.sponsorFullName,
        cosponsors: parsed.cosponsors,
        latestActionDate: parsed.latestActionDate,
        latestActionText: parsed.latestActionText,
        cboItems: parsed.cboItems,
      }).slice(0, 3800);
    } else if (res.contentType.includes('pdf') || url.toLowerCase().endsWith('.pdf')) {
      const pdfText = extractTextFromPdfBuffer(res.buffer);
      excerpt = pdfText.slice(0, 3800);
      title = existing?.title || `Official PDF document (${url.split('/').at(-1)})`;
      summary = pdfText
        ? `Extracted ${pdfText.length} characters from official PDF (${res.buffer.length} bytes).`
        : `Retrieved official PDF (${res.buffer.length} bytes).`;
    } else {
      const rawHtml = res.buffer.toString('utf8');
      const mainHtml = rawHtml.match(/<main[\s\S]*?<\/main>/i)?.[0] || rawHtml;
      const text = stripHtmlToText(mainHtml);
      excerpt = text.slice(0, 4000);
      if (url.includes('BILLS-') && url.endsWith('.htm')) {
        title = existing?.title || `GPO bill text (${url.split('/').at(-1)})`;
        summary = `Retrieved official GPO bill text (${res.buffer.length} bytes, ${text.length} text chars).`;
      } else {
        title = existing?.title || `Official page (${new URL(url).hostname})`;
        summary = existing?.summary || `Retrieved official page (${text.length} text chars).`;
      }
    }

    verifiedSources.push({
      url,
      title: title.slice(0, 295),
      kind: existing?.kind || inferred.kind,
      publisher: existing?.publisher || inferred.publisher,
      retrievalDate,
      publicationDate: existing?.publicationDate,
      httpStatus: res.status,
      sha256: res.sha256,
      accessStatus: 'ok',
      summary: summary.slice(0, 1180),
      archiveUrl: existing?.archiveUrl || url,
      excerpt: excerpt || undefined,
      metadata,
    });
  }

  cand = CandidateRecordSchema.parse({
    ...cand,
    updatedAt: now,
    sources: verifiedSources,
  });
  setCandidate(bundle, cand);

  if (okCount === 0 && blockedCount > 0) {
    const blockedDesc = verifiedSources
      .filter((s) => s.accessStatus === 'access_blocked')
      .map((s) => `${s.url} (HTTP ${s.httpStatus})`)
      .join('; ');
    cand = CandidateRecordSchema.parse({
      ...cand,
      retries: {
        ...cand.retries,
        lastError: `Access blocked on primary source(s): ${blockedDesc}`.slice(0, 1200),
        lastFailureKind: 'access_blocked',
        lastFailedStage: 'verifying_primary',
      },
    });
    setCandidate(bundle, cand);
    return applyTransition(
      bundle,
      storyId,
      'blocked_source',
      'All primary source URLs returned access-blocked / challenge responses',
      'editorial-verify',
    );
  }
  if (okCount === 0 && transientErrorCount > 0) {
    return recordFailureOrEscalate(bundle, storyId, {
      kind: 'transient_network',
      stage: 'verifying_primary',
      error: 'Unable to retrieve any primary source due to network/HTTP error',
      actor: 'editorial-verify',
      now,
    });
  }

  cand = CandidateRecordSchema.parse({
    ...cand,
    retries: {
      ...cand.retries,
      lastError: null,
      lastFailureKind: null,
      lastFailedStage: null,
      nextRetryAfter: null,
    },
  });
  setCandidate(bundle, cand);

  return applyTransition(
    bundle,
    storyId,
    'preparing_handoff',
    `Verified ${okCount} primary source(s)${blockedCount ? ` (${blockedCount} access-blocked recorded honestly)` : ''}`,
    'editorial-verify',
  );
}
