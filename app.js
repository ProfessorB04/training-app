// ============================================================
// Balance Movement Training App — Supabase-Version
// ============================================================
const SUPABASE_URL = "https://hbrtzjrhaluoabvfkbkb.supabase.co";
const SUPABASE_ANON_KEY = "eyJhbGciOiJIUzI1NiIsInR5cCI6IkpXVCJ9.eyJpc3MiOiJzdXBhYmFzZSIsInJlZiI6ImhicnR6anJoYWx1b2FidmZrYmtiIiwicm9sZSI6ImFub24iLCJpYXQiOjE3OTAxNDkxMTgsImV4cCI6MjEwNTcyNTExOH0.fSav78jlqCLFBhwObAe5CS3cTlccndJlyDaY640j0nI";

// Eigene (No-op-)Sperre statt Browser-LockManager: verhindert Hänger, wenn mehrere Tabs der App offen sind
const sb = window.supabase.createClient(SUPABASE_URL, SUPABASE_ANON_KEY, {
  auth: { lock: async (_name, _timeout, fn) => await fn() },
});

// Notfall-Anzeige, falls der Start trotzdem hängt
function showStartProblem(reason) {
  appEl.innerHTML = `
    <main class="login-page"><div class="login-card">
      <div class="login-logo"><img src="${LOGO_SRC}" alt="Balance Movement"></div>
      <h1>Die App l&auml;dt gerade nicht</h1>
      <p class="sub">${esc(reason)}</p>
      <div class="auth-form">
        <button type="button" id="probReload">Neu laden</button>
        <button type="button" class="secondary" id="probReset">Anmeldung zur&uuml;cksetzen &amp; neu anmelden</button>
      </div>
      <p class="hint" style="text-align:center;">Tipp: Andere offene Tabs der App schlie&szlig;en.</p>
    </div></main>`;
  document.getElementById('probReload').onclick = () => location.reload();
  document.getElementById('probReset').onclick = () => {
    try { Object.keys(localStorage).filter(k => k.startsWith('sb-')).forEach(k => localStorage.removeItem(k)); } catch (e) {}
    location.href = location.pathname;
  };
}
setTimeout(() => {
  if (!document.querySelector('.shell, .login-page')) showStartProblem('Der Start hat länger als 10 Sekunden gedauert (Anmeldung oder Verbindung hängt).');
}, 10000);
const appEl = document.getElementById('app');
const LOGO_SRC = 'logo-balance-movement.png';

// Entschärft Text für HTML – auch in Attributen (title="…", value="…"), deshalb inkl. Anführungszeichen.
function esc(s) {
  return String(s ?? '').replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
}

function toast(msg) {
  const t = document.getElementById('toast');
  t.textContent = msg;
  t.classList.add('show');
  setTimeout(() => t.classList.remove('show'), 2200);
}

// Datum als JJJJ-MM-TT in Ortszeit (toISOString wäre UTC und verschiebt kurz nach Mitternacht den Tag)
function localIso(d) { return d.getFullYear() + '-' + String(d.getMonth() + 1).padStart(2, '0') + '-' + String(d.getDate()).padStart(2, '0'); }
// Mo–So der aktuellen Woche, mit offset Wochen davor (−) bzw. danach (+)
function weekDates(offset) {
  const now = new Date();
  const day = (now.getDay() + 6) % 7; // 0 = Montag
  const monday = new Date(now.getFullYear(), now.getMonth(), now.getDate() - day + 7 * (offset || 0));
  const days = [];
  for (let i = 0; i < 7; i++) days.push(localIso(new Date(monday.getFullYear(), monday.getMonth(), monday.getDate() + i)));
  return days;
}
// ISO-Kalenderwoche
function isoWeek(iso) {
  const d = new Date(iso + 'T00:00:00');
  const t = new Date(Date.UTC(d.getFullYear(), d.getMonth(), d.getDate()));
  const dn = t.getUTCDay() || 7; t.setUTCDate(t.getUTCDate() + 4 - dn);
  const y0 = new Date(Date.UTC(t.getUTCFullYear(), 0, 1));
  return { week: Math.ceil(((t - y0) / 86400000 + 1) / 7), year: t.getUTCFullYear() };
}

// ---------------- Rollen ----------------
// admin   = volle Rechte inkl. Nutzerverwaltung (Einladen, Rollen ändern)
// trainer = alle Inhalte (Team-Übersichten, Trainingsplanung …), aber keine Nutzerverwaltung
// athlete = eigene Einträge
const ROLE_LABELS = { admin: 'Admin', trainer: 'Trainer:in', athlete: 'Athlet:in', coach: 'Coach (Scouting)' };
const isAdmin = (profile) => profile.role === 'admin';
const isStaff = (profile) => profile.role === 'admin' || profile.role === 'trainer';
const isCoach = (profile) => profile.role === 'coach';       // Scouting-Coach: sieht nur Scouting + Mein Konto
const isAthlete = (profile) => profile.role === 'athlete';

// ---------------- App-Shell (Sidebar + Kopfzeile) ----------------
// Tool-Rechte je Athlet:in (profiles.permissions); Admin + Trainer:innen haben immer vollen Zugriff
const PERM_DEFAULT = { srpe: 'edit', wellness: 'none', trainingsplan: 'none', warmup: 'none', meinplan: 'edit', condition: 'edit' };
const perm = (profile, tool) => isStaff(profile) ? 'edit' : ((profile.permissions || PERM_DEFAULT)[tool] || 'none');
const can = (profile, tool) => perm(profile, tool) !== 'none';

const NAV_ITEMS = [
  { key: 'menu', label: 'Dashboard', icon: '&#127968;', show: () => true },
  { key: 'trainingsplan', label: 'Trainingsplanung', icon: '&#128203;', show: p => !isCoach(p) && can(p, 'trainingsplan') },
  { key: 'meinplan', label: 'Mein Trainingsplan', icon: '&#127947;', show: p => isAthlete(p) && can(p, 'meinplan') },
  { key: 'condition', label: 'Conditioning', icon: '&#9201;&#65039;', show: p => isAthlete(p) && can(p, 'condition') },
  { key: 'correctives', label: 'Correctives', icon: '&#129496;', show: p => isAthlete(p) && !!p._crHas },   // nur mit aktivem Homework-Programm
  { key: 'loadmanagement', label: 'Load Management', icon: '&#128200;', show: p => isStaff(p) },
  { key: 'srpe', label: 'Session-RPE', icon: '&#128200;', show: p => isAthlete(p) && can(p, 'srpe') },
  { key: 'wellness', label: 'Wellness-Check', icon: '&#128154;', show: p => isAthlete(p) && can(p, 'wellness') && p._healthOk !== false },
  { key: 'testungen', label: 'Testungen & Assessments', icon: '&#129514;', show: p => isStaff(p) },
  { key: 'warmup', label: 'Warm-Up', icon: '&#128293;', show: p => !isCoach(p) && !isStaff(p) && can(p, 'warmup') },   // Staff: Warm-Up liegt in der Trainingsplanung
  { key: 'scouting', label: 'Scouting', icon: '&#127936;', show: p => isStaff(p) || isCoach(p) || (isAthlete(p) && !!p._scHas) },
  { key: 'uebungen', label: 'Übungsbibliothek', icon: '&#128218;', show: p => isStaff(p) },
  { key: 'athleten', label: 'Athletenverwaltung', icon: '&#127939;', show: p => isStaff(p) },
  { key: 'team', label: 'Nutzerverwaltung', icon: '&#128101;', show: p => isAdmin(p) },
  { key: 'konto', label: 'Mein Konto', icon: '&#128100;', show: () => true },
];

// Zentrale Navigation (Seitenleiste, Kacheln, Sprungziele #…)
function navigate(profile, key) {
  const item = NAV_ITEMS.find(x => x.key === key);
  if (key === 'warmup' && isStaff(profile)) { window.location.href = 'warmup.html'; return; }       // Staff: Warm-Up liegt in der Trainingsplanung
  if (key === 'condition' && isStaff(profile)) { renderConditionHub(profile); return; }   // Staff: Conditioning liegt in der Trainingsplanung
  if (key === 'correctives' && isStaff(profile)) { renderCrHub(profile); return; }      // Staff: Correctives liegt in der Trainingsplanung
  if (!item || !item.show(profile)) { renderMenu(profile); return; }
  if (key === 'menu') renderMenu(profile);
  else if (key === 'trainingsplan') { if (isStaff(profile)) renderTpHub(profile); else window.location.href = 'trainingsplan.html'; }
  else if (key === 'meinplan') renderMyPlan(profile);
  else if (key === 'warmup') window.location.href = 'warmup.html';
  else if (key === 'loadmanagement') renderLoadHub(profile);
  else if (key === 'condition') { if (isStaff(profile)) renderConditionHub(profile); else renderMyConditionList(profile); }
  else if (key === 'correctives') renderMyCorrectives(profile);
  else if (key === 'scouting') { if (isStaff(profile) || isCoach(profile)) renderScHub(profile); else renderMyScouting(profile); }
  else if (key === 'srpe') renderAthleteDashboard(profile);
  else if (key === 'wellness') renderWellnessPage(profile);
  else if (key === 'testungen') renderTestingPage(profile);
  else if (key === 'athleten') renderAthletesPage(profile);
  else if (key === 'uebungen') renderExLibPage(profile);
  else if (key === 'team') renderTeamPage(profile);
  else if (key === 'konto') renderAccountPage(profile);
}

// ---------------- Mein Konto: Benutzername + Passwort ändern ----------------
async function renderAccountPage(profile) {
  let email = '';
  try { const { data: { user } } = await sb.auth.getUser(); email = (user && user.email) || ''; } catch (e) {}
  const { data: pr } = await sb.from('profiles').select('username').eq('id', profile.id).single();
  const uname = (pr && pr.username) || '';
  const noMail = isNoMail(email);
  const content = `
    <div class="card">
      <h2>Anmeldung</h2>
      <div class="cred-grid">
        <span>Name</span><b>${esc(profile.name || '')}</b>
        <span>Benutzername</span><b>${uname ? esc(uname) : '<span class="muted">keiner</span>'}</b>
        <span>E-Mail</span><b>${noMail || !email ? '<span class="muted">ohne E-Mail</span>' : esc(email)}</b>
      </div>
      <p class="hint">Anmelden kannst du dich mit ${uname && !noMail ? 'dem Benutzernamen oder der E-Mail' : (uname ? 'dem Benutzernamen' : 'der E-Mail')}.</p>
    </div>
    <div class="card">
      <h2>Benutzername &auml;ndern</h2>
      <form id="accUnameForm" class="auth-form" style="max-width:420px;">
        <label>Neuer Benutzername<input type="text" id="accUname" value="${esc(uname)}" autocapitalize="none" autocorrect="off" spellcheck="false" placeholder="z. B. lotta.m"></label>
        <p class="hint" style="margin:0;">3&ndash;30 Zeichen: a&ndash;z, 0&ndash;9, Punkt, Bindestrich, Unterstrich. Merk ihn dir gut &mdash; du brauchst ihn zum Anmelden.${noMail ? '' : ' Leer lassen = Anmeldung nur noch mit E-Mail.'}</p>
        <button type="submit">Benutzername speichern</button>
        <p class="error" id="accUnameErr"></p>
      </form>
    </div>
    <div class="card">
      <h2>Passwort &auml;ndern</h2>
      <form id="accPwForm" class="auth-form" style="max-width:420px;">
        <input type="text" name="username" autocomplete="username" value="${esc(uname || email)}" hidden>
        <label>Neues Passwort<input type="password" id="accPw1" required minlength="10" autocomplete="new-password"></label>
        <label>Passwort wiederholen<input type="password" id="accPw2" required minlength="10" autocomplete="new-password"></label>
        <button type="submit">Passwort speichern</button>
        <p class="error" id="accPwErr"></p>
      </form>
    </div>
    ${window.bmPwaCardHtml ? window.bmPwaCardHtml() : ''}
    ${window.bmConsentCardHtml ? window.bmConsentCardHtml(profile) : ''}
    ${window.bmMfaCardHtml || ''}`;
  renderShell(profile, 'konto', 'Mein Konto', content);
  if (window.bmConsentCardInit) window.bmConsentCardInit(profile);
  if (window.bmMfaCardInit) window.bmMfaCardInit();
  const unIn = document.getElementById('accUname');
  unIn.addEventListener('input', () => { unIn.value = unIn.value.toLowerCase().replace(/\s/g, ''); });
  document.getElementById('accUnameForm').onsubmit = async (e) => {
    e.preventDefault();
    const v = unIn.value.trim().toLowerCase();
    const errEl = document.getElementById('accUnameErr');
    errEl.textContent = '';
    if (v === uname) { toast('Keine Änderung.'); return; }
    const { data, error } = await sb.functions.invoke('invite-user', { body: { action: 'setOwnUsername', username: v } });
    if (error || (data && data.error)) { errEl.textContent = (data && data.error) ? data.error : 'Fehler: ' + error.message; return; }
    toast(data.username ? 'Benutzername „' + data.username + '“ gespeichert.' : 'Benutzername entfernt.');
    renderAccountPage(profile);
  };
  document.getElementById('accPwForm').onsubmit = async (e) => {
    e.preventDefault();
    const p1 = document.getElementById('accPw1').value, p2 = document.getElementById('accPw2').value;
    const errEl = document.getElementById('accPwErr');
    if (p1 !== p2) { errEl.textContent = 'Passwörter stimmen nicht überein.'; return; }
    const { error } = await sb.auth.updateUser({ password: p1 });
    if (error) { errEl.textContent = 'Fehler: ' + error.message; return; }
    errEl.textContent = '';
    e.target.reset();
    toast('Passwort geändert.');
  };
}

function renderShell(profile, activeKey, title, contentHtml, back) {
  if (!back && activeKey !== 'menu') back = { label: 'Dashboard', go: () => renderMenu(profile) };
  const navHtml = NAV_ITEMS
    .filter(item => item.show(profile))
    .map(item => {
      const isActive = item.key === activeKey;
      const cls = 'nav-item' + (isActive ? ' active' : '') + (item.soon ? ' disabled' : '');
      const soonTag = item.soon ? '<span class="soon-tag">bald</span>' : '';
      return `<button type="button" class="${cls}" data-nav="${item.key}" title="${esc(item.label)}" ${item.soon ? 'disabled' : ''}>
        <span class="ic">${item.icon}</span><span class="lbl">${esc(item.label)}</span>${soonTag}
      </button>`;
    }).join('');

  let collapsed = false;
  try { collapsed = localStorage.getItem('bm_sidebar_collapsed') === '1'; } catch (e) {}

  appEl.innerHTML = `
    <div class="shell${collapsed ? ' collapsed' : ''}" id="shell">
      <div class="sidebar-scrim" id="sidebarScrim"></div>
      <aside class="sidebar" id="sidebar">
        <div class="sidebar-header">
          <img src="${LOGO_SRC}" alt="Balance Movement">
          <div class="org-sub">Trainings-App</div>
        </div>
        <button type="button" class="collapse-btn" id="collapseBtn" title="Menü ein-/ausklappen" aria-label="Menü ein- oder ausklappen">
          <span class="ic">&#171;</span><span class="lbl">Menü einklappen</span>
        </button>
        <nav class="sidebar-nav">${navHtml}</nav>
        <div class="sidebar-footer">
          <div class="sidebar-user"><b>${esc(profile.name)}</b>${ROLE_LABELS[profile.role] || ''}</div>
          <button type="button" id="logoutBtn" title="Abmelden"><span class="lbl">Abmelden</span><span class="ic-only">&#10162;</span></button>
          <div class="sidebar-legal"><a href="datenschutz.html">Datenschutz</a> &middot; <a href="datenschutz.html#impressum">Impressum</a></div>
        </div>
      </aside>
      <div class="main-area">
        <header class="topbar">
          <button class="menu-toggle" id="menuToggle" type="button" aria-label="Men&uuml;">&#9776;</button>
          <div class="topbar-title">
            ${back ? `<button type="button" class="back-btn" id="backBtn">&larr; ${esc(back.label || 'Zurück')}</button>` : ''}
            <h1>${esc(title)}</h1>
          </div>
          <span></span>
        </header>
        <main class="wrap">${contentHtml}</main>
      </div>
    </div>
  `;

  if (back) document.getElementById('backBtn').onclick = back.go;

  document.getElementById('logoutBtn').onclick = async () => {
    try { localStorage.removeItem('bm_last_activity'); } catch (e) {}
    await sb.auth.signOut();
  };

  appEl.querySelectorAll('.nav-item[data-nav]').forEach(btn => {
    btn.onclick = () => navigate(profile, btn.dataset.nav);
  });

  const sidebar = document.getElementById('sidebar');
  const scrim = document.getElementById('sidebarScrim');
  const toggle = document.getElementById('menuToggle');
  document.documentElement.classList.remove('menu-open');
  if (toggle) {
    // Menü offen: Seite dahinter sperren, nur das Menü scrollt (iPhone)
    toggle.onclick = () => { sidebar.classList.add('open'); scrim.classList.add('show'); document.documentElement.classList.add('menu-open'); sidebar.scrollTop = 0; };
    scrim.onclick = () => { sidebar.classList.remove('open'); scrim.classList.remove('show'); document.documentElement.classList.remove('menu-open'); };
  }
  // Seitenleiste am Desktop einklappen (nur Symbole) – Zustand bleibt gespeichert
  document.getElementById('collapseBtn').onclick = () => {
    const shell = document.getElementById('shell');
    const now = !shell.classList.contains('collapsed');
    shell.classList.toggle('collapsed', now);
    try { localStorage.setItem('bm_sidebar_collapsed', now ? '1' : '0'); } catch (e) {}
  };
}

// ---------------- Login ----------------
// Öffentliche Registrierung ist bewusst deaktiviert (höchster Zugriffsschutz) —
// neue Zugänge legt ausschließlich der Trainer/Administrator an.
function renderAuth() {
  appEl.innerHTML = `
    <main class="login-page">
      <div class="login-card">
        <div class="login-logo"><img src="${LOGO_SRC}" alt="Balance Movement"></div>
        <h1>Balance Movement</h1>
        <p class="sub">Trainings-App</p>
        <form id="loginForm" class="auth-form">
          <label>E-Mail oder Benutzername<input type="text" id="loginEmail" required autocomplete="username" autocapitalize="none" autocorrect="off" spellcheck="false"></label>
          <label>Passwort<input type="password" id="loginPassword" required autocomplete="current-password"></label>
          <button type="submit">Anmelden</button>
          <p class="error" id="loginError">${(() => { try { const f = sessionStorage.getItem('bm_idle_logout'); sessionStorage.removeItem('bm_idle_logout'); return f ? 'Du wurdest nach 30 Minuten Inaktivit&auml;t automatisch abgemeldet.' : ''; } catch (e) { return ''; } })()}</p>
        </form>
        <form id="forgotForm" class="auth-form" hidden>
          <label>E-Mail<input type="email" id="forgotEmail" required autocomplete="username"></label>
          <button type="submit">Link zum Zur&uuml;cksetzen senden</button>
          <p class="hint" style="margin:0;">Nur mit E-Mail m&ouml;glich. Wer sich mit Benutzernamen anmeldet, bekommt ein neues Einmalpasswort vom Trainer.</p>
          <p class="error" id="forgotError"></p>
          <p class="ok" id="forgotOk"></p>
        </form>
        <p class="hint" style="margin-top:16px;text-align:center;">
          <a href="#" id="forgotToggle">Passwort vergessen?</a>
        </p>
        ${window.bmPwaLoginHtml ? window.bmPwaLoginHtml() : ''}
        <p class="hint" style="text-align:center;">Kein Zugang? Wende dich an deinen Trainer — Konten werden ausschließlich persönlich vergeben, es gibt keine Selbstregistrierung.</p>
        <p class="hint" style="text-align:center;margin-bottom:0;"><a href="datenschutz.html">Datenschutz</a> &middot; <a href="datenschutz.html#impressum">Impressum</a></p>
      </div>
    </main>
  `;

  document.getElementById('loginForm').onsubmit = async (e) => {
    e.preventDefault();
    const login = document.getElementById('loginEmail').value.trim();
    const password = document.getElementById('loginPassword').value;
    const errEl = document.getElementById('loginError');
    if (window.appIdleFreshLogin) window.appIdleFreshLogin();
    if (login.includes('@')) {
      const { error } = await sb.auth.signInWithPassword({ email: login, password });
      errEl.textContent = error ? 'E-Mail oder Passwort falsch.' : '';
      return;
    }
    // Benutzername: Prüfung auf dem Server (E-Mail-Adresse wird nie an den Browser gegeben)
    errEl.textContent = '';
    const { data, error } = await sb.functions.invoke('invite-user', { body: { action: 'login', username: login.toLowerCase(), password } });
    if (error || !data || !data.access_token) { errEl.textContent = 'Benutzername oder Passwort falsch.'; return; }
    const { error: sErr } = await sb.auth.setSession({ access_token: data.access_token, refresh_token: data.refresh_token });
    if (sErr) errEl.textContent = 'Anmeldung fehlgeschlagen: ' + sErr.message;
  };

  const loginForm = document.getElementById('loginForm');
  const forgotForm = document.getElementById('forgotForm');
  const forgotToggle = document.getElementById('forgotToggle');
  forgotToggle.onclick = (e) => {
    e.preventDefault();
    const showingForgot = !forgotForm.hidden;
    loginForm.hidden = !showingForgot;
    forgotForm.hidden = showingForgot;
    forgotToggle.textContent = showingForgot ? 'Passwort vergessen?' : 'Zurück zur Anmeldung';
  };

  forgotForm.onsubmit = async (e) => {
    e.preventDefault();
    const email = document.getElementById('forgotEmail').value.trim();
    const errEl = document.getElementById('forgotError');
    const okEl = document.getElementById('forgotOk');
    errEl.textContent = '';
    okEl.textContent = '';
    const { error } = await sb.auth.resetPasswordForEmail(email, {
      redirectTo: window.location.origin + window.location.pathname,
    });
    if (error) {
      errEl.textContent = 'Fehler: ' + error.message;
    } else {
      okEl.textContent = 'Falls dieses Konto existiert, wurde eine E-Mail zum Zurücksetzen verschickt.';
      e.target.reset();
    }
  };
}

// ---------------- Neues Passwort setzen (Einmalpasswort, Einladung oder "Passwort vergessen") ----------------
function mustChangePassword(user) {
  return !!(user && user.user_metadata && user.user_metadata.must_change_password);
}

async function renderSetPassword() {
  // E-Mail des Kontos mit anzeigen: sonst speichert der Passwort-Manager des Browsers das neue Passwort
  // beim falschen Konto (z. B. beim Admin-Zugang, wenn mehrere Personen dasselbe Gerät nutzen).
  let email = '';
  try {
    const { data: { user } } = await sb.auth.getUser(); email = (user && user.email) || '';
    const { data: pr } = await sb.from('profiles').select('username').eq('id', user.id).single();
    if (pr && pr.username && (isNoMail(email) || !email)) email = pr.username;
  } catch (e) {}
  appEl.innerHTML = `
    <main class="login-page">
      <div class="login-card">
        <div class="login-logo"><img src="${LOGO_SRC}" alt="Balance Movement"></div>
        <h1>Willkommen</h1>
        <p class="sub">Bitte lege jetzt dein eigenes Passwort fest (mind. 10 Zeichen). Das Einmalpasswort ist danach ung&uuml;ltig.</p>
        <form id="setPwForm" class="auth-form">
          <label>Konto<input type="text" id="setPwUser" name="username" autocomplete="username" value="${esc(email)}" readonly></label>
          <label>Neues Passwort<input type="password" id="newPassword" required minlength="10" autocomplete="new-password"></label>
          <label>Passwort wiederholen<input type="password" id="newPassword2" required minlength="10" autocomplete="new-password"></label>
          <button type="submit">Passwort speichern</button>
          <p class="error" id="setPwError"></p>
        </form>
        <p class="hint" style="text-align:center;margin-top:14px;"><a href="#" id="setPwLogout">Abmelden</a></p>
      </div>
    </main>
  `;

  document.getElementById('setPwForm').onsubmit = async (e) => {
    e.preventDefault();
    const p1 = document.getElementById('newPassword').value;
    const p2 = document.getElementById('newPassword2').value;
    const errEl = document.getElementById('setPwError');
    if (p1 !== p2) {
      errEl.textContent = 'Passwörter stimmen nicht überein.';
      return;
    }
    const { error } = await sb.auth.updateUser({ password: p1, data: { must_change_password: false } });
    if (error) {
      errEl.textContent = 'Fehler: ' + error.message;
      return;
    }
    history.replaceState(null, '', window.location.pathname);
    toast('Passwort gespeichert.');
    const { data: { user } } = await sb.auth.getUser();
    if (user) { CURRENT_USER_ID = user.id; renderDashboard(user); }
  };

  document.getElementById('setPwLogout').onclick = async (e) => {
    e.preventDefault();
    await sb.auth.signOut();
  };
}

function isRecoveryOrInviteLink() {
  const hash = window.location.hash || '';
  return hash.includes('type=recovery') || hash.includes('type=invite');
}

// ---------------- Dashboard-Router ----------------
async function renderDashboard(user) {
  appEl.innerHTML = `<main class="wrap"><p class="muted">Lade&hellip;</p></main>`;

  const { data: profile, error } = await sb
    .from('profiles')
    .select('*')
    .eq('id', user.id)
    .single();

  if (error || !profile) {
    showStartProblem('Profil konnte nicht geladen werden' + (error ? ': ' + error.message : '.'));
    return;
  }

  if (window.appIdleStart) window.appIdleStart(sb, profile.role);   // Auto-Abmeldung nur Admin/Trainer
  if (window.bmConsentGate && await window.bmConsentGate(profile, () => renderDashboard(user))) return;   // Einwilligung Gesundheitsdaten (Athlet:innen)
  if (isAthlete(profile) && typeof crHasProgram === 'function') profile._crHas = await crHasProgram(profile);   // Menüpunkt „Correctives“
  if (isAthlete(profile) && typeof scHasShared === 'function') profile._scHas = await scHasShared(profile);     // Menüpunkt „Scouting“ (freigegebene Reports)
  const hashKey = (window.location.hash || '').slice(1);
  if (hashKey === 'zurueck' && window.bmNavResume && window.bmNavResume(profile)) return;   // Rückkehr von einer Tool-Seite: Verlauf wiederherstellen
  if (hashKey === 'zurueck') { history.replaceState(null, '', window.location.pathname); renderMenu(profile); return; }
  if (hashKey) {
    history.replaceState(null, '', window.location.pathname);
    // Athlet:innen: altes Sprungziel „Load Management“ = Session-RPE
    navigate(profile, hashKey === 'loadmanagement' && !isStaff(profile) ? 'srpe' : hashKey);
    return;
  }
  if (isCoach(profile)) { navigate(profile, 'scouting'); return; }   // Coach landet direkt im Scouting
  renderMenu(profile);
}

// ---------------- Load Management: Übersicht (Admin + Trainer:innen) ----------------
function renderLoadHub(profile) {
  const content = `
    <div class="menu-grid">
      <a class="menu-card tint-load" href="loadmanagement.html#daten" style="text-decoration:none;">
        <span class="mc-icon">&#128202;</span>
        <span class="mc-title">Load Management: Daten &amp; Ampel</span>
        <span class="mc-sub">Kader, Rohdaten-Import (Session-RPE &amp; Wellness, auch aus der App), Ampel je Athlet:in, Team-&Uuml;bersicht &mdash; mehrere Teams &amp; Layouts</span>
      </a>
      <a class="menu-card tint-warm" href="loadmanagement.html#steuerung" style="text-decoration:none;">
        <span class="mc-icon">&#129517;</span>
        <span class="mc-title">Wochensteuerung &amp; Trainingsempfehlung</span>
        <span class="mc-sub">Aus den Load-Werten: Team-Wochenplan (Volumen/Intensit&auml;t), Analyse, Empfehlung je Athlet:in, Coach-Notiz &mdash; PDF/Word f&uuml;r den Headcoach</span>
      </a>
      <button class="menu-card tint-plan" type="button" id="loadAppEntries">
        <span class="mc-icon">&#128241;</span>
        <span class="mc-title">sRPE-Eintr&auml;ge aus der App</span>
        <span class="mc-sub">Was Athlet:innen mit eigenem Zugang in der App eintragen &mdash; Wochen&uuml;bersicht nach Gruppe</span>
      </button>
      <button class="menu-card tint-team" type="button" id="loadWellnessPreview">
        <span class="mc-icon">&#128065;</span>
        <span class="mc-title">Wellness-Fragebogen (Vorschau)</span>
        <span class="mc-sub">So sieht der Fragebogen f&uuml;r Athlet:innen aus &mdash; Freischaltung je Person in der Nutzerverwaltung</span>
      </button>
    </div>
    <p class="hint">Die Daten im Load-Management-Tool werden im jeweiligen Browser gespeichert. Zum &Uuml;bertragen auf ein anderes Ger&auml;t im Tool &bdquo;Export (JSON)&ldquo; &rarr; &bdquo;Import&ldquo; nutzen.</p>
  `;
  renderShell(profile, 'loadmanagement', 'Load Management', content);
  document.getElementById('loadAppEntries').onclick = () => renderTrainerDashboard(profile);
  document.getElementById('loadWellnessPreview').onclick = () => renderWellnessPage(profile, true);
}

// ---------------- Testungen & Assessments (Admin + Trainer:innen) ----------------
function renderTestingPage(profile) {
  const content = `
    <div class="menu-grid">
      <a class="menu-card tint-test" href="test-performance.html" style="text-decoration:none;">
        <span class="mc-icon">&#127941;</span>
        <span class="mc-title">Performance-Test</span>
        <span class="mc-sub">Anthropometrie, Mobility, Sprint, Jump, Agility, 30-15 IFT &mdash; Excel/Word/PDF</span>
      </a>
      <a class="menu-card tint-load" href="test-ift.html" style="text-decoration:none;">
        <span class="mc-icon">&#127939;</span>
        <span class="mc-title">30-15 IFT</span>
        <span class="mc-sub">Test mit Signalt&ouml;nen, VIFT/VO&#8322;max, Trainingszonen</span>
      </a>
    </div>
    <p class="hint">Die Testdaten werden im jeweiligen Browser gespeichert. Zum &Uuml;bertragen von einem anderen Ger&auml;t im Tool &bdquo;Sicherung speichern&ldquo; &rarr; &bdquo;Sicherung laden&ldquo; nutzen. Beim Performance-Test kommen die Athlet:innen beim Anlegen eines Tests aus der Athletenverwaltung.</p>
  `;
  renderShell(profile, 'testungen', 'Testungen & Assessments', content);
}

// ---------------- Kategorie-Menü ----------------
const MENU_TILES = [
  { key: 'trainingsplan', tint: 'tint-plan', icon: '&#128203;', title: 'Trainingsplanung', sub: 'Pl&auml;ne erstellen, in der App ver&ouml;ffentlichen, Auswertung (bewegte Last, Ampel)' },
  { key: 'meinplan', tint: 'tint-plan', icon: '&#127947;', title: 'Mein Trainingsplan', sub: 'Dein Plan: S&auml;tze, Wiederholungen und Gewicht eintragen' },
  { key: 'condition', tint: 'tint-cond', icon: '&#9201;&#65039;', title: 'Conditioning', sub: 'Ausdauer- &amp; Konditionseinheiten &mdash; individuell nach Tempo (vIFT) und Herzfrequenz' },
  { key: 'correctives', tint: 'tint-ath', icon: '&#129496;', title: 'Correctives', sub: 'Deine Hausaufgaben: Mobilit&auml;t, Atmung, Stabilit&auml;t &mdash; abhaken, was du gemacht hast' },
  { key: 'loadmanagement', tint: 'tint-load', icon: '&#128200;', title: 'Load Management', sub: 'Rohdaten-Import, Ampel, Wochensteuerung, sRPE &amp; Wellness aus der App' },
  { key: 'srpe', tint: 'tint-load', icon: '&#128200;', title: 'Session-RPE', sub: 'Einheit eintragen: Anstrengung (1&ndash;10) und Dauer' },
  { key: 'wellness', tint: 'tint-ath', icon: '&#128154;', title: 'Wellness-Check', sub: 'Morgens vor dem Training &ndash; 4 kurze Fragen' },
  { key: 'testungen', tint: 'tint-test', icon: '&#129514;', title: 'Testungen &amp; Assessments', sub: 'Performance-Test, 30-15 IFT' },
  { key: 'scouting', tint: 'tint-test', icon: '&#127936;', title: 'Scouting', sub: 'Gegner-Scouting Basketball: Kader, Scouting-Reports, Video-Clips' },
  { key: 'warmup', tint: 'tint-warm', icon: '&#128293;', title: 'Warm-Up', sub: 'Mobility-, Dynamic-, Runner&rsquo;s-ABC-Bibliothek, Warm-Up-Sessions' },
  { key: 'uebungen', tint: 'tint-lib', icon: '&#128218;', title: '&Uuml;bungsbibliothek', sub: '&Uuml;bungen &amp; Optionen (Ger&auml;t, Position, Ausf&uuml;hrung) zentral verwalten &ndash; Grundlage der Trainingsplanung' },
  { key: 'athleten', tint: 'tint-ath', icon: '&#127939;', title: 'Athletenverwaltung', sub: 'Athlet:innen &amp; Gruppen zentral verwalten, Import aus der Trainingsplanung' },
  { key: 'team', tint: 'tint-team', icon: '&#128101;', title: 'Nutzerverwaltung', sub: 'Zug&auml;nge anlegen, Rollen &amp; Tool-Rechte verwalten' },
];

function renderMenu(profile) {
  const tiles = MENU_TILES.filter(t => NAV_ITEMS.find(n => n.key === t.key).show(profile));
  const content = tiles.length ? `
    <div class="menu-grid">
      ${tiles.map(t => `
      <button class="menu-card ${t.tint}" type="button" data-cat="${t.key}">
        <span class="mc-icon">${t.icon}</span>
        <span class="mc-title">${t.title}</span>
        <span class="mc-sub">${t.sub}</span>
      </button>`).join('')}
    </div>` : `<div class="card"><p class="muted">F&uuml;r deinen Zugang sind noch keine Bereiche freigeschaltet. Bitte wende dich an deinen Trainer.</p></div>`;

  renderShell(profile, 'menu', 'Dashboard', (window.bmPwaBannerHtml ? window.bmPwaBannerHtml() : '') + content);
  appEl.querySelectorAll('.menu-card[data-cat]').forEach(btn => {
    btn.onclick = () => navigate(profile, btn.dataset.cat);
  });
}

// ---------------- Trainer-Ansicht: Load Management ----------------
let LOAD_GROUP = '';   // gewählte Gruppe in der Load-Management-Übersicht ('' = alle mit App-Zugang)
let LOAD_WEEK = 0;     // gewählte Kalenderwoche relativ zur aktuellen (0 = diese Woche, −1 = Vorwoche …)
// feste Stufen der Tageslast (AU) – Praxis-Orientierung Teamsport (z. B. 90 min × RPE 6 = 540 = normal), kein Studien-Grenzwert
const LOAD_TIER = au => au < 300 ? { cls: 'load-low', label: 'leicht (< 300)' } : au < 700 ? { cls: 'load-ok', label: 'normal (300–699)' }
  : au < 1000 ? { cls: 'load-high', label: 'hoch (700–999)' } : { cls: 'load-vhigh', label: 'sehr hoch (≥ 1000)' };

async function renderTrainerDashboard(profile) {
  const days = weekDates(LOAD_WEEK);
  const dayLabels = ['Mo', 'Di', 'Mi', 'Do', 'Fr', 'Sa', 'So'];

  // zusätzlich 4 Vorwochen laden: persönliches Tagesmittel für den ↑-Pfeil (ungewöhnlich hoch für diese Person)
  const m0 = new Date(days[0] + 'T00:00:00'), baseFrom = localIso(new Date(m0.getFullYear(), m0.getMonth(), m0.getDate() - 28));
  const sbAll = async (mk) => {   // seitenweise (Supabase liefert max. 1000 Zeilen je Abfrage)
    let out = [];
    for (let from = 0; ; from += 1000) {
      const r = await mk().range(from, from + 999);
      if (r.error) return r;
      out = out.concat(r.data || []);
      if (!r.data || r.data.length < 1000) return { data: out };
    }
  };
  const [profRes, entRes, mgmt, manRes, multiRes] = await Promise.all([
    sb.from('profiles').select('id, name').eq('role', 'athlete').order('name'),
    sbAll(() => sb.from('load_entries').select('user_id, entry_date, srpe, duration_min').gte('entry_date', baseFrom).lte('entry_date', days[6]).order('entry_date')),
    loadAthleteData().catch(() => null),
    sbAll(() => sb.from('load_manual').select('*').gte('entry_date', baseFrom).lte('entry_date', days[6]).order('entry_date')),
    sb.from('load_manual').select('session_no').limit(1),
  ]);
  // manuelle Nachträge/Korrekturen: je Person und Tag beliebig viele Sessions (Liste nach session_no);
  // count_app = App-Wert zählt zusätzlich, sonst ersetzen die Sessions den App-Wert. Tabelle fehlt vor der Migration → keine
  const manual = {};
  (manRes.error ? [] : (manRes.data || [])).forEach(m => { const p = manual[m.person_key] = manual[m.person_key] || {}; (p[m.entry_date] = p[m.entry_date] || []).push(m); });
  Object.values(manual).forEach(p => Object.values(p).forEach(l => l.sort((x, y) => (x.session_no || 1) - (y.session_no || 1))));
  const canManual = !manRes.error;
  const canMulti = canManual && !multiRes.error;   // Spalten session_no/count_app vorhanden (supabase_migration_load_manual_sessions.sql)
  const appTxt = e => e.list.map(x => `RPE ${x.srpe} × ${x.duration_min} min`).join(' + ') + ' = ' + e.au;
  const sessTxt = m => (m.srpe ? 'RPE ' + m.srpe + ' × ' + m.duration_min + ' min = ' : '') + m.au + (m.note ? ' (' + m.note + ')' : '');
  const profiles = profRes.data || [];
  const entries = entRes.data || [];
  const kw = isoWeek(days[0]);
  const fmtD = iso => iso.slice(8, 10) + '.' + iso.slice(5, 7) + '.';
  const weekOpts = Array.from({ length: 31 }, (_, i) => 4 - i).map(o => { const d = weekDates(o), k = isoWeek(d[0]);
    return `<option value="${o}" ${o === LOAD_WEEK ? 'selected' : ''}>KW ${k.week}/${String(k.year).slice(2)} (${fmtD(d[0])}&ndash;${fmtD(d[6])})${o === 0 ? ' &middot; aktuell' : ''}</option>`; }).join('');

  const byUserDate = {};
  entries.forEach(e => {
    // mehrere Sessions pro Tag möglich → je Tag Liste + Summe
    const u = byUserDate[e.user_id] = byUserDate[e.user_id] || {};
    const t = u[e.entry_date] = u[e.entry_date] || { au: 0, list: [] };
    t.list.push(e); t.au += e.srpe * e.duration_min;
  });

  // Zeilen: ohne Gruppe = alle Athlet:innen mit App-Zugang; mit Gruppe = alle Mitglieder (auch ohne Zugang)
  let people;
  const groups = mgmt ? mgmt.groups : [];
  if (LOAD_GROUP && mgmt && mgmt.groupsById[LOAD_GROUP]) {
    people = mgmt.athletes
      .filter(a => a.groupIds.includes(LOAD_GROUP))
      .sort((x, y) => x.last_name.localeCompare(y.last_name, 'de') || x.first_name.localeCompare(y.first_name, 'de'))
      .map(a => ({ name: `${a.first_name} ${a.last_name}`, userId: a.profile_id || null, athleteId: a.id }));
  } else {
    LOAD_GROUP = '';
    people = profiles.map(p => ({ name: p.name, userId: p.id }));
  }

  const rows = people.length
    ? people.map(a => {
        const pk = a.userId ? 'u:' + a.userId : 'a:' + a.athleteId;
        // je Tag: manuelle Sessions (ersetzen den App-Wert oder kommen dazu) vor App-Wert
        const val = d => {
          const e = a.userId && byUserDate[a.userId] && byUserDate[a.userId][d];
          const ms = manual[pk] && manual[pk][d];
          if (ms && ms.length) { const keepApp = !!e && ms.some(m => m.count_app);
            return { au: ms.reduce((n, m) => n + m.au, 0) + (keepApp ? e.au : 0), man: true, ms, keepApp, app: e, n: ms.length + (keepApp ? e.list.length : 0) }; }
          return e ? { au: e.au, app: e, n: e.list.length } : null; };
        // persönliches Tagesmittel der 4 Vorwochen (nur Tage mit Eintrag, mind. 6 Tage) → ↑ ab 1,5-fach
        const baseVals = Array.from({ length: 28 }, (_, i) => val(localIso(new Date(m0.getFullYear(), m0.getMonth(), m0.getDate() - 28 + i)))).filter(v => v && v.au > 0);
        const baseAvg = baseVals.length >= 6 ? baseVals.reduce((n, v) => n + v.au, 0) / baseVals.length : null;
        const cells = days.map(d => {
          const v = val(d);
          const cls = v === null ? 'load-empty' : LOAD_TIER(v.au).cls;
          const up = v && baseAvg && v.au >= 1.5 * baseAvg;
          const tip = (v && v.man ? [v.keepApp ? 'App: ' + appTxt(v.app) : '', ...v.ms.map((m, i) => `manuell${v.n > 1 ? ' ' + (i + 1) : ''}: ${sessTxt(m)}`)].filter(Boolean).join(' | ')
            : (v ? 'App: ' + appTxt(v.app) : ''))
            + (v ? ` · ${LOAD_TIER(v.au).label}` : '')
            + (up ? ` · ↑ ${(v.au / baseAvg).toFixed(1).replace('.', ',')}× des persönlichen Tagesmittels (Ø ${Math.round(baseAvg)} AU, 4 Vorwochen)` : '');
          return `<td class="${cls}${canManual ? ' lm-edit' : ''}${v && v.man ? ' lm-man' : ''}" data-pk="${pk}" data-d="${d}" title="${esc(tip)}${canManual ? (tip ? ' · ' : '') + 'klicken zum Nachtragen/Korrigieren' : ''}">${v === null ? '–' : v.au}${up ? '<span class="lm-up">&uarr;</span>' : ''}${v && v.man ? '<sup>&#9998;</sup>' : ''}${v && v.n > 1 ? `<span class="lm-nsess">${v.n}&times;</span>` : ''}</td>`;
        }).join('');
        const vals = days.map(val).filter(Boolean);
        const sum = vals.reduce((n, v) => n + v.au, 0);
        const noAcc = !a.userId ? ` <span class="muted-inline" title="kein App-Zugang – Werte nur manuell">(ohne App${isAdmin(profile) ? ` &middot; <a href="#" data-grant="${a.athleteId}">Zugang anlegen</a>` : ''})</span>` : '';
        return `<tr><td>${esc(a.name)}${noAcc}</td>${cells}<td class="load-sum">${vals.length ? sum : '–'}</td><td class="muted">${vals.length}/7</td></tr>`;
      }).join('')
    : `<tr><td colspan="10" class="muted">${LOAD_GROUP ? 'Keine Athlet:innen in dieser Gruppe.' : 'Noch keine Athlet:innen mit App-Zugang.'}</td></tr>`;

  const content = `
    <div class="card">
      <div class="ath-toolbar" style="margin-bottom:6px;">
        <h2 style="margin:0;">Load Management &mdash; KW ${kw.week}${LOAD_WEEK === 0 ? ' (diese Woche)' : ''}</h2>
        <span class="muted-inline">${fmtD(days[0])} &ndash; ${fmtD(days[6])}.${kw.year}</span>
        <span class="spacer"></span>
        <span class="lm-weeknav">
          <button type="button" class="secondary small-btn" id="lwPrev" title="Woche zur&uuml;ck">&larr;</button>
          <select id="lwSel">${weekOpts}</select>
          <button type="button" class="secondary small-btn" id="lwNext" title="Woche vor">&rarr;</button>
          ${LOAD_WEEK !== 0 ? '<button type="button" class="secondary small-btn" id="lwNow">Heute</button>' : ''}
        </span>
        <select id="loadGroup">
          <option value="">Alle mit App-Zugang</option>
          ${groups.map(g => `<option value="${g.id}" ${LOAD_GROUP === g.id ? 'selected' : ''}>${esc(g.name)}</option>`).join('')}
        </select>
      </div>
      <div class="tablewrap">
        <table>
          <thead><tr><th>Name</th>${dayLabels.map((l, i) => `<th>${l}<div class="muted-inline" style="font-weight:400;">${fmtD(days[i])}</div></th>`).join('')}<th>&Sigma; Woche</th><th>Tage</th></tr></thead>
          <tbody>${rows}</tbody>
        </table>
      </div>
      <p class="hint">Wert je Zelle = sRPE &times; Trainingsdauer in Minuten (Session-Load nach Foster). Farbe = Tageslast:
      <span class="load-low">&lt; 300 leicht</span> &middot; <span class="load-ok">300&ndash;699 normal</span> &middot; <span class="load-high">700&ndash;999 hoch</span> &middot; <span class="load-vhigh">&ge; 1000 sehr hoch</span>
      (Praxis-Orientierung Teamsport, kein Studien-Grenzwert). <span class="lm-up">&uarr;</span> = ungew&ouml;hnlich hoch f&uuml;r diese Person: mind. 1,5-fach ihres Tagesmittels der 4 Vorwochen (Tage mit Eintrag, ab 6 Tagen Daten).&Sigma; Woche = Wochen-Load, Tage = Tage mit Eintrag. Mit &larr; &rarr; bzw. der Auswahl jede Kalenderwoche ansehen.
      ${canManual ? '<b>Zelle anklicken</b>, um einen Wert nachzutragen oder zu korrigieren &ndash; auch mehrere Sessions pro Tag (&#9998; = manuell, 2&times; = Anzahl Sessions; die Tagessumme wird mit &bdquo;Aus App &uuml;bernehmen&ldquo; ins Load-Management-Tool &uuml;bertragen).' : '<i>Manuelle Nachtr&auml;ge: Datenbank-Erweiterung fehlt noch (supabase_migration_load_manual.sql).</i>'}
      Gruppen kommen aus der Athletenverwaltung; Werte tragen die Athlet:innen mit ihrem App-Zugang selbst ein.</p>
    </div>
  `;

  renderShell(profile, 'loadmanagement', 'sRPE-Einträge aus der App', content,
    { label: 'Load Management', go: () => renderLoadHub(profile) });
  document.getElementById('loadGroup').onchange = (e) => { LOAD_GROUP = e.target.value; renderTrainerDashboard(profile); };
  document.getElementById('lwSel').onchange = (e) => { LOAD_WEEK = +e.target.value; renderTrainerDashboard(profile); };
  document.getElementById('lwPrev').onclick = () => { LOAD_WEEK--; renderTrainerDashboard(profile); };
  document.getElementById('lwNext').onclick = () => { LOAD_WEEK++; renderTrainerDashboard(profile); };
  const now = document.getElementById('lwNow'); if (now) now.onclick = () => { LOAD_WEEK = 0; renderTrainerDashboard(profile); };
  // Nachtragen/Korrigieren je Zelle – mehrere Sessions pro Tag
  appEl.querySelectorAll('td.lm-edit').forEach(td => td.onclick = () => {
    const pk = td.dataset.pk, d = td.dataset.d, person = people.find(x => (x.userId ? 'u:' + x.userId : 'a:' + x.athleteId) === pk);
    const ms = (manual[pk] && manual[pk][d]) || [], e = person.userId && byUserDate[person.userId] && byUserDate[person.userId][d];
    const appAu = e ? e.au : 0, app1 = e && e.list.length === 1 ? e.list[0] : null;
    // Startzustand: vorhandene Sessions; sonst bei App-Eintrag „App zählt + leere zweite Session“, ohne App eine leere Session
    let keepApp = !!e && (ms.length ? ms.some(m => m.count_app) : canMulti);
    let sess = ms.length ? ms.map(m => ({ r: m.srpe || '', du: m.duration_min || '', au: m.au, n: m.note || '' }))
      : [{ r: '', du: '', au: '', n: '' }];
    if (!canMulti) { keepApp = false; sess = sess.slice(0, 1); if (!ms.length && e) sess = [{ r: app1 ? app1.srpe : '', du: app1 ? app1.duration_min : '', au: appAu, n: '' }]; }
    const host = document.createElement('div');
    host.innerHTML = `<div class="modal-scrim"><div class="modal" style="max-width:520px;">
      <h2 style="margin-bottom:4px;">${esc(person.name)}</h2>
      <p class="hint" style="margin-top:0;">${['So','Mo','Di','Mi','Do','Fr','Sa'][new Date(d + 'T00:00:00').getDay()]}, ${fmtD(d)}${d.slice(0, 4)} &middot; ${e ? (e.list.length > 1 ? 'App (' + e.list.length + ' Sessions): ' : 'App: ') + esc(appTxt(e)).replace(/×/g, '&times;') : 'kein App-Eintrag'}</p>
      ${e && canMulti ? `<label class="lm-appkeep"><input type="checkbox" id="lmApp" ${keepApp ? 'checked' : ''}><span>App-Wert (${appAu}) z&auml;hlt mit &ndash; Sessions unten kommen <b>dazu</b>.<br><span class="muted-inline">Haken raus = Sessions unten <b>ersetzen</b> den App-Wert (Korrektur).</span></span></label>` : ''}
      <div id="lmSess"></div>
      ${canMulti ? '<button type="button" class="secondary small-btn" id="lmAdd">+ weitere Session</button>' : '<p class="hint"><i>Mehrere Sessions pro Tag: Datenbank-Erweiterung fehlt noch (supabase_migration_load_manual_sessions.sql).</i></p>'}
      <p class="lm-daysum">Tagessumme: <b id="lmSum">–</b> AU</p>
      <p class="hint">RPE &times; Dauer wird je Session automatisch berechnet; AU kann auch direkt eingetragen werden. 0 = bewusst kein Training. Leere Sessions werden ignoriert.</p>
      <div class="modal-actions">${ms.length ? '<button type="button" class="danger" id="lmDel">Manuelle Werte l&ouml;schen</button>' : ''}<span class="spacer"></span>
        <button type="button" class="secondary" id="lmX">Abbrechen</button><button type="button" id="lmOk">Speichern</button></div>
    </div></div>`;
    document.body.appendChild(host);
    const q = id => host.querySelector(id);
    const filled = () => sess.filter(x => x.au !== '' && !isNaN(+x.au));
    const showSum = () => { const f = filled(), k = q('#lmApp') ? q('#lmApp').checked : false;
      q('#lmSum').textContent = (f.length || (k && e)) ? f.reduce((n, x) => n + Math.round(+x.au), 0) + (k && e ? appAu : 0) : '–'; };
    const drawSess = () => {
      q('#lmSess').innerHTML = sess.map((x, i) => `<div class="lm-sess" data-i="${i}">
        <div class="lm-sess-h"><b>Session ${i + 1 + (q('#lmApp') && q('#lmApp').checked ? 1 : 0)}</b>${sess.length > 1 ? `<button type="button" class="link-btn" data-rm="${i}" title="Session entfernen">&times; entfernen</button>` : ''}</div>
        <div class="lm-mangrid">
          <label>RPE (1&ndash;10)<input type="number" data-f="r" min="1" max="10" value="${x.r}"></label>
          <label>Dauer (min)<input type="number" data-f="du" min="1" max="600" value="${x.du}"></label>
          <label>Session-Load (AU)<input type="number" data-f="au" min="0" max="5000" value="${x.au}"></label>
        </div>
        <label class="wq-date" style="margin-top:6px;">Notiz (optional)<input type="text" data-f="n" value="${esc(x.n)}" placeholder="z. B. nachgetragen laut Trainer, Spiel, 2. Einheit"></label>
      </div>`).join('');
      q('#lmSess').querySelectorAll('.lm-sess').forEach(box => {
        const x = sess[+box.dataset.i], inp = f => box.querySelector(`[data-f="${f}"]`);
        box.querySelectorAll('input').forEach(el => el.oninput = () => {
          x[el.dataset.f] = el.value;
          if (el.dataset.f === 'r' || el.dataset.f === 'du') { const r = +x.r, du = +x.du; if (r && du) { x.au = r * du; inp('au').value = x.au; } }
          showSum();
        });
      });
      q('#lmSess').querySelectorAll('[data-rm]').forEach(b => b.onclick = () => { sess.splice(+b.dataset.rm, 1); drawSess(); });
      showSum();
    };
    drawSess();
    if (q('#lmApp')) q('#lmApp').onchange = drawSess;
    if (q('#lmAdd')) q('#lmAdd').onclick = () => { sess.push({ r: '', du: '', au: '', n: '' }); drawSess(); const l = q('#lmSess').lastElementChild; if (l) l.querySelector('input').focus(); };
    q('#lmX').onclick = () => host.remove();
    const delAll = () => sb.from('load_manual').delete().eq('person_key', pk).eq('entry_date', d);
    if (q('#lmDel')) q('#lmDel').onclick = async () => {
      const r = await delAll();
      if (r.error) { toast('Fehler: ' + r.error.message); return; }
      host.remove(); renderTrainerDashboard(profile);
    };
    q('#lmOk').onclick = async () => {
      const k = !!(q('#lmApp') && q('#lmApp').checked);
      if (sess.some(x => x.au !== '' && (isNaN(+x.au) || +x.au < 0 || +x.au > 5000))) { alert('Bitte gültige Werte eingeben (AU 0–5000).'); return; }
      const f = filled();
      if (!f.length && !(k && e)) { alert('Bitte einen Wert eingeben (RPE × Dauer oder AU). 0 = bewusst kein Training.'); return; }
      const { data: { user } } = await sb.auth.getUser();
      const now = new Date().toISOString();
      const rows = f.map((x, i) => ({ person_key: pk, user_id: person.userId || null, athlete_id: person.userId ? null : person.athleteId, entry_date: d,
        au: Math.round(+x.au), srpe: +x.r || null, duration_min: +x.du || null, note: String(x.n || '').trim() || null, updated_by: user.id, updated_at: now,
        ...(canMulti ? { session_no: i + 1, count_app: k } : {}) }));
      let r;
      if (canMulti) {
        r = await delAll();
        if (!r.error && rows.length) r = await sb.from('load_manual').insert(rows);
      } else {
        r = await sb.from('load_manual').upsert(rows[0], { onConflict: 'person_key,entry_date' });
      }
      if (r.error) { alert('Speichern fehlgeschlagen: ' + r.error.message); return; }
      host.remove(); toast('Gespeichert.'); renderTrainerDashboard(profile);
    };
  });
  appEl.querySelectorAll('[data-grant]').forEach(a => {
    a.onclick = (e) => { e.preventDefault(); INVITE_PRESELECT = a.dataset.grant; renderTeamPage(profile); };
  });
}

// ---------------- Admin-Ansicht: Nutzerverwaltung ----------------
let INVITE_PRESELECT = null;   // Athlet:in-ID, wenn aus dem Load Management „Zugang anlegen“ geklickt wurde

// Zugänge ohne E-Mail haben intern eine Platzhalter-Adresse
const NOMAIL_DOMAIN = '@ohne-email.balancemovement.de';
const isNoMail = (email) => !!email && email.toLowerCase().endsWith(NOMAIL_DOMAIN);
// Vorschlag für Benutzernamen: vorname.n (Umlaute umschreiben)
function suggestUsername(name) {
  const t = String(name || '').toLowerCase().replace(/ä/g, 'ae').replace(/ö/g, 'oe').replace(/ü/g, 'ue').replace(/ß/g, 'ss')
    .normalize('NFD').replace(/[\u0300-\u036f]/g, '').replace(/[^a-z0-9 .-]/g, '').trim().split(/\s+/).filter(Boolean);
  if (!t.length) return '';
  const u = t.length > 1 ? t[0] + '.' + t[t.length - 1][0] : t[0];
  return u.replace(/^[^a-z0-9]+/, '').slice(0, 30);
}

async function renderTeamPage(profile) {
  if (!isAdmin(profile)) { renderMenu(profile); return; }
  const mgmt = await loadAthleteData().catch(() => null);
  // Anmeldestatus (nur Admin, via Datenbankfunktion admin_user_status)
  const statusRes = await sb.rpc('admin_user_status');
  const consentBy = window.bmConsentLoadAll ? await window.bmConsentLoadAll().catch(() => null) : null;   // Einwilligung Gesundheitsdaten
  const statusById = {};
  (statusRes.data || []).forEach(x => { statusById[x.id] = x; });
  const fmtDT = (iso) => { const d = new Date(iso); return d.toLocaleDateString('de-DE') + ' ' + d.toLocaleTimeString('de-DE', { hour: '2-digit', minute: '2-digit' }); };
  const statusCell = (u) => {
    const st = statusById[u.id];
    if (!st) return '<span class="muted">–</span>';
    const csB = consentBy && u.role === 'athlete' && window.bmConsentBadge ? ' ' + window.bmConsentBadge(consentBy[u.id]) : '';
    const mail = `<div class="status-mail">${isNoMail(st.email) ? '<i>ohne E-Mail</i>' : esc(st.email || '')}${st.mfa ? ' <span class="mfa-badge" title="Zwei-Faktor-Anmeldung aktiv">2FA</span>' : ''}${csB}</div>`;
    if (!st.last_sign_in_at) return `<span class="status-pill open">Erste Anmeldung ausstehend</span>${mail}`;
    if (st.must_change) return `<span class="status-pill half" title="Mit Einmalpasswort angemeldet, eigenes Passwort noch nicht festgelegt">Eigenes Passwort fehlt</span>${mail}`;
    return `<span class="status-pill ok">Aktiv</span> <span class="status-when">zuletzt ${fmtDT(st.last_sign_in_at)}</span>${mail}`;
  };
  const mAthletes = mgmt ? mgmt.athletes.slice().sort((x, y) => x.last_name.localeCompare(y.last_name, 'de') || x.first_name.localeCompare(y.first_name, 'de')) : [];
  const linkedBy = {};   // profile_id -> athlete
  mAthletes.forEach(a => { if (a.profile_id) linkedBy[a.profile_id] = a; });
  const preselect = INVITE_PRESELECT; INVITE_PRESELECT = null;

  const { data: users } = await sb
    .from('profiles')
    .select('id, name, role, created_at, permissions, username')
    .order('role')
    .order('name');

  const roleOrder = { admin: 0, trainer: 1, coach: 2, athlete: 3 };
  const sorted = (users || []).slice().sort((a, b) =>
    (roleOrder[a.role] - roleOrder[b.role]) || a.name.localeCompare(b.name, 'de'));

  const userRows = sorted.length
    ? sorted.map(u => {
        const roleCell = u.role === 'admin'
          ? `<span class="pill admin">Admin</span>`
          : `<select class="role-select" data-user="${u.id}">
               <option value="athlete" ${u.role === 'athlete' ? 'selected' : ''}>Athlet:in</option>
               <option value="trainer" ${u.role === 'trainer' ? 'selected' : ''}>Trainer:in</option>
               <option value="coach" ${u.role === 'coach' ? 'selected' : ''}>Coach (nur Scouting)</option>
             </select>`;
        const resetCell = u.role === 'admin' ? ''
          : `<button type="button" class="secondary small-btn" data-reset="${u.id}">Einmalpasswort</button>
             <button type="button" class="danger small-btn" data-delete="${u.id}">L&ouml;schen</button>${statusById[u.id] && statusById[u.id].mfa ? `
             <button type="button" class="secondary small-btn" data-mfareset="${u.id}" data-name="${esc(u.name)}" title="Handy verloren? Danach Anmeldung nur mit Passwort">2FA zur&uuml;cksetzen</button>` : ''}`;
        const linked = linkedBy[u.id];
        const sdInfo = linked ? [linked.birthdate ? athDate(linked.birthdate) : '', linked.position || '', linked.height_cm ? linked.height_cm + ' cm' : '', linked.weight_kg ? linked.weight_kg + ' kg' : ''].filter(Boolean).join(' &middot; ') : '';
        const linkCell = u.role !== 'athlete' ? '' :
          `${linked ? `<div class="sd-info">${sdInfo ? esc(sdInfo).replace(/&amp;middot;/g, '&middot;') : '<span class="muted">keine Stammdaten</span>'}
             <button type="button" class="link-btn" data-sd="${linked.id}">Stammdaten</button></div>` : ''}
           <select class="link-select" data-user="${u.id}">
             <option value="">– nicht verknüpft –</option>
             ${mAthletes.filter(a => !a.profile_id || a.profile_id === u.id).map(a =>
               `<option value="${a.id}" ${linked && linked.id === a.id ? 'selected' : ''}>${esc(a.last_name)}, ${esc(a.first_name)}</option>`).join('')}
           </select>`;
        const permCell = u.role === 'coach' ? '<span class="muted">nur Scouting</span>' : u.role !== 'athlete' ? '<span class="muted">alle Tools</span>' :
          `<div class="chips">${permSummary(u.permissions)}</div><button type="button" class="secondary small-btn" data-perm="${u.id}" style="margin-top:4px;">Rechte</button>`;
        const unameCell = `<div class="uname">${u.username ? '&#128100; ' + esc(u.username) : '<span class="muted">kein Benutzername</span>'}
            <button type="button" class="link-btn" data-uname="${u.id}" title="Benutzername f&uuml;r die Anmeldung festlegen">${u.username ? '&auml;ndern' : 'festlegen'}</button></div>`;
        return `<tr><td><span class="uname-name">${esc(u.name)}</span>${unameCell}</td><td>${statusCell(u)}</td><td>${roleCell}</td><td>${permCell}</td><td>${linkCell}</td><td>${resetCell}</td></tr>`;
      }).join('')
    : `<tr><td colspan="6" class="muted">Noch keine Nutzer:innen.</td></tr>`;

  const content = `
    <div class="card">
      <h2>Neue Person einladen</h2>
      <p class="hint">Anmelden geht mit <b>Benutzername oder E-Mail</b>. Ohne E-Mail reicht ein Benutzername (z.&nbsp;B. f&uuml;r Sch&uuml;ler:innen) &mdash; &bdquo;Passwort vergessen&ldquo; geht dann nicht, stattdessen hier ein neues Einmalpasswort erzeugen.</p>
      <p class="hint">Selbstregistrierung ist deaktiviert. Name, Benutzername und/oder Login-E-Mail und Rolle w&auml;hlen &mdash; die App erzeugt ein <b>Einmalpasswort</b>. Du schickst die Zugangsdaten an eine beliebige Adresse (oder per WhatsApp). Bei der ersten Anmeldung legt die Person ihr eigenes Passwort fest.</p>
      <form id="inviteForm" class="inline-form">
        <label>Aus Athletenverwaltung
          <select id="inviteAthlete">
            <option value="">– frei eintragen –</option>
            ${mAthletes.filter(a => !a.profile_id).map(a => `<option value="${a.id}" ${preselect === a.id ? 'selected' : ''}>${esc(a.last_name)}, ${esc(a.first_name)}</option>`).join('')}
          </select>
        </label>
        <label>Name<input type="text" id="inviteName" required></label>
        <label>Benutzername<input type="text" id="inviteUsername" placeholder="z. B. lotta.m" autocapitalize="none" autocorrect="off" spellcheck="false" title="3–30 Zeichen: a–z, 0–9, Punkt, Bindestrich, Unterstrich"></label>
        <label>Login-E-Mail <span class="muted">(optional)</span><input type="email" id="inviteEmail"></label>
        <label>Rolle
          <select id="inviteRole">
            <option value="athlete">Athlet:in</option>
            <option value="trainer">Trainer:in</option>
            <option value="coach">Coach (nur Scouting)</option>
          </select>
        </label>
        <fieldset id="inviteSd" class="invite-sd">
          <legend>Stammdaten (werden in der Athletenverwaltung angelegt und in alle Tests &uuml;bernommen)</legend>
          <label>Vorname<input type="text" id="sdFirst"></label>
          <label>Nachname<input type="text" id="sdLast"></label>
          <label>Geburtsdatum<input type="date" id="sdBirth"></label>
          <label>Geschlecht<select id="sdGender"><option value="">–</option><option value="w">weiblich</option><option value="m">m&auml;nnlich</option><option value="d">divers</option></select></label>
          <label>Position<input type="text" id="sdPos" list="sdPosList" placeholder="z. B. Guard"></label>
          <datalist id="sdPosList"><option value="Guard"><option value="Forward"><option value="Center"></datalist>
          <label>Gr&ouml;&szlig;e (cm)<input type="number" step="1" id="sdHeight"></label>
          <label>Gewicht (kg)<input type="number" step="0.1" id="sdWeight"></label>
        </fieldset>
        <button type="submit">Zugang anlegen</button>
      </form>
      <p class="role-hint">Trainer:innen k&ouml;nnen alle Inhalte nutzen (Trainingsplanung, Load-Management-&Uuml;bersicht aller Athlet:innen), aber keine Nutzer einladen oder Rollen &auml;ndern.</p>
      <p class="notice" id="inviteMsg" hidden></p>
    </div>

    <div class="card cred-card" id="credCard" hidden></div>

    <div class="card">
      <h2>Alle Nutzer:innen</h2>
      <div class="tablewrap">
        <table class="user-table">
          <thead><tr><th>Name</th><th>Anmeldestatus</th><th>Rolle</th><th>Tool-Rechte</th><th>Athletenverwaltung &amp; Stammdaten</th><th>Zugang</th></tr></thead>
          <tbody>${userRows}</tbody>
        </table>
      </div>
      <div id="athModal"></div>
      <p class="hint">Rolle &auml;ndern: einfach im Auswahlfeld umstellen, wird sofort gespeichert. &bdquo;Einmalpasswort&ldquo; erzeugt neue Zugangsdaten (z.&nbsp;B. wenn jemand nicht reinkommt) &mdash; das alte Passwort gilt dann nicht mehr. &bdquo;L&ouml;schen&ldquo; entfernt den Zugang inkl. aller Load-Eintr&auml;ge dauerhaft. Die Admin-Rolle kann nur direkt in Supabase vergeben werden.</p>
    </div>
  `;

  renderShell(profile, 'team', 'Nutzerverwaltung', content);

  appEl.querySelectorAll('.role-select').forEach(sel => {
    sel.onchange = async () => {
      const { error } = await sb.from('profiles').update({ role: sel.value }).eq('id', sel.dataset.user);
      if (error) {
        toast('Fehler: ' + error.message);
        renderTeamPage(profile);
      } else {
        toast('Rolle gespeichert.');
      }
    };
  });

  // Athlet:in aus der Athletenverwaltung übernehmen (Name vorbelegen)
  const invAth = document.getElementById('inviteAthlete');
  const fillFromAthlete = () => {
    const a = mAthletes.find(x => x.id === invAth.value);
    if (a) { document.getElementById('inviteName').value = `${a.first_name} ${a.last_name}`; document.getElementById('inviteRole').value = 'athlete'; unameAuto(); }
  };
  // Benutzername aus dem Namen vorschlagen, solange nicht selbst geändert
  const unIn = document.getElementById('inviteUsername');
  let unTouched = false;
  const unameAuto = () => { if (!unTouched) unIn.value = suggestUsername(document.getElementById('inviteName').value); };
  document.getElementById('inviteName').addEventListener('input', unameAuto);
  unIn.addEventListener('input', () => { unTouched = !!unIn.value; unIn.value = unIn.value.toLowerCase().replace(/\s/g, ''); });

  // Benutzername bestehender Zugänge setzen/ändern
  appEl.querySelectorAll('[data-uname]').forEach(btn => {
    btn.onclick = async () => {
      const u = sorted.find(x => x.id === btn.dataset.uname);
      const v = prompt('Benutzername für ' + u.name + ' (3–30 Zeichen: a–z, 0–9, Punkt, Bindestrich, Unterstrich; leer = entfernen):', u.username || suggestUsername(u.name));
      if (v === null) return;
      const { data, error } = await sb.functions.invoke('invite-user', { body: { action: 'setUsername', userId: u.id, username: v.trim().toLowerCase() } });
      if (error || (data && data.error)) { toast('Fehler: ' + (data && data.error ? data.error : error.message)); return; }
      toast(data.username ? 'Benutzername „' + data.username + '“ gespeichert.' : 'Benutzername entfernt.');
      renderTeamPage(profile);
    };
  });
  invAth.onchange = () => { fillFromAthlete(); sdToggle(); };
  // Stammdaten-Felder nur für neue Athlet:innen (frei eingetragen) – sonst kommen sie aus der Athletenverwaltung
  const sdBox = document.getElementById('inviteSd');
  const sdToggle = () => { sdBox.hidden = !(document.getElementById('inviteRole').value === 'athlete' && !invAth.value); };
  document.getElementById('inviteRole').addEventListener('change', sdToggle);
  sdToggle();
  ['sdFirst', 'sdLast'].forEach(id => document.getElementById(id).addEventListener('input', () => {
    document.getElementById('inviteName').value = `${document.getElementById('sdFirst').value.trim()} ${document.getElementById('sdLast').value.trim()}`.trim();
    unameAuto();
  }));
  appEl.querySelectorAll('[data-sd]').forEach(btn => {
    btn.onclick = () => {
      const a = mAthletes.find(x => x.id === btn.dataset.sd);
      if (a) openAthleteDialog(a, mgmt.groups, () => renderTeamPage(profile));
    };
  });
  if (preselect) { fillFromAthlete(); document.getElementById('inviteEmail').focus(); }

  // Tool-Rechte je Athlet:in
  appEl.querySelectorAll('[data-perm]').forEach(btn => {
    btn.onclick = () => openPermissionsDialog(sorted.find(u => u.id === btn.dataset.perm), () => renderTeamPage(profile));
  });

  // Bestehenden Zugang mit Athlet:in verknüpfen
  appEl.querySelectorAll('.link-select').forEach(sel => {
    sel.onchange = async () => {
      const uid = sel.dataset.user;
      let { error } = await sb.from('athletes').update({ profile_id: null }).eq('profile_id', uid);
      if (!error && sel.value) ({ error } = await sb.from('athletes').update({ profile_id: uid }).eq('id', sel.value));
      toast(error ? 'Fehler: ' + error.message : 'Verknüpfung gespeichert.');
      renderTeamPage(profile);
    };
  });

  appEl.querySelectorAll('[data-delete]').forEach(btn => {
    btn.onclick = async () => {
      const name = btn.closest('tr').firstElementChild.textContent;
      if (!confirm(name + ' wirklich löschen?\n\nDer Zugang und alle Load-Management-Einträge dieser Person werden dauerhaft entfernt.')) return;
      btn.disabled = true;
      const { data, error } = await sb.functions.invoke('invite-user', { body: { action: 'delete', userId: btn.dataset.delete } });
      if (error || (data && data.error)) {
        btn.disabled = false;
        toast('Fehler: ' + (data && data.error ? data.error : error.message));
        return;
      }
      toast(name + ' gelöscht.');
      renderTeamPage(profile);
    };
  });

  appEl.querySelectorAll('[data-mfareset]').forEach(btn => {
    btn.onclick = async () => { if (await window.bmMfaAdminReset(btn.dataset.mfareset, btn.dataset.name)) renderTeamPage(profile); };
  });
  appEl.querySelectorAll('[data-reset]').forEach(btn => {
    btn.onclick = async () => {
      const name = btn.closest('tr').firstElementChild.textContent;
      if (!confirm('Neues Einmalpasswort für ' + name + ' erzeugen? Das bisherige Passwort gilt dann nicht mehr.')) return;
      btn.disabled = true;
      const { data, error } = await sb.functions.invoke('invite-user', { body: { action: 'reset', userId: btn.dataset.reset } });
      btn.disabled = false;
      if (error || (data && data.error)) {
        toast('Fehler: ' + (data && data.error ? data.error : error.message));
        return;
      }
      showCredentials(data);
    };
  });

  document.getElementById('inviteForm').onsubmit = async (e) => {
    e.preventDefault();
    const name = document.getElementById('inviteName').value.trim();
    const email = document.getElementById('inviteEmail').value.trim();
    const username = document.getElementById('inviteUsername').value.trim().toLowerCase();
    const role = document.getElementById('inviteRole').value;
    const msgEl = document.getElementById('inviteMsg');
    msgEl.hidden = false;
    if (!email && !username) { msgEl.textContent = 'Bitte Benutzername und/oder E-Mail angeben.'; return; }
    msgEl.textContent = 'Lege Zugang an…';

    let athleteId = document.getElementById('inviteAthlete').value || null;
    // Neue Athlet:in frei eingetragen → Stammdaten in der Athletenverwaltung anlegen (oder gleichnamige ohne Zugang verknüpfen)
    if (!athleteId && role === 'athlete') {
      const v = id => document.getElementById(id).value.trim();
      const nm = name.split(/\s+/);
      const first = v('sdFirst') || (nm.length > 1 ? nm.slice(0, -1).join(' ') : ''), last = v('sdLast') || nm[nm.length - 1] || '';
      const key = (f, l) => `${f} ${l}`.toLowerCase().split(/\s+/).filter(Boolean).sort().join(' ');
      const same = mAthletes.filter(a => !a.profile_id && key(a.first_name, a.last_name) === key(first, last));
      const num = x => x === '' ? null : parseFloat(x.replace(',', '.'));
      const rec = { first_name: first, last_name: last, birthdate: v('sdBirth') || null, gender: v('sdGender') || null, position: v('sdPos') || null, height_cm: num(v('sdHeight')), weight_kg: num(v('sdWeight')) };
      if (same.length === 1) {
        athleteId = same[0].id;
        const fill = {}; Object.keys(rec).forEach(k => { if (rec[k] != null && rec[k] !== '' && (same[0][k] == null || same[0][k] === '')) fill[k] = rec[k]; });
        if (Object.keys(fill).length) await sb.from('athletes').update(fill).eq('id', athleteId);
      } else {
        const ins = await sb.from('athletes').insert(rec).select('id').single();
        if (ins.error) { msgEl.textContent = 'Fehler Stammdaten: ' + ins.error.message; return; }
        athleteId = ins.data.id;
      }
    }
    const { data, error } = await sb.functions.invoke('invite-user', {
      body: { name, email, username, role, athleteId },
    });

    if (error || (data && data.error)) {
      msgEl.textContent = 'Fehler: ' + (data && data.error ? data.error : error.message);
      return;
    }

    toast('Zugang für ' + name + ' (' + ROLE_LABELS[role] + ') angelegt.');
    await renderTeamPage(profile);
    showCredentials(data);
  };
}

// Zugangsdaten nach Anlegen / Zurücksetzen anzeigen (nur einmalig sichtbar)
function showCredentials(d) {
  const card = document.getElementById('credCard');
  const appUrl = location.origin + '/';
  const text =
    'Hallo ' + d.name + ',\n\n' +
    'hier sind deine Zugangsdaten für die Balance Movement Trainings-App:\n\n' +
    'Adresse: ' + appUrl + '\n' +
    (d.username ? 'Benutzername: ' + d.username + '\n' : '') +
    (d.email ? 'Login-E-Mail: ' + d.email + '\n' : '') +
    'Einmalpasswort: ' + d.password + '\n\n' +
    (d.username && d.email ? 'Anmelden kannst du dich mit dem Benutzernamen oder der E-Mail.\n' : '') +
    'Bei der ersten Anmeldung legst du dein eigenes Passwort fest.\n\n' +
    'Viele Grüße\nMaik';
  card.hidden = false;
  card.innerHTML = `
    <h2>Zugangsdaten f&uuml;r ${esc(d.name)}</h2>
    <div class="cred-grid">
      <span>Adresse</span><b>${esc(appUrl)}</b>
      ${d.username ? `<span>Benutzername</span><b>${esc(d.username)}</b>` : ''}
      ${d.email ? `<span>Login-E-Mail</span><b>${esc(d.email)}</b>` : ''}
      <span>Einmalpasswort</span><b class="cred-pw">${esc(d.password)}</b>
    </div>
    <form id="sendForm" class="inline-form" style="margin-top:14px;">
      <label>Senden an (beliebige Adresse)<input type="email" id="sendTo" value="${esc(d.email || '')}" required></label>
      <button type="submit" title="&Ouml;ffnet Gmail im Browser mit fertiger Nachricht">&#9993; Mit Gmail senden</button>
      <button type="button" class="secondary" id="sendWhatsApp">WhatsApp</button>
      <button type="button" class="secondary" id="sendMailApp" title="&Ouml;ffnet das E-Mail-Programm dieses Ger&auml;ts">E-Mail-Programm</button>
      <button type="button" class="secondary" id="copyCred">Kopieren</button>
    </form>
    <div style="margin-top:16px;text-align:center;">
      <p class="hint">QR-Code zur Anmeldeseite:</p>
      <canvas id="credQr"></canvas>
    </div>
    <p class="hint">Das Einmalpasswort wird nur jetzt angezeigt. Angemeldet wird sich mit Benutzername oder Login-E-Mail &mdash; die Nachricht selbst kannst du an jede Adresse schicken.</p>
  `;
  const subject = 'Dein Zugang zur Balance Movement Trainings-App';
  // Gmail im Browser (kostenlos, ohne mailto-Link – kein Zusatzprogramm nötig)
  document.getElementById('sendForm').onsubmit = (e) => {
    e.preventDefault();
    const to = document.getElementById('sendTo').value.trim();
    const url = 'https://mail.google.com/mail/?view=cm&fs=1&to=' + encodeURIComponent(to) +
      '&su=' + encodeURIComponent(subject) + '&body=' + encodeURIComponent(text);
    window.open(url, '_blank', 'noopener');
  };
  document.getElementById('sendWhatsApp').onclick = () => {
    window.open('https://wa.me/?text=' + encodeURIComponent(subject + '\n\n' + text), '_blank', 'noopener');
  };
  document.getElementById('sendMailApp').onclick = () => {
    const to = document.getElementById('sendTo').value.trim();
    window.location.href = 'mailto:' + encodeURIComponent(to) +
      '?subject=' + encodeURIComponent(subject) + '&body=' + encodeURIComponent(text);
  };
  document.getElementById('copyCred').onclick = async () => {
    try { await navigator.clipboard.writeText(text); toast('Zugangsdaten kopiert.'); }
    catch (_) { toast('Kopieren nicht möglich – bitte markieren und kopieren.'); }
  };
  QRCode.toCanvas(document.getElementById('credQr'), appUrl, { width: 180 });
  card.scrollIntoView({ behavior: 'smooth', block: 'start' });
}

// ---------------- Athlet:in-Ansicht ----------------
async function renderAthleteDashboard(profile) {
  const today = new Date().toISOString().slice(0, 10);
  const canEdit = perm(profile, 'srpe') === 'edit';

  const { data: rows } = await sb
    .from('load_entries')
    .select('*')
    .order('entry_date', { ascending: false })
    .order('created_at', { ascending: false })
    .limit(30);

  // mehrere Sessions pro Tag: Tagessumme in der ersten Zeile des Tages
  const daySum = {}, dayCnt = {};
  (rows || []).forEach(r => { daySum[r.entry_date] = (daySum[r.entry_date] || 0) + r.srpe * r.duration_min; dayCnt[r.entry_date] = (dayCnt[r.entry_date] || 0) + 1; });
  const fmtDay = iso => ['So','Mo','Di','Mi','Do','Fr','Sa'][new Date(iso + 'T00:00:00').getDay()] + ', ' + iso.slice(8, 10) + '.' + iso.slice(5, 7) + '.';
  const historyRows = (rows && rows.length)
    ? rows.map((r, i) => {
        const first = i === 0 || rows[i - 1].entry_date !== r.entry_date;
        return `
        <tr${first && i ? ' class="srpe-daystart"' : ''}>
          <td>${first ? esc(fmtDay(r.entry_date)) : ''}</td>
          <td>${r.srpe}</td>
          <td>${r.duration_min} min</td>
          <td>${r.srpe * r.duration_min}</td>
          <td>${first && dayCnt[r.entry_date] > 1 ? `<b>${daySum[r.entry_date]}</b> <span class="muted-inline">(${dayCnt[r.entry_date]} Sessions)</span>` : (first ? daySum[r.entry_date] : '')}</td>
          <td>${esc(r.comment || '')}</td>
          ${canEdit ? `<td><button type="button" class="link-btn" data-del="${r.id}" title="Eintrag l&ouml;schen">&#128465;</button></td>` : ''}
        </tr>`; }).join('')
    : `<tr><td colspan="7" class="muted">Noch keine Eintr&auml;ge.</td></tr>`;

  const srpeOptions = Array.from({ length: 10 }, (_, i) => i + 1)
    .map(n => `<option value="${n}">${n}</option>`).join('');

  const content = `
    <div class="card" ${canEdit ? '' : 'hidden'}>
      <h2>Session eintragen</h2>
      <p class="hint" style="margin-top:0;">Mehrere Trainings am selben Tag? Einfach jede Session einzeln eintragen &ndash; sie werden zusammengez&auml;hlt.</p>
      <form id="entryForm" class="inline-form">
        <label>Datum<input type="date" id="entryDate" value="${today}" required></label>
        <label>sRPE (1&ndash;10)
          <select id="entrySrpe" required>
            <option value="">w&auml;hlen&hellip;</option>
            ${srpeOptions}
          </select>
        </label>
        <label>Dauer (Minuten)<input type="number" id="entryDuration" min="1" max="300" required></label>
        <label>Kommentar (optional)<input type="text" id="entryComment" maxlength="200"></label>
        <button type="submit">Speichern</button>
      </form>
      <p class="notice" id="entryMsg" hidden></p>
    </div>

    <div class="card">
      <h2>Meine letzten Eintr&auml;ge</h2>
      <div class="tablewrap">
        <table>
          <thead><tr><th>Datum</th><th>sRPE</th><th>Dauer</th><th>Load</th><th>Tag &Sigma;</th><th>Kommentar</th>${canEdit ? '<th></th>' : ''}</tr></thead>
          <tbody>${historyRows}</tbody>
        </table>
      </div>
    </div>
  `;

  renderShell(profile, 'srpe', 'Session-RPE', content);

  document.getElementById('entryForm').onsubmit = async (e) => {
    e.preventDefault();
    const entry_date = document.getElementById('entryDate').value;
    const srpe = parseInt(document.getElementById('entrySrpe').value, 10);
    const duration_min = parseInt(document.getElementById('entryDuration').value, 10);
    const comment = document.getElementById('entryComment').value.trim();

    const { data: { user } } = await sb.auth.getUser();
    // jede Session = eigene Zeile; vor der Datenbank-Erweiterung (ein Eintrag je Tag) wird zum Tageseintrag dazugerechnet
    let { error } = await sb.from('load_entries').insert({ user_id: user.id, entry_date, srpe, duration_min, comment });
    if (error && error.code === '23505') error = await addToDayEntry(user.id, entry_date, srpe, duration_min, comment || 'Session', true);

    const msg = document.getElementById('entryMsg');
    msg.hidden = false;
    msg.textContent = error ? ('Fehler: ' + error.message) : 'Gespeichert.';
    if (!error) {
      toast('Session gespeichert.');
      renderAthleteDashboard(profile);
    }
  };
  appEl.querySelectorAll('[data-del]').forEach(b => b.onclick = async () => {
    if (!confirm('Diesen Eintrag löschen?')) return;
    const { error } = await sb.from('load_entries').delete().eq('id', +b.dataset.del);
    if (error) { toast('Fehler: ' + error.message); return; }
    renderAthleteDashboard(profile);
  });
}

// Session-RPE speichern: jede Session/Einheit = eigene Zeile in load_entries. `tag` (Kommentar) kennzeichnet die Quelle,
// z. B. „Trainingsplan W2/T1“ – ein vorhandener Eintrag mit genau diesem Kommentar am selben Tag wird ersetzt (erneut abgeschlossen).
// Fallback, solange die Datenbank nur einen Eintrag je Tag erlaubt (Migration load_entries_sessions fehlt): zusammenrechnen.
async function saveSessionLoad(uid, entry_date, srpe, duration_min, tag) {
  await sb.from('load_entries').delete().eq('user_id', uid).eq('entry_date', entry_date).eq('comment', tag);
  const { error } = await sb.from('load_entries').insert({ user_id: uid, entry_date, srpe, duration_min, comment: tag });
  if (error && error.code === '23505') return addToDayEntry(uid, entry_date, srpe, duration_min, tag);
  return error;
}
async function addToDayEntry(uid, date, rpe, dur, tag, always) {
  const { data: ex } = await sb.from('load_entries').select('*').eq('user_id', uid).eq('entry_date', date).maybeSingle();
  let row = { user_id: uid, entry_date: date, srpe: rpe, duration_min: dur, comment: tag };
  if (ex && (always || !(ex.comment || '').includes(tag))) {
    const totalDur = ex.duration_min + dur;
    row = { user_id: uid, entry_date: date, duration_min: totalDur,
      srpe: Math.max(1, Math.min(10, Math.round((ex.srpe * ex.duration_min + rpe * dur) / totalDur))),
      comment: [ex.comment, '+ ' + tag].filter(Boolean).join(' ') };
  }
  const { error } = await sb.from('load_entries').upsert(row, { onConflict: 'user_id,entry_date' });
  return error;
}

// ---------------- Start ----------------
// Wichtig: Im Callback selbst keine weiteren Supabase-Aufrufe starten (sonst Deadlock der Auth-Sperre,
// z. B. beim harten Neuladen mit Token-Erneuerung) – deshalb per setTimeout entkoppeln.
let CURRENT_USER_ID = null;
// Zwei-Faktor-Anmeldung (mfa.js): Konto mit 2FA und Sitzung noch ohne Code → zuerst Code abfragen
function routeSession(event, session) {
    if (session && (isRecoveryOrInviteLink() || mustChangePassword(session.user))) {
      renderSetPassword();
    } else if (session) {
      // Token-Erneuerung / Profil-Update / erneutes SIGNED_IN desselben Kontos: aktuelle Ansicht behalten
      if (CURRENT_USER_ID === session.user.id && event !== 'INITIAL_SESSION') return;
      CURRENT_USER_ID = session.user.id;
      renderDashboard(session.user);
    } else {
      CURRENT_USER_ID = null;
      renderAuth();
    }
}
sb.auth.onAuthStateChange((event, session) => {
  setTimeout(async () => {
    if (session && window.bmMfaNeeded && await window.bmMfaNeeded()) {
      if (CURRENT_USER_ID === session.user.id) CURRENT_USER_ID = null;
      window.bmMfaChallenge(session.user, () => { if (CURRENT_USER_ID !== session.user.id) routeSession('MFA_DONE', session); });
      return;
    }
    routeSession(event, session);
  }, 0);
});
