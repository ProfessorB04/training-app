// ============================================================
// Einwilligung Gesundheitsdaten (Art. 9 Abs. 2 lit. a DSGVO), 2026-12-02
// Athlet:innen werden nach der Anmeldung einmal gefragt (neue Textversion → erneut).
// Speicherung: Tabelle consents (nur anhängen = Nachweis), Widerruf per consent_withdraw() (löscht Wellness-Angaben).
//   bmConsentGate(profile, weiter) → true, wenn die Einwilligungsseite gezeigt wird; setzt profile._healthOk
//   bmConsentCardHtml / bmConsentCardInit(profile) → Karte in „Mein Konto“
//   bmConsentLoadAll() → { user_id: jüngster Eintrag } für die Nutzerverwaltung (Admin/Trainer)
// Muss NACH app.js geladen werden (nutzt sb, appEl, LOGO_SRC, esc, toast, isAthlete).
// ============================================================
(function () {
  var VERSION = '2026-12-02';

  function fmtD(iso) { var d = new Date(iso); return d.toLocaleDateString('de-DE'); }
  async function latest(uid) {
    var r = await sb.from('consents').select('version, health, age16, guardian_name, created_at').eq('user_id', uid).order('created_at', { ascending: false }).limit(1);
    if (r.error) throw r.error;
    return (r.data && r.data[0]) || null;
  }

  var TEXT =
    '<p>Damit wir dein Training sicher steuern k&ouml;nnen, kannst du in der App <b>gesundheitsbezogene Angaben</b> machen bzw. deine Trainer:innen tragen sie ein:</p>' +
    '<ul class="cs-list"><li>Wellness-Angaben (Schlaf, Ersch&ouml;pfung, Schmerzen, Energie)</li>' +
    '<li>Status wie krank, verletzt, Reha oder abwesend</li>' +
    '<li>daraus berechnete Belastungsampel und Trainingsempfehlungen</li></ul>' +
    '<p><b>Wer sieht das?</b> Du selbst und die Trainer:innen von Balance Movement, die dich betreuen (bei Bedarf das Trainerteam deiner Mannschaft). Keine Weitergabe zu Werbezwecken.</p>' +
    '<p><b>Wo liegt es?</b> In der Datenbank von Supabase im Rechenzentrum Frankfurt am Main (EU). Supabase hat seinen Sitz au&szlig;erhalb der EU; ein Zugriff aus Drittl&auml;ndern (z.&nbsp;B. f&uuml;r Support oder durch dortige Beh&ouml;rden) ist nicht v&ouml;llig ausgeschlossen. Er ist durch EU-Standardvertragsklauseln abgesichert.</p>' +
    '<p><b>Freiwillig:</b> Ohne Einwilligung kannst du die App trotzdem nutzen (Trainingsplan, Session-RPE); nur der Wellness-Check entf&auml;llt und deine Trainer:innen erfassen keinen Gesundheitsstatus f&uuml;r dich. ' +
    'Du kannst die Einwilligung jederzeit unter <b>&bdquo;Mein Konto&ldquo;</b> widerrufen; deine Wellness-Angaben werden dann gel&ouml;scht. Mehr in der <a href="datenschutz.html" target="_blank" rel="noopener">Datenschutzerkl&auml;rung</a>.</p>';

  var css = document.createElement('style');
  css.textContent =
    '.cs-card{max-width:620px !important;text-align:left;}' +
    '.cs-card h1{text-align:center;}' +
    '.cs-text{font-size:.92rem;line-height:1.5;color:#33404a;max-height:none;}' +
    '.cs-text p{margin:.5em 0;}.cs-list{margin:.3em 0 .6em;padding-left:20px;}' +
    '.cs-box{border:1px solid #d6dee5;border-radius:10px;padding:12px 14px;margin:12px 0;background:#f7fafc;}' +
    '.cs-check{display:flex !important;gap:10px;align-items:flex-start;font-weight:600;cursor:pointer;line-height:1.4;}' +
    '.cs-check input{width:20px !important;height:20px;flex:0 0 auto;margin-top:2px;}' +
    '.cs-age{display:flex;flex-direction:column;gap:8px;margin-top:4px;}' +
    '.cs-age label{display:flex !important;gap:10px;align-items:flex-start;font-weight:500;cursor:pointer;}' +
    '.cs-age input[type=radio]{width:18px !important;height:18px;flex:0 0 auto;margin-top:2px;}' +
    '.cs-guardian{margin-top:6px;}' +
    '.cs-badge{display:inline-block;font-size:.72rem;font-weight:700;padding:2px 7px;border-radius:12px;margin-left:4px;}' +
    '.cs-badge.ok{background:#e2f3e8;color:#1f6b3d;}.cs-badge.no{background:#f6e3e0;color:#9b2f22;}.cs-badge.open{background:#f3efe1;color:#7a5b0c;}';
  document.head.appendChild(css);

  function formHtml(prefix) {
    return '<div class="cs-box"><label class="cs-check"><input type="checkbox" id="' + prefix + 'Health"> ' +
      '<span>Ich willige ein, dass meine gesundheitsbezogenen Daten wie oben beschrieben zur Trainingssteuerung verarbeitet werden (Art.&nbsp;9 Abs.&nbsp;2 lit.&nbsp;a DSGVO).</span></label></div>' +
      '<div class="cs-box"><div style="font-weight:600;margin-bottom:4px;">Alter</div><div class="cs-age">' +
      '<label><input type="radio" name="' + prefix + 'Age" value="16"> <span>Ich bin 16 Jahre oder &auml;lter.</span></label>' +
      '<label><input type="radio" name="' + prefix + 'Age" value="u16"> <span>Ich bin j&uuml;nger als 16. Meine Eltern bzw. Erziehungsberechtigten haben zugestimmt.</span></label></div>' +
      '<label class="cs-guardian" id="' + prefix + 'GWrap" hidden>Name der/des Erziehungsberechtigten<input type="text" id="' + prefix + 'Guardian" autocomplete="off"></label></div>';
  }
  function bindForm(prefix) {
    [].forEach.call(document.querySelectorAll('input[name="' + prefix + 'Age"]'), function (r) {
      r.addEventListener('change', function () { document.getElementById(prefix + 'GWrap').hidden = r.value !== 'u16' || !r.checked; });
    });
  }
  function readForm(prefix) {
    var age = document.querySelector('input[name="' + prefix + 'Age"]:checked');
    var g = (document.getElementById(prefix + 'Guardian').value || '').trim();
    if (!document.getElementById(prefix + 'Health').checked) return { error: 'Bitte das Kästchen ankreuzen – oder „Ohne Einwilligung weiter“ wählen.' };
    if (!age) return { error: 'Bitte dein Alter angeben.' };
    if (age.value === 'u16' && g.length < 3) return { error: 'Bitte den Namen der/des Erziehungsberechtigten eintragen.' };
    return { age16: age.value === '16', guardian: age.value === 'u16' ? g : null };
  }
  async function save(health, age16, guardian) {
    var r = await sb.from('consents').insert({ version: VERSION, health: health, age16: age16, guardian_name: guardian });
    return r.error;
  }

  // ---------- Abfrage nach der Anmeldung ----------
  window.bmConsentGate = async function (profile, next) {
    if (!isAthlete(profile)) { profile._healthOk = true; return false; }
    var c;
    try { c = await latest(profile.id); } catch (e) { console.warn('Einwilligung nicht lesbar:', e && e.message); profile._healthOk = true; return false; }   // Tabelle fehlt → nicht blockieren
    if (c && c.version === VERSION) { profile._healthOk = !!c.health; return false; }
    if (c && !c.health) { profile._healthOk = false; return false; }   // abgelehnt: nicht bei jeder Textversion erneut fragen
    appEl.innerHTML =
      '<main class="login-page"><div class="login-card cs-card">' +
      '<div class="login-logo"><img src="' + LOGO_SRC + '" alt=""></div>' +
      '<h1>Einwilligung Datenschutz</h1>' +
      (c ? '<p class="sub" style="text-align:center;">Der Einwilligungstext wurde aktualisiert &ndash; bitte einmal neu best&auml;tigen.</p>' : '') +
      '<div class="cs-text">' + TEXT + '</div>' + formHtml('cs') +
      '<form id="csForm" class="auth-form" style="margin-top:6px;"><button type="submit">Einwilligen und weiter</button>' +
      '<button type="button" class="secondary" id="csNo">Ohne Einwilligung weiter</button><p class="error" id="csErr"></p></form>' +
      '<p class="hint" style="text-align:center;margin-bottom:0;"><a href="#" id="csLogout">Abmelden</a></p>' +
      '</div></main>';
    bindForm('cs');
    document.getElementById('csLogout').onclick = function (e) { e.preventDefault(); sb.auth.signOut(); };
    document.getElementById('csForm').onsubmit = async function (e) {
      e.preventDefault();
      var err = document.getElementById('csErr'), f = readForm('cs');
      if (f.error) { err.textContent = f.error; return; }
      var x = await save(true, f.age16, f.guardian);
      if (x) { err.textContent = 'Speichern fehlgeschlagen: ' + x.message; return; }
      next();
    };
    document.getElementById('csNo').onclick = async function () {
      if (!confirm('Ohne Einwilligung weiter?\n\nDer Wellness-Check ist dann nicht verfügbar. Du kannst die Einwilligung später unter „Mein Konto“ erteilen.')) return;
      var x = await save(false, null, null);
      if (x) { document.getElementById('csErr').textContent = 'Speichern fehlgeschlagen: ' + x.message; return; }
      next();
    };
    return true;
  };

  // ---------- Mein Konto ----------
  window.bmConsentCardHtml = function (profile) {
    return isAthlete(profile) ? '<div class="card" id="csCard"><h2>Einwilligung Gesundheitsdaten</h2><div id="csCardBody"><p class="muted">Lade&hellip;</p></div></div>' : '';
  };
  window.bmConsentCardInit = async function (profile) {
    var body = document.getElementById('csCardBody');
    if (!body) return;
    var c;
    try { c = await latest(profile.id); } catch (e) { body.innerHTML = '<p class="muted">Nicht verf&uuml;gbar.</p>'; return; }
    if (c && c.health) {
      body.innerHTML = '<p><span class="cs-badge ok">&#10003; Erteilt</span> am ' + fmtD(c.created_at) + (c.age16 === false ? ' (mit Zustimmung von ' + esc(c.guardian_name || '') + ')' : '') + '</p>' +
        '<details><summary>Text anzeigen</summary><div class="cs-text">' + TEXT + '</div></details>' +
        '<p class="hint">Widerruf: Deine Wellness-Angaben werden gel&ouml;scht, der Wellness-Check entf&auml;llt. Deine Trainer:innen sehen den Widerruf und l&ouml;schen erfasste Statusangaben.</p>' +
        '<button type="button" class="secondary" id="csWithdraw">Einwilligung widerrufen</button><p class="error" id="csWErr"></p>';
      document.getElementById('csWithdraw').onclick = async function () {
        if (!confirm('Einwilligung wirklich widerrufen?\n\nDeine Wellness-Angaben werden dabei gelöscht.')) return;
        var r = await sb.rpc('consent_withdraw', { p_version: VERSION });
        if (r.error) { document.getElementById('csWErr').textContent = 'Fehler: ' + r.error.message; return; }
        profile._healthOk = false;
        if (typeof toast === 'function') toast('Einwilligung widerrufen' + (r.data ? ' – ' + r.data + ' Wellness-Einträge gelöscht.' : '.'));
        window.bmConsentCardInit(profile);
      };
      return;
    }
    body.innerHTML = '<p><span class="cs-badge ' + (c ? 'no' : 'open') + '">' + (c ? 'Nicht erteilt' : 'Noch offen') + '</span>' + (c ? ' (seit ' + fmtD(c.created_at) + ')' : '') + '</p>' +
      '<div class="cs-text">' + TEXT + '</div>' + formHtml('csk') +
      '<button type="button" id="csGive">Einwilligung erteilen</button><p class="error" id="csKErr"></p>';
    bindForm('csk');
    document.getElementById('csGive').onclick = async function () {
      var err = document.getElementById('csKErr'), f = readForm('csk');
      if (f.error) { err.textContent = f.error.replace(' – oder „Ohne Einwilligung weiter“ wählen', ''); return; }
      var x = await save(true, f.age16, f.guardian);
      if (x) { err.textContent = 'Speichern fehlgeschlagen: ' + x.message; return; }
      profile._healthOk = true;
      if (typeof toast === 'function') toast('Einwilligung erteilt.');
      window.bmConsentCardInit(profile);
    };
  };

  // ---------- Nutzerverwaltung ----------
  window.bmConsentLoadAll = async function () {
    var r = await sb.from('consents').select('user_id, version, health, age16, guardian_name, created_at').order('created_at', { ascending: false });
    var m = {};
    (r.data || []).forEach(function (c) { if (!m[c.user_id]) m[c.user_id] = c; });
    return r.error ? null : m;
  };
  window.bmConsentBadge = function (c) {
    if (!c) return '<span class="cs-badge open" title="Noch nicht gefragt (nächste Anmeldung)">Einwilligung offen</span>';
    if (c.health) return '<span class="cs-badge ok" title="Erteilt am ' + fmtD(c.created_at) + (c.age16 === false ? ', Erziehungsberechtigte:r: ' + esc(c.guardian_name || '') : '') + '">Einwilligung &#10003;</span>';
    return '<span class="cs-badge no" title="Abgelehnt/widerrufen am ' + fmtD(c.created_at) + ' – keine Gesundheitsdaten (Wellness, Status) erfassen">Keine Einwilligung</span>';
  };
})();
