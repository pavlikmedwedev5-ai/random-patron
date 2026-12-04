/* ==========================================================================
   ui.js — оболочка сайта: маршрутизатор, меню, окна, поиск, горячие клавиши,
   уведомления, плеер, переключатели
   ========================================================================== */
(() => {
  'use strict';
  const RP = window.RP, { $, $$, esc, icon } = RP;
  const ui = (RP.ui = { primary: {} });

  const ROUTE_ICON = { home: 'home', wheel: 'wheel', numbers: 'hash', dice: 'dice', picker: 'shuffle', coin: 'coin', cards: 'cards', roulette: 'party', games: 'gamepad', gallery: 'image', themes: 'palette', achievements: 'trophy', history: 'clock', about: 'heart' };
  ui.ROUTE_ICON = ROUTE_ICON;

  /* ---------- Уведомления ---------- */
  ui.toast = (message, { type = '', icon: ic = 'spark', time = 3000 } = {}) => {
    const box = $('#toasts'); if (!box) return;
    const el = RP.html(`<div class="toast ${type ? 'toast--' + type : ''}" style="--t:${time}ms"><span class="toast__icon">${icon(ic)}</span><span>${esc(message)}</span><i class="toast__bar"></i></div>`);
    box.appendChild(el);
    while (box.children.length > 3) box.firstElementChild.remove();
    let gone = false;
    const kill = () => { if (gone) return; gone = true; el.classList.add('is-out'); setTimeout(() => el.remove(), 420); };
    setTimeout(kill, time); el.addEventListener('click', kill);
  };

  /* ---------- Окна (настройки, поиск, просмотр картинок) ---------- */
  const stack = [];
  const FOCUSABLE = 'a[href],button:not([disabled]),input:not([disabled]),select,textarea,[tabindex]:not([tabindex="-1"])';
  ui.open = (id) => {
    const el = typeof id === 'string' ? $('#' + id) : id; if (!el || el.classList.contains('is-open')) return;
    el._returnTo = document.activeElement;
    el.classList.add('is-open'); el.setAttribute('aria-hidden', 'false'); stack.push(el);
    document.documentElement.classList.add('has-overlay');
    RP.audio.sfx('pop');
    const focusFirst = () => { const f = $('[data-autofocus]', el) || $(FOCUSABLE, el); if (f) f.focus({ preventScroll: true }); return f && document.activeElement === f; };
    if (!focusFirst()) setTimeout(focusFirst, 80);
    RP.bus.emit('overlay', { id: el.id, open: true });
  };
  ui.close = (el = stack[stack.length - 1]) => {
    if (!el) return;
    const i = stack.indexOf(el); if (i < 0) return; stack.splice(i, 1);
    el.classList.remove('is-open'); el.setAttribute('aria-hidden', 'true');
    if (!stack.length) document.documentElement.classList.remove('has-overlay');
    const back = el._returnTo; if (back && document.contains(back)) back.focus({ preventScroll: true });
    RP.bus.emit('overlay', { id: el.id, open: false });
  };
  ui.hasOverlay = () => stack.length > 0;
  document.addEventListener('click', (e) => {
    const ov = e.target.closest('.overlay');
    if (ov && (e.target === ov || e.target.closest('[data-close]'))) ui.close(ov);
  });
  document.addEventListener('keydown', (e) => {
    if (e.key !== 'Tab' || !stack.length) return;
    const top = stack[stack.length - 1], items = $$(FOCUSABLE, top).filter((n) => n.offsetParent !== null);
    if (!items.length) return;
    const first = items[0], last = items[items.length - 1];
    if (e.shiftKey && document.activeElement === first) { e.preventDefault(); last.focus(); }
    else if (!e.shiftKey && document.activeElement === last) { e.preventDefault(); first.focus(); }
    else if (!top.contains(document.activeElement)) { e.preventDefault(); first.focus(); }
  });

  /* ---------- Сегментные переключатели ---------- */
  ui.layoutSeg = (seg) => {
    const thumb = $('.seg__thumb', seg), act = $('.seg__btn.is-active', seg);
    if (!thumb || !act || !act.offsetWidth) return;
    thumb.style.width = act.offsetWidth + 'px'; thumb.style.transform = `translateX(${act.offsetLeft}px)`;
  };
  ui.layoutSegs = () => $$('.seg').forEach(ui.layoutSeg);
  ui.setSeg = (seg, attr, value) => {
    $$('.seg__btn', seg).forEach((b) => {
      const on = b.dataset[attr] === value; b.classList.toggle('is-active', on);
      b.setAttribute(b.getAttribute('role') === 'tab' ? 'aria-selected' : 'aria-pressed', on ? 'true' : 'false');
    });
    ui.layoutSeg(seg);
  };
  ui.initSeg = (seg, attr, cb) => {
    if (!seg) return;
    seg.addEventListener('click', (e) => {
      const b = e.target.closest('.seg__btn'); if (!b || !seg.contains(b) || b.classList.contains('is-active')) return;
      ui.setSeg(seg, attr, b.dataset[attr]); RP.audio.sfx('select'); cb && cb(b.dataset[attr], b);
    });
    if ('ResizeObserver' in window) new ResizeObserver(() => ui.layoutSeg(seg)).observe(seg);
    ui.setSeg(seg, attr, ($('.seg__btn.is-active', seg) || {}).dataset ? $('.seg__btn.is-active', seg).dataset[attr] : '');
  };

  /* ---------- Степперы «− 5 +» ---------- */
  document.addEventListener('click', (e) => {
    const b = e.target.closest('[data-step][data-target]'); if (!b) return;
    const input = document.getElementById(b.dataset.target); if (!input) return;
    const min = input.min !== '' ? +input.min : -Infinity, max = input.max !== '' ? +input.max : Infinity;
    input.value = RP.clamp((parseInt(input.value, 10) || 0) + Number(b.dataset.step), min, max);
    input.dispatchEvent(new Event('input', { bubbles: true })); input.dispatchEvent(new Event('change', { bubbles: true }));
    RP.audio.sfx('tick', Number(b.dataset.step) > 0 ? 2 : 0);
  });

  /* ---------- Боковое меню ---------- */
  const sidebar = $('#sidebar'), scrim = $('#scrim'), menuBtn = $('#menuBtn');
  const setMenu = (open) => {
    sidebar.classList.toggle('is-open', open); scrim.classList.toggle('is-open', open);
    menuBtn.setAttribute('aria-expanded', open ? 'true' : 'false');
  };
  menuBtn.addEventListener('click', () => setMenu(!sidebar.classList.contains('is-open')));
  scrim.addEventListener('click', () => setMenu(false));

  const navInd = $('#navInd');
  function moveInd() {
    const a = $('.nav__item.is-active');
    if (!a || !a.offsetHeight) { navInd.style.opacity = 0; return; }
    navInd.style.height = a.offsetHeight + 'px'; navInd.style.transform = `translateY(${a.offsetTop}px)`; navInd.style.opacity = 1;
  }
  window.addEventListener('resize', RP.rafThrottle(moveInd));
  if (document.fonts && document.fonts.ready) document.fonts.ready.then(() => { moveInd(); ui.layoutSegs(); });

  /* ---------- Маршрутизатор ---------- */
  let current = null, seq = 0;
  const routeFromHash = () => { let h = ''; try { h = decodeURIComponent(location.hash.slice(1)); } catch { /* ignore */ } h = h.split('?')[0].replace(/^\//, ''); return RP.ROUTES[h] ? h : 'home'; };
  ui.route = () => current;
  ui.go = (route) => { if (location.hash.slice(1) === route) navigate(route); else location.hash = route; };

  async function navigate(route, first = false) {
    if (route === current) return;
    const my = ++seq; current = route;
    const next = $('#page-' + route), active = $$('.page.is-active');
    if (!first && RP.motion() && active.length) {
      active.forEach((p) => p.classList.add('is-leaving'));
      await RP.sleep(200); if (my !== seq) return;
    }
    $$('.page').forEach((p) => p.classList.remove('is-active', 'is-leaving'));
    next.classList.add('is-active');
    window.scrollTo(0, 0);
    document.title = route === 'home' ? 'Random Patron — твоя маленькая случайность' : `${RP.ROUTES[route]} · Random Patron`;

    const crumb = $('#crumb'); crumb.textContent = RP.ROUTES[route];
    crumb.classList.remove('is-swap'); void crumb.offsetWidth; crumb.classList.add('is-swap');
    $$('.nav__item').forEach((a) => { const on = a.dataset.route === route; a.classList.toggle('is-active', on); on ? a.setAttribute('aria-current', 'page') : a.removeAttribute('aria-current'); });
    moveInd();
    const act = $('.nav__item.is-active'), sc = $('.sidebar__scroll');
    if (act && sc) { const r = act.getBoundingClientRect(), s = sc.getBoundingClientRect(); if (r.top < s.top || r.bottom > s.bottom) sc.scrollBy({ top: r.top - s.top - s.height / 2, behavior: 'auto' }); }
    setMenu(false);

    // появление блоков и шапки страницы
    RP.fx.prepareReveal(next);
    const head = $('.page__head', next);
    if (head && !first) RP.fx.animate(head, [{ opacity: 0, transform: 'translateY(14px)', filter: 'blur(4px)' }, { opacity: 1, transform: 'none', filter: 'none' }], { duration: 650, easing: 'cubic-bezier(.2,.8,.2,1)' });
    requestAnimationFrame(() => { ui.layoutSegs(); RP.fx.playReveal(next); });
    RP.bus.emit('page', { route, first });
  }
  window.addEventListener('hashchange', () => navigate(routeFromHash()));
  ui.startRouter = () => navigate(routeFromHash(), true);

  /* ---------- Основное действие страницы (Пробел / Enter) ---------- */
  document.addEventListener('keydown', (e) => {
    if (e.defaultPrevented || e.ctrlKey || e.metaKey || e.altKey) return;
    const t = e.target;

    // Esc — закрыть окно или меню
    if (e.key === 'Escape') {
      if (stack.length) { e.preventDefault(); ui.close(); }
      else if (sidebar.classList.contains('is-open')) setMenu(false);
      return;
    }
    // стрелки в просмотре картинок
    if (stack.length) {
      if ($('#lightbox').classList.contains('is-open')) {
        if (e.key === 'ArrowLeft') ui.lightboxStep(-1);
        if (e.key === 'ArrowRight') ui.lightboxStep(1);
      }
      return;
    }
    if (RP.isTyping(t) || e.repeat) return;

    const key = e.key.length === 1 ? e.key.toLowerCase() : e.key;
    if (key === 'd' || key === 'в') { ui.toggleMode(); return; }
    if (key === 'm' || key === 'ь') { ui.toggleMusic(); return; }
    if (key === 'h' || key === 'р') { ui.go('home'); return; }
    if (key === '/') { e.preventDefault(); openPalette(); return; }
    if (key === ' ' || key === 'Enter') {
      if (t.closest && t.closest('button, a, summary, [role="button"], label, select')) return;
      const fn = ui.primary[current];
      if (fn) { e.preventDefault(); fn(); }
    }
  });
  document.addEventListener('keydown', (e) => {
    if ((e.ctrlKey || e.metaKey) && (e.key === 'k' || e.key === 'K' || e.key === 'л')) { e.preventDefault(); const p = $('#paletteModal'); p.classList.contains('is-open') ? ui.close(p) : openPalette(); }
  });

  /* ---------- Тёмная тема: круговое раскрытие ---------- */
  ui.setMode = (mode, origin) => {
    if (mode === RP.settings.get('mode')) return;
    const apply = () => RP.settings.set({ mode });
    if (document.startViewTransition && RP.motion() && origin) {
      const { x, y } = origin, r = Math.hypot(Math.max(x, innerWidth - x), Math.max(y, innerHeight - y));
      const vt = document.startViewTransition(apply);
      vt.ready.then(() => document.documentElement.animate({ clipPath: [`circle(0px at ${x}px ${y}px)`, `circle(${r}px at ${x}px ${y}px)`] }, { duration: 720, easing: 'cubic-bezier(.2,.8,.2,1)', pseudoElement: '::view-transition-new(root)' })).catch(() => {});
    } else apply();
  };
  ui.toggleMode = (origin) => {
    const next = RP.settings.get('mode') === 'dark' ? 'light' : 'dark';
    if (!origin) { const b = $('#themeBtn').getBoundingClientRect(); origin = { x: b.left + b.width / 2, y: b.top + b.height / 2 }; }
    RP.audio.sfx('select'); ui.setMode(next, origin);
  };
  const themeBtn = $('#themeBtn');
  const syncThemeBtn = () => {
    const dark = RP.settings.get('mode') === 'dark';
    themeBtn.innerHTML = icon(dark ? 'sun' : 'moon'); themeBtn.setAttribute('aria-pressed', dark ? 'true' : 'false');
    const sw = $('#modeSwitch'); if (sw) sw.checked = dark;
  };
  themeBtn.addEventListener('click', (e) => { const r = themeBtn.getBoundingClientRect(); ui.toggleMode(e.detail === 0 ? null : { x: e.clientX || r.left + r.width / 2, y: e.clientY || r.top + r.height / 2 }); });
  RP.bus.on('mode', (m) => { syncThemeBtn(); if (m === 'dark' && ui.ready) RP.progress.bump('dark'); });

  /* ---------- Музыка ---------- */
  const player = $('#player'), musicBtn = $('#musicBtn'), musicStatus = $('#musicStatus'), homeMusic = $('#musicBtnHome');
  const waveBars = $$('#playerWave i');
  let waveRaf = 0, everPlayed = false;
  function wave() {
    if (!RP.audio.isMusicOn()) { waveRaf = 0; return; }
    const lv = RP.audio.level(waveBars.length);
    if (lv) waveBars.forEach((b, i) => { b.style.transform = `scaleY(${Math.max(0.18, Math.min(1, lv[i] * 2.4)).toFixed(3)})`; });
    waveRaf = requestAnimationFrame(wave);
  }
  ui.toggleMusic = async () => {
    const on = await RP.audio.toggleMusic();
    if (on && !everPlayed) { everPlayed = true; RP.progress.bump('music'); }
    ui.toast(on ? 'Играет «Весенний этюд»' : 'Мелодия выключена', { icon: on ? 'music' : 'pause', time: 1800 });
  };
  RP.bus.on('music', (on) => {
    player.classList.toggle('is-playing', on);
    musicBtn.setAttribute('aria-pressed', on ? 'true' : 'false');
    musicBtn.setAttribute('aria-label', on ? 'Выключить фоновую мелодию' : 'Включить фоновую мелодию');
    musicBtn.innerHTML = icon(on ? 'pause' : 'play');
    musicStatus.textContent = on ? 'Сейчас играет' : 'Мелодия выключена';
    if (homeMusic) homeMusic.innerHTML = on ? `${icon('pause')}Пауза` : `${icon('play')}Слушать`;
    if (on && !waveRaf) waveRaf = requestAnimationFrame(wave);
  });
  musicBtn.addEventListener('click', ui.toggleMusic);
  if (homeMusic) homeMusic.addEventListener('click', ui.toggleMusic);

  /* ---------- Быстрый поиск (Ctrl+K) ---------- */
  const pal = { input: $('#paletteInput'), list: $('#paletteList'), items: [], sel: 0 };
  const norm = (s) => String(s).toLowerCase().replace(/ё/g, 'е');
  const KEYWORDS = {
    home: 'главная домой старт', wheel: 'колесо фортуны выбор вращать', numbers: 'числа генератор диапазон рандом', dice: 'кубик кубики кости d20 d6 бросок',
    picker: 'выбор список команды разделить жребий', coin: 'монета монетка орел решка', cards: 'карты таро настроение послание', roulette: 'рулетка хлопушка конфетти русская игра',
    games: 'игры угадай число камень ножницы бумага шар предсказание', gallery: 'галерея картинки персонажи сайори юри моника нацуки', themes: 'темы оформление цвета палитра',
    achievements: 'достижения награды значки', history: 'история результаты журнал', about: 'о проекте помощь клавиши',
  };
  const SKIN_NAME = { sakura: 'Сакура', lavender: 'Лаванда', strawberry: 'Клубника', midnight: 'Полночь', mint: 'Мята', sunset: 'Закат' };
  const SKIN_DESC = { sakura: 'Нежно-розовая классика', lavender: 'Спокойный сиреневый', strawberry: 'Сочные ягодные тона', midnight: 'Глубокий фиолетовый', mint: 'Свежая зелень и небо', sunset: 'Тёплый персиковый' };
  ui.SKIN_NAME = SKIN_NAME; ui.SKIN_DESC = SKIN_DESC;
  const buildItems = () => {
    const tools = ['wheel', 'numbers', 'dice', 'picker', 'coin', 'cards', 'roulette', 'games'];
    const pages = ['home', 'gallery', 'themes', 'achievements', 'history', 'about'];
    const go = (r) => () => ui.go(r);
    return [
      ...tools.map((r) => ({ g: 'Инструменты', t: RP.ROUTES[r], i: ROUTE_ICON[r], k: KEYWORDS[r], run: go(r) })),
      ...pages.map((r) => ({ g: 'Страницы', t: RP.ROUTES[r], i: ROUTE_ICON[r], k: KEYWORDS[r], run: go(r) })),
      { g: 'Действия', t: 'Удиви меня', i: 'bolt', hint: 'случайный инструмент', k: 'сюрприз случайный', run: () => ui.surprise() },
      { g: 'Действия', t: RP.settings.get('mode') === 'dark' ? 'Включить светлую тему' : 'Включить тёмную тему', i: RP.settings.get('mode') === 'dark' ? 'sun' : 'moon', hint: 'D', k: 'тема режим ночь день темная светлая', run: () => ui.toggleMode() },
      { g: 'Действия', t: RP.audio.isMusicOn() ? 'Выключить музыку' : 'Включить музыку', i: 'music', hint: 'M', k: 'музыка мелодия звук', run: () => ui.toggleMusic() },
      { g: 'Действия', t: 'Открыть настройки', i: 'sliders', k: 'настройки анимации звук размер текста', run: () => ui.open('settingsModal') },
      ...RP.SKINS.map((s) => ({ g: 'Палитры', t: `Палитра «${SKIN_NAME[s]}»`, i: 'palette', hint: SKIN_DESC[s], k: 'тема цвет палитра ' + SKIN_NAME[s], run: () => ui.setSkin(s) })),
    ];
  };
  function renderPalette(query = '') {
    const q = norm(query).trim().split(/\s+/).filter(Boolean);
    pal.items = buildItems().filter((it) => { const hay = norm(`${it.t} ${it.k || ''} ${it.hint || ''}`); return q.every((w) => hay.includes(w)); });
    pal.sel = 0; let html = '', group = '';
    pal.items.forEach((it, n) => {
      if (it.g !== group) { group = it.g; html += `<div class="palette__group">${esc(group.toUpperCase())}</div>`; }
      html += `<button class="palette__item${n === 0 ? ' is-sel' : ''}" type="button" role="option" data-n="${n}">${icon(it.i)}<span>${esc(it.t)}</span>${it.hint ? `<small>${esc(it.hint)}</small>` : ''}</button>`;
    });
    pal.list.innerHTML = html || '<div class="palette__empty">Ничего не нашлось. Попробуй «колесо» или «кубики».</div>';
  }
  function selectPalette(n) {
    if (!pal.items.length) return;
    pal.sel = (n + pal.items.length) % pal.items.length;
    $$('.palette__item', pal.list).forEach((b, i) => b.classList.toggle('is-sel', i === pal.sel));
    const cur = $('.palette__item.is-sel', pal.list); cur && cur.scrollIntoView({ block: 'nearest' });
  }
  function runPalette(n) {
    const it = pal.items[n]; if (!it) return;
    ui.close($('#paletteModal')); setTimeout(() => it.run(), 120);
  }
  function openPalette() { pal.input.value = ''; renderPalette(); ui.open('paletteModal'); }
  $('#searchBtn').addEventListener('click', openPalette);
  pal.input.addEventListener('input', () => renderPalette(pal.input.value));
  pal.input.addEventListener('keydown', (e) => {
    if (e.key === 'ArrowDown') { e.preventDefault(); selectPalette(pal.sel + 1); }
    else if (e.key === 'ArrowUp') { e.preventDefault(); selectPalette(pal.sel - 1); }
    else if (e.key === 'Enter') { e.preventDefault(); runPalette(pal.sel); }
  });
  pal.list.addEventListener('click', (e) => { const b = e.target.closest('.palette__item'); if (b) runPalette(Number(b.dataset.n)); });
  pal.list.addEventListener('pointermove', (e) => { const b = e.target.closest('.palette__item'); if (b && Number(b.dataset.n) !== pal.sel) selectPalette(Number(b.dataset.n)); });
  ui.openPalette = openPalette;

  /* ---------- Просмотр изображений ---------- */
  const lb = { group: [], i: 0 };
  function lbShow() {
    const it = lb.group[lb.i], img = $('#lbImg');
    img.style.animation = 'none'; void img.offsetWidth; img.style.animation = '';
    img.src = it.dataset.src; img.alt = it.dataset.title || '';
    $('#lbTitle').textContent = it.dataset.title || ''; $('#lbSub').textContent = it.dataset.sub || '';
    const many = lb.group.length > 1; $('#lbPrev').hidden = !many; $('#lbNext').hidden = !many;
  }
  ui.lightboxStep = (d) => { if (lb.group.length < 2) return; lb.i = (lb.i + d + lb.group.length) % lb.group.length; RP.audio.sfx('flip'); lbShow(); };
  document.addEventListener('click', (e) => {
    const t = e.target.closest('[data-lightbox]'); if (!t) return;
    lb.group = $$(`[data-lightbox][data-group="${t.dataset.group}"]`); lb.i = Math.max(0, lb.group.indexOf(t));
    lbShow(); ui.open('lightbox');
  });
  $('#lbPrev').addEventListener('click', () => ui.lightboxStep(-1));
  $('#lbNext').addEventListener('click', () => ui.lightboxStep(1));
  $('#lbClose').addEventListener('click', () => ui.close($('#lightbox')));
  { let sx = 0; const fig = $('.lightbox__fig');
    fig.addEventListener('touchstart', (e) => { sx = e.touches[0].clientX; }, { passive: true });
    fig.addEventListener('touchend', (e) => { const dx = e.changedTouches[0].clientX - sx; if (Math.abs(dx) > 50) ui.lightboxStep(dx < 0 ? 1 : -1); }, { passive: true }); }

  /* ---------- Настройки ---------- */
  const syncSettings = () => {
    const s = RP.settings.all();
    $('#setMotion').checked = s.motion; $('#setParticles').checked = s.particles; $('#setTrail').checked = s.trail; $('#setSound').checked = s.sound;
    $('#setVolume').value = Math.round(s.volume * 100); $('#setVolumeVal').textContent = Math.round(s.volume * 100) + '%'; $('#setText').value = s.text;
    $('#setTrail').closest('.switch-card').style.display = RP.finePointer ? '' : 'none';
  };
  $('#settingsBtn').addEventListener('click', () => { syncSettings(); ui.open('settingsModal'); });
  $('#setMotion').addEventListener('change', (e) => RP.settings.set({ motion: e.target.checked }));
  $('#setParticles').addEventListener('change', (e) => RP.settings.set({ particles: e.target.checked }));
  $('#setTrail').addEventListener('change', (e) => RP.settings.set({ trail: e.target.checked }));
  $('#setSound').addEventListener('change', (e) => { RP.settings.set({ sound: e.target.checked }); RP.audio.sfx('win'); });
  $('#setVolume').addEventListener('input', (e) => { const v = Number(e.target.value) / 100; $('#setVolumeVal').textContent = e.target.value + '%'; RP.settings.set({ volume: v }); });
  $('#setVolume').addEventListener('change', () => RP.audio.sfx('select'));
  $('#setText').addEventListener('change', (e) => { RP.settings.set({ text: e.target.value }); requestAnimationFrame(() => { moveInd(); ui.layoutSegs(); }); });
  $('#setReset').addEventListener('click', function () {
    if (!this.dataset.sure) { this.dataset.sure = '1'; this.innerHTML = `${icon('trash')}Точно сбросить всё?`; setTimeout(() => { delete this.dataset.sure; this.innerHTML = `${icon('trash')}Сбросить данные`; }, 3500); return; }
    try { Object.keys(localStorage).filter((k) => /^(rp:|randomPatron)/.test(k)).forEach((k) => localStorage.removeItem(k)); } catch { /* ignore */ }
    ui.toast('Данные сброшены, перезагружаю…', { icon: 'refresh', time: 1500 });
    setTimeout(() => location.reload(), 700);
  });
  RP.bus.on('settings', () => { if ($('#settingsModal').classList.contains('is-open')) syncSettings(); });

  /* ---------- Палитра сайта ---------- */
  ui.setSkin = (skin) => { if (skin === RP.settings.get('skin')) return; RP.settings.set({ skin }); RP.audio.sfx('select'); if (ui.ready) RP.progress.bump('skin'); ui.toast(`Палитра «${SKIN_NAME[skin]}»`, { icon: 'palette', time: 1800 }); };
  RP.bus.on('skin', () => { $$('.skin').forEach((b) => { const on = b.dataset.skin === RP.settings.get('skin'); b.classList.toggle('is-active', on); b.setAttribute('aria-pressed', on ? 'true' : 'false'); }); });
  ui.initThemesPage = () => {
    const grid = $('#skinGrid'), cur = RP.settings.get('skin');
    grid.innerHTML = RP.SKINS.map((s, k) => `<button class="skin reveal${s === cur ? ' is-active' : ''}" type="button" data-skin="${s}" data-rv="1" data-tilt aria-pressed="${s === cur}" aria-label="Палитра ${SKIN_NAME[s]}">`
      + `<span class="skin__prev"><span class="mini-side"><i></i><i class="on"></i><i></i><i></i></span><span class="mini-main"><span class="mini-hero"><b></b><span></span><em></em></span><span class="mini-cards"><i></i><i></i><i></i></span></span><span class="wheel-dot"></span></span>`
      + `<span class="skin__meta"><div><b>${SKIN_NAME[s]}</b><small>${SKIN_DESC[s]}</small></div><span class="skin__check">${icon('check')}</span></span></button>`).join('');
    grid.addEventListener('click', (e) => { const b = e.target.closest('.skin'); if (b) ui.setSkin(b.dataset.skin); });
    const sw = $('#modeSwitch'); sw.checked = RP.settings.get('mode') === 'dark';
    sw.addEventListener('change', () => { const r = sw.getBoundingClientRect(); ui.setMode(sw.checked ? 'dark' : 'light', { x: r.left + r.width / 2, y: r.top + r.height / 2 }); });
  };

  /* ---------- Удиви меня ---------- */
  ui.surprise = () => {
    const routes = ['wheel', 'numbers', 'dice', 'picker', 'coin', 'cards', 'roulette', 'games'].filter((r) => r !== current);
    const r = RP.rand.pick(routes); RP.audio.sfx('whoosh'); RP.fx.rain(36);
    ui.toast(`Сюрприз: ${RP.ROUTES[r]}!`, { icon: 'bolt', time: 2000 }); ui.go(r);
  };

  /* ---------- Общие помощники для инструментов ---------- */
  /** Принудительно перезапустить CSS-анимацию на элементе */
  ui.restart = (el, cls) => { el.classList.remove(cls); void el.offsetWidth; el.classList.add(cls); };
  /** Результат в блоке .result: [main, sub, kicker] */
  ui.showResult = (el, { main, sub, kicker } = {}) => {
    if (kicker !== undefined) { const k = $('.result__kicker', el); k && (k.textContent = kicker); }
    if (main !== undefined) { const m = $('.result__main', el); m && (m.textContent = main); }
    if (sub !== undefined) { let s = $('.result__sub', el); if (!s && sub) { s = document.createElement('span'); s.className = 'result__sub'; el.appendChild(s); } s && (s.textContent = sub); }
    ui.restart(el, 'is-new');
  };
  /** Лента последних результатов (чипы) */
  ui.pushRecent = (el, text, max = 6) => {
    const c = document.createElement('span'); c.className = 'chip'; c.textContent = text; el.prepend(c);
    while (el.children.length > max) el.lastElementChild.remove();
  };
  /** Сохранение состояния инструмента */
  ui.saved = (key, fallback) => RP.store.get('rp:' + key, fallback);
  ui.save = (key, value) => RP.store.set('rp:' + key, value);
  /** Выключить/включить кнопки на время анимации */
  ui.lock = (buttons, on) => buttons.forEach((b) => { if (b) { b.disabled = on; b.setAttribute('aria-busy', on ? 'true' : 'false'); } });

  ui.init = () => {
    ui.initThemesPage(); syncThemeBtn(); syncSettings();
    ui.ready = true;
  };
})();
