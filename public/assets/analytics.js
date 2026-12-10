/* The Open Frontier — first-party analytics client.
 *
 * Mirrors the approved Elastic Banana portfolio convention: a self-hosted script
 * posting to the existing CFLab Analytics collector, so the site loads no
 * executable third-party code and needs no third-party CSP exceptions.
 *
 * Properties: no cookies, no persistent identifier, no fingerprinting, and no
 * form or page content. The anonymous session id lives in sessionStorage only
 * and expires after 30 minutes idle. Do Not Track and Global Privacy Control
 * suppress every request. Only the pathname (never the query string) and the
 * five standard UTM parameters leave the browser. Failures are silent and can
 * never affect rendering or navigation.
 *
 * If the script tag carries no valid `data-site` id, this file does nothing.
 */
(function () {
  'use strict';

  var COLLECTOR = 'https://analytics.aismallbizguru.com/collect';
  var ALLOWED_HOSTS = ['theopenfrontier.org', 'www.theopenfrontier.org'];
  var SESSION_KEY = 'tof.analytics.session';
  var SESSION_IDLE_MS = 30 * 60 * 1000;
  var UTM_KEYS = ['source', 'medium', 'campaign', 'content', 'term'];

  var script = document.currentScript;
  var SITE_ID = script && script.getAttribute ? script.getAttribute('data-site') : '';
  if (!SITE_ID || !/^as_[A-Za-z0-9]{8,64}$/.test(SITE_ID)) return;

  function onAllowedHost() {
    try {
      return ALLOWED_HOSTS.indexOf(String(window.location.hostname).toLowerCase()) !== -1;
    } catch (error) {
      return false;
    }
  }

  function optedOut() {
    try {
      if (navigator.doNotTrack === '1' || window.doNotTrack === '1') return true;
      if (navigator.globalPrivacyControl === true) return true;
    } catch (error) {}
    return false;
  }

  function token(prefix) {
    try {
      var bytes = new Uint8Array(16);
      crypto.getRandomValues(bytes);
      var out = '';
      for (var i = 0; i < bytes.length; i += 1) out += bytes[i].toString(16).padStart(2, '0');
      return prefix + out;
    } catch (error) {
      return prefix + Date.now().toString(36) + Math.random().toString(36).slice(2, 10);
    }
  }

  function session() {
    try {
      var raw = sessionStorage.getItem(SESSION_KEY);
      if (raw) {
        var parsed = JSON.parse(raw);
        if (parsed && parsed.id && Date.now() - parsed.at < SESSION_IDLE_MS) {
          sessionStorage.setItem(
            SESSION_KEY,
            JSON.stringify({ id: parsed.id, at: Date.now() }),
          );
          return parsed.id;
        }
      }
      var next = token('s_');
      sessionStorage.setItem(SESSION_KEY, JSON.stringify({ id: next, at: Date.now() }));
      return next;
    } catch (error) {
      return null;
    }
  }

  function utm() {
    var out = {};
    try {
      var params = new URLSearchParams(window.location.search || '');
      for (var i = 0; i < UTM_KEYS.length; i += 1) {
        var value = params.get('utm_' + UTM_KEYS[i]);
        if (value) out[UTM_KEYS[i]] = value.slice(0, 200);
      }
    } catch (error) {}
    return out;
  }

  function send(kind, name, props) {
    try {
      if (!onAllowedHost() || optedOut() || !window.fetch) return;
      var id = session();
      if (!id) return;
      var payload = {
        site: SITE_ID,
        kind: kind,
        name: name,
        path: String(window.location.pathname || '/').slice(0, 300),
        session: id,
        event_uid: token('e_'),
        referrer: document.referrer ? new URL(document.referrer).origin : undefined,
        utm: utm(),
      };
      if (props) payload.props = props;
      fetch(COLLECTOR, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(payload),
        keepalive: true,
        mode: 'cors',
        credentials: 'omit',
      }).catch(function () {});
    } catch (error) {}
  }

  var sent = false;
  function pageview() {
    if (sent || document.visibilityState === 'prerender') return;
    sent = true;
    send('pageview', 'pageview');
  }

  if (document.visibilityState === 'prerender') {
    document.addEventListener('visibilitychange', function handler() {
      if (document.visibilityState !== 'prerender') {
        document.removeEventListener('visibilitychange', handler);
        pageview();
      }
    });
  } else {
    pageview();
  }
})();
