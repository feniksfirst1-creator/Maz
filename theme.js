/* INNC GAMES — выбор оформления. Загружается в <head>, чтобы тема применялась до первой отрисовки. */
(() => {
  const KEY = 'innc_games_design_v1';
  const DESIGNS = [
    { id: 'neon', name: 'Neon', desc: 'Тёмный фиолетовый — классика', c: ['#6d7cff', '#8f63ff', '#070b14'] },
    { id: 'aurora', name: 'Aurora', desc: 'Стекло и северное сияние', c: ['#2dd4bf', '#6366f1', '#050a14'] },
    { id: 'light', name: 'Light', desc: 'Светлый, чистый, воздушный', c: ['#4f46e5', '#7c3aed', '#f3f5fb'] },
    { id: 'cyber', name: 'Cyber', desc: 'Неон, сетка, острые углы', c: ['#c6ff3d', '#ff2bd6', '#06060b'] },
    { id: 'terminal', name: 'Terminal', desc: 'Консоль: зелёный на чёрном', c: ['#3dff7a', '#18c75a', '#020a04'] },
    { id: 'editorial', name: 'Editorial', desc: 'Тёплая бумага и serif', c: ['#c2410c', '#9a3412', '#f6f1e7'] },
    { id: 'sunset', name: 'Sunset', desc: 'Закат, бенто-сетка режимов', c: ['#ff7a3d', '#ff3d81', '#0f0710'] },
    { id: 'ocean', name: 'Ocean', desc: 'Глубокий синий, режимы строками', c: ['#38bdf8', '#3b82f6', '#04101c'] },
    { id: 'forest', name: 'Forest', desc: 'Тёмный лес, круглые формы', c: ['#4ade80', '#16a34a', '#07120d'] },
    { id: 'mono', name: 'Mono', desc: 'Брутализм: чёрное, белое, жёлтый', c: ['#ffd60a', '#0a0a0a', '#f4f4f0'] },
    { id: 'rose', name: 'Rose', desc: 'Нежный розово-сиреневый', c: ['#e11d74', '#a855f7', '#fff5f7'] }
  ];
  const ids = DESIGNS.map(d => d.id);
  const read = () => { try { return localStorage.getItem(KEY); } catch { return null; } };
  const write = v => { try { localStorage.setItem(KEY, v); } catch { /* storage disabled */ } };
  let current = 'neon';
  try {
    const q = new URLSearchParams(location.search).get('design');
    const saved = read();
    if (ids.includes(q)) { current = q; write(q); }
    else if (ids.includes(saved)) current = saved;
    else if (window.matchMedia && matchMedia('(prefers-color-scheme: light)').matches) current = 'light';
  } catch { /* defaults */ }
  const root = document.documentElement;
  root.dataset.design = current;
  const A11Y = 'innc_games_a11y_v1';
  let a11y = { fs: 0, hc: false, rm: false };
  try { a11y = { ...a11y, ...JSON.parse(localStorage.getItem(A11Y) || '{}') }; } catch { /* по умолчанию */ }
  const applyA11y = () => {
    root.dataset.fs = String(a11y.fs); root.dataset.contrast = a11y.hc ? 'high' : 'normal'; root.dataset.motion = a11y.rm ? 'off' : 'on';
    try { localStorage.setItem(A11Y, JSON.stringify(a11y)); } catch { /* storage disabled */ }
  };
  applyA11y();

  function apply(id) {
    if (!ids.includes(id)) return;
    current = id; root.dataset.design = id; write(id);
    const meta = document.querySelector('meta[name="theme-color"]');
    const d = DESIGNS.find(x => x.id === id);
    if (meta && d) meta.setAttribute('content', d.c[2]);
    document.querySelectorAll('.design-opt').forEach(b => b.setAttribute('aria-checked', String(b.dataset.id === id)));
  }

  function mount() {
    const host = document.getElementById('topActions') || document.querySelector('.topbar');
    if (!host || document.querySelector('.design-wrap')) { apply(current); return; }
    const wrap = document.createElement('div');
    wrap.className = 'design-wrap';
    wrap.innerHTML = `<button type="button" class="design-btn" aria-haspopup="true" aria-expanded="false" aria-controls="designPop">🎨 <span>Оформление</span></button>
      <div class="design-pop" id="designPop" role="radiogroup" aria-label="Оформление сайта" hidden>
        <h4>Оформление сайта</h4>
        ${DESIGNS.map(d => `<button type="button" class="design-opt" role="radio" data-id="${d.id}" aria-checked="${d.id === current}"><span class="swatch" aria-hidden="true">${d.c.map(c => `<i style="background:${c}"></i>`).join('')}</span><span><b>${d.name}</b><small>${d.desc}</small></span><span class="tick" aria-hidden="true">${d.id === current ? '✓' : ''}</span></button>`).join('')}
        <button type="button" class="design-opt" data-id="__random"><span class="swatch" aria-hidden="true"><i style="background:linear-gradient(135deg,#6d7cff,#ff7a3d,#3dff7a)"></i></span><span><b>🎲 Случайное</b><small>Удивите себя</small></span><span></span></button>
        <div class="a11y-row"><span>Размер текста</span><span class="seg"><button type="button" data-fs="0" aria-label="Обычный">A</button><button type="button" data-fs="1" aria-label="Крупнее">A+</button><button type="button" data-fs="2" aria-label="Ещё крупнее">A++</button></span></div>
        <div class="a11y-row"><span>Высокий контраст</span><button type="button" data-a11y="hc" aria-pressed="false">Вкл</button></div>
        <div class="a11y-row"><span>Без анимаций</span><button type="button" data-a11y="rm" aria-pressed="false">Вкл</button></div>
      </div>`;
    host.prepend(wrap);
    const btn = wrap.querySelector('.design-btn'), pop = wrap.querySelector('.design-pop');
    const close = () => { pop.hidden = true; btn.setAttribute('aria-expanded', 'false'); };
    btn.addEventListener('click', () => { const open = pop.hidden; pop.hidden = !open; btn.setAttribute('aria-expanded', String(open)); });
    const syncA11y = () => {
      pop.querySelectorAll('[data-fs]').forEach(x => x.setAttribute('aria-pressed', String(Number(x.dataset.fs) === a11y.fs)));
      pop.querySelector('[data-a11y="hc"]').setAttribute('aria-pressed', String(a11y.hc));
      pop.querySelector('[data-a11y="rm"]').setAttribute('aria-pressed', String(a11y.rm));
    };
    syncA11y();
    pop.addEventListener('click', e => {
      const f = e.target.closest('[data-fs]'), t = e.target.closest('[data-a11y]');
      if (f) { a11y.fs = Number(f.dataset.fs); applyA11y(); syncA11y(); return; }
      if (t) { a11y[t.dataset.a11y] = !a11y[t.dataset.a11y]; applyA11y(); syncA11y(); return; }
      const b = e.target.closest('.design-opt'); if (!b) return;
      let id = b.dataset.id;
      if (id === '__random') { const rest = ids.filter(x => x !== current); id = rest[Math.floor(Math.random() * rest.length)]; }
      apply(id);
      pop.querySelectorAll('.tick').forEach(t => { t.textContent = ''; });
      const active = pop.querySelector(`.design-opt[data-id="${id}"] .tick`); if (active) active.textContent = '✓';
    });
    document.addEventListener('click', e => { if (!wrap.contains(e.target)) close(); });
    document.addEventListener('keydown', e => { if (e.key === 'Escape' && !pop.hidden) { close(); btn.focus(); } });
    apply(current);
  }
  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', mount); else mount();
  window.INNC_THEME = { list: DESIGNS, get: () => current, set: apply };
})();
