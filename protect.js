/* INNC GAMES — сдерживающая защита страниц от просмотра и копирования.
   Это барьер для обычных пользователей: полностью скрыть клиентский код нельзя, секреты должны жить на сервере. */
(() => {
  'use strict';
  const page = document.body && document.body.dataset.page;
  if (page === 'admin') return;
  document.documentElement.setAttribute('data-protect', '');
  const editable = t => t && (t.tagName === 'INPUT' || t.tagName === 'TEXTAREA' || t.isContentEditable);
  document.addEventListener('contextmenu', e => { if (!editable(e.target)) e.preventDefault(); }, true);
  document.addEventListener('selectstart', e => { if (!editable(e.target)) e.preventDefault(); }, true);
  document.addEventListener('dragstart', e => e.preventDefault(), true);
  document.addEventListener('keydown', e => {
    const k = (e.key || '').toLowerCase(), mod = e.ctrlKey || e.metaKey;
    if (e.key === 'F12' || (mod && e.shiftKey && ['i', 'j', 'c', 'k'].includes(k)) || (mod && ['u', 's'].includes(k)) || (e.metaKey && e.altKey && ['i', 'j', 'c', 'u'].includes(k))) e.preventDefault();
  }, true);
  if (page !== 'quiz') { // на странице теста этим занимается Anti-Cheat
    const overlay = document.createElement('div');
    overlay.id = 'guardOverlay'; overlay.hidden = true;
    overlay.innerHTML = '<div><h2>🛡️ Инструменты разработчика недоступны</h2><p>Закройте их, чтобы продолжить работу с сайтом.</p></div>';
    document.body.appendChild(overlay);
    const touch = (navigator.maxTouchPoints || 0) > 0 && Math.min(screen.width, screen.height) < 900;
    setInterval(() => { if (!touch) overlay.hidden = !((window.outerWidth - window.innerWidth > 200) || (window.outerHeight - window.innerHeight > 360)); }, 1000);
  }
  try { console.log('%cСтоп!', 'color:#ff4d4d;font:900 40px sans-serif', '\nЭта консоль предназначена для разработчиков. Не вставляйте сюда чужой код.'); } catch { /* нет консоли */ }
})();
