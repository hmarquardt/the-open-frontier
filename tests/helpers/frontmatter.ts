import assert from 'node:assert/strict';

/**
 * Minimal frontmatter reader for the fields this project uses.
 *
 * Handles both inline flow sequences (`[A, B]`) and multi-line ones that a
 * formatter may wrap, because a test that silently reads an empty `sources` array
 * would pass for the wrong reason.
 */
export const readFrontmatter = (source: string): Record<string, unknown> => {
  const match = source.match(/^---\r?\n([\s\S]*?)\r?\n---/);
  assert.ok(match, 'file has no frontmatter block');

  const out: Record<string, unknown> = {};
  let block = match[1]!;

  block = block.replace(
    /^([a-zA-Z]+):\s*\[([\s\S]*?)\]/gm,
    (_match, key: string, inner: string) => {
      out[key] = String(inner)
        .split(',')
        .map((value) => value.trim().replace(/^['"]|['"]$/g, ''))
        .filter(Boolean);
      return '';
    },
  );

  for (const line of block.split(/\r?\n/)) {
    const pair = line.match(/^([a-zA-Z]+):\s*(.*)$/);
    if (!pair) continue;
    const key = pair[1] as string;
    const raw = (pair[2] ?? '').trim();
    if (raw === '') continue;
    if (raw === 'true' || raw === 'false') out[key] = raw === 'true';
    else out[key] = raw.replace(/^['"]|['"]$/g, '');
  }

  return out;
};
