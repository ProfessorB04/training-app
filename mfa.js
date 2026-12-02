// ============================================================
// Zwei-Faktor-Anmeldung (Authenticator-App, TOTP) + „Passwort anzeigen“ (2026-12-02)
// Gemeinsame Datei für die Balance-Movement-App (Supabase Auth MFA) und die Sportschul-App
// (gleiche Befehle über sb-shim.js → api.php). Freiwillig für alle: einschalten unter „Mein Konto“.
//   bmMfaNeeded()            → true, wenn das Konto 2FA hat und diese Sitzung den Code noch nicht bestätigt hat
//   bmMfaChallenge(user, ok) → Code-Abfrage statt Dashboard; ok() nach richtigem Code
//   bmMfaCardHtml / bmMfaCardInit() → Karte „Zwei-Faktor-Anmeldung“ in „Mein Konto“
//   bmMfaAdminReset(userId, name)  → Admin setzt 2FA einer Person zurück (Handy verloren)
// Passwortfelder bekommen automatisch ein Augen-Symbol (MutationObserver), auch auf später erzeugten Seiten.
// Muss NACH app.js geladen werden (nutzt sb, appEl, LOGO_SRC, esc, toast).
// ============================================================
(function () {
  var ISSUER = window.MFA_ISSUER || 'Trainings-App';
  var EYE = '<svg viewBox="0 0 24 24" width="20" height="20" aria-hidden="true" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M1 12s4-7 11-7 11 7 11 7-4 7-11 7S1 12 1 12z"/><circle cx="12" cy="12" r="3"/></svg>';
  var EYE_OFF = '<svg viewBox="0 0 24 24" width="20" height="20" aria-hidden="true" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M17.94 17.94A10.07 10.07 0 0 1 12 19c-7 0-11-7-11-7a18.45 18.45 0 0 1 5.06-5.94"/><path d="M9.9 4.24A9.12 9.12 0 0 1 12 4c7 0 11 7 11 7a18.5 18.5 0 0 1-2.16 3.19"/><path d="M14.12 14.12a3 3 0 1 1-4.24-4.24"/><line x1="1" y1="1" x2="23" y2="23"/></svg>';

  var css = document.createElement('style');
  css.textContent =
    '.pw-wrap{position:relative;display:block;width:100%;}' +
    '.pw-wrap>input{width:100%;box-sizing:border-box;padding-right:46px !important;}' +
    '.pw-wrap>button.pw-eye{position:absolute !important;right:4px;top:50%;transform:translateY(-50%);width:38px !important;height:38px;min-width:0 !important;margin:0 !important;padding:0 !important;' +
    'display:flex;align-items:center;justify-content:center;background:transparent !important;border:0 !important;box-shadow:none !important;color:#5b6770 !important;cursor:pointer;border-radius:8px;}' +
    '.pw-wrap>button.pw-eye:hover{background:rgba(0,0,0,.06) !important;}' +
    '.pw-wrap>button.pw-eye:focus-visible{outline:2px solid #0042fc;outline-offset:1px;}' +
    '.mfa-steps{margin:8px 0 12px;padding-left:20px;line-height:1.5;}' +
    '.mfa-qr{display:flex;flex-wrap:wrap;gap:16px;align-items:center;margin:10px 0;}' +
    '.mfa-qr canvas{background:#fff;padding:6px;border-radius:8px;border:1px solid #dde3e8;}' +
    '.mfa-secret{font-family:ui-monospace,Menlo,monospace;font-size:.95rem;letter-spacing:.06em;word-break:break-all;background:#f2f5f7;padding:6px 8px;border-radius:6px;user-select:all;}' +
    '.mfa-code{font-size:1.4rem !important;letter-spacing:.3em;text-align:center;font-family:ui-monospace,Menlo,monospace;max-width:220px;}' +
    '.mfa-on{display:inline-block;background:#e2f3e8;color:#1f6b3d;font-weight:700;padding:3px 10px;border-radius:20px;font-size:.85rem;}' +
    '.mfa-badge{display:inline-block;font-size:.72rem;font-weight:700;padding:2px 7px;border-radius:12px;background:#e8eefc;color:#1d3fa8;margin-left:4px;}';
  document.head.appendChild(css);

  // ---------- Passwort anzeigen / verbergen ----------
  function addToggle(inp) {
    if (inp.getAttribute('data-pwt') || inp.hidden || inp.type !== 'password') return;
    inp.setAttribute('data-pwt', '1');
    var w = document.createElement('span');
    w.className = 'pw-wrap';
    inp.parentNode.insertBefore(w, inp);
    w.appendChild(inp);
    var b = document.createElement('button');
    b.type = 'button'; b.className = 'pw-eye'; b.innerHTML = EYE;
    b.setAttribute('aria-label', 'Passwort anzeigen'); b.title = 'Passwort anzeigen'; b.setAttribute('aria-pressed', 'false');
    b.addEventListener('mousedown', function (e) { e.preventDefault(); });   // Fokus bleibt im Feld
    b.addEventListener('click', function (e) {
      e.preventDefault(); e.stopPropagation();
      var show = inp.type === 'password';
      inp.type = show ? 'text' : 'password';
      b.innerHTML = show ? EYE_OFF : EYE;
      var t = show ? 'Passwort verbergen' : 'Passwort anzeigen';
      b.setAttribute('aria-label', t); b.title = t; b.setAttribute('aria-pressed', show ? 'true' : 'false');
    });
    w.appendChild(b);
  }
  // Vor dem Absenden wieder verbergen (sonst speichert mancher Passwort-Manager nichts)
  document.addEventListener('submit', function (e) {
    [].forEach.call(e.target.querySelectorAll('input[data-pwt]'), function (inp) {
      if (inp.type === 'text') { var b = inp.parentNode.querySelector('.pw-eye'); if (b) b.click(); }
    });
  }, true);
  function scan(root) { [].forEach.call((root || document).querySelectorAll('input[type="password"]'), addToggle); }
  new MutationObserver(function () { scan(document); }).observe(document.documentElement, { childList: true, subtree: true });
  scan(document);

  // ---------- Hilfen ----------
  function h(s) { return typeof esc === 'function' ? esc(s) : String(s).replace(/[&<>"]/g, function (c) { return { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]; }); }
  function note(msg) { if (typeof toast === 'function') toast(msg); }
  function cleanCode(v) { return String(v || '').replace(/\D/g, '').slice(0, 6); }
  async function verifiedFactor() {
    var r = await sb.auth.mfa.listFactors();
    var list = (r && r.data && r.data.totp) || [];
    return list.filter(function (f) { return f.status === 'verified'; })[0] || null;
  }
  function codeInput(id) {
    return '<input type="text" id="' + id + '" class="mfa-code" inputmode="numeric" autocomplete="one-time-code" pattern="[0-9 ]*" maxlength="7" placeholder="123456" required>';
  }

  // ---------- Anmeldung: Code abfragen ----------
  window.bmMfaNeeded = async function () {
    try {
      if (!sb.auth.mfa) return false;
      var r = await sb.auth.mfa.getAuthenticatorAssuranceLevel();
      var d = r && r.data;
      return !!(d && d.nextLevel === 'aal2' && d.currentLevel !== 'aal2');
    } catch (e) { return false; }
  };
  var showingFor = null;
  window.bmMfaChallenge = function (user, done) {
    if (showingFor === user.id && document.getElementById('mfaForm')) return;
    showingFor = user.id;
    appEl.innerHTML =
      '<main class="login-page"><div class="login-card">' +
      '<div class="login-logo"><img src="' + LOGO_SRC + '" alt=""></div>' +
      '<h1>Best&auml;tigungscode</h1>' +
      '<p class="sub">Gib den 6-stelligen Code aus deiner Authenticator-App ein (Eintrag &bdquo;' + h(ISSUER) + '&ldquo;).</p>' +
      '<form id="mfaForm" class="auth-form"><label>Code' + codeInput('mfaCode') + '</label>' +
      '<button type="submit" id="mfaBtn">Best&auml;tigen</button><p class="error" id="mfaErr"></p></form>' +
      '<p class="hint" style="text-align:center;margin-top:14px;">Kein Zugriff auf die Authenticator-App? Der Admin kann die Zwei-Faktor-Anmeldung f&uuml;r dein Konto zur&uuml;cksetzen.</p>' +
      '<p class="hint" style="text-align:center;margin-bottom:0;"><a href="#" id="mfaLogout">Abmelden</a></p>' +
      '</div></main>';
    var inp = document.getElementById('mfaCode');
    inp.focus();
    inp.addEventListener('input', function () { if (cleanCode(inp.value).length === 6) document.getElementById('mfaForm').requestSubmit(); });
    document.getElementById('mfaLogout').onclick = function (e) { e.preventDefault(); showingFor = null; sb.auth.signOut(); };
    var busy = false;
    document.getElementById('mfaForm').onsubmit = async function (e) {
      e.preventDefault();
      if (busy) return;
      var err = document.getElementById('mfaErr'), code = cleanCode(inp.value);
      if (code.length !== 6) { err.textContent = 'Bitte die 6 Ziffern eingeben.'; return; }
      busy = true; err.textContent = ''; document.getElementById('mfaBtn').disabled = true;
      try {
        var f = await verifiedFactor();
        if (!f) { showingFor = null; done(); return; }
        var r = await sb.auth.mfa.challengeAndVerify({ factorId: f.id, code: code });
        if (r.error) {
          err.textContent = /many|viele|429/i.test(r.error.message || '') ? 'Zu viele Versuche. Bitte kurz warten.' : 'Code falsch oder abgelaufen. Bitte den aktuellen Code eingeben.';
          inp.value = ''; inp.focus();
          return;
        }
        showingFor = null;
        done();
      } finally { busy = false; var bt = document.getElementById('mfaBtn'); if (bt) bt.disabled = false; }
    };
  };

  // ---------- Mein Konto: einrichten / ausschalten ----------
  window.bmMfaCardHtml = '<div class="card" id="mfaCard"><h2>Zwei-Faktor-Anmeldung</h2><div id="mfaBody"><p class="muted">Lade&hellip;</p></div></div>';
  window.bmMfaCardInit = async function () {
    var body = document.getElementById('mfaBody');
    if (!body) return;
    if (!sb.auth.mfa) { body.innerHTML = '<p class="muted">Nicht verf&uuml;gbar.</p>'; return; }
    var f = null;
    try { f = await verifiedFactor(); } catch (e) { body.innerHTML = '<p class="error">Status konnte nicht geladen werden.</p>'; return; }
    if (f) {
      body.innerHTML =
        '<p><span class="mfa-on">&#10003; Aktiv</span></p>' +
        '<p class="hint">Bei jeder Anmeldung wird zus&auml;tzlich zum Passwort ein Code aus deiner Authenticator-App abgefragt.</p>' +
        '<form id="mfaOffForm" class="auth-form" style="max-width:420px;"><label>Zum Ausschalten aktuellen Code eingeben' + codeInput('mfaOffCode') + '</label>' +
        '<button type="submit" class="secondary">Zwei-Faktor-Anmeldung ausschalten</button><p class="error" id="mfaOffErr"></p></form>';
      document.getElementById('mfaOffForm').onsubmit = async function (e) {
        e.preventDefault();
        var err = document.getElementById('mfaOffErr'), code = cleanCode(document.getElementById('mfaOffCode').value);
        if (code.length !== 6) { err.textContent = 'Bitte die 6 Ziffern eingeben.'; return; }
        var v = await sb.auth.mfa.challengeAndVerify({ factorId: f.id, code: code });
        if (v.error) { err.textContent = 'Code falsch oder abgelaufen.'; return; }
        var u = await sb.auth.mfa.unenroll({ factorId: f.id });
        if (u.error) { err.textContent = 'Fehler: ' + u.error.message; return; }
        note('Zwei-Faktor-Anmeldung ausgeschaltet.');
        window.bmMfaCardInit();
      };
      return;
    }
    body.innerHTML =
      '<p class="hint">Mehr Schutz f&uuml;r dein Konto: Zus&auml;tzlich zum Passwort fragt die App bei der Anmeldung einen 6-stelligen Code ab, ' +
      'den eine Authenticator-App auf deinem Handy alle 30 Sekunden neu erzeugt (z.&nbsp;B. Google Authenticator, Microsoft Authenticator, Apple &bdquo;Passw&ouml;rter&ldquo;). Freiwillig.</p>' +
      '<button type="button" id="mfaStart">Zwei-Faktor-Anmeldung einrichten</button><p class="error" id="mfaStartErr"></p>';
    document.getElementById('mfaStart').onclick = startEnroll;
  };

  async function startEnroll() {
    var body = document.getElementById('mfaBody'), errEl = document.getElementById('mfaStartErr');
    try {   // abgebrochene, nie bestätigte Einrichtungen entfernen
      var all = await sb.auth.mfa.listFactors();
      var open = ((all.data && all.data.all) || []).filter(function (x) { return x.status !== 'verified'; });
      for (var i = 0; i < open.length; i++) await sb.auth.mfa.unenroll({ factorId: open[i].id });
    } catch (e) {}
    var r = await sb.auth.mfa.enroll({ factorType: 'totp', friendlyName: 'Authenticator ' + new Date().toISOString().slice(0, 16), issuer: ISSUER });
    if (r.error || !r.data) { if (errEl) errEl.textContent = 'Einrichtung nicht möglich: ' + (r.error ? r.error.message : 'unbekannter Fehler'); return; }
    var fid = r.data.id, totp = r.data.totp || {};
    var secret = String(totp.secret || '').replace(/(.{4})/g, '$1 ').trim();
    body.innerHTML =
      '<ol class="mfa-steps"><li>Authenticator-App auf dem Handy &ouml;ffnen (oder installieren).</li>' +
      '<li>&bdquo;Konto hinzuf&uuml;gen&ldquo; &rarr; QR-Code scannen. Ohne Kamera: Schl&uuml;ssel von Hand eingeben.</li>' +
      '<li>Den angezeigten 6-stelligen Code hier eintragen.</li></ol>' +
      '<div class="mfa-qr"><canvas id="mfaQr"></canvas><div><div class="hint" style="margin:0 0 4px;">Schl&uuml;ssel (manuell):</div><div class="mfa-secret">' + h(secret) + '</div></div></div>' +
      '<form id="mfaVerifyForm" class="auth-form" style="max-width:420px;"><label>Code aus der App' + codeInput('mfaNewCode') + '</label>' +
      '<button type="submit">Aktivieren</button> <button type="button" class="secondary" id="mfaCancel">Abbrechen</button><p class="error" id="mfaVErr"></p></form>';
    try { if (window.QRCode && totp.uri) QRCode.toCanvas(document.getElementById('mfaQr'), totp.uri, { width: 190, margin: 1 }); else document.getElementById('mfaQr').remove(); } catch (e) {}
    document.getElementById('mfaNewCode').focus();
    document.getElementById('mfaCancel').onclick = async function () { try { await sb.auth.mfa.unenroll({ factorId: fid }); } catch (e) {} window.bmMfaCardInit(); };
    document.getElementById('mfaVerifyForm').onsubmit = async function (e) {
      e.preventDefault();
      var err = document.getElementById('mfaVErr'), code = cleanCode(document.getElementById('mfaNewCode').value);
      if (code.length !== 6) { err.textContent = 'Bitte die 6 Ziffern eingeben.'; return; }
      var v = await sb.auth.mfa.challengeAndVerify({ factorId: fid, code: code });
      if (v.error) { err.textContent = 'Code falsch. Uhrzeit am Handy prüfen und den aktuellen Code eingeben.'; return; }
      note('Zwei-Faktor-Anmeldung ist aktiv.');
      window.bmMfaCardInit();
    };
  }

  // ---------- Admin: 2FA einer Person zurücksetzen ----------
  window.bmMfaAdminReset = async function (userId, name) {
    if (!confirm('Zwei-Faktor-Anmeldung für „' + (name || 'diese Person') + '“ zurücksetzen?\n\nDie Person meldet sich danach nur mit Passwort an und kann 2FA unter „Mein Konto“ neu einrichten.')) return false;
    var r = await sb.functions.invoke('invite-user', { body: { action: 'resetMfa', userId: userId } });
    if (r.error || (r.data && r.data.error)) { alert('Fehler: ' + ((r.data && r.data.error) || r.error.message)); return false; }
    note('Zwei-Faktor-Anmeldung zurückgesetzt.');
    return true;
  };
})();
