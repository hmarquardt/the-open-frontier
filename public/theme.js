/*
 * The Open Frontier — reading appearance.
 *
 * One classic script, served from this origin (public/theme.js), loaded blocking
 * from <head> so the document never paints in the wrong appearance. CSP allows
 * it because it is a same-origin file; nothing here is inline.
 *
 * It sets two attributes on <html>:
 *   data-theme             resolved appearance: "light" (the hybrid ivory
 *                          default) or "dark" (the original charcoal identity).
 *   data-theme-preference  the reader's choice: "light", "dark" or "system".
 *
 * The only stored value is the reader's choice, under `tof.theme`. A browser
 * that blocks storage gets the default; nothing else is read or written.
 */
(function () {
  var root = document.documentElement;
  var key = 'tof.theme';

  function stored() {
    try {
      var saved = window.localStorage.getItem(key);
      if (saved === 'dark' || saved === 'system' || saved === 'light') return saved;
    } catch (error) {
      /* storage unavailable: default applies */
    }
    return 'light';
  }

  function prefersDark() {
    return (
      typeof window.matchMedia === 'function' &&
      window.matchMedia('(prefers-color-scheme: dark)').matches
    );
  }

  function resolve(preference) {
    if (preference === 'dark') return 'dark';
    if (preference === 'system') return prefersDark() ? 'dark' : 'light';
    return 'light';
  }

  function apply(preference) {
    root.setAttribute('data-theme', resolve(preference));
    root.setAttribute('data-theme-preference', preference);
  }

  // Before first paint.
  apply(stored());

  // The control is wired once the document exists.
  function wire() {
    var fieldset = document.getElementById('theme-choice');
    if (!fieldset) return;
    var inputs = fieldset.querySelectorAll('input[name="theme"]');
    var status = document.getElementById('theme-status');
    var current = function () {
      return root.getAttribute('data-theme-preference') || 'light';
    };

    function choose(preference) {
      apply(preference);
      try {
        window.localStorage.setItem(key, preference);
      } catch (error) {
        if (status) {
          status.textContent =
            'This browser cannot save your choice; it applies to this page only.';
        }
        return;
      }
      if (status) {
        status.textContent =
          preference === 'system'
            ? 'Following this device’s colour preference.'
            : 'Using the ' + (preference === 'dark' ? 'charcoal' : 'ivory') + ' appearance.';
      }
    }

    for (var index = 0; index < inputs.length; index += 1) {
      var input = inputs[index];
      input.checked = input.value === current();
      input.addEventListener('change', function (event) {
        if (event.target && event.target.checked) choose(event.target.value);
      });
    }

    if (typeof window.matchMedia === 'function') {
      var scheme = window.matchMedia('(prefers-color-scheme: dark)');
      var followSystem = function () {
        if (current() === 'system') apply('system');
      };
      if (typeof scheme.addEventListener === 'function')
        scheme.addEventListener('change', followSystem);
    }
  }

  if (document.readyState === 'loading') {
    document.addEventListener('DOMContentLoaded', wire, { once: true });
  } else {
    wire();
  }
})();
