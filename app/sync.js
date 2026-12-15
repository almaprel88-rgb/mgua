// Only this app page can request navigation. The university WebView has no native bridge.
const campusHost = window.MguaHost || window.chrome?.webview;
const syncInterval = 15 * 60 * 1000;
let syncActive = false;
let syncStarted = 0;
let syncTimer;
let syncStage;
let syncInteractive = false;
let syncGeneration = 0;
let loginChecks = 0;

function hostCommand(action) {
  campusHost?.postMessage(action);
}
function syncStatus(message) {
  nativeStatus45 = message;
  const line = document.getElementById('sync-status');
  if (line) line.textContent = message;
}
function stopSync(message) {
  clearTimeout(syncTimer);
  syncActive = false;
  syncGeneration++;
  hostCommand('close');
  syncStatus(message);
}
function awaitJournal() {
  clearTimeout(syncTimer);
  if (!syncActive) return;
  if (Date.now() - syncStarted > 7 * 60 * 1000) {
    stopSync('Проверка завершена. Повторить её можно в разделе «Подключение».');
    return;
  }
  syncTimer = setTimeout(() => {
    hostCommand('read:' + syncGeneration);
    syncTimer = setTimeout(awaitJournal, 9000);
  }, 1550);
}
function beginSync(interactive = false) {
  if (!campusHost || (syncActive && !interactive)) return;
  syncGeneration++;
  syncInteractive = interactive;
  loginChecks = 0;
  syncActive = true;
  syncStarted = Date.now();
  syncStage = 'progress';
  syncStatus(interactive ? 'Войди на сайте МГЮА.' : 'Обновляем журнал…');
  hostCommand(interactive ? 'login' : 'progress');
  awaitJournal();
}
window.campusClosed = () => stopSync('Окно входа закрыто. Можно войти вручную.');
window.campusResult = (generation, value) => {
  if (!syncActive || generation !== syncGeneration) return;
  clearTimeout(syncTimer);
  let snapshot;
  try { snapshot = JSON.parse(value); } catch (_) {}
  const kind = snapshot?.kind;
  if (kind === 'login' && !syncInteractive && ++loginChecks >= 3) {
    stopSync('Сессия завершилась. Войди в МГЮА, чтобы возобновить обновление.');
    return;
  }
  if (kind === 'dashboard' || kind === 'journal' || kind === 'partial' ||
      kind === 'progress' || kind === 'schedule') {
    if (syncInteractive) {
      hostCommand('hide');
      syncInteractive = false;
      syncStatus('Вход выполнен. Обновляем журнал…');
    }
    if (kind === 'dashboard') {
      hostCommand(syncStage);
    } else if (kind !== 'journal') {
      if (!acceptCampus45(snapshot)) syncStatus('Не удалось прочитать часть данных.');
      if (kind === 'schedule') {
        if (view === 'home') render();
        stopSync(nativeStatus45);
        return;
      }
      if (kind === 'progress') {
        syncStage = 'schedule';
        hostCommand('schedule');
      }
    }
  }
  if (syncStage === 'progress' && !syncInteractive && Date.now() - syncStarted > 300000) {
    syncStage = 'schedule';
    hostCommand('schedule');
  }
  awaitJournal();
};
function openCampus45() {
  if (campusHost) beginSync(true);
  else window.open('https://lk.msal.ru/progress','_blank','noopener');
}
function startCampusSync() {
  if (!campusHost) return;
  const first = !localStorage.getItem('mgua.firstLoginShown');
  localStorage.setItem('mgua.firstLoginShown','1');
  beginSync(first && !campus40.last45?.progress);
  const refresh = () => {
    if (Date.now() - syncStarted < syncInterval) return;
    if (syncActive) stopSync('Возобновляем обновление…');
    beginSync();
  };
  setInterval(refresh, 15000);
  document.addEventListener('visibilitychange', () => { if (!document.hidden) refresh(); });
}
