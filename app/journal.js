(function(){
'use strict';
if(location.origin!=='https://lk.msal.ru')return JSON.stringify({kind:'waiting',message:'Ожидание входа на официальный сайт'});
const clean=s=>String(s||'').replace(/\u00a0/g,' ').replace(/\s+/g,' ').trim();
// Discard the cache on each read. No DOM references survive a navigation.
const labels=new WeakMap(), rows=new WeakMap();
function text(e){
 if(!e)return '';
 if(!labels.has(e))labels.set(e,clean(e.tagName==='OPTION'?e.textContent:e.innerText));
 return labels.get(e);
}
function lines(e){
 if(!rows.has(e))rows.set(e,String(e.innerText||'').split(/\n+/).map(clean).filter(Boolean));
 return rows.get(e);
}
let elements;
const all=()=>elements ||= [...document.body.querySelectorAll('*')].filter(e=>e.getClientRects().length&&getComputedStyle(e).visibility!=='hidden'&&!['SCRIPT','STYLE','INPUT','TEXTAREA','SELECT','OPTION'].includes(e.tagName));
const unique=(a,key)=>[...new Map(a.map(x=>[key(x),x])).values()];
const assessment=/(зач[её]т\s+с\s+оценкой|дифференцированный\s+зач[её]т|зач[её]т|экзамен|семинар)/i;
const summary=/(зач[её]т\s+с\s+оценкой|дифференцированный\s+зач[её]т|зач[её]т|экзамен|семинар)\s*[•·●]?\s*Текущий\s+результат\s*:\s*(\d+(?:[.,]\d+)?)\s*[•·●]?\s*(не\s+допущен(?:а)?|допущен(?:а)?)/i;
const waiting=(message,busy=false)=>JSON.stringify({kind:'waiting',message,busy});
if(!document.body||document.readyState==='loading')return waiting('Загрузка страницы');
if(document.querySelector('input[type=password]') || /Вход в личный кабинет/i.test(text(document.body)))return JSON.stringify({kind:'login'});
if(location.pathname.replace(/\/$/,'')==='/info'){
 const info=document.getElementById('user-info') || document.querySelector('main');
 const label=info && [...info.querySelectorAll('div,dt,span,th')].find(e=>
   e.getClientRects().length && /^Рейтинг\s*:?$/i.test(text(e)));
 const value=text(label?.nextElementSibling);
 const match=value.match(/^(\d+(?:[.,]\d+)?)\s*балл(?:а|ов)?$/i);
 if(match)return JSON.stringify({kind:'rating',value:match[1]});
 return waiting('Ожидание рейтинга');
}
// Only synchronization state, no credentials or educational data, is stored on the site.
const semesterKey='ippu.semester.sync47';
const readState=()=>{try{return JSON.parse(sessionStorage.getItem(semesterKey)||'null')}catch(_){return window.__ippuSem47||null}};
const putState=v=>{window.__ippuSem47=v;try{if(v)sessionStorage.setItem(semesterKey,JSON.stringify(v));else sessionStorage.removeItem(semesterKey)}catch(_){}};
const exactSem=(e,n)=>new RegExp('^'+n+'(?:\\s*[-–]?\\s*(?:й|ый))?\\s*семестр\\s*[⌄▼▾›]?$','i').test(text(e));
const numberSem=(e,n)=>new RegExp('^'+n+'(?:\\s*[-–]?\\s*(?:й|ый))?\\s*$','i').test(text(e));
const periodRx=/Журнал\s+успеваемости\s+за\s*(\d+)\s*курс\s*[⌄▼▾›]?\s*(\d+)\s*семестр/i;
function headingText47(e){let t=text(e);if(!e)return t;for(const sel of e.querySelectorAll('select')){const full=clean(sel.innerText),chosen=clean(sel.selectedOptions[0]?.textContent);if(full&&chosen)t=t.replace(full,chosen);}return t;}
function heading47(){return all().filter(e=>/Журнал\s+успеваемости/i.test(text(e))&&periodRx.test(headingText47(e))).sort((a,b)=>text(a).length-text(b).length)[0]||null;}
function semesterAnchor47(current){
 const h=heading47();if(!h)return null;
 const els=[...h.querySelectorAll('*'),h].filter(e=>e.getClientRects().length);
 const selects=[...h.querySelectorAll('select')].filter(e=>e.getClientRects().length);if(selects.length){const sel=selects.find(e=>/семестр|semester/i.test([e.name,e.id,e.getAttribute('aria-label'),...Array.from(e.options).map(o=>o.textContent)].join(' ')))||(selects.length>=2?selects[selects.length-1]:null);if(sel)return sel;}
 const explicit=els.filter(e=>exactSem(e,current)&&![...e.children].some(c=>exactSem(c,current)));
 if(explicit.length)return explicit[explicit.length-1];
 const numeric=els.filter(e=>numberSem(e,current)&&![...e.children].some(c=>numberSem(c,current)));
 // When course and semester are both "1", the semester control is the last one in the heading.
 return numeric[numeric.length-1]||null;
}
function control47(e,heading){let a=e;for(let i=0;i<4&&a&&a!==heading;i++,a=a.parentElement){if(a.matches('button,[role=button],[role=combobox],[aria-haspopup],select')||getComputedStyle(a).cursor==='pointer')return a;}return e;}
function chooseOption47(st){
 const target=st.target,anchor=st.anchor;if(!anchor||!window.__ippuBefore47)return false;
 const candidates=all().filter(e=>(exactSem(e,target)||numberSem(e,target))&&![...e.children].some(c=>exactSem(c,target)||numberSem(c,target)));
 const eligible=[];for(const e of candidates){
  if(window.__ippuBefore47?.has(e))continue;
  const h=heading47();if(h&&h.contains(e)&&!e.closest('[role=option],[role=menuitem],[role=listbox],ul,li')){
    // Newly displayed items inside a custom dropdown may still live in the heading, but exclude the course control.
    const r=e.getBoundingClientRect();if(r.top<anchor.bottom-3)continue;
  }
  const r=e.getBoundingClientRect(),dx=Math.abs((r.left+r.right)/2-anchor.x),dy=Math.max(0,anchor.top-r.bottom,r.top-anchor.bottom);
  const menu=e.closest('[role=option],[role=menuitem],[role=listbox],li,[class*=dropdown],[class*=menu],[class*=option],[class*=select]');
  if(dx>250||dy>270||(!menu&&!exactSem(e,target)&&dx>120))continue;
  const a=e.closest('button,[role=option],[role=menuitem],li,[role=button],a')||e;
  if(a.href&&new URL(a.href,location.href).origin!==location.origin)continue;
  if(a.closest('form')&&!a.closest('[role=listbox]')&&a.matches('button[type=submit]'))continue;
  eligible.push({a,rank:dx+dy+(menu?0:60)+(exactSem(e,target)?0:10)});
 }
 eligible.sort((a,b)=>a.rank-b.rank);
 if(!eligible.length)return false;
 eligible[0].a.click();return true;
}
function selectSemester47(current,st){
 const h=heading47(),e=semesterAnchor47(current);
 if(st.menuOpen&&!window.__ippuBefore47){st.menuOpen=false;}
 if(st.menuOpen){if(chooseOption47(st)){st.menuOpen=false;st.clicked=Date.now();return 'selected';}if(Date.now()-st.opened<6500)return 'menu-wait';st.menuOpen=false;return 'manual';}
 if(!h||!e)return 'not-found';
 const ctl=control47(e,h);
 for(const sel of h.querySelectorAll('select')){
  if(!sel.getClientRects().length)continue;
  const opts=[...sel.options];const cur=opts[sel.selectedIndex],next=opts.find(o=>exactSem(o,st.target)||numberSem(o,st.target));
  const specific=opts.some(o=>/семестр/i.test(text(o)||o.textContent))||/семестр|semester/i.test([sel.name,sel.id,sel.getAttribute('aria-label')].join(' '))||sel===ctl;
  if(specific&&cur&&next&&(exactSem(cur,current)||numberSem(cur,current))){sel.value=next.value;sel.dispatchEvent(new Event('input',{bubbles:true}));sel.dispatchEvent(new Event('change',{bubbles:true}));st.clicked=Date.now();return 'selected';}
 }
 const r=ctl.getBoundingClientRect();st.anchor={x:(r.left+r.right)/2,top:r.top,bottom:r.bottom};window.__ippuBefore47=new WeakSet(all());st.menuOpen=true;st.opened=Date.now();ctl.click();return 'opened';
}
// Read-only accordion traversal, limited to identified journal headers.
const moduleRx=/^(?:БМ|М|Блок\s*модул[ья]|Базовый\s+модуль|Модуль)\s*\d+(?:[.\-]\d+)?(?:\s|$)/i;
const moduleSummary=/Текущий\s+результат\s*:\s*(\d+(?:[.,]\d+)?)\s*[•·●]?\s*(?:Результат\s+ликвидации\s+задолженности\s*:\s*(\d+(?:[.,]\d+)?)\s*[•·●]?\s*)?(не\s+допущен(?:а)?|допущен(?:а)?)/i;
const detailLabel=/Текущий результат по дисциплине|Примечание|Результат ликвидации задолженности|Текущий результат по модулю|Баллы за пропущенные занятия/i;
const status49=s=>/^не\s+допущ/i.test(s)?'Не допущен':'Допущен';
const visible49=e=>!!e?.getClientRects().length&&getComputedStyle(e).visibility!=='hidden';
const count49=(e,re)=>[...text(e).matchAll(new RegExp(re.source,'gi'))].length;
function card49(header,re){let card=header;for(let i=0;i<7&&card.parentElement&&card.parentElement!==document.body;i++){const p=card.parentElement;if(p.matches('main,[role=main],form,nav')||p.querySelector('h1,h2')||text(p).length>65000||count49(p,re)!==1)break;card=p;}return card;}
function toggle49(header,card,re){
 let chain=[];for(let e=header,i=0;e&&i<5;i++,e=e.parentElement){if(e===card&&detailLabel.test(text(e).replace(moduleSummary,'')))break;chain.push(e);if(e===card)break;}
 // Only elements inside the known header. Do not submit forms or follow links.
 const safe=e=>visible49(e)&&!e.closest('a[href],form')&&!e.matches('input,select,button[type=submit],button[type=reset]')&&e.getAttribute('aria-expanded')!=='true';
 for(const e of chain){const candidates=[e,...e.querySelectorAll('[aria-expanded=false],summary,[role=button],button,[class*=header],[class*=Header],[class*=toggle],[class*=accordion],[class*=collapse],[class*=chevron],[class*=arrow]')];for(const c of candidates){if(!safe(c)||text(c).length>900)continue;if(c.matches('summary,[aria-expanded=false]')||c.matches('button,[role=button]')&&re.test(text(c))||re.test(text(c))&&/header|toggle|accordion|collapse/i.test(String(c.className))||getComputedStyle(c).cursor==='pointer'&&re.test(text(c)))return c;}}
 // Sites often use an unlabelled div header with a chevron.
 for(const e of chain){if(!safe(e)||!re.test(text(e))||text(e).length>900)continue;if(e.querySelector('svg,[class*=chevron],[class*=arrow],i[class*=angle]')||e.onclick)return e;}
 return null;
}
function value49(v,label){for(let i=0;i<v.length;i++){let m=v[i].match(label);if(!m)continue;let tail=clean(v[i].slice(m.index+m[0].length)).replace(/^[:•\s]+/,'');if(/^\d+(?:[.,]\d+)?$/.test(tail))return tail.replace(',','.');if(!tail&&/^\d+(?:[.,]\d+)?$/.test(v[i+1]||''))return v[i+1].replace(',','.');}return '';}
function note49(v){for(let i=0;i<v.length;i++){const m=v[i].match(/^Примечание\s*:?\s*(.*)$/i);if(!m)continue;const n=m[1]||v[i+1]||'';if(n&&!detailLabel.test(n)&&!moduleRx.test(n))return n.slice(0,1000);}return '';}
function lessons49(card,name,period,module=''){
 const result=[];
 for(const node of card.querySelectorAll('*')){
  if(!visible49(node))continue;
  // A lesson has a date, an optional teacher line and a mark or absence.
  const v=lines(node);
  if(v.length<2 || v.length>3)continue;
  const date=v[0].match(/^(\d{1,2})\.(\d{1,2})\.(20\d{2})$/);
  const value=v[v.length-1];
  if(!date || !/^(?:\d+(?:[.,]\d+)?|пропуск)$/i.test(value))continue;
  const teacher=v.length===3?v[1]:'';
  if(teacher.length>160 || /^\d{1,2}\.\d{1,2}\.\d{4}$/.test(teacher))continue;
  let topic='';
  for(let p=node.parentElement,i=0;p&&p!==card&&i<5;p=p.parentElement,i++){
   const a=lines(p);
   if(a.indexOf(v[0])<=0)continue;
   const title=a[0];
   if(title.length<350 && !moduleRx.test(title) && !detailLabel.test(title) &&
      !/^\d|Текущий результат/i.test(title) && !summary.test(title)){
    topic=title.replace(/\s*[•·]\s*(?:не\s+)?допущен(?:а)?\s*$/i,'');
    break;
   }
  }
  result.push({subject:name,value:value.replace(',','.'),period,
    date:[date[3],date[2].padStart(2,'0'),date[1].padStart(2,'0')].join('-'),
    type:teacher?'Занятие · '+teacher:'Занятие',module,topic});
 }
 return unique(result,x=>[x.date,x.value,x.type,x.module,x.topic].join('|'));
}
function modules49(card){
 const out=[];
 const buttons=card.querySelectorAll('button[type=button],[role=button]');
 for(const button of buttons){
  const label=text(button);
  if(!visible49(button) || summary.test(label))continue;
  const m=label.match(moduleSummary);
  if(!m || !m.index)continue;
  const title=clean(label.slice(0,m.index)).replace(/[•·●]\s*$/,'').trim();
  if(!title || title.length>180 || (!moduleRx.test(title) && !m[2]))continue;
  const parent=button.parentElement;
  const body=parent!==card && count49(parent,moduleSummary)===1?parent:button;
  out.push({title,m,e:button,body});
 }
 if(out.length)return unique(out,x=>x.title);
 // Older pages use non-button accordion headings.
 for(const leaf of card.querySelectorAll('*')){
  if(!visible49(leaf)||!moduleSummary.test(text(leaf))||
     [...leaf.children].some(c=>moduleSummary.test(text(c))))continue;
  for(let e=leaf,i=0;e&&e!==card&&i<7;e=e.parentElement,i++){
   const m=text(e).match(moduleSummary);
   if(!m||!m.index)continue;
   const title=clean(text(e).slice(0,m.index));
   if(!moduleRx.test(title)||title.length>180)continue;
   let body=e;
   while(body.parentElement && body.parentElement!==card){
    const parent=body.parentElement;
    if(count49(parent,moduleSummary)!==1 || count49(parent,summary)>0)break;
    body=parent;
   }
   out.push({title,m,e,body});
   break;
  }
 }
 return unique(out,x=>x.title);
}
function gather49(records,period,sig,allow){
 let state=window.__ippuDetail49;if(!state||state.period!==period||state.sig!==sig)state=window.__ippuDetail49={period,sig,subjects:{},attempts:{},started:Date.now(),lastClick:0};
 const now=Date.now(),within=allow&&now-state.started<120000;let actions=[];
 for(const rec of records){const {name,e}=rec,card=card49(e,summary),v=lines(card),prior=state.subjects[name]||{note:'',bars:'',modules:[],grades:[],expanded:false};const mods=modules49(card);const expanded=v.some(t=>/Текущий результат по дисциплине|^Примечание/i.test(t))||mods.length>0;
  if(expanded){prior.expanded=true;prior.note=note49(v);prior.bars=value49(v,/Текущий результат по дисциплине(?:\s*\(для БАРС\))?/i);
   for(const {title,m,e:header,body} of mods){let old=prior.modules.find(x=>x.title===title)||{title,grades:[]};let ls=lines(body);const lessons=lessons49(body,name,period,title);const open=ls.some(t=>/^Баллы за пропущенные занятия|^Текущий результат по модулю/i.test(t))||lessons.length>0;const mod={...old,title,current:m[1].replace(',','.'),debt:(m[2]||'').replace(',','.'),admission:status49(m[3]),expanded:!!old.expanded||open};if(open){mod.missed=value49(ls,/^Баллы за пропущенные занятия/i);mod.result=value49(ls,/^Текущий результат по модулю/i);mod.grades=lessons;}prior.modules=prior.modules.filter(x=>x.title!==title).concat(mod);if(!open&&!old.expanded){const btn=toggle49(header,body,moduleSummary);if(btn)actions.push({key:name+'|'+title,subject:name,module:title,btn});}}
   if(!mods.length)prior.grades=lessons49(card,name,period);
  }else if(!prior.expanded){const btn=toggle49(e,card,summary);if(btn)actions.push({key:name,subject:name,btn});}
  // Reopen an exclusive subject accordion if its module still needs reading.
  if(!expanded&&prior.expanded&&prior.modules.some(m=>!m.expanded&&!state.attempts[name+'|'+m.title])){const btn=toggle49(e,card,summary);if(btn)actions.push({key:name+'|reopen',subject:name,btn});}
  state.subjects[name]=prior;
 }
 // Give an opening panel time to render. Never toggle the same slow panel immediately.
 if(within){
  if(state.pending){
   const {subject,module}=state.pending;
   const detail=state.subjects[subject];
   const ready=module ? detail?.modules.some(m=>m.title===module && m.expanded) : detail?.expanded;
   if(!ready && now-state.lastClick<1300)return {waiting:true};
   state.pending=null;
  }
  const next=actions.find(a=>!state.attempts[a.key]) ||
             actions.find(a=>state.attempts[a.key]===1);
  if(next){
   state.attempts[next.key]=(state.attempts[next.key]||0)+1;
   state.lastClick=now;
   state.pending={subject:next.subject,module:next.module};
   next.btn.click();
   return {waiting:true};
  }
  if(state.lastClick&&now-state.lastClick<320)return {waiting:true};
 }
 return {subjects:state.subjects,partial:Object.values(state.subjects).some(x=>!x.expanded||x.modules.some(m=>!m.expanded))};
}

const path=location.pathname.replace(/\/$/,'');
if(path==='/progress'){
 const heading=heading47();const periodMatch=headingText47(heading).match(periodRx);
 if(!periodMatch){const st=readState();if(st?.menuOpen&&chooseOption47(st)){st.menuOpen=false;st.clicked=Date.now();putState(st);}return waiting('Ожидание журнала / выбора семестра');}
 if (!window.__mguaJournal) { window.__mguaJournal=true; if (!readState()?.firstSaved) putState(null); }
 const period=`${periodMatch[1]} курс, ${periodMatch[2]} семестр`,subjects=[],admissions=[],grades=[],records=[];const course=Number(periodMatch[1]),sem=Number(periodMatch[2]);
 for(const leaf of all().filter(e=>summary.test(text(e))&&![...e.children].some(c=>summary.test(text(c))))){
  let found=null;for(let e=leaf,i=0;e&&e!==document.body&&i<9;e=e.parentElement,i++){
   const s=text(e),m=s.match(summary);if(!m||m.index===0)continue;let name=clean(s.slice(0,m.index)).replace(/[@⌄▼▾›•·]+\s*$/,'').trim();
   if(!name||name.length>210||/Журнал успеваемости|Личный кабинет|Текущий результат|Результат ликвидации|^М\d|^Модуль/i.test(name))continue;
   found={name,m,e};break;
  }
  if(!found)continue;const {name,m,e}=found;
  const status=m[3].toLowerCase().startsWith('не')?'Не допущен':'Допущен';
  subjects.push({name,period,type:m[1],current:m[2].replace(',','.'),admission:status});admissions.push({subject:name,status,period,note:`${m[1]} · Текущий результат: ${m[2]}`});
  records.push({name,e});
  const detail=card49(e,summary);
  const f=text(detail).match(/(?:Итоговая\s+оценка|Оценка\s+за\s+(?:экзамен|зач[её]т))\s*:\s*([2-5])(?:\s|$|[•·])/i);if(f)grades.push({subject:name,value:f[1],period,type:'Итоговая оценка'});
  grades.push(...lessons49(detail,name,period));
 }
 const subj=unique(subjects,x=>x.name);if(!subj.length){
  if(!window.__journalOpened){window.__journalOpened=true;return JSON.stringify({kind:'journal'});}
  return waiting('Журнал открыт, но карточки пока не распознаны');
 }
 const now=Date.now(),sig=JSON.stringify(subj.map(x=>[x.name,x.current,x.admission]).sort());let st=readState();
 // Do not expand stale journal cards immediately after a semester switch.
 if(st?.firstSaved&&sem===st.target&&sig===st.firstSig){
  if(now-st.started<12000)return waiting('Ожидание обновления карточек другого семестра');
  putState(null);
  return JSON.stringify({kind:'progress',missing:period,data:{subjects:[]}});
 }
 if((!st?.firstSaved || sem===st.target) && window.__previewPeriod!==period){
  window.__previewPeriod=period;
  return JSON.stringify({kind:'journal',period,preview:true,
   data:{subjects:subj,admissions:unique(admissions,x=>x.subject),grades:[]}});
 }
 let detailResult={subjects:{},partial:true};
 if(!st?.firstSaved||sem===st.target){detailResult=gather49(records,period,sig,true);if(detailResult.waiting)return waiting('Автоматически открываю дисциплины и модули за '+period+'…',true);}
 for(const x of subj){const d=detailResult.subjects[x.name];if(!d)continue;x.detail49=JSON.stringify(d);if(d.note)admissions.find(a=>a.subject===x.name).note=d.note;const extra=[...d.grades,...d.modules.flatMap(m=>m.grades||[])];if(extra.length){const keys=new Set(extra.map(g=>[g.date,g.value,g.type].join('|')));for(let i=grades.length-1;i>=0;i--)if(grades[i].subject===x.name&&keys.has([grades[i].date,grades[i].value,grades[i].type].join('|')))grades.splice(i,1);grades.push(...extra);}}
 const snapshot={kind:'progress',period,detailsPartial:detailResult.partial,data:{subjects:subj,admissions:unique(admissions,x=>x.subject),grades:unique(grades,x=>[x.subject,x.date,x.value,x.type,x.module,x.topic].join('|'))}};
 if(!st||st.course!==course||(!st.firstSaved&&sem!==st.first)||now-st.started>600000){st={course,first:sem,target:sem%2===0?sem-1:sem+1,started:now,lastAction:0,firstSig:sig,initialAt:now};putState(st);return waiting('Проверка загрузки журнала за '+period);}
 if(!st.firstSaved&&sem===st.first){if(sig!==st.firstSig){st.firstSig=sig;st.initialAt=now;putState(st);return waiting('Обновление карточек за '+period);}if(now-st.initialAt<220)return waiting('Проверка карточек за '+period);st.firstSaved=true;st.started=now;putState(st);return JSON.stringify({...snapshot,kind:'partial',message:'Получен '+period+'. Загружается другой семестр…'});}
 if(sem===st.target){
  if(!st.arrived||st.lastSig!==sig){st.arrived=now;st.lastSig=sig;putState(st);return waiting('Ожидание загрузки карточек за '+period);}
  if(now-st.arrived<350)return waiting('Загрузка данных за '+period);
  putState(null);
  return JSON.stringify({...snapshot,message:'Получен '+period+'. Оба семестра получены.'});
 }
 if(sem!==st.first)return waiting('Выбран другой учебный период. Ожидание нужного семестра.');
 if(st.arrived){st.arrived=0;st.lastSig='';putState(st);}
 if(now-st.started>45000||st.manual){putState(null);return JSON.stringify({kind:'progress',missing:st.target+' семестр',message:'Не удалось автоматически открыть '+st.target+' семестр. Следующая синхронизация повторит попытку.',data:{subjects:[]}});}
 if(now-st.lastAction>180&&(!st.clicked||now-st.clicked>3500)){
  st.lastAction=now;const result=selectSemester47(sem,st);if(result==='manual'||result==='not-found')st.manual=true;putState(st);
 }
 return waiting('Переключение на '+st.target+' семестр',st.menuOpen);
}
if(path==='/schedule'){putState(null);window.__ippuDetail49=null;
 if(!/Расписание занятий/i.test(text(document.body)))return waiting('Ожидание расписания');
 const months=['января','февраля','марта','апреля','мая','июня','июля','августа','сентября','октября','ноября','декабря'];
 const dr=new RegExp('(?:^|\\s)(\\d{1,2})\\s+('+months.join('|')+')\\s+(20\\d{2})(?:\\s|$)','i'),tr=/\b(?:[01]\d|2[0-3]):[0-5]\d\b/g,els=all();const cx=e=>{let r=e.getBoundingClientRect();return (r.left+r.right)/2};let headers=[];
 for(const e of els){const s=text(e),m=s.match(dr);if(!m||s.length>75||[...e.children].some(c=>dr.test(text(c))))continue;headers.push({date:`${m[3]}-${String(months.indexOf(m[2].toLowerCase())+1).padStart(2,'0')}-${m[1].padStart(2,'0')}`,x:cx(e),y:e.getBoundingClientRect().bottom});}
 headers=unique(headers,x=>x.date);if(!headers.length)return waiting('Даты расписания пока не распознаны');
 const rows=[];for(const leaf of els.filter(e=>/^\d{2}:\d{2}$/.test(text(e))&&![...e.children].some(c=>/^\d{2}:\d{2}$/.test(text(c))))){
  for(let e=leaf,i=0;e&&e!==document.body&&i<9;e=e.parentElement,i++){
   const s=text(e),t=s.match(tr)||[];if(t.length>2||s.length>700)break;if(t.length!==2)continue;
   const l=lines(e),ri=l.findIndex(x=>/(?:Ауд\s*№?|аудитори[яи]|корпус)/i.test(x));if(ri<1)continue;
   const before=l.slice(0,ri).map(x=>x.replace(tr,'').trim()).filter(Boolean);let type='',sub=[];for(const v of before){if(!type&&/^(практическ|лекци|семинар|лаборатор|экзамен|консультаци)/i.test(v)){type=v;continue;}sub.push(v);}
   const subject=sub.join(' ');if(!subject||subject.length>230)continue;
   const nearest=headers.filter(h=>h.y<=e.getBoundingClientRect().top+16).sort((a,b)=>{const da=Math.abs(a.x-cx(e)),db=Math.abs(b.x-cx(e));return Math.abs(da-db)>40?da-db:b.y-a.y;})[0];if(!nearest)continue;
   rows.push({date:nearest.date,time:t.join('–'),subject,type,room:l[ri],teacher:l.slice(ri+1).filter(x=>!/^Подгруппа/i.test(x)).join(' ')});break;
  }
 }
 const schedule=unique(rows,x=>[x.date,x.time,x.subject,x.room,x.teacher].join('|'));
 if(!schedule.length)return waiting('Расписание открыто, но занятия не распознаны; пустой снимок не заменяет прежние данные');
 return JSON.stringify({kind:'schedule',period:headers.map(h=>h.date).sort().join(','),data:{schedule}});
}
// After login the dashboard exposes the personal navigation; do not interact with credentials or forms.
if(/Личный кабинет/i.test(text(document.body))&&(/Новости|Журнал успеваемости|Мероприятия/i.test(text(document.body))))return JSON.stringify({kind:'dashboard'});
return waiting('Ожидание авторизации');
})()
