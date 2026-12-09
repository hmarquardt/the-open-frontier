/**
 * Production edge entry point.
 *
 * Static assets do the serving. This script exists for exactly one reason: the
 * canonical host rule. Workers static assets only accept *relative* redirects in
 * `_redirects`, and a zone Redirect Rule would be a second, invisible place where
 * the site's behaviour lives. Twelve lines here keep the rule reviewable in git.
 *
 * Apex is canonical; every www request is permanently redirected to it.
 */
export interface Env {
  ASSETS: { fetch: (request: Request) => Promise<Response> };
}

export default {
  async fetch(request: Request, env: Env): Promise<Response> {
    const url = new URL(request.url);
    if (url.hostname.startsWith('www.')) {
      url.hostname = url.hostname.slice(4);
      return Response.redirect(url.toString(), 301);
    }
    return env.ASSETS.fetch(request);
  },
};
