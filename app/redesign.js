// 6.0 — Clean Modern MGUA UX & Views (unified across Web/iPhone, Windows, Android)
(() => {
  const ICONS60 = {
    home: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.9" stroke-linecap="round" stroke-linejoin="round"><path d="M3 10.5 12 3l9 7.5V20a1 1 0 0 1-1 1h-5.5v-6.5h-5V21H4a1 1 0 0 1-1-1z"/></svg>',
    schedule: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.9" stroke-linecap="round" stroke-linejoin="round"><rect x="3" y="4.5" width="18" height="16.5" rx="3"/><path d="M8 2.5v4M16 2.5v4M3 9.5h18"/></svg>',
    grades: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.9" stroke-linecap="round" stroke-linejoin="round"><path d="M4 19.5h16M7 16V10M12 16V6M17 16v-4"/></svg>',
    tasks: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.9" stroke-linecap="round" stroke-linejoin="round"><rect x="3.5" y="3.5" width="17" height="17" rx="4"/><path d="m8.5 12 2.4 2.4 4.8-5"/></svg>',
    materials: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.9" stroke-linecap="round" stroke-linejoin="round"><path d="M4 5.5A2.5 2.5 0 0 1 6.5 3H20v17H6.5A2.5 2.5 0 0 1 4 17.5z"/><path d="M4 17.5A2.5 2.5 0 0 1 6.5 15H20"/></svg>',
    ai: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.9" stroke-linecap="round" stroke-linejoin="round"><path d="M12 3l1.9 5.1L19 10l-5.1 1.9L12 17l-1.9-5.1L5 10l5.1-1.9z"/><path d="M19 16l.8 2.2L22 19l-2.2.8L19 22l-.8-2.2L16 19l2.2-.8z"/></svg>',
    menu: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.9" stroke-linecap="round" stroke-linejoin="round"><circle cx="12" cy="8" r="4"/><path d="M4.5 20a7.5 7.5 0 0 1 15 0"/></svg>',
    refresh: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M21 12a9 9 0 1 1-2.64-6.36"/><path d="M21 3v6h-6"/></svg>',
    palette: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.9" stroke-linecap="round" stroke-linejoin="round"><circle cx="12" cy="12" r="9"/><path d="M12 3v18"/><path d="M12 3a9 9 0 0 1 0 18z" fill="currentColor"/></svg>',
    stats: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.9" stroke-linecap="round" stroke-linejoin="round"><path d="M4 18 9 13l4 3 7-8"/><path d="M16 8h4v4"/></svg>'
  };

  // Default to 1st semester of the student's current/latest course on initial load
  activePeriod46 = function(d) {
    const available = periods46(d);
    if (period46 && available.includes(period46)) return period46;
    const maxCourse = available.reduce((m, p) => Math.max(m, Number(p.match(/^(\d+)/)?.[1] || 0)), 0)
      || Number(d.profile?.course || 1) || 1;
    const firstSem = available.find(p => p === `${maxCourse} курс, 1 семестр`);
    return firstSem || available.find(p => /,\s*1\s*семестр$/i.test(p)) || available[0] || `${maxCourse} курс, 1 семестр`;
  };

  function firstName60() {
    const full = (data40().profile && data40().profile.name) || (getServerUser && getServerUser()?.label) || '';
    const parts = full.trim().split(/\s+/).filter(Boolean);
    if (parts.length >= 2) return parts[1];
    return parts[0] || '';
  }

  function initials60() {
    const full = (data40().profile && data40().profile.name) || (getServerUser && getServerUser()?.label) || 'МГ';
    const parts = full.trim().split(/\s+/).filter(Boolean);
    if (parts.length >= 2) return (parts[0][0] + parts[1][0]).toUpperCase();
    return full.slice(0, 2).toUpperCase();
  }

  function avgBars60(subjects) {
    const nums = subjects.map(s => {
      const d = detail49(s) || {};
      const raw = d.bars === '' || d.bars == null ? s.current : d.bars;
      const n = parseFloat(String(raw ?? '').replace(',', '.'));
      return Number.isFinite(n) ? n : null;
    }).filter(n => n !== null);
    if (!nums.length) return '—';
    const avg = nums.reduce((a, b) => a + b, 0) / nums.length;
    return avg.toFixed(1).replace('.', ',');
  }

  function lessonKind60(type) {
    const t = String(type || '').toLowerCase();
    if (/лекц/.test(t)) return 'lecture';
    if (/экзам|зач[её]т|контроль|консульт/.test(t)) return 'exam';
    return 'practice';
  }

  function renderLesson60(x) {
    const parts = String(x.time || '—').split(/[–-]/);
    const tStart = (parts[0] || '—').trim();
    const tEnd = (parts[1] || '').trim();
    const kind = lessonKind60(x.type);
    const typeShort = String(x.type || '')
      .replace(/Практические и семинарские занятия/i, 'Семинар')
      .replace(/Чтение лекций/i, 'Лекция');
    return `<div class="lesson60 ${kind}">
      <div class="lesson-time60">${esc(tStart)}${tEnd ? '<small>' + esc(tEnd) + '</small>' : ''}</div>
      <div class="lesson-body60">
        <b>${esc(x.subject)}</b>
        <div class="lesson-meta60">
          ${x.room ? '<span class="tag60">' + esc(x.room) + '</span>' : ''}
          ${typeShort ? '<span class="tag60">' + esc(typeShort) + '</span>' : ''}
        </div>
        ${x.teacher ? '<div class="lesson-teacher60">' + esc(x.teacher) + '</div>' : ''}
      </div>
    </div>`;
  }

  function updateHeader60() {
    const hdr = document.querySelector('header');
    if (!hdr) return;
    const sub = hdr.querySelector('.brand .small');
    if (sub) {
      const user = typeof getServerUser === 'function' ? getServerUser() : null;
      const grp = data40().profile?.group;
      sub.textContent = grp || (user && user.label) || 'Личный кабинет студента';
    }
    let actions = hdr.querySelector('.hdr-actions60');
    if (!actions) {
      actions = document.createElement('div');
      actions.className = 'hdr-actions60';
      const refreshBtn = document.createElement('button');
      refreshBtn.id = 'hdr-sync60';
      refreshBtn.className = 'hdr-btn60';
      refreshBtn.type = 'button';
      refreshBtn.setAttribute('aria-label', 'Обновить данные');
      refreshBtn.title = 'Обновить данные';
      refreshBtn.innerHTML = ICONS60.refresh;
      refreshBtn.onclick = () => {
        if (typeof getServerToken === 'function' && getServerToken()) beginSync(false, true);
        else openCampus45();
      };
      actions.appendChild(refreshBtn);
      const installBtn = document.getElementById('web-install');
      if (installBtn) actions.appendChild(installBtn);
      const themeBtn = hdr.querySelector('.theme-open:not(#web-install)');
      if (themeBtn) actions.appendChild(themeBtn);
      hdr.appendChild(actions);
    }
    const rbtn = document.getElementById('hdr-sync60');
    if (rbtn) rbtn.classList.toggle('spinning', !!syncActive);
  }

  // Clean 5-tab mobile / 7-item desktop navigation
  nav = function() {
    updateHeader60();
    const isSched = view === 'campus' && campusTab40 === 'schedule';
    const isGrades = view === 'campus' && campusTab40 !== 'schedule' && campusTab40 !== 'sync' && campusTab40 !== 'profile';
    const isMenu = view === 'settings' || (view === 'campus' && (campusTab40 === 'sync' || campusTab40 === 'profile'));
    const isMat = ['materials', 'list', 'study', 'stats'].includes(view);

    const items = [
      { active: view === 'home', icon: ICONS60.home, label: 'Главная', fn: "go('home')", deskOnly: false },
      { active: isSched, icon: ICONS60.schedule, label: 'Расписание', fn: "setCampus40('schedule')", deskOnly: false },
      { active: isGrades, icon: ICONS60.grades, label: 'Оценки', fn: "setCampus40('grades')", deskOnly: false },
      { active: view === 'tasks', icon: ICONS60.tasks, label: 'Задачи', fn: "openTasks()", deskOnly: false },
      { active: isMat, icon: ICONS60.materials, label: 'Материалы', fn: "openMaterials50()", deskOnly: true },
      { active: view === 'assistant', icon: ICONS60.ai, label: 'ИППУ AI', fn: "go('assistant')", deskOnly: true },
      { active: isMenu, icon: ICONS60.menu, label: 'Профиль', fn: "go('settings')", deskOnly: false }
    ];

    $('nav').innerHTML = '<div class="nav-caption60">Навигация</div>' + items.map(it =>
      `<button class="${it.active ? 'active' : ''} ${it.deskOnly ? 'desk-only60' : ''}" onclick="${it.fn}"><b>${it.icon}</b><span>${it.label}</span></button>`
    ).join('');
  };

  // Focused, clutter-free Home dashboard
  homeSchedule52 = function() {
    const d = data40();
    const day = date40(homeDay52);
    const items = d.schedule.filter(x => x.date === day).sort((a, b) => a.time.localeCompare(b.time));
    const covered = items.length > 0 || (campus40.coverage46 || []).includes(day);
    const next = nearest48();
    const hasToken = typeof getServerToken === 'function' && !!getServerToken();

    let body = '';
    if (!hasToken && !items.length) {
      body = `<div class="empty60">
        <b>Войди в личный кабинет МГЮА</b>
        <div style="margin-bottom:12px">После входа здесь появятся твоё расписание, оценки и рейтинг.</div>
        <button class="primary" onclick="openCampus45()">Войти в МГЮА</button>
      </div>`;
    } else if (items.length) {
      body = `<div class="lessons60">${items.map(renderLesson60).join('')}</div>`;
    } else {
      body = `<div class="empty60">
        <b>${covered ? 'Свободный день' : 'Расписание пока не загружено'}</b>
        <div>${covered ? 'На выбранную дату занятий нет.' : esc(nativeStatus45 || 'Нажми обновить в шапке.')}</div>
        ${next ? '<div class="small" style="margin-top:8px">Ближайшая пара: ' + esc(next.subject) + ' · ' + fmt46(next.date, { day: 'numeric', month: 'short' }) + ', ' + esc(next.time) + '</div>' : ''}
      </div>`;
    }

    return `<section class="card">
      <div class="card-head60">
        <div>
          <h2>${homeDay52 ? 'Завтра' : 'Сегодня'}</h2>
          <div class="card-sub60">${fmt46(day, { weekday: 'long', day: 'numeric', month: 'long' })}</div>
        </div>
        <div class="seg60">
          <button aria-pressed="${homeDay52 === 0}" onclick="homePick52(0)">Сегодня</button>
          <button aria-pressed="${homeDay52 === 1}" onclick="homePick52(1)">Завтра</button>
        </div>
      </div>
      ${body}
      <button class="plain wide" style="margin-top:12px" onclick="showSchedule48('${day}')">Весь календарь ›</button>
    </section>`;
  };

  home = function() {
    const d = journalView46(data40());
    const full = data40();
    const name = firstName60();
    const hasToken = typeof getServerToken === 'function' && !!getServerToken();
    const connected = hasToken && serverMeta.connected;
    const ratingVal = full.profile?.rating ? String(full.profile.rating).replace('.', ',') : '—';
    const avgVal = avgBars60(d.subjects);
    const totalSubj = d.subjects.length;
    const admitted = d.subjects.filter(s => /^допущ/i.test(String(s.admission || ''))).length;
    const admText = totalSubj ? (admitted + ' / ' + totalSubj) : '—';
    const admClass = totalSubj ? (admitted === totalSubj ? 'good' : 'warn') : '';
    const doneTickets = DATA.filter(x => store.seen.includes(x.id)).length;
    const activeTasks = sortedTasks();

    const statusBtn = connected
      ? `<button class="status-chip60" onclick="beginSync(false, true)"><span class="status-dot60 ok"></span>${campus40.importedAt ? esc(shortStamp48(campus40.importedAt)) : 'Подключён'}</button>`
      : `<button class="status-chip60" onclick="openCampus45()"><span class="status-dot60 warn"></span>Войти в МГЮА</button>`;

    const tasksCard = `<section class="card">
      <div class="card-head60">
        <div>
          <h2>Мои задачи</h2>
          <div class="card-sub60">${activeTasks.length ? activeTasks.length + ' активн.' : 'Дедлайны и ДЗ'}</div>
        </div>
        <div class="row" style="gap:6px">
          <button class="secondary" style="padding:7px 12px!important;font-size:13px!important" onclick="editTask()">+ Задача</button>
          <button class="plain" style="padding:7px 11px!important;font-size:13px!important" onclick="openTasks()">Все ›</button>
        </div>
      </div>
      ${activeTasks.length
        ? activeTasks.slice(0, 4).map(t => taskRow(t, true)).join('')
        : '<div class="empty60"><b>Пока чисто</b><div>Добавь ДЗ или попроси ИППУ AI записать задачу.</div></div>'}
    </section>`;

    return `<section class="home-hero60">
      <div class="hero-top60">
        <div>
          <h1>${name ? 'Привет, ' + esc(name) : 'Учёба в МГЮА'}</h1>
          <div class="hero-date60">${fmt46(date40(), { weekday: 'long', day: 'numeric', month: 'long' })}</div>
        </div>
        ${statusBtn}
      </div>
      <div class="kpi-grid60">
        <button class="kpi60" onclick="go('settings')">
          <span>Рейтинг</span>
          <strong>${esc(ratingVal)}</strong>
          <small>баллов</small>
        </button>
        <button class="kpi60" onclick="setCampus40('grades')">
          <span>Средний БАРС</span>
          <strong>${esc(avgVal)}</strong>
          <small>${d.subjects.length ? esc(activePeriod46(full)) : 'нет данных'}</small>
        </button>
        <button class="kpi60 ${admClass}" onclick="setCampus40('grades')">
          <span>Допуски</span>
          <strong>${esc(admText)}</strong>
          <small>${totalSubj && admitted === totalSubj ? 'все допущены' : 'дисциплины'}</small>
        </button>
      </div>
    </section>

    <div class="home-grid60">
      ${homeSchedule52()}
      ${tasksCard}
    </div>

    <div class="tools-row60">
      <button class="tool-card60" onclick="openMaterials50()">
        <span class="tool-ico60">${ICONS60.materials}</span>
        <div><b>Материалы и билеты</b><span>Изучено ${doneTickets} из 80</span></div>
      </button>
      <button class="tool-card60" onclick="go('assistant')">
        <span class="tool-ico60">${ICONS60.ai}</span>
        <div><b>ИППУ AI</b><span>Помощник по учёбе и ДЗ</span></div>
      </button>
    </div>`;
  };

  // Dedicated clean Schedule view
  function scheduleView60(d) {
    const has = new Set(d.schedule.map(x => x.date));
    const today = date40();
    const start = dateShift48(selected46, -((new Date(selected46 + 'T12:00:00Z').getUTCDay() + 6) % 7));
    const wdNames = ['Пн', 'Вт', 'Ср', 'Чт', 'Пт', 'Сб', 'Вс'];
    const strip = Array.from({ length: 7 }, (_, i) => {
      const day = dateShift48(start, i);
      const cls = [
        'day-btn60',
        day === selected46 ? 'active' : '',
        day === today ? 'today' : '',
        has.has(day) ? 'has-lessons' : ''
      ].filter(Boolean).join(' ');
      return `<button class="${cls}" onclick="chooseDay46('${day}')">
        <span>${wdNames[i]}</span>
        <b>${Number(day.slice(8))}</b>
        <i></i>
      </button>`;
    }).join('');

    const items = d.schedule.filter(x => x.date === selected46).sort((a, b) => a.time.localeCompare(b.time));
    const covered = items.length > 0 || (campus40.coverage46 || []).includes(selected46);
    const hasToken = typeof getServerToken === 'function' && !!getServerToken();

    return `<div class="card-head60" style="margin-bottom:8px">
      <div>
        <h1>Расписание</h1>
        <div class="card-sub60">${fmt46(selected46, { month: 'long', year: 'numeric' })}</div>
      </div>
      <div class="row" style="gap:6px">
        <button class="plain" aria-label="Предыдущая неделя" onclick="chooseDay46('${dateShift48(selected46, -7)}')">‹</button>
        <button class="plain" onclick="chooseDay46('${today}')">Сегодня</button>
        <button class="plain" aria-label="Следующая неделя" onclick="chooseDay46('${dateShift48(selected46, 7)}')">›</button>
      </div>
    </div>
    <div class="week-strip60">${strip}</div>
    <section class="card">
      <div class="card-head60">
        <div>
          <h2>${fmt46(selected46, { weekday: 'long', day: 'numeric', month: 'long' })}</h2>
          <div class="card-sub60">${items.length ? items.length + ' зан.' : (covered ? 'Выходной / без пар' : 'Нет загруженных данных')}</div>
        </div>
      </div>
      ${!hasToken && !items.length
        ? `<div class="empty60"><b>Войди в МГЮА</b><div style="margin-bottom:12px">Подключи личный кабинет, чтобы загрузить расписание.</div><button class="primary" onclick="openCampus45()">Войти в МГЮА</button></div>`
        : items.length
          ? `<div class="lessons60">${items.map(renderLesson60).join('')}</div>`
          : `<div class="empty60"><b>${covered ? 'Свободный день' : 'Нет данных на эту неделю'}</b><div>${covered ? 'На выбранную дату занятий нет.' : 'Загружены ближайшие 4 недели расписания.'}</div></div>`}
    </section>`;
  }

  // Enhanced score coloring for subject54
  const origSubject54 = subject54;
  subject54 = function(entry) {
    let html = origSubject54(entry);
    const x = entry.subject;
    const d = detail49(x) || {};
    const bars = parseFloat(String(d.bars === '' || d.bars == null ? x.current : d.bars).replace(',', '.'));
    if (Number.isFinite(bars)) {
      const cls = bars >= 40 ? 'high' : bars >= 20 ? 'mid' : 'low';
      html = html.replace('<div class="score54">', '<div class="score54 ' + cls + '">');
    }
    return html;
  };

  window.setAdmFilter60 = val => {
    admission48 = val;
    const sel = $('admission48');
    if (sel) sel.value = val;
    document.querySelectorAll('.adm-seg60 button').forEach(b => b.setAttribute('aria-pressed', String(b.dataset.v === val)));
    searchCampus48();
  };

  // Dedicated clean Grades & Admissions view (removes the 10 redundant chips!)
  campusPage40 = function() {
    const full = data40();
    if (campusTab40 === 'schedule') return scheduleView60(full);
    if (campusTab40 === 'sync' || campusTab40 === 'profile') return settings();
    campusTab40 = 'grades';

    const d = journalView46(full);
    const available = periods46(full);
    const active = activePeriod46(full);
    const total = d.subjects.length;
    const admitted = d.subjects.filter(s => /^допущ/i.test(String(s.admission || ''))).length;
    const avg = avgBars60(d.subjects);
    const hasToken = typeof getServerToken === 'function' && !!getServerToken();

    const periodSeg = available.length > 1
      ? `<div class="seg60" style="margin-bottom:14px">${available.map(p =>
          `<button aria-pressed="${p === active}" onclick="choosePeriod46('${esc(p)}')">${esc(p)}</button>`
        ).join('')}</div>`
      : (active ? `<div class="small" style="margin-bottom:10px">${esc(active)}</div>` : '');

    return `<div class="card-head60" style="margin-bottom:10px">
      <div><h1>Оценки и допуски</h1></div>
      ${hasToken ? '<button class="plain" onclick="beginSync(false, true)">Обновить</button>' : '<button class="primary" onclick="openCampus45()">Войти в МГЮА</button>'}
    </div>
    ${periodSeg}
    <div class="grades-summary60">
      <div class="kpi60"><span>Дисциплин</span><strong>${total}</strong></div>
      <div class="kpi60 ${total && admitted === total ? 'good' : total ? 'warn' : ''}"><span>Допущено</span><strong>${total ? admitted + '/' + total : '—'}</strong></div>
      <div class="kpi60"><span>Средний БАРС</span><strong>${esc(avg)}</strong></div>
    </div>
    <div class="filter-bar60">
      <input type="search" id="query48" value="${esc(query48)}" placeholder="Поиск по предметам…" aria-label="Найти дисциплину" oninput="searchCampus48()">
      <select id="admission48" hidden onchange="searchCampus48()">
        <option value="all" ${admission48 === 'all' ? 'selected' : ''}>Все</option>
        <option value="yes" ${admission48 === 'yes' ? 'selected' : ''}>Допущен</option>
        <option value="no" ${admission48 === 'no' ? 'selected' : ''}>Не допущен</option>
      </select>
      <div class="seg60 adm-seg60">
        <button data-v="all" aria-pressed="${admission48 === 'all'}" onclick="setAdmFilter60('all')">Все</button>
        <button data-v="yes" aria-pressed="${admission48 === 'yes'}" onclick="setAdmFilter60('yes')">Допущен</button>
        <button data-v="no" aria-pressed="${admission48 === 'no'}" onclick="setAdmFilter60('no')">Не допущен</button>
      </div>
    </div>
    <div id="results48"></div>`;
  };

  // Clean Profile & Settings screen (removes all legacy AI-weight/JSON-import clutter)
  settings = function() {
    const p = data40().profile || {};
    const user = typeof getServerUser === 'function' ? getServerUser() : null;
    const displayName = p.name || (user && user.label) || 'Студент МГЮА';
    const meta = [p.group, p.course ? p.course + ' курс' : '', p.program].filter(Boolean).join(' · ');
    const ratingVal = p.rating ? String(p.rating).replace('.', ',') : '—';
    const doneTickets = DATA.filter(x => store.seen.includes(x.id)).length;
    const showInstall = typeof webHelp === 'function' && !(navigator.standalone || matchMedia('(display-mode: standalone)').matches);

    return `<h1 style="margin-bottom:14px!important">Профиль</h1>
    <section class="card profile-card60">
      <div class="avatar60">${esc(initials60())}</div>
      <div class="profile-info60">
        <h2>${esc(displayName)}</h2>
        <div class="small">${esc(meta || 'Подключи личный кабинет lk.msal.ru')}</div>
      </div>
      <div class="profile-rating60">
        <b>${esc(ratingVal)}</b>
        <span>Рейтинг</span>
      </div>
    </section>

    ${serverSyncView()}

    <h2 style="margin:20px 0 10px!important">Разделы и настройки</h2>
    <div class="menu-list60">
      <button class="menu-item60" onclick="theme()">
        <span class="tool-ico60">${ICONS60.palette}</span>
        <div><b>Оформление</b><div class="small">Тёмная / светлая тема и цветовая палитра</div></div>
        <span class="chev60">›</span>
      </button>
      <button class="menu-item60" onclick="openMaterials50()">
        <span class="tool-ico60">${ICONS60.materials}</span>
        <div><b>Материалы и билеты</b><div class="small">История России · изучено ${doneTickets} из 80</div></div>
        <span class="chev60">›</span>
      </button>
      <button class="menu-item60" onclick="go('assistant')">
        <span class="tool-ico60">${ICONS60.ai}</span>
        <div><b>ИППУ AI</b><div class="small">Локальный помощник по учёбе и задачам</div></div>
        <span class="chev60">›</span>
      </button>
      <button class="menu-item60" onclick="go('stats')">
        <span class="tool-ico60">${ICONS60.stats}</span>
        <div><b>Статистика подготовки</b><div class="small">Прогресс по билетам и история ответов</div></div>
        <span class="chev60">›</span>
      </button>
      ${showInstall ? `<button class="menu-item60" onclick="webHelp()">
        <span class="tool-ico60">${ICONS60.home}</span>
        <div><b>Добавить на экран «Домой»</b><div class="small">Установить как приложение на iPhone</div></div>
        <span class="chev60">›</span>
      </button>` : ''}
    </div>

    <details class="card" style="margin-top:16px">
      <summary style="cursor:pointer;font-weight:650;color:var(--muted)">Дополнительно · локальные данные</summary>
      <p class="note" style="margin-top:10px">Сброс очистит только сохранённый кэш на этом устройстве. Данные в личном кабинете МГЮА не затрагиваются.</p>
      <button class="plain wide" style="margin-top:8px" onclick="if(confirm('Сбросить локальные данные приложения?')){localStorage.clear();location.reload();}">Очистить локальные данные</button>
    </details>`;
  };

  // Keep Android back & header sync indicator in sync on every render
  const renderBefore60 = render;
  render = function() {
    renderBefore60();
    updateHeader60();
  };

  window.handleAppBack = function() {
    const dlg = document.querySelector('dialog[open]');
    if (dlg) { dlg.close(); return true; }
    if (view === 'home') return false;
    if (view === 'study') { showList('all'); return true; }
    if (view === 'materials' && selectedSubject50) { openMaterials50(); return true; }
    go('home');
    return true;
  };
})();
