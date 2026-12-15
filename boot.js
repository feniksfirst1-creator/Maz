/* INNC GAMES — запуск страниц (вместо inline-скриптов, чтобы работал строгий CSP). */
(() => {
  const page = document.body.dataset.page;
  const render = { home: 'renderHome', setup: 'renderTestSetup', quiz: 'renderQuiz', result: 'renderResult', history: 'renderHistory' }[page];
  const label = document.querySelector('[data-cloud-label]');
  const setLabel = ok => { if (label) label.textContent = ok ? 'Облако подключено' : 'Локальный режим'; };
  document.addEventListener('click', e => { if (e.target.closest('[data-print]')) window.print(); });
  if (page === 'admin') { if (window.renderAdminPlus) window.renderAdminPlus(); return; }
  const cloud = window.INNC_CLOUD;
  const run = () => { if (render && typeof window[render] === 'function') window[render](); };
  // Главная, настройка и история не зависят от сервера — показываем их сразу, а облако проверяем в фоне.
  const eager = page === 'home' || page === 'setup' || page === 'history';
  if (eager) run();
  cloud.prepare().then(status => {
    if (!eager) run();
    setLabel(status.ok);
    if (!status.ok) cloud.showNotice();
  }).catch(() => { if (!eager) run(); setLabel(false); });
})();
