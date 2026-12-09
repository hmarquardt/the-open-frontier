/**
 * The single predicate that decides whether an article may appear in a build.
 *
 * Two independent conditions must hold: the author has un-drafted it, and the
 * editorial desk has marked it ready for owner review. Enforcing this in one
 * place means routes, RSS, the sitemap, navigation and the briefings index cannot
 * drift apart, and an article awaiting verification or a reply cannot leak into
 * production through a page that forgot to filter.
 *
 * Note what this does *not* provide: confidentiality. The repository is public,
 * so a draft's text is already visible on GitHub. This gates publication, not
 * disclosure.
 */
export interface PublishableFrontmatter {
  draft: boolean;
  publicationStatus: string;
}

export const isPublishable = (data: PublishableFrontmatter): boolean =>
  !data.draft && data.publicationStatus === 'ready_for_owner_review';

export const isHeldBack = (data: PublishableFrontmatter): boolean => !isPublishable(data);
