/* =====================================================================
   Übungskatalog: Geräte-Varianten + Optionen zusammengelegt (2026-12-02)
   1) Übungen mit Gerät heißen jetzt nach dem Gerät: „BB Front Squat“, „KB Front Squat“, „DB Front Squat“, „LM Press“ …
      (BB = Langhantel, KB = Kettlebell, DB = Kurzhantel, LM = Landmine). Doppelte Einträge werden zusammengeführt.
      Die Geräte stehen damit nicht mehr in den Optionen.
   2) Positionen + Optionen = eine Liste „Optionen“, je Übung mehrere wählbar (gespeichert in item.option, Komma-getrennt;
      item.position bleibt für alte Pläne lesbar und wird beim ersten Bearbeiten übernommen).
   Die Umstellung des Katalogs läuft erst nach Bestätigung (Vorschau), einmalig je Bibliothek (Merker DB.__geraeteVarianten).
   Gemeinsame Datei für BM-App und Sportschul-App. Nutzt aus trainingsplan.html: DB, POSITIONS, OPTIONS, saveDB, saveVocab,
   renderPanels, escapeHtml, escapeAttr.
===================================================================== */
(function(){
  const MARK = '__geraeteVarianten';
  const IMPL = ['kb','bb','db','lm','trapbar','barbell','dumbbell','kettlebell','landmine'];
  // name → { v: Geräte, base: Name ohne Gerät (Standard = name), keep: Original (Körpergewicht) behalten, alias: in andere Übung zusammengeführt, pattern }
  const R = {
    // --- Kniedominant ---
    'Goblet Squat': { v:['KB','DB'] }, 'Goblet Split Squat': { v:['KB','DB'] },
    'Front Squat': { v:['BB','KB','DB'] }, 'Back Squat': { v:['BB'] }, 'Overhead Squat': { v:['BB','DB','KB'] },
    'Squat (to Box)': { v:['BB','KB','DB'], keep:true },
    'Split Squat': { v:['BB','DB','KB','LM'], keep:true }, 'Barbell Split Squat': { alias:'BB Split Squat' },
    'Bulgarian Split Squat': { v:['BB','DB','KB'], keep:true }, 'Floating Heel Split Squat': { v:['DB','KB'], keep:true },
    'Side Split Squat': { v:['DB','KB'], keep:true },
    'Heel-Elevated Split Squat Hold (Loaded)': { v:['DB','KB'], base:'Heel-Elevated Split Squat Hold' },
    'Lunge': { v:['DB','KB','BB'], keep:true }, 'Walking Lunge': { v:['DB','KB','BB'], keep:true }, 'Walking Lunges': { alias:'Walking Lunge' },
    'Reverse Lunge': { v:['DB','KB','BB'], keep:true }, 'Reverse Lunge with Dumbbell': { alias:'DB Reverse Lunge' },
    'Back Lunge': { v:['DB','KB','BB'], keep:true }, 'Front Lunge': { v:['DB','KB','BB'], keep:true },
    'Lateral Lunge': { v:['DB','KB'], keep:true }, 'Side Lunge': { v:['DB','KB'], keep:true },
    'Single Leg Squat (to Box)': { v:['DB','KB'], keep:true },
    // --- Hüftdominant ---
    'Deadlift': { v:['BB','KB','DB'] }, 'Romanian Deadlift (RDL)': { v:['BB','DB','KB'] },
    'Single-Leg RDL': { v:['DB','KB','LM'], keep:true },
    'Hip Thrust': { v:['BB','DB'], keep:true }, 'Barbell Hip Thrust': { alias:'BB Hip Thrust' },
    'Single Leg Hip Thrust': { v:['DB'], keep:true },
    // --- Push ---
    'Bench Press': { v:['BB','DB'], pattern:'Push' },
    'Incline Dumbbell Press': { v:['BB','DB'], base:'Incline Bench Press', pattern:'Push' },
    'Overhead Press': { v:['BB','DB','KB'] },
    'Single-Arm Dumbbell Press': { v:['DB','KB'], base:'Single-Arm Press' },
    'Single-Arm Off-Bench Dumbbell Press': { v:['DB'], base:'Single-Arm Off-Bench Press' },
    'Landmine Press': { v:['LM'], base:'Press' }, 'Landmine Push Press': { v:['LM'], base:'Push Press' },
    'Landmine Shoulder Press': { v:['LM'], base:'Shoulder Press' }, 'Landmine Rotational Push Press': { v:['LM'], base:'Rotational Push Press' },
    'Fly': { v:['DB'] }, 'Dumbbell Fly': { alias:'DB Fly' },
    'Tricep Extension': { v:['DB','KB','BB'] },
    // --- Pull ---
    'Bent-Over Row': { v:['BB','DB','KB','LM'] }, 'Barbell Row': { alias:'BB Bent-Over Row' },
    'Dumbbell Row': { v:['DB','KB'], base:'Single-Arm Row' },
    'Reverse Fly': { v:['DB'] }, 'Pull-Over': { v:['DB','KB','BB'] },
    // --- Waden ---
    'Calf Raise': { v:['DB','BB'], keep:true }, 'Elevated Calf Raise': { v:['DB','BB'], keep:true },
    'Single Leg Elevated Calf Raise': { v:['DB'], keep:true },
    'Split Stance Barbell Calf Raise': { v:['BB','DB'], base:'Split Stance Calf Raise' },
    'Barbell Calf Raise Hold': { v:['BB','DB'], base:'Calf Raise Hold' },
    // --- Power ---
    'Power Hang Clean': { v:['BB','DB','KB'] }, 'Hang Power Clean': { alias:'BB Power Hang Clean' },
    'Clean': { v:['BB','DB','KB'] }, 'Power Hang Snatch': { v:['BB','DB','KB'] }, 'Hang Power Snatch': { alias:'BB Power Hang Snatch' },
    'Snatch': { v:['BB','DB','KB'] }, 'Power Snatch': { v:['BB','DB','KB'] },
    'Jerk': { v:['BB','DB'] }, 'Push Jerk': { v:['BB','DB','KB'] }, 'Split Jerk': { v:['BB','DB','KB','LM'] },
    'Push Press': { v:['BB','DB','KB'] }, 'Power Clean & Jerk': { v:['BB','DB'] },
    'High Pull': { v:['BB','DB','KB'] }, 'Barbell High Pull': { alias:'BB High Pull' },
    'Jump Squat': { v:['BB','DB'], keep:true }, 'Dumbbell Jump Squat': { alias:'DB Jump Squat' },
    'Kettlebell Swing': { alias:'KB Swing' },
    'Split Snatch': { v:['DB','KB','BB'] }, 'Dumbbell Split Snatch': { alias:'DB Split Snatch' },
    'Split Switch': { v:['DB','KB'], keep:true }, 'Kettlebell Split Switch': { alias:'KB Split Switch' }, 'Dumbbell Split Switch': { alias:'DB Split Switch' },
    'Split Swing': { v:['KB'] }, 'Kettlebell Split Swing': { alias:'KB Split Swing' },
    'Split Jump': { v:['DB'], keep:true }, 'Dumbbell Split Jump': { alias:'DB Split Jump' },
    'Deadlift to Clean Pull': { v:['BB'] }, 'Single-Leg Deadlift to Clean Pull': { v:['DB','KB'] },
    // --- Core ---
    'Suitcase Carry': { v:['KB','DB'] }, "Farmer's Carry": { v:['KB','DB'] }, 'Uneven Carry': { v:['KB','DB'] },
    'Halo': { v:['KB'], keep:true }, 'Get-Up': { v:['KB','DB'] }, 'Get-Up (Turkish Get-Up)': { alias:'KB Get-Up' },
    'Renegade Row': { v:['DB','KB'] },
  };
  const LISTS = ['strength','accessory','power','core'];

  // Neue Liste einer Kategorie + Änderungsprotokoll
  function convertList(list, log){
    const out = [], have = new Set(), removed = [];
    const push = (e) => { if(!have.has(e.name.toLowerCase())){ have.add(e.name.toLowerCase()); out.push(e); return true; } return false; };
    list.forEach(ex => {
      const r = R[ex.name];
      if(!r){ push(ex); return; }
      if(r.alias){ removed.push(ex.name); if(!log.some(l => l.from === ex.name)) log.push({ from: ex.name, to: [r.alias], alias: true }); return; }
      const base = r.base || ex.name;
      const pat = r.pattern || ex.pattern;
      const made = [];
      if(r.keep) push(Object.assign({}, ex, pat !== undefined ? { pattern: pat } : {}));
      else removed.push(ex.name);
      r.v.forEach(p => {
        const e = { name: p + ' ' + base, desc: ex.desc || '' };
        if(pat !== undefined) e.pattern = pat;
        if(push(e)) made.push(e.name);
      });
      if(!log.some(l => l.from === ex.name)) log.push({ from: ex.name, to: made, keep: !!r.keep });
    });
    // Ziele der Zusammenführungen sicherstellen (falls die Quelle nicht in dieser Liste war)
    log.filter(l => l.alias).forEach(l => { if(!have.has(l.to[0].toLowerCase())){ const src = list.find(e => e.name === l.from) || {}; push({ name: l.to[0], desc: src.desc || '', pattern: src.pattern }); } });
    return { out, removed };
  }
  function plan(){
    const res = {}, log = {};
    LISTS.forEach(k => { if(Array.isArray(DB[k])){ log[k] = []; res[k] = convertList(DB[k], log[k]); } });
    const all = []; const seen = new Set();
    POSITIONS.concat(OPTIONS).forEach(v => { const t = String(v || '').trim(); if(!t || IMPL.includes(t.toLowerCase()) || seen.has(t.toLowerCase())) return; seen.add(t.toLowerCase()); all.push(t); });
    const droppedOpts = POSITIONS.concat(OPTIONS).filter(v => IMPL.includes(String(v).trim().toLowerCase()));
    return { res, log, vocab: all, droppedOpts };
  }
  function apply(p){
    const rm = new Set(DB.__removed || []);
    LISTS.forEach(k => { if(p.res[k]){ DB[k] = p.res[k].out; p.res[k].removed.forEach(n => rm.add(n)); } });
    DB.__removed = Array.from(rm);
    DB[MARK] = new Date().toISOString();
    saveDB();
    OPTIONS.length = 0; p.vocab.forEach(v => OPTIONS.push(v));
    POSITIONS.length = 0;
    saveVocab();
    if(typeof renderPanels === 'function') renderPanels();
  }

  // ---------- Vorschau-Dialog ----------
  function showPreview(){
    const p = plan();
    const LBL = { strength:'Strength', accessory:'Accessory', power:'Power', core:'Core' };
    let n = 0;
    const rows = LISTS.filter(k => p.log[k] && p.log[k].length).map(k => {
      n += p.log[k].length;
      return `<h4 style="margin:14px 0 6px;">${LBL[k]}</h4><table class="tpk-tbl">` + p.log[k].map(l =>
        `<tr><td>${escapeHtml(l.from)}</td><td>&rarr;</td><td>${l.alias ? 'zusammengef&uuml;hrt mit <b>' + escapeHtml(l.to[0]) + '</b>' : (l.keep ? '<span class="tpk-keep">bleibt</span> + ' : '') + l.to.map(x => '<b>' + escapeHtml(x) + '</b>').join(', ')}</td></tr>`).join('') + '</table>';
    }).join('');
    const ov = document.createElement('div');
    ov.className = 'tpk-ov';
    ov.innerHTML = `<div class="tpk-box" role="dialog" aria-modal="true">
      <h3 style="margin:0 0 6px;">Übungskatalog umstellen (Vorschau)</h3>
      <p style="margin:0 0 8px;color:#555;font-size:13px;">${n} Übungen werden nach dem Gerät benannt (BB = Langhantel, KB = Kettlebell, DB = Kurzhantel, LM = Landmine) bzw. zusammengeführt.
      Beschreibung und Bewegungsmuster werden übernommen. <b>Positionen und Optionen</b> werden zu einer Liste <b>„Optionen“</b> (${p.vocab.length} Einträge, mehrere je Übung wählbar);
      ${p.droppedOpts.length ? 'entfernt werden die Geräte-Optionen ' + p.droppedOpts.map(escapeHtml).join(', ') + '.' : ''}
      Bestehende Pläne bleiben unverändert.</p>
      <div class="tpk-scroll">${rows}</div>
      <div style="display:flex;gap:8px;justify-content:flex-end;margin-top:12px;">
        <button class="ghost" data-x="later">Später</button><button data-x="ok">Umstellen</button></div></div>`;
    document.body.appendChild(ov);
    ov.addEventListener('click', e => {
      const x = e.target.getAttribute && e.target.getAttribute('data-x');
      if(x === 'later' || e.target === ov) ov.remove();
      if(x === 'ok'){ apply(p); ov.remove(); refreshBanner(); if(typeof toast === 'function') toast('Übungskatalog umgestellt.'); }
    });
  }

  const css = document.createElement('style');
  css.textContent = `
    .tpk-ov{position:fixed;inset:0;background:rgba(0,0,0,.4);z-index:3000;display:flex;align-items:flex-start;justify-content:center;padding:30px 12px;overflow:auto;}
    .tpk-box{background:#fff;border-radius:12px;padding:18px 20px;max-width:760px;width:100%;box-shadow:0 10px 40px rgba(0,0,0,.25);}
    .tpk-scroll{max-height:55vh;overflow:auto;border:1px solid #e3e7ea;border-radius:8px;padding:4px 10px 10px;}
    .tpk-tbl{border-collapse:collapse;width:100%;font-size:12.5px;} .tpk-tbl td{padding:3px 6px;border-bottom:1px solid #f0f2f4;vertical-align:top;}
    .tpk-tbl td:first-child{white-space:nowrap;color:#555;} .tpk-keep{color:#1f6b3d;}
    .tpk-banner{background:#fff7e6;border:1px solid #f0d49a;border-radius:8px;padding:8px 12px;margin:8px 0;font-size:13px;display:flex;gap:10px;align-items:center;flex-wrap:wrap;}
    .tpo{position:relative;min-width:150px;}
    .tpo-btn{display:flex;flex-wrap:wrap;gap:3px;align-items:center;min-height:30px;padding:3px 24px 3px 6px;border:1px solid #cfd6dc;border-radius:6px;background:#fff;cursor:pointer;position:relative;font-size:12px;text-align:left;width:100%;box-sizing:border-box;}
    .tpo-btn::after{content:'▾';position:absolute;right:7px;top:50%;transform:translateY(-50%);color:#777;}
    .tpo-chip{background:#e8eefc;color:#1d3fa8;border-radius:10px;padding:1px 7px;white-space:nowrap;}
    .tpo-ph{color:#999;}
    .tpo-pop{position:absolute;z-index:2500;top:100%;left:0;margin-top:3px;background:#fff;border:1px solid #cfd6dc;border-radius:8px;box-shadow:0 8px 24px rgba(0,0,0,.18);width:240px;padding:6px;}
    .tpo-pop input[type=search]{width:100%;box-sizing:border-box;padding:5px 7px;border:1px solid #d6dde3;border-radius:6px;margin-bottom:4px;font-size:12.5px;}
    .tpo-list{max-height:240px;overflow:auto;}
    .tpo-list label{display:flex;gap:7px;align-items:center;padding:3px 4px;border-radius:5px;cursor:pointer;font-size:12.5px;}
    .tpo-list label:hover{background:#f2f5f8;} .tpo-list input{margin:0;}
    .tpo-foot{display:flex;justify-content:space-between;margin-top:4px;font-size:12px;} .tpo-foot button{font-size:12px;padding:3px 8px;}`;
  document.head.appendChild(css);

  // Hinweis-Leiste über dem Plan, solange nicht umgestellt
  function refreshBanner(){
    let b = document.getElementById('tpkBanner');
    if(DB[MARK]){ if(b) b.remove(); return; }
    if(b) return;
    const anchor = document.getElementById('btnManageDb');
    if(!anchor || !anchor.parentNode) return;
    b = document.createElement('div');
    b.id = 'tpkBanner'; b.className = 'tpk-banner';
    b.innerHTML = '<span>Neu: Übungen nach Gerät (BB/KB/DB/LM) und eine gemeinsame Liste „Optionen“ mit Mehrfachauswahl.</span><button type="button" id="tpkGo">Vorschau &amp; umstellen</button>';
    anchor.parentNode.parentNode.insertBefore(b, anchor.parentNode.nextSibling);
    b.querySelector('#tpkGo').onclick = showPreview;
  }
  window.tpKatalogPreview = showPreview;
  if(document.readyState === 'loading') document.addEventListener('DOMContentLoaded', refreshBanner); else refreshBanner();

  // ---------- Optionen: Mehrfachauswahl je Übung ----------
  function selected(item){
    const vals = [].concat(String(item.position || '').split(','), String(item.option || '').split(',')).map(s => s.trim()).filter(Boolean);
    return vals.filter((v, i) => vals.findIndex(x => x.toLowerCase() === v.toLowerCase()) === i);
  }
  let openPop = null;
  function closePop(){ if(openPop){ openPop.remove(); openPop = null; } }
  document.addEventListener('mousedown', e => { if(openPop && !openPop.contains(e.target) && !(openPop.__btn && openPop.__btn.contains(e.target))) closePop(); });
  document.addEventListener('keydown', e => { if(e.key === 'Escape') closePop(); });

  window.tpOptMount = function(cell, item, onChange){
    const wrap = document.createElement('div'); wrap.className = 'tpo';
    const btn = document.createElement('button'); btn.type = 'button'; btn.className = 'tpo-btn';
    const draw = () => { const s = selected(item); btn.innerHTML = s.length ? s.map(v => '<span class="tpo-chip">' + escapeHtml(v) + '</span>').join('') : '<span class="tpo-ph">—</span>'; btn.title = s.join(', '); };
    draw();
    wrap.appendChild(btn); cell.appendChild(wrap);
    btn.addEventListener('click', () => {
      if(openPop && openPop.__btn === btn){ closePop(); return; }
      closePop();
      const pop = document.createElement('div'); pop.className = 'tpo-pop'; pop.__btn = btn;
      const cur = selected(item);
      const vocab = OPTIONS.concat(POSITIONS);
      const list = vocab.concat(cur.filter(v => !vocab.some(x => x.toLowerCase() === v.toLowerCase())))
        .filter((v, i, a) => a.findIndex(x => x.toLowerCase() === v.toLowerCase()) === i)
        .sort((a, b) => a.localeCompare(b, 'de'));
      pop.innerHTML = '<input type="search" placeholder="Suchen …"><div class="tpo-list">' + list.map(v =>
        `<label><input type="checkbox" value="${escapeAttr(v)}"${cur.some(x => x.toLowerCase() === v.toLowerCase()) ? ' checked' : ''}>${escapeHtml(v)}</label>`).join('') +
        '</div><div class="tpo-foot"><button type="button" class="ghost" data-c="none">Keine</button><button type="button" data-c="ok">Fertig</button></div>';
      wrap.appendChild(pop); openPop = pop;
      const q = pop.querySelector('input[type=search]'); q.focus();
      q.addEventListener('input', () => { const t = q.value.trim().toLowerCase(); pop.querySelectorAll('.tpo-list label').forEach(l => { l.style.display = l.textContent.toLowerCase().includes(t) ? '' : 'none'; }); });
      let order = cur.slice();
      pop.querySelector('.tpo-list').addEventListener('change', e => {
        const v = e.target.value;
        if(e.target.checked){ if(!order.some(x => x.toLowerCase() === v.toLowerCase())) order.push(v); }
        else order = order.filter(x => x.toLowerCase() !== v.toLowerCase());
        item.option = order.join(', '); item.position = '';
        draw(); onChange && onChange();
      });
      pop.querySelector('.tpo-foot').addEventListener('click', e => {
        const c = e.target.getAttribute('data-c');
        if(c === 'none'){ order = []; item.option = ''; item.position = ''; pop.querySelectorAll('.tpo-list input').forEach(i => i.checked = false); draw(); onChange && onChange(); }
        if(c === 'ok') closePop();
      });
    });
  };
})();
