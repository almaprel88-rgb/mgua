// Unified MGUA server client for Web/iPhone, Windows (.exe), and Android (.apk).
const SERVER_ORIGIN = location.hostname === '185-70-184-64.sslip.io'
  ? location.origin
  : 'https://185-70-184-64.sslip.io';
const TOKEN_KEY = 'mgua.server.token.v1';
const USER_KEY = 'mgua.server.user.v1';
const campusHost = { server: true };

let syncActive = false;
let syncStarted = 0;
let serverMeta = { connected: false, needsLogin: false, syncedAt: null, lastError: '' };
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
  if (token) headers.Authorization = 'Bearer ' + token;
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
  if (res.status === 401 && path !== '/api/msal/login') {
    setServerSession(null, null);
    serverMeta = { connected: false, needsLogin: false, syncedAt: null, lastError: '' };
    syncStatus('Нужно войти в свой профиль сервера.');
    render();
    throw new Error((body && body.detail) || 'Требуется вход в профиль');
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
    ? 'Подключи личный кабинет МГЮА для загрузки оценок и расписания.'
    : 'Данные синхронизированы с сервером.'));
  render();
  return true;
}

async function openProfileDialog() {
  const existing = document.querySelector('dialog.mgua-srv-dialog');
  if (existing) existing.close();
  let profiles = [
    { id: 'user1', label: 'Пользователь 1' },
    { id: 'user2', label: 'Пользователь 2' }
  ];
  try {
    const res = await fetch(SERVER_ORIGIN + '/api/profiles', { mode: 'cors', cache: 'no-store' });
    if (res.ok) {
      const j = await res.json();
      if (Array.isArray(j.profiles) && j.profiles.length) profiles = j.profiles;
    }
  } catch (_) {}

  const current = getServerUser();
  const dialog = document.createElement('dialog');
  dialog.className = 'theme-dialog mgua-srv-dialog';
  dialog.innerHTML = `<div class="row between" style="margin-bottom:12px">
    <div><div class="small">Сервер МГЮА</div><h2 style="margin:2px 0 0">Выбор профиля</h2></div>
    <button class="plain" type="button" aria-label="Закрыть" onclick="this.closest('dialog').close()">✕</button>
  </div>
  <p class="note">Выбери свой профиль и введи личный код доступа. У каждого пользователя свои оценки, расписание и сессия МГЮА.</p>
  <div class="stack" style="margin-top:14px">
    <select id="srv-user-id">${profiles.map(p => `<option value="${esc(p.id)}" ${current && current.id === p.id ? 'selected' : ''}>${esc(p.label)}</option>`).join('')}</select>
    <input id="srv-passcode" type="password" autocomplete="current-password" placeholder="Код доступа профиля">
    <div id="srv-profile-err" class="note warn" role="alert"></div>
    <button id="srv-profile-submit" class="primary wide" type="button">Войти в профиль</button>
  </div>`;
  document.body.appendChild(dialog);
  dialog.addEventListener('close', () => dialog.remove(), { once: true });
  dialog.showModal();

  const submitBtn = dialog.querySelector('#srv-profile-submit');
  const errEl = dialog.querySelector('#srv-profile-err');
  const passInput = dialog.querySelector('#srv-passcode');
  const selectEl = dialog.querySelector('#srv-user-id');

  const doLogin = async () => {
    const uid = selectEl.value;
    const passcode = passInput.value.trim();
    if (!passcode) { errEl.textContent = 'Введи код доступа.'; return; }
    submitBtn.disabled = true;
    errEl.textContent = '';
    try {
      const prevUser = getServerUser();
      const res = await fetch(SERVER_ORIGIN + '/api/auth/login', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ user_id: uid, passcode }),
        mode: 'cors'
      });
      const body = await res.json().catch(() => ({}));
      if (!res.ok) throw new Error(body.detail || 'Неверный код доступа');
      if (prevUser && prevUser.id !== body.user.id) {
        campus40 = { data: null, importedAt: null, last45: {}, periods46: {}, coverage46: [] };
        saveCampus40();
      }
      setServerSession(body.token, body.user);
      dialog.close();
      await beginSync(false, false);
    } catch (e) {
      errEl.textContent = e.message || 'Не удалось войти.';
    } finally {
      submitBtn.disabled = false;
    }
  };
  submitBtn.onclick = doLogin;
  passInput.onkeydown = e => { if (e.key === 'Enter') doLogin(); };
}

async function openMsalDialog() {
  if (!getServerToken()) {
    await openProfileDialog();
    return;
  }
  const existing = document.querySelector('dialog.mgua-srv-dialog');
  if (existing) existing.close();

  const dialog = document.createElement('dialog');
  dialog.className = 'theme-dialog mgua-srv-dialog';
  dialog.innerHTML = `<div class="row between" style="margin-bottom:12px">
    <div><div class="small">Личный кабинет lk.msal.ru</div><h2 style="margin:2px 0 0">Подключение МГЮА</h2></div>
    <button class="plain" type="button" aria-label="Закрыть" onclick="this.closest('dialog').close()">✕</button>
  </div>
  <p class="note">Введи логин и пароль от <b>lk.msal.ru</b> и пройди проверку ниже. Пароль не сохраняется — сервер хранит только сессию для автообновления.</p>
  <div class="stack" style="margin-top:12px">
    <input id="msal-user" type="text" autocomplete="username" autocapitalize="off" spellcheck="false" placeholder="Логин lk.msal.ru">
    <input id="msal-pass" type="password" autocomplete="current-password" placeholder="Пароль lk.msal.ru">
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
  let altchaPayload = '';

  const loadChallenge = async () => {
    altchaPayload = '';
    submitBtn.disabled = true;
    box.innerHTML = '<div class="small">Загружаем проверку lk.msal.ru…</div>';
    try {
      const [_, challenge] = await Promise.all([
        ensureAltchaWidget(),
        apiFetch('/api/msal/challenge')
      ]);
      box.innerHTML = '';
      const widget = document.createElement('altcha-widget');
      widget.setAttribute('challengejson', JSON.stringify(challenge));
      widget.setAttribute('hidefooter', 'true');
      widget.setAttribute('strings', JSON.stringify({
        label: 'Я не робот',
        verifying: 'Проверка…',
        verified: 'Проверка пройдена',
        error: 'Ошибка проверки, попробуй снова'
      }));
      widget.style.width = '100%';
      widget.addEventListener('statechange', ev => {
        const d = ev.detail || {};
        if (d.state === 'verified' && d.payload) {
          altchaPayload = d.payload;
          submitBtn.disabled = false;
          errEl.textContent = '';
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
        body: { username, password, altcha: altchaPayload }
      });
      applyServerCampus(res);
      dialog.close();
      // Refresh profile label if server auto-updated it from MSAL FIO
      try {
        const me = await apiFetch('/api/me');
        if (me && me.id) setServerSession(getServerToken(), { id: me.id, label: me.label });
        render();
      } catch (_) {}
    } catch (e) {
      errEl.textContent = e.message || 'Не удалось войти в lk.msal.ru.';
      submitBtn.textContent = 'Войти и загрузить данные';
      loadChallenge();
    }
  };
}

async function disconnectMsal() {
  if (!getServerToken()) return;
  try {
    await apiFetch('/api/msal/logout', { method: 'POST' });
    serverMeta.connected = false;
    serverMeta.needsLogin = true;
    syncStatus('Сессия МГЮА на сервере отключена.');
    render();
  } catch (e) {
    syncStatus(e.message || 'Не удалось отключить сессию.');
  }
}

function logoutProfile() {
  setServerSession(null, null);
  serverMeta = { connected: false, needsLogin: false, syncedAt: null, lastError: '' };
  campus40 = { data: null, importedAt: null, last45: {}, periods46: {}, coverage46: [] };
  saveCampus40();
  syncStatus('Вышли из профиля.');
  render();
  openProfileDialog();
}

async function beginSync(interactive = false, forceRemote = true) {
  if (!getServerToken()) {
    syncStatus('Войди в свой профиль сервера.');
    if (interactive || forceRemote) openProfileDialog();
    render();
    return;
  }
  if (interactive) {
    openMsalDialog();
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
    if (cached.connected && !cached.needsLogin && (forceRemote || ageMs > 10 * 60 * 1000)) {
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

function openCampus45() {
  if (!getServerToken()) openProfileDialog();
  else openMsalDialog();
}

function serverSyncView() {
  const user = getServerUser();
  const stamps = campus40.last45 || {};
  const when = key => stamps[key] ? esc(new Date(stamps[key]).toLocaleString('ru-RU')) : 'Пока нет данных';
  if (!user || !getServerToken()) {
    return `<div class="card">
      <h3>Сервер МГЮА</h3>
      <p id="sync-status" role="status">${esc(nativeStatus45 || 'Выбери свой профиль для доступа к оценкам и расписанию.')}</p>
      <p class="note">Сервер сам обновляет журнал, модули, расписание и рейтинг с lk.msal.ru каждые 15 минут. Работает на iPhone, Windows и Android.</p>
      <button class="primary wide" onclick="openProfileDialog()">Войти в профиль</button>
    </div>`;
  }
  return `<div class="card">
    <div class="row between">
      <div><div class="small">Профиль сервера</div><h3 style="margin:2px 0 0">${esc(user.label || user.id)}</h3></div>
      <span class="pill">${serverMeta.connected ? 'Подключён' : 'Нужен вход'}</span>
    </div>
    <p id="sync-status" role="status" style="margin-top:10px">${esc(nativeStatus45)}</p>
    ${metricRow49('Журнал', when('progress'))}
    ${metricRow49('Расписание', when('schedule'))}
    ${metricRow49('Рейтинг', when('rating'))}
    <p class="note">Сервер обновляет данные из lk.msal.ru в фоне каждые 15 минут. Пароль от МГЮА на сервере не хранится.</p>
    <div class="stack" style="margin-top:12px">
      ${serverMeta.connected
        ? '<button class="primary wide" onclick="beginSync(false, true)">Обновить данные сейчас</button><button class="secondary wide" onclick="openCampus45()">Переподключить МГЮА</button>'
        : '<button class="primary wide" onclick="openCampus45()">Подключить личный кабинет МГЮА</button>'}
      <div class="row">
        <button class="plain wide" onclick="openProfileDialog()">Сменить профиль</button>
        ${serverMeta.connected ? '<button class="plain wide" onclick="disconnectMsal()">Отключить МГЮА</button>' : '<button class="plain wide" onclick="logoutProfile()">Выйти</button>'}
      </div>
    </div>
  </div>`;
}

window.campusClosed = () => stopSync('Вход отменён.');
window.campusResult = () => {};

function startCampusSync() {
  if (getServerToken()) {
    beginSync(false, false);
  } else {
    syncStatus('Войди в профиль сервера, чтобы загрузить оценки и расписание.');
  }
  const refresh = () => {
    if (!getServerToken() || Date.now() - syncStarted < 5 * 60 * 1000) return;
    beginSync(false, false);
  };
  setInterval(refresh, 60 * 1000);
  document.addEventListener('visibilitychange', () => { if (!document.hidden) refresh(); });
}
