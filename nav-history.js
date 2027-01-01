// ============================================================
// Zurück = immer die Seite/Auswahl davor (2026-11-30)
// Merkt sich jede aufgerufene Ansicht (alle globalen render…-Funktionen, die renderShell nutzen) samt Auswahl
// (Argumente) in einem Verlauf. Der „← Zurück“-Knopf oben und die Zurück-Geste/-Taste des Browsers springen
// genau eine Ansicht zurück. Ohne Verlauf (z. B. direkt per Link geöffnet) gilt das bisherige feste Ziel.
// back.sub = true: Unteransicht innerhalb derselben Funktion (z. B. Übungsdetail) → eigener Schritt, Zurück ruft back.go().
// back.guard() (optional, z. B. „Ungespeicherte Änderungen verwerfen?“) wird vor dem Verlassen gefragt.
// Wechsel auf eine Tool-Seite (Load-Tool, Trainingsplanung …): Verlauf wird in sessionStorage gesichert und
// beim Zurückkommen (index.html#zurueck) wiederhergestellt.
// Muss als LETZTES Skript in index.html geladen werden.
// ============================================================
(function () {
  var STACK = [];          // [{ name, args, title }]
  var active = null;       // Eintrag, dessen Ansicht gerade aufgebaut wird / angezeigt ist
  var guard = null;        // back.guard der angezeigten Ansicht
  var restoring = false;   // Zurück-Navigation läuft → Aufruf ersetzt den obersten Eintrag
  var running = 0;         // synchron laufende Ansicht (Weiterleitung innerhalb einer Ansicht = ersetzen)
  var SKIP = { renderShell: 1, renderDashboard: 1 };

  function isProfile(a) { return a && typeof a === 'object' && 'role' in a && 'id' in a; }
  function sig(a) {
    if (a === null || a === undefined) return String(a);
    if (typeof a !== 'object' && typeof a !== 'function') return typeof a + ':' + a;
    if (isProfile(a)) return 'P';
    if (typeof a === 'function') return 'fn';
    if (a.id !== undefined) return 'id:' + a.id;
    try { var s = JSON.stringify(a); return s && s.length < 400 ? s : 'obj'; } catch (e) { return 'obj'; }
  }
  function argSig(args) { return Array.prototype.map.call(args, sig).join('|'); }

  function hpush() { try { history.pushState({ bmNav: STACK.length - 1 }, ''); } catch (e) {} }
  function hreplace() { try { history.replaceState({ bmNav: STACK.length - 1 }, ''); } catch (e) {} }

  function record(name, args) {
    var entry = { name: name, args: Array.prototype.slice.call(args), s: argSig(args), title: '', shown: false };
    var top = STACK[STACK.length - 1];
    if (restoring || (top && top.name === name) || (top && (running > 0 || !top.shown))) {
      if (top) { top.name = name; top.args = entry.args; top.s = entry.s; top.shown = false; active = top; }
      else { STACK.push(entry); active = entry; hreplace(); }
      return;
    }
    for (var i = 0; i < STACK.length; i++) {
      if (STACK[i].name === name && STACK[i].s === entry.s) {   // Ansicht liegt schon im Verlauf → dorthin zurückspringen
        STACK.length = i + 1; STACK[i].args = entry.args; STACK[i].shown = false; active = STACK[i]; hpush(); return;
      }
    }
    if (name === 'renderMenu') STACK.length = 0;                  // Dashboard = neuer Anfang
    STACK.push(entry); active = entry;
    if (STACK.length === 1) hreplace(); else hpush();
  }

  function wrap(name) {
    var orig = window[name];
    if (typeof orig !== 'function' || orig.__bmNav) return;
    var w = function () {
      record(name, arguments);
      running++;
      try { return orig.apply(this, arguments); } finally { running--; }
    };
    w.__bmNav = true;
    window[name] = w;
  }

  Object.getOwnPropertyNames(window).forEach(function (k) {
    if (!/^render[A-Z]/.test(k) || SKIP[k]) return;
    var f; try { f = window[k]; } catch (e) { return; }
    if (typeof f === 'function' && (k === 'renderMenu' || String(f).indexOf('renderShell(') !== -1)) wrap(k);
  });

  function goTo(idx) {
    if (idx < 0 || idx >= STACK.length) return false;
    var top = STACK[STACK.length - 1], oneStep = idx === STACK.length - 2, e = STACK[idx];
    STACK.length = idx + 1;
    restoring = true;
    try {
      if (top && top.sub && oneStep && top.go) top.go();            // Unteransicht → zurück zur Liste ohne Neuladen
      else if (e.sub) e.go();
      else window[e.name].apply(null, e.args);
    } finally { restoring = false; }
    return true;
  }

  function prevTitle() { var p = STACK[STACK.length - 2]; return p && p.title; }

  // renderShell: Zurück-Knopf auf die vorige Ansicht umlenken
  var origShell = window.renderShell;
  window.renderShell = function (profile, activeKey, title, contentHtml, back) {
    var r = origShell.apply(this, arguments);
    var top = STACK[STACK.length - 1];
    if (back && back.sub && active && !restoring) {
      if (top && top.sub) { top.title = title; top.go = back.go; }
      else { STACK.push({ name: null, sub: true, go: back.go, title: title, args: [], s: '', shown: true }); hpush(); }
    } else if (top && top.sub && !restoring) {
      STACK.pop();                                                  // Unteransicht per eigenem Knopf verlassen
      if (active) { active.title = title; active.shown = true; }
    } else if (active) { active.title = title; active.shown = true; }
    guard = back && typeof back.guard === 'function' ? back.guard : null;
    var btn = document.getElementById('backBtn');
    if (btn && STACK.length >= 2) {
      btn.innerHTML = '&larr; ' + esc(prevTitle() || 'Zurück');
      btn.onclick = function () { history.back(); };
    }
    return r;
  };

  window.addEventListener('popstate', function (ev) {
    if (!STACK.length) return;
    var j = ev.state && typeof ev.state.bmNav === 'number' ? ev.state.bmNav : 0;
    if (j >= STACK.length - 1) j = STACK.length - 2;
    if (guard && !guard()) { hpush(); return; }                    // Verlassen abgebrochen → Eintrag wiederherstellen
    if (j < 0) {                                                    // kein Verlauf: festes Ziel (z. B. Dashboard)
      var btn = document.getElementById('backBtn');
      if (btn) btn.click();
      return;
    }
    goTo(j);
  });

  // ---- Tool-Seiten: Verlauf sichern und beim Zurückkommen wiederherstellen ----
  function saveForLeave() {
    var list = [], uid = null;
    STACK.forEach(function (e) {
      if (e.sub) return;
      e.args.forEach(function (a) { if (isProfile(a)) uid = a.id; });
      var ok = true;
      var args = e.args.map(function (a) {
        if (isProfile(a)) return { __p: 1 };
        if (a === null || a === undefined || typeof a === 'string' || typeof a === 'number' || typeof a === 'boolean') return a === undefined ? null : a;
        ok = false; return null;
      });
      if (ok) list.push({ name: e.name, args: args, title: e.title });
    });
    try {
      if (list.length) { sessionStorage.setItem('bm_nav_stack', JSON.stringify({ uid: uid, list: list })); history.replaceState(history.state, '', location.pathname + '#zurueck'); }
      else sessionStorage.removeItem('bm_nav_stack');
    } catch (e) {}
  }
  window.addEventListener('pagehide', saveForLeave);

  // Aufruf aus renderDashboard bei index.html#zurueck: true = Verlauf wiederhergestellt
  window.bmNavResume = function (profile) {
    var saved = null, list;
    try { saved = JSON.parse(sessionStorage.getItem('bm_nav_stack') || 'null'); } catch (e) {}
    if (!saved || !profile || saved.uid !== profile.id) return false;   // nur für dieselbe angemeldete Person
    list = saved.list;
    if (!list || !list.length) return false;
    list = list.filter(function (e) { return typeof window[e.name] === 'function'; });
    if (!list.length) return false;
    STACK = list.map(function (e) {
      var args = e.args.map(function (a) { return a && a.__p ? profile : a; });
      return { name: e.name, args: args, s: argSig(args), title: e.title, shown: true };
    });
    try { history.replaceState({ bmNav: 0 }, '', location.pathname); } catch (e) {}
    for (var i = 1; i < STACK.length; i++) try { history.pushState({ bmNav: i }, ''); } catch (e) {}
    goTo(STACK.length - 1);
    return true;
  };
})();
