const plannerKey = 'mgua.planner.v1';
const taskKinds = ['ДЗ','Зачёт','Экзамен','Контрольная','Курсовая','Коллоквиум','Проект','Пересдача','Задача'];
const taskMarkers = [
  /(?:^|\s)(?:д[.\s/]*з\.?|домашк[ауи]|домашн(?:ее|его|юю)\s+(?:задани[ея]|работу))(?=\s|:|,|$)/i,
  /(?:^|\s)(?:дифф?\.?\s*)?зач[её]т(?:а|у|ы)?(?=\s|:|,|$)/i,
  /(?:^|\s)экзамен(?:а|у|ы)?(?=\s|:|,|$)/i,
  /(?:^|\s)контрольн(?:ая|ую|ой)(?:\s+работ[ауеы])?(?=\s|:|,|$)/i,
  /(?:^|\s)курсов(?:ая|ую|ой)(?:\s+работ[ауеы])?(?=\s|:|,|$)/i,
  /(?:^|\s)коллоквиум(?:а|у)?(?=\s|:|,|$)/i,
  /(?:^|\s)проект(?:а|у)?(?=\s|:|,|$)/i,
  /(?:^|\s)пересдач[ауи](?=\s|:|,|$)/i,
  /(?:^|\s)задач[ауи](?=\s|:|,|$)/i
];
const taskAction = /(?:^|\s)(?:прочитать|читать|читаем|сделать|выучить|повторить|решить|написать|подготовить(?:ся)?|сдать|принести|отправить|составить|выполнить|разобрать|законспектировать|изучить|доделать|подготовка|конспект|доклад|эссе|реферат|презентаци[яю]|параграф|стр\.|§|упр\.|билет[ыа]?)(?=\s|[.,:]|\d|$)/i;
const taskCommand = /^(?:пожалуйста[,\s]+)?(?:запиши|записать|внеси|добавь|сохрани|запомни|поставь|запланируй|напомни)(?:\s+мне)?(?:\s+в (?:задачи|список|план))?[\s,:-]*/i;
const dateMonths = 'января февраля марта апреля мая июня июля августа сентября октября ноября декабря'.split(' ');
const weekdays = ['воскресенье','понедельник','вторник','сред[ауеы]','четверг','пятниц[ауеы]','суббот[ауеы]'];
let pendingTask = null;
let showDone = false;

function ratingText() {
  const score = data40().profile?.rating;
  if (!score || !/^\d+(?:[.,]\d+)?$/.test(score)) return '';
  const number = Number(score.replace(',','.'));
  const last = number%10;
  const unit = !Number.isInteger(number) ? 'балла' : number%100>=11 && number%100<=14 ? 'баллов'
    : last===1 ? 'балл' : last>=2 && last<=4 ? 'балла' : 'баллов';
  return score.replace('.',',')+' '+unit;
}
function ratingCard() {
  const value = ratingText();
  const updated = campus40.last45?.rating;
  return `<div class="card rating55"><div><div class="small">Рейтинг МГЮА</div>
    <strong>${esc(value || 'Нет данных')}</strong>
    <div class="small">${value && updated ? 'Обновлено '+esc(shortStamp48(updated)) : 'Баллы появятся после синхронизации профиля.'}</div></div>
    <button class="plain" onclick="setCampus40('sync')">Подключение ›</button></div>`;
}
function profileView() {
  const profile=data40().profile;
  const info=[profile.group,profile.course,profile.program].filter(Boolean).join(' · ');
  return ratingCard()+(profile.name || info ? `<div class="card"><h2>${esc(profile.name||'Студент')}</h2><p>${esc(info)}</p></div>` : '');
}
function readTasks() {
  try {
    const tasks=JSON.parse(localStorage.getItem(plannerKey)||'[]');
    return Array.isArray(tasks) ? tasks : [];
  } catch (_) { return []; }
}
function saveTasks(tasks) {
  try { localStorage.setItem(plannerKey,JSON.stringify(tasks)); return true; }
  catch (_) { return false; }
}
function sortedTasks(done=false) {
  return readTasks().filter(t=>t.done===done).sort((a,b)=>
    ((a.date||'9999')+(a.time||'24:00')).localeCompare((b.date||'9999')+(b.time||'24:00')));
}
function dueLabel(t) {
  if (!t.date) return t.time ? 'В '+t.time : 'Без срока';
  const label = t.date===date40()?'Сегодня':t.date===date40(1)?'Завтра':
    fmt46(t.date,{day:'numeric',month:'short',year:t.date.slice(0,4)===date40().slice(0,4)?undefined:'numeric'});
  return label + (t.time?' · '+t.time:'');
}
function parseDeadline(text) {
  let date='',time='',invalid=false;
  const clock=text.match(/(?:^|\s)(?:(?:в|к|до|на)\s+)?(\d{1,2}):(\d{2})(?=\D|$)/i);
  if (clock) {
    if(Number(clock[1])>23 || Number(clock[2])>59)return {text,invalid:true};
    time=clock[1].padStart(2,'0')+':'+clock[2];
    text=text.replace(clock[0],' ');
  }
  const today=date40();
  const relative=text.match(/(?:^|\s)(?:на\s+|к\s+|до\s+)?(послезавтра|завтра|сегодня|через\s+\d{1,3}\s+(?:день|дня|дней))(?=\s|$|[.,:!])/i);
  let numeric=text.match(/(?:^|[\s,])(?:(?:на|к|до)\s+)?(\d{1,2})[./](\d{1,2})(?:[./](\d{4}|\d{2}))?(?=\s|$|[.,:!])/i);
  if(numeric && !/^\s*(?:на|к|до)\s+/i.test(numeric[0])){
    const before=text.slice(0,numeric.index);
    if(/(?:упр(?:ажнение)?\.?|задани[ея]|задач[иу]|решить|номер|глав[ау]|пункт|стр\.|§|№)\s*$/i.test(before) ||
       (numeric[2].length===1 && !numeric[3]))numeric=null;
  }
  const month=text.match(new RegExp('(?:^|[\\s,])(?:(?:на|к|до)\\s+)?(\\d{1,2})\\s+('+dateMonths.join('|')+')(?:\\s+(20\\d\\d))?(?=\\s|$|[.,:!])','i'));
  const week=text.match(new RegExp('(?:^|\\s)(?:(?:на|в|во|к|до)\\s+)?('+weekdays.join('|')+')(?:у|е|ы)?(?=\\s|$|[.,:!])','i'));
  const found=month||numeric||relative||week;
  if (month||numeric) {
    const day=Number(found[1]);
    const m=month?dateMonths.indexOf(found[2].toLowerCase())+1:Number(found[2]);
    let year=found[3] ? Number(found[3]) : Number(today.slice(0,4));
    if (year<100) year+=2000;
    if (!found[3] && iso46(year,m,day)<today) year++;
    date=iso46(year,m,day);
    invalid=date!==[year,String(m).padStart(2,'0'),String(day).padStart(2,'0')].join('-');
  } else if (relative) {
    const value=relative[1].toLowerCase();
    date=date40(value==='сегодня'?0:value==='завтра'?1:value==='послезавтра'?2:Number(value.match(/\d+/)[0]));
  } else if (week) {
    const target=weekdays.findIndex(w=>new RegExp('^'+w,'i').test(week[1]));
    const current=new Date(today+'T12:00:00Z').getUTCDay();
    date=date40((target-current+7)%7);
  }
  if (found) text=text.replace(found[0],' ');
  return {date,time,invalid,text:text.replace(/\s+/g,' ').trim()};
}
function cleanPart(value) {
  return value.replace(/^[\s.,:;–—!-]+|[\s,;:–—!-]+$/g,'').trim();
}
function subjectName(value) {
  if(!value)return '';
  const known=[...data40().subjects.map(x=>x.name),...initialSubjects50];
  const normalized=value.toLowerCase();
  const aliases={'праву':'Право','истории':'История','истории россии':'История России','математике':'Математика',
    'физике':'Физика','английскому':'Английский язык','английскому языку':'Английский язык',
    'латинскому языку':'Латинский язык','латыни':'Латынь','тгп':'ТГП','игпр':'ИГПР',
    'конституционному праву':'Конституционное право','теории государства и права':'Теория государства и права'};
  const canonical=known.find(name=>name.toLowerCase()===normalized);
  if(canonical)return canonical;
  if(aliases[normalized] && typeof aliases[normalized]==='string')return aliases[normalized];
  const name=normalized.replace(/ому праву$/,'ое право');
  return name.endsWith(' право')?name[0].toUpperCase()+name.slice(1):value[0].toUpperCase()+value.slice(1);
}
function parseTask(raw) {
  const command=taskCommand.test(raw);
  const {date,time,invalid,text}=parseDeadline(raw.replace(taskCommand,''));
  if(invalid && (command || taskMarkers.some(re=>re.test(text))))return {invalid:true};
  const type=taskMarkers.findIndex(re=>re.test(text));
  if(type<0 && !command && !taskAction.test(text))return null;
  const kind=taskKinds[type] || (taskAction.test(text)?'ДЗ':'Задача');
  let body=cleanPart(type<0?text:text.replace(taskMarkers[type],' '));
  body=cleanPart(body.replace(/^(?:у меня|у нас|будет|надо|нужно|задали|задано|мне)\s*/i,''));
  const transfer=body.match(/^(.*?)\s+по\s+(.+)$/i);
  let subject='',description='';
  if(transfer && taskAction.test(transfer[1]) && !taskAction.test(transfer[2]) && !transfer[2].includes(':')){
    subject=cleanPart(transfer[2]);
    description=cleanPart(transfer[1]);
  } else {
    const hasPo=/^по\s+/i.test(body);
    body=body.replace(/^по\s+/i,'');
    const split=body.search(/[:;,\n]|\s+[–—-]\s+/);
    const action=body.search(taskAction);
    let cut=split;
    if(action>=0 && (cut<0 || action<cut))cut=action;
    if(cut>=0){
      subject=cleanPart(body.slice(0,cut));
      description=cleanPart(body.slice(cut));
    } else if(hasPo || ['Зачёт','Экзамен','Контрольная','Пересдача','Коллоквиум'].includes(kind)) subject=body;
    else description=body;
  }
  subject=cleanPart(subject.replace(/^по\s+/i,''));
  subject=cleanPart(subject.replace(/\s+(?:задали|задано|будет|нужно|надо|необходимо|состоится)$/i,''));
  if(subject)subject=subjectName(subject);
  if(!command && type<0 && !subject && !date)return null;
  if(!command && type<0 && !date && !/[:–—]|(?:^|\s)по\s+/i.test(raw))return null;
  return {kind,subject,description,date,time,invalid};
}
function taskTitle(t) {
  return [t.kind,t.subject,t.description].filter(Boolean).join(' · ');
}
function insertTask(task) {
  if(task.invalid)return 'Уточни дату или время и пришли задачу ещё раз. Например, «ДЗ по истории на 21 декабря — прочитать § 8».';
  if(!task.subject || (task.kind==='ДЗ' && !task.description)) {
    pendingTask=task;
    return !task.subject?'По какому предмету? Напиши название или «Отмена».':'Что нужно сделать по этому предмету?';
  }
  const tasks=readTasks();
  const key=t=>taskTitle(t).toLowerCase().replace(/ё/g,'е').replace(/\s+/g,' ').trim();
  const same=tasks.find(t=>!t.done && t.date===task.date && t.time===task.time && key(t)===key(task));
  if(same)return 'Уже есть в задачах — '+taskTitle(same)+' · '+dueLabel(same)+'.';
  const id=tasks.reduce((max,t)=>Math.max(max,t.id),0)+1;
  const entry={id,kind:task.kind,subject:task.subject,description:task.description,date:task.date,time:task.time,done:false};
  if(!saveTasks([...tasks,entry]))return 'Не удалось сохранить задачу на устройстве.';
  return 'Записано в задачи\n'+taskTitle(entry)+'\n'+dueLabel(entry);
}
function plannerReply(question) {
  const q=question.trim();
  if(/рейтинг/i.test(q) && !taskCommand.test(q))
    return ratingText()?'Твой рейтинг в МГЮА — '+ratingText()+'.':'Рейтинг пока недоступен. Проверь подключение в разделе «Учёба».';
  if(/^(отмена|отмени|не надо)[.!]?$/i.test(q) && pendingTask){
    pendingTask=null;
    return 'Запись отменена.';
  }
  const query=/^(?:что|како[йея]|какие|сколько|когда|где|есть ли|у меня есть|покажи|напомни,|список|мои|мо[её]|выведи|расскажи|как|почему|зачем|помоги|объясни|подскажи)(?:\s|,|$)/i.test(q) || q.endsWith('?');
  const when=query?parseDeadline(q.replace(/[?!.]+$/,'')):{};
  const agenda=query && when.date && !/расписан|пар(?:а|ы|у)|заняти/i.test(q) && /^что (?:у меня |мне )?(?:на )?(?:сегодня|завтра|послезавтра|в |во |в этот день|на |к |\d)/i.test(q);
  if(agenda || ((query || /^(?:задачи|дз|домашка|экзамены|зач[её]ты)$/i.test(q)) &&
     /(?:дз|д\/з|домаш|задач|задали|экзамен|зач[её]т|контрольн|пересдач|коллоквиум|курсов|что (?:мне |нужно |надо )*(?:сделать|сдать|на завтра|на сегодня))/i.test(q))){
    if(/^(?:как |объясни|почему|помоги|что такое)/i.test(q))return null;
    const kind=taskMarkers.findIndex(re=>re.test(q.replace(/\?$/,'')));
    if(when.invalid)return 'Уточни дату или время.';
    const phrase=when.text || q;
    const subject=phrase.match(/(?:^|\s)по\s+(.+?)(?:[?!.]|$)/i);
    const normalize=value=>value.toLowerCase().replace(/ё/g,'е').replace(/\s+/g,' ').trim();
    const requested=subject?cleanPart(subject[1]):'';
    const needle=requested && !taskMarkers.some(re=>re.test(requested)) ? normalize(subjectName(requested)) : '';
    const items=sortedTasks().filter(t=>(!when.date || t.date===when.date) &&
        (kind<0 || kind===8 || t.kind===taskKinds[kind]) &&
        (!needle || normalize(t.subject).includes(needle)));
    return items.length?items.map(t=>'• '+taskTitle(t)+' — '+dueLabel(t)).join('\n'):'Подходящих невыполненных задач нет.';
  }
  if(query || /^(?:не |не надо |не нужно |отмени |удали |я (?:сдал|сделал|выполнил))/i.test(q))return null;
  if(pendingTask && !taskCommand.test(q) && !taskMarkers.some(re=>re.test(q))){
    const task=pendingTask;
    pendingTask=null;
    const answer=parseDeadline(q);
    if(answer.invalid){pendingTask=task;return "Проверь дату и время и повтори ответ."; }
    if(answer.date && !answer.invalid)task.date=answer.date;
    if(answer.time)task.time=answer.time;
    if(!task.subject)task.subject=subjectName(cleanPart(answer.text.replace(/^по\s+/i,'')) || '');
    else task.description=answer.text;
    return insertTask(task);
  }
  const parts=q.split(/\n+|;\s*/).map(part=>part.trim()).filter(Boolean);
  if(parts.length>1) {
    const entries=parts.map(part=>parseTask(part));
    if(entries.every(t=>t && !t.invalid && t.subject && (t.kind!=='ДЗ' || t.description))){
      return entries.map(insertTask).join('\n\n');
    }
  }
  const task=parseTask(q);
  if(!task)return null;
  pendingTask=null;
  return insertTask(task);
}
function taskRow(task,compact=false) {
  const today=date40();
  const currentTime=new Intl.DateTimeFormat('en-GB',{timeZone:'Europe/Moscow',hour:'2-digit',minute:'2-digit'}).format(new Date());
  const late=!task.done && task.date && (task.date<today || (task.date===today && task.time && task.time<currentTime));
  const badge=task.kind==='Экзамен'?'exam55':task.kind==='ДЗ'?'homework55':'other55';
  return `<div class="task55 ${task.done?'done55':''}">
    <input type="checkbox" aria-label="${task.done?'Вернуть в работу':'Выполнено'} · ${esc(task.subject)}" ${task.done?'checked':''} onchange="toggleTask(${task.id})">
    <button class="taskbody55" onclick="editTask(${task.id})">
      <span class="taskmeta55"><span class="type55 ${badge}">${esc(task.kind)}</span>
      <span class="small ${late?'late55':''}">${late?'Просрочено · ':''}${esc(dueLabel(task))}</span></span>
      <b>${esc(task.subject)}</b>
      ${task.description?'<span class="tasktext55 '+(compact?'truncate55':'')+'">'+esc(task.description)+'</span>':''}
    </button>
    <button class="plain" aria-label="Изменить задачу" onclick="editTask(${task.id})">›</button>
  </div>`;
}
function taskWidget() {
  const tasks=sortedTasks();
  const rating=ratingText();
  return `<section class="card widget55">
    <div class="row between"><h2>Мои задачи</h2><button class="plain" onclick="openTasks()">Все задачи ${tasks.length || ''} ›</button></div>
    ${tasks.length?tasks.slice(0,3).map(t=>taskRow(t,true)).join(''):'<p class="small">Здесь появятся ДЗ, зачёты и экзамены из чата.</p>'}
    <div class="row between tasklinks55"><button class="secondary" onclick="taskChat()">+ Записать через ИИ</button>
    <button class="plain" onclick="setCampus40('profile')">Рейтинг · ${esc(rating || 'Профиль')} ›</button></div>
  </section>`;
}
function openTasks() {
  showDone=false;
  go('tasks');
}
function taskChat() {
  if (typeof openAiPreset71 === 'function') return openAiPreset71('solve','auto','Запиши ');
  go('assistant');
  const input=$('aiQuestion');
  if (!input.value) input.value='Запиши ';
  input.focus();
  input.setSelectionRange(input.value.length,input.value.length);
}
function taskPage() {
  const active=sortedTasks(),done=sortedTasks(true);
  const rows=showDone?done:active;
  return `<div class="row between"><h1>Мои задачи</h1>
    <div class="row"><button class="primary" onclick="editTask()">+ Задача</button>
    <button class="plain" onclick="taskChat()">Через ИИ</button></div></div>
    <div class="tasktabs55"><button class="plain" aria-pressed="${!showDone}" onclick="showDone=false;render()">В работе · ${active.length}</button>
    <button class="plain" aria-pressed="${showDone}" onclick="showDone=true;render()">Выполнено · ${done.length}</button></div>
    <div class="card tasklist55">${rows.map(t=>taskRow(t)).join('') ||
       (showDone?'Выполненных задач пока нет.':'Активных задач нет. Добавь задачу вручную или через ИИ.')}</div>
    <button class="plain" style="margin-top:14px" onclick="go('home')">‹ На главную</button>`;
}
function updatePlanner(tasks) {
  if (!saveTasks(tasks)) { alert('Не удалось сохранить изменения.'); render(); return; }
  if (view==='assistant') $('chatLog').innerHTML=chatMarkup44();
  else render();
}
function toggleTask(id) {
  const tasks=readTasks();
  const task=tasks.find(t=>t.id===id);
  if(task)task.done=!task.done;
  updatePlanner(tasks);
}
function editTask(id) {
  const creating=id===undefined;
  const task=creating ? {kind:taskKinds[0],subject:'',description:'',date:'',time:'',done:false}
                      : readTasks().find(t=>t.id===id);
  if(!task)return;
  const dialog=document.createElement('dialog');
  dialog.className='editor55';
  dialog.innerHTML=`<form><div class="row between"><h2>${creating?'Новая задача':'Изменить задачу'}</h2>
    <button class="plain" type="button" aria-label="Закрыть" onclick="this.closest('dialog').close()">✕</button></div>
    <label>Тип<select name="kind">${taskKinds.map(k=>'<option '+(task.kind===k?'selected':'')+'>'+k+'</option>').join('')}</select></label>
    <label>Предмет<input name="subject" required maxlength="1800" value="${esc(task.subject)}"></label>
    <label>Что сделать<textarea name="description" rows="3" maxlength="1800">${esc(task.description)}</textarea></label>
    <div class="dates55"><label>Срок<input name="deadline" type="date" value="${esc(task.date)}"></label>
    <label>Время<input name="clock" type="time" value="${esc(task.time)}"></label></div>
    <div class="row between"><button class="plain late55" type="button" id="removeTask55" ${creating?'hidden':''}>Удалить</button>
    <button class="primary" type="submit">Сохранить</button></div></form>`;
  document.body.append(dialog);
  dialog.onclose=()=>dialog.remove();
  const form=dialog.querySelector('form');
  form.onsubmit=event=>{
    event.preventDefault();
    const values=new FormData(form);
    const subject=values.get('subject').trim();
    if(!subject)return;
    const updated={...task,kind:values.get('kind'),subject,description:values.get('description').trim(),
                   date:values.get('deadline'),time:values.get('clock')};
    dialog.close();
    const tasks=readTasks();
    if(creating){
      updated.id=tasks.reduce((max,t)=>Math.max(max,t.id),0)+1;
      showDone=false;
      updatePlanner([...tasks,updated]);
    } else updatePlanner(tasks.map(t=>t.id===id?updated:t));
  };
  dialog.querySelector('#removeTask55').onclick=()=>{
    if(confirm('Удалить задачу?')){
      dialog.close();
      updatePlanner(readTasks().filter(t=>t.id!==id));
    }
  };
  dialog.showModal();
}
