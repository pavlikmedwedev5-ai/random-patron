/* ==========================================================================
   tools/games.js — мини-игры: угадай число, камень-ножницы-бумага,
   магический шар и предсказание дня
   ========================================================================== */
(() => {
  'use strict';
  const RP = window.RP, { $, $$, icon } = RP, ui = RP.ui;
  const tools = (RP.tools = RP.tools || {});

  const BALL = [
    'Бесспорно', 'Предрешено', 'Никаких сомнений', 'Определённо да', 'Можешь быть уверен', 'Мне кажется — да', 'Вероятнее всего', 'Хорошие перспективы', 'Знаки говорят — да', 'Да',
    'Пока не ясно, попробуй снова', 'Спроси позже', 'Лучше не рассказывать', 'Сейчас нельзя предсказать', 'Сконцентрируйся и спроси опять',
    'Даже не думай', 'Мой ответ — нет', 'По моим данным — нет', 'Перспективы не очень', 'Весьма сомнительно',
  ];
  const FORTUNES = [
    'Сегодня может случиться что-то хорошее.', 'Улыбка, подаренная утром, вернётся к тебе вечером.', 'Скоро придёт приятная новость от давнего друга.',
    'Любимая песня зазвучит именно тогда, когда она нужна.', 'Маленький шаг сегодня — большой прыжок завтра.', 'Чашка чая сегодня окажется особенно вкусной.',
    'Неожиданная идея придёт, когда ты перестанешь её искать.', 'Кто-то обязательно подумает о тебе тепло.', 'Не бойся начать — первое слово всегда самое трудное.',
    'Ты окажешься в нужном месте в нужное время.', 'Случайная встреча подарит хорошее настроение.', 'Сегодня стоит довериться интуиции.',
    'Закат этого вечера будет необыкновенным.', 'Книга, которую ты откроешь, окажется той самой.', 'Хорошие вещи любят приходить без приглашения.',
  ];
  const HANDS = { rock: '✊', scissors: '✌️', paper: '✋' };
  const BEATS = { rock: 'scissors', scissors: 'paper', paper: 'rock' };
  const LABEL = { rock: 'камень', scissors: 'ножницы', paper: 'бумага' };

  tools.games = {
    init() {
      /* ============ Угадай число ============ */
      {
        const hearts = $('#guessHearts'), heat = $('#guessHeat'), form = $('#guessForm'), input = $('#guessInput'), msg = $('#guessMsg'), btn = $('#guessBtn');
        const TRIES = 5, MAX = 20; let secret, left, over, last;
        const say = (text, cls = '') => { msg.textContent = text; msg.className = 'game__msg ' + cls; ui.restart(msg, 'is-new'); };
        const paint = () => { hearts.innerHTML = Array.from({ length: TRIES }, (_, i) => icon('heart-f', i >= left ? 'is-lost' : '')).join(''); };
        function reset() {
          secret = RP.rand.int(1, MAX); left = TRIES; over = false; last = null;
          heat.style.setProperty('--p', '0%'); input.value = ''; input.disabled = false; btn.disabled = false; paint();
          say(`У тебя ${TRIES} попыток. Поехали!`); RP.audio.sfx('click');
        }
        form.addEventListener('submit', (e) => {
          e.preventDefault(); if (over) return;
          const g = parseInt(input.value, 10);
          if (!Number.isInteger(g) || g < 1 || g > MAX) { say(`Введи целое число от 1 до ${MAX}`, 'is-lose'); RP.audio.sfx('bad'); ui.restart(input, 'shake-once'); return; }
          left -= 1; heat.style.setProperty('--p', Math.max(4, 100 - (Math.abs(g - secret) / (MAX - 1)) * 100) + '%');
          paint(); input.select();
          if (g === secret) {
            over = true; input.disabled = true; btn.disabled = true; heat.style.setProperty('--p', '100%');
            say(`Угадал! Это было ${secret} — с ${TRIES - left}-й попытки.`, 'is-win');
            RP.audio.sfx('win'); RP.fx.confettiAt(msg, { count: 80 }); RP.host.say('games', 'win');
            RP.log('guess', `Угадано: ${secret}`, `попыток: ${TRIES - left}`);
          } else if (left <= 0) {
            over = true; input.disabled = true; btn.disabled = true;
            say(`Попытки закончились. Я загадал ${secret}.`, 'is-lose'); RP.audio.sfx('bad'); RP.host.say('games', 'lose');
            RP.log('guess', `Не угадано (было ${secret})`, `${TRIES} попыток`);
          } else {
            const near = Math.abs(g - secret) <= 2;
            say(`${g < secret ? 'Больше' : 'Меньше'}! ${near ? 'Очень горячо! ' : ''}Осталось попыток: ${left}.`); RP.audio.sfx('tick', near ? 6 : 1);
          }
          last = g;
        });
        $('#guessNew').addEventListener('click', reset);
        reset();
      }

      /* ============ Камень, ножницы, бумага ============ */
      {
        const you = $('#rpsYou'), cpu = $('#rpsCpu'), msg = $('#rpsMsg'), buttons = $$('[data-rps]');
        const score = Object.assign({ w: 0, d: 0, l: 0 }, ui.saved('rps', null) || {}); let busy = false;
        const paint = () => { $('#rpsWin').textContent = score.w; $('#rpsDraw').textContent = score.d; $('#rpsLose').textContent = score.l; };
        paint();
        async function play(choice) {
          if (busy) return; busy = true; ui.lock(buttons, true);
          const mine = choice, theirs = RP.rand.pick(Object.keys(HANDS));
          [you, cpu].forEach((h) => { h.classList.remove('is-win', 'is-lose'); h.textContent = '✊'; ui.restart(h, 'is-shaking'); });
          msg.textContent = 'Раз… два… три!'; RP.audio.sfx('shake');
          await RP.sleep(RP.motion() ? 1100 : 0);
          you.classList.remove('is-shaking'); cpu.classList.remove('is-shaking');
          you.textContent = HANDS[mine]; cpu.textContent = HANDS[theirs];
          let outcome;
          if (mine === theirs) { outcome = 'draw'; score.d += 1; msg.textContent = `Ничья: у обоих ${LABEL[mine]}.`; }
          else if (BEATS[mine] === theirs) { outcome = 'win'; score.w += 1; you.classList.add('is-win'); cpu.classList.add('is-lose'); msg.textContent = `Победа! ${LABEL[mine][0].toUpperCase() + LABEL[mine].slice(1)} бьёт ${theirs === 'rock' ? 'камень' : theirs === 'scissors' ? 'ножницы' : 'бумагу'}.`; RP.audio.sfx('win'); RP.fx.confettiAt(you, { count: 50 }); RP.host.say('games', 'win'); }
          else { outcome = 'lose'; score.l += 1; cpu.classList.add('is-win'); you.classList.add('is-lose'); msg.textContent = `Я выиграла: ${LABEL[theirs]} против ${LABEL[mine]}.`; RP.audio.sfx('bad'); RP.host.say('games', 'lose'); }
          if (outcome === 'draw') RP.audio.sfx('click');
          ui.save('rps', score); paint();
          RP.log('rps', outcome === 'win' ? 'Победа' : outcome === 'lose' ? 'Поражение' : 'Ничья', `${LABEL[mine]} — ${LABEL[theirs]}`);
          busy = false; ui.lock(buttons, false);
        }
        buttons.forEach((b) => b.addEventListener('click', () => play(b.dataset.rps)));
      }

      /* ============ Магический шар ============ */
      {
        const ball = $('#ball8'), eight = $('#ball8Eight'), ans = $('#ball8Ans'), q = $('#ball8Q'), ask = $('#ball8Ask'); let busy = false, lastA = '';
        async function shake() {
          if (busy) return;
          const question = q.value.trim();
          if (!question) { ui.toast('Сначала задай вопрос шару', { type: 'bad', icon: 'info' }); RP.audio.sfx('bad'); ui.restart(q, 'shake-once'); q.focus(); return; }
          busy = true; ui.lock([ask], true);
          ans.classList.remove('is-on'); eight.classList.remove('is-off'); ui.restart(ball, 'is-shaking'); RP.audio.sfx('shake'); RP.host.say('games', 'ball');
          await RP.sleep(RP.motion() ? 900 : 0);
          let a; do { a = RP.rand.pick(BALL); } while (a === lastA); lastA = a;
          eight.classList.add('is-off'); ans.textContent = a; ans.classList.add('is-on');
          RP.audio.sfx('win');
          RP.log('ball8', a, question.length > 50 ? question.slice(0, 49) + '…' : question);
          busy = false; ui.lock([ask], false);
        }
        ask.addEventListener('click', shake);
        ball.addEventListener('click', shake);
        ball.addEventListener('keydown', (e) => { if (e.key === 'Enter' || e.key === ' ') { e.preventDefault(); shake(); } });
        q.addEventListener('keydown', (e) => { if (e.key === 'Enter') { e.preventDefault(); shake(); } });
      }

      /* ============ Предсказание дня ============ */
      {
        const slip = $('#fortuneSlip'), btn = $('#fortuneBtn'); let lastF = slip.textContent;
        btn.addEventListener('click', () => {
          let f; do { f = RP.rand.pick(FORTUNES); } while (`«${f}»` === lastF);
          lastF = `«${f}»`; slip.textContent = lastF; ui.restart(slip, 'is-open');
          RP.audio.sfx('flip'); RP.fx.sparkBurst(btn.getBoundingClientRect().left + 40, btn.getBoundingClientRect().top + 10, 8);
          RP.log('fortune', f.length > 60 ? f.slice(0, 59) + '…' : f, 'предсказание');
        });
      }

      ui.primary.games = () => { const open = $('#fortuneBtn'); open && open.click(); };
    },
  };
})();
