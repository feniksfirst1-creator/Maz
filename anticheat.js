/* INNC GAMES — Anti-Cheat v2. Подключается на странице теста; события уходят в attempt.security как {type, at}. */
(() => {
  'use strict';
  const LABELS = {
    'tab-hidden': 'Переключение вкладки', 'window-blur': 'Потеря фокуса окна', copy: 'Копирование', cut: 'Вырезание', paste: 'Вставка',
    'context-menu': 'Контекстное меню', shortcut: 'Запрещённое сочетание клавиш',
    'devtools-open': 'Открыты инструменты разработчика', 'devtools-shortcut': 'Попытка открыть DevTools', 'view-source': 'Попытка открыть код страницы',
    'print-screen': 'PrintScreen / скриншот', 'paste-input': 'Вставка в поле ответа', drop: 'Перетаскивание текста',
    'too-fast-answers': 'Подозрительно быстрые ответы', 'duplicate-tab': 'Тест открыт в нескольких вкладках', 'window-resized': 'Резкое изменение размера окна',
    'clock-changed': 'Изменение системного времени', 'automation-detected': 'Признаки автоматизации браузера', 'data-tampered': 'Изменены данные попытки'
  };
  const hash = str => { let h = 2166136261; for (let i = 0; i < str.length; i++) { h ^= str.charCodeAt(i); h = Math.imul(h, 16777619); } return (h >>> 0).toString(36); };
  const touch = (navigator.maxTouchPoints || 0) > 0 && Math.min(screen.width, screen.height) < 900;

  function start({ attempt: a, report }) {
    if (!a || a.finished) return;
    const last = {};
    const fire = (type, cooldown = 4000) => {
      const now = Date.now();
      if (last[type] && now - last[type] < cooldown) return;
      if ((a.security || []).length >= 60) return; // защита от флуда
      last[type] = now; report(type);
    };

    // 1) Целостность данных попытки
    try {
      const key = 'innc_games_sig_' + a.id;
      const sig = hash([a.id, a.startedAt, a.expiresAt, a.variant, (a.questions || []).map(q => q.text).join('§'), (a.questions || []).map(q => q.correct).join('|')].join('#'));
      const saved = localStorage.getItem(key);
      if (!saved) localStorage.setItem(key, sig); else if (saved !== sig) { fire('data-tampered', 60000); localStorage.setItem(key, sig); }
    } catch { /* storage недоступно */ }

    // 2) Автоматизация браузера
    if (navigator.webdriver) fire('automation-detected', 60000);

    // 3) Горячие клавиши: DevTools, исходный код, скриншоты
    document.addEventListener('keydown', e => {
      const k = (e.key || '').toLowerCase(), mod = e.ctrlKey || e.metaKey;
      if (e.key === 'F12' || (mod && e.shiftKey && ['i', 'j', 'c', 'k'].includes(k)) || (e.metaKey && e.altKey && ['i', 'j', 'c'].includes(k))) { e.preventDefault(); fire('devtools-shortcut'); }
      else if ((mod && k === 'u') || (e.metaKey && e.altKey && k === 'u')) { e.preventDefault(); fire('view-source'); }
      else if (e.metaKey && e.shiftKey && ['3', '4', '5'].includes(k)) fire('print-screen');
    }, true);
    document.addEventListener('keyup', e => { if (e.key === 'PrintScreen') { try { navigator.clipboard && navigator.clipboard.writeText(' '); } catch { /* нет прав */ } fire('print-screen'); } }, true);

    // 4) Вставка и перетаскивание в поле ответа
    document.addEventListener('beforeinput', e => { if (/^insertFrom(Paste|Drop|Yank)/.test(e.inputType || '')) { e.preventDefault(); fire(e.inputType === 'insertFromPaste' ? 'paste-input' : 'drop'); } }, true);
    document.addEventListener('dragstart', e => e.preventDefault());
    document.addEventListener('drop', e => { e.preventDefault(); fire('drop'); });

    // 5) Открытые DevTools: размеры окна + ловушка консоли
    const overlay = document.createElement('div');
    overlay.id = 'guardOverlay'; overlay.hidden = true; overlay.setAttribute('role', 'alertdialog');
    overlay.innerHTML = '<div><h2>🛡️ Инструменты разработчика обнаружены</h2><p>Закройте их, чтобы продолжить. Событие записано в результат.</p></div>';
    document.body.appendChild(overlay);
    let devOpen = false;
    const trap = new Image(); let trapHit = false;
    Object.defineProperty(trap, 'id', { get() { trapHit = true; return ''; } });
    const checkDev = () => {
      if (touch) return;
      const bySize = (window.outerWidth - window.innerWidth > 200) || (window.outerHeight - window.innerHeight > 360);
      trapHit = false; try { console.debug(trap); console.clear(); } catch { /* консоль недоступна */ }
      const open = bySize || trapHit;
      if (open !== devOpen) { devOpen = open; overlay.hidden = !open; if (open) fire('devtools-open', 1500); }
    };
    setInterval(checkDev, 1000);

    // 6) Изменение времени системы
    const base = Date.now() - performance.now();
    setInterval(() => { if (Math.abs((Date.now() - performance.now()) - base) > 5000) fire('clock-changed', 30000); }, 2000);

    // 7) Резкое уменьшение окна (разделённый экран)
    const w0 = window.innerWidth, h0 = window.innerHeight;
    let rz; window.addEventListener('resize', () => { clearTimeout(rz); rz = setTimeout(() => { if (!touch && (window.innerWidth < w0 * 0.6 || window.innerHeight < h0 * 0.5)) fire('window-resized', 15000); }, 600); });

    // 8) Несколько вкладок с одним тестом
    try {
      const ch = new BroadcastChannel('innc-' + a.id), me = Math.random().toString(36).slice(2);
      ch.onmessage = ev => { if (ev.data && ev.data.from !== me) { fire('duplicate-tab', 30000); if (ev.data.hello) ch.postMessage({ from: me }); } };
      ch.postMessage({ from: me, hello: true });
    } catch { /* BroadcastChannel недоступен */ }

    // 9) Скорость ответов
    let fast = 0;
    window.INNC_GUARD.answered = ms => { if (ms < 1200 && ++fast >= 4) fire('too-fast-answers', 120000); };
  }
  window.INNC_GUARD = { start, answered() {}, LABELS };
})();
