// ============================================================
// Trainingsplanung (Admin/Trainer): Übersicht + Auswertung der Trainingsplan-App
// Bewegte Last je Übung = Σ Wdh × kg (ohne Gewicht: Σ Wdh) – Ampel Woche zu Woche und Block zu Block
// ============================================================

function renderTpHub(profile) {
  const content = `
    <div class="menu-grid">
      <a class="menu-card tint-plan" href="trainingsplan.html" style="text-decoration:none;">
        <span class="mc-icon">&#128203;</span>
        <span class="mc-title">Pl&auml;ne erstellen</span>
        <span class="mc-sub">&Uuml;bungen zusammenstellen, Excel/Serien-Export &mdash; und <b>&bdquo;&#128242; In App ver&ouml;ffentlichen&ldquo;</b> f&uuml;r Gruppen oder einzelne Athlet:innen</span>
      </a>
      <button class="menu-card tint-ath" type="button" id="tpOverBtn">
        <span class="mc-icon">&#128064;</span>
        <span class="mc-title">Aktuelle Trainings&uuml;bersicht</span>
        <span class="mc-sub">Welche Pl&auml;ne die Athlet:innen gerade in der App sehen &mdash; anklicken f&uuml;r alle &Uuml;bungen je Tag und Woche</span>
      </button>
      <button class="menu-card tint-cond" type="button" id="tpCondBtn">
        <span class="mc-icon">&#9201;&#65039;</span>
        <span class="mc-title">Conditioning</span>
        <span class="mc-sub">Ausdauer- &amp; Konditionseinheiten planen &mdash; individuell nach Tempo (vIFT) und Herzfrequenz, direkt in die App</span>
      </button>
      <button class="menu-card tint-ath" type="button" id="tpCrBtn">
        <span class="mc-icon">&#129496;</span>
        <span class="mc-title">Correctives</span>
        <span class="mc-sub">Individuelle Hausaufgaben je Athlet:in: Schwerpunkte, &Uuml;bungen mit Erl&auml;uterung, Anzahl/Dauer und H&auml;ufigkeit &mdash; zum Abhaken in der App</span>
      </button>
      <button class="menu-card tint-plan" type="button" id="tpSpBtn">
        <span class="mc-icon">&#128336;</span>
        <span class="mc-title">Session-Planer</span>
        <span class="mc-sub">Einzelne Einheiten (45&ndash;90 min) mit eigenen Phasen planen, Varianten ableiten, als Word/PDF ausgeben</span>
      </button>
      <button class="menu-card tint-lib" type="button" id="tpLibBtn">
        <span class="mc-icon">&#128218;</span>
        <span class="mc-title">&Uuml;bungsbibliothek</span>
        <span class="mc-sub">&Uuml;bungen nach Kategorie und Muster, passende Optionen je &Uuml;bung, Optionen nach Gruppen (Ger&auml;t, Position &hellip;)</span>
      </button>
      <a class="menu-card tint-warm" href="warmup.html" style="text-decoration:none;">
        <span class="mc-icon">&#128293;</span>
        <span class="mc-title">Warm-Up</span>
        <span class="mc-sub">Mobility-, Dynamic-, Runner&rsquo;s-ABC-Bibliothek, Warm-Up-Sessions</span>
      </a>
      <button class="menu-card tint-load" type="button" id="tpEvalBtn">
        <span class="mc-icon">&#128202;</span>
        <span class="mc-title">Auswertung Trainingspl&auml;ne</span>
        <span class="mc-sub">Was Athlet:innen in der App eingetragen haben: erledigte Einheiten, bewegte Last je &Uuml;bung mit Ampel (Woche &amp; Block), Notizen</span>
      </button>
    </div>
    <p class="hint">Athlet:innen sehen ihren Plan unter &bdquo;Mein Trainingsplan&ldquo;, sobald das Recht in der Nutzerverwaltung auf &bdquo;eintragen&ldquo; steht.</p>`;
  renderShell(profile, 'trainingsplan', 'Trainingsplanung', content);
  document.getElementById('tpEvalBtn').onclick = () => renderTpEval(profile);
  document.getElementById('tpOverBtn').onclick = () => renderTpOverview(profile);
  document.getElementById('tpCondBtn').onclick = () => renderConditionHub(profile);
  document.getElementById('tpCrBtn').onclick = () => renderCrHub(profile);
  document.getElementById('tpSpBtn').onclick = () => renderSpHub(profile);
  document.getElementById('tpLibBtn').onclick = () => renderExLibPage(profile);
}

let TP_EVAL_PLAN = '';
let TP_EVAL_USER = '';   // Filter „Athlet:in“ in der Auswertung (leer = alle)
async function renderTpEval(profile) {
  const back = { label: 'Trainingsplanung', go: () => renderTpHub(profile) };
  renderShell(profile, 'trainingsplan', 'Auswertung Trainingspläne', `<p class="muted">Lade&hellip;</p>`, back);
  const [pRes, aRes, prRes] = await Promise.all([
    sb.from('tp_plans').select('*').eq('archived', false).order('created_at', { ascending: false }),
    sb.from('tp_assignments').select('*'),
    sb.from('profiles').select('id, name'),
  ]);
  if (pRes.error) {
    renderShell(profile, 'trainingsplan', 'Auswertung Trainingspläne', `<div class="card"><p class="error">Fehler: ${esc(pRes.error.message)}</p></div>`, back);
    return;
  }
  const plans = pRes.data || [];
  if (!plans.length) {
    const CD0 = typeof cdLoadAll === 'function' ? await cdLoadAll().catch(() => ({ sessions: [], asg: [], logs: [] })) : { sessions: [], asg: [], logs: [] };
    const names0 = Object.fromEntries((prRes.data || []).map(p => [p.id, p.name]));
    renderShell(profile, 'trainingsplan', 'Auswertung Trainingspläne', `<div class="card"><h2>Noch keine Kraft-Pl&auml;ne ver&ouml;ffentlicht</h2><p class="muted">In der Trainingsplanung einen Plan zusammenstellen und &bdquo;&#128242; In App ver&ouml;ffentlichen&ldquo; klicken.</p></div>${cdEvalHtml(CD0, names0)}`, back);
    appEl.querySelectorAll('[data-cdres]').forEach(b => b.onclick = () => renderCdResults(profile, CD0.sessions.find(s => s.id === b.dataset.cdres), names0, { label: 'Auswertung', go: () => renderTpEval(profile) }));
    return;
  }
  const names = Object.fromEntries((prRes.data || []).map(p => [p.id, p.name]));
  // Filter Athlet:in: nur Personen mit einem (nicht archivierten) Plan; Pläne der Person, aktiver Plan zuerst gewählt
  const planIds = new Set(plans.map(p => p.id));
  const allAsg = (aRes.data || []).filter(a => planIds.has(a.plan_id));
  const people = [...new Set(allAsg.map(a => a.user_id))].sort((x, y) => (names[x] || '').localeCompare(names[y] || '', 'de'));
  if (TP_EVAL_USER && !people.includes(TP_EVAL_USER)) TP_EVAL_USER = '';
  const myAsg = TP_EVAL_USER ? allAsg.filter(a => a.user_id === TP_EVAL_USER) : [];
  const shownPlans = TP_EVAL_USER ? plans.filter(p => myAsg.some(a => a.plan_id === p.id)) : plans;
  if (!shownPlans.some(p => p.id === TP_EVAL_PLAN)) {
    const act = myAsg.find(a => a.active);
    TP_EVAL_PLAN = act ? act.plan_id : shownPlans[0].id;
  }
  const plan = plans.find(p => p.id === TP_EVAL_PLAN);
  const members = (aRes.data || []).filter(a => a.plan_id === plan.id && (!TP_EVAL_USER || a.user_id === TP_EVAL_USER));
  const [{ data: logs }, CD] = await Promise.all([
    sb.from('tp_logs').select('*').eq('plan_id', plan.id),
    typeof cdLoadAll === 'function' ? cdLoadAll().catch(() => ({ sessions: [], asg: [], logs: [] })) : { sessions: [], asg: [], logs: [] },
  ]);
  const byUser = {};
  (logs || []).forEach(l => { (byUser[l.user_id] = byUser[l.user_id] || []).push(l); });

  const weekLoad = (ls, w) => ls.filter(l => l.week === w).reduce((n, l) => n + (l.exercises || []).reduce((m, ex) => ex.status === 'skipped' ? m : m + (tpLoadOf(ex).unit === 'kg' ? tpLoadOf(ex).value : 0), 0), 0);
  const weeks = Array.from({ length: plan.weeks }, (_, i) => i + 1);
  const rows = members.sort((a, b) => (names[a.user_id] || '').localeCompare(names[b.user_id] || '', 'de')).map(m => {
    const ls = byUser[m.user_id] || [];
    const notes = ls.reduce((n, l) => n + (l.exercises || []).filter(e => e.athleteNote).length, 0);
    const lastAct = ls.map(l => l.updated_at).sort().pop();
    let prev = null;
    const cdw = typeof cdWeeksFor === 'function' ? cdWeeksFor(CD, m.user_id, plan) : {};
    const cells = weeks.map(w => {
      const done = ls.filter(l => l.week === w && l.completed).length;
      const load = weekLoad(ls, w);
      const tr = tpTrend(load || null, prev);
      if (load) prev = load;
      const cls = done >= plan.days ? 'load-ok' : (done > 0 ? 'well-mid' : 'load-empty');
      const c = cdw[w];
      return `<td><span class="${cls}">${done}/${plan.days}</span>${load ? `<div class="tp-wl">${tpFmt(load)} kg ${tr ? `<span class="tp-tr ${tr.cls}">${tr.cls === 'up' ? '&#9650;' : tr.cls === 'down' ? '&#9660;' : '&#9644;'}</span>` : ''}</div>` : ''}${c ? `<div class="tp-cdw" title="Conditioning: erledigte Einheiten &middot; Session-Load (sRPE &times; Minuten)">&#9201;&#65039; ${c.n}${c.au ? ' &middot; ' + c.au + ' AU' : ''}</div>` : ''}</td>`;
    }).join('');
    const cdAll = CD.asg.filter(a => a.user_id === m.user_id), cdDone = cdAll.filter(a => CD.logs.some(l => l.session_id === a.session_id && l.user_id === m.user_id && l.completed)).length;
    return `<tr class="tp-row" data-u="${m.user_id}"><td><b>${esc(names[m.user_id] || '–')}</b>${m.active ? '' : ' <span class="muted">(anderer Plan aktiv)</span>'}${cdAll.length ? `<div class="tp-cdw">&#9201;&#65039; Conditioning ${cdDone}/${cdAll.length}</div>` : ''}</td>${cells}
      <td>${notes ? `&#128172; ${notes}` : ''}</td><td class="muted">${lastAct ? new Date(lastAct).toLocaleDateString('de-DE') : '–'}</td></tr>`;
  }).join('') || `<tr><td colspan="${weeks.length + 3}" class="muted">Noch niemand zugeordnet.</td></tr>`;

  const content = `
    <div class="card">
      <div class="ath-toolbar">
        <label class="tp-user-filter">Athlet:in
          <select id="tpUserSel"><option value="">Alle Athlet:innen</option>${people.map(u => `<option value="${u}" ${u === TP_EVAL_USER ? 'selected' : ''}>${esc(names[u] || 'Unbekannt')}</option>`).join('')}</select>
        </label>
        <label class="tp-user-filter">Plan${TP_EVAL_USER ? ` <span class="muted-inline">(${shownPlans.length} von ${esc(names[TP_EVAL_USER] || '')})</span>` : ''}
        <select id="tpPlanSel">${shownPlans.map(p => `<option value="${p.id}" ${p.id === plan.id ? 'selected' : ''}>${esc(p.title || 'Ohne Titel')}${p.team ? ' · ' + esc(p.team) : ''} (${new Date(p.created_at).toLocaleDateString('de-DE')})${TP_EVAL_USER && myAsg.some(a => a.plan_id === p.id && a.active) ? ' – aktiv' : ''}</option>`).join('')}</select>
        </label>
        ${TP_EVAL_USER ? `<button type="button" id="tpUserOpen">&#128202; &Uuml;bersicht ${esc(names[TP_EVAL_USER] || '')} &ouml;ffnen</button>` : ''}
        <span class="spacer"></span>
        <button type="button" class="secondary" id="tpEdit">&#9998; Plan bearbeiten</button>
        <button type="button" id="tpFolge" title="Neuen Plan auf Basis dieses Plans – mit Steigerungsvorschlag je &Uuml;bung">&#10140; Anschlussplan${TP_EVAL_USER ? ' f&uuml;r ' + esc(names[TP_EVAL_USER] || '') : ''}</button>
        <button type="button" class="secondary" id="tpArchive">Plan archivieren</button>
      </div>
      <div class="tablewrap"><table class="tp-table">
        <thead><tr><th>Athlet:in</th>${weeks.map(w => `<th>Woche ${w}</th>`).join('')}<th>Notizen</th><th>Zuletzt</th></tr></thead>
        <tbody>${rows}</tbody>
      </table></div>
      <p class="hint">Je Woche: erledigte Einheiten / geplante Einheiten und bewegte Last (&Sigma; Wdh &times; kg). Ampel gegen&uuml;ber der Vorwoche: &#9650; Steigerung (&gt; +2 %) &middot; &#9644; gleich &middot; &#9660; R&uuml;ckschritt (&lt; &minus;2 %). &#9201;&#65039; = Conditioning-Einheiten der Woche (nach Datum) mit Session-Load in AU (sRPE &times; Minuten). Zeile anklicken f&uuml;r die Details je &Uuml;bung und Conditioning-Einheit.</p>
    </div>
    ${cdEvalHtml(TP_EVAL_USER ? { ...CD, asg: CD.asg.filter(a => a.user_id === TP_EVAL_USER), logs: CD.logs.filter(l => l.user_id === TP_EVAL_USER) } : CD, names)}`;
  renderShell(profile, 'trainingsplan', 'Auswertung Trainingspläne', content, back);
  document.getElementById('tpUserSel').onchange = (e) => { TP_EVAL_USER = e.target.value; renderTpEval(profile); };
  const uo = document.getElementById('tpUserOpen');
  if (uo) uo.onclick = () => renderTpAthlete(profile, plan, TP_EVAL_USER, names[TP_EVAL_USER] || '');
  document.getElementById('tpPlanSel').onchange = (e) => { TP_EVAL_PLAN = e.target.value; renderTpEval(profile); };
  document.getElementById('tpEdit').onclick = () => { window.location.href = 'trainingsplan.html#edit=' + plan.id; };
  document.getElementById('tpFolge').onclick = () => { window.location.href = 'trainingsplan.html#folge=' + plan.id + (TP_EVAL_USER ? '&uid=' + TP_EVAL_USER : ''); };
  document.getElementById('tpArchive').onclick = async () => {
    if (!confirm('Plan „' + (plan.title || '') + '“ archivieren? Er verschwindet aus dieser Liste; Einträge bleiben für Block-Vergleiche erhalten.')) return;
    await sb.from('tp_plans').update({ archived: true }).eq('id', plan.id);
    TP_EVAL_PLAN = ''; renderTpEval(profile);
  };
  appEl.querySelectorAll('.tp-row').forEach(r => { r.onclick = () => renderTpAthlete(profile, plan, r.dataset.u, names[r.dataset.u] || ''); });
  appEl.querySelectorAll('[data-cdres]').forEach(b => b.onclick = () => renderCdResults(profile, CD.sessions.find(s => s.id === b.dataset.cdres), names, { label: 'Auswertung', go: () => renderTpEval(profile) }));
}
// Tabelle aller Conditioning-Einheiten in der Auswertung
function cdEvalHtml(CD, names) {
  if (!CD || !CD.sessions.length || typeof cdSessionSec !== 'function') return '';
  const rows = CD.sessions.filter(s => CD.asg.some(a => a.session_id === s.id)).sort((x, y) => (y.planned_date || '').localeCompare(x.planned_date || '')).map(s => {
    const as = CD.asg.filter(a => a.session_id === s.id), ls = CD.logs.filter(l => l.session_id === s.id && l.completed);
    const rpe = ls.filter(l => l.srpe), avg = rpe.length ? (rpe.reduce((n, l) => n + l.srpe, 0) / rpe.length) : null;
    const au = ls.reduce((n, l) => n + cdAU(l), 0);
    return `<tr class="tp-row" data-cdres="${s.id}"><td><b>${esc(typeof cdSessLabel === 'function' ? cdSessLabel(s, CD.plans) : (s.title || 'Conditioning'))}</b>${s.content && s.content.forName ? `<div class="muted-inline">f&uuml;r ${esc(s.content.forName)}</div>` : ''}</td><td>${s.planned_date ? new Date(s.planned_date + 'T00:00:00').toLocaleDateString('de-DE') : '–'}</td>
      <td>${ls.length}/${as.length}</td><td>${avg != null ? tpFmt(avg) : '–'}</td><td>${au ? au + ' AU' : '–'}</td></tr>`;
  }).join('');
  if (!rows) return '';
  return `<div class="card"><h2>&#9201;&#65039; Conditioning &mdash; Auswertung</h2><div class="tablewrap"><table class="tp-table">
    <thead><tr><th>Einheit</th><th>Datum</th><th>erledigt</th><th>&Oslash; sRPE</th><th>Session-Load gesamt</th></tr></thead><tbody>${rows}</tbody></table></div>
    <p class="hint">Zeile anklicken f&uuml;r die Eintragungen je Athlet:in (Bl&ouml;cke, Puls, Strecke, Notizen).</p></div>`;
}

// Übungs-Last je Woche aus Protokollen
function tpExerciseTable(logs) {
  const t = {};   // key -> { week -> {value, unit, sets[]} }
  logs.forEach(l => (l.exercises || []).forEach(ex => {
    if (ex.status === 'skipped' || ex.status === 'open' && !(ex.sets || []).some(s => s.done)) return;
    if ((TP_CAT[ex.cat] || {}).type === 'check') return;
    const k = tpExerciseKey(ex), L = tpLoadOf(ex);
    if (!L.reps) return;
    const w = (t[k] = t[k] || {});
    const cur = w[l.week] || { value: 0, unit: L.unit, reps: 0 };
    cur.value += L.value; cur.reps += L.reps; if (L.unit === 'kg') cur.unit = 'kg';
    w[l.week] = cur;
  }));
  return t;
}

// Wochen-/Tagesansicht: je Tag alle Übungen mit jedem Satz (Wdh × kg)
function tpWeekView(plan, logs, week) {
  const days = Array.from({ length: plan.days }, (_, i) => i + 1);
  return `<div class="tp-weekgrid">${days.map(d => {
    const l = (logs || []).find(x => x.week === week && x.day === d);
    if (!l) return `<div class="tp-day"><h3>Tag ${d}</h3><div class="tp-daymeta">noch nicht eingetragen</div></div>`;
    const exs = (l.exercises || []).map(ex => {
      const cat = TP_CAT[ex.cat] || { color: TP_EXTRA_COLOR, type: 'sets', label: 'Extra' };
      const name = ex.status === 'swapped' && ex.swappedTo ? `${esc(ex.swappedTo)} <span class="muted-inline">(statt ${esc(tpLabel(ex))})</span>`
        : esc(tpLabel(ex)) + (ex.status === 'extra' ? ' <span class="muted-inline">(extra)</span>' : '');
      let sets = '';
      if (ex.status === 'skipped') sets = '<span class="muted">weggelassen</span>';
      else if (cat.type === 'check') sets = ex.status === 'done' ? '&#10003; erledigt' : '<span class="muted">nicht abgehakt</span>';
      else sets = (ex.sets || []).map((st, j) => {
        const parts = [st.reps !== '' && st.reps != null ? esc(st.reps) + ' Wdh' : '', parseFloat(st.kg) > 0 ? tpKgText(st.kg) + ' kg' : '', parseFloat(st.sec) > 0 ? esc(st.sec) + ' s' : ''].filter(Boolean);
        const txt = `S${j + 1}: ${parts.length ? parts.join(' &times; ') : '–'}`;
        return st.done ? txt : `<span class="nd">${txt}</span>`;
      }).join('<br>');
      const L = tpLoadOf(ex);
      const sum = cat.type === 'sets' && L.value ? `<div class="tp-daymeta" style="margin:2px 0 0;">= ${tpFmt(L.value)} ${L.unit === 'kg' ? 'kg bewegt' : (L.unit === 's' ? 's gesamt' : 'Wdh')}</div>` : '';
      return `<div class="tp-dex${ex.status === 'skipped' ? ' skipped' : ''}" style="--cat:${cat.color};"><b>${name}</b>
        <div class="tp-sets">${sets}</div>${sum}${ex.athleteNote ? `<div class="tp-dnote">&#128172; ${esc(ex.athleteNote)}</div>` : ''}</div>`;
    }).join('');
    return `<div class="tp-day"><h3>Tag ${d} ${l.completed ? '&#10003;' : '&#9680;'}</h3>
      <div class="tp-daymeta">${wDate(l.entry_date)}${l.srpe ? ' &middot; sRPE ' + l.srpe + ' &times; ' + l.duration_min + ' min = ' + (l.srpe * l.duration_min) : ''}</div>${exs}</div>`;
  }).join('')}</div>`;
}

async function renderTpAthlete(profile, plan, uid, name, weekSel) {
  const back = { label: 'Auswertung', go: () => renderTpEval(profile) };
  renderShell(profile, 'trainingsplan', name, `<p class="muted">Lade&hellip;</p>`, back);
  // aktueller Block + vorheriger Block (zuletzt zugeordneter anderer Plan) für den Vergleich
  const [{ data: logs }, { data: asg }, CD] = await Promise.all([
    sb.from('tp_logs').select('*').eq('plan_id', plan.id).eq('user_id', uid).order('week').order('day'),
    sb.from('tp_assignments').select('plan_id, assigned_at').eq('user_id', uid).order('assigned_at', { ascending: false }),
    typeof cdLoadAll === 'function' ? cdLoadAll().catch(() => ({ sessions: [], asg: [], logs: [] })) : { sessions: [], asg: [], logs: [] },
  ]);
  const cur = (asg || []).find(a => a.plan_id === plan.id);
  // alle früheren Blöcke (neueste zuerst): je Übung wird mit dem letzten Block verglichen, in dem sie vorkam
  const earlier = (asg || []).filter(a => a.plan_id !== plan.id && (!cur || a.assigned_at < cur.assigned_at))
    .sort((x, y) => (y.assigned_at || '').localeCompare(x.assigned_at || ''));
  let prevBlocks = [];
  if (earlier.length) {
    const ids = earlier.map(a => a.plan_id);
    const [{ data: pls }, { data: pLogs }] = await Promise.all([
      sb.from('tp_plans').select('id, title, weeks').in('id', ids),
      sb.from('tp_logs').select('*').in('plan_id', ids).eq('user_id', uid),
    ]);
    prevBlocks = earlier.map(a => ({ title: ((pls || []).find(p => p.id === a.plan_id) || {}).title || 'früherer Block', table: tpExerciseTable((pLogs || []).filter(l => l.plan_id === a.plan_id)) }));
  }
  const prevTitle = prevBlocks.length ? prevBlocks[0].title : '';
  const table = tpExerciseTable(logs || []);
  const weeks = Array.from({ length: plan.weeks }, (_, i) => i + 1);
  const avg = (w) => { const v = Object.values(w || {}); return v.length ? v.reduce((n, x) => n + x.value, 0) / v.length : null; };
  const arrow = (tr) => tr ? `<span class="tp-tr ${tr.cls}" title="${tr.pct > 0 ? '+' : ''}${Math.round(tr.pct)} %">${tr.cls === 'up' ? '&#9650;' : tr.cls === 'down' ? '&#9660;' : '&#9644;'}</span>` : '';
  const exRows = Object.keys(table).sort((a, b) => a.localeCompare(b, 'de')).map(k => {
    let prev = null;
    const unit = Object.values(table[k])[0].unit;
    const cells = weeks.map(w => {
      const c = table[k][w];
      if (!c) return '<td class="muted">–</td>';
      const tr = tpTrend(c.value, prev); prev = c.value;
      return `<td>${tpFmt(c.value)} ${arrow(tr)}</td>`;
    }).join('');
    const pb = prevBlocks.find(b => b.table[k]);
    const bNow = avg(table[k]), bPrev = pb ? avg(pb.table[k]) : null;
    const btr = tpTrend(bNow, bPrev);
    return `<tr><td><b>${esc(k)}</b><div class="muted-inline">${unit === 'kg' ? 'bewegte Last in kg' : (unit === 's' ? 'Dauer in Sekunden' : 'Wiederholungen')}</div></td>${cells}
      <td>${bPrev != null ? `${tpFmt(bPrev)} &rarr; ${tpFmt(bNow)} ${arrow(btr)}${pb.title !== prevTitle ? `<div class="muted-inline">aus &bdquo;${esc(pb.title)}&ldquo;</div>` : ''}` : '<span class="muted">–</span>'}</td></tr>`;
  }).join('') || `<tr><td colspan="${weeks.length + 2}" class="muted">Noch keine Eintr&auml;ge mit S&auml;tzen.</td></tr>`;

  const sessions = (logs || []).map(l => {
    const notes = (l.exercises || []).filter(e => e.athleteNote).map(e => `<li><b>${esc(tpExerciseKey(e))}:</b> ${esc(e.athleteNote)}</li>`).join('');
    const changes = (l.exercises || []).filter(e => e.status === 'skipped' || e.status === 'swapped' || e.status === 'extra')
      .map(e => e.status === 'skipped' ? `<li>&#10060; weggelassen: ${esc(tpLabel(e))}</li>` : e.status === 'swapped' ? `<li>&#8644; getauscht: ${esc(tpLabel(e))} &rarr; ${esc(e.swappedTo)}</li>` : `<li>&#10133; zus&auml;tzlich: ${esc(e.name)}</li>`).join('');
    return `<tr class="tp-row" data-w="${l.week}"><td>W${l.week} &middot; T${l.day}</td><td>${wDate(l.entry_date)}</td><td>${l.completed ? '&#10003;' : '&#9680;'}</td>
      <td>${l.srpe ? `${l.srpe} &times; ${l.duration_min} min = ${l.srpe * l.duration_min}` : '–'}</td><td><ul class="tp-ul">${changes}${notes}</ul></td></tr>`;
  }).join('') || `<tr><td colspan="5" class="muted">Noch keine Einheiten eingetragen.</td></tr>`;

  const weeksWithLogs = [...new Set((logs || []).map(l => l.week))].sort((a, b) => a - b);
  const week = weekSel || weeksWithLogs[weeksWithLogs.length - 1] || 1;
  const content = `
    <div class="card">
      <div class="ath-toolbar" style="margin-bottom:10px;">
        <h2 style="margin:0;">Wochen&uuml;bersicht &mdash; S&auml;tze, Wiederholungen &amp; Gewicht</h2>
        <span class="spacer"></span>
        <button type="button" id="tpFolgeOne" title="Neuen Plan auf Basis dieses Plans erstellen – mit Steigerungsvorschlag je &Uuml;bung">&#10140; Anschlussplan f&uuml;r ${esc(name || 'diese Person')}</button>
        <select id="tpWeekSel">${weeks.map(w => `<option value="${w}" ${w === week ? 'selected' : ''}>Woche ${w}${weeksWithLogs.includes(w) ? '' : ' (leer)'}</option>`).join('')}</select>
      </div>
      ${tpWeekView(plan, logs, week)}
      <p class="hint">Durchgestrichen = eingetragen, aber nicht abgehakt. Farbiger Rand = Kategorie wie in der Trainingsplanung.</p>
    </div>
    <div class="card">
      <h2>${esc(plan.title || 'Trainingsplan')} &mdash; bewegte Last je &Uuml;bung</h2>
      <div class="tablewrap"><table class="tp-table">
        <thead><tr><th>&Uuml;bung</th>${weeks.map(w => `<th>Woche ${w}</th>`).join('')}<th>Block-Vergleich${prevTitle ? `<div class="muted-inline">&Oslash; je Woche: letzter Block mit der &Uuml;bung (meist ${esc(prevTitle)}) &rarr; jetzt</div>` : ''}</th></tr></thead>
        <tbody>${exRows}</tbody>
      </table></div>
      <p class="hint">Bewegte Last = &Sigma; (Wdh &times; kg) der erledigten S&auml;tze je Woche; ohne Gewicht z&auml;hlen die Wiederholungen. &#9650; Steigerung &gt; +2 % &middot; &#9644; gleich &middot; &#9660; R&uuml;ckschritt &lt; &minus;2 % (gegen&uuml;ber Vorwoche bzw. Wochen-&Oslash; des vorherigen Blocks). Maus &uuml;ber den Pfeil zeigt die Prozent.</p>
    </div>
    <div class="card">
      <h2>Einheiten, &Auml;nderungen &amp; Notizen</h2>
      <div class="tablewrap"><table class="tp-table">
        <thead><tr><th>Einheit</th><th>Datum</th><th></th><th>sRPE</th><th>Getauscht / weggelassen / extra &middot; Notizen</th></tr></thead>
        <tbody>${sessions}</tbody>
      </table></div>
    </div>
    ${typeof cdAthleteListHtml === 'function' ? cdAthleteListHtml(CD, uid) : ''}`;
  renderShell(profile, 'trainingsplan', name, content, back);
  appEl.querySelectorAll('tr[data-cds]').forEach(r => { r.onclick = () => renderCdAthleteDetail(profile, CD.sessions.find(s => s.id === r.dataset.cds), uid, name, CD, { label: name, go: () => renderTpAthlete(profile, plan, uid, name, weekSel) }); });
  document.getElementById('tpWeekSel').onchange = (e) => renderTpAthlete(profile, plan, uid, name, +e.target.value);
  document.getElementById('tpFolgeOne').onclick = () => { window.location.href = 'trainingsplan.html#folge=' + plan.id + '&uid=' + uid; };
  appEl.querySelectorAll('tr.tp-row[data-w]').forEach(r => { r.onclick = () => { renderTpAthlete(profile, plan, uid, name, +r.dataset.w); window.scrollTo(0, 0); }; });
}

// ---------- Kurzform der gemachten Sätze: „3×8 · 40 kg“ bzw. „8/8/6 · 40/42,5/45 kg“ ----------
function tpSetsShort(ex) {
  const s = (ex.sets || []).filter(x => x.done && (parseFloat(x.reps) > 0 || parseFloat(x.sec) > 0));
  if (!s.length) return '';
  const same = a => a.every(v => v === a[0]);
  const reps = s.map(x => parseFloat(x.reps) > 0 ? esc(x.reps) : ''), secs = s.map(x => parseFloat(x.sec) > 0 ? esc(x.sec) : '');
  const kgs = s.map(x => parseFloat(x.kg) > 0 ? tpKgText(x.kg) : '');
  let vol;
  if (reps.some(Boolean)) vol = same(reps) ? `${s.length}&times;${reps[0]}` : reps.map(r => r || '–').join('/');
  else vol = same(secs) ? `${s.length}&times;${secs[0]} s` : secs.join('/') + ' s';
  const kg = kgs.some(Boolean) ? (same(kgs) ? `${kgs[0]} kg` : kgs.map(k => k || '0').join('/') + ' kg') : '';
  return vol + (kg ? ' &middot; ' + kg : '');
}

// ---------- Rückmeldungen der Athlet:innen (Tausch, weggelassen, extra, Notiz) ----------
function tpLogEvents(l) {
  const out = [];
  (l.exercises || []).forEach((e, i) => {
    const base = l.plan_id + '|' + l.user_id + '|' + l.week + '|' + l.day + '|' + i + '|';
    if (e.status === 'swapped' && e.swappedTo) out.push({ sig: base + 's|' + e.swappedTo, kind: 'swap', html: `&#8644; getauscht: ${esc(tpLabel(e))} &rarr; <b>${esc(e.swappedTo)}</b>` });
    else if (e.status === 'skipped') out.push({ sig: base + 'k', kind: 'skip', html: `&#10060; weggelassen: ${esc(tpLabel(e))}` });
    else if (e.status === 'extra') out.push({ sig: base + 'x|' + e.name, kind: 'extra', html: `&#10133; zus&auml;tzlich: ${esc(e.name)}` });
    const n = (e.athleteNote || '').trim();
    if (n) out.push({ sig: base + 'n|' + n, kind: 'note', html: `&#128172; <b>${esc(tpExerciseKey(e))}:</b> ${esc(n)}` });
  });
  return out;
}
const TP_SEEN_KEY = (profile) => 'tp_seen_' + (profile && profile.id || 'x');
async function tpSeenLoad(profile) {
  try { if (typeof spGetRaw === 'function') { const d = await spGetRaw(TP_SEEN_KEY(profile)); if (d) return d; } } catch (e) { /* lokal weiter */ }
  try { return JSON.parse(localStorage.getItem(TP_SEEN_KEY(profile)) || 'null'); } catch (e) { return null; }
}
async function tpSeenSave(profile, data) {
  try { localStorage.setItem(TP_SEEN_KEY(profile), JSON.stringify(data)); } catch (e) { /* egal */ }
  try { if (typeof spPutRaw === 'function') await spPutRaw(TP_SEEN_KEY(profile), data); } catch (e) { /* lokal gespeichert */ }
}

// ---------- Aktuelle Trainingsübersicht: sichtbare Pläne der Athlet:innen ----------
async function renderTpOverview(profile) {
  const back = { label: 'Trainingsplanung', go: () => renderTpHub(profile) };
  const T = 'Aktuelle Trainingsübersicht';
  renderShell(profile, 'trainingsplan', T, `<p class="muted">Lade&hellip;</p>`, back);
  const [pRes, aRes, vRes, prRes, lRes, CD] = await Promise.all([
    sb.from('tp_plans').select('*').eq('archived', false).order('created_at', { ascending: false }),
    sb.from('tp_assignments').select('plan_id, user_id, active').eq('active', true),
    sb.from('tp_plan_versions').select('id, plan_id, from_week, user_ids, created_at, content'),
    sb.from('profiles').select('id, name'),
    sb.from('tp_logs').select('plan_id, user_id, week, day, entry_date, completed, exercises, updated_at'),
    typeof cdLoadAll === 'function' ? cdLoadAll().catch(() => ({ sessions: [], asg: [], logs: [] })) : { sessions: [], asg: [], logs: [] },
  ]);
  const seenRaw = await tpSeenLoad(profile);
  const SEEN = seenRaw && Array.isArray(seenRaw.sigs) ? seenRaw : { sigs: [], since: new Date(Date.now() - 14 * 86400000).toISOString() };
  const err = [pRes, aRes, vRes, prRes].map(r => r.error).filter(Boolean)[0];
  const doneOf = (pid, u) => (lRes.data || []).filter(l => l.plan_id === pid && l.user_id === u && l.completed).length;
  if (err) { renderShell(profile, 'trainingsplan', T, `<div class="card"><p class="error">Fehler: ${esc(err.message)}</p></div>`, back); return; }
  const names = Object.fromEntries((prRes.data || []).map(p => [p.id, p.name]));
  const plans = (pRes.data || []).map(p => {
    const members = (aRes.data || []).filter(a => a.plan_id === p.id).map(a => a.user_id)
      .sort((x, y) => (names[x] || '').localeCompare(names[y] || '', 'de'));
    const vers = (vRes.data || []).filter(v => v.plan_id === p.id);
    const variantUsers = new Set(); vers.forEach(v => (v.user_ids || []).forEach(u => variantUsers.add(u)));
    const g = vers.filter(v => !v.user_ids).sort((x, y) => y.from_week - x.from_week || y.id - x.id)[0];
    const appTitle = ((g && g.content && g.content.appTitle) || '').trim();
    return { p, members, appTitle, cur: tpWeekOfDate(p.start_date, p.weeks) || 1, variantUsers, changes: vers.filter(v => !v.user_ids && v.from_week > 1).length };
  }).filter(x => x.members.length);
  // Neue Rückmeldungen (getauscht/weggelassen/extra/Notiz) aller aktiven Pläne, noch nicht als gesehen markiert
  const seenSet = new Set(SEEN.sigs);
  const activeOf = new Set(); plans.forEach(x => x.members.forEach(u => activeOf.add(x.p.id + '|' + u)));
  const fresh = (lRes.data || []).filter(l => activeOf.has(l.plan_id + '|' + l.user_id) && (!SEEN.since || (l.updated_at || '') >= SEEN.since))
    .map(l => ({ l, ev: tpLogEvents(l).filter(e => !seenSet.has(e.sig)) })).filter(x => x.ev.length)
    .sort((a, b) => (b.l.updated_at || '').localeCompare(a.l.updated_at || ''));
  const newBy = {}; fresh.forEach(x => { const k = x.l.plan_id + '|' + x.l.user_id; newBy[k] = (newBy[k] || 0) + x.ev.length; });
  const planOf = id => (plans.find(y => y.p.id === id) || {}).p || {};
  const feedHtml = fresh.length ? `<div class="card tpo-feed">
      <div class="ath-toolbar" style="margin-bottom:6px;"><h2 style="margin:0;">&#128172; Neu von Athlet:innen <span class="tpo-new">${fresh.reduce((n, x) => n + x.ev.length, 0)}</span></h2><span class="spacer"></span>
        <button type="button" class="secondary small-btn" id="tpoPrint" title="Alle Rückmeldungen als Liste drucken oder als PDF sichern">&#128424; Drucken</button>
        <button type="button" class="secondary small-btn" id="tpoSeenAll">&#10003; Alle als gesehen markieren</button></div>
      ${fresh.map((x, i) => `${i === 6 ? `<details class="tpo-feedmore"><summary>${fresh.length - 6} weitere anzeigen</summary>` : ''}<div class="tpo-feedrow">
        <div class="tpo-feedhead"><b>${esc(names[x.l.user_id] || 'Unbekannt')}</b> <span class="muted-inline">${esc(planOf(x.l.plan_id).title || '')} &middot; Woche ${x.l.week}, Tag ${x.l.day}${x.l.updated_at ? ' &middot; ' + new Date(x.l.updated_at).toLocaleString('de-DE', { day: '2-digit', month: '2-digit', hour: '2-digit', minute: '2-digit' }) + ' Uhr' : ''}${x.l.completed ? ' &middot; &#10003; erledigt' : ''}</span>
          <span class="spacer"></span><button type="button" class="secondary small-btn" data-feedopen="${i}">Ansehen</button><button type="button" class="secondary small-btn" data-feedseen="${i}" title="Als gesehen markieren">&#10003;</button></div>
        <ul class="tp-ul">${x.ev.map(e => `<li class="ev-${e.kind}">${e.html}</li>`).join('')}</ul></div>`).join('')}${fresh.length > 6 ? '</details>' : ''}
      <p class="hint" style="margin:6px 0 0;">Sobald eine Athletin eine &Uuml;bung tauscht, wegl&auml;sst, eine zus&auml;tzliche eintr&auml;gt oder eine Notiz schreibt, erscheint es hier &ndash; auch mitten im Plan. &bdquo;&#10003;&ldquo; blendet den Eintrag aus; &auml;ndert sie die Notiz, erscheint er wieder.</p></div>` : '';
  const cards = plans.map(x => `
    <div class="card tpo-card">
      <div class="tpo-head">
        <div><div class="tpo-title">${esc(x.p.title || 'Ohne Titel')}${x.appTitle && x.appTitle !== x.p.title ? ` <span class="muted-inline" style="font-weight:400;" title="So heißt der Plan bei den Athlet:innen">&#128241; ${esc(x.appTitle)}</span>` : ''}</div>
          <div class="muted-inline">${x.p.team ? esc(x.p.team) + ' &middot; ' : ''}${x.p.weeks} Wochen &middot; ${x.p.days} Einheiten/Woche${x.p.start_date ? ' &middot; ab ' + new Date(x.p.start_date + 'T00:00:00').toLocaleDateString('de-DE') : ''}</div></div>
        <span class="tpo-week">Woche ${x.cur} von ${x.p.weeks}</span>
      </div>
      <div class="tpo-actions">
        <button type="button" class="secondary small-btn" data-end="${x.p.id}" title="Athlet:innen sehen den Plan nicht mehr; Eintr&auml;ge bleiben f&uuml;r die Auswertung erhalten">&#9209; Beenden</button>
        <button type="button" class="danger small-btn" data-del="${x.p.id}" title="Plan inkl. aller Eintr&auml;ge der Athlet:innen endg&uuml;ltig l&ouml;schen">&#128465; L&ouml;schen</button>
      </div>
      ${x.changes ? `<div class="hint" style="margin:0 0 8px;">&#9998; ${x.changes} &Auml;nderung(en) ab einer sp&auml;teren Woche</div>` : ''}
      <div class="tpo-people">
        <button type="button" class="tpo-chip group" data-plan="${x.p.id}" data-uid="">&#128101; Gruppenplan</button>
        ${x.members.map(u => `<button type="button" class="tpo-chip" data-plan="${x.p.id}" data-uid="${u}">${esc(names[u] || 'Unbekannt')} <span class="tpo-cnt" title="erledigte Einheiten">${doneOf(x.p.id, u)}/${x.p.weeks * x.p.days}</span>${newBy[x.p.id + '|' + u] ? ` <span class="tpo-new" title="Neue Notizen/&Auml;nderungen">&#128172; ${newBy[x.p.id + '|' + u]}</span>` : ''}${x.variantUsers.has(u) ? ' <span class="tpo-var" title="Hat eine eigene Variante">Variante</span>' : ''}</button>`).join('')}
      </div>
    </div>`).join('');
  const cdHtml = typeof cdOverviewHtml === 'function' ? cdOverviewHtml(CD, names) : '';
  const content = (plans.length ? `
    <p class="hint" style="margin-top:0;">Alle Pl&auml;ne, die Athlet:innen gerade unter &bdquo;Mein Trainingsplan&ldquo; (Kraft) und &bdquo;Conditioning&ldquo; sehen. Auf eine Person (oder &bdquo;Gruppenplan&ldquo;) klicken, um Gesamt&uuml;bersicht, alle &Uuml;bungen bzw. Eintragungen zu sehen.</p>${feedHtml}${cards}`
    : `<div class="card"><h2>Keine aktiven Kraft-Pl&auml;ne</h2><p class="muted">In der Trainingsplanung einen Plan erstellen und &bdquo;&#128242; In App ver&ouml;ffentlichen&ldquo;.</p></div>`) + cdHtml;
  renderShell(profile, 'trainingsplan', T, content, back);
  if (cdHtml) cdWireOverview(profile, CD, names, { label: 'Aktuelle Trainingsübersicht', go: () => renderTpOverview(profile) });
  // Plan beenden: Zuordnungen aus + archivieren (Einträge bleiben) · Löschen: alles inkl. Einträge
  appEl.querySelectorAll('[data-end]').forEach(b => {
    b.onclick = async () => {
      const x = plans.find(y => y.p.id === b.dataset.end);
      if (!confirm('Plan „' + (x.p.title || 'Ohne Titel') + '“ beenden?\n\nDie ' + x.members.length + ' Athlet:innen sehen ihn nicht mehr unter „Mein Trainingsplan“. Ihre Einträge bleiben für Auswertung und Block-Vergleich erhalten.')) return;
      b.disabled = true;
      let r = await sb.from('tp_assignments').update({ active: false }).eq('plan_id', x.p.id);
      if (!r.error) r = await sb.from('tp_plans').update({ archived: true }).eq('id', x.p.id);
      if (r.error) { b.disabled = false; toast('Fehler: ' + r.error.message); return; }
      toast('Plan beendet.'); renderTpOverview(profile);
    };
  });
  appEl.querySelectorAll('[data-del]').forEach(b => {
    b.onclick = async () => {
      const x = plans.find(y => y.p.id === b.dataset.del);
      const { count } = await sb.from('tp_logs').select('id', { count: 'exact', head: true }).eq('plan_id', x.p.id);
      const msg = 'Plan „' + (x.p.title || 'Ohne Titel') + '“ ENDGÜLTIG löschen?\n\n' +
        '• ' + x.members.length + ' Athlet:innen sehen ihn nicht mehr\n' +
        '• ' + (count || 0) + ' eingetragene Einheiten (Sätze, Gewichte, Notizen) werden mitgelöscht\n' +
        '• sRPE-Werte im Load Management bleiben erhalten\n\n' +
        'Tipp: „Beenden“ blendet den Plan nur aus und behält die Einträge.';
      if (!confirm(msg)) return;
      if ((count || 0) > 0 && prompt('Zur Sicherheit bitte LÖSCHEN eintippen:') !== 'LÖSCHEN') { toast('Nicht gelöscht.'); return; }
      b.disabled = true;
      const r = await sb.from('tp_plans').delete().eq('id', x.p.id);
      if (r.error) { b.disabled = false; toast('Fehler: ' + r.error.message); return; }
      toast('Plan gelöscht.'); renderTpOverview(profile);
    };
  });
  const markSeen = async (list) => {
    list.forEach(x => x.ev.forEach(e => seenSet.add(e.sig)));
    // nur Signaturen behalten, die es noch gibt (Liste bleibt klein)
    const all = new Set(); (lRes.data || []).forEach(l => tpLogEvents(l).forEach(e => all.add(e.sig)));
    await tpSeenSave(profile, { sigs: [...seenSet].filter(s => all.has(s)), since: SEEN.since || null });
  };
  const pb = document.getElementById('tpoPrint');
  if (pb) pb.onclick = () => tpFeedPrint(fresh, names, planOf);
  const sa = document.getElementById('tpoSeenAll');
  if (sa) sa.onclick = async () => { sa.disabled = true; await markSeen(fresh); renderTpOverview(profile); };
  appEl.querySelectorAll('[data-feedseen]').forEach(b => { b.onclick = async () => { b.disabled = true; await markSeen([fresh[+b.dataset.feedseen]]); renderTpOverview(profile); }; });
  appEl.querySelectorAll('[data-feedopen]').forEach(b => {
    b.onclick = () => {
      const x = fresh[+b.dataset.feedopen], pl = plans.find(y => y.p.id === x.l.plan_id);
      renderTpPlanDetail(profile, pl.p, x.l.user_id, names[x.l.user_id], x.l.week);
    };
  });
  appEl.querySelectorAll('.tpo-chip[data-plan]').forEach(b => {
    b.onclick = () => {
      const x = plans.find(y => y.p.id === b.dataset.plan);
      renderTpPlanDetail(profile, x.p, b.dataset.uid || null, b.dataset.uid ? names[b.dataset.uid] : null, x.cur);
    };
  });
}

// Gesamtübersicht eines Plans: Intensitäten je Kategorie über alle Wochen + (je Person) gemachte Wdh/Gewichte
function tpPlanSummaryHtml(plan, versions, uid, name, logs, cur) {
  const weeks = Array.from({ length: plan.weeks }, (_, i) => i + 1);
  const days = Array.from({ length: plan.days }, (_, i) => i + 1);
  const prescTxt = pr => pr ? [pr.sets ? pr.sets + ' Sätze' : '', pr.reps ? pr.reps + ' Wdh.' : '', pr.tempo ? 'Tempo ' + pr.tempo : '', pr.pause ? 'Pause ' + pr.pause : ''].filter(Boolean).join(' · ') : '';
  // je Kategorie und Woche: Vorgabe + Übungen
  const rows = TP_CATS.map(c => {
    const per = weeks.map(w => {
      const content = tpContentFor(versions, w, uid);
      const items = days.flatMap(d => tpDayItems(content, d).filter(it => it.cat === c.key));
      return { txt: items.length ? prescTxt(items[0].presc) : null, n: items.length, ex: [...new Set(items.map(tpLabel))] };
    });
    return { c, per };
  }).filter(r => r.per.some(x => x.n));
  // gleiche Vorgaben über aufeinanderfolgende Wochen zusammenfassen
  const spans = per => { const out = []; per.forEach((x, i) => { const last = out[out.length - 1]; if (last && last.txt === x.txt && last.exKey === x.ex.join('|')) last.to = i + 1; else out.push({ from: i + 1, to: i + 1, txt: x.txt, exKey: x.ex.join('|'), ex: x.ex, n: x.n }); }); return out; };
  const wl = (a, b) => a === b ? 'Woche ' + a : 'Woche ' + a + '–' + b;
  const intens = rows.map(r => {
    const sp = spans(r.per).filter(x => x.n);
    return `<div class="tpo-sumcat" style="--cat:${r.c.color}"><div class="tpo-sumlabel">${esc(r.c.label)}</div>
      ${sp.map(x => `<div class="tpo-sumline">${sp.length > 1 || plan.weeks > 1 ? `<span class="tpo-sumw">${wl(x.from, x.to)}</span>` : ''}<span>${x.txt ? esc(x.txt) : '<span class="muted">ohne Vorgabe</span>'}</span>
        <div class="tpo-sumex">${x.ex.map(esc).join(' &middot; ')}</div></div>`).join('')}</div>`;
  }).join('');
  // gemacht (nur Person): je Übung und Woche die Sätze in Kurzform
  let doneHtml = '';
  if (uid) {
    const t = {}, order = [];
    logs.slice().sort((a, b) => a.week - b.week || a.day - b.day).forEach(l => (l.exercises || []).forEach(ex => {
      const cat = TP_CAT[ex.cat] || { color: TP_EXTRA_COLOR, type: 'sets', label: 'Extra' };
      if (cat.type === 'check') return;
      const k = tpExerciseKey(ex);
      let txt = ex.status === 'skipped' ? '<span class="muted">weggelassen</span>' : tpSetsShort(ex);
      if (!txt) return;
      if (!t[k]) { t[k] = { cat, wk: {}, swapped: ex.status === 'swapped', extra: ex.status === 'extra' }; order.push(k); }
      (t[k].wk[l.week] = t[k].wk[l.week] || []).push((plan.days > 1 ? `<span class="muted-inline">T${l.day}</span> ` : '') + txt);
    }));
    const catIdx = k => { const i = TP_CATS.indexOf(t[k].cat); return i < 0 ? 99 : i; };
    order.sort((a, b) => catIdx(a) - catIdx(b));
    const wkWith = weeks.filter(w => order.some(k => t[k].wk[w]));
    doneHtml = order.length ? `<h3 class="tpo-sumh">Gemacht &mdash; Wiederholungen &amp; Gewichte</h3>
      <div class="tablewrap"><table class="tp-table tpo-donetab"><thead><tr><th>&Uuml;bung</th>${wkWith.map(w => `<th class="tpo-wlink" data-sumw="${w}" title="Woche ${w} im Detail">W${w}${w === cur ? ' &#9679;' : ''}</th>`).join('')}</tr></thead>
      <tbody>${order.map(k => `<tr><td style="border-left:4px solid ${t[k].cat.color};"><b>${esc(k)}</b>${t[k].swapped ? ' <span class="muted-inline">(getauscht)</span>' : ''}${t[k].extra ? ' <span class="muted-inline">(extra)</span>' : ''}</td>${wkWith.map(w => `<td>${(t[k].wk[w] || []).join('<br>') || '<span class="muted">–</span>'}</td>`).join('')}</tr>`).join('')}</tbody></table></div>`
      : `<p class="muted" style="margin:10px 0 0;">${esc(name || 'Diese Person')} hat noch keine S&auml;tze eingetragen.</p>`;
  }
  return `<div class="card tpo-sum"><details open><summary><h2 style="display:inline;">&#128202; Gesamt&uuml;bersicht &mdash; ${plan.weeks} Wochen</h2></summary>
    <h3 class="tpo-sumh">Intensit&auml;ten im Plan</h3>
    <div class="tpo-sumgrid">${intens || '<p class="muted">Keine &Uuml;bungen.</p>'}</div>
    ${doneHtml}
    ${uid ? '<p class="hint" style="margin:8px 0 0;">Kurzform: 3&times;8 &middot; 40 kg = drei S&auml;tze mit 8 Wdh. und 40 kg; 8/8/6 &middot; 40/42,5/45 kg = je Satz. Nur abgehakte S&auml;tze. Wochenkopf anklicken &rarr; diese Woche im Detail.</p>' : '<p class="hint" style="margin:8px 0 0;">Auf eine Person in der Trainings&uuml;bersicht klicken, um auch die gemachten Wiederholungen und Gewichte zu sehen.</p>'}
  </details></div>`;
}

// Druckansicht „Neu von Athlet:innen“: nach Person sortiert, alle Einträge (auch eingeklappte)
function tpFeedPrint(fresh, names, planOf) {
  const list = fresh.slice().sort((a, b) => (names[a.l.user_id] || '').localeCompare(names[b.l.user_id] || '', 'de') || a.l.week - b.l.week || a.l.day - b.l.day);
  const n = list.reduce((k, x) => k + x.ev.length, 0);
  let last = null;
  const rows = list.map(x => {
    const nm = names[x.l.user_id] || 'Unbekannt', first = nm !== last; last = nm;
    return `<tr class="${first ? 'first' : ''}"><td class="nm">${first ? esc(nm) : ''}</td>
      <td>${esc(planOf(x.l.plan_id).title || '')}<br><span class="m">Woche ${x.l.week}, Tag ${x.l.day}</span></td>
      <td class="m">${x.l.updated_at ? new Date(x.l.updated_at).toLocaleString('de-DE', { day: '2-digit', month: '2-digit', hour: '2-digit', minute: '2-digit' }) : ''}${x.l.completed ? '<br>&#10003; erledigt' : ''}</td>
      <td><ul>${x.ev.map(e => `<li class="ev-${e.kind}">${e.html}</li>`).join('')}</ul></td><td class="box"></td></tr>`;
  }).join('');
  const w = window.open('', '_blank');
  if (!w) { toast('Pop-up blockiert – bitte Pop-ups erlauben.'); return; }
  w.document.write(`<!doctype html><html lang="de"><head><meta charset="utf-8"><title>Rückmeldungen Athlet:innen</title><style>
    @page{ size:A4; margin:14mm 12mm; }
    body{ font-family:-apple-system,Helvetica,Arial,sans-serif; color:#14213d; font-size:10.5pt; margin:0; }
    .bar{ background:#0042fc; color:#fff; padding:10px 14px; display:flex; justify-content:space-between; align-items:center; border-radius:6px; }
    .bar img{ height:34px; background:#fff; border-radius:4px; padding:2px 6px; }
    h1{ font-size:15pt; margin:0; } .sub{ font-size:9pt; opacity:.9; }
    table{ width:100%; border-collapse:collapse; margin-top:10px; }
    th{ text-align:left; font-size:8.5pt; text-transform:uppercase; letter-spacing:.03em; color:#45565f; border-bottom:2px solid #0042fc; padding:4px 6px; }
    td{ vertical-align:top; padding:6px; border-bottom:1px solid #dde3ea; }
    tr.first td{ border-top:1.5px solid #9fb3c8; }
    tr{ page-break-inside:avoid; }
    table{ table-layout:fixed; } .nm{ font-weight:700; } .m{ color:#5b6b78; font-size:9pt; }
    ul{ margin:0; padding-left:0; list-style:none; } li{ margin:1px 0; }
    li.ev-note{ color:#7a3a05; } li.ev-skip{ color:#a11d12; } li.ev-swap{ color:#6b4500; }
    .box{ text-align:center; } .box::after{ content:''; display:inline-block; width:11px; height:11px; border:1.2px solid #45565f; border-radius:2px; }
    .foot{ margin-top:10px; font-size:8.5pt; color:#5b6b78; }
  </style></head><body>
    <div class="bar"><div><h1>R&uuml;ckmeldungen der Athlet:innen</h1><div class="sub">Getauscht, weggelassen, zus&auml;tzlich, Notizen &middot; ${n} Eintr&auml;ge &middot; Stand ${new Date().toLocaleString('de-DE', { day: '2-digit', month: '2-digit', year: 'numeric', hour: '2-digit', minute: '2-digit' })} Uhr</div></div><img src="${location.origin + location.pathname.replace(/[^/]*$/, '')}logo-balance-movement.png" onerror="this.remove()"></div>
    <table><colgroup><col style="width:19%"><col style="width:17%"><col style="width:13%"><col><col style="width:11%"></colgroup><thead><tr><th>Athlet:in</th><th>Plan / Einheit</th><th>Eingetragen</th><th>R&uuml;ckmeldung</th><th>erledigt</th></tr></thead><tbody>${rows}</tbody></table>
    <div class="foot">&#8644; getauscht &middot; &#10060; weggelassen &middot; &#10133; zus&auml;tzlich &middot; &#128172; Notiz der Athletin. K&auml;stchen zum Abhaken, wenn reagiert.</div>
    <script>window.onload=()=>setTimeout(()=>window.print(),300);<\/script></body></html>`);
  w.document.close();
}

async function renderTpPlanDetail(profile, plan, uid, name, week) {
  const back = { label: 'Aktuelle Trainingsübersicht', go: () => renderTpOverview(profile) };
  const T = plan.title || 'Trainingsplan';
  renderShell(profile, 'trainingsplan', T, `<p class="muted">Lade&hellip;</p>`, back);
  const [vRes, lRes] = await Promise.all([
    sb.from('tp_plan_versions').select('*').eq('plan_id', plan.id).order('from_week'),
    uid ? sb.from('tp_logs').select('week, day, completed, exercises, srpe, duration_min, updated_at').eq('plan_id', plan.id).eq('user_id', uid) : Promise.resolve({ data: [] }),
  ]);
  if (vRes.error) { renderShell(profile, 'trainingsplan', T, `<div class="card"><p class="error">Fehler: ${esc(vRes.error.message)}</p></div>`, back); return; }
  const versions = vRes.data || [];
  // Status je Einheit dieser Person: erledigt / angefangen (etwas eingetragen) / offen
  const stBy = {};
  (lRes.data || []).forEach(l => {
    const any = (l.exercises || []).some(e => e.status !== 'open' || (e.sets || []).some(x => x.done));
    stBy[l.week + '_' + l.day] = l.completed ? 'done' : (any ? 'part' : null);
  });
  const cur = tpWeekOfDate(plan.start_date, plan.weeks) || 1;
  const logOf = {}; (lRes.data || []).forEach(l => { logOf[l.week + '_' + l.day] = l; });
  const summary = tpPlanSummaryHtml(plan, versions, uid, name, lRes.data || [], cur);
  const draw = (w) => {
    const content = tpContentFor(versions, w, uid);
    const isVar = !!uid && versions.some(v => v.user_ids && v.user_ids.includes(uid) && v.from_week <= w);
    const LAY = tpLayoutOf(plan, content);
    const days = Array.from({ length: plan.days }, (_, i) => i + 1).map(d => {
      const items = tpDayItems(content, d);
      const prep = content && content.prepNote ? (content.prepNote[d] || content.prepNote[String(d)] || '') : '';
      const cool = content && content.cooldown ? (content.cooldown[d] || content.cooldown[String(d)] || '') : '';
      let lastCat = null, html = '';
      items.forEach(it => {
        const c = TP_CAT[it.cat] || { label: it.cat, color: TP_EXTRA_COLOR };
        if (it.cat !== lastCat) {
          const pr = it.presc || {};
          const pt = [pr.sets ? pr.sets + ' Sätze' : '', pr.reps ? pr.reps + ' Wdh.' : '', pr.tempo ? 'Tempo ' + pr.tempo : '', pr.pause ? 'Pause ' + pr.pause : ''].filter(Boolean).join(' · ');
          html += `<div class="tpo-cat" style="--cat:${c.color}">${esc(c.label)}${pt ? `<span>${esc(pt)}</span>` : ''}</div>`;
          lastCat = it.cat;
        }
        // Eintrag der Person zu dieser Übung (gemacht, getauscht, weggelassen, Notiz)
        const lg = uid ? logOf[w + '_' + d] : null;
        const le = lg ? (lg.exercises || []).find(e => e.status !== 'extra' && tpLabel(e) === tpLabel(it) && (e.cat || it.cat) === it.cat && !e.__used) : null;
        if (le) le.__used = true;
        let act = '';
        if (le) {
          if (le.status === 'skipped') act += `<div class="tpo-act skip">&#10060; weggelassen</div>`;
          else {
            if (le.status === 'swapped' && le.swappedTo) act += `<div class="tpo-act swap">&#8644; getauscht gegen <b>${esc(le.swappedTo)}</b></div>`;
            const st = c.type === 'check' ? (le.status === 'done' ? '&#10003; erledigt' : '') : tpSetsShort(le);
            if (st) act += `<div class="tpo-act done">&#10003; ${st.replace(/^&#10003; /, '')}</div>`;
          }
          if ((le.athleteNote || '').trim()) act += `<div class="tpo-act note">&#128172; ${esc(le.athleteNote.trim())}</div>`;
        }
        html += `<div class="tpo-ex" style="--cat:${c.color}"><b>${esc(tpLabel(it))}</b>${it.note ? `<div class="tpo-note">&#128204; ${esc(it.note)}</div>` : ''}${act}</div>`;
      });
      const lgx = uid ? logOf[w + '_' + d] : null;
      if (lgx) {
        (lgx.exercises || []).forEach(e => { delete e.__used; });
        const extras = (lgx.exercises || []).filter(e => e.status === 'extra');
        if (extras.length) html += `<div class="tpo-cat" style="--cat:${TP_EXTRA_COLOR}">Zus&auml;tzlich eingetragen</div>` + extras.map(e => `<div class="tpo-ex" style="--cat:${TP_EXTRA_COLOR}"><b>${esc(e.name)}</b>${tpSetsShort(e) ? `<div class="tpo-act done">&#10003; ${tpSetsShort(e)}</div>` : ''}${(e.athleteNote || '').trim() ? `<div class="tpo-act note">&#128172; ${esc(e.athleteNote.trim())}</div>` : ''}</div>`).join('');
        if (lgx.srpe) html += `<div class="tpo-note" style="margin-top:8px;">sRPE ${lgx.srpe}${lgx.duration_min ? ' &times; ' + lgx.duration_min + ' min' : ''}</div>`;
      }
      const st = uid ? stBy[w + '_' + d] : null;
      const badge = st === 'done' ? '<span class="tpo-st done">&#10003; erledigt – bleibt unver&auml;ndert</span>' : (st === 'part' ? '<span class="tpo-st part">angefangen</span>' : (uid ? '<span class="tpo-st open">offen</span>' : ''));
      return `<div class="card tpo-day">
        <div class="tpo-dayhead" style="background:${LAY.main};">Tag ${d} ${badge}</div>
        ${prep ? `<div class="tpo-note" style="margin-bottom:6px;">&#128221; ${esc(prep)}</div>` : ''}
        ${html || '<p class="muted">Keine &Uuml;bungen.</p>'}
        ${cool ? `<div class="tpo-note" style="margin-top:8px;">&#10052; Cool-down: ${esc(cool)}</div>` : ''}
      </div>`;
    }).join('');
    const html = `
      <div class="card">
        <div class="ath-toolbar">
          <div><b class="tpo-name">${esc(name || 'Gruppenplan')}</b> <span class="muted-inline">${plan.team ? esc(plan.team) + ' · ' : ''}${uid ? (isVar ? 'eigene Variante' : 'folgt dem Gruppenplan') : 'gilt für alle ohne eigene Variante'}</span></div>
          <span class="spacer"></span>
          <label class="muted-inline">Woche <select id="tpoWeek" style="width:auto;">${Array.from({ length: plan.weeks }, (_, i) => `<option value="${i + 1}" ${i + 1 === w ? 'selected' : ''}>${i + 1}${i + 1 === cur ? ' (aktuell)' : ''}</option>`).join('')}</select></label>
          ${uid ? `<button type="button" id="tpoEditOne">&#9998; Nur f&uuml;r ${esc(name || 'diese Person')} &auml;ndern</button>` : ''}
          <button type="button" class="secondary" id="tpoBase" title="Kopie dieses Plans in die Planung laden und f&uuml;r andere ver&auml;ndern">&#128203; Als Grundlage</button>
          <button type="button" class="${uid ? 'secondary' : ''}" id="tpoEditAll">&#9998; F&uuml;r alle &auml;ndern</button>
        </div>
        <p class="hint" style="margin:8px 0 0;">&Auml;ndern &ouml;ffnet den Plan in der Trainingsplanung. Nach &bdquo;&#128242; In App ver&ouml;ffentlichen&ldquo; gilt die &Auml;nderung ab der gew&auml;hlten Woche f&uuml;r alle <b>noch nicht erledigten Einheiten</b>${uid ? ` &ndash; bei &bdquo;Nur f&uuml;r ${esc(name || 'diese Person')}&ldquo; als eigene Variante, die anderen behalten den Gruppenplan` : ''}. Erledigte Einheiten bleiben unver&auml;ndert, in angefangenen bleiben eingetragene S&auml;tze erhalten.</p>
      </div>
      ${summary}
      <h2 class="tpo-wkh">Woche ${w}${w === cur ? ' (aktuell)' : ''} &mdash; Einheiten im Detail</h2>
      <div class="tpo-days">${days}</div>`;
    renderShell(profile, 'trainingsplan', T, html, back);
    document.getElementById('tpoWeek').onchange = e => draw(+e.target.value);
    appEl.querySelectorAll('[data-sumw]').forEach(el => { el.onclick = () => { draw(+el.dataset.sumw); const h = appEl.querySelector('.tpo-wkh'); if (h) h.scrollIntoView({ behavior: 'smooth', block: 'start' }); }; });
    const fold = appEl.querySelector('.tpo-sum details');
    if (fold) { fold.open = localStorage.getItem('tpo_sum_open') !== '0'; fold.ontoggle = () => localStorage.setItem('tpo_sum_open', fold.open ? '1' : '0'); }
    document.getElementById('tpoBase').onclick = () => { window.location.href = 'trainingsplan.html#base=' + plan.id + (uid ? '&uid=' + uid : ''); };
    document.getElementById('tpoEditAll').onclick = () => { window.location.href = 'trainingsplan.html#edit=' + plan.id; };
    const one = document.getElementById('tpoEditOne');
    if (one) one.onclick = () => { window.location.href = 'trainingsplan.html#edit=' + plan.id + '&uid=' + uid; };
  };
  draw(week || cur);
}
