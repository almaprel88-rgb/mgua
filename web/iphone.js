// MGUA3 · МГЮА для iPhone. Вход только на lk.msal.ru.
async function launchMgua() {
const portal = 'https://lk.msal.ru'
const site = 'https://almaprel88-rgb.github.io/mgua/'
const sitePrefix = 'https://almaprel88-rgb.github.io/mgua'
let readJournal
const pause = ms => new Promise(resolve => Timer.schedule(ms, false, resolve))
let main, extra, app
let stage = '01 · запуск'
let presented = false
const setStage = next => { stage = next; console.log('[MGUA3] ' + next) }
const guard = "(location.origin === 'https://almaprel88-rgb.github.io' && location.pathname.startsWith('/mgua'))"
const run = code => app.evaluateJavaScript(
  '(() => { if (!' + guard + ') return false; const __r = (' + code + '); return __r === undefined ? true : __r; })()',
  false
)

async function bounded(promise, ms = 20000) {
  let timer
  const timeout = new Promise((_, reject) => {
    timer = Timer.schedule(ms, false, () => reject(new Error('timeout')))
  })
  try {
    return await Promise.race([promise, timeout])
  } finally {
    if (timer) timer.invalidate()
  }
}

async function safeRun(code, ms = 4000) {
  try {
    return await bounded(run(code), ms)
  } catch (_) {
    return false
  }
}

async function notice(title, message, actions = ['Продолжить']) {
  const alert = new Alert()
  alert.title = title
  alert.message = message
  for (const action of actions) alert.addAction(action)
  return await alert.presentAlert()
}

async function openInterface() {
  const localUI = /* embedded application */
  for (const local of (localUI ? [true, false] : [false])) {
    setStage(local ? '02 · встроенный интерфейс' : '03 · загрузка сайта')
    app = new WebView()
    app.shouldAllowRequest = request => {
      const url = String(request.url || '')
      return url === 'about:blank' || url === 'about:srcdoc' ||
        url.startsWith(sitePrefix) || url.startsWith('data:image/')
    }
    try {
      if (local) await bounded(app.loadHTML(localUI, site), 10000)
      else await bounded(app.loadURL(site), 20000)
      setStage('04 · проверка интерфейса')
      for (let i = 0; i < 15; i++) {
        const ready = await safeRun(`typeof window.connectMguaPhone === 'function' &&
          !!document.querySelector('main') && (() => {
            try { localStorage.setItem('__mgua_t', '1'); localStorage.removeItem('__mgua_t'); return true }
            catch (_) { return false }
          })()`, 3000)
        if (ready) return
        await pause(150)
      }
    } catch (_) {
      // A fresh WebView on the actual HTTPS origin can recover from opaque HTML storage.
    }
  }
  throw new Error('interface')
}

async function loginNeeded() {
  // Check page state only. Never read form values, cookies or authorization headers.
  for (let i = 0; i < 36; i++) {
    let state = 'wait'
    try {
      state = await bounded(main.evaluateJavaScript(`(() => {
        if (location.origin !== 'https://lk.msal.ru') return 'redirect'
        if (document.querySelector('input[type=password]') ||
            /Вход в личный кабинет/i.test(document.body?.innerText || '')) return 'login'
        if (/Журнал успеваемости|Мои данные|Расписание занятий/i.test(document.body?.innerText || '')) return 'ready'
        return document.body?.innerText.trim() ? 'wait' : 'empty'
      })()`, false), 3000)
    } catch (_) {
      state = 'wait'
    }
    if (state === 'empty' && i === 35) throw new Error('empty')
    if (state !== 'wait' && state !== 'empty') return state !== 'ready'
    await pause(180)
  }
  return true
}

async function showPortal(explained = false) {
  setStage('07 · вход в МГЮА')
  if (!explained) await notice('Вход в МГЮА', 'Войди в личный кабинет университета. Когда откроется кабинет, нажми «Готово» и дождись загрузки данных.')
  await main.present(false)
  await pause(450)
  setStage('08 · журнал после входа')
  let onProgress = false
  try {
    onProgress = await bounded(main.evaluateJavaScript(
      "location.origin === 'https://lk.msal.ru' && (location.pathname === '/progress' || location.pathname === '/progress/')",
      false
    ), 3000)
  } catch (_) {}
  if (!onProgress) await bounded(main.loadURL(portal + '/progress'), 20000)
}

async function launch() {
  // The first visible step does not depend on the network or on a WebView.
  let marker, files, first = true
  try {
    files = FileManager.local()
    marker = files.joinPath(files.libraryDirectory(), 'mgua3-started')
    first = !files.fileExists(marker)
  } catch (_) { /* An unavailable marker only repeats the welcome. */ }
  if (first) {
    await notice('MGUA3 · Команда запущена', 'Сейчас откроется lk.msal.ru. Если появится форма входа, войди на сайте университета. Нажми «Готово», когда увидишь личный кабинет.', ['Открыть кабинет'])
    await pause(350)
  }
  main = new WebView()
  let prepared = false
  const paths = first ? ['/', '/progress'] : ['/progress', '/']
  for (const path of paths) {
    try {
      setStage('05 · загрузка lk.msal.ru')
      await bounded(main.loadURL(portal + path), 20000)
      setStage('06 · проверка страницы входа')
      if (await bounded(loginNeeded(), 10000)) await showPortal(first)
      else if (path === '/') await bounded(main.loadURL(portal + '/progress'), 20000)
      prepared = true
      break
    } catch (e) {
      console.warn('[MGUA3] portal step failed at ' + stage + ': ' + (e && e.message ? e.message : e))
      if (path === paths[0] && (stage.startsWith('05') || stage.startsWith('06'))) continue
      await pause(400)
      await notice('МГЮА · ' + stage, 'Кабинет не загрузился. Откроем сохранённые данные. Повторить загрузку можно в разделе «Учёба» → «Подключение».')
      break
    }
  }
  await openInterface()
  readJournal = /* embedded journal */
  extra = new WebView()
  setStage('09 · подключение интерфейса')
  if (!await safeRun("window.connectMguaPhone()", 5000)) {
    throw new Error('Обнови страницу МГЮА и запусти команду снова.')
  }
  if (first && prepared && marker) {
    try { files.writeString(marker, '1') } catch (_) {}
  }

  const destinations = {
    progress: [main, '/progress'], schedule: [main, '/schedule'], profile: [main, '/info'],
    parallel: [extra, '/schedule'], info: [extra, '/info']
  }
  const failed = new Set()
  let relogin = false

  while (true) {
    let closed = false
    setStage('10 · открытие приложения')
    await pause(300)
    presented = true
    const visible = app.present(false).then(
      () => { closed = true; presented = false },
      () => { closed = true; presented = false }
    )
    await pause(350)
    while (!closed && !relogin) {
      setStage('11 · обновление данных')
      // The UI can request only known university views. No arbitrary URL or code is accepted.
      let raw = null
      try {
        raw = await Promise.race([
          visible.then(() => null),
          app.evaluateJavaScript(
            '(() => { if (' + guard + ' && window.mguaNext) { window.mguaNext(function(items){ completion(JSON.stringify(items)); }); } else { completion(null); } return true; })()',
            true
          )
        ])
      } catch (e) {
        console.warn('[MGUA3] bridge wait error: ' + (e && e.message ? e.message : e))
        if (closed) break
        await pause(350)
        continue
      }
      if (closed) break
      if (raw == null) {
        await pause(400)
        continue
      }
      let batch = null
      if (typeof raw === 'string') {
        try { batch = JSON.parse(raw) } catch (_) {}
      } else if (Array.isArray(raw)) {
        batch = raw
      }
      if (!Array.isArray(batch)) {
        await pause(400)
        continue
      }
      for (const command of batch) {
        if (closed || relogin) break
        if (command === 'login') {
          // Scriptable cannot present a second WebView or Alert on top of an open WebView.
          relogin = true
          await safeRun("stopSync('Нажми «Готово» вверху окна — сразу откроется вход на lk.msal.ru.')")
          break
        }
        if (Object.prototype.hasOwnProperty.call(destinations, command)) {
          if (command === 'progress' && prepared) {
            prepared = false
            continue
          }
          const [page, path] = destinations[command]
          failed.add(page)
          try {
            await bounded(page.loadURL(portal + path), 20000)
            failed.delete(page)
          } catch (_) {
            if (command === 'progress') {
              await safeRun("stopSync('Личный кабинет недоступен. Проверь интернет и повтори обновление.')")
            }
          }
          continue
        }
        const read = /^(read|timetable):(\d+)$/.exec(command)
        if (!read) continue
        const page = read[1] === 'read' ? main : extra
        let payload = null
        try {
          if (!failed.has(page)) payload = await bounded(page.evaluateJavaScript(readJournal, false), 4500)
        } catch (_) { /* The university page may still be navigating. */ }
        if (!closed) {
          await safeRun('window.campusResult(' + Number(read[2]) + ',' + JSON.stringify(payload) + ')', 4000)
        }
      }
    }
    await visible
    if (!relogin) break
    relogin = false
    try {
      setStage('07 · повторный вход в МГЮА')
      await bounded(main.loadURL(portal + '/progress'), 20000)
      await showPortal(false)
      failed.delete(main)
      prepared = true
      await safeRun("typeof beginSync === 'function' ? (beginSync(false), true) : false")
    } catch (_) {
      await safeRun('window.campusClosed()')
    }
  }
}

try {
  await launch()
} catch (error) {
  const detail = error && error.message ? String(error.message) : String(error || 'unknown')
  console.error('[MGUA3] ' + stage + ': ' + detail)
  const reason = detail === 'timeout' ? 'Время ожидания истекло.' : 'Не удалось завершить этот шаг (' + detail + ').'
  if (!presented) {
    await pause(400)
    await notice('MGUA3 · ' + stage, reason + ' Запусти команду снова. Если ошибка повторится, сообщи номер шага из заголовка.')
  }
}
}
await launchMgua()
Script.complete()
