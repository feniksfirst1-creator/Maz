/* INNC GAMES cloud persistence client. Secrets are never stored in this file. */
(() => {
  const API_URL = '/.netlify/functions/api';
  const ATTEMPTS_KEY = 'innc_games_static_attempts_v4';
  const QUESTIONS_KEY = 'innc_games_question_bank_v1';
  const USERS_KEY = 'innc_games_admin_users_v1';
  const SESSION_KEY = 'innc_games_admin_session_v1';
  const pendingAttempts = new Map();
  const pendingDeletes = new Set();
  let pendingTimer = null;
  let flushing = null;
  let preparing = null;
  let lastStatus = { ok: false, message: 'Проверка облачного хранилища не выполнена.' };
  let questionSync = Promise.resolve({ ok: true, message: '' });

  function localArray(key) {
    try { const value = JSON.parse(localStorage.getItem(key) || '[]'); return Array.isArray(value) ? value : []; }
    catch { return []; }
  }
  function storedSession() {
    try { return JSON.parse(sessionStorage.getItem(SESSION_KEY) || 'null'); }
    catch { return null; }
  }
  function tokenFromStorage() { return storedSession()?.token || ''; }
  function canDeleteRemote() { return storedSession()?.role === 'admin' && !!tokenFromStorage(); }
  async function request(action, data = {}, token = tokenFromStorage()) {
    const headers = { 'Content-Type': 'application/json' };
    if (token) headers.Authorization = `Bearer ${token}`;
    let response;
    const controller = new AbortController();
    const timeout = setTimeout(() => controller.abort(), 20000);
    try {
      response = await fetch(API_URL, { method: 'POST', headers, body: JSON.stringify({ action, ...data }), cache: 'no-store', signal: controller.signal });
    } catch (error) {
      throw new Error(error && error.name === 'AbortError' ? 'Сервер не ответил за 20 секунд.' : 'Сервер недоступен. Проверьте публикацию Netlify и подключение к интернету.');
    } finally {
      clearTimeout(timeout);
    }
    let result = {};
    try { result = await response.json(); } catch { /* handled below */ }
    if (!response.ok) {
      let message = result.error || `Ошибка сервера (${response.status}).`;
      if (result.code && result.code !== 'INTERNAL_SERVER_ERROR') message += ` [${result.code}]`;
      if (result.requestId) message += ` Код ошибки: ${result.requestId}. Посмотрите Netlify → Functions → api → Logs.`;
      throw new Error(message);
    }
    return result;
  }
  function writeLocal(key, value) { try { localStorage.setItem(key, JSON.stringify(value)); } catch { /* browser storage can be disabled/full */ } }
  function scheduleFlush() {
    if (pendingTimer) clearTimeout(pendingTimer);
    pendingTimer = setTimeout(() => { pendingTimer = null; flush(); }, 180);
  }
  function syncAttempts(next, previous) {
    const prev = Array.isArray(previous) ? previous : [];
    const nextRows = Array.isArray(next) ? next : [];
    const nextById = new Map(nextRows.map(item => [String(item.id), item]));
    const prevById = new Map(prev.map(item => [String(item.id), item]));
    for (const item of nextRows) {
      const id = String(item.id || '');
      if (id && JSON.stringify(prevById.get(id)) !== JSON.stringify(item)) {
        pendingAttempts.set(id, item);
        pendingDeletes.delete(id);
      }
    }
    for (const id of prevById.keys()) {
      if (id && !nextById.has(id)) {
        pendingAttempts.delete(id);
        if (canDeleteRemote()) pendingDeletes.add(id);
      }
    }
    scheduleFlush();
  }
  async function flush() {
    if (flushing) return flushing;
    if (pendingAttempts.size === 0 && pendingDeletes.size === 0) {
      const qsync = await questionSync;
      if (qsync && qsync.ok === false) return qsync;
      return { ok: lastStatus.ok, ...lastStatus };
    }
    const attempts = [...pendingAttempts.entries()];
    const deletes = [...pendingDeletes];
    for (const [id] of attempts) pendingAttempts.delete(id);
    for (const id of deletes) pendingDeletes.delete(id);
    flushing = (async () => {
      try {
        for (const [id, attempt] of attempts) await request('attempt_save', { attempt });
        if (canDeleteRemote()) for (const id of deletes) await request('attempt_delete', { id });
        const qsync = await questionSync;
        if (qsync && qsync.ok === false) throw new Error(qsync.message || 'Не удалось сохранить банк заданий.');
        lastStatus = { ok: true, message: 'Данные синхронизированы с облачной базой.' };
        return { ok: true, ...lastStatus };
      } catch (error) {
        for (const [id, attempt] of attempts) pendingAttempts.set(id, attempt);
        for (const id of deletes) if (canDeleteRemote()) pendingDeletes.add(id);
        lastStatus = { ok: false, message: error.message || 'Не удалось сохранить данные в облаке.' };
        showNotice(lastStatus.message);
        return { ok: false, ...lastStatus };
      } finally {
        flushing = null;
      }
    })();
    return flushing;
  }
  function queueQuestions(questions) {
    // Question-bank changes are privileged. Unsigned visitors may read, but cannot publish edits.
    if (!tokenFromStorage()) return Promise.resolve({ ok: false, message: 'Войдите в админ-центр для сохранения банка заданий.' });
    const copy = Array.isArray(questions) ? questions : [];
    questionSync = request('questions_save', { questions: copy }).then(() => {
      lastStatus = { ok: true, message: 'Банк заданий сохранён в облаке.' };
      return { ok: true, message: lastStatus.message };
    }).catch(error => {
      lastStatus = { ok: false, message: error.message || 'Не удалось сохранить банк заданий.' };
      showNotice(lastStatus.message);
      return { ok: false, message: lastStatus.message };
    });
    return questionSync;
  }
  function prepare() {
    if (!preparing) preparing = doPrepare();
    return preparing;
  }
  async function doPrepare() {
    try {
      const list = await request('questions_list', {}, '');
      // Never erase a device's existing custom question bank just because a fresh cloud
      // store is empty. An administrator can migrate those local questions on first login.
      if (Array.isArray(list.questions) && (list.questions.length > 0 || localArray(QUESTIONS_KEY).length === 0)) {
        writeLocal(QUESTIONS_KEY, list.questions);
      }
      const id = new URLSearchParams(location.search).get('id');
      if (id) {
        try {
          const remote = await request('attempt_get', { id }, '');
          if (remote.attempt?.id) {
            const records = localArray(ATTEMPTS_KEY);
            const i = records.findIndex(a => a.id === remote.attempt.id);
            if (i < 0) records.push(remote.attempt);
            else {
              const local = records[i];
              const localIsNewerFinished = !!local.finished && (!remote.attempt.finished || Number(local.finishedAt || 0) >= Number(remote.attempt.finishedAt || 0));
              const serverReviewIsNewer = !!remote.attempt.manualReview?.reviewedAt;
              if (!localIsNewerFinished || serverReviewIsNewer) records[i] = remote.attempt;
            }
            writeLocal(ATTEMPTS_KEY, records);
          }
        } catch { /* a local active attempt may not have reached the server yet */ }
      }
      lastStatus = { ok: true, message: 'Облачная база доступна.' };
      document.documentElement.dataset.cloud = 'online';
    } catch (error) {
      lastStatus = { ok: false, message: error.message || 'Облачное хранилище недоступно; локальный режим продолжает работать.' };
      document.documentElement.dataset.cloud = 'offline';
    }
    return lastStatus;
  }
  async function login(username, password) {
    return request('login', { username, password }, '');
  }
  async function adminSnapshot(token) {
    let snapshot = await request('admin_snapshot', {}, token);
    const locals = localArray(ATTEMPTS_KEY);
    const remoteIds = new Set((snapshot.attempts || []).map(a => String(a.id)));
    // Migrate browser-only records to the shared database on first administrator login.
    for (const attempt of locals) {
      if (attempt?.id && !remoteIds.has(String(attempt.id))) {
        await request('attempt_save', { attempt }, token);
        remoteIds.add(String(attempt.id));
      }
    }
    const localQuestions = localArray(QUESTIONS_KEY);
    const snapshotQuestionIds = new Set((snapshot.questions || []).map(q => String(q.id)));
    const missingLocalQuestions = localQuestions.filter(q => q?.id && !snapshotQuestionIds.has(String(q.id)));
    if (missingLocalQuestions.length) {
      const mergedQuestions = [...(snapshot.questions || []), ...missingLocalQuestions];
      await request('questions_save', { questions: mergedQuestions }, token);
    }
    if (locals.some(a => a?.id && !(snapshot.attempts || []).some(r => r.id === a.id)) || missingLocalQuestions.length) {
      snapshot = await request('admin_snapshot', {}, token);
    }
    writeLocal(ATTEMPTS_KEY, snapshot.attempts || []);
    writeLocal(QUESTIONS_KEY, snapshot.questions || []);
    writeLocal(USERS_KEY, (snapshot.users || []).map(({ password, password_hash, ...u }) => u));
    lastStatus = { ok: true, message: 'Админ-центр подключён к общей базе.' };
    return snapshot;
  }
  async function saveUsers(users, token = tokenFromStorage()) {
    const response = await request('users_save', { users }, token);
    writeLocal(USERS_KEY, response.users || []);
    return response.users || [];
  }
  async function clearAttempts(token = tokenFromStorage()) {
    const result = await request('attempts_clear', {}, token);
    writeLocal(ATTEMPTS_KEY, []);
    pendingAttempts.clear(); pendingDeletes.clear();
    return result;
  }
  function showNotice(message) {
    const status = lastStatus;
    if (status.ok && !message) return;
    const target = document.querySelector('[data-notice]') || document.querySelector('.shell') || document.querySelector('.app') || document.body;
    if (!target) return;
    let notice = document.getElementById('cloudStorageNotice');
    if (!notice) {
      notice = document.createElement('div');
      notice.id = 'cloudStorageNotice';
      notice.className = 'alert';
      target.prepend(notice);
    }
    notice.setAttribute('role', 'alert');
    notice.textContent = 'Облачное хранилище недоступно: ' + (message || status.message || 'проверьте публикацию Netlify Functions') + '. Данные на этом устройстве останутся локально и не появятся в общем списке админ-панели, пока синхронизация не заработает.';
    document.documentElement.dataset.cloud = 'offline';
  }
  window.INNC_CLOUD = {
    request, prepare, login, adminSnapshot, saveUsers, syncAttempts, queueQuestions, flush, clearAttempts, showNotice,
    getStatus: () => ({ ...lastStatus })
  };
})();
