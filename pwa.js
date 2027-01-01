// ============================================================
// App aufs Handy: Anleitung „Zum Home-Bildschirm“ (iPhone/iPad, Android)
// Login-Seite + Dashboard: Hinweis nur auf Handy/Tablet und nur, solange die App im Browser läuft.
// „Mein Konto“: Karte, immer erreichbar. Kein Service Worker → keine veralteten Dateien, kein Offline-Betrieb.
// Muss VOR app.js geladen werden.
// ============================================================
(function () {
  var HIDE = 'bm_pwa_hint_hidden';
  var ua = navigator.userAgent || '';
  var isIOS = /iPhone|iPad|iPod/.test(ua) || (/Macintosh/.test(ua) && navigator.maxTouchPoints > 1);
  var isAndroid = /Android/.test(ua);
  var prompt = null;   // Android/Chrome: direkter Installationsdialog

  function installed() {
    return navigator.standalone === true || (window.matchMedia && matchMedia('(display-mode: standalone)').matches);
  }
  function hidden() { try { return localStorage.getItem(HIDE) === '1'; } catch (e) { return false; } }

  window.addEventListener('beforeinstallprompt', function (e) {
    if (!isAndroid) return;      // am Computer bleibt das normale Browser-Verhalten
    e.preventDefault(); prompt = e;
  });
  window.addEventListener('appinstalled', function () { prompt = null; });

  var IOS = '<h3>iPhone / iPad</h3><ol>' +
    '<li>Diese Seite in <b>Safari</b> &ouml;ffnen (nicht direkt in WhatsApp oder Instagram).</li>' +
    '<li>Auf <b>Teilen</b> tippen (Quadrat mit Pfeil nach oben). Nicht zu sehen? Erst auf <b>&bdquo;&hellip;&ldquo;</b> tippen.</li>' +
    '<li>Nach unten scrollen und <b>&bdquo;Zum Home-Bildschirm&ldquo;</b> w&auml;hlen. Falls n&ouml;tig, vorher &bdquo;Mehr&ldquo; antippen.</li>' +
    '<li>Falls angezeigt: <b>&bdquo;Als Web-App &ouml;ffnen&ldquo;</b> eingeschaltet lassen. Dann <b>&bdquo;Hinzuf&uuml;gen&ldquo;</b>.</li></ol>';
  var ANDROID = '<h3>Android</h3><ol>' +
    '<li>Diese Seite in <b>Chrome</b> &ouml;ffnen (nicht direkt in WhatsApp oder Instagram).</li>' +
    '<li>Oben rechts auf die <b>drei Punkte</b> tippen.</li>' +
    '<li><b>&bdquo;Zum Startbildschirm hinzuf&uuml;gen&ldquo;</b> oder <b>&bdquo;App installieren&ldquo;</b> w&auml;hlen und best&auml;tigen.</li></ol>';

  function openHelp() {
    var d = document.createElement('div');
    d.className = 'modal-scrim';
    d.innerHTML = '<div class="modal pwa-modal" role="dialog" aria-modal="true" aria-label="App aufs Handy">' +
      '<h2>App aufs Handy</h2>' +
      (isIOS ? IOS : isAndroid ? ANDROID : IOS + ANDROID) +
      '<p class="hint">Danach die App &uuml;ber das neue Symbol &ouml;ffnen und einmal anmelden. Eine Internetverbindung ist weiterhin n&ouml;tig.</p>' +
      '<div class="modal-actions"><button type="button" data-x>Schlie&szlig;en</button></div></div>';
    d.onclick = function (e) { if (e.target === d || e.target.hasAttribute('data-x')) d.remove(); };
    document.body.appendChild(d);
  }
  function start() {
    if (!prompt) { openHelp(); return; }
    var p = prompt; prompt = null;   // der Dialog darf nur einmal benutzt werden
    p.prompt();
  }

  // Klicks zentral, damit die Seiten nur HTML einsetzen müssen
  document.addEventListener('click', function (e) {
    var t = e.target.closest && e.target.closest('[data-pwa]');
    if (!t) return;
    e.preventDefault();
    if (t.dataset.pwa === 'hide') {
      try { localStorage.setItem(HIDE, '1'); } catch (err) {}
      var b = t.closest('.pwa-banner'); if (b) b.remove();
    } else start();
  });

  window.bmPwaLoginHtml = function () {
    return (isIOS || isAndroid) && !installed()
      ? '<p class="hint" style="text-align:center;"><a href="#" data-pwa="start">&#128242; App aufs Handy legen</a></p>' : '';
  };
  window.bmPwaBannerHtml = function () {
    return (isIOS || isAndroid) && !installed() && !hidden()
      ? '<div class="pwa-banner"><img src="apple-touch-icon.png" alt=""><div><b>App aufs Handy legen</b><span>Mit eigenem Symbol und ohne Browserleiste.</span></div>' +
        '<button type="button" data-pwa="start">So geht&rsquo;s</button><button type="button" class="pwa-x" data-pwa="hide" aria-label="Hinweis ausblenden">&times;</button></div>' : '';
  };
  window.bmPwaCardHtml = function () {
    return '<div class="card"><h2>App aufs Handy</h2>' + (installed()
      ? '<p class="muted" style="margin:0;">Du nutzt die App bereits &uuml;ber das Symbol auf deinem Ger&auml;t.</p>'
      : '<p class="muted">Leg die App mit eigenem Symbol auf deinen Home-Bildschirm.</p><button type="button" data-pwa="start">So geht&rsquo;s</button>') + '</div>';
  };
})();
