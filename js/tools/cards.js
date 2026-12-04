/* ==========================================================================
   tools/cards.js — карты настроения: веер из пяти карт, переворот, послание
   ========================================================================== */
(() => {
  'use strict';
  const RP = window.RP, { $, $$, esc, icon } = RP, ui = RP.ui;
  const tools = (RP.tools = RP.tools || {});

  const CARDS = [
    { n: 'Солнечный день', i: 'sun', a: '#ffd58a', b: '#f08f5a', t: 'Сегодня всё получится легче, чем ты думаешь. Позволь себе улыбнуться без причины.' },
    { n: 'Тихий вечер', i: 'moon', a: '#b9a4f0', b: '#6f5bc0', t: 'Остановись на минуту. Чашка чая и тишина — тоже маленький подвиг.' },
    { n: 'Новая страница', i: 'scroll', a: '#9fd7c4', b: '#3f9c82', t: 'Начни с чистого листа. Первое слово не обязано быть идеальным.' },
    { n: 'Лепесток удачи', i: 'flower-f', a: '#f9bdd6', b: '#e8639f', t: 'Приятная неожиданность уже летит к тебе. Оставь окно открытым.' },
    { n: 'Смелый шаг', i: 'bolt', a: '#ffd27a', b: '#e9803f', t: 'То, чего ты опасаешься, окажется проще, чем кажется. Сделай первый шаг.' },
    { n: 'Тёплое сердце', i: 'heart-f', a: '#f7a3b8', b: '#d9477a', t: 'Скажи кому-нибудь доброе слово. Оно обязательно вернётся к тебе.' },
    { n: 'Звёздная ночь', i: 'star-f', a: '#8d9cf0', b: '#4a52b8', t: 'Загадай желание: звёзды сегодня слушают особенно внимательно.' },
    { n: 'Облачко покоя', i: 'cloud', a: '#a9d3f2', b: '#5a9cd6', t: 'Не всё нужно решать сегодня. Облака тоже никуда не торопятся.' },
    { n: 'Компас', i: 'compass', a: '#c3b2ee', b: '#8a6fd0', t: 'Прислушайся к себе: нужное направление ты уже знаешь.' },
    { n: 'Музыка дня', i: 'music', a: '#f5b5dd', b: '#b4529f', t: 'Включи любимую песню — настроение само подберёт мелодию.' },
    { n: 'Королева дня', i: 'crown', a: '#f8d98d', b: '#d89a35', t: 'Ты справляешься лучше, чем думаешь. Хоть раз за день похвали себя.' },
    { n: 'Маленький праздник', i: 'party', a: '#ffb8a1', b: '#e0607a', t: 'Найди повод для праздника прямо сегодня — хватит и вкусного печенья.' },
  ];
  const HAND = 5;

  tools.cards = {
    init() {
      const deck = $('#deck'), reading = $('#cardReading'), drawBtn = $('#drawCard'), resetBtn = $('#resetCard');
      let hand = [], drawn = -1, busy = false;
      const idle = () => { reading.innerHTML = '<h3>Карта пока не выбрана</h3><p>Нажми на любую карту или на кнопку ниже.</p>'; };

      function deal(animate = true) {
        hand = RP.rand.sample(CARDS, HAND); drawn = -1;
        deck.innerHTML = hand.map((c, i) => {
          const t = i - (HAND - 1) / 2;
          return `<div class="tcard${animate ? ' is-deal' : ''}" role="button" tabindex="0" aria-label="Карта рубашкой вверх, номер ${i + 1}" data-i="${i}" style="--k:${i};--bx:calc(var(--fan) * ${t});--by:${(t * t * 0.34).toFixed(2)}rem;--br:${(t * 7).toFixed(1)}deg">`
            + `<div class="tcard__in">${RP.art.cardBack()}<div class="tcard__front" style="--ca:${c.a};--cb:${c.b}"><span class="num">№ ${String(CARDS.indexOf(c) + 1).padStart(2, '0')}</span><span class="sym">${icon(c.i)}</span><b>${esc(c.n)}</b></div></div></div>`;
        }).join('');
        idle();
        if (animate) RP.audio.sfx('whoosh');
      }

      async function flip(i) {
        if (busy || drawn >= 0 || !hand[i]) return;
        busy = true; drawn = i;
        const els = $$('.tcard', deck), c = hand[i];
        els.forEach((el, k) => { if (k !== i) el.classList.add('is-away'); el.tabIndex = -1; });
        RP.host.say('cards', 'start'); RP.audio.sfx('flip');
        els[i].classList.add('is-flipped'); els[i].setAttribute('aria-label', `Карта «${c.n}»`);
        await RP.sleep(RP.motion() ? 750 : 0);
        reading.innerHTML = `<h3>${esc(c.n)}</h3><p></p>`;
        RP.fx.type($('p', reading), c.t, { speed: 20 });
        RP.audio.sfx('win'); RP.fx.confettiAt(els[i], { count: 55, power: 8 });
        RP.host.say('cards', 'win', { r: c.n });
        RP.log('cards', c.n, c.t.length > 46 ? c.t.slice(0, 45) + '…' : c.t);
        busy = false;
      }

      async function draw() {
        if (busy) return;
        if (drawn >= 0) { deal(true); busy = true; await RP.sleep(RP.motion() ? 1000 : 0); busy = false; }
        flip(RP.rand.int(0, HAND - 1));
      }

      deck.addEventListener('click', (e) => { const el = e.target.closest('.tcard'); if (el) flip(Number(el.dataset.i)); });
      deck.addEventListener('keydown', (e) => { const el = e.target.closest('.tcard'); if (el && (e.key === 'Enter' || e.key === ' ')) { e.preventDefault(); e.stopPropagation(); flip(Number(el.dataset.i)); } });
      drawBtn.addEventListener('click', draw);
      resetBtn.addEventListener('click', () => { if (!busy) deal(true); });
      ui.primary.cards = draw;
      deal(false);
      RP.bus.on('page', ({ route }) => { if (route === 'cards' && drawn < 0) { $$('.tcard', deck).forEach((el) => ui.restart(el, 'is-deal')); } });
    },
  };
})();
