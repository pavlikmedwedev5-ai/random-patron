/* ==========================================================================
   progress.js — история, статистика и достижения
   Ключи localStorage совместимы с прежней версией сайта.
   ========================================================================== */
(() => {
  'use strict';
  const RP = window.RP, { $, $$, esc, icon } = RP;
  const KEY = { history: 'randomPatronHistory', metrics: 'randomPatronMetrics', unlocks: 'randomPatronUnlocks' };
  const LEGACY = {
    'Колесо фортуны': 'wheel', 'Генератор чисел': 'numbers', 'Кубики': 'dice', 'Случайный выбор': 'picker', 'Монетка': 'coin',
    'Карта настроения': 'cards', 'Угадай число': 'guess', 'Камень, ножницы, бумага': 'rps', 'Предсказание дня': 'fortune',
  };
  const typeId = (t) => LEGACY[t] || t;

  let history = (RP.store.get(KEY.history, []) || []).filter((h) => h && h.time).map((h) => ({ ...h, type: typeId(h.type), result: String(h.result ?? ''), detail: h.detail || '' })).slice(0, 100);
  let metrics = RP.store.get(KEY.metrics, null);
  if (!metrics || typeof metrics !== 'object') metrics = { total: history.length, byType: {} };
  metrics.byType = Object.entries(metrics.byType || {}).reduce((acc, [k, v]) => { acc[typeId(k)] = (acc[typeId(k)] || 0) + (Number(v) || 0); return acc; }, {});
  metrics.extra = metrics.extra || {};
  metrics.total = Number.isFinite(metrics.total) ? metrics.total : history.length;
  const unlocked = RP.store.get(KEY.unlocks, {}) || {};
  let filter = 'all';
  const save = () => { RP.store.set(KEY.history, history); RP.store.set(KEY.metrics, metrics); RP.store.set(KEY.unlocks, unlocked); };

  const byTypes = (...ids) => ids.reduce((n, id) => n + (metrics.byType[id] || 0), 0);
  const ACH = [
    { id: 'first', icon: 'flower-f', title: 'Первый шаг', text: 'Сделай свой первый случайный выбор.', goal: 1, val: () => metrics.total },
    { id: 'wheel', icon: 'wheel', title: 'Мастер колеса', text: 'Запусти колесо фортуны пять раз.', goal: 5, val: () => byTypes('wheel') },
    { id: 'numbers', icon: 'hash', title: 'Повелитель чисел', text: 'Сгенерируй пять наборов чисел.', goal: 5, val: () => byTypes('numbers') },
    { id: 'dice', icon: 'dice', title: 'Кубическая удача', text: 'Брось кубики пять раз.', goal: 5, val: () => byTypes('dice') },
    { id: 'picker', icon: 'shuffle', title: 'Решение найдено', text: 'Доверь списку пять непростых выборов.', goal: 5, val: () => byTypes('picker') },
    { id: 'coin', icon: 'coin', title: 'Орёл или решка', text: 'Подбрось монетку десять раз.', goal: 10, val: () => byTypes('coin') },
    { id: 'cards', icon: 'cards', title: 'Коллекционер посланий', text: 'Вытяни три карты настроения.', goal: 3, val: () => byTypes('cards') },
    { id: 'roulette', icon: 'party', title: 'Любитель хлопушек', text: 'Доиграй до хлопушки три раза в рулетке.', goal: 3, val: () => byTypes('roulette') },
    { id: 'games', icon: 'gamepad', title: 'Любитель игр', text: 'Сыграй три раунда в мини-игры.', goal: 3, val: () => byTypes('guess', 'rps', 'ball8', 'fortune') },
    { id: 'designer', icon: 'palette', title: 'Дизайнер клуба', text: 'Смени тему оформления.', goal: 1, val: () => metrics.extra.skin || 0 },
    { id: 'owl', icon: 'moon', title: 'Ночная сова', text: 'Включи тёмный режим.', goal: 1, val: () => metrics.extra.dark || 0 },
    { id: 'melody', icon: 'music', title: 'Меломан', text: 'Включи фоновую мелодию.', goal: 1, val: () => metrics.extra.music || 0 },
    { id: 'regular', icon: 'heart', title: 'Свой человек', text: 'Сделай 25 действий в Random Patron.', goal: 25, val: () => metrics.total },
    { id: 'legend', icon: 'crown', title: 'Легенда клуба', text: 'Сделай 50 случайных действий.', goal: 50, val: () => metrics.total },
  ];

  function checkAchievements(announce) {
    ACH.forEach((a) => {
      if (!unlocked[a.id] && a.val() >= a.goal) {
        unlocked[a.id] = new Date().toISOString();
        if (announce) {
          RP.ui.toast(`Достижение: «${a.title}»`, { type: 'award', icon: a.icon, time: 4200 });
          RP.audio.sfx('unlock'); RP.fx.rain(60);
        }
      }
    });
    save();
  }

  /** Записать действие в историю: log('wheel', 'Пицца', '5 вариантов') */
  function log(type, result, detail = '') {
    history.unshift({ id: Date.now() + Math.random(), type, result: String(result), detail, time: new Date().toISOString() });
    history = history.slice(0, 100);
    metrics.total += 1; metrics.byType[type] = (metrics.byType[type] || 0) + 1;
    checkAchievements(true); save();
    RP.bus.emit('history', { type });
    renderHistory(); renderAchievements();
  }
  /** Счётчик «побочных» событий (смена темы, музыка…) */
  function bump(key) { metrics.extra[key] = (metrics.extra[key] || 0) + 1; checkAchievements(true); renderAchievements(); }

  /* ---------- Отрисовка: достижения ---------- */
  function renderAchievements(fresh) {
    const grid = $('#achGrid'); if (!grid) return;
    const done = ACH.filter((a) => unlocked[a.id]).length, pct = Math.round((done / ACH.length) * 100);
    grid.innerHTML = ACH.map((a, k) => {
      const v = Math.min(a.val(), a.goal), ok = !!unlocked[a.id];
      return `<article class="panel ach ${ok ? 'is-done' : 'is-locked'}" style="--k:${k}"><div class="ach__badge">${icon(a.icon)}</div><h3>${esc(a.title)}</h3><p>${esc(a.text)}</p>`
        + `<div class="ach__bar"><i style="--p:${(v / a.goal) * 100}%"></i></div><small>${ok ? `ОТКРЫТО · ${new Date(unlocked[a.id]).toLocaleDateString('ru-RU', { day: 'numeric', month: 'short' })}` : `${v} / ${a.goal}`}</small></article>`;
    }).join('');
    $('#achUnlocked').textContent = done; $('#achTotal').textContent = ACH.length;
    RP.fx.countTo($('#achPct'), pct, { format: (n) => `${n}%` });
    $('#achFg').style.strokeDashoffset = 327 - (327 * pct) / 100;
  }

  /* ---------- Отрисовка: история и статистика ---------- */
  function renderHistory() {
    const list = $('#histList'); if (!list) return;
    const types = Object.keys(metrics.byType).filter((t) => metrics.byType[t] > 0 && RP.TOOLS[t]);
    $('#histFilters').innerHTML = ['all', ...types].map((t) => `<button class="chip ${filter === t ? 'is-active' : ''}" type="button" data-filter="${t}" aria-pressed="${filter === t}">${t === 'all' ? 'Все' : esc(RP.TOOLS[t].label)}</button>`).join('');
    const rows = history.filter((h) => filter === 'all' || h.type === filter);
    if (!rows.length) { list.innerHTML = `<div class="empty">${icon('scroll')}<b>${history.length ? 'Тут пока пусто' : 'История пока пуста'}</b><span>${history.length ? 'Для этого инструмента нет записей.' : 'Попробуй любой инструмент — и результат появится здесь.'}</span></div>`; }
    else {
      let day = '', k = 0, out = '';
      rows.forEach((h) => {
        const label = RP.dayLabel(h.time); if (label !== day) { day = label; out += `<div class="hist-day">${esc(label)}</div>`; }
        const info = RP.TOOLS[h.type] || { label: h.type, icon: 'spark' };
        out += `<div class="hist-item" style="--k:${Math.min(k++, 14)}"><span class="hist-ico">${icon(info.icon)}</span><div class="hist-main"><b>${esc(h.result)}</b><small>${esc(info.label)}${h.detail ? ' · ' + esc(h.detail) : ''}</small></div><span class="hist-time">${RP.fmtTime(h.time)}</span></div>`;
      });
      list.innerHTML = out;
    }
    const max = Math.max(1, ...types.map((t) => metrics.byType[t]));
    const bars = types.sort((a, b) => metrics.byType[b] - metrics.byType[a]).slice(0, 7);
    $('#histBars').innerHTML = bars.length ? bars.map((t, k) => `<div class="bar"><span>${esc(RP.TOOLS[t].label)}</span><div class="bar__track"><i style="--k:${k};--w:${(metrics.byType[t] / max) * 100}%"></i></div><b>${metrics.byType[t]}</b></div>`).join('') : '<p class="hint">Статистика появится после первых бросков.</p>';
    RP.fx.countTo($('#histTotal'), metrics.total);
  }

  function renderHomeStats() {
    const total = $('#statTotal'); if (!total) return;
    RP.fx.countTo(total, metrics.total);
    const top = Object.entries(metrics.byType).filter(([t, v]) => v > 0 && RP.TOOLS[t]).sort((a, b) => b[1] - a[1]);
    $('#statFav').innerHTML = top.length ? `${icon('spark-f')}Любимое: <b>${esc(RP.TOOLS[top[0][0]].label)}</b>` : `${icon('spark-f')}Любимое: пока не выбрано`;
    const peak = top.length ? top[0][1] : 1;
    const bars = (top.length ? top.slice(0, 7) : [['a', 0], ['b', 0], ['c', 0], ['d', 0], ['e', 0]]).map(([, v], k) => `<i style="--k:${k};--h:${top.length ? Math.max(14, (v / peak) * 100) : 14}%"></i>`).join('');
    $('#statBars').innerHTML = bars;
  }

  RP.progress = { log, bump, checkAchievements, renderAll() { renderHistory(); renderAchievements(); renderHomeStats(); }, total: () => metrics.total };
  RP.log = log;
  RP.bus.on('history', renderHomeStats);
  RP.bus.on('page', ({ route }) => { if (route === 'history') renderHistory(); if (route === 'achievements') { renderAchievements(); } if (route === 'home') renderHomeStats(); });

  document.addEventListener('click', (e) => {
    const chip = e.target.closest('[data-filter]');
    if (chip) { filter = chip.dataset.filter; renderHistory(); }
  });
  RP.progress.init = () => {
    $('#histClear').addEventListener('click', function () {
      if (!this.dataset.sure) { this.dataset.sure = '1'; this.innerHTML = `${icon('trash')}Точно очистить?`; setTimeout(() => { delete this.dataset.sure; this.innerHTML = `${icon('trash')}Очистить историю`; }, 3000); return; }
      history = []; delete this.dataset.sure; this.innerHTML = `${icon('trash')}Очистить историю`; save(); renderHistory();
      RP.ui.toast('История очищена', { icon: 'trash' });
    });
    RP.progress.wipe = () => { history = []; metrics = { total: 0, byType: {}, extra: {} }; Object.keys(unlocked).forEach((k) => delete unlocked[k]); save(); RP.progress.renderAll(); };
    checkAchievements(false); RP.progress.renderAll();
  };
})();
