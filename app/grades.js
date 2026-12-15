function gradeBook54(subjects, grades) {
  const grouped = new Map(subjects.map(x => [x.name, {subject:x, entries:[]}]));
  for (const entry of grades) {
    if (!grouped.has(entry.subject)) {
      grouped.set(entry.subject, {subject:{name:entry.subject,period:entry.period},entries:[]});
    }
    grouped.get(entry.subject).entries.push(entry);
  }
  if (!grouped.size) return empty40();
  return '<div class="journal54">'+[...grouped.values()].map(subject54).join('')+'</div>';
}
function row54(g) {
  const date = String(g.date || '').split('-').reverse().join('.');
  const title = String(g.type || '').replace(/^Занятие\s*·\s*/, '');
  const subtitle = [g.module, g.topic && title].filter(Boolean).map(String).join(' · ');
  return `<div class="lesson54">
    <time>${esc(date || '—')}</time>
    <div>${esc(String(g.topic || title || 'Занятие'))}
    ${subtitle ? '<div class="small">'+esc(subtitle)+'</div>' : ''}</div>
    <b class="${/^пропуск$/i.test(g.value)?'absent':''}">${esc(String(g.value ?? '—'))}</b>
  </div>`;
}
function subject54({subject:x,entries}) {
  const d = detail49(x) || {};
  const modules = Array.isArray(d.modules) ? d.modules.filter(m=>m && typeof m.title==='string') : [];
  const final = entries.filter(g=>g.type==='Итоговая оценка');
  const lessons = entries.filter(g=>g.type!=='Итоговая оценка');
  for (const m of [...modules, d]) {
    if (!Array.isArray(m.grades)) continue;
    for (const g of m.grades) {
      if (!g || g.value == null) continue;
      const module = g.module || m.title || '';
      if (!lessons.some(old=>old.date===g.date && old.type===g.type && (old.module||'')===module && old.topic===g.topic))
        lessons.push({...g,module});
    }
  }
  lessons.sort((a,b)=>String(b.date||'').localeCompare(String(a.date||'')));
  const bars = d.bars === '' || d.bars == null ? x.current : d.bars;
  const admission = x.admission || data40().admissions.find(a=>a.period===x.period && a.subject===x.name)?.status;
  const moreKey = esc('journal|'+x.period+'|'+x.name);
  return `<article class="card">
    <div class="scorehead54"><div><h3>${esc(x.name)}</h3>
      <div class="small">${esc([x.type,x.teacher].filter(Boolean).join(' · '))}</div></div>
      <div class="score54"><b>${esc(String(bars ?? '—'))}</b><small>БАРС</small></div>
    </div>
    <div class="badges54">${admissionBadge49(admission)}
    ${final.map(g=>'<span class="pill">Итог · '+esc(String(g.value))+'</span>').join('')}
    ${x.current && String(bars)!==String(x.current) ? '<span class="small">Текущий результат · '+esc(x.current)+'</span>' : ''}</div>
    ${d.note ? '<p class="note">'+esc(String(d.note))+'</p>' : ''}
    ${modules.length ? '<div class="modules54">'+modules.map(module54).join('')+'</div>' : ''}
    ${lessons.slice(0,3).map(row54).join('')}
    ${lessons.length>3 ? `<details data-key49="${moreKey}" ${opened49.has('journal|'+x.period+'|'+x.name)?'open':''}>
      <summary>Остальные записи · ${lessons.length-3}</summary>${lessons.slice(3).map(row54).join('')}</details>` : ''}
    ${!lessons.length ? '<p class="note">Оценки за отдельные занятия пока не получены.</p>' : ''}
  </article>`;
}
function module54(m) {
  const result = m.result === '' || m.result == null ? m.current : m.result;
  const info = [['За пропуски',m.missed],['Отработка',m.debt]]
    .filter(([,value])=>value!=='' && value!=null)
    .map(([label,value])=>'<div class="small">'+label+' · '+esc(String(value))+'</div>').join('');
  return `<div class="module54"><b>${esc(m.title)}</b><strong>${esc(String(result ?? '—'))}</strong>
    ${m.admission ? '<div class="small">'+esc(String(m.admission))+'</div>' : ''}${info}</div>`;
}
