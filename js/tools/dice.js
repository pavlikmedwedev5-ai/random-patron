/* ==========================================================================
   tools/dice.js — 3D-кубик d6 и многогранные кости d4–d20
   ========================================================================== */
(() => {
  'use strict';
  const RP = window.RP, { $, $$ } = RP, ui = RP.ui, art = RP.art;
  const tools = (RP.tools = RP.tools || {});
  // какое вращение показывает нужную грань (грани: 1 спереди, 6 сзади, 2/5 — бока, 3/4 — верх/низ)
  const ORI = { 1: [0, 0], 6: [0, -180], 2: [0, -90], 5: [0, 90], 3: [-90, 0], 4: [90, 0] };
  const VIEW = 'rotateX(-22deg) rotateY(-28deg)';
  const sizeFor = (n) => (n <= 2 ? 5.4 : n <= 4 ? 4.6 : n <= 6 ? 3.9 : 3.3);

  tools.dice = {
    init() {
      const table = $('#diceTable'), totalEl = $('#diceTotal'), btn = $('#rollDice'), log = $('#diceLog'), kinds = $('#diceKinds');
      const $amount = $('#diceAmount'), $mod = $('#diceMod');
      const saved = ui.saved('dice', null) || {};
      let sides = art.DICE_SIDES.includes(saved.sides) ? saved.sides : 6, rolling = false;
      $amount.value = RP.clamp(Number(saved.amount) || 1, 1, 10); $mod.value = RP.clamp(Number(saved.mod) || 0, -99, 99);
      const amount = () => RP.clamp(parseInt($amount.value, 10) || 1, 1, 10), mod = () => RP.clamp(parseInt($mod.value, 10) || 0, -99, 99);
      const persist = () => ui.save('dice', { sides, amount: amount(), mod: mod() });

      kinds.innerHTML = art.DICE_SIDES.map((s) => `<button class="kind${s === sides ? ' is-active' : ''}" type="button" role="radio" aria-checked="${s === sides}" data-sides="${s}">${art.kindIcon(s)}<b>d${s}</b><small>${s} граней</small></button>`).join('');
      kinds.addEventListener('click', (e) => {
        const b = e.target.closest('.kind'); if (!b || rolling) return;
        sides = Number(b.dataset.sides);
        $$('.kind', kinds).forEach((k) => { const on = k === b; k.classList.toggle('is-active', on); k.setAttribute('aria-checked', on); });
        RP.audio.sfx('select'); build(); persist();
      });
      [$amount, $mod].forEach((el) => el.addEventListener('change', () => { el.value = el === $amount ? amount() : mod(); build(); persist(); }));

      /* ---------- Стол ---------- */
      function build() {
        const n = amount(), sz = sizeFor(n);
        table.innerHTML = Array.from({ length: n }, (_, i) => {
          const body = sides === 6 ? art.cube(sz + 'rem') : art.poly(sides, '?', sz + 'rem');
          return `<div class="die-slot" style="animation:popIn .6s var(--ease-spring) both;animation-delay:${i * 60}ms">${body}</div>`;
        }).join('');
        $$('.cube', table).forEach((c, i) => { c._a = [0, 0]; const v = [1, 3, 2, 5, 4, 6][i % 6]; setCube(c, v, 0, true); });
        totalEl.textContent = 'Готов к броску?';
      }
      function setCube(cube, v, spins, instant) {
        const [ox, oy] = ORI[v], [cx, cy] = cube._a;
        const nx = Math.floor(cx / 360) * 360 + 360 * spins + ox, ny = Math.floor(cy / 360) * 360 + 360 * spins + oy;
        cube._a = [nx, ny];
        if (instant) cube.style.setProperty('--rt', '0s');
        cube.style.transform = `${VIEW} rotateX(${nx}deg) rotateY(${ny}deg)`;
      }

      /* ---------- Бросок ---------- */
      function roll() {
        if (rolling) return;
        const n = amount(), m = mod(); if (!table.children.length) build();
        rolling = true; ui.lock([btn], true);
        const vals = Array.from({ length: n }, () => RP.rand.int(1, sides)), sum = vals.reduce((a, b) => a + b, 0), total = sum + m;
        RP.audio.sfx('dice'); RP.host.say('dice', 'start'); totalEl.textContent = 'Катятся…';
        const slots = $$('.die-slot', table);
        let done = 0;
        const land = () => {
          if (++done < n) return;
          rolling = false; ui.lock([btn], false);
          const detail = vals.join(' + ') + (m ? ` ${m > 0 ? '+' : '−'} ${Math.abs(m)}` : '');
          totalEl.innerHTML = `<span>${n === 1 && !m ? 'Выпало' : 'Итого'}: <b id="dtN">0</b></span><small>${detail}${n > 1 || m ? ` = ${total}` : ''}</small>`;
          RP.fx.countTo($('#dtN'), total, { duration: 500, format: (v) => String(v).replace('-', '−') });
          ui.pushRecent(log, `${n}d${sides}${m ? (m > 0 ? '+' : '−') + Math.abs(m) : ''} = ${total}`);
          const top = sum === n * sides, bottom = sum === n && sides > 1;
          RP.host.say('dice', top ? 'max' : bottom ? 'min' : 'win', { r: total });
          if (top) { RP.fx.confettiAt(table, { count: 100 }); RP.audio.sfx('win'); }
          RP.log('dice', total, `${n}d${sides}${m ? (m > 0 ? '+' : '−') + Math.abs(m) : ''}: ${vals.join(', ')}`);
        };

        slots.forEach((slot, i) => {
          const die = $('.die3d, .polydie', slot), delay = i * 110, dur = 1250 + i * 120;
          if (!RP.motion()) { finishDie(slot, vals[i], 0); land(); return; }
          RP.fx.animate(die, [
            { transform: 'translateY(0) rotate(0deg)' }, { transform: 'translateY(-2.4rem) rotate(-9deg)', offset: 0.32 },
            { transform: 'translateY(0) rotate(5deg)', offset: 0.62 }, { transform: 'translateY(-.7rem) rotate(-2deg)', offset: 0.78 }, { transform: 'translateY(0) rotate(0deg)' },
          ], { duration: dur, delay, easing: 'cubic-bezier(.3,.2,.4,1)', fill: 'none' });
          if (sides === 6) {
            const cube = $('.cube', slot); cube.style.setProperty('--rt', (dur / 1000).toFixed(2) + 's');
            setTimeout(() => setCube(cube, vals[i], 2 + RP.rand.int(0, 2)), delay + 20);
          } else {
            const b = $('b', slot), svg = $('svg', slot); let k = 0;
            RP.fx.animate(svg, [{ transform: 'rotate(0)' }, { transform: `rotate(${i % 2 ? -540 : 540}deg)` }], { duration: dur, delay, easing: 'cubic-bezier(.2,.7,.2,1)', fill: 'none' });
            const iv = setInterval(() => { b.textContent = RP.rand.int(1, sides); if (++k * 70 > dur * 0.82) { clearInterval(iv); b.textContent = vals[i]; } }, 70);
            setTimeout(() => { clearInterval(iv); b.textContent = vals[i]; }, delay + dur * 0.85);
          }
          setTimeout(() => { RP.audio.sfx('land'); land(); }, delay + dur);
        });
      }
      function finishDie(slot, v, spins) {
        const cube = $('.cube', slot); if (cube) setCube(cube, v, spins, true); else $('b', slot).textContent = v;
      }

      btn.addEventListener('click', roll);
      ui.primary.dice = roll;
      build();
    },
  };
})();
