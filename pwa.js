/* Makes Reflection installable and gives people a one-tap Install button.
   - Android (Chrome): after the first visit Chrome says the app can be installed; we show "Install the app" and one tap opens Chrome's own confirm box.
   - iPhone (Safari): the browser does not allow a button, so we show one short line: tap Share, then Add to Home Screen.
   - Already installed, or not supported: nothing is shown.
   Put <div data-install></div> anywhere you want the button. */
(function () {
  var secure = location.protocol === 'https:' || location.hostname === 'localhost' || location.hostname === '127.0.0.1';
  if ('serviceWorker' in navigator && secure) window.addEventListener('load', function () { navigator.serviceWorker.register('/sw.js').catch(function () {}); });

  var evt = null;
  var standalone = (window.matchMedia && matchMedia('(display-mode: standalone)').matches) || navigator.standalone === true;
  var ua = navigator.userAgent || '';
  var iOS = /iphone|ipad|ipod/i.test(ua) || (/Macintosh/.test(ua) && navigator.maxTouchPoints > 1);
  var safari = /safari/i.test(ua) && !/crios|fxios|edgios|chrome|android/i.test(ua);

  function render() {
    var hosts = document.querySelectorAll('[data-install]');
    for (var i = 0; i < hosts.length; i++) {
      var h = hosts[i]; h.textContent = ''; h.hidden = true;
      if (standalone) continue;
      if (evt) {
        var b = document.createElement('button'); b.type = 'button'; b.className = 'install-btn';
        b.innerHTML = '<span class="install-mark" aria-hidden="true"></span><span><b>Install the app</b><small>One tap. It opens full screen, like any app.</small></span>';
        b.addEventListener('click', install); h.appendChild(b); h.hidden = false;
      } else if (iOS && safari) {
        var p = document.createElement('p'); p.className = 'install-hint';
        p.innerHTML = '<b>Get the app:</b> tap the Share button <span aria-hidden="true">&#x2B06;&#xFE0E;</span> in Safari, then <b>Add to Home Screen</b>.';
        h.appendChild(p); h.hidden = false;
      }
    }
  }
  function install() {
    if (!evt) return Promise.resolve(false);
    var e = evt; evt = null; render();   // a saved prompt can be used only once
    e.prompt();
    return e.userChoice.then(function (c) { return c && c.outcome === 'accepted'; }).catch(function () { return false; });
  }
  window.addEventListener('beforeinstallprompt', function (e) { e.preventDefault(); evt = e; render(); });
  window.addEventListener('appinstalled', function () { evt = null; standalone = true; render(); });
  document.addEventListener('DOMContentLoaded', render);
  window.ReflectionInstall = { install: install, canInstall: function () { return !!evt; }, isStandalone: function () { return standalone; } };
})();
