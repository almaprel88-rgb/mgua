// MGUA3 · МГЮА для iPhone. Вход только на lk.msal.ru.
async function launchMgua() {
const portal = 'https://lk.msal.ru'
const site = 'https://almaprel88-rgb.github.io/mgua/'
let readJournal
const pause = ms => new Promise(resolve => Timer.schedule(ms, false, resolve))
let main, extra, app
let stage = '01 · запуск'
const guard = 'location.origin + location.pathname === ' + JSON.stringify(site)
const run = code => app.evaluateJavaScript('(' + guard + ') && (' + code + ')', false)

async function bounded(promise, ms = 14000) {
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
    stage = local ? '02 · встроенный интерфейс' : '03 · загрузка сайта'
    app = new WebView()
    app.shouldAllowRequest = request => {
      const url = String(request.url)
      return url === 'about:blank' || url.startsWith(site) || url.startsWith('data:image/')
    }
    try {
      if (local) await bounded(app.loadHTML(localUI, site), 5000)
      else await bounded(app.loadURL(site))
      stage = '04 · проверка интерфейса'
      const ready = await bounded(run(`typeof window.connectMguaPhone === 'function' &&
        !!document.querySelector('main .agenda52') && !!window.localStorage`), 3000)
      if (ready) return
    } catch (_) {
      // A fresh WebView on the actual HTTPS origin can recover from opaque HTML storage.
    }
  }
  throw new Error('interface')
}

async function loginNeeded() {
  // Check page state only. Never read form values, cookies or authorization headers.
  for (let i = 0; i < 32; i++) {
    const state = await main.evaluateJavaScript(`(() => {
      if (location.origin !== 'https://lk.msal.ru') return 'redirect'
      if (document.querySelector('input[type=password]') ||
          /Вход в личный кабинет/i.test(document.body?.innerText || '')) return 'login'
      if (/Журнал успеваемости|Мои данные|Расписание занятий/i.test(document.body?.innerText || '')) return 'ready'
      return document.body?.innerText.trim() ? 'wait' : 'empty'
    })()`, false)
    if (state === 'empty' && i === 31) throw new Error('empty')
    if (state !== 'wait' && state !== 'empty') return state !== 'ready'
    await pause(160)
  }
  return true
}

async function showPortal(explained = false) {
  stage = '07 · вход в МГЮА'
  if (!explained) await notice('Вход в МГЮА', 'Войди в личный кабинет университета. Когда откроется кабинет, нажми «Готово» и дождись загрузки данных.')
  await main.present(false)
  stage = '08 · журнал после входа'
  await bounded(main.loadURL(portal + '/progress'))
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
      stage = '05 · загрузка lk.msal.ru'
      await bounded(main.loadURL(portal + path))
      stage = '06 · проверка страницы входа'
      if (await bounded(loginNeeded(), 8000)) await showPortal(first)
      else if (path === '/') await bounded(main.loadURL(portal + '/progress'))
      prepared = true
      break
    } catch (_) {
      if (path === paths[0] && (stage.startsWith('05') || stage.startsWith('06'))) continue
      await notice('МГЮА · ' + stage, 'Кабинет не загрузился. Откроем сохранённые данные. Повторить загрузку можно в разделе «Учёба» → «Подключение».')
      break
    }
  }
  await openInterface()
  readJournal = /* embedded journal */
  extra = new WebView()
  stage = '09 · подключение интерфейса'
  if (!await bounded(run("window.connectMguaPhone()"), 4000)) {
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
  let closed = false
  stage = '10 · открытие приложения'
  const visible = app.present(false).then(() => { closed = true })
  while (!closed) {
    stage = '11 · обновление данных'
    // The UI can request only known university views. No arbitrary URL or code is accepted.
    const batch = await Promise.race([visible, app.evaluateJavaScript(
      'if (' + guard + ' && window.mguaNext) { window.mguaNext(completion) } else { completion(null) }', true
    )])
    if (closed || !Array.isArray(batch)) break
    for (const command of batch) {
      if (closed) break
      if (command === 'login') {
        try {
          await bounded(main.loadURL(portal + '/progress'))
          await showPortal()
          failed.delete(main)
        } catch (_) {
          await run('window.campusClosed()')
        }
        continue
      }
      if (Object.prototype.hasOwnProperty.call(destinations, command)) {
        if (command === 'progress' && prepared) {
          prepared = false
          continue
        }
        const [page, path] = destinations[command]
        failed.add(page)
        try {
          await bounded(page.loadURL(portal + path))
          failed.delete(page)
        } catch (_) {
          if (command === 'progress') await run("stopSync('Личный кабинет недоступен. Проверь интернет и повтори обновление.')")
        }
        continue
      }
      const read = /^(read|timetable):(\d+)$/.exec(command)
      if (!read) continue
      const page = read[1] === 'read' ? main : extra
      let payload = null
      try {
        if (!failed.has(page)) payload = await bounded(page.evaluateJavaScript(readJournal, false), 3500)
      } catch (_) { /* The university page may still be navigating. */ }
      if (!closed) await run('window.campusResult(' + Number(read[2]) + ',' + JSON.stringify(payload) + ')')
    }
  }
  await visible
}

try {
  await launch()
} catch (error) {
  const reason = error && error.message === 'timeout' ? 'Время ожидания истекло.' : 'Не удалось завершить этот шаг.'
  await notice('MGUA3 · ' + stage, reason + ' Запусти команду снова. Если ошибка повторится, сообщи номер шага из заголовка.')
}
}
await launchMgua()
Script.complete()
