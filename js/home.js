/* ==========================================================================
   home.js — главная страница: герой, сцены, цитата дня, удача дня, дата
   ========================================================================== */
(() => {
  'use strict';
  const RP = window.RP, { $, $$ } = RP, ui = RP.ui;

  const QUOTES = [
    'Иногда лучший план — довериться случаю.',
    'Даже маленькая случайность может стать началом большой истории.',
    'Не знаешь, что выбрать? Значит, любой вариант уже неплох.',
    'Хороший день начинается с чашки чая и открытой книги.',
    'Случайность — это просто судьба, которая пока не представилась.',
    'Сегодня подойдёт любое решение, принятое с улыбкой.',
    'Каждое «а вдруг?» стоит хотя бы одной попытки.',
    'Лучшие истории рождаются там, где никто ничего не планировал.',
    'Лепестки падают случайно, а выглядит всё равно красиво.',
    'Выбирай не лучшее, а то, что порадует тебя прямо сейчас.',
    'Маленькие чудеса любят прятаться в обычных днях.',
    'Если сомневаешься — подбрось монетку и послушай своё сердце, пока она в воздухе.',
    'Весна начинается с одного тёплого дня. Ты уже его нашёл.',
    'Всё, что нужно для хорошего вечера — книга, плед и немного удачи.',
  ];
  const SIDE_NOTES = [
    '«Даже маленькая случайность может стать началом большой истории»',
    '«Сегодня хороший день, чтобы довериться судьбе»',
    '«Если не можешь выбрать — крути колесо»',
    '«Литературный клуб открыт для всех мечтателей»',
  ];
  const LUCK_COLORS = [['розовый', '#f06fa6'], ['сиреневый', '#a78bda'], ['мятный', '#5fc4a3'], ['персиковый', '#f59a72'], ['голубой', '#78aee6'], ['золотой', '#e8b04e'], ['коралловый', '#ef7f7a'], ['лавандовый', '#b9a4f0']];
  const LUCK_TIPS = [
    'Отличный день для новых начинаний.', 'Доверься первой мысли — она обычно верная.', 'Удача любит тех, кто улыбается.', 'Сегодня стоит попробовать что-то необычное.',
    'Хороший момент, чтобы написать старому другу.', 'Небольшая прогулка принесёт приятный сюрприз.', 'Не торопись: лучшее решение уже рядом.', 'Загадай желание — и крути колесо!',
  ];
  const today = () => { const d = new Date(); return `${d.getFullYear()}-${d.getMonth() + 1}-${d.getDate()}`; };

  /* ---------- Заголовок по буквам ---------- */
  function splitTitle() {
    const w = $('.w1[data-split]'); if (!w || w.dataset.done) return;
    w.dataset.done = '1'; const text = w.textContent; w.setAttribute('aria-label', text); w.textContent = '';
    [...text].forEach((ch, i) => { const s = document.createElement('span'); s.textContent = ch; s.style.setProperty('--i', i); s.setAttribute('aria-hidden', 'true'); w.appendChild(s); });
  }

  /* ---------- Звёзды ---------- */
  function stars() {
    const box = $('#skyStars'); if (!box || box.children.length) return;
    let html = '';
    for (let i = 0; i < 46; i++) html += `<i style="--x:${(Math.random() * 100).toFixed(1)}%;--y:${(Math.random() * 78).toFixed(1)}%;--s:${(2 + Math.random() * 3.2).toFixed(1)}px;--d:${(2 + Math.random() * 3).toFixed(1)}s;--dl:${(-Math.random() * 5).toFixed(1)}s"></i>`;
    box.innerHTML = html;
  }

  /* ---------- Сцена комнаты: день / закат / ночь ---------- */
  let autoMode = false;
  function initScene() {
    const hero = $('#hero'), seg = $('#sceneSeg'); if (!hero || !seg) return;
    const apply = (scene) => { hero.dataset.scene = scene; ui.setSeg(seg, 'scene', scene); };
    apply(RP.settings.get('scene') || 'day');
    ui.initSeg(seg, 'scene', (scene) => {
      apply(scene); RP.settings.set({ scene });
      const r = seg.getBoundingClientRect(), origin = { x: r.left + r.width / 2, y: r.top + r.height / 2 };
      if (scene === 'night' && RP.settings.get('mode') === 'light') { RP.settings.set({ modeBeforeMidnight: 'light' }); autoMode = true; ui.setMode('dark', origin); }
      else if (scene !== 'night' && RP.settings.get('modeBeforeMidnight')) { const back = RP.settings.get('modeBeforeMidnight'); RP.settings.set({ modeBeforeMidnight: null }); autoMode = true; ui.setMode(back, origin); }
    });
    // ручное переключение темы отменяет «автоматику»
    RP.bus.on('mode', () => { if (autoMode) autoMode = false; else if (RP.settings.get('modeBeforeMidnight')) RP.settings.set({ modeBeforeMidnight: null }); });
    RP.fx.bindParallax(hero);
    RP.fx.sparkField($('.hero__deco', hero), 12);
  }

  /* ---------- Дата и приветствие ---------- */
  function initDate() {
    const el = $('#todayDate'); if (!el) return;
    const d = new Date(), h = d.getHours();
    const hello = h < 5 ? 'Доброй ночи' : h < 12 ? 'Доброе утро' : h < 18 ? 'Добрый день' : 'Добрый вечер';
    let date = d.toLocaleDateString('ru-RU', { weekday: 'long', day: 'numeric', month: 'long' });
    date = date.charAt(0).toUpperCase() + date.slice(1);
    el.textContent = `${hello} · ${date}`;
  }

  /* ---------- Цитата ---------- */
  function initQuote() {
    const text = $('#quoteText'); if (!text) return;
    const daily = QUOTES[Math.floor(RP.seeded('quote-' + today())() * QUOTES.length)];
    text.textContent = daily; let shown = daily;
    $('#quoteNew').addEventListener('click', (e) => {
      let q; do { q = RP.rand.pick(QUOTES); } while (q === shown); shown = q;
      RP.audio.sfx('flip'); RP.fx.type(text, q, { speed: 16 });
      const ic = e.currentTarget.querySelector('.i'); ic && RP.fx.animate(ic, [{ transform: 'rotate(0)' }, { transform: 'rotate(360deg)' }], { duration: 600, easing: 'cubic-bezier(.2,.8,.2,1)' });
    });
    $('#quoteCopy').addEventListener('click', async () => { const ok = await RP.copy(`«${shown}» — Random Patron`); ui.toast(ok ? 'Цитата скопирована' : 'Не удалось скопировать', { icon: ok ? 'copy' : 'x', type: ok ? '' : 'bad', time: 1800 }); });
  }

  /* ---------- Удача дня ---------- */
  let luck = null;
  function initLuck() {
    const rnd = RP.seeded('luck-' + today());
    luck = { pct: 38 + Math.floor(rnd() * 62), num: 1 + Math.floor(rnd() * 99), color: LUCK_COLORS[Math.floor(rnd() * LUCK_COLORS.length)], tip: LUCK_TIPS[Math.floor(rnd() * LUCK_TIPS.length)] };
    $('#luckNum').textContent = luck.num; $('#luckTip').textContent = luck.tip;
    $('#luckColor').style.background = luck.color[1]; $('#luckColorName').textContent = luck.color[0];
    playLuck(true);
  }
  function playLuck(initial) {
    const fg = $('#luckFg'), val = $('#luckVal'); if (!fg || !luck) return;
    fg.style.transition = 'none'; fg.style.strokeDashoffset = 289; val.dataset.v = 0; val.textContent = '0%'; void fg.getBoundingClientRect();
    setTimeout(() => { fg.style.transition = ''; fg.style.strokeDashoffset = 289 - (289 * luck.pct) / 100; RP.fx.countTo(val, luck.pct, { duration: 1400, format: (n) => n + '%' }); }, initial ? 700 : 450);
  }

  /* ---------- Подпись в боковом меню ---------- */
  function initSideNote() {
    const el = $('#sbNote'); if (!el) return; let i = 0;
    setInterval(() => {
      if (document.hidden || !RP.motion()) return;
      i = (i + 1) % SIDE_NOTES.length;
      RP.fx.animate(el, [{ opacity: 1 }, { opacity: 0 }], { duration: 400 }).finished.then(() => { el.textContent = SIDE_NOTES[i]; RP.fx.animate(el, [{ opacity: 0 }, { opacity: 1 }], { duration: 500 }); });
    }, 22000);
  }

  RP.home = {
    init() {
      splitTitle(); stars(); RP.art.fillMini(); initScene(); initDate(); initQuote(); initLuck(); initSideNote();
      $('#surpriseBtn').addEventListener('click', ui.surprise);
      RP.bus.on('page', ({ route, first }) => { if (route === 'home' && !first) playLuck(); });
    },
  };
})();
