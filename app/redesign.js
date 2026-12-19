// 7.0 — Liquid Glass UX, Sapphire-Cyan Palette, Live Class Status, Month Calendar & Progress Bars
(() => {
  const GLASS_PALETTES = [
    ['ocean', 'Сапфир', 204, 178, 224],
    ['jade', 'Изумруд', 158, 184, 132],
    ['ice', 'Ледник', 190, 212, 168],
    ['graphite', 'Титан', 215, 200, 228],
    ['sunset', 'Янтарь', 28, 352, 46],
    ['rose', 'Коралл', 344, 14, 320],
    ['lavender', 'Лаванда', 262, 218, 294]
  ];

  // One-time migration from legacy violet default ('aurora') to fresh Sapphire-Cyan Liquid Glass
  if (!store.v7LiquidGlass) {
    if (!store.palette || store.palette === 'aurora') store.palette = 'ocean';
    store.v7LiquidGlass = true;
    save();
  }

  applyTheme = function() {
    const p = GLASS_PALETTES.find(x => x[0] === store.palette) || GLASS_PALETTES[0];
    const root = document.documentElement;
    root.dataset.theme = store.theme === 'system' ? (media.matches ? 'dark' : 'light') : (store.theme === 'dark' ? 'dark' : 'light');
    root.style.setProperty('--h', p[2]);
    root.style.setProperty('--h2', p[3]);
    root.style.setProperty('--h3', p[4]);
    if (p[0] === 'graphite') root.style.setProperty('--sat', '16%');
    else root.style.removeProperty('--sat');
    save();
    const current = $('themeCurrent');
    if (current) current.textContent = p[1] + ' · ' + (modes.find(x => x[0] === store.theme) || modes[0])[1];
  };

  theme = function() {
    const dlg = $('themeDialog');
    dlg.innerHTML = `<div class="row between" style="margin-bottom:10px">
      <div><div class="small">Жидкое стекло</div><h2 id="themeTitle" style="margin:2px 0 0">Оформление</h2></div>
      <button class="plain" onclick="closeTheme()" aria-label="Закрыть">✕</button>
    </div>
    <p class="note">Выбери режим и оттенок жидкого стекла. Изменения применяются мгновенно.</p>
    <div class="seg60" style="width:100%;display:grid;grid-template-columns:repeat(3,1fr);margin:12px 0 18px">
      ${modes.map(([v, t]) => `<button aria-pressed="${store.theme === v}" onclick="chooseMode('${v}')">${t}</button>`).join('')}
    </div>
    <h3 style="margin-bottom:10px">Цветовая палитра</h3>
    <div class="theme-grid">
      ${GLASS_PALETTES.map(([v, t, h, h2, h3]) => `<button class="palette" aria-pressed="${(store.palette || 'ocean') === v}" onclick="choosePalette('${v}')">
        <span class="swatch" style="--ph:${h};--ph2:${h2};--ph3:${h3};--ps:${v === 'graphite' ? '16%' : '86%'}"></span>
        <span>${t}</span>
      </button>`).join('')}
    </div>
    <button class="primary wide" style="margin-top:18px" onclick="closeTheme()">Готово</button>`;
    if (!dlg.open) {
      if (typeof dlg.showModal === 'function') dlg.showModal();
      else dlg.setAttribute('open', '');
    }
  };

  window.pickPalette70 = v => { store.palette = v; applyTheme(); render(); };
  window.pickMode70 = v => { store.theme = v; applyTheme(); render(); };
  applyTheme();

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

  let monthCalOpen70 = false;
  window.toggleMonthCal70 = () => { monthCalOpen70 = !monthCalOpen70; render(); };

  // Default to 1st semester of the student's current/latest course on initial load
  activePeriod46 = function(d) {
    const available = periods46(d);
    if (period46 && available.includes(period46)) return period46;
    const maxCourse = available.reduce((m, p) => Math.max(m, Number(p.match(/^(\d+)/)?.[1] || 0)), 0)
      || Number(d.profile?.course || 1) || 1;
    const firstSem = available.find(p => p === `${maxCourse} курс, 1 семестр`);
    return firstSem || available.find(p => /,\s*1\s*семестр$/i.test(p)) || available[0] || `${maxCourse} курс, 1 семестр`;
  };

  function mskMinutes70() {
    try {
      const parts = new Intl.DateTimeFormat('en-GB', {
        timeZone: 'Europe/Moscow', hour: '2-digit', minute: '2-digit', hour12: false
      }).format(new Date()).split(':');
      return Number(parts[0]) * 60 + Number(parts[1]);
    } catch (_) {
      const n = new Date();
      return n.getHours() * 60 + n.getMinutes();
    }
  }

  function parseRangeMin70(timeStr) {
    const ms = String(timeStr || '').match(/(\d{1,2}):(\d{2})/g);
    if (!ms || !ms.length) return null;
    const toM = s => { const [h, m] = s.split(':').map(Number); return h * 60 + m; };
    const start = toM(ms[0]);
    const end = ms[1] ? toM(ms[1]) : start + 80;
    return { start, end, startStr: ms[0], endStr: ms[1] || '' };
  }

  function isLessonNow70(x) {
    if (x.date !== date40()) return false;
    const r = parseRangeMin70(x.time);
    if (!r) return false;
    const now = mskMinutes70();
    return now >= r.start && now <= r.end;
  }

  function liveStatusBanner70(d) {
    const today = date40();
    const now = mskMinutes70();
    const todayItems = d.schedule.filter(x => x.date === today).sort((a, b) => a.time.localeCompare(b.time));
    for (const x of todayItems) {
      const r = parseRangeMin70(x.time);
      if (!r) continue;
      if (now >= r.start && now <= r.end) {
        const left = r.end - now;
        return `<div class="live-banner70 now">
          <div class="live-left70"><span class="pulse70"></span><div><b>Идёт сейчас · ${esc(x.subject)}</b> <span class="muted70">до ${esc(r.endStr)} (${left} мин)${x.room ? ' · ' + esc(x.room) : ''}</span></div></div>
          <button class="plain" style="padding:6px 11px!important;font-size:12px!important" onclick="showSchedule48('${today}')">Пара ›</button>
        </div>`;
      }
      if (r.start > now) {
        const diff = r.start - now;
        const when = diff < 60 ? `через ${diff} мин` : `через ${Math.floor(diff / 60)} ч ${diff % 60 ? (diff % 60) + ' мин' : ''}`.trim();
        return `<div class="live-banner70">
          <div class="live-left70"><span class="status-dot60 ok"></span><div><b>Следующая пара ${esc(when)}</b> <span class="muted70">· ${esc(r.startStr)} · ${esc(x.subject)}${x.room ? ' · ' + esc(x.room) : ''}</span></div></div>
        </div>`;
      }
    }
    const tomorrow = date40(1);
    const tmrItems = d.schedule.filter(x => x.date === tomorrow).sort((a, b) => a.time.localeCompare(b.time));
    if (todayItems.length && tmrItems.length) {
      const first = tmrItems[0];
      return `<div class="live-banner70">
        <div class="live-left70"><span class="status-dot60 ok"></span><div><b>На сегодня пары завершены</b> <span class="muted70">· Завтра в ${esc(String(first.time || '').split(/[–-]/)[0].trim())} — ${esc(first.subject)}</span></div></div>
      </div>`;
    }
    return '';
  }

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

  function avgBarsNum60(subjects) {
    const nums = subjects.map(s => {
      const d = detail49(s) || {};
      const mods = Array.isArray(d.modules) ? d.modules.filter(m => m && typeof m.title === 'string') : [];
      if (mods.length) {
        for (let i = mods.length - 1; i >= 0; i--) {
          const rawM = mods[i].result === '' || mods[i].result == null ? mods[i].current : mods[i].result;
          const nM = parseFloat(String(rawM ?? '').replace(',', '.'));
          if (Number.isFinite(nM) && nM > 0) return nM;
        }
      }
      const raw = d.bars === '' || d.bars == null ? s.current : d.bars;
      const n = parseFloat(String(raw ?? '').replace(',', '.'));
      return Number.isFinite(n) && n > 0 && n <= 5 ? n : null;
    }).filter(n => n !== null);
    if (!nums.length) return null;
    return nums.reduce((a, b) => a + b, 0) / nums.length;
  }

  function lessonKind60(type, subject) {
    const t = String(type || '').toLowerCase();
    const s = String(subject || '').toLowerCase();
    if (/физич|физкульт|спорт|электив.*физ/.test(s)) return 'sport';
    if (/лаборатор/.test(t)) return 'lab';
    if (/лекц/.test(t)) return 'lecture';
    if (/экзам|зач[её]т|контроль|консульт/.test(t)) return 'exam';
    return 'practice';
  }

  function renderLesson60(x) {
    const parts = String(x.time || '—').split(/[–—-]/);
    const tStart = (parts[0] || '—').trim();
    const tEnd = (parts[1] || '').trim();
    const kind = lessonKind60(x.type, x.subject);
    const now = isLessonNow70(x);
    const typeShort = String(x.type || '')
      .replace(/Практические и семинарские занятия/i, 'семинар')
      .replace(/Чтение лекций/i, 'лекция')
      .replace(/Лабораторные занятия/i, 'лабораторная')
      .trim()
      .toLowerCase();
    const metaParts = [];
    if (now) metaParts.push('<span class="lesson-now79">● сейчас</span>');
    if (typeShort) metaParts.push(esc(typeShort));
    if (x.room) metaParts.push(esc(x.room));
    const cleanSubj = String(x.subject || '').replace(/\s*@\s*$/, '').trim();
    const clickAttr = cleanSubj ? `onclick="openSubject72('${esc(cleanSubj)}')"` : '';
    return `<button type="button" class="lesson60 ${kind} ${now ? 'is-now70' : ''}" ${clickAttr}>
      <span class="lesson-time60"><b>${esc(tStart)}</b>${tEnd ? '<small>' + esc(tEnd) + '</small>' : ''}</span>
      <span class="lesson-bar79" aria-hidden="true"></span>
      <span class="lesson-body60">
        <span class="lesson-title79">${esc(cleanSubj || x.subject)}</span>
        ${metaParts.length ? '<span class="lesson-sub79">' + metaParts.join(' · ') + '</span>' : ''}
        ${x.teacher ? '<span class="lesson-teacher60">' + esc(x.teacher) + '</span>' : ''}
      </span>
      <span class="lesson-chev79" aria-hidden="true">›</span>
    </button>`;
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
    requestAnimationFrame(() => {
      const rect = hdr.getBoundingClientRect();
      if (rect.bottom > 40) {
        document.documentElement.style.setProperty('--rail-top70', Math.ceil(rect.bottom + 12) + 'px');
      }
    });
  }
  window.addEventListener('resize', updateHeader60);

  // Clean 5-tab mobile dock / 7-item desktop Liquid Glass rail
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

  home = function(progress) {
    const full = data40();
    const d = journalView46(full);
    const name = firstName60();
    const hasToken = typeof getServerToken === 'function' && !!getServerToken();
    const connected = hasToken && serverMeta.connected;
    const ratingVal = full.profile?.rating ? String(full.profile.rating).replace('.', ',') : '—';
    const avgNum = avgBarsNum60(d.subjects);
    const avgVal = avgNum !== null ? avgNum.toFixed(2).replace('.', ',') : '—';
    const avgPct = avgNum !== null ? Math.min(100, Math.max(4, Math.round((avgNum / 5) * 100))) : 0;
    const avgCls = avgNum === null ? '' : avgNum >= 4.2 ? 'good' : avgNum >= 3 ? 'mid' : 'low';
    const totalSubj = d.subjects.length;
    const admitted = d.subjects.filter(s => /^допущ/i.test(String(s.admission || ''))).length;
    const admText = totalSubj ? (admitted + ' / ' + totalSubj) : '—';
    const admPct = totalSubj ? Math.round((admitted / totalSubj) * 100) : 0;
    const admClass = totalSubj ? (admitted === totalSubj ? 'good' : 'warn') : '';
    const doneTickets = DATA.filter(x => store.seen.includes(x.id)).length;
    const activeTasks = sortedTasks();

    const guest = progress && !hasToken && !totalSubj && !full.profile?.rating;
    const statusBtn = connected
      ? `<button class="status-chip60" onclick="beginSync(false, true)"><span class="status-dot60 ok"></span>${campus40.importedAt ? esc(shortStamp48(campus40.importedAt)) : 'Синхронизировано'}</button>`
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
        : '<div class="empty60"><b>Все задачи выполнены</b><div>Добавь задачу вручную или через ИППУ AI.</div></div>'}
    </section>`;

    return `<section class="home-hero60">
      <div class="hero-top60">
        <div>
          <h1>${name ? 'Привет, ' + esc(name) : 'Учёба в МГЮА'}</h1>
          <div class="hero-date60">${fmt46(date40(), { weekday: 'long', day: 'numeric', month: 'long' })}</div>
        </div>
        ${guest ? `<svg class="academy" aria-hidden="true" viewBox="0 0 164 92" fill="none" stroke="currentColor" stroke-width="2" stroke-linejoin="round" stroke-linecap="round">
          <circle cx="82" cy="48" r="44" fill="currentColor" opacity=".09"/>
          <path d="M22 35 82 9l60 26H22Zm9 5h102M26 78h112M20 84h124M12 89h140"/>
          <path d="M40 45v28m6-28v28m20-28v28m6-28v28m20-28v28m6-28v28m20-28v28m6-28v28M82 18v12m-9-9h18m-18 0-4 7h8l-4-7m18 0-4 7h8l-4-7"/>
          <path d="M16 49v10m-5-5h10M140 9v12m-6-6h12M28 14h6m-3-3v6"/>
        </svg>` : statusBtn}
      </div>
      ${liveStatusBanner70(full)}
      <div class="kpi-grid60">
        ${guest ? `
        <button class="kpi60" onclick="openSubjects72()"><span>Билеты</span><strong>${progress.totalAll}</strong></button>
        <button class="kpi60" onclick="openSubjects72()"><span>Изучено</span><strong>${progress.seenAll}</strong></button>
        <button class="kpi60" onclick="openTasks()"><span>Задачи</span><strong>${activeTasks.length}</strong></button>` : `
        <button class="kpi60" onclick="go('settings')">
          <span>Рейтинг</span>
          <strong>${esc(ratingVal)}</strong>
          <small>баллов в МГЮА</small>
        </button>
        <button class="kpi60" onclick="setCampus40('grades')">
          <span>Средний БАРС</span>
          <strong>${esc(avgVal)}</strong>
          <div class="bar70 ${avgCls}"><i style="width:${avgPct}%"></i></div>
        </button>
        <button class="kpi60 ${admClass}" onclick="setCampus40('grades')">
          <span>Допуски</span>
          <strong>${esc(admText)}</strong>
          <div class="bar70 ${admClass === 'good' ? 'good' : 'mid'}"><i style="width:${admPct}%"></i></div>
        </button>`}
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

  function monthCalendar70(d) {
    const counts = new Map();
    for (const x of d.schedule) counts.set(x.date, (counts.get(x.date) || 0) + 1);
    const today = date40();
    const [y, m] = (month46 || selected46.slice(0, 7)).split('-').map(Number);
    const first = iso46(y, m, 1);
    const daysInMonth = new Date(Date.UTC(y, m, 0)).getUTCDate();
    const offset = (new Date(first + 'T12:00:00Z').getUTCDay() + 6) % 7;
    const wd = ['Пн', 'Вт', 'Ср', 'Чт', 'Пт', 'Сб', 'Вс'];
    const cells = [];
    for (let i = 0; i < offset; i++) cells.push('<div></div>');
    for (let dayNum = 1; dayNum <= daysInMonth; dayNum++) {
      const iso = iso46(y, m, dayNum);
      const cls = [
        'month-cell70',
        counts.has(iso) ? 'has' : '',
        iso === today ? 'today' : '',
        iso === selected46 ? 'active' : ''
      ].filter(Boolean).join(' ');
      cells.push(`<button class="${cls}" onclick="chooseDay46('${iso}')">${dayNum}</button>`);
    }
    return `<section class="card month-cal70">
      <div class="row between">
        <button class="plain" onclick="moveMonth46(-1)" aria-label="Предыдущий месяц">‹</button>
        <b style="text-transform:capitalize">${fmt46(first, { month: 'long', year: 'numeric' })}</b>
        <button class="plain" onclick="moveMonth46(1)" aria-label="Следующий месяц">›</button>
      </div>
      <div class="month-grid70">
        ${wd.map(w => '<div class="month-wd70">' + w + '</div>').join('')}
        ${cells.join('')}
      </div>
    </section>`;
  }

  function scheduleView60(d) {
    const counts = new Map();
    for (const x of d.schedule) counts.set(x.date, (counts.get(x.date) || 0) + 1);
    const today = date40();
    const start = dateShift48(selected46, -((new Date(selected46 + 'T12:00:00Z').getUTCDay() + 6) % 7));
    const wdNames = ['Пн', 'Вт', 'Ср', 'Чт', 'Пт', 'Сб', 'Вс'];
    const strip = Array.from({ length: 7 }, (_, i) => {
      const day = dateShift48(start, i);
      const n = Math.min(3, counts.get(day) || 0);
      const cls = [
        'day-btn60',
        day === selected46 ? 'active' : '',
        day === today ? 'today' : ''
      ].filter(Boolean).join(' ');
      return `<button class="${cls}" onclick="chooseDay46('${day}')">
        <span>${wdNames[i]}</span>
        <b>${Number(day.slice(8))}</b>
        <span class="day-dots70">${'<i></i>'.repeat(n)}</span>
      </button>`;
    }).join('');

    const items = d.schedule.filter(x => x.date === selected46).sort((a, b) => a.time.localeCompare(b.time));
    const covered = items.length > 0 || (campus40.coverage46 || []).includes(selected46);
    const hasToken = typeof getServerToken === 'function' && !!getServerToken();
    const pairLabel = items.length ? (items.length === 1 ? '1 пара' : items.length < 5 ? items.length + ' пары' : items.length + ' пар') : (covered ? 'Выходной · без пар' : 'Нет загруженных данных');

    return `<div class="card-head60" style="margin-bottom:8px">
      <div>
        <h1>Расписание</h1>
        <div class="card-sub60">${fmt46(selected46, { month: 'long', year: 'numeric' })}</div>
      </div>
      <div class="row" style="gap:6px">
        <button class="plain" aria-label="Предыдущая неделя" onclick="chooseDay46('${dateShift48(selected46, -7)}')">‹</button>
        <button class="plain" onclick="chooseDay46('${today}')">Сегодня</button>
        <button class="plain" aria-label="Следующая неделя" onclick="chooseDay46('${dateShift48(selected46, 7)}')">›</button>
        <button class="${monthCalOpen70 ? 'secondary' : 'plain'}" onclick="toggleMonthCal70()">Месяц</button>
      </div>
    </div>
    <div class="week-strip60">${strip}</div>
    ${monthCalOpen70 ? monthCalendar70(d) : ''}
    <div class="sched-day-head79">
      <h2>${fmt46(selected46, { weekday: 'long', day: 'numeric', month: 'long' })}</h2>
      <span class="pill">${esc(pairLabel)}</span>
    </div>
    ${!hasToken && !items.length
      ? `<section class="card"><div class="empty60"><b>Войди в МГЮА</b><div style="margin-bottom:12px">Подключи личный кабинет, чтобы загрузить расписание.</div><button class="primary" onclick="openCampus45()">Войти в МГЮА</button></div></section>`
      : items.length
        ? `<div class="lessons60 lessons-standalone79">${items.map(renderLesson60).join('')}</div>`
        : `<section class="card"><div class="empty60"><b>${covered ? 'Свободный день' : 'Нет данных на эту неделю'}</b><div>${covered ? 'На выбранную дату занятий нет.' : 'Загружены ближайшие 4 недели расписания.'}</div></div></section>`}`;
  }

  // Enhanced subject card with liquid progress bar + color-coded score pill
  const origSubject54 = subject54;
  subject54 = function(entry) {
    let html = origSubject54(entry);
    const x = entry.subject;
    const d = detail49(x) || {};
    const bars = parseFloat(String(d.bars === '' || d.bars == null ? x.current : d.bars).replace(',', '.'));
    if (Number.isFinite(bars)) {
      const cls = bars >= 40 ? 'high' : bars >= 20 ? 'mid' : 'low';
      const barCls = bars >= 40 ? 'good' : bars >= 20 ? 'mid' : 'low';
      const pct = Math.min(100, Math.max(3, Math.round((bars / 60) * 100)));
      html = html.replace('<div class="score54">', '<div class="score54 ' + cls + '">');
      html = html.replace('<div class="badges54">', `<div class="bar70 subj-bar70 ${barCls}"><i style="width:${pct}%"></i></div><div class="badges54">`);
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
    const avgNum = avgBarsNum60(d.subjects);
    const avg = avgNum !== null ? avgNum.toFixed(1).replace('.', ',') : '—';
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

    <section class="card" style="margin-top:14px">
      <div class="card-head60" style="margin-bottom:10px">
        <div><h3>Оформление · Жидкое стекло</h3><div class="small">Выбери тему и цвет одним касанием</div></div>
      </div>
      <div class="seg60" style="width:100%;display:grid;grid-template-columns:repeat(3,1fr)">
        ${modes.map(([v, t]) => `<button aria-pressed="${store.theme === v}" onclick="pickMode70('${v}')">${t}</button>`).join('')}
      </div>
      <div class="palette-bar70">
        ${GLASS_PALETTES.map(([v, t, h, h2]) => `<button class="orb70" title="${t}" aria-label="${t}" aria-pressed="${(store.palette || 'ocean') === v}" style="--oh:${h};--oh2:${h2}" onclick="pickPalette70('${v}')"></button>`).join('')}
      </div>
    </section>

    <h2 style="margin:20px 0 10px!important">Разделы</h2>
    <div class="menu-list60">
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
