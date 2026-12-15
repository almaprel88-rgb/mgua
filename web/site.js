// Browser-only integration. The companion owns the two university WebViews.
const webStandalone = navigator.standalone || matchMedia('(display-mode: standalone)').matches;
const webInstall = document.getElementById('web-install');
const webSyncView = syncView40;
const webAgenda = homeSchedule52;
const webIcon = '<img src="./icon-180.png" alt="" width="54" height="54">';
const webRun = '<a class="primary wide web-action" href="./iphone.html">Установить MGUA3</a><a class="plain wide web-action" href="scriptable:///run/MGUA3">Запустить MGUA3</a>';
const webLink = '<button class="primary wide" onclick="webHelp()">Войти в МГЮА</button>';
webInstall.hidden = webStandalone;
let webPrompt = null;
window.addEventListener('beforeinstallprompt', e => { e.preventDefault(); webPrompt = e; });
window.addEventListener('appinstalled', () => { webInstall.hidden = true; webPrompt = null; });

function webHelp(mode='login') {
  if (mode === 'install' && webPrompt) {
    webPrompt.prompt();
    webPrompt = null;
    return;
  }
  const login = mode === 'login';
  const dialog = document.createElement('dialog');
  dialog.className = 'theme-dialog web-help';
  dialog.innerHTML = `<div class="web-title">${webIcon}<div><small>МГЮА · iPhone</small>
    <h2>${login?'Личный кабинет':'Ярлык МГЮА'}</h2></div>
    <button class="plain" aria-label="Закрыть" onclick="this.closest('dialog').close()">✕</button></div>` +
    (login ? `<p>Для загрузки оценок, расписания и рейтинга один раз подключи Scriptable на iPhone.</p>
    <ol>
      <li>Установи <a href="https://apps.apple.com/ru/app/scriptable/id1405459188" target="_blank" rel="noopener noreferrer">Scriptable из App Store ↗</a>.</li>
      <li>Нажми «Установить MGUA3». Скопируй код и вставь его в новую команду Scriptable.</li>
      <li>Нажми ▶ в Scriptable. Войди в кабинет <b>lk.msal.ru</b>. После входа нажми «Готово».</li>
    </ol>${webRun}
    <p class="small">Данные появятся в окне Scriptable. Safari хранит задачи и прогресс отдельно. Пароль вводится только на сайте университета.</p>
    <button class="plain wide" onclick="this.closest('dialog').close();webHelp('shortcut')">Как сделать ярлык с оценками</button>` :
    `<h3>С оценками и расписанием</h3>
    <p>Сначала подключи личный кабинет через Scriptable. Затем добавь команду на экран iPhone.</p>
    <ol>
      <li>В приложении «Команды» нажми «+» и добавь действие Scriptable «Run Script». Выбери MGUA3 и включи открытие приложения.</li>
      <li>Назови команду «МГЮА» и выбери «На экран „Домой“» в меню команды.</li>
      <li>Нажми на значок и выбери <a href="./icon-512.png" download="МГЮА.png">иконку МГЮА ↓</a>, затем «Добавить».</li>
    </ol>
    <button class="primary wide" onclick="this.closest('dialog').close();webHelp()">Подключить кабинет</button>
    <h3>Только сайт</h3>
    <p>В Safari нажми «Поделиться» → «На экран „Домой“». Включи «Открыть как веб-приложение» и нажми «Добавить».</p>
    <p class="small">В этом режиме доступны билеты, задачи и помощник. Для автоматического чтения кабинета запускай MGUA через Scriptable.</p>`);
  document.body.appendChild(dialog);
  dialog.addEventListener('close', () => dialog.remove(), {once:true});
  dialog.showModal();
}

homeSchedule52 = function() {
  if (campus40.last45?.schedule) return webAgenda();
  const phone = !!campusHost;
  const action = phone ? '<button class="primary wide" onclick="setCampus40(\'sync\')">Подключение к МГЮА ›</button>' : webLink;
  return webAgenda().replace(/<div class="home-state52">[\s\S]*$/, `<div class="home-state52">
    <b>${phone?'Личный кабинет':'Подключи личный кабинет'}</b>
    <div id="sync-status" role="status">${phone?esc(nativeStatus45):'После входа здесь появится расписание, а в разделе «Учёба» — оценки и рейтинг.'}</div>
    </div>${action}</div>`);
};
syncView40 = function() {
  if (campusHost) return webSyncView();
  return `<div class="card"><h3>Личный кабинет МГЮА</h3>
    <p class="note">На iPhone кабинет подключается через Scriptable. Сайт откроется в нём сразу после входа в МГЮА.</p>
    ${webLink}${webRun}</div>`;
};
updatePanel42 = function() {
  return `<div class="card"><h3>МГЮА · Веб-версия</h3>
    <p class="note">${campusHost?'Данные кабинета обновляются каждые 15 минут, пока команда открыта.':'Билеты, история подготовки и задачи хранятся в этом браузере.'}</p>
    ${campusHost?'<button class="primary wide" onclick="setCampus40(\'sync\')">Подключение</button>':webLink}
    ${campusHost?'':'<button class="plain wide" onclick="webHelp(\'shortcut\')">Добавить на экран Домой</button>'}</div>`;
};

window.connectMguaPhone = () => {
  if (campusHost) return true;
  webInstall.hidden = true;
  let pending = [], reply = null;
  function flush() {
    if (!reply || !pending.length) return;
    const send = reply;
    reply = null;
    send(pending.splice(0));
  }
  window.mguaNext = callback => { reply = callback; flush(); };
  campusHost = {postMessage(action) {
    if (action === 'close') pending = [];
    if (action !== 'hide' && action !== 'close') pending.push(action);
    flush();
  }};
  // The companion already checked the session and presented the official login if needed.
  try { localStorage.setItem('mgua.firstLoginShown','1'); } catch (_) {}
  startCampusSync();
  render();
  return true;
};

function webTint() {
  document.querySelector('meta[name="theme-color"]').content =
    document.documentElement.dataset.theme === 'dark' ? '#171525' : '#f6f5fc';
}
webTint();
new MutationObserver(webTint).observe(document.documentElement, {attributeFilter:['data-theme']});
if ('serviceWorker' in navigator) {
  navigator.serviceWorker.register('./sw.js', {updateViaCache:'none'}).catch(() => {});
}
