/* Progressive enhancement for The Case for Acceleration.
 * No inline script: served from /acceleration.js under script-src 'self'.
 * Without JavaScript all sections and citations remain visible and usable.
 */
(function () {
  var controls = document.getElementById('citation-controls');
  var cards = Array.prototype.slice.call(document.querySelectorAll('[data-citation-card]'));
  if (!controls || cards.length === 0) return;

  controls.hidden = false;
  var search = document.getElementById('citation-search');
  var tier = document.getElementById('citation-tier');
  var status = document.getElementById('citation-status');
  var kind = document.getElementById('citation-kind');
  var count = document.getElementById('citation-count');

  function apply() {
    var query = (search && search.value ? search.value : '').trim().toLowerCase();
    var tierValue = tier ? tier.value : '';
    var statusValue = status ? status.value : '';
    var kindValue = kind ? kind.value : '';
    var shown = 0;
    cards.forEach(function (card) {
      var matches =
        (!query || (card.getAttribute('data-text') || '').indexOf(query) !== -1) &&
        (!tierValue || card.getAttribute('data-tier') === tierValue) &&
        (!statusValue || card.getAttribute('data-status') === statusValue) &&
        (!kindValue || card.getAttribute('data-kind') === kindValue);
      card.hidden = !matches;
      if (matches) shown += 1;
    });
    if (count) count.textContent = shown + ' of ' + cards.length + ' citations shown';
  }

  [search, tier, status, kind].forEach(function (control) {
    if (control) control.addEventListener('input', apply);
    if (control) control.addEventListener('change', apply);
  });

  function openHashTarget() {
    var hash = window.location.hash.slice(1);
    if (!hash) return;
    var target = document.getElementById(decodeURIComponent(hash));
    if (!target) return;
    var details = target.querySelector('details');
    if (details) details.open = true;
  }

  window.addEventListener('hashchange', openHashTarget);
  document.addEventListener('click', function (event) {
    var anchor =
      event.target && event.target.closest ? event.target.closest('a[href^="#"]') : null;
    if (!anchor) return;
    var hash = anchor.getAttribute('href').slice(1);
    var target = document.getElementById(hash);
    if (target) {
      var details = target.querySelector('details');
      if (details) details.open = true;
    }
  });
  openHashTarget();
})();
