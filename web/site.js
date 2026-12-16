// Web / iPhone PWA integration (install prompt, theme-color, and service worker).
const webStandalone = navigator.standalone || matchMedia('(display-mode: standalone)').matches;
const webInstall = document.getElementById('web-install');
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
    <p>Оценки, расписание и рейтинг обновляются через сервер напрямую — без Scriptable.</p>
    <ol>
      <li>Открой сайт в <b>Safari</b>.</li>
      <li>Нажми <b>«Поделиться»</b> (квадрат со стрелкой вверх) → <b>«На экран „Домой“»</b>.</li>
      <li>Нажми <b>«Добавить»</b> — откроется на весь экран как обычное приложение.</li>
    </ol>
    <button class="primary wide" onclick="this.closest('dialog').close();openCampus45()">Войти в МГЮА ›</button>`;
  document.body.appendChild(dialog);
  dialog.addEventListener('close', () => dialog.remove(), { once: true });
  dialog.showModal();
}

function webTint() {
  const m = document.querySelector('meta[name="theme-color"]');
  if (m) m.content = document.documentElement.dataset.theme === 'dark' ? '#040812' : '#e7effb';
}
webTint();
new MutationObserver(webTint).observe(document.documentElement, { attributeFilter: ['data-theme'] });
if ('serviceWorker' in navigator) {
  let reloaded = false;
  navigator.serviceWorker.addEventListener('controllerchange', () => {
    if (reloaded) return;
    reloaded = true;
    location.reload();
  });
  navigator.serviceWorker.register('./sw.js', { updateViaCache: 'none' })
    .then(reg => { try { reg.update(); } catch (_) {} })
    .catch(() => {});
}
