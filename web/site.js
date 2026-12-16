// Web / iPhone PWA integration. Sync runs directly through the MGUA server (no Scriptable needed).
const webStandalone = navigator.standalone || matchMedia('(display-mode: standalone)').matches;
const webInstall = document.getElementById('web-install');
const webAgenda = homeSchedule52;
const webIcon = '<img src="./icon-180.png" alt="" width="54" height="54">';
if (webInstall) webInstall.hidden = webStandalone;
let webPrompt = null;
window.addEventListener('beforeinstallprompt', e => { e.preventDefault(); webPrompt = e; });
window.addEventListener('appinstalled', () => { if (webInstall) webInstall.hidden = true; webPrompt = null; });

function webHelp() {
  if (webPrompt) {
    webPrompt.prompt();
    webPrompt = null;
    return;
  }
  const dialog = document.createElement('dialog');
  dialog.className = 'theme-dialog web-help';
  dialog.innerHTML = `<div class="web-title">${webIcon}<div><small>МГЮА · iPhone и браузер</small>
    <h2>Добавить на экран «Домой»</h2></div>
    <button class="plain" aria-label="Закрыть" onclick="this.closest('dialog').close()">✕</button></div>
    <p>Оценки, расписание и рейтинг теперь обновляются через личный сервер — Scriptable больше не нужен.</p>
    <ol>
      <li>Открой этот сайт в <b>Safari</b>.</li>
      <li>Нажми кнопку <b>«Поделиться»</b> (квадрат со стрелкой вверх) → <b>«На экран „Домой“»</b>.</li>
      <li>Нажми <b>«Добавить»</b> — откроется как обычное приложение iPhone.</li>
    </ol>
    <button class="primary wide" onclick="this.closest('dialog').close();setCampus40('sync')">Открыть подключение ›</button>`;
  document.body.appendChild(dialog);
  dialog.addEventListener('close', () => dialog.remove(), { once: true });
  dialog.showModal();
}

homeSchedule52 = function() {
  if (campus40.last45?.schedule) return webAgenda();
  const hasProfile = !!getServerToken();
  const action = hasProfile
    ? '<button class="primary wide" onclick="setCampus40(\'sync\')">Подключить МГЮА ›</button>'
    : '<button class="primary wide" onclick="openProfileDialog()">Войти в профиль ›</button>';
  return webAgenda().replace(/<div class="home-state52">[\s\S]*$/, `<div class="home-state52">
    <b>${hasProfile ? 'Личный кабинет' : 'Войди в свой профиль'}</b>
    <div id="sync-status" role="status">${esc(nativeStatus45 || 'После входа здесь появятся расписание, оценки и рейтинг.')}</div>
    </div>${action}</div>`);
};

updatePanel42 = function() {
  return `<div class="card"><h3>МГЮА · Серверная версия</h3>
    <p class="note">Оценки, модули, расписание и рейтинг синхронизируются через твой сервер каждые 15 минут.</p>
    <button class="primary wide" onclick="setCampus40('sync')">Подключение и профиль</button>
    ${webStandalone ? '' : '<button class="plain wide" onclick="webHelp()">Добавить на экран «Домой»</button>'}</div>`;
};

function webTint() {
  const m = document.querySelector('meta[name="theme-color"]');
  if (m) m.content = document.documentElement.dataset.theme === 'dark' ? '#171525' : '#f6f5fc';
}
webTint();
new MutationObserver(webTint).observe(document.documentElement, { attributeFilter: ['data-theme'] });
if ('serviceWorker' in navigator) {
  navigator.serviceWorker.register('./sw.js', { updateViaCache: 'none' }).catch(() => {});
}
