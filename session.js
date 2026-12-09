// ============================================================
// Session-Planer (2026-12-09, nur Admin/Trainer): einzelne Trainingseinheiten (45–90 min) mit frei benannten Phasen planen,
// Varianten automatisch kürzen, als Word (.docx) oder PDF ausgeben.
// Speicher: tp_builder_store „sp_sessions“ ({ items:[Session] }) und „sp_library“ ({ items:[eigene Übungen] }).
// Übungsauswahl aus: Trainingsplanung (tp_builder_db_v2), Warm-Up-Bibliothek (localStorage mwb_library_v1 bzw. SP_WU_SEED),
// Correctives (crLoadLib), Conditioning-Methoden (CD_METHODS), eigene Übungen (sp_library) → „In Übungskatalog übernehmen“.
// Session = { id, title, target (min), start ("17:00"), date, group, focus, notes, parentId, phases:[{ id, name, note, items:[Item] }] }
// Item = { id, name, src, sets, reps, dur:{v,u}, rest:{v,u}, int, material, expl, opt (optional), min (Zeit fest, min) }
// ============================================================
const SP_PHASE_SUGGEST = ['Ankommen / Check-in', 'Warm-Up', 'Mobilisation', 'Aktivierung', 'Schnelligkeit / Power', 'Kraft', 'Technik', 'Spielform', 'Conditioning', 'Prävention', 'Cool-down', 'Feedback'];
const SP_TARGETS = [45, 60, 75, 90];
const SP_CHANGE = 30;   // Sekunden Wechselzeit je Übung (Aufbau, Erklärung)
let SP_LIB = null;      // Übungsliste aller Quellen (Cache je Seitenaufruf)

const spId = () => 's' + Date.now().toString(36) + Math.random().toString(36).slice(2, 6);
const spNum = v => { const n = parseFloat(String(v ?? '').replace(',', '.')); return isNaN(n) ? null : n; };
const spSec = (o) => { const n = spNum(o && o.v); if (n == null) return null; return o.u === 'min' ? n * 60 : n; };
const spFmtMin = s => s == null ? '–' : Math.round(s / 60) + ' min';
function spItemSec(it) {
  if (spNum(it.min) != null) return spNum(it.min) * 60;
  const sets = Math.max(1, spNum(it.sets) || 1);
  let work = spSec(it.dur);
  if (work == null) work = spNum(it.reps) ? spNum(it.reps) * 4 : 60;    // ≈ 4 s je Wiederholung, sonst 1 min
  const rest = spSec(it.rest) || 0;
  return sets * work + (sets - 1) * rest + SP_CHANGE;
}
const spPhaseSec = p => (p.items || []).reduce((a, it) => a + spItemSec(it), 0);
const spTotalSec = S => (S.phases || []).reduce((a, p) => a + spPhaseSec(p), 0);
function spDose(it) {
  const sets = spNum(it.sets), reps = String(it.reps ?? '').trim(), dur = spNum(it.dur && it.dur.v);
  let t = '';
  if (dur != null) t = (sets > 1 ? sets + ' × ' : '') + String(it.dur.v).trim() + ' ' + (it.dur.u === 'min' ? 'min' : 's');
  else if (reps) t = (sets > 1 ? sets + ' × ' : '') + reps + (/^[\d\s–-]+$/.test(reps) ? ' Wdh.' : '');
  else if (sets > 1) t = sets + ' Sätze';
  if (it.int) t += (t ? ' · ' : '') + it.int;
  return t;
}
const spRest = it => spNum(it.rest && it.rest.v) ? String(it.rest.v).trim() + ' ' + (it.rest.u === 'min' ? 'min' : 's') : '';
function spClock(start, sec) {
  const m = String(start || '').match(/^(\d{1,2}):(\d{2})$/); if (!m) return '';
  const t = +m[1] * 60 + +m[2] + Math.round(sec / 60);
  return String(Math.floor(t / 60) % 24).padStart(2, '0') + ':' + String(t % 60).padStart(2, '0');
}

// ---------- Speicher ----------
// BM-App: Supabase-Tabelle tp_builder_store (key, data). Sportschul-App (sb-shim): Server-Speicher tool_store, Tool „trainingsplan“
// (Werte als JSON-Text, Schlüssel müssen in TOOL_KEYS freigegeben sein).
const SP_SHIM = () => typeof sb.api === 'function' && typeof sb.storeSet === 'function';
async function spGetRaw(key) {
  if (SP_SHIM()) {
    const d = await sb.api('store_get', { tool: 'trainingsplan', prefix: key });
    if (!d.ok) throw new Error(d.error || 'Server nicht erreichbar');
    const v = d.data && d.data[key];
    return v ? JSON.parse(v.value) : null;
  }
  const r = await sb.from('tp_builder_store').select('data').eq('key', key).maybeSingle();
  if (r.error) throw r.error;
  return r.data ? r.data.data : null;
}
async function spPutRaw(key, data) {
  if (SP_SHIM()) {
    const d = await sb.storeSet('trainingsplan', { [key]: JSON.stringify(data) });
    if (!d.ok) throw new Error(d.error || 'Speichern fehlgeschlagen');
    return;
  }
  const { data: { user } } = await sb.auth.getUser();
  const r = await sb.from('tp_builder_store').upsert({ key, data, updated_at: new Date().toISOString(), updated_by: user && user.id });
  if (r.error) throw r.error;
}
async function spLoad(key) { const d = await spGetRaw(key); return d && Array.isArray(d.items) ? d.items : []; }
async function spWrite(key, items) { const prev = (await spGetRaw(key)) || {}; await spPutRaw(key, Object.assign({}, prev, { items })); }   // weitere Felder (z. B. seeded) bleiben erhalten
// frisch lesen, Eintrag ersetzen/einfügen bzw. entfernen, schreiben (andere Geräte überschreiben sich nicht gegenseitig)
async function spSaveSession(S) { const list = await spLoad('sp_sessions'); const i = list.findIndex(x => x.id === S.id); S.updated = new Date().toISOString(); if (i >= 0) list[i] = S; else list.unshift(S); await spWrite('sp_sessions', list); }
async function spDeleteSession(id) { const list = await spLoad('sp_sessions'); await spWrite('sp_sessions', list.filter(x => x.id !== id && x.parentId !== id)); }

// ---------- Übungsbibliothek aus allen Quellen ----------
async function spLoadLib() {
  if (SP_LIB) return SP_LIB;
  const out = [], seen = new Set();
  const add = (name, src, desc, material) => { const n = String(name || '').trim(); if (!n) return; const k = n.toLowerCase(); if (seen.has(k)) return; seen.add(k); out.push({ name: n, src, desc: desc || '', material: material || '' }); };
  try {   // eigene Übungen zuerst (Vorrang bei gleichem Namen)
    (await spLoad('sp_library')).forEach(x => add(x.name, 'Eigene', x.desc, x.material));
  } catch (e) {}
  try {
    const db = (await spGetRaw('tp_builder_db_v2')) || {};
    const CL = { mobility: 'Mobility', dynamic: 'Dynamic', power: 'Power', strength: 'Strength', accessory: 'Accessory', core: 'Core', conditioning: 'Conditioning' };
    Object.keys(CL).forEach(k => (Array.isArray(db[k]) ? db[k] : []).forEach(e => add(e.name, 'Trainingsplanung · ' + CL[k], e.desc)));
  } catch (e) {}
  let wu = null; try { wu = JSON.parse(localStorage.getItem('mwb_library_v1')); } catch (e) {}
  if (Array.isArray(wu) && wu.length) wu.forEach(x => add(x.name, 'Warm-Up · ' + (x.cat || ''), x.dosageDe || x.dosage || x.cueDe || '', x.equip));
  else if (typeof SP_WU_SEED !== 'undefined') SP_WU_SEED.forEach(x => add(x[0], 'Warm-Up · ' + x[2], x[1], x[3]));
  try { if (typeof crLoadLib === 'function') (await crLoadLib()).forEach(x => add(x.name, 'Correctives · ' + (x.type || ''), x.desc)); } catch (e) {}
  if (typeof CD_METHODS !== 'undefined') CD_METHODS.forEach(m => add(m.de, 'Conditioning-Methode', ''));
  SP_LIB = out;
  return out;
}

// ---------- Übersicht ----------
const SP_F = { q: '', target: '' };
async function renderSpHub(profile) {
  const T = 'Session-Planer';
  const back = { label: 'Trainingsplanung', go: () => renderTpHub(profile) };
  renderShell(profile, 'trainingsplan', T, `<p class="muted">Lade&hellip;</p>`, back);
  let list;
  try {
    list = await spLoad('sp_sessions');
    // Vorlagen (window.SP_SEED, z. B. Sportschule): je Vorlage einmalig übernehmen – gelöschte kommen nicht wieder
    if (typeof SP_SEED !== 'undefined' && Array.isArray(SP_SEED) && SP_SEED.length) {
      const raw = (await spGetRaw('sp_sessions')) || {}, seeded = Array.isArray(raw.seeded) ? raw.seeded : [];
      const add = SP_SEED.filter(x => !seeded.includes(x.id) && !list.some(y => y.id === x.id));
      if (add.length) {
        list = add.map(x => JSON.parse(JSON.stringify(x))).concat(list);
        await spPutRaw('sp_sessions', Object.assign({}, raw, { items: list, seeded: seeded.concat(add.map(x => x.id)) }));
        toast(add.length + ' Vorlage(n) übernommen: ' + add.map(x => x.title).join(', '));
      }
    }
  } catch (e) { renderShell(profile, 'trainingsplan', T, `<div class="card"><p class="error">Fehler: ${esc(e.message)}</p></div>`, back); return; }
  const mains = list.filter(s => !s.parentId || !list.some(x => x.id === s.parentId));
  const row = (s, child) => {
    const tot = spTotalSec(s), tgt = spNum(s.target);
    const cls = !tgt ? '' : (tot > tgt * 60 + 120 ? 'over' : (tot < tgt * 60 - 300 ? 'under' : 'ok'));
    return `<div class="sp-row${child ? ' child' : ''}" data-t="${esc(((s.title || '') + ' ' + (s.focus || '') + ' ' + (s.group || '')).toLowerCase())}" data-tg="${tgt || ''}">
      <div class="sp-row-main"><b>${child ? '&#8627; ' : ''}${esc(s.title || 'Ohne Titel')}</b>
        <span class="muted-inline">${[s.date ? new Date(s.date + 'T00:00:00').toLocaleDateString('de-DE') : '', s.group, s.focus, (s.phases || []).length + ' Phasen'].filter(Boolean).map(esc).join(' &middot; ')}</span></div>
      <span class="sp-time ${cls}">${spFmtMin(tot)}${tgt ? ' / ' + tgt + ' min' : ''}</span>
      <span class="sp-row-act">
        <button type="button" class="small-btn" data-open="${s.id}">&#9998; &Ouml;ffnen</button>
        <button type="button" class="secondary small-btn" data-docx="${s.id}">Word</button>
        <button type="button" class="secondary small-btn" data-pdf="${s.id}">PDF</button>
        <button type="button" class="secondary small-btn" data-copy="${s.id}" title="Kopie als neue Session">&#10697;</button>
        <button type="button" class="danger small-btn" data-del="${s.id}" title="L&ouml;schen">&#128465;</button>
      </span></div>`;
  };
  const content = `
    <div class="card sp-intro">
      <div class="ath-toolbar">
        <div><b>Sessions</b> <span class="muted-inline">Einheiten mit eigenen Phasen planen, Varianten 45&ndash;90 min ableiten, als Word/PDF ausgeben</span></div>
        <span class="spacer"></span>
        <button type="button" class="secondary" id="spOwnLib">&#128218; Eigene &Uuml;bungen</button>
        <button type="button" id="spNew">+ Neue Session</button>
      </div>
      <div class="sp-filter">
        <input type="search" id="spQ" placeholder="Suchen (Titel, Gruppe, Schwerpunkt) &hellip;" value="${esc(SP_F.q)}">
        <select id="spTg"><option value="">alle Dauern</option>${SP_TARGETS.map(t => `<option value="${t}"${String(SP_F.target) === String(t) ? ' selected' : ''}>${t} min</option>`).join('')}</select>
      </div>
    </div>
    <div class="card sp-list">${mains.length ? mains.map(s => row(s) + list.filter(x => x.parentId === s.id).map(c => row(c, true)).join('')).join('') : '<p class="muted">Noch keine Sessions. &bdquo;+ Neue Session&ldquo; anklicken.</p>'}</div>`;
  renderShell(profile, 'trainingsplan', T, content, back);
  const filt = () => {
    const q = SP_F.q.trim().toLowerCase(), tg = SP_F.target;
    appEl.querySelectorAll('.sp-row').forEach(r => { r.hidden = !((!q || r.dataset.t.includes(q)) && (!tg || r.dataset.tg === String(tg))); });
  };
  document.getElementById('spQ').oninput = e => { SP_F.q = e.target.value; filt(); };
  document.getElementById('spTg').onchange = e => { SP_F.target = e.target.value; filt(); };
  filt();
  document.getElementById('spNew').onclick = () => renderSpEditor(profile, null);
  document.getElementById('spOwnLib').onclick = () => spOwnLibDialog();
  const find = id => list.find(x => x.id === id);
  appEl.querySelectorAll('[data-open]').forEach(b => b.onclick = () => renderSpEditor(profile, b.dataset.open));
  appEl.querySelectorAll('[data-docx]').forEach(b => b.onclick = () => spExportDocx(find(b.dataset.docx)));
  appEl.querySelectorAll('[data-pdf]').forEach(b => b.onclick = () => spExportPdf(find(b.dataset.pdf)));
  appEl.querySelectorAll('[data-copy]').forEach(b => b.onclick = async () => {
    const c = JSON.parse(JSON.stringify(find(b.dataset.copy))); c.id = spId(); c.title = (c.title || '') + ' (Kopie)'; delete c.parentId;
    try { await spSaveSession(c); toast('Kopie angelegt.'); renderSpEditor(profile, c.id); } catch (e) { toast('Fehler: ' + e.message); }
  });
  appEl.querySelectorAll('[data-del]').forEach(b => b.onclick = async () => {
    const s = find(b.dataset.del), kids = list.filter(x => x.parentId === s.id).length;
    if (!confirm('Session „' + (s.title || '') + '“ löschen?' + (kids ? '\n\nDie ' + kids + ' Variante(n) werden mitgelöscht.' : ''))) return;
    try { await spDeleteSession(s.id); toast('Gelöscht.'); renderSpHub(profile); } catch (e) { toast('Fehler: ' + e.message); }
  });
}

// ---------- Editor ----------
async function renderSpEditor(profile, id) {
  const back = { label: 'Session-Planer', go: () => { if (!dirty || confirm('Ungespeicherte Änderungen verwerfen?')) renderSpHub(profile); }, guard: () => !dirty || confirm('Ungespeicherte Änderungen verwerfen?') };
  let dirty = false;
  renderShell(profile, 'trainingsplan', 'Session', `<p class="muted">Lade&hellip;</p>`, back);
  let list = [], lib = [];
  try { [list, lib] = await Promise.all([spLoad('sp_sessions'), spLoadLib()]); } catch (e) { renderShell(profile, 'trainingsplan', 'Session', `<div class="card"><p class="error">Fehler: ${esc(e.message)}</p></div>`, back); return; }
  const found = id && list.find(x => x.id === id);
  const S = found ? JSON.parse(JSON.stringify(found)) : { id: spId(), title: '', target: 60, start: '', date: '', group: '', focus: '', notes: '', phases: [{ id: spId(), name: 'Warm-Up', note: '', items: [] }] };
  const libBy = new Map(lib.map(x => [x.name.toLowerCase(), x]));
  const newItem = () => ({ id: spId(), name: '', src: '', sets: '', reps: '', dur: { v: '', u: 's' }, rest: { v: '', u: 's' }, int: '', material: '', expl: '', opt: false, min: '' });

  const itemRow = (p, it, i) => `
    <div class="sp-item${it.opt ? ' opt' : ''}" data-p="${p.id}" data-i="${it.id}">
      <div class="sp-item-top">
        <input type="text" class="sp-name" data-f="name" list="spLibDl" value="${esc(it.name)}" placeholder="&Uuml;bung (aus Bibliothek oder frei)">
        <span class="sp-src">${esc(it.src || '')}</span>
        <label class="sp-opt" title="Optional: f&auml;llt bei k&uuml;rzeren Varianten zuerst weg"><input type="checkbox" data-f="opt" ${it.opt ? 'checked' : ''}> optional</label>
        <span class="sp-isec" data-sec="${it.id}">${spFmtMin(spItemSec(it))}</span>
        <button type="button" class="ghost-btn" data-mv="-1" title="nach oben">&uarr;</button><button type="button" class="ghost-btn" data-mv="1" title="nach unten">&darr;</button>
        <button type="button" class="ghost-btn" data-rm="1" title="entfernen">&times;</button>
      </div>
      <div class="sp-item-grid">
        <label>S&auml;tze<input type="text" inputmode="numeric" data-f="sets" value="${esc(it.sets)}"></label>
        <label>Wdh.<input type="text" data-f="reps" value="${esc(it.reps)}" placeholder="z. B. 8 / 5 je Seite"></label>
        <label>Dauer<span class="sp-pair"><input type="text" inputmode="decimal" data-f="dur.v" value="${esc(it.dur.v)}"><select data-f="dur.u"><option value="s"${it.dur.u !== 'min' ? ' selected' : ''}>s</option><option value="min"${it.dur.u === 'min' ? ' selected' : ''}>min</option></select></span></label>
        <label>Pause<span class="sp-pair"><input type="text" inputmode="decimal" data-f="rest.v" value="${esc(it.rest.v)}"><select data-f="rest.u"><option value="s"${it.rest.u !== 'min' ? ' selected' : ''}>s</option><option value="min"${it.rest.u === 'min' ? ' selected' : ''}>min</option></select></span></label>
        <label>Intensit&auml;t / Last<input type="text" data-f="int" value="${esc(it.int)}" placeholder="z. B. RPE 7, 70 %, Zone 2"></label>
        <label>Material<input type="text" data-f="material" value="${esc(it.material)}" placeholder="z. B. KB, Mini-Band"></label>
        <label title="Feste Zeit statt Sch&auml;tzung">Zeit fest (min)<input type="text" inputmode="decimal" data-f="min" value="${esc(it.min)}" placeholder="auto"></label>
      </div>
      <textarea data-f="expl" rows="2" placeholder="Erkl&auml;rung / Coaching-Punkte / Organisation">${esc(it.expl)}</textarea>
    </div>`;
  const phaseCard = (p, pi) => {
    const sec = spPhaseSec(p), off = S.phases.slice(0, pi).reduce((a, x) => a + spPhaseSec(x), 0);
    const clock = S.start ? `${spClock(S.start, off)}&ndash;${spClock(S.start, off + sec)}` : '';
    return `<div class="card sp-phase" data-p="${p.id}">
      <div class="sp-phase-head">
        <span class="sp-pnum">${pi + 1}</span>
        <input type="text" class="sp-pname" data-pf="name" value="${esc(p.name)}" placeholder="Phase (z. B. Warm-Up)">
        <span class="sp-ptime" data-psec="${p.id}">${spFmtMin(sec)}${clock ? ' &middot; ' + clock : ''}</span>
        <button type="button" class="ghost-btn" data-pmv="-1" title="Phase nach oben">&uarr;</button><button type="button" class="ghost-btn" data-pmv="1" title="Phase nach unten">&darr;</button>
        <button type="button" class="ghost-btn" data-pdup="1" title="Phase kopieren">&#10697;</button>
        <button type="button" class="ghost-btn" data-prm="1" title="Phase entfernen">&times;</button>
      </div>
      <input type="text" class="sp-pnote" data-pf="note" value="${esc(p.note || '')}" placeholder="Ziel / Organisation der Phase (optional)">
      ${(p.items || []).map((it, i) => itemRow(p, it, i)).join('')}
      <button type="button" class="secondary small-btn" data-padd="1">+ &Uuml;bung</button>
    </div>`;
  };

  const draw = () => {
    const tot = spTotalSec(S), tgt = spNum(S.target);
    const mats = [...new Set(S.phases.flatMap(p => p.items.map(it => it.material)).flatMap(m => String(m || '').split(/[,;]/)).map(x => x.trim()).filter(Boolean))];
    const content = `
      <datalist id="spLibDl">${lib.map(x => `<option value="${esc(x.name)}">${esc(x.src)}</option>`).join('')}</datalist>
      <div class="card sp-head">
        <div class="sp-head-grid">
          <label class="wide">Titel<input type="text" id="spTitle" value="${esc(S.title)}" placeholder="z. B. Pre-Season Kraft & Speed"></label>
          <label>Ziel-Dauer<span class="sp-pair"><input type="text" inputmode="numeric" id="spTarget" value="${esc(S.target)}" list="spTgDl"><span class="muted-inline">min</span></span></label>
          <datalist id="spTgDl">${SP_TARGETS.map(t => `<option value="${t}">`).join('')}</datalist>
          <label>Beginn<input type="time" id="spStart" value="${esc(S.start)}"></label>
          <label>Datum<input type="date" id="spDate" value="${esc(S.date)}"></label>
          <label>Gruppe / Team<input type="text" id="spGroup" value="${esc(S.group)}"></label>
          <label>Schwerpunkt<input type="text" id="spFocus" value="${esc(S.focus)}" placeholder="z. B. Sprint, Unterk&ouml;rper"></label>
        </div>
        <div class="sp-timeline" id="spTimeline"></div>
        <div class="sp-sum" id="spSum"></div>
      </div>
      ${S.phases.map(phaseCard).join('')}
      <div class="card sp-addphase">
        <span class="muted-inline">Phase hinzuf&uuml;gen:</span>
        ${SP_PHASE_SUGGEST.map(n => `<button type="button" class="secondary small-btn" data-newp="${esc(n)}">${esc(n)}</button>`).join('')}
        <button type="button" class="small-btn" data-newp="">+ eigene Phase</button>
      </div>
      <div class="card">
        <label class="sp-notes">Notizen zur Session (Material, Organisation, Hinweise)<textarea id="spNotes" rows="3">${esc(S.notes || '')}</textarea></label>
        ${mats.length ? `<p class="hint" style="margin:8px 0 0;"><b>Material gesamt:</b> ${mats.map(esc).join(', ')}</p>` : ''}
      </div>
      <div class="sp-bar">
        <button type="button" id="spSave">&#128190; Speichern</button>
        <button type="button" class="secondary" id="spVar">&#9201;&#65039; Variante ableiten &hellip;</button>
        <button type="button" class="secondary" id="spDocx">Word</button>
        <button type="button" class="secondary" id="spPdf">PDF</button>
        <span class="muted-inline" id="spState"></span>
      </div>`;
    renderShell(profile, 'trainingsplan', S.title || 'Neue Session', content, back);
    refreshTimes();
    wire();
  };
  const refreshTimes = () => {
    const tot = spTotalSec(S), tgt = spNum(S.target);
    let off = 0;
    S.phases.forEach(p => {
      const sec = spPhaseSec(p), el = appEl.querySelector(`[data-psec="${p.id}"]`);
      if (el) el.innerHTML = spFmtMin(sec) + (S.start ? ' &middot; ' + spClock(S.start, off) + '&ndash;' + spClock(S.start, off + sec) : '');
      p.items.forEach(it => { const e = appEl.querySelector(`[data-sec="${it.id}"]`); if (e) e.textContent = spFmtMin(spItemSec(it)); });
      off += sec;
    });
    const tl = document.getElementById('spTimeline');
    if (tl) { const base = Math.max(tot, (tgt || 0) * 60, 1); tl.innerHTML = S.phases.map((p, i) => `<span class="sp-tl-seg c${i % 6}" style="width:${(spPhaseSec(p) / base * 100).toFixed(1)}%" title="${esc(p.name)} · ${spFmtMin(spPhaseSec(p))}">${esc(p.name)}</span>`).join('') + (tgt && tgt * 60 > tot ? `<span class="sp-tl-free" style="width:${((tgt * 60 - tot) / base * 100).toFixed(1)}%" title="noch frei"></span>` : ''); }
    const sm = document.getElementById('spSum');
    if (sm) {
      const diff = tgt ? Math.round(tot / 60 - tgt) : 0, optSec = S.phases.reduce((a, p) => a + p.items.filter(i => i.opt).reduce((b, i) => b + spItemSec(i), 0), 0);
      sm.innerHTML = `Geplant <b>&asymp; ${spFmtMin(tot)}</b>${tgt ? ` von ${tgt} min &middot; <span class="${diff > 2 ? 'sp-over' : diff < -5 ? 'sp-under' : 'sp-ok'}">${diff > 0 ? diff + ' min zu lang' : diff < 0 ? -diff + ' min frei' : 'passt'}</span>` : ''}${optSec ? ` &middot; davon optional ${spFmtMin(optSec)}` : ''}${S.start ? ` &middot; ${S.start}&ndash;${spClock(S.start, tot)} Uhr` : ''} <span class="muted-inline">(Sch&auml;tzung: Wdh. &asymp; 4 s, ${SP_CHANGE} s Wechsel je &Uuml;bung; &bdquo;Zeit fest&ldquo; &uuml;berschreibt)</span>`;
    }
  };
  const mark = () => { dirty = true; const st = document.getElementById('spState'); if (st) st.textContent = 'nicht gespeichert'; };
  const setPath = (o, k, v) => { const ks = k.split('.'); let t = o; ks.slice(0, -1).forEach(x => { t = t[x] = t[x] || {}; }); t[ks[ks.length - 1]] = v; };
  const wire = () => {
    const hd = { spTitle: 'title', spTarget: 'target', spStart: 'start', spDate: 'date', spGroup: 'group', spFocus: 'focus', spNotes: 'notes' };
    Object.keys(hd).forEach(k => { const el = document.getElementById(k); if (el) el.oninput = () => { S[hd[k]] = el.value; mark(); if (k === 'spTarget' || k === 'spStart') refreshTimes(); }; });
    appEl.querySelectorAll('.sp-phase').forEach(card => {
      const p = S.phases.find(x => x.id === card.dataset.p), pi = S.phases.indexOf(p);
      card.querySelectorAll('[data-pf]').forEach(el => el.oninput = () => { p[el.dataset.pf] = el.value; mark(); refreshTimes(); });
      card.querySelector('[data-padd]').onclick = () => { p.items.push(newItem()); mark(); draw(); const n = appEl.querySelectorAll(`.sp-phase[data-p="${p.id}"] .sp-name`); if (n.length) n[n.length - 1].focus(); };
      card.querySelector('[data-prm]').onclick = () => { if (p.items.length && !confirm('Phase „' + (p.name || '') + '“ mit ' + p.items.length + ' Übung(en) entfernen?')) return; S.phases.splice(pi, 1); mark(); draw(); };
      card.querySelector('[data-pdup]').onclick = () => { const c = JSON.parse(JSON.stringify(p)); c.id = spId(); c.items.forEach(i => i.id = spId()); S.phases.splice(pi + 1, 0, c); mark(); draw(); };
      card.querySelectorAll('[data-pmv]').forEach(b => b.onclick = () => { const j = pi + +b.dataset.pmv; if (j < 0 || j >= S.phases.length) return; S.phases.splice(j, 0, S.phases.splice(pi, 1)[0]); mark(); draw(); });
      card.querySelectorAll('.sp-item').forEach(row => {
        const it = p.items.find(x => x.id === row.dataset.i), ii = p.items.indexOf(it);
        row.querySelectorAll('[data-f]').forEach(el => {
          const f = el.dataset.f;
          const upd = () => {
            const v = el.type === 'checkbox' ? el.checked : el.value;
            setPath(it, f, v); mark();
            if (f === 'opt') row.classList.toggle('opt', !!v);
            if (f === 'name') {   // aus der Bibliothek: Quelle, Erklärung, Material übernehmen
              const hit = libBy.get(String(v).trim().toLowerCase());
              const dosage = hit && /^\s*\d/.test(hit.desc || '');   // Katalog-Text ist nur eine Dosierung („3-4x 6-8“) → als Hinweis, nicht als Erklärung
              it.src = hit ? hit.src + (dosage ? ' · ' + hit.desc : '') : (String(v).trim() ? 'eigene Übung' : '');
              row.querySelector('.sp-src').textContent = it.src;
              row.querySelector('.sp-src').title = it.src;
              if (hit && el.__last !== v) {
                const ex = row.querySelector('[data-f="expl"]'); if (hit.desc && !dosage && !it.expl) { it.expl = hit.desc; ex.value = hit.desc; }
                const ma = row.querySelector('[data-f="material"]'); if (hit.material && !it.material) { it.material = hit.material; ma.value = hit.material; }
              }
              el.__last = v;
            }
            refreshTimes();
          };
          el.oninput = upd; el.onchange = upd;
        });
        row.querySelector('[data-rm]').onclick = () => { p.items.splice(ii, 1); mark(); draw(); };
        row.querySelectorAll('[data-mv]').forEach(b => b.onclick = () => { const j = ii + +b.dataset.mv; if (j < 0 || j >= p.items.length) return; p.items.splice(j, 0, p.items.splice(ii, 1)[0]); mark(); draw(); });
      });
    });
    appEl.querySelectorAll('[data-newp]').forEach(b => b.onclick = () => { S.phases.push({ id: spId(), name: b.dataset.newp, note: '', items: [newItem()] }); mark(); draw(); });
    document.getElementById('spSave').onclick = save;
    document.getElementById('spVar').onclick = () => spVariantDialog(S, async (v) => { if (dirty) await save(); try { await spSaveSession(v); dirty = false; toast('Variante „' + v.title + '“ angelegt.'); renderSpEditor(profile, v.id); } catch (e) { toast('Fehler: ' + e.message); } });
    document.getElementById('spDocx').onclick = () => spExportDocx(S);
    document.getElementById('spPdf').onclick = () => spExportPdf(S);
  };
  const save = async () => {
    if (!String(S.title || '').trim()) { toast('Bitte einen Titel eingeben.'); document.getElementById('spTitle').focus(); return; }
    S.phases.forEach(p => { p.items = p.items.filter(it => String(it.name || '').trim() || String(it.expl || '').trim()); });
    try {
      await spSaveSession(S);
      // neue, unbekannte Übungen in „Eigene Übungen“ merken (für die Auswahl und die Übernahme in den Übungskatalog)
      const own = await spLoad('sp_library'), have = new Set(own.map(x => x.name.toLowerCase())); let n = 0;
      S.phases.forEach(p => p.items.forEach(it => { const k = String(it.name || '').trim().toLowerCase(); if (k && !libBy.has(k) && !have.has(k)) { own.push({ name: it.name.trim(), desc: it.expl || '', material: it.material || '', added: new Date().toISOString().slice(0, 10) }); have.add(k); n++; } }));
      if (n) { await spWrite('sp_library', own); SP_LIB = null; }
      dirty = false; toast('Gespeichert.' + (n ? ' ' + n + ' neue Übung(en) unter „Eigene Übungen“.' : ''));
      const st = document.getElementById('spState'); if (st) st.textContent = 'gespeichert';
      draw();
    } catch (e) { toast('Fehler: ' + e.message); }
  };
  draw();
}

// ---------- Variante ableiten ----------
function spMakeVariant(S, targetMin) {
  const V = JSON.parse(JSON.stringify(S));
  V.id = spId(); V.parentId = S.parentId || S.id; V.target = targetMin;
  V.title = String(S.title || '').replace(/\s*[–-]\s*\d+\s*min$/, '') + ' – ' + targetMin + ' min';
  V.phases.forEach(p => p.items.forEach(it => it.id = spId()));
  const goal = targetMin * 60, log = [];
  // 1) optionale Übungen von hinten nach vorne entfernen
  for (let pi = V.phases.length - 1; pi >= 0 && spTotalSec(V) > goal; pi--) {
    const p = V.phases[pi];
    for (let i = p.items.length - 1; i >= 0 && spTotalSec(V) > goal; i--) if (p.items[i].opt) { log.push('entfernt: ' + p.items[i].name); p.items.splice(i, 1); }
  }
  // 2) Sätze, feste Zeiten und Dauern anteilig kürzen
  const before2 = spTotalSec(V);
  for (let k = 0; k < 6 && spTotalSec(V) > goal; k++) {
    const f = goal / spTotalSec(V);
    V.phases.forEach(p => p.items.forEach(it => {
      if (spNum(it.min) != null) { it.min = Math.max(1, Math.round(spNum(it.min) * f)); return; }
      const s = spNum(it.sets);
      if (s > 1) { const ns = Math.max(1, Math.round(s * f)); if (ns < s) { it.sets = ns; } }
      else if (spNum(it.dur && it.dur.v) && it.dur.u === 'min') it.dur.v = Math.max(1, Math.round(spNum(it.dur.v) * f));
      else if (spNum(it.dur && it.dur.v) && spNum(it.dur.v) > 30) it.dur.v = Math.max(15, Math.round(spNum(it.dur.v) * f / 5) * 5);
    }));
  }
  if (spTotalSec(V) < before2) log.push('Sätze/Zeiten angepasst');
  return { V, log };
}
function spVariantDialog(S, onCreate) {
  const tot = spTotalSec(S);
  const host = document.createElement('div');
  host.innerHTML = `<div class="modal-scrim"><div class="modal">
    <h2>Variante ableiten</h2>
    <p class="hint" style="margin-top:0;">Aktuell &asymp; ${spFmtMin(tot)}. Die Kopie wird auf die gew&auml;hlte Dauer gek&uuml;rzt: zuerst fallen <b>optionale</b> &Uuml;bungen weg (von hinten), dann werden S&auml;tze und Zeiten anteilig verringert. Danach kannst du sie von Hand anpassen.</p>
    <div class="sp-var-btns">${SP_TARGETS.map(t => `<button type="button" class="${t * 60 < tot ? '' : 'secondary'}" data-t="${t}">${t} min</button>`).join('')}
      <label>eigene <input type="text" inputmode="numeric" id="spVarOwn" style="width:4em"> min</label></div>
    <div id="spVarPrev" class="hint"></div>
    <div class="modal-actions"><span class="spacer"></span><button type="button" class="secondary" id="spVarX">Abbrechen</button><button type="button" id="spVarGo" disabled>Variante anlegen</button></div>
  </div></div>`;
  document.body.appendChild(host);
  let pick = null;
  const prev = (t) => {
    pick = spNum(t); const go = host.querySelector('#spVarGo');
    if (!pick || pick < 10) { go.disabled = true; host.querySelector('#spVarPrev').textContent = ''; return; }
    const { V, log } = spMakeVariant(S, pick);
    host.querySelector('#spVarPrev').innerHTML = `Ergebnis &asymp; <b>${spFmtMin(spTotalSec(V))}</b>${log.length ? ' &middot; ' + log.map(esc).join(', ') : ''}${pick * 60 > tot ? ' &middot; l&auml;nger als das Original: Kopie unver&auml;ndert, bitte erg&auml;nzen' : ''}`;
    go.disabled = false;
  };
  host.querySelectorAll('[data-t]').forEach(b => b.onclick = () => { host.querySelectorAll('[data-t]').forEach(x => x.classList.toggle('on', x === b)); host.querySelector('#spVarOwn').value = ''; prev(b.dataset.t); });
  host.querySelector('#spVarOwn').oninput = e => { host.querySelectorAll('[data-t]').forEach(x => x.classList.remove('on')); prev(e.target.value); };
  host.querySelector('#spVarX').onclick = () => host.remove();
  host.querySelector('#spVarGo').onclick = () => { const { V } = spMakeVariant(S, pick); host.remove(); onCreate(V); };
}

// ---------- Eigene Übungen → Übungskatalog ----------
async function spOwnLibDialog() {
  let own = [];
  try { own = await spLoad('sp_library'); } catch (e) { toast('Fehler: ' + e.message); return; }
  const CATS = [['', '– nicht übernehmen –'], ['mobility', 'Mobility'], ['dynamic', 'Dynamic'], ['power', 'Power'], ['strength', 'Strength'], ['accessory', 'Accessory'], ['core', 'Core'], ['conditioning', 'Conditioning']];
  const host = document.createElement('div');
  host.innerHTML = `<div class="modal-scrim"><div class="modal" style="max-width:760px;">
    <h2>Eigene &Uuml;bungen</h2>
    <p class="hint" style="margin-top:0;">&Uuml;bungen, die im Session-Planer neu eingetragen wurden. Mit Kategorie werden sie in den <b>&Uuml;bungskatalog der Trainingsplanung</b> &uuml;bernommen (mit Erkl&auml;rung als Beschreibung) und stehen dann auch dort zur Auswahl.</p>
    ${own.length ? `<div class="sp-own">${own.map((x, i) => `<div class="sp-own-row"><div><b>${esc(x.name)}</b>${x.desc ? `<div class="muted-inline">${esc(x.desc).slice(0, 140)}</div>` : ''}</div>
      <select data-i="${i}">${CATS.map(c => `<option value="${c[0]}">${c[1]}</option>`).join('')}</select>
      <button type="button" class="ghost-btn" data-del="${i}" title="aus „Eigene Übungen“ entfernen">&times;</button></div>`).join('')}</div>` : '<p class="muted">Noch keine eigenen &Uuml;bungen.</p>'}
    <div class="modal-actions"><span class="spacer"></span><button type="button" class="secondary" id="spOwnX">Schlie&szlig;en</button>${own.length ? '<button type="button" id="spOwnGo">In Katalog &uuml;bernehmen</button>' : ''}</div>
  </div></div>`;
  document.body.appendChild(host);
  host.querySelector('#spOwnX').onclick = () => host.remove();
  host.querySelectorAll('[data-del]').forEach(b => b.onclick = async () => { own.splice(+b.dataset.del, 1); try { await spWrite('sp_library', own); SP_LIB = null; host.remove(); spOwnLibDialog(); } catch (e) { toast('Fehler: ' + e.message); } });
  const go = host.querySelector('#spOwnGo');
  if (go) go.onclick = async () => {
    const pick = [...host.querySelectorAll('select[data-i]')].filter(s => s.value).map(s => ({ x: own[+s.dataset.i], cat: s.value }));
    if (!pick.length) { toast('Bitte bei mindestens einer Übung eine Kategorie wählen.'); return; }
    try {
      const db = await spGetRaw('tp_builder_db_v2');
      if (!db) throw new Error('Übungskatalog nicht lesbar');
      let n = 0;
      pick.forEach(({ x, cat }) => { if (!Array.isArray(db[cat])) db[cat] = []; if (db[cat].some(e => e.name.toLowerCase() === x.name.toLowerCase())) return; const e = { name: x.name, desc: x.desc || '' }; if (cat === 'strength') e.pattern = null; db[cat].push(e); n++; });
      await spPutRaw('tp_builder_db_v2', db);
      const rest = own.filter(x => !pick.some(p => p.x === x)); await spWrite('sp_library', rest); SP_LIB = null;
      host.remove(); toast(n + ' Übung(en) in den Übungskatalog übernommen.');
    } catch (e) { toast('Fehler: ' + e.message); }
  };
}

// ---------- Ausgabe: Word (.docx) ----------
function spZip(files) {
  const T = spZip.t || (spZip.t = (() => { const t = []; for (let n = 0; n < 256; n++) { let c = n; for (let k = 0; k < 8; k++) c = c & 1 ? 0xEDB88320 ^ (c >>> 1) : c >>> 1; t[n] = c >>> 0; } return t; })());
  const crc = d => { let c = 0xFFFFFFFF; for (let i = 0; i < d.length; i++) c = T[(c ^ d[i]) & 255] ^ (c >>> 8); return (c ^ 0xFFFFFFFF) >>> 0; };
  const enc = new TextEncoder(), parts = [], central = []; let off = 0;
  const u16 = v => [v & 255, (v >>> 8) & 255], u32 = v => [v & 255, (v >>> 8) & 255, (v >>> 16) & 255, (v >>> 24) & 255];
  files.forEach(f => {
    const name = enc.encode(f.name), data = typeof f.data === 'string' ? enc.encode(f.data) : f.data, c = crc(data);
    const common = [].concat(u16(20), u16(0x0800), u16(0), u16(0), u16(0x21), u32(c), u32(data.length), u32(data.length), u16(name.length), u16(0));
    const local = new Uint8Array([].concat(u32(0x04034b50), common));
    parts.push(local, name, data);
    central.push(new Uint8Array([].concat(u32(0x02014b50), u16(20), common, u16(0), u16(0), u16(0), u32(0), u32(off))), name);
    off += local.length + name.length + data.length;
  });
  const cdSize = central.reduce((a, x) => a + x.length, 0);
  const end = new Uint8Array([].concat(u32(0x06054b50), u16(0), u16(0), u16(files.length), u16(files.length), u32(cdSize), u32(off), u16(0)));
  return new Blob(parts.concat(central, [end]), { type: 'application/vnd.openxmlformats-officedocument.wordprocessingml.document' });
}
const SPX = {
  x: t => String(t == null ? '' : t).replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;'),
  run: r => `<w:r><w:rPr><w:rFonts w:ascii='Calibri' w:hAnsi='Calibri' w:cs='Calibri'/>${r.b ? '<w:b/>' : ''}${r.i ? '<w:i/>' : ''}${r.color ? `<w:color w:val='${r.color}'/>` : ''}<w:sz w:val='${r.sz || 18}'/></w:rPr>` +
    String(r.t == null ? '' : r.t).split('\n').map((l, i) => (i ? '<w:br/>' : '') + `<w:t xml:space='preserve'>${SPX.x(l)}</w:t>`).join('') + '</w:r>',
  p: (runs, o = {}) => `<w:p><w:pPr><w:spacing w:before='${o.before || 0}' w:after='${o.after || 0}'/>${o.align ? `<w:jc w:val='${o.align}'/>` : ''}${o.fill ? `<w:shd w:val='clear' w:color='auto' w:fill='${o.fill}'/>` : ''}</w:pPr>${runs.map(SPX.run).join('')}</w:p>`,
  tc: c => `<w:tc><w:tcPr><w:tcW w:w='${c.w}' w:type='dxa'/>${c.span > 1 ? `<w:gridSpan w:val='${c.span}'/>` : ''}${c.fill ? `<w:shd w:val='clear' w:color='auto' w:fill='${c.fill}'/>` : ''}<w:vAlign w:val='${c.va || 'top'}'/></w:tcPr>${(c.paras || [c.runs || []]).map(r => SPX.p(r, { align: c.align })).join('')}</w:tc>`,
  tr: (cells, head) => `<w:tr>${head ? "<w:trPr><w:tblHeader/><w:cantSplit/></w:trPr>" : "<w:trPr><w:cantSplit/></w:trPr>"}${cells.map(SPX.tc).join('')}</w:tr>`,
  tbl: (grid, rows, border) => `<w:tbl><w:tblPr><w:tblW w:w='${grid.reduce((a, x) => a + x, 0)}' w:type='dxa'/><w:tblBorders>${['top', 'left', 'bottom', 'right', 'insideH', 'insideV'].map(n => `<w:${n} w:val='${border === 'none' ? 'nil' : 'single'}' w:sz='4' w:space='0' w:color='${border || 'C9D3DC'}'/>`).join('')}</w:tblBorders><w:tblLayout w:type='fixed'/><w:tblCellMar><w:top w:w='90' w:type='dxa'/><w:left w:w='110' w:type='dxa'/><w:bottom w:w='90' w:type='dxa'/><w:right w:w='110' w:type='dxa'/></w:tblCellMar></w:tblPr><w:tblGrid>${grid.map(w => `<w:gridCol w:w='${w}'/>`).join('')}</w:tblGrid>${rows.join('')}</w:tbl>`
};
// Layout der Ausgabe: BM-Standard; die Sportschul-App setzt window.SP_LAYOUT (Logo, Farben wie im Sportschul-Trainingsplan)
const SP_LAY = () => Object.assign({ name: 'Balance Movement', logo: LOGO_SRC, logoW: 1440000, logoH: 567000, title: '00113D', bar: 'A1D7FF', barText: '00113D', head: 'EAF5FF', headText: '00113D', line: 'C9D3DC' }, window.SP_LAYOUT || {});
async function spLogoB64() {
  try { const r = await fetch(SP_LAY().logo); const b = new Uint8Array(await r.arrayBuffer()); return { bytes: b }; } catch (e) { return null; }
}
async function spExportDocx(S) {
  if (!S) return;
  const LY = SP_LAY(), W = 10772, grid = [2700, 2050, 900, 4122, 1000], NAVY = LY.title, BLUE = LY.bar, PALE = LY.head;
  const logo = await spLogoB64();
  const tot = spTotalSec(S), tgt = spNum(S.target);
  const meta = [S.date ? new Date(S.date + 'T00:00:00').toLocaleDateString('de-DE') : '', S.start ? S.start + '–' + spClock(S.start, tot) + ' Uhr' : '', S.group, S.focus, 'geplant ≈ ' + Math.round(tot / 60) + ' min' + (tgt ? ' (Ziel ' + tgt + ' min)' : '')].filter(Boolean).join('  ·  ');
  const logoRun = logo ? `<w:r><w:drawing><wp:inline distT='0' distB='0' distL='0' distR='0'><wp:extent cx='${LY.logoW}' cy='${LY.logoH}'/><wp:docPr id='1' name='Logo'/><a:graphic><a:graphicData uri='http://schemas.openxmlformats.org/drawingml/2006/picture'><pic:pic><pic:nvPicPr><pic:cNvPr id='1' name='logo.png'/><pic:cNvPicPr/></pic:nvPicPr><pic:blipFill><a:blip r:embed='rIdLogo'/><a:stretch><a:fillRect/></a:stretch></pic:blipFill><pic:spPr><a:xfrm><a:off x='0' y='0'/><a:ext cx='${LY.logoW}' cy='${LY.logoH}'/></a:xfrm><a:prstGeom prst='rect'><a:avLst/></a:prstGeom></pic:spPr></pic:pic></a:graphicData></a:graphic></wp:inline></w:drawing></w:r>` : '';
  // Inhalt mit Maßstab k aufbauen und Höhe schätzen; k so wählen, dass alles auf eine A4-Seite passt (keine Nummerierungen)
  const build = (k) => {
    const Z = n => Math.max(10, Math.round(n * k));                        // Schriftgröße in halben Punkten
    const PAD = Math.max(12, Math.round(90 * k)), SIDE = Math.max(40, Math.round(110 * k));
    const lineTw = sz => Math.round(sz / 2 * 20 * 1.22) + 8;                     // Zeilenhöhe (twips)
    const linesOf = (t, wTw, sz) => String(t || '').split('\n').reduce((a, l) => a + Math.max(1, Math.ceil(l.length * (sz / 2) * 11.5 / Math.max(200, wTw - 2 * SIDE))), 0);
    let H = 0;
    const rowH = cells => 2 * PAD + Math.max(...cells.map(c => (c.paras || []).reduce((a, runs) => a + (runs.length ? Math.max(...runs.map(r => linesOf(r.t, c.w, r.sz || 18) * lineTw(r.sz || 18))) : lineTw(18)), 0)));
    const tbl = (grid, rows, border) => SPX.tbl(grid, rows.map(r => SPX.tr(r.cells, r.head)), border).replace(/<w:tblCellMar>.*?<\/w:tblCellMar>/, `<w:tblCellMar><w:top w:w='${PAD}' w:type='dxa'/><w:left w:w='${SIDE}' w:type='dxa'/><w:bottom w:w='${PAD}' w:type='dxa'/><w:right w:w='${SIDE}' w:type='dxa'/></w:tblCellMar>`);
    const add = (rows) => { rows.forEach(r => { H += rowH(r.cells); }); };
    const gap = tw => { H += tw; return SPX.p([], { after: tw }); };
    // Kopf: Logo | Titel + Eckdaten
    const logoH = Math.round(LY.logoH / 635 * Math.min(1, 0.6 + 0.4 * k)), logoW = Math.round(LY.logoW / 635 * Math.min(1, 0.6 + 0.4 * k));
    const headCells = [{ w: 2600, va: 'center', paras: [[]] }, { w: W - 2600, va: 'center', paras: [[{ t: S.title || 'Session', b: true, sz: Z(44), color: NAVY }], [{ t: meta, sz: Z(21), color: '444444' }]] }];
    let body = SPX.tbl([2600, W - 2600], [SPX.tr(headCells)], 'none').replace("<w:p><w:pPr><w:spacing w:before='0' w:after='0'/></w:pPr></w:p>", `<w:p><w:pPr><w:spacing w:before='0' w:after='0'/></w:pPr>${logoRun.replace(/cx='\d+' cy='\d+'/g, `cx='${logoW * 635}' cy='${logoH * 635}'`)}</w:p>`);
    H += Math.max(logoH, rowH(headCells));
    body += gap(Math.round(160 * k));
    // Zeitplan
    {
      const g = [6772, 1600, 2400], rows = [{ head: true, cells: ['Phase', 'Dauer', S.start ? 'Uhrzeit' : ''].map((t, i) => ({ w: g[i], fill: BLUE, paras: [[{ t, b: true, sz: Z(20), color: LY.barText }]] })) }];
      let o = 0;
      S.phases.forEach(p => { const sec = spPhaseSec(p);
        rows.push({ cells: [{ w: g[0], paras: [[{ t: p.name || 'Phase', b: true, sz: Z(21) }].concat(p.items.length ? [{ t: '   (' + p.items.length + ' Übung' + (p.items.length === 1 ? '' : 'en') + ')', sz: Z(18), color: '666666' }] : [])] },
          { w: g[1], paras: [[{ t: '≈ ' + Math.round(sec / 60) + ' min', sz: Z(21) }]] }, { w: g[2], paras: [[{ t: S.start ? spClock(S.start, o) + '–' + spClock(S.start, o + sec) : '', sz: Z(21) }]] }] });
        o += sec; });
      rows.push({ cells: [{ w: g[0], fill: PALE, paras: [[{ t: 'Gesamt', b: true, sz: Z(21), color: NAVY }]] }, { w: g[1], fill: PALE, paras: [[{ t: '≈ ' + Math.round(tot / 60) + ' min', b: true, sz: Z(21), color: NAVY }]] }, { w: g[2], fill: PALE, paras: [[{ t: S.start ? S.start + '–' + spClock(S.start, tot) : (tgt ? 'Ziel ' + tgt + ' min' : ''), b: true, sz: Z(21), color: NAVY }]] }] });
      add(rows); body += tbl(g, rows, LY.line) + gap(Math.round(240 * k));
    }
    // Phasen
    let off = 0;
    S.phases.forEach(p => {
      const sec = spPhaseSec(p);
      const when = `≈ ${Math.round(sec / 60)} min${S.start ? '   ·   ' + spClock(S.start, off) + '–' + spClock(S.start, off + sec) : ''}`;
      off += sec;
      const hasRest = p.items.some(it => spRest(it)), hasMat = p.items.some(it => String(it.material || '').trim());
      const cols = [{ k: 'name', t: 'Übung', w: 2900 }, { k: 'dose', t: 'Dosierung / Intensität', w: 2300 }].concat(hasRest ? [{ k: 'rest', t: 'Pause', w: 1000 }] : [], [{ k: 'expl', t: 'Erklärung / Coaching', w: 0 }], hasMat ? [{ k: 'mat', t: 'Material', w: 1400 }] : []);
      cols.find(c => c.k === 'expl').w = W - cols.reduce((a, c) => a + c.w, 0);
      const rows = [{ cells: [{ w: W, span: cols.length, fill: BLUE, paras: [[{ t: p.name || 'Phase', b: true, sz: Z(28), color: LY.barText }, { t: '      ' + when, sz: Z(22), color: LY.barText }]].concat(p.note ? [[{ t: p.note, i: true, sz: Z(20), color: LY.barText }]] : []) }] }];
      rows.push({ head: true, cells: cols.map(c => ({ w: c.w, fill: PALE, paras: [[{ t: c.t, b: true, sz: Z(18), color: LY.headText }]] })) });
      p.items.forEach(it => rows.push({ cells: cols.map(c => {
        if (c.k === 'name') return { w: c.w, paras: [[{ t: it.name || '', b: true, sz: Z(22) }]].concat(it.opt ? [[{ t: 'optional', i: true, sz: Z(17), color: '888888' }]] : []) };
        if (c.k === 'dose') return { w: c.w, paras: [[{ t: spDose(it), sz: Z(21) }]] };
        if (c.k === 'rest') return { w: c.w, paras: [[{ t: spRest(it), sz: Z(21) }]] };
        if (c.k === 'mat') return { w: c.w, paras: [[{ t: it.material || '', sz: Z(19) }]] };
        return { w: c.w, paras: [[{ t: it.expl || '', sz: Z(20), color: '222222' }]] };
      }) }));
      add(rows); body += tbl(cols.map(c => c.w), rows, LY.line) + gap(Math.round(240 * k));
    });
    const mats = [...new Set(S.phases.flatMap(p => p.items.map(it => it.material)).flatMap(m => String(m || '').split(/[,;]/)).map(x => x.trim()).filter(Boolean))];
    const box = (label, text) => { const rows = [{ cells: [{ w: W, fill: PALE, paras: [[{ t: label, b: true, sz: Z(22), color: NAVY }], [{ t: text, sz: Z(21) }]] }] }]; add(rows); return tbl([W], rows, LY.line) + gap(Math.round(140 * k)); };
    if (mats.length) body += box('Material', mats.join('  ·  '));
    if (S.notes) body += box('Notizen', S.notes);
    return { body, H };
  };
  const PAGE = 16838 - 2 * 567 - 300;   // nutzbare Höhe A4 (twips) mit kleiner Reserve
  const CAL = 1.02;   // Word braucht je Tabellenzeile mehr Platz als die reine Textschätzung (an Word-Ausgaben kalibriert)
  let res = build(1), kk = 1;
  for (let k = 0.95; res.H * CAL > PAGE && k >= 0.35; k -= 0.05) { res = build(k); kk = k; }
  window.__spFit = { k: kk, H: Math.round(res.H * CAL), PAGE };
  let body = res.body;
  const ns = "xmlns:w='http://schemas.openxmlformats.org/wordprocessingml/2006/main' xmlns:r='http://schemas.openxmlformats.org/officeDocument/2006/relationships' xmlns:wp='http://schemas.openxmlformats.org/drawingml/2006/wordprocessingDrawing' xmlns:a='http://schemas.openxmlformats.org/drawingml/2006/main' xmlns:pic='http://schemas.openxmlformats.org/drawingml/2006/picture'";
  const doc = `<?xml version='1.0' encoding='UTF-8' standalone='yes'?><w:document ${ns}><w:body>${body}<w:sectPr><w:pgSz w:w='11906' w:h='16838'/><w:pgMar w:top='567' w:right='567' w:bottom='567' w:left='567' w:header='0' w:footer='0' w:gutter='0'/></w:sectPr></w:body></w:document>`;
  const styles = "<?xml version='1.0' encoding='UTF-8' standalone='yes'?><w:styles xmlns:w='http://schemas.openxmlformats.org/wordprocessingml/2006/main'><w:docDefaults><w:rPrDefault><w:rPr><w:rFonts w:ascii='Calibri' w:hAnsi='Calibri' w:cs='Calibri'/><w:sz w:val='18'/><w:lang w:val='de-DE'/></w:rPr></w:rPrDefault><w:pPrDefault><w:pPr><w:spacing w:after='0' w:line='240' w:lineRule='auto'/></w:pPr></w:pPrDefault></w:docDefaults></w:styles>";
  const files = [
    { name: '[Content_Types].xml', data: "<?xml version='1.0' encoding='UTF-8' standalone='yes'?><Types xmlns='http://schemas.openxmlformats.org/package/2006/content-types'><Default Extension='rels' ContentType='application/vnd.openxmlformats-package.relationships+xml'/><Default Extension='xml' ContentType='application/xml'/><Default Extension='png' ContentType='image/png'/><Override PartName='/word/document.xml' ContentType='application/vnd.openxmlformats-officedocument.wordprocessingml.document.main+xml'/><Override PartName='/word/styles.xml' ContentType='application/vnd.openxmlformats-officedocument.wordprocessingml.styles+xml'/></Types>" },
    { name: '_rels/.rels', data: "<?xml version='1.0' encoding='UTF-8' standalone='yes'?><Relationships xmlns='http://schemas.openxmlformats.org/package/2006/relationships'><Relationship Id='rId1' Type='http://schemas.openxmlformats.org/officeDocument/2006/relationships/officeDocument' Target='word/document.xml'/></Relationships>" },
    { name: 'word/_rels/document.xml.rels', data: "<?xml version='1.0' encoding='UTF-8' standalone='yes'?><Relationships xmlns='http://schemas.openxmlformats.org/package/2006/relationships'><Relationship Id='rIdStyles' Type='http://schemas.openxmlformats.org/officeDocument/2006/relationships/styles' Target='styles.xml'/>" + (logo ? "<Relationship Id='rIdLogo' Type='http://schemas.openxmlformats.org/officeDocument/2006/relationships/image' Target='media/logo.png'/>" : '') + "</Relationships>" },
    { name: 'word/document.xml', data: doc },
    { name: 'word/styles.xml', data: styles }
  ];
  if (logo) files.push({ name: 'word/media/logo.png', data: logo.bytes });
  const a = document.createElement('a');
  a.href = URL.createObjectURL(spZip(files));
  a.download = 'Session_' + String(S.title || 'Training').replace(/[^\wäöüÄÖÜß-]+/g, '_').slice(0, 60) + '.docx';
  document.body.appendChild(a); a.click(); a.remove();
}

// ---------- Ausgabe: PDF (Druckansicht) ----------
function spExportPdf(S) {
  if (!S) return;
  const tot = spTotalSec(S), tgt = spNum(S.target);
  let off = 0;
  const phases = S.phases.map((p, pi) => {
    const sec = spPhaseSec(p), clock = S.start ? ' · ' + spClock(S.start, off) + '–' + spClock(S.start, off + sec) : ''; off += sec;
    return `<section><h2><span>${esc(p.name || 'Phase')}</span><span class="t">≈ ${Math.round(sec / 60)} min${clock}</span></h2>${p.note ? `<p class="pn">${esc(p.note)}</p>` : ''}
      <table><thead><tr><th style="width:24%">Übung</th><th style="width:19%">Dosierung / Intensität</th><th style="width:8%">Pause</th><th>Erklärung / Coaching</th><th style="width:10%">Material</th></tr></thead><tbody>
      ${p.items.map(it => `<tr><td><b>${esc(it.name)}</b>${it.opt ? ' <i>(optional)</i>' : ''}</td><td>${esc(spDose(it))}</td><td>${esc(spRest(it))}</td><td class="ex">${esc(it.expl || '')}</td><td>${esc(it.material || '')}</td></tr>`).join('')}
      </tbody></table></section>`;
  }).join('');
  const mats = [...new Set(S.phases.flatMap(p => p.items.map(it => it.material)).flatMap(m => String(m || '').split(/[,;]/)).map(x => x.trim()).filter(Boolean))];
  const meta = [S.date ? new Date(S.date + 'T00:00:00').toLocaleDateString('de-DE') : '', S.start ? S.start + '–' + spClock(S.start, tot) + ' Uhr' : '', S.group, S.focus, 'geplant ≈ ' + Math.round(tot / 60) + ' min' + (tgt ? ' (Ziel ' + tgt + ' min)' : '')].filter(Boolean).map(esc).join(' · ');
  const LY = SP_LAY(), c = h => '#' + h;
  const w = window.open('', '_blank');
  if (!w) { toast('Bitte Pop-ups für diese Seite erlauben.'); return; }
  w.document.write(`<!doctype html><html lang="de"><head><meta charset="utf-8"><title>${esc(S.title || 'Session')}</title><style>
    @page{ size:A4; margin:12mm; } body{ font-family:-apple-system,"Helvetica Neue",Arial,sans-serif; color:#1d2730; font-size:11px; margin:0; }
    header{ display:flex; gap:16px; align-items:center; border-bottom:3px solid ${c(LY.bar)}; padding-bottom:8px; margin-bottom:10px; } header img{ height:${LY.pdfLogoH || 44}px; }
    h1{ font-size:20px; margin:0; color:${c(LY.title)}; } .meta{ color:#555; margin-top:2px; }
    section{ margin-bottom:10px; } h2{ display:flex; justify-content:space-between; background:${c(LY.bar)}; color:${c(LY.barText)}; font-size:13px; margin:0; padding:5px 8px; border-radius:4px 4px 0 0; -webkit-print-color-adjust:exact; print-color-adjust:exact; } h2 .t{ font-weight:600; }
    .pn{ margin:0; padding:3px 8px; background:${c(LY.head)}; font-style:italic; -webkit-print-color-adjust:exact; print-color-adjust:exact; }
    table{ width:100%; border-collapse:collapse; } th{ background:${c(LY.head)}; color:${c(LY.headText)}; text-align:left; font-size:10px; -webkit-print-color-adjust:exact; print-color-adjust:exact; } th,td{ border:1px solid ${c(LY.line)}; padding:4px 6px; vertical-align:top; } td.ex{ white-space:pre-line; color:#333; } tr{ page-break-inside:avoid; }
    i{ color:#888; } .foot{ margin-top:6px; }
    #spPage{ width:186mm; }
  </style></head><body><div id="spPage"><header><img src="${new URL(LY.logo, location.href).href}" alt=""><div><h1>${esc(S.title || 'Session')}</h1><div class="meta">${meta}</div></div></header>
  ${phases}${mats.length ? `<p class="foot"><b>Material gesamt:</b> ${mats.map(esc).join(', ')}</p>` : ''}${S.notes ? `<p class="foot"><b>Notizen:</b> ${esc(S.notes)}</p>` : ''}</div>
  <script>window.onload=function(){
    // auf eine A4-Seite einpassen: 297 mm − 2 × 12 mm Rand ≈ 1030 px Höhe, 186 mm ≈ 703 px Breite
    var b=document.getElementById('spPage'), h=b.scrollHeight, k=Math.min(1, 1030/h);
    if(k<1){ b.style.transformOrigin='top left'; b.style.transform='scale('+k+')'; b.style.width=(186/k)+'mm'; document.body.style.height=(h*k)+'px'; document.body.style.overflow='hidden'; }
    setTimeout(function(){window.print();},300);};<\/script></body></html>`);
  w.document.close();
}
