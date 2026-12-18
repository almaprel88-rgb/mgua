// 7.1 — Upgraded ИППУ AI (Homework/Test/Control Solver + Photo OCR + Auto-Formatted Lecture Publishing)
(() => {
  const LEC_CACHE_KEY = 'mgua.lectures.v1';
  const CHAT_CACHE_KEY = 'mgua.aichat.v71';

  let aiMode71 = 'solve'; // 'solve' | 'tickets' | 'lecture'
  let aiSubject71 = 'auto';
  let aiPhotos71 = [];
  let aiBusy71 = false;
  let aiDraft71 = '';
  let lectures71 = [];
  let chat71 = [];

  try { lectures71 = JSON.parse(localStorage.getItem(LEC_CACHE_KEY) || '[]'); } catch (_) {}
  if (!Array.isArray(lectures71)) lectures71 = [];
  try { chat71 = JSON.parse(localStorage.getItem(CHAT_CACHE_KEY) || '[]'); } catch (_) {}
  if (!Array.isArray(chat71)) chat71 = [];

  function saveLectures71() {
    try { localStorage.setItem(LEC_CACHE_KEY, JSON.stringify(lectures71)); } catch (_) {}
  }
  function saveChat71() {
    try { localStorage.setItem(CHAT_CACHE_KEY, JSON.stringify(chat71.slice(-24))); } catch (_) {}
  }

  function allSubjects71() {
    const names = [];
    const seen = new Set();
    const add = raw => {
      const n = String(raw || '').replace(/\s*@\s*$/, '').trim();
      if (n && !seen.has(n.toLowerCase())) {
        seen.add(n.toLowerCase());
        names.push(n);
      }
    };
    const d = data40();
    (d.subjects || []).forEach(x => add(x.name));
    (d.schedule || []).forEach(x => add(x.subject));
    lectures71.forEach(l => add(l.subject));
    add('История России');
    (typeof initialSubjects50 !== 'undefined' ? initialSubjects50 : []).forEach(add);
    return names.sort((a, b) => a.localeCompare(b, 'ru'));
  }

  async function refreshLectures71() {
    if (typeof getServerToken !== 'function' || !getServerToken()) return;
    try {
      const res = await apiFetch('/api/lectures');
      if (res && Array.isArray(res.lectures)) {
        lectures71 = res.lectures;
        saveLectures71();
        if (view === 'materials' || view === 'assistant') render();
      }
    } catch (_) {}
  }
  window.refreshLectures71 = refreshLectures71;

  // Safe lightweight Markdown -> HTML renderer (escapes raw HTML first!)
  function renderMd71(md) {
    const safe = esc(String(md || ''));
    const lines = safe.split('\n');
    let html = '';
    let inUl = false;
    let inOl = false;
    const closeLists = () => {
      if (inUl) { html += '</ul>'; inUl = false; }
      if (inOl) { html += '</ol>'; inOl = false; }
    };
    const inline = s => s
      .replace(/\*\*([^*]+)\*\*/g, '<strong>$1</strong>')
      .replace(/`([^`]+)`/g, '<code>$1</code>');

    const isTableSep = s => /^\|?(?:\s*:?-{2,}:?\s*\|)+\s*:?-{2,}:?\s*\|?$/.test(s);
    const parseCells = s => {
      let row = s.trim();
      if (row.startsWith('|')) row = row.slice(1);
      if (row.endsWith('|')) row = row.slice(0, -1);
      return row.split('|').map(c => c.trim());
    };

    for (let i = 0; i < lines.length; i++) {
      const line = lines[i].trim();
      if (!line) { closeLists(); continue; }
      if (line.includes('|') && i + 1 < lines.length && isTableSep(lines[i + 1].trim())) {
        closeLists();
        const headers = parseCells(line);
        i += 2;
        const rows = [];
        while (i < lines.length) {
          const rLine = lines[i].trim();
          if (!rLine || !rLine.includes('|')) { i--; break; }
          rows.push(parseCells(rLine));
          i++;
        }
        html += '<div class="ai-table-wrap"><table><thead><tr>' +
          headers.map(h => '<th>' + inline(h) + '</th>').join('') +
          '</tr></thead><tbody>' +
          rows.map(r => '<tr>' + headers.map((_, idx) => '<td>' + inline(r[idx] || '') + '</td>').join('') + '</tr>').join('') +
          '</tbody></table></div>';
        continue;
      }
      if (/^---+$/.test(line)) { closeLists(); html += '<hr>'; continue; }
      const h3 = line.match(/^###\s+(.+)$/);
      if (h3) { closeLists(); html += '<h3>' + inline(h3[1]) + '</h3>'; continue; }
      const h2 = line.match(/^##\s+(.+)$/);
      if (h2) { closeLists(); html += '<h2>' + inline(h2[1]) + '</h2>'; continue; }
      const h1 = line.match(/^#\s+(.+)$/);
      if (h1) { closeLists(); html += '<h1>' + inline(h1[1]) + '</h1>'; continue; }
      const bq = line.match(/^&gt;\s*(.+)$/);
      if (bq) { closeLists(); html += '<blockquote>' + inline(bq[1]) + '</blockquote>'; continue; }
      const ul = line.match(/^[-•*]\s+(.+)$/);
      if (ul) {
        if (inOl) { html += '</ol>'; inOl = false; }
        if (!inUl) { html += '<ul>'; inUl = true; }
        html += '<li>' + inline(ul[1]) + '</li>';
        continue;
      }
      const ol = line.match(/^\d+[.)]\s+(.+)$/);
      if (ol) {
        if (inUl) { html += '</ul>'; inUl = false; }
        if (!inOl) { html += '<ol>'; inOl = true; }
        html += '<li>' + inline(ol[1]) + '</li>';
        continue;
      }
      closeLists();
      html += '<p>' + inline(line) + '</p>';
    }
    closeLists();
    return '<div class="ai-md71">' + html + '</div>';
  }
  window.renderMd71 = renderMd71;

  function compressImage71(file) {
    return new Promise((resolve, reject) => {
      const reader = new FileReader();
      reader.onerror = () => reject(new Error('Не удалось прочитать файл'));
      reader.onload = () => {
        const img = new Image();
        img.onerror = () => resolve(reader.result);
        img.onload = () => {
          const maxSide = 1600;
          let w = img.naturalWidth || img.width;
          let h = img.naturalHeight || img.height;
          if (Math.max(w, h) > maxSide) {
            const k = maxSide / Math.max(w, h);
            w = Math.round(w * k);
            h = Math.round(h * k);
          }
          const c = document.createElement('canvas');
          c.width = w; c.height = h;
          const ctx = c.getContext('2d');
          ctx.fillStyle = '#ffffff';
          ctx.fillRect(0, 0, w, h);
          ctx.drawImage(img, 0, 0, w, h);
          resolve(c.toDataURL('image/jpeg', 0.85));
        };
        img.src = reader.result;
      };
      reader.readAsDataURL(file);
    });
  }

  window.setAiMode71 = m => { aiMode71 = m; render(); };
  window.setAiSubject71 = s => { aiSubject71 = s; };
  window.clearAiChat71 = () => { chat71 = []; saveChat71(); render(); };
  window.removeAiPhoto71 = idx => { aiPhotos71.splice(idx, 1); render(); };
  window.pickAiPhotos71 = () => { const el = $('aiPhotoInput71'); if (el) el.click(); };

  window.handleAiFiles71 = async files => {
    if (!files || !files.length) return;
    for (const file of Array.from(files)) {
      if (aiPhotos71.length >= 4) break;
      if (!file.type || !file.type.startsWith('image/')) continue;
      try {
        const dataUrl = await compressImage71(file);
        aiPhotos71.push(dataUrl);
      } catch (_) {}
    }
    render();
  };

  window.openAiPreset71 = (mode, subject, starterText) => {
    aiMode71 = (!mode || mode === 'auto') ? 'solve' : mode;
    aiSubject71 = subject || 'auto';
    if (starterText != null) aiDraft71 = starterText;
    go('assistant');
    setTimeout(() => {
      const inp = $('aiQuestion71');
      if (inp) inp.focus();
    }, 60);
  };

  window.openSubjectMaterials71 = name => {
    selectedSubject50 = name;
    go('materials');
  };

  window.copyAiReply71 = (idx, btn) => {
    const m = chat71[idx];
    if (!m || !m.reply) return;
    const done = () => {
      if (!btn) return;
      const orig = btn.textContent;
      btn.textContent = 'Скопировано ✓';
      setTimeout(() => { btn.textContent = orig; }, 1600);
    };
    if (navigator.clipboard && navigator.clipboard.writeText) {
      navigator.clipboard.writeText(m.reply).then(done).catch(() => {});
    }
  };

  window.deleteLecture71 = async id => {
    if (!confirm('Удалить эту лекцию?')) return;
    try {
      await apiFetch('/api/lectures/' + id, { method: 'DELETE' });
      lectures71 = lectures71.filter(x => x.id !== id);
      saveLectures71();
      render();
    } catch (e) {
      alert(e.message || 'Не удалось удалить лекцию.');
    }
  };

  window.copyLecture71 = id => {
    const lec = lectures71.find(x => x.id === id);
    if (!lec) return;
    if (navigator.clipboard) navigator.clipboard.writeText(lec.content_md).catch(() => {});
  };

  window.sendAi71 = async () => {
    if (aiBusy71) return;
    const inp = $('aiQuestion71');
    const text = (inp ? inp.value : aiDraft71).trim();
    const photos = aiPhotos71.slice();
    if (!text && !photos.length) return;

    const effectiveMode = aiMode71 === 'lecture' ? 'lecture' : 'solve';

    // 1. Check if it's a local task-planner command (e.g. "Запиши ДЗ по истории на завтра...") when no photo and not lecture mode
    if (!photos.length && effectiveMode === 'solve' && typeof handleTaskChat === 'function') {
      const planned = handleTaskChat(text);
      if (planned) {
        chat71.push({ role: 'user', text, photos: [] });
        chat71.push({ role: 'bot', reply: planned, meta: 'Планировщик задач' });
        aiDraft71 = '';
        saveChat71();
        render();
        return;
      }
    }

    // 2. Require server session for AI solver and lecture publishing
    if (typeof getServerToken !== 'function' || !getServerToken()) {
      openCampus45();
      return;
    }

    chat71.push({ role: 'user', text: text || (effectiveMode === 'lecture' ? 'Фото лекции' : 'Фото задания'), photos: photos.map(p => p.slice(0, 600000)) });
    aiDraft71 = '';
    aiPhotos71 = [];
    aiBusy71 = true;
    saveChat71();
    render();

    try {
      const history = chat71.slice(-8, -1).map(m => ({
        role: m.role === 'user' ? 'user' : 'assistant',
        content: m.role === 'user' ? (m.text || '') : (m.reply || '')
      }));
      const res = await apiFetch('/api/ai/chat', {
        method: 'POST',
        body: {
          message: text,
          mode: effectiveMode,
          subject: aiSubject71 === 'auto' ? '' : aiSubject71,
          images: photos,
          history,
          user_subjects: allSubjects71()
        }
      });

      const finalReply = res.reply || 'Готово.';

      if (res.lecture && res.lecture.id) {
        lectures71 = [res.lecture, ...lectures71.filter(l => l.id !== res.lecture.id)];
        saveLectures71();
      }

      chat71.push({
        role: 'bot',
        reply: finalReply,
        ocrText: res.ocrText || '',
        subject: res.subject || (res.lecture && res.lecture.subject) || '',
        usedLectures: res.usedLectures || [],
        publishedLecture: res.lecture || null
      });
      saveChat71();
    } catch (e) {
      chat71.push({
        role: 'bot',
        reply: '**Не удалось обработать запрос:** ' + (e.message || 'ошибка сервера')
      });
      saveChat71();
    } finally {
      aiBusy71 = false;
      render();
      setTimeout(() => {
        const log = $('aiStream71');
        if (log) log.scrollIntoView({ behavior: 'smooth', block: 'end' });
      }, 60);
    }
  };

  // Upgraded Liquid Glass ИППУ AI screen
  assistantView = function() {
    const subjects = allSubjects71();
    const lecCount = lectures71.length;

    const messagesHtml = chat71.length
      ? chat71.map((m, idx) => {
          if (m.role === 'user') {
            return `<div class="card ai-msg71 user">
              <div style="white-space:pre-wrap;overflow-wrap:anywhere">${esc(m.text)}</div>
              ${m.photos && m.photos.length ? `<div class="ai-thumbs71">${m.photos.map(src => `<div class="ai-thumb71"><img src="${src}" alt="Фото"></div>`).join('')}</div>` : ''}
            </div>`;
          }
          const badges = [];
          if (m.subject) badges.push(`<span class="pill">${esc(m.subject)}</span>`);
          if (m.usedLectures && m.usedLectures.length) badges.push(`<span class="pill good">По лекциям (${m.usedLectures.length})</span>`);
          if (m.publishedLecture) badges.push(`<span class="pill good">Опубликовано в Материалы</span>`);
          return `<div class="card ai-msg71 bot">
            <div class="row between" style="gap:8px;margin-bottom:8px;flex-wrap:wrap">
              <div class="row" style="flex-wrap:wrap;gap:6px">${badges.join('')}</div>
              <button type="button" class="plain" style="padding:4px 10px;font-size:12px" onclick="copyAiReply71(${idx}, this)">Копировать</button>
            </div>
            ${renderMd71(m.reply)}
            ${m.ocrText ? `<details style="margin-top:10px"><summary class="small" style="cursor:pointer;color:var(--accent)">Распознанный текст с фото</summary><p class="note" style="white-space:pre-wrap;margin-top:6px">${esc(m.ocrText)}</p></details>` : ''}
            ${m.publishedLecture ? `<button class="secondary" style="margin-top:12px" onclick="openSubjectMaterials71('${esc(m.publishedLecture.subject)}')">Открыть в «${esc(m.publishedLecture.subject)}» ›</button>` : ''}
          </div>`;
        }).join('')
      : `<div class="card ai-welcome712">
          <div class="aw-head">ИППУ AI · Помощник по предметам и лекциям</div>
          <div class="aw-item"><span class="aw-ico">✨</span><div><b>ИИ-решатель</b> — разбирает задачи, тесты, таблицы и вопросы по всем предметам (в том числе по фото) на основе базы знаний и твоих конспектов.</div></div>
          <div class="aw-item"><span class="aw-ico">📚</span><div><b>Добавить лекцию</b> — оформляет фото или текст конспекта и сохраняет в нужный предмет (можно вставлять через <code>Ctrl+V</code>), чтобы ИИ сразу учился по твоим материалам.</div></div>
        </div>`;

    return `<div class="card-head60" style="margin-bottom:8px">
      <div>
        <h1>ИППУ AI</h1>
        <div class="card-sub60">Фото-сканер · Решение ДЗ и тестов · Лекций в памяти: ${lecCount}</div>
      </div>
      <div class="row" style="gap:6px">
        <button class="plain" onclick="openMaterials50()">Материалы (${lecCount})</button>
        ${chat71.length ? '<button class="plain" onclick="clearAiChat71()">Очистить</button>' : ''}
      </div>
    </div>

    <div class="ai-bar71">
      <div class="seg60">
        <button aria-pressed="${aiMode71 !== 'lecture'}" onclick="setAiMode71('solve')">ИИ-решатель</button>
        <button aria-pressed="${aiMode71 === 'lecture'}" onclick="setAiMode71('lecture')">Добавить лекцию</button>
      </div>
      <select aria-label="Предмет" onchange="setAiSubject71(this.value)">
        <option value="auto" ${aiSubject71 === 'auto' ? 'selected' : ''}>Предмет: определить автоматически</option>
        ${subjects.map(s => `<option value="${esc(s)}" ${aiSubject71 === s ? 'selected' : ''}>${esc(s)}</option>`).join('')}
      </select>
    </div>

    ${!chat71.length ? `<div class="ai-chips71">
      <button class="plain" onclick="openAiPreset71('solve','auto','')">Решить задание по фото</button>
      <button class="plain" onclick="openAiPreset71('solve','Теория государства и права','Назови элементы структуры нормы права и виды юридической ответственности')">Пример по ТГП</button>
      <button class="plain" onclick="openAiPreset71('lecture','auto','')">Загрузить и оформить лекцию</button>
      <button class="plain" onclick="openAiPreset71('solve','auto','Запиши ДЗ по истории на завтра — повторить тему')">Записать ДЗ в задачи</button>
    </div>` : ''}

    <div id="aiStream71" class="ai-stream71">
      ${messagesHtml}
      ${aiBusy71 ? '<div class="card ai-msg71 bot"><div class="row"><span class="pulse70"></span><b>Сканирую фото и готовлю ответ…</b></div></div>' : ''}
    </div>

    <section class="card ai-compose71">
      ${aiMode71 === 'solve' ? `<div class="ai-quick712">
        <button type="button" onclick="window.__useAiPrompt712('Сделай сводную таблицу по ')">📊 Сделай таблицу</button>
        <button type="button" onclick="window.__useAiPrompt712('Сравни в таблице: ')">⚖️ Сравни понятия</button>
        <button type="button" onclick="window.__useAiPrompt712('Объясни простыми словами: ')">💡 Простыми словами</button>
      </div>` : ''}
      <input id="aiPhotoInput71" type="file" accept="image/*" multiple hidden onchange="handleAiFiles71(this.files);this.value=''">
      ${aiPhotos71.length ? `<div class="ai-thumbs71">${aiPhotos71.map((src, i) => `<div class="ai-thumb71"><img src="${src}" alt="Вложение"><button type="button" aria-label="Удалить" onclick="removeAiPhoto71(${i})">✕</button></div>`).join('')}</div>` : ''}
      <textarea id="aiQuestion71"
        placeholder="${aiMode71 === 'lecture' ? 'Вставь текст лекции или прикрепи фото конспекта (можно Ctrl+V)…' : 'Вставь условие ДЗ, тест, вопрос или прикрепи фото задания (можно Ctrl+V)…'}"
        oninput="window.__setAiDraft71(this.value)"
        onpaste="window.__pasteAi71(event)"
        onkeydown="if(event.key==='Enter'&&(event.ctrlKey||event.metaKey)){event.preventDefault();sendAi71();}">${esc(aiDraft71)}</textarea>
      <div class="ai-actions71">
        <button class="secondary" type="button" onclick="pickAiPhotos71()">📷 Фото / Скан (${aiPhotos71.length}/4)</button>
        <button class="primary" type="button" ${aiBusy71 ? 'disabled' : ''} onclick="sendAi71()">
          ${aiMode71 === 'lecture' ? 'Оформить и опубликовать ↑' : 'Решить ↑'}
        </button>
      </div>
    </section>`;
  };

  window.__setAiDraft71 = v => { aiDraft71 = v; };
  window.__useAiPrompt712 = prefix => {
    const inp = $('aiQuestion71');
    const cur = (inp ? inp.value : aiDraft71).trim();
    aiDraft71 = cur ? (prefix + cur) : prefix;
    if (inp) {
      inp.value = aiDraft71;
      inp.focus();
      inp.setSelectionRange(aiDraft71.length, aiDraft71.length);
    }
  };
  window.__pasteAi71 = e => {
    const items = e.clipboardData && e.clipboardData.items;
    if (!items) return;
    const files = [];
    for (const it of items) {
      if (it.kind === 'file' && it.type.startsWith('image/')) {
        const f = it.getAsFile();
        if (f) files.push(f);
      }
    }
    if (files.length) {
      e.preventDefault();
      handleAiFiles71(files);
    }
  };

  // Upgraded Materials screen showing ALL real MSAL subjects + published formatted lectures!
  materials50 = function() {
    const subjects = allSubjects71();
    if (selectedSubject50) {
      const subj = selectedSubject50;
      const list = lectures71.filter(l => l.subject.toLowerCase() === subj.toLowerCase());
      const isHistory = subj === 'История России';
      const done = DATA.filter(x => store.seen.includes(x.id)).length;

      return `<div class="card-head60" style="margin-bottom:12px">
        <button class="plain" onclick="openMaterials50()">‹ Все предметы</button>
        <div class="row" style="gap:6px">
          <button class="secondary" onclick="openAiPreset71('lecture','${esc(subj)}','')">+ Лекция</button>
          <button class="primary" onclick="openAiPreset71('solve','${esc(subj)}','')">Решить ДЗ</button>
        </div>
      </div>
      <h1 style="margin-bottom:4px!important">${esc(subj)}</h1>
      <div class="small" style="margin-bottom:14px">${list.length ? 'Опубликовано лекций: ' + list.length : 'Лекций пока нет — пришли фото или текст конспекта в ИППУ AI'}</div>

      ${isHistory ? `<section class="card" style="margin-bottom:14px">
        <div class="row between">
          <div><h3>Билеты к зачёту · История России</h3><div class="small">Изучено ${done} из 80 вопросов</div></div>
          <button class="primary" onclick="showList('all')">Открыть билеты ›</button>
        </div>
      </section>` : ''}

      ${list.length
        ? `<div class="stack">${list.map(l => `<article class="card lec-card71">
            <div class="lec-meta71">
              <span class="pill">${l.created_at ? esc(new Date(l.created_at).toLocaleDateString('ru-RU')) : 'Лекция'}</span>
              <div class="row" style="gap:6px">
                <button class="plain" onclick="copyLecture71(${l.id})">Копировать</button>
                <button class="plain" onclick="deleteLecture71(${l.id})">Удалить</button>
              </div>
            </div>
            ${renderMd71(l.content_md)}
          </article>`).join('')}</div>`
        : `<div class="card empty60">
            <b>Пока нет лекций по этому предмету</b>
            <div style="margin-bottom:12px">Пришли фото конспекта или текст в ИППУ AI — он красиво отформатирует и опубликует лекцию сюда.</div>
            <button class="primary" onclick="openAiPreset71('lecture','${esc(subj)}','')">Добавить первую лекцию</button>
          </div>`}`;
    }

    const renderMatGrid71 = query => {
      const q = String(query || '').toLowerCase();
      const filtered = subjects.filter(s => !q || s.toLowerCase().includes(q));
      return filtered.map(name => {
        const cnt = lectures71.filter(l => l.subject.toLowerCase() === name.toLowerCase()).length;
        const badge = name === 'История России'
          ? (cnt ? `${cnt} лекц. · 80 билетов` : '80 билетов')
          : (cnt ? `${cnt} ${cnt === 1 ? 'лекция' : cnt < 5 ? 'лекции' : 'лекций'}` : 'Нет лекций');
        return `<button class="card mat-card71" onclick="openSubjectMaterials71('${esc(name)}')">
          <div style="min-width:0">
            <b style="display:block;font-size:15px;overflow-wrap:anywhere">${esc(name)}</b>
            <span class="small">${esc(badge)}</span>
          </div>
          <span class="pill ${cnt ? 'good' : ''}">${cnt || (name === 'История России' ? '80' : '0')}</span>
        </button>`;
      }).join('') || '<div class="card empty60"><b>Ничего не найдено</b></div>';
    };
    window.filterMat71 = v => {
      materialQuery50 = v;
      const box = $('matGrid71');
      if (box) box.innerHTML = renderMatGrid71(v);
    };
    return `<div class="card-head60" style="margin-bottom:10px">
      <div><h1>Материалы и лекции</h1><div class="card-sub60">Всего лекций: ${lectures71.length}</div></div>
      <button class="primary" onclick="openAiPreset71('lecture','auto','')">+ Добавить лекцию</button>
    </div>
    <input class="search" type="search" value="${esc(materialQuery50)}" placeholder="Найти предмет…" oninput="filterMat71(this.value)">
    <div id="matGrid71" class="mat-grid71">${renderMatGrid71(materialQuery50)}</div>`;
  };

  // Load lectures from server after startup & after login
  const origStart = startCampusSync;
  startCampusSync = function() {
    origStart();
    refreshLectures71();
  };
  const origApply = applyServerCampus;
  applyServerCampus = function(payload) {
    const r = origApply(payload);
    if (payload && payload.token) refreshLectures71();
    return r;
  };
})();
