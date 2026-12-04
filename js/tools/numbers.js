/* ==========================================================================
   tools/numbers.js — генератор случайных чисел (одно число или серия)
   ========================================================================== */
(() => {
  'use strict';
  const RP = window.RP, { $, $$, esc } = RP, ui = RP.ui;
  const tools = (RP.tools = RP.tools || {});
  const LIMIT = 999999999;
  const PRESETS = [
    { t: '1–10', min: 1, max: 10, n: 1 }, { t: '1–100', min: 1, max: 100, n: 1 }, { t: '1–1000', min: 1, max: 1000, n: 1 },
    { t: '0–9', min: 0, max: 9, n: 1 }, { t: 'Лото 6 из 49', min: 1, max: 49, n: 6, unique: true, sort: true },
  ];
  const fmt = (n) => String(n).replace('-', '−');

  tools.numbers = {
    init() {
      const $min = $('#numMin'), $max = $('#numMax'), $amount = $('#numAmount'), $unique = $('#numUnique'), $sort = $('#numSort');
      const reels = $('#numReels'), balls = $('#numBalls'), cap = $('#numCaption'), stats = $('#numStats'), copyBtn = $('#copyNumbers'), btn = $('#genNumbers');
      const saved = ui.saved('numbers', null);
      if (saved) { $min.value = saved.min; $max.value = saved.max; $amount.value = saved.n; $unique.checked = !!saved.unique; $sort.checked = !!saved.sort; }
      let last = [], busy = false;
      const persist = () => ui.save('numbers', { min: $min.value, max: $max.value, n: $amount.value, unique: $unique.checked, sort: $sort.checked });
      [$min, $max, $amount, $unique, $sort].forEach((el) => el.addEventListener('change', persist));
      [$min, $max, $amount].forEach((el) => el.addEventListener('keydown', (e) => { if (e.key === 'Enter') { e.preventDefault(); generate(); } }));

      $('#numPresets').innerHTML = PRESETS.map((p, i) => `<button class="chip" type="button" data-i="${i}">${esc(p.t)}</button>`).join('');
      $('#numPresets').addEventListener('click', (e) => {
        const b = e.target.closest('[data-i]'); if (!b) return; const p = PRESETS[b.dataset.i];
        $min.value = p.min; $max.value = p.max; $amount.value = p.n; $unique.checked = !!p.unique; $sort.checked = !!p.sort; persist(); RP.audio.sfx('select');
        generate();
      });

      /* ---------- Отрисовка ---------- */
      function showReels(value, animate) {
        balls.hidden = true; reels.hidden = false;
        const text = fmt(value), long = text.length >= 6;
        reels.classList.toggle('is-long', long);
        reels.innerHTML = [...text].map((ch, i) => {
          if (!/\d/.test(ch)) return `<span class="reel ${ch === '−' ? 'reel--sign' : ''}"><span class="reel__strip"><span>${esc(ch)}</span></span></span>`;
          const strip = Array.from({ length: 30 }, (_, k) => `<span>${k % 10}</span>`).join('');
          return `<span class="reel"><span class="reel__strip" data-d="${ch}" style="--rt:${(1.0 + i * 0.28).toFixed(2)}s">${strip}</span></span>`;
        }).join('');
        const strips = $$('.reel__strip[data-d]', reels);
        strips.forEach((s) => { s.style.transition = 'none'; s.style.transform = 'translateY(0)'; });
        void reels.offsetWidth;
        strips.forEach((s, i) => {
          const d = Number(s.dataset.d); s.style.transition = '';
          const y = animate && RP.motion() ? (20 + d) : (20 + d);
          s.style.transform = `translateY(${-(y * 1.15)}em)`;
          if (animate) for (let k = 0; k < 4; k++) setTimeout(() => RP.audio.sfx('tick', i + k), 120 + i * 280 + k * 150);
        });
      }
      function showBalls(list) {
        reels.hidden = true; balls.hidden = false;
        balls.classList.toggle('is-dense', list.length > 18);
        balls.innerHTML = list.map((v, i) => `<span class="ball" style="--bc:var(--w${(i % 8) + 1});--k:${Math.min(i, 30)};${String(v).length > 4 ? 'font-size:.72rem' : ''}">${fmt(v)}</span>`).join('');
        list.slice(0, 12).forEach((_, i) => setTimeout(() => RP.audio.sfx('tick', i % 6), i * 55));
      }
      function showStats(list, min, max) {
        const sum = list.reduce((a, b) => a + b, 0), badges = [];
        if (list.length > 1) {
          badges.push(`Сумма: <b>${fmt(sum)}</b>`, `Среднее: <b>${fmt((sum / list.length).toFixed(1).replace(/\.0$/, ''))}</b>`, `Мин: <b>${fmt(Math.min(...list))}</b>`, `Макс: <b>${fmt(Math.max(...list))}</b>`);
        } else {
          const v = list[0];
          badges.push(`${v % 2 === 0 ? 'Чётное' : 'Нечётное'}`, `В диапазоне: <b>${(max - min + 1).toLocaleString('ru-RU')}</b> ${RP.plural(max - min + 1, ['число', 'числа', 'чисел'])}`);
        }
        stats.innerHTML = badges.map((b, i) => `<span class="badge" style="animation-delay:${i * 70}ms">${b}</span>`).join('');
        return sum;
      }

      function generate() {
        if (busy) return;
        let min = parseInt($min.value, 10), max = parseInt($max.value, 10), n = parseInt($amount.value, 10);
        const bad = (msg) => { RP.host.say('numbers', 'warn'); ui.toast(msg, { type: 'bad', icon: 'info' }); RP.audio.sfx('bad'); };
        if (!Number.isFinite(min) || !Number.isFinite(max)) return bad('Заполни оба края диапазона');
        if (Math.abs(min) > LIMIT || Math.abs(max) > LIMIT) return bad('Слишком большие числа: допустимо до 999 999 999');
        if (min > max) { [min, max] = [max, min]; $min.value = min; $max.value = max; ui.toast('Края диапазона поменялись местами', { icon: 'refresh', time: 1800 }); }
        n = RP.clamp(Number.isFinite(n) ? n : 1, 1, 100); $amount.value = n;
        const unique = $unique.checked;
        if (unique && n > max - min + 1) return bad(`Без повторений можно получить не больше ${(max - min + 1).toLocaleString('ru-RU')} чисел`);

        busy = true; setTimeout(() => { busy = false; }, 350);
        let list = unique ? RP.rand.uniqueInts(min, max, n) : Array.from({ length: n }, () => RP.rand.int(min, max));
        if ($sort.checked) list.sort((a, b) => a - b);
        last = list;

        RP.host.say('numbers', 'start');
        if (n === 1) showReels(list[0], true); else showBalls(list);
        const sum = showStats(list, min, max);
        cap.textContent = n === 1 ? `Случайное число от ${fmt(min)} до ${fmt(max)}` : `${n} ${RP.plural(n, ['число', 'числа', 'чисел'])} из диапазона ${fmt(min)}–${fmt(max)}${unique ? ', без повторений' : ''}${$sort.checked ? ', по возрастанию' : ''}`;
        copyBtn.disabled = false;

        const label = n === 1 ? fmt(list[0]) : `${list.slice(0, 5).map(fmt).join(', ')}${n > 5 ? '…' : ''}`;
        ui.pushRecent($('#numRecent'), n === 1 ? label : `${n}: ${label}`);
        const delay = n === 1 ? 1400 + String(list[0]).length * 280 : 700;
        setTimeout(() => {
          RP.audio.sfx('win'); if (n > 1 || RP.rand.chance(0.25)) RP.fx.confettiAt($('#numDisplay'), { count: 40, power: 7 });
          if (n === 1) RP.host.say('numbers', 'win', { r: fmt(list[0]) });
          else RP.host.say('numbers', 'series', { n, s: fmt(sum), a: fmt((sum / n).toFixed(1).replace(/\.0$/, '')) });
        }, delay);
        RP.log('numbers', n === 1 ? fmt(list[0]) : `${list.slice(0, 8).map(fmt).join(', ')}${n > 8 ? '…' : ''}`, `${fmt(min)}–${fmt(max)}${n > 1 ? `, ×${n}` : ''}`);
        persist();
      }

      copyBtn.addEventListener('click', async () => {
        if (!last.length) return;
        const ok = await RP.copy(last.map(fmt).join(', '));
        ui.toast(ok ? 'Результат скопирован' : 'Не удалось скопировать', { icon: ok ? 'copy' : 'x', type: ok ? '' : 'bad', time: 1800 });
      });
      btn.addEventListener('click', generate);
      ui.primary.numbers = generate;
      reels.innerHTML = '<span class="reel reel--sign"><span class="reel__strip"><span>?</span></span></span>';
    },
  };
})();
