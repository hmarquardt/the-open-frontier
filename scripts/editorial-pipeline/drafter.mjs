#!/usr/bin/env node
import { execFileSync } from 'node:child_process';
import { mkdtempSync, readFileSync, rmSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { dirname, join, resolve } from 'node:path';
import { fileURLToPath, pathToFileURL } from 'node:url';

const USER_AGENT = 'TheOpenFrontier-EditorialPipeline/1.0 (+https://theopenfrontier.org)';
const HERE = dirname(fileURLToPath(import.meta.url));
const REPO_ROOT = resolve(HERE, '../..');

const { Handoff } = await import(join(REPO_ROOT, 'src/schemas/editorial-handoff.ts'));
const { validate } = await import(join(REPO_ROOT, 'scripts/editorial/import.mjs'));

function stripHtml(html) {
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

async function fetchHtmlMainText(url) {
  const res = await fetch(url, { headers: { 'user-agent': USER_AGENT } });
  if (!res.ok) return { ok: false, status: res.status, text: '' };
  const body = await res.text();
  const main = body.match(/<main[\s\S]*?<\/main>/i)?.[0] || body;
  return { ok: true, status: res.status, text: stripHtml(main) };
}

function resolveAllocatedEvidenceIds(existing, providedAllocated, count) {
  const used = new Set(existing || []);
  const ids = [];
  for (const id of providedAllocated || []) {
    if (ids.length >= count) break;
    if (/^EV-\d{4,6}$/.test(id) && !used.has(id)) {
      used.add(id);
      ids.push(id);
    }
  }
  let n = 200000;
  while (ids.length < count) {
    const id = `EV-${n++}`;
    if (!used.has(id)) {
      used.add(id);
      ids.push(id);
    }
  }
  return ids;
}

function normalizeRecordKey(raw, fallbackSlug) {
  const cleaned = String(raw || '')
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/^-+|-+$/g, '');
  const prefixed = cleaned && !/^[a-z]/.test(cleaned) ? `rec-${cleaned}` : cleaned;
  const trimmed = prefixed.slice(0, 72).replace(/-+$/, '');
  if (trimmed.length >= 3 && /^[a-z][a-z0-9]*(?:-[a-z0-9]+)*$/.test(trimmed)) {
    return trimmed;
  }
  const fb = String(fallbackSlug || 'record-update')
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/^-+|-+$/g, '')
    .slice(0, 72)
    .replace(/-+$/, '');
  return fb.length >= 3 && /^[a-z]/.test(fb) ? fb : 'record-update';
}

/**
 * Normalizes a model-generated handoff payload to satisfy strict repository schema
 * invariants (such as empty evidence lists, valid recordKey slugs, and testNotes on `unknown` claims).
 * @param {Record<string, any>} parsed
 * @param {{ storyId: string, slug: string, discoveredAt: string }} input
 */
export function normalizeDraftPayload(parsed, input) {
  const out = JSON.parse(JSON.stringify(parsed));
  out.schemaVersion = 1;
  out.storyId = input.storyId;
  out.slug = input.slug;
  out.discoveredAt = input.discoveredAt;
  out.publicDisclosureConfirmed = true;
  delete out.civicResponse;

  if (Array.isArray(out.recordUpdates)) {
    out.recordUpdates = out.recordUpdates.map((item) => ({
      recordType: item.recordType,
      recordKey: normalizeRecordKey(item.recordKey, input.slug),
      proposedChange: item.proposedChange,
      evidence: item.evidence,
    }));
  }

  const fallbackQuestion =
    Array.isArray(out.unresolvedQuestions) && out.unresolvedQuestions[0]
      ? String(out.unresolvedQuestions[0]).slice(0, 390)
      : 'Check subsequent official agency guidance or filings once published.';

  if (Array.isArray(out.body)) {
    out.body = out.body.map((claim) => {
      const next = { ...claim };
      if (typeof next.text === 'string') {
        next.text = next.text
          .replace(/[\r\n\t]+/g, ' ')
          .replace(/\s{2,}/g, ' ')
          .trim();
      }
      if (next.claimType === 'unknown') {
        next.evidence = [];
        if (typeof next.testNote !== 'string' || next.testNote.trim().length < 8) {
          next.testNote =
            fallbackQuestion.length >= 8
              ? fallbackQuestion
              : 'Check subsequent official agency guidance or filings once published.';
        } else {
          next.testNote = next.testNote.trim().slice(0, 400);
        }
      } else if (next.claimType === 'research_hypothesis') {
        if (typeof next.testNote !== 'string' || next.testNote.trim().length < 8) {
          next.testNote =
            fallbackQuestion.length >= 8
              ? fallbackQuestion
              : 'Evaluate against published implementation records and empirical outcomes.';
        } else {
          next.testNote = next.testNote.trim().slice(0, 400);
        }
      }
      return next;
    });
  }

  if (Array.isArray(out.evidence)) {
    out.evidence = out.evidence.map((ev) => ({
      ...ev,
      archiveUrl: ev.archiveUrl || ev.sourceUrl,
      relatedRecords: Array.isArray(ev.relatedRecords) ? ev.relatedRecords : [],
    }));
  }

  return out;
}

async function runCli() {
  const rawInput = readFileSync(0, 'utf8');
  const input = JSON.parse(rawInput);
  const today = new Date().toISOString().slice(0, 10);

  const enrichedSources = [];
  for (const s of input.sources || []) {
    let excerpt = s.excerpt || s.summary;
    if (
      (!s.excerpt || String(s.excerpt).length <= 4000) &&
      !String(s.url).toLowerCase().endsWith('.pdf') &&
      !String(s.url).includes('BILLSTATUS-')
    ) {
      try {
        const fetched = await fetchHtmlMainText(s.url);
        if (fetched.ok && fetched.text.length > (excerpt?.length || 0)) {
          excerpt = fetched.text.slice(0, 16000);
        }
      } catch {
        // Keep existing excerpt if direct enrichment fetch fails.
      }
    }

    enrichedSources.push({
      url: s.url,
      title: s.title,
      kind: s.kind,
      publisher: s.publisher,
      publicationDate: s.publicationDate,
      retrievalDate: s.retrievalDate || today,
      excerpt,
      metadata: s.metadata || null,
    });

    const billsMatch = String(s.url).match(/BILLS-(\d+)([a-z]+)(\d+)([a-z]+)/i);
    if (billsMatch) {
      const pkg = `BILLS-${billsMatch[1]}${billsMatch[2].toLowerCase()}${billsMatch[3]}${billsMatch[4].toLowerCase()}`;
      const htmlUrl = `https://www.govinfo.gov/content/pkg/${pkg}/html/${pkg}.htm`;
      if (!enrichedSources.some((x) => x.url === htmlUrl)) {
        try {
          const fetched = await fetchHtmlMainText(htmlUrl);
          if (fetched.ok && fetched.text.length > 100) {
            enrichedSources.push({
              url: htmlUrl,
              title: `Official GPO text (${pkg})`,
              kind: 'primary_document',
              publisher: 'U.S. Government Publishing Office',
              retrievalDate: today,
              excerpt: fetched.text.slice(0, 16000),
              metadata: null,
            });
          }
        } catch {
          // Non-fatal enrichment failure.
        }
      }
    }
  }

  const evIds = resolveAllocatedEvidenceIds(
    input.existingEvidenceIds,
    input.allocatedEvidenceIds,
    enrichedSources.length,
  );
  const assignedSources = enrichedSources.map((s, i) => ({ evId: evIds[i], ...s }));

  const promptLines = [
    'You are preparing a public, primary-sourced EditorialHandoffV1 JSON payload for The Open Frontier.',
    'Never fabricate facts, URLs, quotes, dates, or legal conclusions.',
    'Distinguish binding agency directives or enacted statutory text from proposed legislation, prospective implementation, conditional discretion, and editorial interpretation.',
    'Label factual statements verified directly in the primary sources below as verified_fact, official rationales/positions as attributed_statement, analytical implications (such as opportunities/barriers for independent AI developers or open-weight ecosystems) as editorial_interpretation, and open factual questions as unknown (with a concrete testNote).',
    'Do NOT invoke shell tools or read workspace files; all verified primary source text is provided below.',
    '',
    'Output ONLY raw JSON matching this EXACT key structure (additionalProperties are forbidden!):',
    JSON.stringify(
      {
        schemaVersion: 1,
        storyId: input.storyId,
        revision: input.remediation?.previousHandoff?.revision
          ? input.remediation.previousHandoff.revision + 1
          : 1,
        revisionNote: '8-500 chars describing this submission',
        eventAt: 'YYYY-MM-DD',
        discoveredAt: input.discoveredAt,
        category: input.category,
        disposition: 'news_dispatch',
        headline: '6-160 chars concise factual headline',
        slug: input.slug,
        summary: '40-320 chars plain factual summary',
        epistemicNote:
          '40-600 chars explaining primary sources, boundaries, and analysis separation',
        body: [
          {
            id: 'C-001',
            text: '10-580 chars plain single-paragraph text with NO newlines or tabs',
            claimType:
              'verified_fact | attributed_statement | editorial_interpretation | unknown',
            evidence: [evIds[0]],
          },
        ],
        evidence: [
          {
            id: evIds[0],
            title: '4-300 chars',
            kind: 'primary_document | public_record | regulatory_filing',
            publisher: '2-200 chars',
            sourceUrl: 'exact url from assignedSources',
            publicationDate: 'YYYY-MM-DD if known (optional)',
            retrievalDate: today,
            archiveUrl: 'same exact url',
            summary: '20-1200 chars',
            verificationStatus: 'verified_primary',
            language: 'en',
            accessRestricted: false,
            relatedRecords: [],
            revisions: [{ revision: 1, date: today, summary: '8-600 chars' }],
          },
        ],
        anchorEvidence: evIds[0],
        recordUpdates: [
          {
            recordType: 'regulatory_event | legislation',
            recordKey: 'lowercase-hyphenated-key',
            proposedChange: '10-600 chars',
            evidence: [evIds[0]],
          },
        ],
        relatedStories: [],
        knownLimitations: ['10-500 chars'],
        unresolvedQuestions: ['10-500 chars'],
        adverseClaims: [],
        rightOfReply: {
          required: false,
          recipients: [],
          status: 'not_required',
          note: '10-400 chars explaining why no materially adverse private claims are made',
        },
        socialCard: { title: '6-100 chars' },
        distributionCopy: [{ channel: 'manual', text: '10-1000 chars' }],
        publicDisclosureConfirmed: true,
      },
      null,
      2,
    ),
    '',
    'CLAIM EVIDENCE RULES (STRICTLY ENFORCED BY ZOD):',
    '- verified_fact, attributed_statement, and disputed_claim MUST include at least one EV-... ID in `evidence`.',
    '- unknown MUST have `evidence: []` (empty array) and MUST include a `testNote` (8-400 chars).',
    '- research_hypothesis MUST include a `testNote` (8-400 chars).',
    '',
    'REQUIREMENTS:',
    `- Include ALL ${assignedSources.length} evidence records below using their EXACT evId (${evIds.join(', ')}), sourceUrl, kind, and publisher.`,
    '- Write 6 to 12 clear body claims (C-001..C-012) covering all operative sections, deadlines, legal scope/limitations, competing interpretations, and ecosystem implications for independent researchers and open-weight/independent AI developers.',
    '- Every body claim text MUST be 10-580 chars with NO newlines or tabs.',
    '- Include concrete knownLimitations and unresolvedQuestions, plus accurate recordUpdates and manual distributionCopy.',
    '- Do NOT include extra keys like excerpt, metadata, type, evidenceIds, or civicResponse.',
  ];

  if (input.remediation) {
    promptLines.push(
      '',
      'REMEDIATION CONTEXT (fix the validation error while preserving storyId, slug, eventAt, and existing evidence history):',
      `Failure kind: ${input.remediation.lastFailureKind || 'unknown'}`,
      `Error: ${input.remediation.lastError || 'unknown'}`,
      JSON.stringify(input.remediation.previousHandoff || null, null, 2),
    );
  }

  promptLines.push('', 'VERIFIED PRIMARY SOURCES:', JSON.stringify(assignedSources, null, 2));

  const prompt = promptLines.join('\n');
  const dir = mkdtempSync(join(tmpdir(), 'of-codex-'));
  const outPath = join(dir, 'handoff.json');
  try {
    execFileSync(
      'codex',
      [
        'exec',
        '--sandbox',
        'read-only',
        '--ephemeral',
        '--skip-git-repo-check',
        '-c',
        'model_reasoning_effort="low"',
        '-c',
        'approval_policy="never"',
        '-C',
        dir,
        '-o',
        outPath,
        '-',
      ],
      {
        input: prompt,
        encoding: 'utf8',
        timeout: 110_000,
        maxBuffer: 4 * 1024 * 1024,
        stdio: ['pipe', 'ignore', 'pipe'],
      },
    );
    let jsonText = readFileSync(outPath, 'utf8').trim();
    jsonText = jsonText
      .replace(/^```(?:json)?\s*/i, '')
      .replace(/\s*```$/, '')
      .trim();
    const parsed = normalizeDraftPayload(JSON.parse(jsonText), input);
    const validated = Handoff.parse(parsed);
    validate(validated);
    process.stdout.write(JSON.stringify(validated));
  } finally {
    rmSync(dir, { recursive: true, force: true });
  }
}

if (process.argv[1] && import.meta.url === pathToFileURL(process.argv[1]).href) {
  await runCli();
}
