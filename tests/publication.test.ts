import assert from 'node:assert/strict';
import { readdirSync, readFileSync } from 'node:fs';
import { join } from 'node:path';
import { describe, it } from 'node:test';

import { isHeldBack, isPublishable } from '../src/lib/publication.ts';

/**
 * Publication gating regressions (Phase 2, Task 5).
 *
 * The predicate is the only thing standing between an article awaiting a reply and a
 * reader, so its truth table is pinned here rather than left to routes to re-derive.
 */
describe('publication predicate', () => {
  it('requires both an un-drafted article and editorial clearance', () => {
    assert.equal(
      isPublishable({ draft: false, publicationStatus: 'ready_for_owner_review' }),
      true,
    );
    assert.equal(
      isPublishable({ draft: true, publicationStatus: 'ready_for_owner_review' }),
      false,
    );
    assert.equal(
      isPublishable({ draft: false, publicationStatus: 'pending_verification' }),
      false,
    );
    assert.equal(
      isPublishable({ draft: false, publicationStatus: 'pending_right_of_reply' }),
      false,
    );
    assert.equal(
      isPublishable({ draft: false, publicationStatus: 'continuing_investigation' }),
      false,
    );
  });

  it('treats every unpublished combination as held back', () => {
    for (const status of [
      'pending_verification',
      'pending_right_of_reply',
      'continuing_investigation',
    ]) {
      assert.equal(isHeldBack({ draft: false, publicationStatus: status }), true, status);
    }
  });
});

describe('article review state', () => {
  const dir = 'src/content/articles';
  const files = readdirSync(dir).filter((f) => f.endsWith('.md'));

  const declared = (file: string) => {
    const raw = readFileSync(join(dir, file), 'utf8');
    const end = raw.indexOf('\n---', 4);
    const head = raw.slice(4, end);
    const status = head.match(/^publicationStatus:\s*(\S+)/m)?.[1];
    const draft = head.match(/^draft:\s*(\S+)/m)?.[1];
    return { status, draft };
  };

  it('declares a publication status for every article', () => {
    for (const file of files) {
      const { status } = declared(file);
      assert.ok(status, `${file} must declare publicationStatus`);
      assert.ok(
        [
          'ready_for_owner_review',
          'pending_verification',
          'pending_right_of_reply',
          'continuing_investigation',
        ].includes(status!),
        `${file} has an unknown status: ${status}`,
      );
    }
  });

  it('declares a right-of-reply position for every article', () => {
    for (const file of files) {
      const raw = readFileSync(join(dir, file), 'utf8');
      assert.match(raw, /^rightOfReply:/m, `${file} must declare rightOfReply`);
    }
  });

  it('holds back exactly the articles awaiting verification or a reply', () => {
    const publishable = files.filter((f) => {
      const { status, draft } = declared(f);
      return isPublishable({ draft: draft === 'true', publicationStatus: status ?? '' });
    });
    assert.equal(files.length, 31);
    assert.equal(publishable.length, 27, 'twenty-seven articles are cleared for owner review');
    assert.equal(files.length - publishable.length, 4);
  });
});
