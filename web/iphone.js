// МГЮА. Вход и учебные данные остаются в WebView на этом устройстве.
const portal = 'https://lk.msal.ru'
const site = 'https://almaprel88-rgb.github.io/mgua/'
const readJournal = /* embedded journal */
const pause = ms => new Promise(resolve => Timer.schedule(ms, false, resolve))
const main = new WebView()
const extra = new WebView()
const app = new WebView()
const guard = 'location.origin + location.pathname === ' + JSON.stringify(site)
const run = code => app.evaluateJavaScript('(' + guard + ') && (' + code + ')', false)

async function notice(title, message) {
  const alert = new Alert()
  alert.title = title
  alert.message = message
  alert.addAction('Продолжить')
  await alert.presentAlert()
}

async function loginNeeded() {
  // Check page state only. Never read form values, cookies or authorization headers.
  for (let i = 0; i < 32; i++) {
    const state = await main.evaluateJavaScript(`(() => {
      if (location.origin !== 'https://lk.msal.ru') return 'redirect'
      if (document.querySelector('input[type=password]') ||
          /Вход в личный кабинет/i.test(document.body?.innerText || '')) return 'login'
      if (/Журнал успеваемости|Мои данные|Расписание занятий/i.test(document.body?.innerText || '')) return 'ready'
      return 'wait'
    })()`, false)
    if (state !== 'wait') return state !== 'ready'
    await pause(160)
  }
  return true
}

async function showPortal() {
  await notice('Вход в МГЮА', 'Войди в личный кабинет университета. Когда откроется кабинет, нажми «Готово» и дождись загрузки данных.')
  await main.present(false)
  await main.loadURL(portal + '/progress')
}

async function launch() {
  app.shouldAllowRequest = request => request.url.startsWith(site) || request.url.startsWith('data:image/')
  await app.loadURL(site)
  let prepared = false
  try {
    await main.loadURL(portal + '/progress')
    if (await loginNeeded()) await showPortal()
    prepared = true
  } catch (_) {
    // Allow a retry from the application when offline or the portal is unavailable.
  }
  if (!await run("typeof window.connectMguaPhone === 'function' && window.connectMguaPhone()")) {
    throw new Error('Обнови страницу МГЮА и запусти команду снова.')
  }

  const destinations = {
    progress: [main, '/progress'], schedule: [main, '/schedule'], profile: [main, '/info'],
    parallel: [extra, '/schedule'], info: [extra, '/info']
  }
  const failed = new Set()
  let closed = false
  const visible = app.present(true).then(() => { closed = true })
  while (!closed) {
    // The UI can request only known university views. No arbitrary URL or code is accepted.
    const batch = await Promise.race([visible, app.evaluateJavaScript(
      'if (' + guard + ' && window.mguaNext) { window.mguaNext(completion) } else { completion(null) }', true
    )])
    if (closed || !Array.isArray(batch)) break
    for (const command of batch) {
      if (closed) break
      if (command === 'login') {
        try {
          await main.loadURL(portal + '/progress')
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
          await page.loadURL(portal + path)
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
        if (!failed.has(page)) payload = await page.evaluateJavaScript(readJournal, false)
      } catch (_) { /* The university page may still be navigating. */ }
      if (!closed) await run('window.campusResult(' + Number(read[2]) + ',' + JSON.stringify(payload) + ')')
    }
  }
  await visible
}

try {
  await launch()
} catch (_) {
  await notice('МГЮА', 'Не удалось открыть веб-приложение. Проверь подключение к интернету и запусти MGUA ещё раз.')
}
Script.complete()
