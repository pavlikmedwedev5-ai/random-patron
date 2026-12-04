/* ==========================================================================
   main.js — запуск сайта: заставка, инициализация модулей, старт маршрутизатора
   ========================================================================== */
(() => {
  'use strict';
  const RP = window.RP, { $ } = RP;

  const guard = (name, fn) => { try { fn(); } catch (err) { console.error(`[Random Patron] ошибка в «${name}»:`, err); } };

  function boot() {
    const splash = $('#splash'), name = $('#splashName');
    name.innerHTML = [...'randompatron'].map((ch, i) => `<span class="${i >= 6 ? 'acc' : ''}" style="--i:${i}">${ch}</span>`).join('');
    const hide = () => splash.classList.add('is-done');
    const safety = setTimeout(hide, 4500); // на всякий случай: заставка не должна зависнуть

    guard('reveal', () => RP.fx.initReveal());
    guard('ui', () => RP.ui.init());
    guard('progress', () => RP.progress.init());
    guard('home', () => RP.home.init());
    Object.entries(RP.tools || {}).forEach(([key, tool]) => guard(key, () => tool.init()));
    guard('fx', () => RP.fx.init());

    const minShow = RP.motion() ? 1500 : 0;
    const fonts = document.fonts && document.fonts.ready ? document.fonts.ready : Promise.resolve();
    Promise.all([RP.sleep(minShow), Promise.race([fonts, RP.sleep(2600)])]).then(() => {
      guard('router', () => RP.ui.startRouter());
      hide(); clearTimeout(safety);
      guard('segments', () => RP.ui.layoutSegs());
    });
    document.documentElement.classList.add('is-ready');
  }

  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', boot); else boot();
})();
