/* ==========================================================================
   tools/roulette.js — «Русская рулетка» в безопасной версии: барабан на
   шесть ячеек, в одной — хлопушка с конфетти. Играют по очереди.
   ========================================================================== */
(() => {
  'use strict';
  const RP = window.RP, { $, $$, esc, icon } = RP, ui = RP.ui;
  const tools = (RP.tools = RP.tools || {});
  const FORFEITS = [
    'Спой строчку любимой песни', 'Расскажи смешной случай из жизни', 'Сделай комплимент соседу слева', 'Изобрази любимое животное', 'Сделай 10 приседаний',
    'Придумай тост за клуб', 'Прочитай стихотворение с выражением', 'Покажи свой лучший танец', 'Расскажи, что порадовало сегодня', 'Нарисуй котика с закрытыми глазами',
    'Скажи скороговорку без ошибок', 'Выбери, что смотреть вечером',
  ];
  const MAX_PLAYERS = 8;

  tools.roulette = {
    init() {
      const scene = $('#drumScene'), drum = $('#drum'), dots = $('#chambers'), odds = $('#odds'), res = $('#rResult'), forfeitEl = $('#rForfeit');
      const popBtn = $('#popBtn'), spinBtn = $('#spinDrum'), resetBtn = $('#rReset'), form = $('#rForm'), nameIn = $('#rName'), playersEl = $('#rPlayers'), hint = $('#rHint');
      const respinEl = $('#rRespin'), forfeitsEl = $('#rForfeits');
      const saved = ui.saved('roulette', null) || {};
      let players = Array.isArray(saved.players) ? saved.players.slice(0, MAX_PLAYERS) : [];
      respinEl.checked = !!saved.respin; forfeitsEl.checked = saved.forfeits !== false;
      drum.innerHTML = RP.art.drum(true);
      dots.innerHTML = '<i></i>'.repeat(6);
      const holes = $$('.chamber .hole', drum), dotEls = $$('i', dots);
      let bullet = 0, pos = 0, used = [], over = false, moves = 0, rot = 0, busy = false, turn = 0, out = -1;
      const persist = () => ui.save('roulette', { players, respin: respinEl.checked, forfeits: forfeitsEl.checked });
      [respinEl, forfeitsEl].forEach((el) => el.addEventListener('change', () => { persist(); paint(); }));

      const remaining = () => used.filter((u) => !u).length;
      function rotateTo(p, spins = 0) {
        const target = (((-p * 60) % 360) + 360) % 360, delta = (((target - (rot % 360)) % 360) + 360) % 360;
        rot += delta + 360 * spins; pos = p;
        drum.style.transitionDuration = spins ? '1.5s' : '';
        drum.style.transform = `rotate(${rot}deg)`;
      }
      const randomUnused = () => { const free = used.map((u, i) => (u ? -1 : i)).filter((i) => i >= 0); return RP.rand.pick(free); };
      const nextUnused = (from) => { for (let k = 1; k <= 6; k++) { const i = (from + k) % 6; if (!used[i]) return i; } return from; };

      function paint() {
        holes.forEach((h, i) => { h.classList.toggle('is-used', !!used[i] && !(over && i === bullet)); h.classList.toggle('is-boom', over && i === bullet); });
        dotEls.forEach((d, i) => { d.classList.toggle('is-used', !!used[i] && !(over && i === bullet)); d.classList.toggle('is-boom', over && i === bullet); d.classList.toggle('is-now', !over && i === pos); });
        const r = respinEl.checked ? 6 : remaining();
        odds.innerHTML = over ? 'Раунд окончён' : `Шанс хлопушки: <b>1 из ${r}</b>${r === 1 ? ' — неизбежно!' : ''}`;
        popBtn.disabled = over || busy; spinBtn.disabled = over || busy;
        playersEl.innerHTML = players.map((p, i) => `<span class="rplayer${i === turn && !over ? ' is-turn' : ''}${i === out ? ' is-out' : ''}">${esc(p)}<button type="button" data-rm="${i}" aria-label="Убрать игрока ${esc(p)}">${icon('x')}</button></span>`).join('');
        hint.innerHTML = over ? 'Раунд окончён — нажми «Новый раунд».' : players.length ? `Сейчас ходит: <b>${esc(players[turn])}</b>` : 'Добавь друзей, чтобы играть по очереди, или жми кнопку один — для себя.';
      }

      function newRound(first) {
        bullet = RP.rand.int(0, 5); used = Array(6).fill(false); over = false; moves = 0; busy = false;
        if (out >= 0 && players.length) turn = (out + 1) % players.length; else turn = 0;
        out = -1; forfeitEl.hidden = true; forfeitEl.innerHTML = '';
        rotateTo(RP.rand.int(0, 5), first ? 0 : 2);
        ui.showResult(res, { main: 'Барабан заряжен', sub: 'Крутани его и нажми кнопку' });
        paint();
        if (!first) { RP.audio.sfx('whoosh'); RP.host.say('roulette', 'idle'); }
      }

      async function press() {
        if (busy || over) return;
        busy = true; paint();
        if (respinEl.checked) { rotateTo(RP.rand.int(0, 5), 2); RP.audio.sfx('whoosh'); await RP.sleep(RP.motion() ? 1500 : 0); }
        const hit = pos === bullet, who = players.length ? players[turn] : '';
        moves += 1;
        if (hit) {
          over = true; out = players.length ? turn : -1; busy = false; paint();
          ui.restart(scene, 'is-boom'); setTimeout(() => scene.classList.remove('is-boom'), 700);
          RP.audio.sfx('boom'); RP.fx.confettiAt(drum, { count: 150, power: 13, spread: Math.PI * 1.5 }); RP.fx.rain(30);
          ui.showResult(res, { main: 'Бабах! Конфетти! 🎉', sub: who ? `${who} получает сюрприз` : 'Сюрприз достался тебе' });
          RP.host.say('roulette', 'boom', { r: who || 'Ты' });
          if (forfeitsEl.checked) { forfeitEl.innerHTML = `<div class="forfeit"><small>ЗАДАНИЕ${who ? ' ДЛЯ ' + esc(who.toUpperCase()) : ''}</small>${esc(RP.rand.pick(FORFEITS))}</div>`; forfeitEl.hidden = false; }
          RP.log('roulette', who ? `Хлопушка у ${who}` : 'Хлопушка!', `ходов в раунде: ${moves}`);
        } else {
          RP.audio.sfx('pop');
          if (!respinEl.checked) used[pos] = true;
          ui.showResult(res, { main: who ? `${who}: пусто!` : 'Пусто!', sub: players.length > 1 ? 'Передай ход дальше' : 'Жми ещё раз' });
          RP.host.say('roulette', players.length ? 'safe' : 'solo');
          if (players.length) turn = (turn + 1) % players.length;
          paint();
          await RP.sleep(RP.motion() ? 450 : 0);
          if (!respinEl.checked) rotateTo(nextUnused(pos), 0);
          busy = false; paint();
        }
      }

      function spin() {
        if (busy || over) return;
        busy = true; paint(); RP.audio.sfx('whoosh');
        rotateTo(randomUnused(), 2);
        setTimeout(() => { busy = false; paint(); ui.showResult(res, { main: 'Барабан раскручен', sub: 'Теперь жми «ПОП!»' }); }, RP.motion() ? 1550 : 0);
      }

      popBtn.addEventListener('click', press);
      spinBtn.addEventListener('click', spin);
      resetBtn.addEventListener('click', () => newRound(false));
      ui.primary.roulette = () => (over ? newRound(false) : press());

      form.addEventListener('submit', (e) => {
        e.preventDefault();
        const name = nameIn.value.trim().replace(/\s+/g, ' ');
        if (!name) { nameIn.focus(); return; }
        if (players.length >= MAX_PLAYERS) { ui.toast(`Не больше ${MAX_PLAYERS} игроков`, { type: 'bad', icon: 'info' }); return; }
        if (players.some((p) => p.toLowerCase() === name.toLowerCase())) { ui.toast('Такой игрок уже есть', { type: 'bad', icon: 'info' }); RP.audio.sfx('bad'); return; }
        players.push(name); nameIn.value = ''; persist(); paint(); RP.audio.sfx('select'); nameIn.focus();
      });
      playersEl.addEventListener('click', (e) => {
        const b = e.target.closest('[data-rm]'); if (!b || busy) return;
        const i = Number(b.dataset.rm); players.splice(i, 1);
        if (i < turn) turn -= 1; if (turn >= players.length) turn = 0;
        if (out === i) out = -1; else if (out > i) out -= 1;
        persist(); paint(); RP.audio.sfx('click');
      });

      newRound(true);
    },
  };
})();
