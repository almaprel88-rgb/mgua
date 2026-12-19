// 7.2 — Subjects Directory, Subject Hub ("Мои баллы" + "Решения и подготовка"), Multi-Deck Tickets, Folders & Multi-Subject AI
(() => {
  const CATALOG = /* materials_catalog.json */;
  window.MATERIALS_CATALOG = CATALOG;

  const SUBJ_ICONS = {
    grid4: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.9" stroke-linecap="round" stroke-linejoin="round"><rect x="3.5" y="3.5" width="7" height="7" rx="2"/><rect x="13.5" y="3.5" width="7" height="7" rx="2"/><rect x="3.5" y="13.5" width="7" height="7" rx="2"/><rect x="13.5" y="13.5" width="7" height="7" rx="2"/></svg>',
    chevron: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="m9 6 6 6-6 6"/></svg>',
    bars: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M4 19h16"/><rect x="6" y="11" width="3" height="5" rx="1"/><rect x="10.5" y="7" width="3" height="9" rx="1"/><rect x="15" y="9" width="3" height="7" rx="1"/></svg>',
    scroll: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.9" stroke-linecap="round" stroke-linejoin="round"><path d="M8 21h12a2 2 0 0 0 2-2v-2H10v2a2 2 0 1 1-4 0V5a2 2 0 1 0-4 0v3h4"/><path d="M19 17V5a2 2 0 0 0-2-2H6"/><path d="M10 8h6M10 12h6"/></svg>',
    scales: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.9" stroke-linecap="round" stroke-linejoin="round"><path d="M12 3v18M5 21h14M6 7h12"/><path d="m6 7-3 6a3 3 0 0 0 6 0L6 7z"/><path d="m18 7-3 6a3 3 0 0 0 6 0l-3-6z"/></svg>',
    shield: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.9" stroke-linecap="round" stroke-linejoin="round"><path d="M12 3 5 6v6c0 5 3.5 8 7 9 3.5-1 7-4 7-9V6z"/><path d="M9 12h6M12 9v6"/></svg>',
    columns: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.9" stroke-linecap="round" stroke-linejoin="round"><path d="M3 20h18M4 10h16M12 4 4 8h16zM6 10v10M10 10v10M14 10v10M18 10v10"/></svg>',
    landmark: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.9" stroke-linecap="round" stroke-linejoin="round"><path d="M3 21h18M5 21V9l7-5 7 5v12"/><path d="M9 21v-6h6v6M9 11h6"/></svg>',
    star: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.9" stroke-linecap="round" stroke-linejoin="round"><path d="m12 3 2.8 5.7 6.2.9-4.5 4.4 1.1 6.2L12 17.3 6.4 20.2l1.1-6.2L3 9.6l6.2-.9z"/></svg>',
    globe: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.9" stroke-linecap="round" stroke-linejoin="round"><circle cx="12" cy="12" r="9"/><path d="M3 12h18M12 3a14 14 0 0 1 0 18M12 3a14 14 0 0 0 0 18"/></svg>',
    feather: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.9" stroke-linecap="round" stroke-linejoin="round"><path d="M20.24 12.24a6 6 0 0 0-8.49-8.49L5 10.5V19h8.5z"/><path d="M16 8 2 22M17.5 15H9"/></svg>',
    gavel: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.9" stroke-linecap="round" stroke-linejoin="round"><path d="m14 13-7.5 7.5a2.12 2.12 0 1 1-3-3L11 10"/><path d="m16 16 6-6-6-6-6 6z"/><path d="M2 21h8"/></svg>',
    compass: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.9" stroke-linecap="round" stroke-linejoin="round"><circle cx="12" cy="12" r="9"/><polygon points="15.5 8.5 13.5 13.5 8.5 15.5 10.5 10.5 15.5 8.5"/></svg>',
    speech: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.9" stroke-linecap="round" stroke-linejoin="round"><path d="M21 14a4 4 0 0 1-4 4H8l-5 3V6a4 4 0 0 1 4-4h10a4 4 0 0 1 4 4z"/><path d="M8 9h8M8 13h5"/></svg>',
    chart: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.9" stroke-linecap="round" stroke-linejoin="round"><path d="M3 3v18h18"/><path d="m7 15 4-4 3 3 6-7"/></svg>',
    activity: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.9" stroke-linecap="round" stroke-linejoin="round"><path d="M3 12h4l3-7 4 14 3-7h4"/></svg>',
    cube: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.9" stroke-linecap="round" stroke-linejoin="round"><path d="M12 3 4 7.5v9L12 21l8-4.5v-9z"/><path d="M12 12 4 7.5M12 12l8-4.5M12 12v9"/></svg>',
    tickets: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.9" stroke-linecap="round" stroke-linejoin="round"><path d="M4 5.5A2.5 2.5 0 0 1 6.5 3H20v17H6.5A2.5 2.5 0 0 1 4 17.5z"/><path d="M4 17.5A2.5 2.5 0 0 1 6.5 15H20"/><path d="M9 7h7M9 11h5"/></svg>',
    teacher: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.9" stroke-linecap="round" stroke-linejoin="round"><path d="M22 10 12 5 2 10l10 5z"/><path d="M6 12v5c0 1.7 2.7 3 6 3s6-1.3 6-3v-5"/><path d="M22 10v6"/></svg>',
    pencil: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.9" stroke-linecap="round" stroke-linejoin="round"><path d="M17 3a2.85 2.83 0 1 1 4 4L7.5 20.5 2 22l1.5-5.5z"/><path d="m15 5 4 4"/></svg>',
    folder: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.9" stroke-linecap="round" stroke-linejoin="round"><path d="M3 7a2 2 0 0 1 2-2h4l2 2h8a2 2 0 0 1 2 2v8a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2z"/></svg>',
    ai: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.9" stroke-linecap="round" stroke-linejoin="round"><path d="M12 3l1.9 5.1L19 10l-5.1 1.9L12 17l-1.9-5.1L5 10l5.1-1.9z"/><path d="M19 16l.8 2.2L22 19l-2.2.8L19 22l-.8-2.2L16 19l2.2-.8z"/></svg>',
    book: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.9" stroke-linecap="round" stroke-linejoin="round"><path d="M4 19.5A2.5 2.5 0 0 1 6.5 17H20"/><path d="M6.5 2H20v20H6.5A2.5 2.5 0 0 1 4 19.5v-15A2.5 2.5 0 0 1 6.5 2z"/></svg>',
    home: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.9" stroke-linecap="round" stroke-linejoin="round"><path d="M3 10.5 12 3l9 7.5V20a1 1 0 0 1-1 1h-5.5v-6.5h-5V21H4a1 1 0 0 1-1-1z"/></svg>',
    schedule: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.9" stroke-linecap="round" stroke-linejoin="round"><rect x="3" y="4.5" width="18" height="16.5" rx="3"/><path d="M8 2.5v4M16 2.5v4M3 9.5h18"/></svg>',
    tasks: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.9" stroke-linecap="round" stroke-linejoin="round"><rect x="3.5" y="3.5" width="17" height="17" rx="4"/><path d="m8.5 12 2.4 2.4 4.8-5"/></svg>',
    menu: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.9" stroke-linecap="round" stroke-linejoin="round"><circle cx="12" cy="8" r="4"/><path d="M4.5 20a7.5 7.5 0 0 1 15 0"/></svg>'
  };

  // Sub-navigation state inside Subjects
  let subjectSubView72 = ''; // '' | 'scores' | 'folder'
  let activeFolderId72 = '';
  let activeDeckId72 = 'history_ru_tickets';
  let activeDeckSubject72 = 'История России';
  let folderSearch72 = '';

  if (!store.decks || typeof store.decks !== 'object') store.decks = {};

  function cleanName72(raw) {
    return String(raw || '').replace(/\s*@\s*$/, '').trim();
  }

  function hashHue72(name) {
    let h = 0;
    for (let i = 0; i < name.length; i++) h = (h * 31 + name.charCodeAt(i)) % 360;
    return h;
  }

  function isFirstSemester72() {
    if (typeof activePeriod46 !== 'function' || typeof data40 !== 'function') return true;
    const p = activePeriod46(data40());
    if (!p) return true;
    const m = String(p).match(/(\d+)\s*семестр/i);
    return !m || Number(m[1]) === 1;
  }

  function catalogEntry72(subjName) {
    const clean = cleanName72(subjName);
    const low = clean.toLowerCase();
    const map = CATALOG.subjects || {};
    const wrap = v => (isFirstSemester72() ? v : { ...v, folders: [] });
    if (map[clean]) return wrap(map[clean]);
    for (const [k, v] of Object.entries(map)) {
      if (k.toLowerCase() === low) return wrap(v);
      if (v.shortName && v.shortName.toLowerCase() === low) return wrap(v);
    }
    for (const [k, v] of Object.entries(map)) {
      if (low.includes(k.toLowerCase()) || k.toLowerCase().includes(low)) return wrap(v);
    }
    return { shortName: clean, hue: hashHue72(clean), icon: 'book', folders: [] };
  }

  function getLectures72() {
    try {
      const raw = JSON.parse(localStorage.getItem('mgua.lectures.v1') || '[]');
      return Array.isArray(raw) ? raw : [];
    } catch (_) {
      return [];
    }
  }

  function subjectLectures72(subjName) {
    const low = cleanName72(subjName).toLowerCase();
    return getLectures72().filter(l => cleanName72(l.subject).toLowerCase() === low);
  }

  // Deck state abstraction (keeps History of Russia mapped to legacy store.seen/fav/history/drafts)
  function deckState72(deckId) {
    if (deckId === 'history_ru_tickets') {
      return {
        get seen() { return store.seen; },
        set seen(v) { store.seen = v; },
        get fav() { return store.fav; },
        set fav(v) { store.fav = v; },
        get history() { return store.history; },
        set history(v) { store.history = v; },
        get drafts() { return store.drafts; },
        set drafts(v) { store.drafts = v; },
        get last() { return store.last || 1; },
        set last(v) { store.last = v; }
      };
    }
    if (!store.decks[deckId]) {
      store.decks[deckId] = { seen: [], fav: [], history: [], drafts: {}, last: 1 };
    }
    const d = store.decks[deckId];
    if (!Array.isArray(d.seen)) d.seen = [];
    if (!Array.isArray(d.fav)) d.fav = [];
    if (!Array.isArray(d.history)) d.history = [];
    if (!d.drafts || typeof d.drafts !== 'object') d.drafts = {};
    if (!d.last) d.last = 1;
    return d;
  }

  function resolveFolder72(subjName, folderId) {
    const entry = catalogEntry72(subjName);
    const folders = Array.isArray(entry.folders) ? entry.folders : [];
    return folders.find(f => f.id === folderId) || null;
  }

  function getDeckMeta72(subjName, deckId) {
    const folder = resolveFolder72(subjName, deckId);
    if (!folder) {
      return {
        id: 'history_ru_tickets',
        subject: 'История России',
        title: 'Билеты',
        subtitle: '80 вопросов с ответами, повторение и самопроверка с ИИ',
        hue: 336,
        sections: SECTIONS,
        items: DATA,
        isHistory: true
      };
    }
    if (folder.legacyData) {
      return {
        id: folder.id,
        subject: subjName,
        title: folder.title,
        subtitle: folder.subtitle,
        hue: folder.hue || catalogEntry72(subjName).hue,
        sections: SECTIONS,
        items: DATA,
        isHistory: true
      };
    }
    return {
      id: folder.id,
      subject: subjName,
      title: folder.title,
      subtitle: folder.subtitle,
      hue: folder.hue || catalogEntry72(subjName).hue,
      sections: Array.isArray(folder.sections) ? folder.sections : [],
      items: Array.isArray(folder.items) ? folder.items : [],
      isHistory: false
    };
  }

  function activeDeck72() {
    return getDeckMeta72(activeDeckSubject72, activeDeckId72);
  }

  function pluralRu72(n, one, few, many) {
    const abs = Math.abs(n) % 100;
    const mod = abs % 10;
    if (abs >= 11 && abs <= 14) return n + ' ' + many;
    if (mod === 1) return n + ' ' + one;
    if (mod >= 2 && mod <= 4) return n + ' ' + few;
    return n + ' ' + many;
  }

  function subjectCountLabel72(n) {
    return pluralRu72(n, 'предмет', 'предмета', 'предметов');
  }
  function pubCountLabel72(n) {
    return pluralRu72(n, 'публикация', 'публикации', 'публикаций');
  }
  function ticketCountLabel72(n) {
    return pluralRu72(n, 'билет', 'билета', 'билетов');
  }
  function folderCountLabel72(n) {
    return pluralRu72(n, 'папка', 'папки', 'папок');
  }

  // Format relative date helper ("сегодня", "завтра", "через 3 дня")
  function relDays72(isoDate) {
    const today = date40();
    const a = new Date(today + 'T12:00:00Z');
    const b = new Date(isoDate + 'T12:00:00Z');
    const diff = Math.round((b - a) / 86400000);
    if (diff === 0) return 'сегодня';
    if (diff === 1) return 'завтра';
    if (diff > 1) return 'через ' + pluralRu72(diff, 'день', 'дня', 'дней');
    return '';
  }

  function nextLessonForSubject72(subjName, fullData) {
    const low = cleanName72(subjName).toLowerCase();
    const today = date40();
    const items = (fullData.schedule || [])
      .filter(x => x.date >= today && cleanName72(x.subject).toLowerCase() === low)
      .sort((a, b) => (a.date + ' ' + (a.time || '')).localeCompare(b.date + ' ' + (b.time || '')));
    return items[0] || null;
  }

  function findJournalSubject72(subjName, viewData) {
    const low = cleanName72(subjName).toLowerCase();
    return (viewData.subjects || []).find(x => cleanName72(x.name).toLowerCase() === low) || null;
  }

  function allDirectorySubjects72(fullData, viewData) {
    const ordered = [];
    const seen = new Set();
    const add = raw => {
      const n = cleanName72(raw);
      if (n && !seen.has(n.toLowerCase())) {
        seen.add(n.toLowerCase());
        ordered.push(n);
      }
    };
    const journalSubjs = (viewData.subjects || []).map(x => cleanName72(x.name)).filter(Boolean);
    if (journalSubjs.length) {
      journalSubjs.forEach(add);
    } else {
      (typeof initialSubjects50 !== 'undefined' ? initialSubjects50 : []).forEach(add);
    }
    // Include curated ticket/credit decks ONLY for 1st semester
    if (isFirstSemester72()) {
      Object.entries(CATALOG.subjects || {}).forEach(([k, v]) => {
        if (v.folders && v.folders.length && Number(v.semester || 1) === 1) add(k);
      });
    }
    // Include subjects that have user lectures
    getLectures72().forEach(l => add(l.subject));

    // Prioritize subjects that have materials/folders/lectures, then alphabetical
    return ordered.sort((a, b) => {
      const ca = (catalogEntry72(a).folders || []).length + subjectLectures72(a).length;
      const cb = (catalogEntry72(b).folders || []).length + subjectLectures72(b).length;
      if ((cb > 0) !== (ca > 0)) return cb > 0 ? 1 : -1;
      if (ca !== cb) return cb - ca;
      return a.localeCompare(b, 'ru');
    });
  }

  function subjectFolderStats72(subjName) {
    const entry = catalogEntry72(subjName);
    const folders = Array.isArray(entry.folders) ? entry.folders : [];
    const lecs = subjectLectures72(subjName);
    let ticketsTotal = 0;
    let ticketsSeen = 0;
    let notesTotal = lecs.length;
    for (const f of folders) {
      if (f.type === 'tickets') {
        const meta = getDeckMeta72(subjName, f.id);
        const st = deckState72(f.id);
        ticketsTotal += meta.items.length;
        ticketsSeen += meta.items.filter(x => st.seen.includes(x.id)).length;
      } else if (f.type === 'notes') {
        notesTotal += (f.items || []).length;
      }
    }
    const publications = folders.length + lecs.length;
    return { folders, lecs, ticketsTotal, ticketsSeen, notesTotal, publications };
  }

  function lastModuleGrade72(jSubj, det) {
    const modules = Array.isArray(det?.modules) ? det.modules.filter(m => m && typeof m.title === 'string') : [];
    const parseVal = v => {
      if (v === '' || v == null) return null;
      const num = parseFloat(String(v).replace(',', '.'));
      return Number.isFinite(num) ? { raw: String(v).replace('.', ','), num } : null;
    };
    if (modules.length > 0) {
      let lastAny = null;
      for (let i = modules.length - 1; i >= 0; i--) {
        const m = modules[i];
        const v = parseVal(m.result === '' || m.result == null ? m.current : m.result);
        if (v) {
          if (v.num > 0) return v;
          if (!lastAny) lastAny = v;
        }
      }
      if (lastAny) return lastAny;
    }
    if (jSubj) {
      return parseVal(det?.bars === '' || det?.bars == null ? jSubj.current : det.bars);
    }
    return null;
  }

  function buildSubjectCard72(subjName, fullData, viewData) {
    const entry = catalogEntry72(subjName);
    const hue = entry.hue;
    const icoSvg = SUBJ_ICONS[entry.icon] || SUBJ_ICONS.book;
    const jSubj = findJournalSubject72(subjName, viewData);
    const det = jSubj ? (detail49(jSubj) || {}) : {};
    const modules = Array.isArray(det.modules) ? det.modules.filter(m => m && typeof m.title === 'string') : [];
    const gradeObj = lastModuleGrade72(jSubj, det);
    const barsRaw = gradeObj ? gradeObj.raw : null;
    const barsNum = gradeObj ? gradeObj.num : NaN;
    const hasBars = gradeObj !== null;
    const admission = jSubj ? (jSubj.admission || (fullData.admissions || []).find(a => a.period === jSubj.period && cleanName72(a.subject) === subjName)?.status || '') : '';
    const nextCls = nextLessonForSubject72(subjName, fullData);
    const stats = subjectFolderStats72(subjName);

    // Build subtitle (Screenshot 1 style)
    let subtitle = '';
    if (nextCls) {
      const dLabel = fmt46(nextCls.date, { day: 'numeric', month: 'long', weekday: 'short' });
      const tStart = String(nextCls.time || '').split(/[–-]/)[0].trim();
      const rel = relDays72(nextCls.date);
      const kindShort = String(nextCls.type || '').replace(/Практические и семинарские занятия/i, 'на семинаре').replace(/Чтение лекций/i, 'на лекции').toLowerCase();
      subtitle = [dLabel + (tStart ? ' в ' + tStart : ''), kindShort, rel].filter(Boolean).join(' · ');
    } else if (jSubj) {
      const parts = [];
      if (hasBars) parts.push('Оценка ' + String(barsRaw).replace('.', ',') + ' из 5');
      if (admission) parts.push(admission);
      if (jSubj.type) parts.push(jSubj.type);
      subtitle = parts.join(' · ') || 'Нет ближайших занятий';
    } else if (stats.folders.length) {
      subtitle = stats.folders.map(f => f.title).join(' · ');
    } else {
      subtitle = 'Оценки БАРС и учебные материалы';
    }

    // Build segmented progress bar (Screenshot 1 style)
    let totalSegs = 3;
    let filledSegs = 0;
    let progText = '';

    if (modules.length > 0) {
      totalSegs = Math.min(5, Math.max(1, modules.length));
      const closedCount = modules.filter(m => {
        const res = m.result === '' || m.result == null ? m.current : m.result;
        return (res !== '' && res != null && Number(String(res).replace(',', '.')) > 0) || /^допущ/i.test(String(m.admission || ''));
      }).length;
      filledSegs = Math.min(totalSegs, Math.max(closedCount, hasBars && barsNum > 0 ? 1 : 0));
      progText = `модуль ${closedCount} из ${modules.length}`;
    } else if (hasBars) {
      totalSegs = 3;
      filledSegs = barsNum >= 4.2 ? 3 : barsNum >= 3 ? 2 : barsNum > 0 ? 1 : 0;
      progText = `Оценка ${String(barsRaw).replace('.', ',')} из 5`;
    } else if (stats.ticketsTotal > 0) {
      totalSegs = 3;
      const ratio = stats.ticketsSeen / stats.ticketsTotal;
      filledSegs = ratio >= 0.85 ? 3 : ratio >= 0.35 ? 2 : (ratio > 0 ? 1 : 1);
      progText = `${stats.ticketsSeen} из ${stats.ticketsTotal} билетов`;
    } else {
      totalSegs = 3;
      filledSegs = stats.publications > 0 ? Math.min(3, stats.publications) : 0;
      progText = stats.folders.length ? folderCountLabel72(stats.folders.length) : 'нет публикаций';
    }

    const extraPub = stats.publications > 0 && !progText.includes('билет') && !progText.includes('папк')
      ? ' · ' + pubCountLabel72(stats.publications)
      : (stats.publications > 0 && progText.includes('билет') ? ' · ' + pubCountLabel72(stats.publications) : '');

    const segsHtml = Array.from({ length: totalSegs }, (_, idx) => {
      let cls = '';
      if (filledSegs > 0) {
        if (idx === filledSegs - 1) cls = 'active';
        else if (idx < filledSegs - 1) cls = 'done';
      }
      return `<i class="${cls}"></i>`;
    }).join('');

    return `<button class="subj-card72" style="--sh:${hue}" onclick="openSubject72('${esc(subjName)}')">
      <span class="subj-ico72">${icoSvg}</span>
      <span class="subj-body72">
        <span class="subj-title72">${esc(subjName)}</span>
        <span class="subj-meta72">${esc(subtitle)}</span>
        <span class="subj-prog72">
          <span class="subj-segs72" aria-hidden="true">${segsHtml}</span>
          <span class="subj-prog-txt72">${esc(progText + extraPub)}</span>
        </span>
      </span>
      <span class="subj-chev72" aria-hidden="true">${SUBJ_ICONS.chevron}</span>
    </button>`;
  }

  // Render Subject Hub (Screenshot 2: "Мои баллы в МГЮА" + "Решения и подготовка" 2-col grid)
  function renderSubjectHub72(subjName) {
    const full = data40();
    const viewData = journalView46(full);
    const entry = catalogEntry72(subjName);
    const hue = entry.hue;
    const icoSvg = SUBJ_ICONS[entry.icon] || SUBJ_ICONS.book;
    const jSubj = findJournalSubject72(subjName, viewData);
    const det = jSubj ? (detail49(jSubj) || {}) : {};
    const modules = Array.isArray(det.modules) ? det.modules.filter(m => m && typeof m.title === 'string') : [];
    const gradeObj = lastModuleGrade72(jSubj, det);
    const barsRaw = gradeObj ? gradeObj.raw : null;
    const admission = jSubj ? (jSubj.admission || (full.admissions || []).find(a => a.period === jSubj.period && cleanName72(a.subject) === subjName)?.status || '') : '';
    const stats = subjectFolderStats72(subjName);

    // Scores summary text ("Оценка 4,75 из 5 · допущен · модулей 1 из 1") — non-breaking spaces keep each chunk on one line
    let scoresSub = '';
    if (jSubj) {
      const parts = [];
      if (barsRaw !== '' && barsRaw != null) parts.push(`Оценка\u00A0${barsRaw}\u00A0из\u00A05`);
      if (admission) parts.push(admission.toLowerCase().replace(/\s+/g, '\u00A0'));
      if (modules.length) {
        const closed = modules.filter(m => {
          const r = m.result === '' || m.result == null ? m.current : m.result;
          return (r !== '' && r != null && Number(String(r).replace(',', '.')) > 0) || /^допущ/i.test(String(m.admission || ''));
        }).length;
        parts.push(`модулей\u00A0${closed}\u00A0из\u00A0${modules.length}`);
      }
      scoresSub = parts.join(' · ') || 'Подробности оценок и занятий';
    } else {
      scoresSub = (typeof getServerToken === 'function' && getServerToken())
        ? 'Оценки в журнале пока не выставлены'
        : 'Войди в кабинет МГЮА, чтобы видеть оценки БАРС';
    }

    const heroMeta = [jSubj?.type, jSubj?.teacher, activePeriod46(full)].filter(Boolean).join(' · ');

    // Build cards for "Решения и подготовка" (2-column grid matching Screenshot 2)
    const cards = [];

    // 1. All configured folders for this subject (e.g. ТГП: "Зачёт" + "Личный зачёт преподавателя"; История: "Билеты")
    for (const f of stats.folders) {
      const fHue = f.hue || hue;
      const fIcon = SUBJ_ICONS[f.icon] || (f.type === 'tickets' ? SUBJ_ICONS.tickets : SUBJ_ICONS.folder);
      let desc = f.subtitle || '';
      let badge = '';
      if (f.type === 'tickets') {
        const meta = getDeckMeta72(subjName, f.id);
        const st = deckState72(f.id);
        const total = meta.items.length;
        const seenCnt = meta.items.filter(x => st.seen.includes(x.id)).length;
        badge = total ? `${seenCnt} / ${total} изучено` : 'готово к наполнению';
        if (!desc) desc = total ? `${ticketCountLabel72(total)} с ответами, повторение и самопроверка` : 'Папка для билетов и ответов';
      } else {
        const cnt = (f.items || []).length;
        badge = cnt ? pubCountLabel72(cnt) : 'папка';
      }
      const clickFn = f.type === 'tickets'
        ? `openDeck72('${esc(subjName)}','${esc(f.id)}')`
        : `openFolderNotes72('${esc(subjName)}','${esc(f.id)}')`;

      cards.push(`<button class="prep-card72" style="--ch:${fHue}" onclick="${clickFn}">
        <span class="prep-ico72">${fIcon}</span>
        <span class="prep-title72">${esc(f.title)}</span>
        <span class="prep-desc72">${esc(desc)}</span>
        <span class="prep-foot72"><span class="prep-badge72">${esc(badge)}</span></span>
      </button>`);
    }

    // 2. "Конспекты и лекции" folder card (shows user-uploaded AI lectures + curated notes)
    const lecCnt = stats.lecs.length;
    cards.push(`<button class="prep-card72" style="--ch:${(hue + 28) % 360}" onclick="openFolderNotes72('${esc(subjName)}','__lectures__')">
      <span class="prep-ico72">${SUBJ_ICONS.pencil}</span>
      <span class="prep-title72">Конспекты и лекции</span>
      <span class="prep-desc72">${lecCnt ? 'Твои оформленные конспекты и лекции по предмету' : 'Сохраняй фото и текст лекций через ИППУ AI'}</span>
      <span class="prep-foot72"><span class="prep-badge72">${lecCnt ? pluralRu72(lecCnt, 'лекция', 'лекции', 'лекций') : 'пусто'}</span></span>
    </button>`);

    // 3. "Решить ДЗ · ИППУ AI" card
    cards.push(`<button class="prep-card72" style="--ch:${(hue + 320) % 360}" onclick="openAiPreset71('solve','${esc(subjName)}','')">
      <span class="prep-ico72">${SUBJ_ICONS.ai}</span>
      <span class="prep-title72">Помощь ИППУ AI</span>
      <span class="prep-desc72">Разбор билетов, решение ДЗ, тестов и задач по фото</span>
      <span class="prep-foot72"><span class="prep-badge72">ИИ · ${esc(entry.shortName || 'МГЮА')}</span></span>
    </button>`);

    return `<div class="subj-nav72">
      <button class="plain" onclick="openSubjects72()">‹ Предметы</button>
      <button class="secondary" onclick="openAiPreset71('lecture','${esc(subjName)}','')">+ Лекция</button>
    </div>

    <div class="subj-hero72" style="--sh:${hue}">
      <span class="subj-ico72">${icoSvg}</span>
      <div style="min-width:0">
        <h1>${esc(subjName)}</h1>
        ${heroMeta ? `<div class="subj-hero-sub72">${esc(heroMeta)}</div>` : ''}
      </div>
    </div>

    <button class="scores-card72" style="--sh:${hue}" onclick="openSubjectScores72('${esc(subjName)}')">
      <span class="scores-ico72">${SUBJ_ICONS.bars}</span>
      <div style="min-width:0">
        <div class="scores-title72">Мои оценки в МГЮА</div>
        <div class="scores-sub72">${esc(scoresSub)}</div>
      </div>
      <span class="subj-chev72" aria-hidden="true">${SUBJ_ICONS.chevron}</span>
    </button>

    <div class="prep-heading72">
      <h2>Решения и подготовка</h2>
    </div>
    <div class="prep-grid72">
      ${cards.join('')}
    </div>`;
  }

  // Render Subject Scores Breakdown View (when clicking "Мои баллы в МГЮА")
  function renderSubjectScores72(subjName) {
    const full = data40();
    const viewData = journalView46(full);
    const jSubj = findJournalSubject72(subjName, viewData);
    const hasToken = typeof getServerToken === 'function' && !!getServerToken();

    if (!jSubj) {
      return `<div class="subj-nav72">
        <button class="plain" onclick="openSubject72('${esc(subjName)}')">‹ ${esc(subjName)}</button>
        ${hasToken ? '<button class="plain" onclick="beginSync(false, true)">Обновить</button>' : ''}
      </div>
      <h1 style="margin-bottom:10px!important">Мои оценки в МГЮА</h1>
      <div class="card empty60">
        <b>${hasToken ? 'По этому предмету пока нет записей в журнале' : 'Личный кабинет МГЮА не подключён'}</b>
        <div style="margin-bottom:14px">${hasToken ? 'Попробуй обновить данные или переключить семестр в списке предметов.' : 'Войди в lk.msal.ru, чтобы загрузить оценки БАРС, модули, допуски и отметки по датам.'}</div>
        ${hasToken ? '<button class="primary" onclick="beginSync(false, true)">Обновить данные</button>' : '<button class="primary" onclick="openCampus45()">Войти в МГЮА</button>'}
      </div>`;
    }

    const entries = (viewData.grades || []).filter(g => cleanName72(g.subject).toLowerCase() === cleanName72(subjName).toLowerCase());
    return `<div class="subj-nav72">
      <button class="plain" onclick="openSubject72('${esc(subjName)}')">‹ ${esc(subjName)}</button>
      <button class="plain" onclick="beginSync(false, true)">Обновить</button>
    </div>
    <h1 style="margin-bottom:12px!important">Мои оценки в МГЮА</h1>
    <div class="journal54">${subject54({ subject: jSubj, entries })}</div>`;
  }

  // Render Folder Notes / Lectures View
  function renderFolderNotes72(subjName, folderId) {
    const isLectures = folderId === '__lectures__';
    const folder = isLectures ? null : resolveFolder72(subjName, folderId);
    const title = isLectures ? 'Конспекты и лекции' : (folder?.title || 'Материалы');
    const subtitle = isLectures ? 'Оформленные конспекты и лекции по предмету' : (folder?.subtitle || '');

    const staticItems = (!isLectures && folder && Array.isArray(folder.items)) ? folder.items : [];
    const userLecs = isLectures ? subjectLectures72(subjName) : [];
    const q = folderSearch72.trim().toLowerCase();

    const filteredStatic = staticItems.filter(it => !q || (it.title + ' ' + (it.subtitle || '') + ' ' + (it.content_md || '')).toLowerCase().includes(q));
    const filteredLecs = userLecs.filter(l => !q || (l.title + ' ' + (l.content_md || '')).toLowerCase().includes(q));

    const totalCount = staticItems.length + userLecs.length;

    const renderMdSafe = md => typeof window.renderMd71 === 'function'
      ? window.renderMd71(md)
      : `<div class="answer" style="white-space:pre-wrap">${esc(md)}</div>`;

    const bodyHtml = (filteredStatic.length || filteredLecs.length)
      ? `<div class="stack">
          ${filteredStatic.map(it => `<article class="card note-card72">
            <div class="note-head72">
              <div>
                <h3>${esc(it.title)}</h3>
                ${it.subtitle ? `<div class="small">${esc(it.subtitle)}</div>` : ''}
              </div>
              <div class="row" style="gap:6px">
                ${it.date ? `<span class="pill">${esc(it.date)}</span>` : ''}
                <button class="plain" onclick="openAiPreset71('solve','${esc(subjName)}','Объясни подробнее: ${esc(it.title)}')">Спросить ИИ</button>
              </div>
            </div>
            ${renderMdSafe(it.content_md || '')}
            ${Array.isArray(it.tags) && it.tags.length ? `<div class="terms-row72">${it.tags.map(t => `<span class="pill">${esc(t)}</span>`).join('')}</div>` : ''}
          </article>`).join('')}
          ${filteredLecs.map(l => `<article class="card lec-card71">
            <div class="lec-meta71">
              <span class="pill">${l.created_at ? esc(new Date(l.created_at).toLocaleDateString('ru-RU')) : 'Лекция'}</span>
              <div class="row" style="gap:6px">
                <button class="plain" onclick="copyLecture71(${l.id})">Копировать</button>
                <button class="plain" onclick="deleteLecture71(${l.id})">Удалить</button>
              </div>
            </div>
            ${renderMdSafe(l.content_md)}
          </article>`).join('')}
        </div>`
      : `<div class="card empty60">
          <b>${totalCount ? 'Ничего не найдено' : 'В этой папке пока нет материалов'}</b>
          <div style="margin-bottom:14px">${totalCount ? 'Попробуй другой поисковый запрос.' : 'Пришли фото конспекта или текст лекции в ИППУ AI — он красиво оформит и сохранит её сюда.'}</div>
          <button class="primary" onclick="openAiPreset71('lecture','${esc(subjName)}','')">+ Добавить лекцию через ИИ</button>
        </div>`;

    return `<div class="subj-nav72">
      <button class="plain" onclick="openSubject72('${esc(subjName)}')">‹ ${esc(subjName)}</button>
      <button class="secondary" onclick="openAiPreset71('lecture','${esc(subjName)}','')">+ Лекция</button>
    </div>
    <h1 style="margin-bottom:4px!important">${esc(title)}</h1>
    ${subtitle ? `<div class="small" style="margin-bottom:12px">${esc(subtitle)}</div>` : ''}
    ${totalCount > 1 ? `<input class="search" type="search" value="${esc(folderSearch72)}" placeholder="Поиск по материалам…" oninput="window.setFolderSearch72(this.value)">` : ''}
    ${bodyHtml}`;
  }

  window.setFolderSearch72 = v => { folderSearch72 = v; render(); };

  // Render Subjects Directory (Screenshot 1)
  function renderSubjectsDirectory72() {
    const full = data40();
    const viewData = journalView46(full);
    const available = periods46(full);
    const active = activePeriod46(full);
    const subjects = allDirectorySubjects72(full, viewData);
    const q = String(materialQuery50 || '').trim().toLowerCase();
    const filtered = subjects.filter(s => !q || s.toLowerCase().includes(q) || (catalogEntry72(s).shortName || '').toLowerCase().includes(q));

    const semLabel = active
      ? active.replace(/^\d+\s*курс,\s*/i, '') + ' · ' + subjectCountLabel72(subjects.length)
      : '1 семестр · ' + subjectCountLabel72(subjects.length);

    const periodSeg = available.length > 1
      ? `<div class="seg60" style="margin-bottom:12px">${available.map(p =>
          `<button aria-pressed="${p === active}" onclick="choosePeriod46('${esc(p)}')">${esc(p)}</button>`
        ).join('')}</div>`
      : '';

    return `<div class="subj-head72">
      <div>
        <h1>Предметы</h1>
        <div class="subj-sub72">${esc(semLabel)}</div>
      </div>
      <button class="plain" onclick="setCampus40('grades')">Сводка баллов ›</button>
    </div>
    ${periodSeg}
    <div class="subj-tools72">
      <input class="subj-search72" type="search" value="${esc(materialQuery50)}" placeholder="Найти предмет…" aria-label="Найти предмет" oninput="window.filterSubjects72(this.value)">
    </div>
    <div id="subjList72" class="subj-list72">
      ${filtered.length
        ? filtered.map(s => buildSubjectCard72(s, full, viewData)).join('')
        : '<div class="card empty60"><b>Предмет не найден</b><div>Попробуй изменить запрос.</div></div>'}
    </div>`;
  }

  window.filterSubjects72 = v => {
    materialQuery50 = v;
    const box = $('subjList72');
    if (!box) return;
    const full = data40();
    const viewData = journalView46(full);
    const subjects = allDirectorySubjects72(full, viewData);
    const q = String(v || '').trim().toLowerCase();
    const filtered = subjects.filter(s => !q || s.toLowerCase().includes(q) || (catalogEntry72(s).shortName || '').toLowerCase().includes(q));
    box.innerHTML = filtered.length
      ? filtered.map(s => buildSubjectCard72(s, full, viewData)).join('')
      : '<div class="card empty60"><b>Предмет не найден</b><div>Попробуй изменить запрос.</div></div>';
  };

  // Public navigation actions
  window.openSubjects72 = () => {
    selectedSubject50 = '';
    subjectSubView72 = '';
    activeFolderId72 = '';
    materialQuery50 = '';
    go('materials');
  };
  openMaterials50 = window.openSubjects72;

  window.openSubject72 = name => {
    selectedSubject50 = cleanName72(name);
    subjectSubView72 = '';
    activeFolderId72 = '';
    go('materials');
  };
  window.openSubjectMaterials71 = window.openSubject72;

  window.openSubjectScores72 = name => {
    selectedSubject50 = cleanName72(name);
    subjectSubView72 = 'scores';
    go('materials');
  };

  window.openFolderNotes72 = (subjName, folderId) => {
    selectedSubject50 = cleanName72(subjName);
    subjectSubView72 = 'folder';
    activeFolderId72 = folderId;
    folderSearch72 = '';
    go('materials');
  };

  window.openDeck72 = (subjName, deckId, f = 'all') => {
    activeDeckSubject72 = cleanName72(subjName);
    activeDeckId72 = deckId;
    selectedSubject50 = activeDeckSubject72;
    filter = f;
    search = '';
    go('list');
  };

  window.openDeckTicket72 = (subjName, deckId, ticketId, m = 'review') => {
    activeDeckSubject72 = cleanName72(subjName);
    activeDeckId72 = deckId;
    selectedSubject50 = activeDeckSubject72;
    openQ(ticketId, m, false);
  };

  window.openFlashcards713 = () => {
    const deck = activeDeck72();
    const items = (deck.items || []).slice();
    if (!items.length) return;
    let idx = 0;
    let flipped = false;
    let reverseSide = false;

    const dlg = document.createElement('dialog');
    dlg.className = 'fc-dialog713';
    dlg.innerHTML = `<div class="fc-top713">
        <div>
          <div class="small">${esc(deck.subject || activeDeckSubject72)}</div>
          <b id="fc-prog713">Карточка 1 из ${items.length}</b>
        </div>
        <div class="row" style="gap:6px">
          <button type="button" class="plain" id="fc-side713" style="padding:6px 10px;font-size:12px">Вопрос → Ответ</button>
          <button type="button" class="plain" id="fc-shuf713" style="padding:6px 10px;font-size:12px" title="Перемешать">🔀</button>
          <button type="button" class="plain" id="fc-close713" aria-label="Закрыть">✕</button>
        </div>
      </div>
      <div class="fc-stage713">
        <div class="fc-card713" id="fc-card713" tabindex="0" role="button" aria-label="Перевернуть карточку">
          <div class="fc-face713 front">
            <span class="pill" id="fc-front-tag713">Вопрос</span>
            <div class="fc-main713" id="fc-front-txt713"></div>
            <div class="fc-hint713">Нажми на карточку, чтобы перевернуть ↻</div>
          </div>
          <div class="fc-face713 back">
            <span class="pill good" id="fc-back-tag713">Ответ</span>
            <div class="fc-main713" id="fc-back-txt713"></div>
            <div class="fc-hint713">Нажми ещё раз, чтобы вернуть ↺</div>
          </div>
        </div>
      </div>
      <div class="fc-controls713">
        <button type="button" class="secondary" id="fc-prev713">‹ Назад</button>
        <button type="button" class="primary" id="fc-know713">Знаю ✓</button>
        <button type="button" class="secondary" id="fc-next713">Дальше ›</button>
      </div>`;
    document.body.appendChild(dlg);

    const card = dlg.querySelector('#fc-card713');
    const prog = dlg.querySelector('#fc-prog713');
    const sideBtn = dlg.querySelector('#fc-side713');
    const fTag = dlg.querySelector('#fc-front-tag713');
    const bTag = dlg.querySelector('#fc-back-tag713');
    const fTxt = dlg.querySelector('#fc-front-txt713');
    const bTxt = dlg.querySelector('#fc-back-txt713');

    const paintCard = () => {
      const it = items[idx];
      flipped = false;
      card.classList.remove('flipped');
      prog.textContent = `Карточка ${idx + 1} из ${items.length}`;
      sideBtn.textContent = reverseSide ? 'Ответ → Вопрос' : 'Вопрос → Ответ';
      fTag.textContent = reverseSide ? 'Ответ / Перевод' : 'Вопрос / Термин';
      bTag.textContent = reverseSide ? 'Вопрос / Термин' : 'Ответ / Перевод';
      fTxt.textContent = reverseSide ? it.a : it.q;
      bTxt.textContent = reverseSide ? it.q : it.a;
    };

    const toggleFlip = () => {
      flipped = !flipped;
      card.classList.toggle('flipped', flipped);
    };

    card.onclick = toggleFlip;
    sideBtn.onclick = () => { reverseSide = !reverseSide; paintCard(); };
    dlg.querySelector('#fc-shuf713').onclick = () => {
      for (let i = items.length - 1; i > 0; i--) {
        const j = Math.floor(Math.random() * (i + 1));
        [items[i], items[j]] = [items[j], items[i]];
      }
      idx = 0;
      paintCard();
    };
    dlg.querySelector('#fc-prev713').onclick = () => { idx = (idx - 1 + items.length) % items.length; paintCard(); };
    dlg.querySelector('#fc-next713').onclick = () => { idx = (idx + 1) % items.length; paintCard(); };
    dlg.querySelector('#fc-know713').onclick = () => {
      const st = deckState72(deck.id);
      if (!st.seen.includes(items[idx].id)) {
        st.seen.push(items[idx].id);
        saveDeckState72(deck.id);
      }
      idx = (idx + 1) % items.length;
      paintCard();
    };
    dlg.querySelector('#fc-close713').onclick = () => dlg.close();
    dlg.addEventListener('keydown', e => {
      if (e.code === 'Space') { e.preventDefault(); toggleFlip(); }
      else if (e.key === 'ArrowRight') { idx = (idx + 1) % items.length; paintCard(); }
      else if (e.key === 'ArrowLeft') { idx = (idx - 1 + items.length) % items.length; paintCard(); }
    });
    dlg.addEventListener('close', () => { dlg.remove(); render(); }, { once: true });
    paintCard();
    dlg.showModal();
  };

  // Override materials50 to route between Subjects Directory, Subject Hub, Subject Scores, and Folder Notes
  materials50 = function() {
    if (!selectedSubject50) return renderSubjectsDirectory72();
    if (subjectSubView72 === 'scores') return renderSubjectScores72(selectedSubject50);
    if (subjectSubView72 === 'folder') return renderFolderNotes72(selectedSubject50, activeFolderId72);
    return renderSubjectHub72(selectedSubject50);
  };

  // =========================================================================
  // Multi-Deck Ticket Engine (supports История России + ТГП Зачёт + Личный зачёт + future decks)
  // =========================================================================
  function currentTicket72() {
    const deck = activeDeck72();
    return deck.items.find(x => x.id === id) || deck.items[id - 1] || deck.items[0] || null;
  }

  function deckScoreFor72(deckId, ticketId) {
    const st = deckState72(deckId);
    return st.history.filter(x => x.id === ticketId).at(-1);
  }

  // Patch core ticket helpers so they operate on activeDeck72()
  showList = function(f) {
    filter = f || 'all';
    search = '';
    go('list');
  };

  openQ = function(n, m = 'review', r = false) {
    const deck = activeDeck72();
    if (!deck.items.length) {
      go('list');
      return;
    }
    const target = deck.items.find(x => x.id === n) || deck.items[Math.max(0, Math.min(deck.items.length - 1, (n || 1) - 1))];
    id = target.id;
    const st = deckState72(deck.id);
    st.last = id;
    save();
    mode = m;
    random = !!r;
    revealed = false;
    go('study');
  };

  randomQ = function() {
    const deck = activeDeck72();
    if (!deck.items.length) return;
    const pick = deck.items[Math.floor(Math.random() * deck.items.length)];
    openQ(pick.id, 'test', true);
  };

  step = function(d) {
    const deck = activeDeck72();
    if (!deck.items.length) return;
    if (random) {
      const others = deck.items.filter(x => x.id !== id);
      const pick = (others.length ? others : deck.items)[Math.floor(Math.random() * Math.max(1, others.length || deck.items.length))];
      openQ(pick.id, mode, true);
      return;
    }
    const idx = deck.items.findIndex(x => x.id === id);
    const nextIdx = Math.max(0, Math.min(deck.items.length - 1, idx + d));
    openQ(deck.items[nextIdx].id, mode, false);
  };

  fav = function() {
    const deck = activeDeck72();
    const st = deckState72(deck.id);
    st.fav = st.fav.includes(id) ? st.fav.filter(x => x !== id) : [...st.fav, id];
    save();
    if ($('fav')) $('fav').textContent = st.fav.includes(id) ? '★' : '☆';
  };

  seen = function() {
    const deck = activeDeck72();
    const st = deckState72(deck.id);
    if (!st.seen.includes(id)) { st.seen.push(id); save(); }
    if ($('seen')) { $('seen').textContent = '✓ Изучено'; $('seen').disabled = true; }
  };

  saveDraft = function(value) {
    const st = deckState72(activeDeck72().id);
    st.drafts[id] = value;
    save();
  };

  list = function() {
    const deck = activeDeck72();
    const st = deckState72(deck.id);
    const total = deck.items.length;
    const done = deck.items.filter(x => st.seen.includes(x.id)).length;
    const pct = total ? Math.round((done / total) * 100) : 0;

    if (!total) {
      return `<div class="subj-nav72">
        <button class="plain" onclick="openSubject72('${esc(deck.subject)}')">‹ ${esc(deck.subject)}</button>
      </div>
      <div class="eyebrow48">${esc(deck.subject)}</div>
      <h1>${esc(deck.title)}</h1>
      <p class="muted">${esc(deck.subtitle || 'Подготовка к зачёту')}</p>
      <div class="card empty60" style="margin-top:14px;padding:28px 18px!important">
        <b>Папка готова для билетов и материалов</b>
        <div style="margin:6px 0 16px">Как только добавим билеты и материалы по теме «${esc(deck.title)}», здесь появятся все вопросы с красивыми ответами, повторением, самопроверкой и обученным ИИ.</div>
        <div class="row" style="justify-content:center;flex-wrap:wrap;gap:8px">
          <button class="primary" onclick="openAiPreset71('solve','${esc(deck.subject)}','')">Спросить ИППУ AI по предмету</button>
          <button class="secondary" onclick="openAiPreset71('lecture','${esc(deck.subject)}','')">+ Загрузить конспект</button>
        </div>
      </div>`;
    }

    const lastId = st.last || deck.items[0].id;
    return `<div class="subj-nav72">
      <button class="plain" onclick="openSubject72('${esc(deck.subject)}')">‹ ${esc(deck.subject)}</button>
      <span class="pill">${done} / ${total} изучено</span>
    </div>
    <div class="eyebrow48">${esc(deck.subject)}</div>
    <h1>${esc(deck.title)}</h1>
    <p class="muted">${esc(deck.subtitle || (ticketCountLabel72(total) + ' · подготовка'))}</p>

    <section class="card deck-hero72" style="--ch:${deck.hue}">
      <div class="row between">
        <b>Прогресс подготовки</b>
        <span class="small">${pct}% · ${done} из ${total}</span>
      </div>
      <div class="bar70 good" style="margin-top:10px;height:7px"><i style="width:${pct}%"></i></div>
      <div class="deck-tools72">
        <button class="deck-tool72" onclick="openQ(${lastId},'review')">
          <strong>Повторение</strong>
          <small>Вопросы и ответы</small>
        </button>
        <button class="deck-tool72" onclick="openQ(${lastId},'test')">
          <strong>Проверить себя</strong>
          <small>Ответ и оценка ИИ</small>
        </button>
        <button class="deck-tool72" onclick="randomQ()">
          <strong>Случайный билет</strong>
          <small>Тренировка зачёта</small>
        </button>
        <button class="deck-tool72" onclick="showList('weak')">
          <strong>Ошибки</strong>
          <small>Сложные вопросы</small>
        </button>
        <button class="deck-tool72" style="grid-column:1/-1" onclick="window.openFlashcards713()">
          <strong>🃏 3D-флеш-карточки</strong>
          <small>Переворот по нажатию · смена стороны (термин ↔ перевод)</small>
        </button>
      </div>
    </section>

    <input class="search" type="search" placeholder="Номер, тема, термин или дата…" value="${esc(search)}" oninput="search=this.value;listRows()">
    <div class="chips">
      ${[['all', 'Все'], ['fav', '★ Избранное'], ['weak', 'Ошибки'], ['unseen', 'Не изучены']].map(([f, t]) =>
        `<button class="plain ${filter === f ? 'selected' : ''}" onclick="filter='${f}';render()">${t}</button>`
      ).join('')}
    </div>
    <div id="rows"></div>`;
  };

  listRows = function() {
    const box = $('rows');
    if (!box) return;
    const deck = activeDeck72();
    const st = deckState72(deck.id);
    const searchText = text => deck.id === 'latin_zachet'
      ? text.toLowerCase().normalize('NFD').replace(/[\u0300-\u030c]/g, '')
      : text.toLowerCase();
    const qLow = searchText(search);
    const items = deck.items.filter(x => {
      const sc = deckScoreFor72(deck.id, x.id);
      const matchFilter = filter === 'all'
        || (filter === 'fav' && st.fav.includes(x.id))
        || (filter === 'weak' && sc && sc.score < 8)
        || (filter === 'unseen' && !st.seen.includes(x.id));
      const matchSearch = !qLow || searchText(`${x.id} ${x.q} ${x.a} ${(x.keyTerms || []).join(' ')}`).includes(qLow);
      return matchFilter && matchSearch;
    });

    if (!items.length) {
      box.innerHTML = '<div class="empty">Нет подходящих билетов.</div>';
      return;
    }

    const rowHtml = x => {
      const sc = deckScoreFor72(deck.id, x.id);
      return `<button class="listitem" onclick="openQ(${x.id},'review')">
        <span class="num">${x.id}</span>
        <span class="desc">${esc(x.q)}</span>
        ${st.fav.includes(x.id) ? '<span class="small" aria-label="Избранное">★</span>' : ''}
        ${sc ? gradePill(sc.score) : `<span class="small">${st.seen.includes(x.id) ? '✓' : '›'}</span>`}
      </button>`;
    };

    const secLabel = s => typeof s === 'string' ? s : (s && (s.name || s.title) ? String(s.name || s.title) : '');
    const ticketSecIdx = x => {
      if (typeof x.section === 'number') return x.section;
      if (typeof x.s === 'number') return x.s - 1;
      return 0;
    };

    if (deck.sections && deck.sections.length) {
      box.innerHTML = deck.sections.map((s, i) => {
        const group = items.filter(x => ticketSecIdx(x) === i);
        const label = secLabel(s);
        return group.length ? `${label ? `<h2>${esc(label)}</h2>` : ''}<div class="stack">${group.map(rowHtml).join('')}</div>` : '';
      }).join('');
    } else {
      box.innerHTML = `<div class="stack">${items.map(rowHtml).join('')}</div>`;
    }
  };

  function renderRichAnswer72(text) {
    const s = String(text || '');
    // Use rich Markdown renderer if text contains markdown syntax (headings, lists, bold, quotes)
    if (typeof window.renderMd71 === 'function' && /(^|\n)(#{1,3}\s|[-•*]\s|\d+[.)]\s|>\s)|\*\*[^*]+\*\*/.test(s)) {
      return `<div class="answer-rich72">${window.renderMd71(s)}</div>`;
    }
    return `<div class="answer">${esc(s)}</div>`;
  }

  study = function() {
    const deck = activeDeck72();
    const ticket = currentTicket72();
    if (!ticket) return list();
    const st = deckState72(deck.id);
    const total = deck.items.length;
    const idx = deck.items.findIndex(x => x.id === ticket.id);
    const pos = idx >= 0 ? idx + 1 : 1;
    const rawSec = deck.sections && deck.sections[typeof ticket.section === 'number' ? ticket.section : (typeof ticket.s === 'number' ? ticket.s - 1 : 0)];
    const secName = (typeof rawSec === 'string' ? rawSec : (rawSec && (rawSec.name || rawSec.title))) || deck.title;
    const isSeen = st.seen.includes(ticket.id);
    const isFav = st.fav.includes(ticket.id);

    const termsHtml = Array.isArray(ticket.keyTerms) && ticket.keyTerms.length
      ? `<div class="terms-row72">${ticket.keyTerms.map(t => `<span class="pill">${esc(t)}</span>`).join('')}</div>`
      : '';

    return `<div class="row between">
      <button class="plain" onclick="go('list')">‹ ${esc(deck.title)}</button>
      <span class="pill">${random ? 'Случайный билет' : `Билет ${ticket.id} (${pos} / ${total})`}</span>
      <button class="iconbtn" id="fav" onclick="fav()" aria-label="Избранное">${isFav ? '★' : '☆'}</button>
    </div>
    <div class="progressline"><i style="width:${(pos / Math.max(1, total)) * 100}%"></i></div>
    <div class="row" style="margin:13px 0">
      <button class="wide ${mode === 'review' ? 'primary' : 'secondary'}" onclick="openQ(${ticket.id},'review')">Повторение</button>
      <button class="wide ${mode === 'test' ? 'primary' : 'secondary'}" onclick="openQ(${ticket.id},'test',${random})">Самопроверка</button>
    </div>
    <div class="card">
      <span class="small">${esc(deck.subject)} · ${esc(secName)}</span>
      <div class="question">${esc(ticket.q)}</div>
      ${termsHtml}
    </div>
    ${mode === 'review'
      ? `<h2>Эталонный ответ</h2>
        <div class="card">${renderRichAnswer72(ticket.a)}</div>
        <div class="row" style="margin-top:12px;flex-wrap:wrap">
          <button class="primary wide" id="seen" onclick="seen()" ${isSeen ? 'disabled' : ''}>${isSeen ? '✓ Изучено' : 'Отметить как изученный'}</button>
          <button class="secondary wide" onclick="openAiPreset71('solve','${esc(deck.subject)}','Объясни проще и с примерами: ${esc(ticket.q)}')">✦ Разобрать глубже в ИППУ AI</button>
        </div>`
      : `<h2>Твой ответ</h2>
        ${modePicker30()}
        <textarea id="response" placeholder="Раскрой вопрос своими словами: понятия, признаки, структура, статьи и выводы…" oninput="saveDraft(this.value)">${esc(st.drafts[ticket.id] || '')}</textarea>
        <p class="note">ИППУ AI сопоставляет твой ответ с эталоном по смыслу, ключевым терминам и логике.</p>
        <button id="grade" class="primary wide" onclick="grade()">✦ Проверить ответ</button>
        <div id="result"></div>
        <button id="reveal" class="secondary wide" style="margin-top:12px" onclick="toggleAnswer()">Показать эталонный ответ</button>
        <div class="card" id="reference" hidden style="margin-top:10px">${renderRichAnswer72(ticket.a)}</div>`}
    <div class="row" style="margin-top:20px">
      <button class="secondary wide" onclick="step(-1)" ${!random && pos === 1 ? 'disabled' : ''}>‹ Предыдущий</button>
      <button class="secondary wide" onclick="step(1)" ${!random && pos === total ? 'disabled' : ''}>${random ? 'Случайный' : 'Следующий'} ›</button>
    </div>`;
  };

  // =========================================================================
  // Upgraded Local AI: Legal & TGP Concepts + Multi-Subject Ticket RAG + Smart Grading
  // =========================================================================
  const LEGAL_CONCEPT_GROUPS = [
    ['норма', 'правило', 'предписание', 'установление'],
    ['гипотеза', 'условие', 'обстоятельство'],
    ['диспозиция', 'правило', 'поведение', 'правомочие'],
    ['санкция', 'наказание', 'взыскание', 'принуждение', 'ответственность'],
    ['правоотношение', 'отношение', 'связь'],
    ['правоспособность', 'дееспособность', 'деликтоспособность', 'правосубъектность', 'трансдееспособность'],
    ['правонарушение', 'деликт', 'преступление', 'проступок'],
    ['вина', 'умысел', 'неосторожность'],
    ['источник', 'форма', 'акт', 'закон', 'нпа'],
    ['прецедент', 'судебный', 'решение'],
    ['обычай', 'традиция', 'обыкновение'],
    ['система', 'отрасль', 'подотрасль', 'институт'],
    ['суверенитет', 'независимость', 'верховенство'],
    ['монархия', 'республика', 'правление'],
    ['федерация', 'унитарный', 'конфедерация', 'устройство'],
    ['демократия', 'авторитаризм', 'тоталитаризм', 'режим'],
    ['толкование', 'интерпретация', 'разъяснение'],
    ['пробел', 'аналогия', 'коллизия'],
    ['правотворчество', 'законотворчество', 'законодательный'],
    ['законность', 'правопорядок', 'дисциплина'],
    ['правосознание', 'правовая', 'культура', 'нигилизм'],
    ['конституция', 'основной', 'строй'],
    ['механизм', 'аппарат', 'орган'],
    ['реализация', 'соблюдение', 'исполнение', 'использование', 'применение'],
    ['гражданство', 'натурализация', 'филиация', 'оптация', 'апатрид', 'бипатрид'],
    ['референдум', 'плебисцит', 'голосование', 'народовластие'],
    ['партия', 'многопартийность', 'объединение', 'плюрализм'],
    ['омбудсмен', 'уполномоченный', 'защита', 'гарантия'],
    ['беженец', 'переселенец', 'убежище', 'соотечественник', 'иностранец'],
    ['поправка', 'пересмотр', 'собрание', 'изменение'],
    ['светский', 'религиозный', 'совесть', 'вероисповедание'],
    ['ведение', 'полномочие', 'компетенция', 'разграничение'],
    ['субъект', 'республика', 'край', 'область', 'округ', 'сириус'],
    ['цивилизация', 'самобытность', 'культурный', 'идентичность', 'пентабазис'],
    ['коммунитаризм', 'общинность', 'соборность', 'коллективизм'],
    ['солидаризм', 'солидарность', 'партнерство', 'согласие'],
    ['космизм', 'ноосфера', 'вернадский', 'циолковский', 'федоров'],
    ['славянофилы', 'западники', 'консерваторы', 'либералы'],
    ['стратегия', 'нацпроект', 'программа', 'лидерство', 'безопасность'],
    ['экология', 'природа', 'климат', 'отходы', 'благополучие'],
    ['риторика', 'красноречие', 'оратор', 'выступление', 'речь'],
    ['этос', 'логос', 'пафос', 'убеждение', 'воздействие'],
    ['хрия', 'топика', 'канон', 'композиция', 'инвенция', 'диспозиция', 'элокуция'],
    ['троп', 'метафора', 'фигура', 'антитеза', 'анафора', 'эпитет'],
    ['спор', 'дискуссия', 'полемика', 'уловка', 'софизм', 'аргументация'],
    ['медиация', 'переговоры', 'интервьюирование', 'консультирование', 'беседа'],
    ['обвинительная', 'защитительная', 'реплика', 'прения', 'плевако', 'кони'],
    ['этика', 'деонтология', 'кодекс', 'кпэа', 'присяга', 'тайна'],
    ['адвокат', 'нотариус', 'прокурор', 'следователь', 'судья', 'помощник'],
    ['инхаус', 'консалтинг', 'департамент', 'юрисконсульт', 'бизнес'],
    ['навыки', 'компетенции', 'интеллект', 'мышление', 'командная', 'траектория'],
    ['экономика', 'хозяйство', 'рынок', 'производство', 'кругооборот'],
    ['ввп', 'внп', 'рост', 'развитие', 'инфляция', 'дефлятор'],
    ['монополия', 'олигополия', 'конкуренция', 'фас', 'антимонопольная'],
    ['монетарная', 'ключевая', 'ставка', 'цб', 'деньги', 'эмиссия'],
    ['фискальная', 'бюджет', 'налог', 'ндс', 'ндпи', 'пигу', 'пигуанский'],
    ['экстерналии', 'провалы', 'внешние', 'эффекты', 'коуз'],
    ['кризис', 'цикл', 'рецессия', 'стагфляция', 'кондратьев', 'антикризисная'],
    ['градуализм', 'шоковая', 'терапия', 'модернизация', 'реформирование'],
    ['глобализация', 'интеграция', 'еаэс', 'брикс', 'шос', 'суверенитет'],
    ['мононормы', 'табу', 'родовая', 'потестарная', 'первобытный'],
    ['аксиома', 'фикция', 'презумпция', 'преюдиция', 'техника'],
    ['герменевтика', 'аксиология', 'ценность', 'правопонимание', 'юснатурализм', 'позитивизм'],
    ['формационный', 'цивилизационный', 'типология', 'кастовое', 'сословное', 'цензовое'],
    ['регулирование', 'мпр', 'девиантное', 'правомерное', 'конформистское', 'маргинальное'],
    ['фараон', 'деспотия', 'номы', 'номарх', 'чати', 'вавилон', 'хаммурапи'],
    ['варна', 'каста', 'брахманы', 'кшатрии', 'шудры', 'ману', 'дхарма'],
    ['конфуцианство', 'легизм', 'шан', 'ян', 'цинь', 'хань'],
    ['солон', 'клисфен', 'перикл', 'эфиальт', 'экклесия', 'остракизм', 'афины'],
    ['сенат', 'консул', 'трибун', 'принципат', 'доминат', 'диоклетиан', 'константин'],
    ['квиритская', 'манципация', 'сервитут', 'таблиц', 'цивильное'],
    ['франки', 'хлодвиг', 'мартелл', 'бенефиций', 'феод', 'аллод', 'цензива', 'вергельд'],
    ['хартия', 'парламент', 'статут', 'билль', 'тюдоры', 'стюарты', 'справедливости'],
    ['генеральные', 'штаты', 'ордонанс', 'ришелье', 'кольбертизм', 'булла', 'каролина']
  ];
  const baseGroupCount = LOCAL_MODEL.groups.length;
  LEGAL_CONCEPT_GROUPS.forEach((g, idx) => {
    const cid = String(baseGroupCount + idx);
    g.forEach(w => CON_AI.set(stemAI(w), cid));
  });

  // Override localGrade to support non-history decks cleanly (no false history date errors + checks legal keyTerms!)
  const origLocalGrade72 = localGrade;
  localGrade = function(ticket, answer) {
    const deck = activeDeck72();
    if (deck.isHistory && ticket.id <= 80) {
      return origLocalGrade72(ticket, answer);
    }
    const cleanRef = String(ticket.a || '').replace(/[#*`>_]/g, ' ');
    const r = baseGrade24({ ...ticket, a: cleanRef }, answer);
    if (r.exact) return { ...r, issues: [], status: 'Совпадение с эталоном' };

    const ansLow = normAI(answer);
    const terms = Array.isArray(ticket.keyTerms) ? ticket.keyTerms : [];
    const hitTerms = terms.filter(t => ansLow.includes(stemAI(normAI(t))));
    const missedTerms = terms.filter(t => !ansLow.includes(stemAI(normAI(t))));

    let score = r.score;
    if (terms.length) {
      const termBonus = Math.round((hitTerms.length / terms.length) * 2);
      score = Math.min(10, Math.max(score, Math.round(r.coverage * 8 + termBonus)));
    }
    const extraFeedback = hitTerms.length ? `\nКлючевые термины в ответе: ${hitTerms.join(', ')}.` : '';
    const extraMissing = missedTerms.length ? `\nВажные термины, которые стоит добавить: ${missedTerms.join(', ')}.` : '';
    return {
      ...r,
      score,
      issues: [],
      status: 'Предварительный анализ',
      feedback: r.feedback + extraFeedback,
      missing: r.missing + extraMissing,
      errors: r.errors
    };
  };

  // Override grade() to store attempts in active deck state
  grade = async function() {
    const input = $('response');
    if (!input) return;
    const answer = input.value.trim();
    if (!answer) { $('result').innerHTML = '<p class="warn">Сначала напиши ответ.</p>'; return; }
    if (answer.length > 12000) { $('result').innerHTML = '<p class="warn">Сократи ответ до 12 000 символов.</p>'; return; }
    if (busy || aiWorking30 || chatBusy30) return;
    busy = true; aiWorking30 = true;
    const deck = activeDeck72();
    const st = deckState72(deck.id);
    const ticket = currentTicket72();
    const tag = ++run;
    const m = store.thinking30;
    saveDraft(answer);
    $('grade').disabled = true;
    $('grade').textContent = 'Анализируем…';
    try {
      await new Promise(r => setTimeout(r, 25));
      if (tag !== run) return;
      const cleanRef = String(ticket.a || '').replace(/[#*`>_]/g, ' ');
      const r = rubric30({ ...ticket, a: cleanRef }, answer);
      if (tag !== run) return;
      const rec = {
        id: ticket.id,
        deckId: deck.id,
        subject: deck.subject,
        score: r.score,
        ai: true,
        local: true,
        engine: r.engine,
        at: new Date().toISOString(),
        answer,
        feedback: r.feedback,
        missing: r.missing,
        errors: r.errors,
        parts: r.parts,
        follow: r.follow
      };
      st.history.push(rec);
      if (!st.seen.includes(ticket.id)) st.seen.push(ticket.id);
      save();
      $('result').innerHTML = `<div class="card" style="margin-top:13px">
        <div class="small">ИППУ AI · ПРЕДВАРИТЕЛЬНО</div>
        <div class="score ${gradeClass(r.score)}">${r.score} / 10</div>
        <p class="note">${esc(r.confidence)}</p>
        ${rubricMarkup30(r.parts)}
        <h3>Что раскрыто</h3><div class="resulttext">${esc(r.feedback)}</div>
        ${m !== 'fast' ? `<h3>Факты и уточнения</h3><div class="resulttext">${esc(r.errors)}</div><h3>Что повторить</h3><div class="resulttext">${esc(r.missing)}</div>` : ''}
      </div>`;
    } catch (_) {
      if (tag === run) $('result').innerHTML = '<p class="warn">Проверка не завершилась. Черновик сохранён.</p>';
    } finally {
      aiWorking30 = false;
      if (tag === run) {
        busy = false;
        $('grade').disabled = false;
        $('grade').textContent = '✦ Проверить ответ';
      }
    }
  };

  // Multi-subject client-side RAG across ALL ticket decks + curated notes + user lectures
  function buildUnifiedIndex72() {
    const docs = [];
    for (const [subj, info] of Object.entries(CATALOG.subjects || {})) {
      for (const f of (info.folders || [])) {
        if (f.type === 'tickets') {
          const meta = getDeckMeta72(subj, f.id);
          for (const t of meta.items) {
            docs.push({
              kind: 'ticket',
              subject: subj,
              folderId: f.id,
              folderTitle: f.title,
              id: t.id,
              q: t.q,
              a: t.a,
              text: `${t.q} ${(t.keyTerms || []).join(' ')} ${t.a}`
            });
          }
        } else if (f.type === 'notes') {
          for (const it of (f.items || [])) {
            docs.push({
              kind: 'note',
              subject: subj,
              folderId: f.id,
              folderTitle: f.title,
              id: it.id,
              q: it.title,
              a: it.content_md || '',
              text: `${it.title} ${it.subtitle || ''} ${(it.tags || []).join(' ')} ${it.content_md || ''}`
            });
          }
        }
      }
    }
    for (const l of getLectures72()) {
      docs.push({
        kind: 'lecture',
        subject: l.subject,
        folderId: '__lectures__',
        folderTitle: 'Конспекты и лекции',
        id: l.id,
        q: l.title,
        a: l.content_md || '',
        text: `${l.title} ${l.content_md || ''}`
      });
    }
    return docs;
  }

  const origRetrieve72 = retrieveAI;
  retrieveAI = function(question, preferredSubject = '') {
    const n = normAI(question || '');
    const allDocs = buildUnifiedIndex72();
    const prefLow = cleanName72(preferredSubject).toLowerCase();

    // 1. Explicit ticket number query (e.g. "билет 5 по тгп" or "вопрос 12")
    const numMatch = n.match(/(?:билет|вопрос|номер)\s*№?\s*(\d{1,3})/);
    if (numMatch) {
      const targetNum = Number(numMatch[1]);
      let candidates = allDocs.filter(d => d.kind === 'ticket' && d.id === targetNum);
      if (candidates.length > 1) {
        if (n.includes('личн')) {
          const teacherOnly = candidates.filter(d => d.folderId === 'tgp_teacher');
          if (teacherOnly.length) candidates = teacherOnly;
        }
        const byHint = candidates.filter(d =>
          (prefLow && d.subject.toLowerCase().includes(prefLow))
          || n.includes(d.subject.toLowerCase())
          || n.includes(d.folderTitle.toLowerCase())
          || (n.includes('тгп') && d.subject.includes('Теория государства'))
          || (/(?:^|\s)кп(?:\s|$)|конституц/.test(n) && d.subject.includes('Конституционное'))
          || (/(?:^|\s)орг(?:\s|$)|государственност|цивилизац/.test(n) && d.subject.includes('Основы российской'))
          || (/риторик|краснореч|хри[яюи]|эпидейкт|реплик/.test(n) && d.subject.includes('Риторика'))
          || (/введени|специальност|професси|этик|кпэа|legal|нотариат|адвокатур|мягк\w*\s+навык/.test(n) && d.subject.includes('Введение в профессию'))
          || (/экономик|ввп|инфляц|монопол|олигопол|монетарн|фискальн|пигу|бюджет|экстернал|градуализм|шоков|домохозяйств|госкорпорац/.test(n) && d.subject.includes('Экономика'))
          || (/игпзс|зарубежн|хаммурап|ману|салическ|хартия|фараон|афин|солон|клисфен|принципат|доминат|франк|каролинг|капетинг|ришелье|тюдор|стюарт|генеральн\w*\s+штат|золот\w*\s+булл|каролин/.test(n) && d.subject.includes('зарубежных стран'))
          || (n.includes('личн') && d.folderId === 'tgp_teacher')
          || (n.includes('истор') && d.subject === 'История России')
        );
        if (byHint.length) candidates = byHint;
      }
      if (candidates.length) {
        const hit = candidates[0];
        return {
          tickets: [hit],
          text: `**${hit.subject} · ${hit.folderTitle} · Билет № ${hit.id}**\n\n**${hit.q}**\n\n${hit.a}`
        };
      }
    }

    // 2. Semantic + lexical search across ALL subjects & folders
    const cleanQ = n.replace(/(?:^|\s)(расскажи|объясни|пожалуйста|реши|помоги|что такое|какие|какой|какая|каковы|назови|напиши|суть|про|отличается|отличия|разница|сравни|чем|как)(?=\s|$)/g, ' ');
    const qTerms = termsAI(cleanQ);
    if (qTerms.size) {
      const ranked = allDocs.map(doc => {
        const titleSim = similarityAI(cleanQ, doc.q);
        const titleTerms = termsAI(doc.q + ' ' + (doc.keyTerms || []).join(' '));
        const bodyTerms = termsAI(doc.text);
        const titleOverlap = ratioAI(qTerms, titleTerms);
        const overlap = ratioAI(qTerms, bodyTerms);
        const conceptOverlap = ratioAI(conceptsAI(qTerms), conceptsAI(bodyTerms));
        let score = titleOverlap * 0.48 + overlap * 0.37 + conceptOverlap * 0.15 + titleSim.rank * 0.28;
        if (prefLow && doc.subject.toLowerCase().includes(prefLow)) score *= 1.28;
        if (n.includes('тгп') && doc.subject.includes('Теория государства')) score *= 1.35;
        if (/(?:^|\s)кп(?:\s|$)|конституц/.test(n) && doc.subject.includes('Конституционное')) score *= 1.35;
        if (/(?:^|\s)орг(?:\s|$)|государственност|цивилизац|пентабазис/.test(n) && doc.subject.includes('Основы российской')) score *= 1.35;
        if (/риторик|краснореч|оратор|хри[яюи]|топик|эпидейкт|уловк|медиац|реплик/.test(n) && doc.subject.includes('Риторика')) score *= 1.35;
        if (/введени|специальност|професси|этик|кпэа|legal|инхаус|консалтинг|нотариат|адвокатур|мягк\w*\s+навык|soft\s*skill/.test(n) && doc.subject.includes('Введение в профессию')) score *= 1.35;
        if (/экономик|ввп|инфляц|монопол|олигопол|монетарн|фискальн|пигу|бюджет|экстернал|градуализм|шоков|домохозяйств|госкорпорац|ключев\w*\s+ставк|технологическ\w*\s+уклад/.test(n) && doc.subject.includes('Экономика')) score *= 1.35;
        if (/игпзс|зарубежн|хаммурап|ману|салическ|хартия|фараон|афин|солон|клисфен|принципат|доминат|франк|ришелье|тюдор|стюарт|генеральн\w*\s+штат|золот\w*\s+булл|каролин/.test(n) && doc.subject.includes('зарубежных стран')) score *= 1.35;
        if (n.includes('личн') && doc.folderId === 'tgp_teacher') score *= 1.3;
        return { doc, score, overlap: Math.max(overlap, titleOverlap) };
      }).sort((a, b) => b.score - a.score);

      const best = ranked[0];
      if (best && best.score >= 0.34 && best.overlap >= 0.25) {
        const d = best.doc;
        const header = d.kind === 'ticket'
          ? `**${d.subject} · ${d.folderTitle} · Билет № ${d.id}**\n\n**${d.q}**`
          : `**${d.subject} · ${d.folderTitle} · ${d.q}**`;
        return {
          tickets: [d],
          text: `${header}\n\n${d.a}`
        };
      }
    }

    return origRetrieve72(question);
  };

  // =========================================================================
  // Navigation Integration (Bottom Nav "Предметы" with 4-squares icon from Screenshot 1!)
  // =========================================================================
  nav = function() {
    document.body.dataset.view = view || 'home';
    const hdr = document.querySelector('header');
    if (hdr) {
      const sub = hdr.querySelector('.brand .small');
      if (sub) {
        const user = typeof getServerUser === 'function' ? getServerUser() : null;
        const grp = data40().profile?.group;
        sub.textContent = grp || (user && user.label) || 'Личный кабинет студента';
      }
    }
    const isSched = view === 'campus' && campusTab40 === 'schedule';
    const isSubjects = ['materials', 'list', 'study', 'stats'].includes(view)
      || (view === 'campus' && campusTab40 !== 'schedule' && campusTab40 !== 'sync' && campusTab40 !== 'profile');
    const isMenu = view === 'settings' || (view === 'campus' && (campusTab40 === 'sync' || campusTab40 === 'profile'));

    const items = [
      { active: view === 'home', icon: SUBJ_ICONS.home, label: 'Главная', fn: "go('home')", deskOnly: false },
      { active: isSched, icon: SUBJ_ICONS.schedule, label: 'Расписание', fn: "setCampus40('schedule')", deskOnly: false },
      { active: isSubjects, icon: SUBJ_ICONS.grid4, label: 'Предметы', fn: "openSubjects72()", deskOnly: false },
      { active: view === 'tasks', icon: SUBJ_ICONS.tasks, label: 'Задачи', fn: "openTasks()", deskOnly: false },
      { active: view === 'assistant', icon: SUBJ_ICONS.ai, label: 'ИППУ AI', fn: "go('assistant')", deskOnly: true },
      { active: isMenu, icon: SUBJ_ICONS.menu, label: 'Профиль', fn: "go('settings')", deskOnly: false }
    ];

    $('nav').innerHTML = '<div class="nav-caption60">Навигация</div>' + items.map(it =>
      `<button class="${it.active ? 'active' : ''} ${it.deskOnly ? 'desk-only60' : ''}" onclick="${it.fn}" aria-label="${it.label}" title="${it.label}"><b>${it.icon}</b><span>${it.label}</span></button>`
    ).join('');
  };

  // Add a clean back button to "Предметы" on the global grades overview ("Сводка баллов")
  const origCampus72 = campusPage40;
  campusPage40 = function() {
    const html = origCampus72();
    if (campusTab40 === 'grades') {
      return `<div style="margin-bottom:10px"><button class="plain" onclick="openSubjects72()">‹ Предметы</button></div>` + html;
    }
    return html;
  };

  // Update Home's "Материалы и билеты" card label & total tickets across all decks
  const origHome72 = home;
  home = function() {
    let totalAll = 0;
    let seenAll = 0;
    for (const [subj, info] of Object.entries(CATALOG.subjects || {})) {
      for (const f of (info.folders || [])) {
        if (f.type === 'tickets') {
          const meta = getDeckMeta72(subj, f.id);
          const st = deckState72(f.id);
          totalAll += meta.items.length;
          seenAll += meta.items.filter(x => st.seen.includes(x.id)).length;
        }
      }
    }
    return origHome72({ totalAll, seenAll })
      .replace('<b>Материалы и билеты</b>', '<b>Предметы и материалы</b>')
      .replace(/<span>Изучено \d+ из 80<\/span>/, `<span>Изучено ${seenAll} из ${totalAll || 80}</span>`);
  };

  // Clean hierarchical Back button handler
  window.handleAppBack = function() {
    const dlg = document.querySelector('dialog[open]');
    if (dlg) { dlg.close(); return true; }
    if (view === 'home') return false;
    if (view === 'study') { go('list'); return true; }
    if (view === 'list') { openSubject72(activeDeckSubject72); return true; }
    if (view === 'materials' && selectedSubject50 && subjectSubView72) {
      openSubject72(selectedSubject50);
      return true;
    }
    if (view === 'materials' && selectedSubject50) {
      openSubjects72();
      return true;
    }
    go('home');
    return true;
  };

  // Expose helper for ai_ui.js to check total local materials
  window.getAllCatalogStats72 = () => {
    let tickets = 0;
    let folders = 0;
    for (const [subj, info] of Object.entries(CATALOG.subjects || {})) {
      for (const f of (info.folders || [])) {
        folders++;
        if (f.type === 'tickets') tickets += getDeckMeta72(subj, f.id).items.length;
      }
    }
    return { tickets, folders };
  };
})();
