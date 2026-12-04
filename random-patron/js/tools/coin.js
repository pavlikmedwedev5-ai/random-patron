/* ==========================================================================
   tools/coin.js — объёмная монетка: подброс, вращение, отскок, статистика
   ========================================================================== */
(() => {
  'use strict';
  const RP = window.RP, { $ } = RP, ui = RP.ui;
  const tools = (RP.tools = RP.tools || {});

  tools.coin = {
    init() {
      const coin = $('#coin3d'), fly = $('#coinFly'), shadow = $('#coinShadow'), btn = $('#flipCoin'), result = $('#coinResult'), logEl = $('#coinLog');
      coin.innerHTML = RP.art.coin();
      const s = Object.assign({ h: 0, t: 0, side: null, streak: 0, log: [] }, ui.saved('coin', null) || {});
      let angle = 0, busy = false;
      const persist = () => ui.save('coin', s);

      function paint() {
        const total = s.h + s.t;
        $('#coinHeads').textContent = s.h; $('#coinTails').textContent = s.t;
        $('#coinStreak').textContent = s.streak > 1 ? `${s.streak}×${s.side === 'h' ? 'О' : 'Р'}` : '—';
        $('#coinBarH').style.width = (total ? (s.h / total) * 100 : 50) + '%'; $('#coinBarT').style.width = (total ? (s.t / total) * 100 : 50) + '%';
        logEl.innerHTML = s.log.slice(-24).map((v) => `<i class="${v}" title="${v === 'h' ? 'Орёл' : 'Решка'}">${v === 'h' ? 'О' : 'Р'}</i>`).join('');
      }

      function land(heads) {
        busy = false; ui.lock([btn], false);
        const side = heads ? 'h' : 't';
        s[side] += 1; s.streak = s.side === side ? s.streak + 1 : 1; s.side = side; s.log.push(side); s.log = s.log.slice(-60);
        persist(); paint();
        ui.showResult(result, { kicker: 'ИТОГ БРОСКА', main: heads ? 'Орёл!' : 'Решка!', sub: `Всего бросков: ${s.h + s.t}` });
        RP.audio.sfx('coin');
        if (s.streak >= 3) { RP.host.say('coin', 'streak', { n: s.streak, side: heads ? 'орёл' : 'решка' }); RP.fx.confettiAt(coin, { count: 70 }); }
        else RP.host.say('coin', heads ? 'heads' : 'tails');
        RP.log('coin', heads ? 'Орёл' : 'Решка', s.streak > 1 ? `серия: ${s.streak}` : `бросок №${s.h + s.t}`);
      }

      function flip() {
        if (busy) return; busy = true; ui.lock([btn], true);
        const heads = RP.rand.chance(0.5);
        const from = angle, next = Math.floor(from / 360) * 360 + 360 * (4 + RP.rand.int(0, 2)) + (heads ? 0 : 180);
        angle = next; coin.style.transform = `rotateX(${next}deg)`;
        RP.host.say('coin', 'start'); RP.audio.sfx('flip');
        ui.showResult(result, { kicker: 'В ВОЗДУХЕ…', main: '…', sub: '' });
        if (!RP.motion()) { setTimeout(() => land(heads), 200); return; }
        const total = 1900;
        const spin = coin.animate([{ transform: `rotateX(${from}deg)` }, { transform: `rotateX(${next}deg)`, offset: 0.82 }, { transform: `rotateX(${next}deg)` }], { duration: total, easing: 'cubic-bezier(.3,.1,.35,1)' });
        const up = 'cubic-bezier(.15,.8,.35,1)', down = 'cubic-bezier(.65,0,.85,.3)';
        fly.animate([
          { transform: 'translateY(0) scale(1)', easing: up }, { transform: 'translateY(-8rem) scale(1.22)', offset: 0.42, easing: down },
          { transform: 'translateY(0) scale(1)', offset: 0.8, easing: up }, { transform: 'translateY(-1.5rem) scale(1.04)', offset: 0.9, easing: down }, { transform: 'translateY(0) scale(1)' },
        ], { duration: total });
        shadow.animate([
          { transform: 'scale(1)', opacity: 1, easing: up }, { transform: 'scale(.45)', opacity: 0.4, offset: 0.42, easing: down },
          { transform: 'scale(1)', opacity: 1, offset: 0.8 }, { transform: 'scale(.85)', opacity: 0.7, offset: 0.9 }, { transform: 'scale(1)', opacity: 1 },
        ], { duration: total });
        setTimeout(() => RP.audio.sfx('land'), total * 0.8);
        spin.finished.then(() => land(heads)).catch(() => land(heads));
      }

      btn.addEventListener('click', flip);
      ui.primary.coin = flip;
      paint();
    },
  };
})();
