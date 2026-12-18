// Unified multi-user MGUA server client for Web/iPhone, Windows (.exe), and Android (.apk).
const SERVER_ORIGIN = location.hostname === '185-70-184-64.sslip.io'
  ? location.origin
  : 'https://185-70-184-64.sslip.io';
const TOKEN_KEY = 'mgua.server.token.v2';
const USER_KEY = 'mgua.server.user.v2';
const campusHost = { server: true };

let syncActive = false;
let syncStarted = 0;
let serverMeta = { connected: false, needsLogin: true, syncedAt: null, lastError: '' };
let altchaScriptPromise = null;

function readStorage(key, fallback = '') {
  try { return localStorage.getItem(key) || fallback; } catch (_) { return fallback; }
}
function writeStorage(key, value) {
  try {
    if (value == null) localStorage.removeItem(key);
    else localStorage.setItem(key, value);
  } catch (_) {}
}
function getServerToken() { return readStorage(TOKEN_KEY, ''); }
function getServerUser() {
  try { return JSON.parse(readStorage(USER_KEY, 'null')); } catch (_) { return null; }
}
function setServerSession(token, user) {
  writeStorage(TOKEN_KEY, token || null);
  writeStorage(USER_KEY, user ? JSON.stringify(user) : null);
}
function syncStatus(message) {
  nativeStatus45 = message;
  const line = document.getElementById('sync-status');
  if (line) line.textContent = message;
}
function stopSync(message) {
  syncActive = false;
  if (message) syncStatus(message);
}

async function apiFetch(path, options = {}) {
  const token = getServerToken();
  const headers = { ...(options.headers || {}) };
  if (token && options.auth !== false) headers.Authorization = 'Bearer ' + token;
  if (options.body && !headers['Content-Type']) headers['Content-Type'] = 'application/json';
  const res = await fetch(SERVER_ORIGIN + path, {
    method: options.method || 'GET',
    headers,
    body: options.body ? (typeof options.body === 'string' ? options.body : JSON.stringify(options.body)) : undefined,
    mode: 'cors',
    cache: 'no-store'
  });
  let body = null;
  try { body = await res.json(); } catch (_) {}
  if (res.status === 401 && options.auth !== false && path !== '/api/msal/login') {
    setServerSession(null, null);
    serverMeta = { connected: false, needsLogin: true, syncedAt: null, lastError: '' };
    syncStatus('Сессия завершилась. Войди в личный кабинет МГЮА.');
    render();
    throw new Error((body && body.detail) || 'Требуется вход в МГЮА');
  }
  if (!res.ok) {
    throw new Error((body && (body.detail || body.message)) || ('Ошибка сервера (' + res.status + ')'));
  }
  return body;
}

function ensureAltchaWidget() {
  if (window.customElements && window.customElements.get('altcha-widget')) {
    return Promise.resolve();
  }
  if (!altchaScriptPromise) {
    altchaScriptPromise = new Promise((resolve, reject) => {
      const s = document.createElement('script');
      s.type = 'module';
      s.async = true;
      s.src = SERVER_ORIGIN + '/altcha.min.js';
      s.onload = () => {
        if (window.customElements && window.customElements.whenDefined) {
          window.customElements.whenDefined('altcha-widget').then(resolve, resolve);
        } else {
          resolve();
        }
      };
      s.onerror = () => {
        altchaScriptPromise = null;
        reject(new Error('Не удалось загрузить виджет проверки с сервера.'));
      };
      document.head.appendChild(s);
    });
  }
  return altchaScriptPromise;
}

function applyServerCampus(payload) {
  if (!payload || typeof payload !== 'object') return false;
  if (payload.token) {
    const prev = getServerUser();
    if (prev && payload.user && prev.id !== payload.user.id) {
      campus40 = { data: null, importedAt: null, last45: {}, periods46: {}, coverage46: [] };
      saveCampus40();
    }
    setServerSession(payload.token, payload.user || prev || { id: 'me', label: 'Студент' });
  } else if (payload.user && getServerToken()) {
    setServerSession(getServerToken(), payload.user);
  }
  serverMeta = {
    connected: !!payload.connected,
    needsLogin: !!payload.needsLogin,
    syncedAt: payload.syncedAt || null,
    lastError: payload.lastError || ''
  };
  if (payload.data && typeof payload.data === 'object') {
    try {
      const validated = validateCampus40(payload.data);
      const prev = { ...campus40 };
      campus40 = {
        ...campus40,
        data: validated,
        source44: 'msal',
        importedAt: payload.syncedAt || new Date().toISOString(),
        periods46: payload.periods46 || campus40.periods46 || {},
        coverage46: Array.isArray(payload.coverage46) ? payload.coverage46 : (campus40.coverage46 || []),
        last45: { ...(campus40.last45 || {}), ...(payload.last45 || {}) },
        warning46: ''
      };
      if (!saveCampus40()) campus40 = prev;
    } catch (_) {}
  }
  syncStatus(payload.status || (payload.needsLogin
    ? 'Войди в личный кабинет МГЮА для загрузки оценок и расписания.'
    : 'Данные синхронизированы с сервером.'));
  render();
  return true;
}

async function openMsalDialog() {
  const existing = document.querySelector('dialog.mgua-srv-dialog');
  if (existing) existing.close();

  const dialog = document.createElement('dialog');
  dialog.className = 'theme-dialog mgua-srv-dialog';
  dialog.innerHTML = `<div class="row between" style="margin-bottom:12px">
    <div><div class="small">Личный кабинет lk.msal.ru</div><h2 style="margin:2px 0 0">Вход в МГЮА</h2></div>
    <button class="plain" type="button" aria-label="Закрыть" onclick="this.closest('dialog').close()">✕</button>
  </div>
  <p class="note">Введи логин и пароль от <b>lk.msal.ru</b> и пройди проверку ниже. Пароль не сохраняется — сервер хранит только твою отдельную сессию для автообновления.</p>
  <div class="stack" style="margin-top:12px">
    <input id="msal-user" type="text" autocomplete="username" autocapitalize="off" spellcheck="false" placeholder="Логин lk.msal.ru">
    <div class="row" style="gap:8px">
      <input id="msal-pass" type="password" autocomplete="current-password" placeholder="Пароль lk.msal.ru" style="flex:1">
      <button id="msal-toggle-pass" class="plain" type="button" aria-label="Показать пароль">👁</button>
    </div>
    <div id="msal-captcha-box" style="min-height:56px;display:grid;place-items:center">
      <div class="small">Загружаем проверку lk.msal.ru…</div>
    </div>
    <div id="msal-err" class="note warn" role="alert"></div>
    <button id="msal-submit" class="primary wide" type="button" disabled>Войти и загрузить данные</button>
  </div>`;
  document.body.appendChild(dialog);
  dialog.addEventListener('close', () => dialog.remove(), { once: true });
  dialog.showModal();

  const box = dialog.querySelector('#msal-captcha-box');
  const errEl = dialog.querySelector('#msal-err');
  const submitBtn = dialog.querySelector('#msal-submit');
  const userIn = dialog.querySelector('#msal-user');
  const passIn = dialog.querySelector('#msal-pass');
  const togglePass = dialog.querySelector('#msal-toggle-pass');
  if (togglePass) togglePass.onclick = () => {
    passIn.type = passIn.type === 'password' ? 'text' : 'password';
  };
  let altchaPayload = '';

  const loadChallenge = async () => {
    altchaPayload = '';
    submitBtn.disabled = true;
    box.innerHTML = '<div class="small">Загружаем проверку lk.msal.ru…</div>';
    try {
      await ensureAltchaWidget();
      box.innerHTML = '';
      const widget = document.createElement('altcha-widget');
      widget.setAttribute('challenge', SERVER_ORIGIN + '/api/msal/challenge');
      widget.setAttribute('name', 'altcha');
      widget.setAttribute('language', 'ru');
      widget.setAttribute('type', 'checkbox');
      widget.setAttribute('auto', 'off');
      widget.setAttribute('display', 'standard');
      widget.style.width = '100%';
      const onDone = payload => {
        if (payload) {
          altchaPayload = payload;
          submitBtn.disabled = false;
          errEl.textContent = '';
        }
      };
      widget.addEventListener('verified', ev => onDone((ev.detail || {}).payload));
      widget.addEventListener('statechange', ev => {
        const d = ev.detail || {};
        if (d.state === 'verified' && d.payload) {
          onDone(d.payload);
        } else if (d.state === 'expired') {
          altchaPayload = '';
          submitBtn.disabled = true;
          errEl.textContent = 'Проверка устарела — отметь галочку ещё раз.';
        } else if (d.state === 'error') {
          altchaPayload = '';
          submitBtn.disabled = true;
          errEl.textContent = 'Проверка не прошла — нажми на виджет ещё раз.';
        }
      });
      box.appendChild(widget);
    } catch (e) {
      box.innerHTML = '<button class="plain" type="button" id="msal-retry-ch">Повторить загрузку проверки</button>';
      const retry = box.querySelector('#msal-retry-ch');
      if (retry) retry.onclick = loadChallenge;
      errEl.textContent = e.message || 'Не удалось загрузить проверку.';
    }
  };

  loadChallenge();

  submitBtn.onclick = async () => {
    const username = userIn.value.trim();
    const password = passIn.value;
    if (!username || !password) {
      errEl.textContent = 'Введи логин и пароль от lk.msal.ru.';
      return;
    }
    if (!altchaPayload) {
      errEl.textContent = 'Сначала отметь «Я не робот».';
      return;
    }
    submitBtn.disabled = true;
    submitBtn.textContent = 'Подключаем и загружаем оценки…';
    errEl.textContent = '';
    try {
      const res = await apiFetch('/api/msal/login', {
        method: 'POST',
        auth: false,
        body: { username, password, altcha: altchaPayload }
      });
      applyServerCampus(res);
      dialog.close();
    } catch (e) {
      errEl.textContent = e.message || 'Не удалось войти в lk.msal.ru.';
      submitBtn.textContent = 'Войти и загрузить данные';
      loadChallenge();
    }
  };
  passIn.onkeydown = e => { if (e.key === 'Enter' && !submitBtn.disabled) submitBtn.click(); };
}

async function logoutAccount() {
  if (getServerToken()) {
    try { await apiFetch('/api/msal/logout', { method: 'POST' }); } catch (_) {}
  }
  setServerSession(null, null);
  serverMeta = { connected: false, needsLogin: true, syncedAt: null, lastError: '' };
  campus40 = { data: null, importedAt: null, last45: {}, periods46: {}, coverage46: [] };
  saveCampus40();
  syncStatus('Вышли из аккаунта МГЮА.');
  render();
}

async function beginSync(interactive = false, forceRemote = true) {
  if (interactive || !getServerToken()) {
    if (interactive || forceRemote) openMsalDialog();
    else syncStatus('Войди в личный кабинет МГЮА, чтобы загрузить оценки и расписание.');
    render();
    return;
  }
  if (syncActive) return;
  syncActive = true;
  syncStarted = Date.now();
  syncStatus(forceRemote ? 'Сервер обновляет данные из lk.msal.ru…' : 'Загружаем данные с сервера…');
  try {
    const cached = await apiFetch('/api/campus');
    applyServerCampus(cached);
    const ageMs = cached.syncedAt ? (Date.now() - Date.parse(cached.syncedAt)) : Infinity;
    const emptyCache = !cached.data || !(cached.data.subjects && cached.data.subjects.length);
    if (cached.connected && !cached.needsLogin && (forceRemote || emptyCache || ageMs > 10 * 60 * 1000)) {
      syncStatus('Сервер обновляет журнал, расписание и рейтинг…');
      const fresh = await apiFetch('/api/campus/sync', { method: 'POST' });
      applyServerCampus(fresh);
    }
  } catch (e) {
    syncStatus(e.message || 'Сервер недоступен. Показаны сохранённые данные.');
  } finally {
    syncActive = false;
  }
}

function openCampus45() { openMsalDialog(); }
function openProfileDialog() { openMsalDialog(); }

function serverSyncView() {
  const user = getServerUser();
  const hasToken = !!getServerToken();
  const stamps = campus40.last45 || {};
  const when = key => stamps[key] ? esc(new Date(stamps[key]).toLocaleString('ru-RU')) : 'Пока нет данных';
  if (!hasToken) {
    return `<div class="card">
      <h3>Личный кабинет МГЮА</h3>
      <p id="sync-status" role="status">${esc(nativeStatus45 || 'Войди через свой аккаунт lk.msal.ru.')}</p>
      <p class="note">Сервер сам обновляет журнал, модули, расписание и рейтинг каждые 15 минут. Пароль на сервере не хранится — у каждого студента своя изолированная сессия.</p>
      <button class="primary wide" onclick="openCampus45()">Войти в МГЮА</button>
    </div>`;
  }
  return `<div class="card">
    <div class="row between">
      <div><div class="small">Личный кабинет МГЮА</div><h3 style="margin:2px 0 0">${esc((user && user.label) || 'Студент')}</h3></div>
      <span class="pill">${serverMeta.connected ? 'Подключён' : 'Нужен вход'}</span>
    </div>
    <p id="sync-status" role="status" style="margin-top:10px">${esc(nativeStatus45)}</p>
    ${metricRow49('Журнал', when('progress'))}
    ${metricRow49('Расписание', when('schedule'))}
    ${metricRow49('Рейтинг', when('rating'))}
    <p class="note">Сервер обновляет данные из lk.msal.ru в фоне каждые 15 минут. Пароль от МГЮА на сервере не хранится.</p>
    <div class="stack" style="margin-top:12px">
      ${serverMeta.connected
        ? '<button class="primary wide" onclick="beginSync(false, true)">Обновить данные сейчас</button><button class="secondary wide" onclick="openCampus45()">Войти заново / сменить аккаунт</button>'
        : '<button class="primary wide" onclick="openCampus45()">Войти в МГЮА</button>'}
      <button class="plain wide" onclick="logoutAccount()">Выйти из аккаунта</button>
    </div>
  </div>`;
}

window.campusClosed = () => stopSync('Вход отменён.');
window.campusResult = () => {};

window.showUpdateBanner712 = function (opts = {}) {
  if (document.querySelector('.update-toast712')) return;
  const el = document.createElement('div');
  el.className = 'update-toast712';
  el.setAttribute('role', 'status');
  el.innerHTML = `<span class="ut-dot" aria-hidden="true"></span>
    <div class="ut-body">
      <div class="ut-title">${esc(opts.title || 'Вышло обновление')}</div>
      <div class="ut-sub">${esc(opts.subtitle || 'Нажми, чтобы применить новую версию')}</div>
    </div>
    <button type="button" class="ut-btn">${esc(opts.buttonLabel || 'ОБНОВИТЬ')}</button>
    <button type="button" class="ut-close" aria-label="Скрыть">✕</button>`;
  const btn = el.querySelector('.ut-btn');
  const close = el.querySelector('.ut-close');
  btn.onclick = () => {
    btn.disabled = true;
    btn.textContent = 'ОБНОВЛЯЕМ…';
    if (typeof opts.onAction === 'function') opts.onAction();
  };
  close.onclick = () => el.remove();
  document.body.appendChild(el);
};

function detectClientKind710() {
  const h = location.hostname || '';
  const ua = navigator.userAgent || '';
  if (h === '185-70-184-64.sslip.io') return 'Сайт (VPS)';
  if (h.endsWith('github.io')) return 'GitHub Pages';
  if (h === 'mgua.local' || location.protocol === 'file:') {
    if (/Android/i.test(ua)) return 'Приложение (APK)';
    if (/Windows/i.test(ua)) return 'Приложение (EXE)';
    return 'Приложение';
  }
  return 'Сайт';
}
let lastVisitPing710 = 0;
function reportVisit710(force = false) {
  const now = Date.now();
  if (!force && now - lastVisitPing710 < 10 * 60 * 1000) return;
  lastVisitPing710 = now;
  const headers = { 'Content-Type': 'application/json' };
  const token = getServerToken();
  if (token) headers.Authorization = 'Bearer ' + token;
  try {
    fetch(SERVER_ORIGIN + '/api/visit', {
      method: 'POST',
      headers,
      body: JSON.stringify({ client_kind: detectClientKind710(), path: location.pathname || '/' }),
      mode: 'cors',
      keepalive: true
    }).catch(() => {});
  } catch (_) {}
}

function startCampusSync() {
  setTimeout(() => reportVisit710(true), 800);
  if (getServerToken()) {
    beginSync(false, false);
  } else {
    syncStatus('Войди в личный кабинет МГЮА, чтобы загрузить оценки и расписание.');
    setTimeout(() => {
      if (!getServerToken() && !document.querySelector('dialog[open]')) openMsalDialog();
    }, 450);
  }
  const refresh = () => {
    reportVisit710(false);
    if (!getServerToken() || Date.now() - syncStarted < 5 * 60 * 1000) return;
    beginSync(false, false);
  };
  setInterval(refresh, 60 * 1000);
  document.addEventListener('visibilitychange', () => { if (!document.hidden) refresh(); });
}
