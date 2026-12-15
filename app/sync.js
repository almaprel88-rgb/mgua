// Only the local page can request navigation. Neither remote page has a native bridge.
const campusHost = window.MguaHost || window.chrome?.webview;
const syncInterval = 15 * 60 * 1000;
const journalTask = {command:'read'};
const scheduleTask = {command:'timetable'};
const ratingTask = {command:'timetable'};
let syncActive = false;
let syncStarted = 0;
let syncInteractive = false;
let requestNumber = 0;
let scheduleStarted = false;
let scheduleFallback = false;

function hostCommand(action) {
  campusHost?.postMessage(action);
}
function syncStatus(message) {
  nativeStatus45 = message;
  const line = document.getElementById('sync-status');
  if (line) line.textContent = message;
}
function cancelRead(task) {
  clearTimeout(task.timer);
  task.id = null;
}
function stopSync(message) {
  cancelRead(journalTask);
  cancelRead(scheduleTask);
  cancelRead(ratingTask);
  syncActive = false;
  hostCommand('close');
  syncStatus(message);
}
function queueRead(task, delay) {
  cancelRead(task);
  if (!syncActive || task.done) return;
  task.timer = setTimeout(() => {
    if (Date.now() - syncStarted > 7 * 60 * 1000) {
      stopSync('Проверка завершена. Повторить её можно в разделе «Подключение».');
      return;
    }
    task.id = ++requestNumber;
    task.timer = setTimeout(() => queueRead(task, 150), 4000);
    const command = task === scheduleTask && scheduleFallback ? 'read' : task.command;
    hostCommand(command + ':' + task.id);
  }, delay);
}
function beginSync(interactive = false) {
  if (!campusHost || (syncActive && !interactive)) return;
  if (syncActive) stopSync('');
  for (const task of [journalTask,scheduleTask,ratingTask]) {
    task.done = false;
    task.received = false;
    task.waits = 0;
  }
  ratingTask.started = 0;
  syncInteractive = interactive;
  scheduleStarted = false;
  scheduleFallback = false;
  syncActive = true;
  syncStarted = Date.now();
  syncStatus(interactive ? 'Войди на сайте МГЮА.' : 'Обновляем журнал и расписание…');
  hostCommand(interactive ? 'login' : 'progress');
  queueRead(journalTask, 120);
}
function startSchedule() {
  if (scheduleStarted) return;
  scheduleStarted = true;
  scheduleTask.started = Date.now();
  hostCommand('parallel');
  queueRead(scheduleTask, 140);
}
function startRating(useJournal) {
  ratingTask.command = useJournal ? 'read' : 'timetable';
  ratingTask.started = Date.now();
  ratingTask.waits = 0;
  ratingTask.done = false;
  hostCommand(useJournal ? 'profile' : 'info');
  queueRead(ratingTask, 150);
}
function acceptRating(value) {
  if (!/^\d+(?:[.,]\d+)?$/.test(value)) return false;
  const previous = campus40;
  const data = data40();
  campus40 = {...campus40,
    data:{...data,profile:{...data.profile,rating:value}},
    last45:{...campus40.last45,rating:new Date().toISOString()}
  };
  if (!saveCampus40()) { campus40 = previous; return false; }
  if (view === 'home' || (view === 'campus' && ['overview','profile','sync'].includes(campusTab40))) render();
  return true;
}
function completeTask(task) {
  cancelRead(task);
  task.done = true;
  if (task===scheduleTask && task.received) startRating(scheduleFallback);
  if (!journalTask.done || !scheduleTask.done) return;
  // Some portals keep authorization in per-tab storage. Retry there once.
  if (!scheduleTask.received && !scheduleFallback && journalTask.received) {
    scheduleFallback = true;
    scheduleTask.done = false;
    scheduleTask.waits = 0;
    scheduleTask.started = Date.now();
    hostCommand('schedule');
    queueRead(scheduleTask, 140);
    return;
  }
  if (!ratingTask.started) startRating(true);
  if (!ratingTask.done) return;
  if (!ratingTask.received && ratingTask.command==='timetable' && journalTask.received) {
    startRating(true);
    return;
  }
  const message = journalTask.received && scheduleTask.received
    ? 'Журнал и расписание обновлены.'
    : journalTask.received ? 'Журнал обновлён. Расписание пока недоступно.'
    : scheduleTask.received ? 'Расписание обновлено. Журнал пока недоступен.'
    : 'Не удалось обновить данные. Проверь подключение к МГЮА.';
  stopSync(message + (ratingTask.received ? '' : ' Рейтинг пока недоступен.'));
}
window.campusClosed = () => stopSync('Окно входа закрыто. Можно войти вручную.');
window.campusResult = (id, value) => {
  const task = [journalTask,scheduleTask,ratingTask].find(item=>item.id===id);
  if (!syncActive || !task || task.done) return;
  cancelRead(task);
  let snapshot;
  try { snapshot = JSON.parse(value); } catch (_) {}
  const kind = snapshot?.kind;
  const elapsed = Date.now() - syncStarted;
  if (task === ratingTask) {
    if (kind === 'rating') {
      task.received = acceptRating(snapshot.value);
      completeTask(task);
      return;
    }
    if (Date.now()-task.started > 8000 || (kind==='login' && task.waits>=5)) {
      completeTask(task);
      return;
    }
  } else if (task === scheduleTask) {
    if (kind === 'schedule') {
      task.received = acceptCampus45(snapshot);
      if (view === 'home') render();
      if (!journalTask.done) syncStatus('Расписание получено. Загружаем оценки…');
      completeTask(task);
      return;
    }
    if (Date.now()-task.started > 18000 || (kind==='login' && task.waits>=5)) {
      completeTask(task);
      return;
    }
  } else {
    if (kind === 'login' && !syncInteractive && elapsed >= 4000) {
      stopSync('Сессия завершилась. Войди в МГЮА, чтобы возобновить обновление.');
      return;
    }
    if (['dashboard','journal','partial','progress'].includes(kind)) {
      if (syncInteractive) {
        hostCommand('hide');
        syncInteractive = false;
      }
      startSchedule();
      task.waits = 0;
      if (kind === 'dashboard') {
        hostCommand('progress');
        queueRead(task, 800);
        return;
      }
      if (snapshot.data?.subjects?.length || snapshot.missing) {
        const accepted = acceptCampus45({...snapshot,kind:kind==='journal'?'partial':kind});
        if (accepted && snapshot.data?.subjects?.length) task.received = true;
        if (kind==='progress') {
          if (!scheduleTask.done) syncStatus('Журнал получен. Загружаем расписание…');
          completeTask(task);
          return;
        }
      }
      syncStatus('Загружаем модули и оценки за занятия…');
      queueRead(task, 70);
      return;
    }
    if (!syncInteractive && elapsed > 12000) startSchedule();
    if (!syncInteractive && elapsed > 300000) {
      completeTask(task);
      return;
    }
  }
  if (snapshot?.busy) task.waits = 0;
  const backoff = Math.min(1250, 120 * Math.pow(1.55, Math.min(task.waits++, 6)));
  queueRead(task, snapshot?.busy ? 100 : backoff);
};
function openCampus45() {
  if (campusHost) beginSync(true);
  else window.open('https://lk.msal.ru/progress','_blank','noopener');
}
function startCampusSync() {
  if (!campusHost) return;
  let first = true;
  try {
    first = !localStorage.getItem('mgua.firstLoginShown');
    localStorage.setItem('mgua.firstLoginShown','1');
  } catch (_) {}
  beginSync(first && !campus40.last45?.progress);
  const refresh = () => {
    if (Date.now() - syncStarted < syncInterval) return;
    if (syncActive) stopSync('Возобновляем обновление…');
    beginSync();
  };
  setInterval(refresh, 15000);
  document.addEventListener('visibilitychange', () => { if (!document.hidden) refresh(); });
}
