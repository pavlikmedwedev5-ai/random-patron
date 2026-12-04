/* ==========================================================================
   tools/wheel.js — колесо фортуны
   Победитель выбирается честным генератором ДО вращения, а колесо
   плавно останавливается ровно на нём.
   ========================================================================== */
(() => {
  'use strict';
  const RP = window.RP, { $, $$, esc } = RP, ui = RP.ui;
  const tools = (RP.tools = RP.tools || {});

  const PRESETS = {
    'Еда': ['Пицца', 'Суши', 'Паста', 'Бургеры', 'Салат', 'Рамен', 'Шашлык', 'Десерт'],
    'Вечер': ['Кино', 'Настолки', 'Прогулка', 'Книга', 'Готовим ужин', 'Караоке'],
    'Да / нет': ['Да', 'Нет', 'Скорее да', 'Скорее нет', 'Спроси позже'],
    'Фанты': ['Спеть песню', 'Станцевать', 'Рассказать шутку', '10 приседаний', 'Сделать комплимент', 'Нарисовать котика'],
  };
  const MAX = 24;
  const sliceK = (i, n) => (i === n - 1 && n > 1 && i % 8 === 0 ? 5 : (i % 8) + 1);

  tools.wheel = {
    init() {
      const rotor = $('#wheelRotor'), scene = $('#wheelScene'), pointer = $('#wheelPointer'), box = $('#wheelOptions'), btn = $('#spinWheel');
      const result = $('#wheelResult'), recent = $('#wheelRecent'), legend = $('#wheelLegend'), removeBox = $('#wheelRemove');
      const saved = ui.saved('wheel', null) || {};
      box.value = typeof saved.text === 'string' ? saved.text : PRESETS['Еда'].slice(0, 6).join('\n');
      removeBox.checked = !!saved.remove;
      let rot = 0, spinning = false, items = [], dirty = false;

      const parse = () => box.value.split('\n').map((s) => s.trim()).filter(Boolean).slice(0, MAX);
      const persist = () => ui.save('wheel', { text: box.value, remove: removeBox.checked });

      function render() {
        items = parse(); dirty = false;
        $('#wheelCount').textContent = `${items.length} шт.`;
        rotor.style.transition = 'none'; rot = 0; rotor.style.transform = 'rotate(0deg)';
        rotor.classList.remove('has-win'); scene.classList.remove('is-won');
        rotor.innerHTML = RP.art.wheel(items);
        legend.innerHTML = items.map((t, i) => `<li style="--wc:var(--w${sliceK(i, items.length)})" data-i="${i}"><i></i><span>${esc(t)}</span></li>`).join('');
      }

      let t = 0;
      const rerender = () => { dirty = true; clearTimeout(t); t = setTimeout(() => { render(); persist(); }, 140); };
      box.addEventListener('input', rerender);
      removeBox.addEventListener('change', persist);
      box.addEventListener('keydown', (e) => { if ((e.ctrlKey || e.metaKey) && e.key === 'Enter') { e.preventDefault(); spin(); } });

      const setText = (list) => { box.value = list.join('\n'); render(); persist(); RP.audio.sfx('select'); };
      $('#wheelShuffle').addEventListener('click', () => { if (spinning) return; setText(RP.rand.shuffle(parse())); });
      $('#wheelSort').addEventListener('click', () => { if (spinning) return; setText(parse().sort((a, b) => a.localeCompare(b, 'ru'))); });
      $('#wheelClear').addEventListener('click', () => { if (spinning) return; box.value = ''; render(); persist(); box.focus(); });
      $('#wheelPresets').innerHTML = Object.keys(PRESETS).map((n) => `<button class="chip" type="button" data-preset="${esc(n)}">${esc(n)}</button>`).join('');
      $('#wheelPresets').addEventListener('click', (e) => { const b = e.target.closest('[data-preset]'); if (b && !spinning) setText(PRESETS[b.dataset.preset]); });

      let lastKick = 0;
      const kick = (strong) => {
        const now = performance.now(); if (now - lastKick < 60) return; lastKick = now;
        RP.fx.animate(pointer, [{ transform: 'rotate(0deg)' }, { transform: `rotate(${strong ? -24 : -16}deg)` }, { transform: 'rotate(0deg)' }], { duration: strong ? 260 : 170, easing: 'ease-out' });
      };

      function finish(w, n) {
        spinning = false; scene.classList.remove('is-spinning'); scene.classList.add('is-won'); ui.lock([btn], false);
        box.readOnly = false;
        const slice = $(`.wslice[data-i="${w}"]`, rotor); slice && slice.classList.add('is-win');
        rotor.classList.add('has-win');
        $$('#wheelLegend li').forEach((li) => li.classList.toggle('is-win', Number(li.dataset.i) === w));
        ui.showResult(result, { kicker: 'ТВОЙ РЕЗУЛЬТАТ', main: items[w], sub: `Вариант ${w + 1} из ${n}` });
        ui.pushRecent(recent, items[w]);
        RP.audio.sfx('win'); RP.fx.confettiAt(scene, { count: 90 }); kick(true);
        RP.host.say('wheel', 'win', { r: items[w] });
        RP.log('wheel', items[w], `${n} ${RP.plural(n, ['вариант', 'варианта', 'вариантов'])}`);
        if (removeBox.checked && n > 2) {
          setTimeout(() => { const list = parse(); const idx = list.indexOf(items[w]); if (idx >= 0) list.splice(idx, 1); box.value = list.join('\n'); render(); persist(); }, 1700);
        }
      }

      function spin() {
        if (spinning) return;
        if (dirty) { clearTimeout(t); render(); persist(); }
        const n = items.length;
        if (n < 2) { RP.host.say('wheel', 'warn'); ui.toast('Добавь хотя бы два варианта', { type: 'bad', icon: 'info' }); RP.audio.sfx('bad'); ui.restart(box, 'shake-once'); box.focus(); return; }
        spinning = true; ui.lock([btn], true); box.readOnly = true;
        scene.classList.remove('is-won'); scene.classList.add('is-spinning');
        rotor.classList.remove('has-win');
        $$('.wslice.is-win', rotor).forEach((el) => el.classList.remove('is-win'));
        $$('#wheelLegend li.is-win').forEach((el) => el.classList.remove('is-win'));
        ui.showResult(result, { kicker: 'КРУТИТСЯ…', main: '…', sub: 'Ждём, где остановится колесо' });
        RP.host.say('wheel', 'start'); RP.audio.sfx('whoosh');

        const step = 360 / n, w = RP.rand.int(0, n - 1), u = 0.12 + RP.rand.float() * 0.76; // внутри сектора, подальше от границ
        const target = (((-(w + u) * step) % 360) + 360) % 360;
        const turns = 5 + RP.rand.int(0, 2);
        const from = rot, to = from + 360 * turns + ((target - (from % 360) + 360) % 360);

        if (!RP.motion()) { rot = to; rotor.style.transition = 'none'; rotor.style.transform = `rotate(${to}deg)`; setTimeout(() => finish(w, n), 250); return; }
        const dur = 5200 + RP.rand.int(0, 900), t0 = performance.now(); let lastIdx = -1;
        const ease = (x) => 1 - Math.pow(1 - x, 4);
        rotor.style.transition = 'none';
        (function frame(now) {
          const k = Math.min(1, (now - t0) / dur), a = from + (to - from) * ease(k);
          rotor.style.transform = `rotate(${a}deg)`;
          const idx = Math.floor((((-a % 360) + 360) % 360) / step);
          if (idx !== lastIdx) { if (lastIdx !== -1) { RP.audio.sfx('tick', idx % 8); kick(false); } lastIdx = idx; }
          if (k < 1) requestAnimationFrame(frame); else { rot = to; finish(w, n); }
        })(t0);
      }

      btn.addEventListener('click', spin);
      ui.primary.wheel = spin;
      render();
    },
  };
})();
