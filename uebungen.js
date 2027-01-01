// ============================================================
// Übungsbibliothek (Admin + Trainer:innen) – 2026-12-23
// Eigene Seite für den Übungskatalog der Trainingsplanung und die Übungs-Optionen.
// Daten (Supabase tp_builder_store, dieselben Schlüssel wie trainingsplan.html):
//   tp_builder_db_v2     { strength:[{name,desc,pattern,opts?}], accessory:[…], power, core, dynamic, mobility, conditioning, __merker }
//   tp_builder_vocab_v1  { options:[…], positions:[…] }   (positions = Altbestand, wird nur angezeigt/übernommen)
//   tp_option_meta       { groups:{option:gruppe}, desc:{option:text} }   (neu, nur diese Seite + Optionen-Auswahl)
// ex.opts = „passende Optionen“ je Übung → stehen in der Trainingsplanung oben in der Optionen-Auswahl (tp_katalog.js).
// Jede Änderung liest den Cloud-Stand frisch, ändert nur die betroffenen Einträge und speichert sofort.
// Bestehende/veröffentlichte Pläne speichern Übungsnamen als Text – Umbenennen/Löschen ändert sie nicht.
// ============================================================

const XL_CATS = [
  { key: 'strength', label: 'Strength', color: '#0042fc' },
  { key: 'accessory', label: 'Accessory', color: '#c2478d' },
  { key: 'power', label: 'Power', color: '#d0392b' },
  { key: 'core', label: 'Core', color: '#7c5cbf' },
  { key: 'mobility', label: 'Mobility', color: '#0ea5a5' },
  { key: 'dynamic', label: 'Dynamic Stretch', color: '#d9822b' },
  { key: 'conditioning', label: 'Conditioning', color: '#1f9d55' },
];
const XL_CAT = Object.fromEntries(XL_CATS.map(c => [c.key, c]));
const XL_PATTERNS = ['Push', 'Pull', 'Kniedominant', 'Hüftdominant'];
const XL_GROUPS = ['Gerät', 'Position', 'Seite & Gliedmaßen', 'Ausführung & Tempo', 'Griff & Winkel', 'Sonstiges'];
// Startzuordnung, solange eine Option noch keine Gruppe hat (danach gilt tp_option_meta.groups)
const XL_GROUP_GUESS = [
  ['Gerät', /^(kb|bb|db|lm|trap ?bar|bodyweight|band|mini ?band|cable|medicine ball|slam ball|trx|sandbag|loaded|weighted|plate|ez[- ]?bar|landmine|kettlebell|barbell|dumbbell|machine|sled|box|bench|ring)/i],
  ['Position', /(standing|kneeling|quadruped|sitting|seated|supine|prone|split stance|staggered|lunge position|elevated|chest-supported|pupp|bridge position|side lying|hang)/i],
  ['Seite & Gliedmaßen', /(single|double|bilateral|unilateral|alternating|landing|contralateral|ipsilateral|offset)/i],
  ['Ausführung & Tempo', /(isometric|eccentric|concentric|rotational|lateral|assisted|pause|tempo|explosive|plyo|banded|reactive|continuous|iso)/i],
  ['Griff & Winkel', /(grip|incline|decline|angle|pronated|supinated)/i],
];
const XL_KEYS = ['tp_builder_db_v2', 'tp_builder_vocab_v1', 'tp_option_meta'];
const XL = { tab: 'ex', q: '', cat: '', pat: '', opt: '', noopt: false, sort: 'name', selected: new Set(), data: null, optQ: '', optGroup: '' };

function xlGroupOf(opt, meta) {
  const g = meta && meta.groups && meta.groups[opt];
  if (g && XL_GROUPS.includes(g)) return g;
  const hit = XL_GROUP_GUESS.find(([, re]) => re.test(opt));
  return hit ? hit[0] : 'Sonstiges';
}
const xlLow = s => String(s || '').trim().toLowerCase();
const xlKey = (cat, name) => cat + '\u0001' + name;

// ---------- Laden / Speichern ----------
async function xlLoad() {
  const r = await sb.from('tp_builder_store').select('key,data,updated_at').in('key', XL_KEYS);
  if (r.error) throw r.error;
  const by = {}; (r.data || []).forEach(x => { by[x.key] = x.data; });
  const db = by.tp_builder_db_v2 && typeof by.tp_builder_db_v2 === 'object' ? by.tp_builder_db_v2 : {};
  XL_CATS.forEach(c => { if (!Array.isArray(db[c.key])) db[c.key] = []; });
  const vocab = by.tp_builder_vocab_v1 && typeof by.tp_builder_vocab_v1 === 'object' ? by.tp_builder_vocab_v1 : {};
  if (!Array.isArray(vocab.options)) vocab.options = [];
  if (!Array.isArray(vocab.positions)) vocab.positions = [];
  const meta = by.tp_option_meta && typeof by.tp_option_meta === 'object' ? by.tp_option_meta : {};
  if (!meta.groups || typeof meta.groups !== 'object') meta.groups = {};
  if (!meta.desc || typeof meta.desc !== 'object') meta.desc = {};
  return { db, vocab, meta, hasDb: !!by.tp_builder_db_v2 };
}

// fn(frisch) ändert die Daten und gibt die geänderten Schlüssel zurück: ['db','vocab','meta']
async function xlMutate(fn, msg) {
  let fresh;
  try { fresh = await xlLoad(); } catch (e) { alert('Cloud nicht erreichbar – nichts gespeichert.\n' + (e.message || e)); return false; }
  if (!fresh.hasDb) { alert('Der Übungskatalog ist in der Cloud noch nicht angelegt. Bitte zuerst einmal die Trainingsplanung öffnen.'); return false; }
  const changed = fn(fresh);
  if (changed === false) return false;
  const keyOf = { db: 'tp_builder_db_v2', vocab: 'tp_builder_vocab_v1', meta: 'tp_option_meta' };
  const uid = (await sb.auth.getSession()).data.session.user.id;
  const rows = [...new Set(changed || [])].map(k => ({ key: keyOf[k], data: fresh[k], updated_at: new Date().toISOString(), updated_by: uid }));
  if (rows.length) {
    const r = await sb.from('tp_builder_store').upsert(rows);
    if (r.error) { alert('Speichern fehlgeschlagen: ' + r.error.message); return false; }
  }
  XL.data = fresh;
  if (msg) toast(msg);
  return true;
}

function xlFind(db, cat, name) { return (db[cat] || []).findIndex(e => e && e.name === name); }
function xlAllEx(d) {
  const out = [];
  XL_CATS.forEach(c => (d.db[c.key] || []).forEach(e => { if (e && e.name) out.push({ cat: c.key, ex: e }); }));
  return out;
}
function xlOptList(d) {   // Optionen-Liste ohne Dubletten (Groß/klein)
  const seen = new Set(), out = [];
  d.vocab.options.forEach(o => { const t = String(o || '').trim(); if (t && !seen.has(t.toLowerCase())) { seen.add(t.toLowerCase()); out.push(t); } });
  return out;
}
function xlOptUse(d) {   // Option → Anzahl Übungen, bei denen sie als „passend“ hinterlegt ist
  const m = {};
  xlAllEx(d).forEach(({ ex }) => (ex.opts || []).forEach(o => { const k = xlLow(o); m[k] = (m[k] || 0) + 1; }));
  return m;
}

// ---------- Seite ----------
async function renderExLibPage(profile, tab) {
  if (!isStaff(profile)) { renderMenu(profile); return; }
  if (tab) XL.tab = tab;
  if (!XL.data || !document.getElementById('xlRoot')) {
    renderShell(profile, 'uebungen', 'Übungsbibliothek', '<p class="muted">Lade&hellip;</p>');
    try { XL.data = await xlLoad(); }
    catch (e) { renderShell(profile, 'uebungen', 'Übungsbibliothek', `<div class="card"><p class="error">Übungskatalog konnte nicht geladen werden: ${esc(e.message || e)}</p></div>`); return; }
  }
  const d = XL.data;
  const nEx = xlAllEx(d).length, nOpt = xlOptList(d).length;
  const content = `
    <div id="xlRoot">
      <div class="xl-tabs">
        <button type="button" class="xl-tab${XL.tab === 'ex' ? ' on' : ''}" data-tab="ex">&#128218; &Uuml;bungen <span>${nEx}</span></button>
        <button type="button" class="xl-tab${XL.tab === 'opt' ? ' on' : ''}" data-tab="opt">&#9881;&#65039; Optionen <span>${nOpt}</span></button>
        <span class="spacer"></span>
        <a class="xl-link" href="trainingsplan.html">&rarr; zur Trainingsplanung</a>
      </div>
      <div id="xlBody"></div>
      <p class="hint">Gleiche Daten wie in der Trainingsplanung (&bdquo;&Uuml;bungen verwalten&ldquo;). &Auml;nderungen werden sofort in der Cloud gespeichert; eine bereits ge&ouml;ffnete Trainingsplanung bitte neu laden. Bestehende und ver&ouml;ffentlichte Pl&auml;ne behalten ihre &Uuml;bungsnamen &ndash; Umbenennen oder L&ouml;schen &auml;ndert sie nicht.</p>
    </div>`;
  renderShell(profile, 'uebungen', 'Übungsbibliothek', content);
  appEl.querySelectorAll('.xl-tab').forEach(b => b.onclick = () => renderExLibPage(profile, b.dataset.tab));
  if (XL.tab === 'opt') xlDrawOptions(profile); else xlDrawExercises(profile);
}

// ---------- Reiter Übungen ----------
function xlDrawExercises(profile) {
  const d = XL.data, body = document.getElementById('xlBody');
  const all = xlAllEx(d), opts = xlOptList(d);
  const count = k => all.filter(x => x.cat === k).length;
  const optGroups = XL_GROUPS.map(g => [g, opts.filter(o => xlGroupOf(o, d.meta) === g)]).filter(([, l]) => l.length);
  body.innerHTML = `
    <div class="card">
      <div class="xl-cats">
        <button type="button" class="xl-cat${!XL.cat ? ' on' : ''}" data-cat="">Alle <span>${all.length}</span></button>
        ${XL_CATS.map(c => `<button type="button" class="xl-cat${XL.cat === c.key ? ' on' : ''}" data-cat="${c.key}"><i style="background:${c.color}"></i>${c.label} <span>${count(c.key)}</span></button>`).join('')}
      </div>
      <div class="ath-toolbar">
        <input type="search" id="xlQ" placeholder="&Uuml;bung oder Beschreibung suchen&hellip;" value="${esc(XL.q)}">
        <select id="xlPat" title="Bewegungsmuster (Strength)">
          <option value="">Alle Muster</option>
          ${XL_PATTERNS.map(p => `<option ${XL.pat === p ? 'selected' : ''}>${p}</option>`).join('')}
          <option value="_none" ${XL.pat === '_none' ? 'selected' : ''}>ohne Muster</option>
        </select>
        <select id="xlOpt" title="Übungen mit dieser passenden Option">
          <option value="">Alle Optionen</option>
          ${optGroups.map(([g, l]) => `<optgroup label="${esc(g)}">${l.map(o => `<option value="${esc(o)}" ${XL.opt === o ? 'selected' : ''}>${esc(o)}</option>`).join('')}</optgroup>`).join('')}
        </select>
        <label class="xl-check"><input type="checkbox" id="xlNoOpt" ${XL.noopt ? 'checked' : ''}> ohne passende Optionen</label>
        <span class="spacer"></span>
        <button type="button" id="xlNew">+ &Uuml;bung</button>
        <button type="button" class="secondary" id="xlBulkAdd">Mehrere einf&uuml;gen</button>
        <button type="button" class="secondary" id="xlCsv">CSV</button>
      </div>
      <div class="ath-bulk" id="xlBulk" hidden></div>
      <div class="tablewrap"><table class="xl-table" id="xlTable"></table></div>
    </div>`;
  body.querySelectorAll('.xl-cat').forEach(b => b.onclick = () => { XL.cat = b.dataset.cat; XL.selected.clear(); xlDrawExercises(profile); });
  const q = document.getElementById('xlQ');
  q.oninput = () => { XL.q = q.value; xlDrawTable(profile); };
  document.getElementById('xlPat').onchange = e => { XL.pat = e.target.value; xlDrawTable(profile); };
  document.getElementById('xlOpt').onchange = e => { XL.opt = e.target.value; xlDrawTable(profile); };
  document.getElementById('xlNoOpt').onchange = e => { XL.noopt = e.target.checked; xlDrawTable(profile); };
  document.getElementById('xlNew').onclick = () => xlEditDialog(profile, null);
  document.getElementById('xlBulkAdd').onclick = () => xlPasteDialog(profile);
  document.getElementById('xlCsv').onclick = () => xlExportCsv();
  xlDrawTable(profile);
}

function xlFiltered() {
  const d = XL.data, q = xlLow(XL.q);
  let list = xlAllEx(d).filter(({ cat, ex }) => {
    if (XL.cat && cat !== XL.cat) return false;
    if (q && !(xlLow(ex.name).includes(q) || xlLow(ex.desc).includes(q))) return false;
    if (XL.pat === '_none' && (cat !== 'strength' || ex.pattern)) return false;
    if (XL.pat && XL.pat !== '_none' && ex.pattern !== XL.pat) return false;
    if (XL.opt && !(ex.opts || []).some(o => xlLow(o) === xlLow(XL.opt))) return false;
    if (XL.noopt && (ex.opts || []).length) return false;
    return true;
  });
  const ci = k => XL_CATS.findIndex(c => c.key === k);
  list.sort((a, b) => XL.sort === 'cat'
    ? (ci(a.cat) - ci(b.cat) || a.ex.name.localeCompare(b.ex.name, 'de'))
    : (a.ex.name.localeCompare(b.ex.name, 'de') || ci(a.cat) - ci(b.cat)));
  return list;
}

function xlDrawTable(profile) {
  const list = xlFiltered(), tbl = document.getElementById('xlTable');
  if (!tbl) return;
  const keys = new Set(list.map(x => xlKey(x.cat, x.ex.name)));
  [...XL.selected].forEach(k => { if (!keys.has(k)) XL.selected.delete(k); });
  const arrow = k => XL.sort === k ? ' ▲' : '';
  tbl.innerHTML = `<thead><tr>
      <th><input type="checkbox" id="xlAll" ${list.length && list.every(x => XL.selected.has(xlKey(x.cat, x.ex.name))) ? 'checked' : ''}></th>
      <th class="th-sort" data-sort="name">&Uuml;bung${arrow('name')}</th>
      <th class="th-sort" data-sort="cat">Kategorie${arrow('cat')}</th>
      <th>Muster</th><th>Passende Optionen</th><th>Beschreibung / Dosierung</th><th></th></tr></thead>
    <tbody>${list.length ? list.map(({ cat, ex }) => {
      const k = xlKey(cat, ex.name), c = XL_CAT[cat];
      return `<tr data-k="${esc(k)}">
        <td><input type="checkbox" class="xl-sel" ${XL.selected.has(k) ? 'checked' : ''}></td>
        <td class="xl-name"><b>${esc(ex.name)}</b></td>
        <td class="nowrap"><span class="xl-catchip" style="--c:${c.color}">${c.label}</span></td>
        <td class="nowrap">${cat === 'strength' ? (ex.pattern ? esc(ex.pattern) : '<span class="muted">&ndash;</span>') : ''}</td>
        <td><div class="chips">${(ex.opts || []).map(o => `<span class="chip">${esc(o)}</span>`).join('')}</div></td>
        <td class="xl-desc">${esc(ex.desc || '')}</td>
        <td class="nowrap"><button type="button" class="secondary small-btn xl-edit">Bearbeiten</button></td>
      </tr>`; }).join('') : '<tr><td colspan="7" class="muted">Keine &Uuml;bungen gefunden.</td></tr>'}</tbody>`;
  const byK = Object.fromEntries(list.map(x => [xlKey(x.cat, x.ex.name), x]));
  tbl.querySelectorAll('.th-sort').forEach(th => th.onclick = () => { XL.sort = th.dataset.sort; xlDrawTable(profile); });
  tbl.querySelectorAll('tbody tr[data-k]').forEach(tr => {
    const x = byK[tr.dataset.k];
    tr.querySelector('.xl-sel').onchange = e => { e.target.checked ? XL.selected.add(tr.dataset.k) : XL.selected.delete(tr.dataset.k); xlDrawBulk(profile); };
    tr.querySelector('.xl-edit').onclick = () => xlEditDialog(profile, x, list);
    tr.querySelector('.xl-name').ondblclick = () => xlEditDialog(profile, x, list);
  });
  document.getElementById('xlAll').onchange = e => { list.forEach(x => { const k = xlKey(x.cat, x.ex.name); e.target.checked ? XL.selected.add(k) : XL.selected.delete(k); }); xlDrawTable(profile); };
  xlDrawBulk(profile);
}

function xlDrawBulk(profile) {
  const el = document.getElementById('xlBulk'); if (!el) return;
  const n = XL.selected.size;
  el.hidden = !n;
  if (!n) { el.innerHTML = ''; return; }
  const opts = xlOptList(XL.data);
  el.innerHTML = `<b>${n} ausgew&auml;hlt</b>
    <select id="xlBOpt"><option value="">Option w&auml;hlen&hellip;</option>${opts.map(o => `<option>${esc(o)}</option>`).join('')}</select>
    <button type="button" id="xlBOptAdd">als passend hinzuf&uuml;gen</button>
    <button type="button" class="secondary" id="xlBOptRm">entfernen</button>
    <select id="xlBCat"><option value="">Kategorie&hellip;</option>${XL_CATS.map(c => `<option value="${c.key}">${c.label}</option>`).join('')}</select>
    <button type="button" class="secondary" id="xlBMove">verschieben</button>
    <button type="button" class="secondary" id="xlBCopy">kopieren</button>
    <button type="button" class="danger" id="xlBDel">L&ouml;schen</button>
    <button type="button" class="link-btn" id="xlBNone">Auswahl aufheben</button>`;
  const sel = () => [...XL.selected].map(k => { const i = k.indexOf('\u0001'); return { cat: k.slice(0, i), name: k.slice(i + 1) }; });
  const done = () => { XL.selected.clear(); renderExLibPage(profile); };
  const optBulk = add => {
    const o = document.getElementById('xlBOpt').value; if (!o) { toast('Bitte zuerst eine Option wählen'); return; }
    xlMutate(f => {
      sel().forEach(s => { const i = xlFind(f.db, s.cat, s.name); if (i < 0) return; const e = f.db[s.cat][i];
        const cur = (e.opts || []).filter(x => xlLow(x) !== xlLow(o)); e.opts = add ? cur.concat([o]) : cur; if (!e.opts.length) delete e.opts; });
      return ['db'];
    }, add ? `„${o}“ bei ${n} Übung(en) ergänzt` : `„${o}“ bei ${n} Übung(en) entfernt`).then(ok => ok && done());
  };
  document.getElementById('xlBOptAdd').onclick = () => optBulk(true);
  document.getElementById('xlBOptRm').onclick = () => optBulk(false);
  const moveCopy = copy => {
    const to = document.getElementById('xlBCat').value; if (!to) { toast('Bitte eine Kategorie wählen'); return; }
    let skipped = 0;
    xlMutate(f => {
      sel().forEach(s => {
        if (s.cat === to) return;
        const i = xlFind(f.db, s.cat, s.name); if (i < 0) return;
        const e = f.db[s.cat][i];
        if (xlFind(f.db, to, s.name) >= 0) { skipped++; if (!copy) f.db[s.cat].splice(i, 1); return; }
        const c = JSON.parse(JSON.stringify(e)); if (to !== 'strength') delete c.pattern; else if (c.pattern === undefined) c.pattern = null;
        f.db[to].push(c);
        if (!copy) f.db[s.cat].splice(i, 1);
      });
      return ['db'];
    }, (copy ? 'Kopiert nach ' : 'Verschoben nach ') + XL_CAT[to].label).then(ok => { if (ok) { if (skipped) toast(skipped + ' gab es dort schon (nicht doppelt angelegt)'); done(); } });
  };
  document.getElementById('xlBMove').onclick = () => moveCopy(false);
  document.getElementById('xlBCopy').onclick = () => moveCopy(true);
  document.getElementById('xlBDel').onclick = () => {
    if (!confirm(`${n} Übung(en) aus der Bibliothek löschen?\nBestehende Pläne bleiben unverändert.`)) return;
    xlMutate(f => {
      sel().forEach(s => { const i = xlFind(f.db, s.cat, s.name); if (i >= 0) f.db[s.cat].splice(i, 1);
        f.db.__removed = Array.isArray(f.db.__removed) ? f.db.__removed : [];   // Standard-Übungen nicht wieder anlegen (loadDB)
        if (!f.db.__removed.includes(s.name)) f.db.__removed.push(s.name); });
      return ['db'];
    }, `${n} Übung(en) gelöscht`).then(ok => ok && done());
  };
  document.getElementById('xlBNone').onclick = () => { XL.selected.clear(); xlDrawTable(profile); };
}

// Auswahlfeld „passende Optionen“ (Kärtchen nach Gruppen, Suche)
function xlOptPickerHtml(d, cur) {
  const has = o => cur.some(x => xlLow(x) === xlLow(o));
  const opts = xlOptList(d);
  return `<input type="search" class="xl-optq" placeholder="Option suchen&hellip;">
    ${XL_GROUPS.map(g => { const l = opts.filter(o => xlGroupOf(o, d.meta) === g); return l.length ? `<div class="xl-optgrp"><div class="xl-optgrp-h">${esc(g)}</div>
      ${l.sort((a, b) => a.localeCompare(b, 'de')).map(o => `<button type="button" class="xl-opt${has(o) ? ' on' : ''}" data-o="${esc(o)}" title="${esc(d.meta.desc[o] || '')}">${esc(o)}</button>`).join('')}</div>` : ''; }).join('')}`;
}
function xlBindOptPicker(root, cur) {
  root.querySelectorAll('.xl-opt').forEach(b => b.onclick = () => {
    const o = b.dataset.o, i = cur.findIndex(x => xlLow(x) === xlLow(o));
    if (i >= 0) cur.splice(i, 1); else cur.push(o);
    b.classList.toggle('on', i < 0);
  });
  const q = root.querySelector('.xl-optq');
  q.oninput = () => { const t = xlLow(q.value); root.querySelectorAll('.xl-opt').forEach(b => { b.style.display = !t || xlLow(b.dataset.o).includes(t) ? '' : 'none'; }); };
}

function xlEditDialog(profile, x, list) {
  const d = XL.data, isNew = !x;
  const ex = isNew ? { name: '', desc: '', pattern: null, opts: [] } : x.ex;
  const cat0 = isNew ? (XL.cat || 'strength') : x.cat;
  const cur = (ex.opts || []).slice();
  const pos = list ? list.findIndex(y => y.cat === x?.cat && y.ex.name === x?.ex.name) : -1;
  const host = document.createElement('div');
  host.innerHTML = `<div class="modal-scrim"><div class="modal xl-modal">
    <h2>${isNew ? 'Neue &Uuml;bung' : esc(ex.name)}</h2>
    <div class="modal-form">
      <label class="wide">Name (Englisch, wie im Plan)<input id="xlN" value="${esc(ex.name)}" autocomplete="off"></label>
      <label>Kategorie<select id="xlC">${XL_CATS.map(c => `<option value="${c.key}" ${c.key === cat0 ? 'selected' : ''}>${c.label}</option>`).join('')}</select></label>
      <label id="xlPWrap">Bewegungsmuster<select id="xlP"><option value="">&ndash; ohne &ndash;</option>${XL_PATTERNS.map(p => `<option ${ex.pattern === p ? 'selected' : ''}>${p}</option>`).join('')}</select></label>
      <label class="wide">Beschreibung / Dosierung<textarea id="xlD" rows="2">${esc(ex.desc || '')}</textarea></label>
    </div>
    <div class="xl-optbox"><div class="xl-optbox-h"><b>Passende Optionen</b> <span class="muted">&ndash; stehen in der Trainingsplanung oben in der Optionen-Auswahl dieser &Uuml;bung</span></div>
      <div id="xlOP">${xlOptPickerHtml(d, cur)}</div></div>
    ${!isNew ? `<p class="hint">Auch vorhanden in: ${XL_CATS.filter(c => c.key !== x.cat && xlFind(d.db, c.key, ex.name) >= 0).map(c => c.label).join(', ') || '&ndash;'}</p>` : ''}
    <div class="modal-actions">
      ${!isNew ? '<button type="button" class="danger" id="xlDel">L&ouml;schen</button><button type="button" class="secondary" id="xlDup">Duplizieren</button>' : ''}
      <span class="spacer"></span>
      ${pos >= 0 ? `<button type="button" class="secondary" id="xlPrev" ${pos <= 0 ? 'disabled' : ''}>&lsaquo;</button><button type="button" class="secondary" id="xlNext" ${pos >= list.length - 1 ? 'disabled' : ''}>&rsaquo;</button>` : ''}
      <button type="button" class="secondary" id="xlX">Abbrechen</button>
      ${pos >= 0 && pos < list.length - 1 ? '<button type="button" class="secondary" id="xlOkNext">Speichern &amp; weiter</button>' : ''}
      <button type="button" id="xlOk">Speichern</button>
    </div></div></div>`;
  document.body.appendChild(host);
  const $ = s => host.querySelector(s);
  const close = () => host.remove();
  const syncPat = () => { $('#xlPWrap').style.visibility = $('#xlC').value === 'strength' ? '' : 'hidden'; };
  $('#xlC').onchange = syncPat; syncPat();
  xlBindOptPicker($('#xlOP'), cur);
  $('#xlX').onclick = close;
  host.querySelector('.modal-scrim').onclick = e => { if (e.target.classList.contains('modal-scrim')) close(); };
  setTimeout(() => $('#xlN').focus(), 30);

  const save = async () => {
    const name = $('#xlN').value.trim(), cat = $('#xlC').value;
    if (!name) { toast('Bitte einen Namen eintragen'); return false; }
    const rec = { name, desc: $('#xlD').value.trim() };
    if (cat === 'strength') rec.pattern = $('#xlP').value || null;
    if (cur.length) rec.opts = cur.slice();
    let clash = false;
    const ok = await xlMutate(f => {
      const iNew = xlFind(f.db, cat, name);
      if (isNew) { if (iNew >= 0) { clash = true; return false; } f.db[cat].push(rec); }
      else {
        const iOld = xlFind(f.db, x.cat, x.ex.name);
        if (iNew >= 0 && !(cat === x.cat && iNew === iOld)) { clash = true; return false; }
        const base = iOld >= 0 ? f.db[x.cat][iOld] : {};
        const merged = Object.assign({}, base, rec);   // unbekannte Zusatzfelder bleiben erhalten
        if (cat !== 'strength') delete merged.pattern;
        if (!cur.length) delete merged.opts;
        if (iOld >= 0 && cat === x.cat) f.db[cat][iOld] = merged;
        else { if (iOld >= 0) f.db[x.cat].splice(iOld, 1); f.db[cat].push(merged); }
        if (Array.isArray(f.db.__removed)) f.db.__removed = f.db.__removed.filter(n => n !== name);
      }
      return ['db'];
    }, isNew ? 'Übung angelegt' : 'Gespeichert');
    if (clash) toast(`„${name}“ gibt es in ${XL_CAT[cat].label} schon`);
    return ok;
  };
  $('#xlOk').onclick = async () => { if (await save()) { close(); renderExLibPage(profile); } };
  const go = async (to, withSave) => {
    if (withSave && !(await save())) return;
    close();
    const nl = withSave ? xlFiltered() : list;
    const tgt = list[to]; const j = nl.findIndex(y => y.cat === tgt.cat && y.ex.name === tgt.ex.name);
    if (withSave) renderExLibPage(profile);
    if (j >= 0) xlEditDialog(profile, nl[j], nl);
  };
  if ($('#xlPrev')) $('#xlPrev').onclick = () => go(pos - 1, false);
  if ($('#xlNext')) $('#xlNext').onclick = () => go(pos + 1, false);
  if ($('#xlOkNext')) $('#xlOkNext').onclick = () => go(pos + 1, true);
  if (!isNew) {
    $('#xlDel').onclick = async () => {
      if (!confirm(`„${ex.name}“ (${XL_CAT[x.cat].label}) löschen?\nBestehende Pläne bleiben unverändert.`)) return;
      const ok = await xlMutate(f => { const i = xlFind(f.db, x.cat, x.ex.name); if (i >= 0) f.db[x.cat].splice(i, 1);
        f.db.__removed = Array.isArray(f.db.__removed) ? f.db.__removed : [];
        if (!f.db.__removed.includes(x.ex.name)) f.db.__removed.push(x.ex.name);
        return ['db']; }, 'Gelöscht');
      if (ok) { close(); renderExLibPage(profile); }
    };
    $('#xlDup').onclick = () => { close(); xlEditDialog(profile, null); setTimeout(() => {
      const m = document.querySelector('.xl-modal'); if (!m) return;
      m.querySelector('#xlN').value = ex.name + ' (Variante)'; m.querySelector('#xlC').value = x.cat; m.querySelector('#xlC').onchange();
      m.querySelector('#xlD').value = ex.desc || ''; if (ex.pattern) m.querySelector('#xlP').value = ex.pattern;
      (ex.opts || []).forEach(o => { const b = [...m.querySelectorAll('.xl-opt')].find(b => xlLow(b.dataset.o) === xlLow(o)); if (b) b.click(); });
      m.querySelector('#xlN').select(); }, 40); };
  }
}

function xlPasteDialog(profile) {
  const host = document.createElement('div');
  host.innerHTML = `<div class="modal-scrim"><div class="modal" style="max-width:720px;">
    <h2>Mehrere &Uuml;bungen einf&uuml;gen</h2>
    <p class="hint" style="margin-top:0;">Eine &Uuml;bung pro Zeile: <b>Name ; Beschreibung ; Muster ; Optionen</b> (nur der Name ist Pflicht, Optionen mit Komma). Auch aus Excel kopierte Spalten (Tab) funktionieren.<br>Beispiel: <code>Goblet Squat ; 3x 8-10 ; Kniedominant ; KB, DB, heels elevated</code></p>
    <div class="modal-form"><label>Kategorie<select id="xlPC">${XL_CATS.map(c => `<option value="${c.key}" ${c.key === (XL.cat || 'strength') ? 'selected' : ''}>${c.label}</option>`).join('')}</select></label>
      <label class="wide"><textarea id="xlPT" rows="10" placeholder="Name ; Beschreibung ; Muster ; Optionen"></textarea></label></div>
    <p class="hint" id="xlPInfo"></p>
    <div class="modal-actions"><span class="spacer"></span><button type="button" class="secondary" id="xlPX">Abbrechen</button><button type="button" id="xlPOk">Einf&uuml;gen</button></div>
  </div></div>`;
  document.body.appendChild(host);
  const $ = s => host.querySelector(s), close = () => host.remove();
  const parse = () => $('#xlPT').value.split('\n').map(l => l.trim()).filter(Boolean).map(l => {
    const p = (l.includes('\t') ? l.split('\t') : l.split(';')).map(s => s.trim());
    const pat = XL_PATTERNS.find(x => xlLow(x) === xlLow(p[2])) || null;
    return { name: p[0], desc: p[1] || '', pattern: pat, opts: (p[3] || '').split(',').map(s => s.trim()).filter(Boolean) };
  }).filter(r => r.name);
  $('#xlPT').oninput = () => { const r = parse(), c = $('#xlPC').value, have = new Set((XL.data.db[c] || []).map(e => xlLow(e.name)));
    $('#xlPInfo').textContent = r.length ? `${r.length} Zeile(n) erkannt, davon ${r.filter(x => have.has(xlLow(x.name))).length} schon vorhanden (werden übersprungen).` : ''; };
  $('#xlPX').onclick = close;
  $('#xlPOk').onclick = async () => {
    const rows = parse(), cat = $('#xlPC').value; if (!rows.length) { toast('Keine Zeilen erkannt'); return; }
    let added = 0, newOpts = 0;
    const ok = await xlMutate(f => {
      const have = new Set(f.db[cat].map(e => xlLow(e.name)));
      const known = new Set(f.vocab.options.map(xlLow));
      rows.forEach(r => {
        if (have.has(xlLow(r.name))) return; have.add(xlLow(r.name));
        const e = { name: r.name, desc: r.desc }; if (cat === 'strength') e.pattern = r.pattern;
        if (r.opts.length) e.opts = r.opts;
        r.opts.forEach(o => { if (!known.has(xlLow(o))) { known.add(xlLow(o)); f.vocab.options.push(o); newOpts++; } });
        f.db[cat].push(e); added++;
      });
      return newOpts ? ['db', 'vocab'] : ['db'];
    });
    if (ok) { toast(`${added} Übung(en) eingefügt` + (newOpts ? `, ${newOpts} neue Option(en)` : '')); close(); renderExLibPage(profile); }
  };
}

function xlExportCsv() {
  const rows = [['Kategorie', 'Übung', 'Muster', 'Passende Optionen', 'Beschreibung']];
  xlFiltered().forEach(({ cat, ex }) => rows.push([XL_CAT[cat].label, ex.name, ex.pattern || '', (ex.opts || []).join(', '), ex.desc || '']));
  const csv = '\ufeff' + rows.map(r => r.map(v => /[;"\n]/.test(String(v)) ? '"' + String(v).replace(/"/g, '""') + '"' : v).join(';')).join('\r\n');
  const a = document.createElement('a');
  a.href = URL.createObjectURL(new Blob([csv], { type: 'text/csv;charset=utf-8' }));
  a.download = 'Uebungsbibliothek_' + new Date().toISOString().slice(0, 10) + '.csv'; a.click();
}

// ---------- Reiter Optionen ----------
function xlDrawOptions(profile) {
  const d = XL.data, body = document.getElementById('xlBody');
  const opts = xlOptList(d), use = xlOptUse(d), q = xlLow(XL.optQ);
  const shown = opts.filter(o => (!q || xlLow(o).includes(q) || xlLow(d.meta.desc[o]).includes(q)) && (!XL.optGroup || xlGroupOf(o, d.meta) === XL.optGroup));
  const legacy = d.vocab.positions.filter(p => !opts.some(o => xlLow(o) === xlLow(p)));
  body.innerHTML = `
    <div class="card">
      <div class="ath-toolbar">
        <input type="search" id="xlOQ" placeholder="Option suchen&hellip;" value="${esc(XL.optQ)}">
        <select id="xlOG"><option value="">Alle Gruppen</option>${XL_GROUPS.map(g => `<option ${XL.optGroup === g ? 'selected' : ''}>${esc(g)}</option>`).join('')}</select>
        <span class="spacer"></span>
        <input type="text" id="xlONew" placeholder="Neue Option, z. B. Landmine" style="padding:9px 10px;border:1px solid var(--line);border-radius:8px;">
        <select id="xlONewG">${XL_GROUPS.map(g => `<option>${esc(g)}</option>`).join('')}</select>
        <button type="button" id="xlOAdd">+ Option</button>
      </div>
      ${legacy.length ? `<p class="hint">Alte &bdquo;Positionen&ldquo; noch nicht in den Optionen: ${legacy.map(esc).join(', ')} <button type="button" class="secondary small-btn" id="xlLegacy">in Optionen &uuml;bernehmen</button></p>` : ''}
      ${XL_GROUPS.map(g => { const l = shown.filter(o => xlGroupOf(o, d.meta) === g).sort((a, b) => a.localeCompare(b, 'de')); return l.length ? `
        <h3 class="xl-gh">${esc(g)} <span class="muted">${l.length}</span></h3>
        <div class="tablewrap"><table class="xl-table xl-otable"><thead><tr><th>Option</th><th>Gruppe</th><th>Erkl&auml;rung (Tooltip)</th><th>Passend bei</th><th></th></tr></thead><tbody>
        ${l.map(o => `<tr data-o="${esc(o)}">
          <td><input class="xl-on" value="${esc(o)}"></td>
          <td><select class="xl-og">${XL_GROUPS.map(x => `<option ${x === g ? 'selected' : ''}>${esc(x)}</option>`).join('')}</select></td>
          <td><input class="xl-od" value="${esc(d.meta.desc[o] || '')}" placeholder="Erklärung, z. B. Kettlebell"></td>
          <td class="nowrap"><button type="button" class="link-btn xl-ouse">${use[xlLow(o)] || 0} &Uuml;bung(en)</button></td>
          <td class="nowrap"><button type="button" class="danger small-btn xl-odel" title="Option l&ouml;schen">&times;</button></td>
        </tr>`).join('')}</tbody></table></div>` : ''; }).join('') || '<p class="muted">Keine Optionen gefunden.</p>'}
      <p class="hint">Umbenennen &auml;ndert die Option auch bei allen &Uuml;bungen, bei denen sie als passend hinterlegt ist. Pl&auml;ne behalten den alten Text.</p>
    </div>`;
  const oq = document.getElementById('xlOQ');
  oq.oninput = () => { XL.optQ = oq.value; xlDrawOptions(profile); const n = document.getElementById('xlOQ'); n.focus(); n.setSelectionRange(n.value.length, n.value.length); };
  document.getElementById('xlOG').onchange = e => { XL.optGroup = e.target.value; xlDrawOptions(profile); };
  const redraw = () => renderExLibPage(profile, 'opt');
  document.getElementById('xlOAdd').onclick = async () => {
    const v = document.getElementById('xlONew').value.trim(), g = document.getElementById('xlONewG').value;
    if (!v) return;
    if (opts.some(o => xlLow(o) === xlLow(v))) { toast(`„${v}“ gibt es schon`); return; }
    if (await xlMutate(f => { f.vocab.options.push(v); f.meta.groups[v] = g; return ['vocab', 'meta']; }, `Option „${v}“ angelegt`)) redraw();
  };
  const leg = document.getElementById('xlLegacy');
  if (leg) leg.onclick = async () => {
    if (await xlMutate(f => { const have = new Set(f.vocab.options.map(xlLow)); f.vocab.positions.forEach(p => { if (!have.has(xlLow(p))) { have.add(xlLow(p)); f.vocab.options.push(p); f.meta.groups[p] = 'Position'; } }); f.vocab.positions = []; return ['vocab', 'meta']; }, 'Positionen übernommen')) redraw();
  };
  body.querySelectorAll('tr[data-o]').forEach(tr => {
    const o = tr.dataset.o;
    tr.querySelector('.xl-on').onchange = async e => {
      const v = e.target.value.trim();
      if (!v || v === o) { e.target.value = o; return; }
      if (xlLow(v) !== xlLow(o) && opts.some(x => xlLow(x) === xlLow(v))) { toast(`„${v}“ gibt es schon`); e.target.value = o; return; }
      let n = 0;
      if (await xlMutate(f => {
        f.vocab.options = f.vocab.options.map(x => xlLow(x) === xlLow(o) ? v : x);
        xlAllEx(f).forEach(({ ex }) => { if (ex.opts && ex.opts.some(x => xlLow(x) === xlLow(o))) { ex.opts = ex.opts.map(x => xlLow(x) === xlLow(o) ? v : x); n++; } });
        if (f.meta.groups[o] !== undefined) { f.meta.groups[v] = f.meta.groups[o]; delete f.meta.groups[o]; }
        if (f.meta.desc[o] !== undefined) { f.meta.desc[v] = f.meta.desc[o]; delete f.meta.desc[o]; }
        return n ? ['vocab', 'meta', 'db'] : ['vocab', 'meta'];
      })) { toast(`Umbenannt` + (n ? `, bei ${n} Übung(en) angepasst` : '')); redraw(); }
    };
    tr.querySelector('.xl-og').onchange = async e => { const g = e.target.value; if (await xlMutate(f => { f.meta.groups[o] = g; return ['meta']; }, `„${o}“ → ${g}`)) redraw(); };
    tr.querySelector('.xl-od').onchange = async e => { const t = e.target.value.trim(); await xlMutate(f => { if (t) f.meta.desc[o] = t; else delete f.meta.desc[o]; return ['meta']; }, 'Erklärung gespeichert'); };
    tr.querySelector('.xl-ouse').onclick = () => { XL.opt = o; XL.cat = ''; XL.q = ''; XL.pat = ''; XL.noopt = false; renderExLibPage(profile, 'ex'); };
    tr.querySelector('.xl-odel').onclick = async () => {
      const n = use[xlLow(o)] || 0;
      if (!confirm(`Option „${o}“ löschen?` + (n ? `\nSie wird auch bei ${n} Übung(en) als passende Option entfernt.` : '') + '\nPläne behalten den Text.')) return;
      if (await xlMutate(f => {
        f.vocab.options = f.vocab.options.filter(x => xlLow(x) !== xlLow(o));
        xlAllEx(f).forEach(({ ex }) => { if (ex.opts) { ex.opts = ex.opts.filter(x => xlLow(x) !== xlLow(o)); if (!ex.opts.length) delete ex.opts; } });
        delete f.meta.groups[o]; delete f.meta.desc[o];
        return ['vocab', 'meta', 'db'];
      }, `„${o}“ gelöscht`)) redraw();
    };
  });
}
