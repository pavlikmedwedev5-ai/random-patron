/* ==========================================================================
   tools/picker.js — случайный выбор из списка и деление на команды
   ========================================================================== */
(() => {
  'use strict';
  const RP = window.RP, { $, $$, esc } = RP, ui = RP.ui;
  const tools = (RP.tools = RP.tools || {});
  const EXAMPLE = ['Аня', 'Борис', 'Вика', 'Глеб', 'Даша', 'Егор', 'Женя', 'Зоя'];

  tools.picker = {
    init() {
      const box = $('#pickOptions'), nEl = $('#pickN'), teamsEl = $('#pickTeams'), removeEl = $('#pickRemove');
      const slot = $('#pickSlot'), nameEl = $('#pickName'), chips = $('#pickChips'), results = $('#pickResults'), teamsOut = $('#pickTeamsOut'), btn = $('#pickBtn'), again = $('#pickAgain');
      const saved = ui.saved('picker', null) || {};
      box.value = typeof saved.text === 'string' ? saved.text : '';
      nEl.value = saved.n || 1; teamsEl.value = saved.teams || 2; removeEl.checked = !!saved.remove;
      let mode = saved.mode === 'teams' ? 'teams' : 'pick', busy = false;

      const parse = () => box.value.split('\n').map((s) => s.trim()).filter(Boolean);
      const persist = () => ui.save('picker', { text: box.value, n: nEl.value, teams: teamsEl.value, remove: removeEl.checked, mode });
      const count = () => { const c = parse().length; $('#pickCount').textContent = c; return c; };
      const renderChips = () => {
        const list = parse();
        chips.innerHTML = list.length && list.length <= 48 ? list.map((t, i) => `<span class="chip" data-i="${i}">${esc(t)}</span>`).join('') : '';
      };
      box.addEventListener('input', () => { count(); renderChips(); persist(); });
      [nEl, teamsEl, removeEl].forEach((el) => el.addEventListener('change', persist));
      $('#pickExample').addEventListener('click', () => { box.value = EXAMPLE.join('\n'); count(); renderChips(); persist(); RP.audio.sfx('select'); });
      $('#pickClear').addEventListener('click', () => { box.value = ''; count(); renderChips(); persist(); resetOut(); box.focus(); });

      function resetOut() { results.innerHTML = ''; teamsOut.innerHTML = ''; again.hidden = true; slot.classList.remove('is-done'); nameEl.classList.remove('is-lock'); nameEl.textContent = mode === 'teams' ? '' : 'Кто же это будет?'; }
      function setMode(m) {
        mode = m; const teams = m === 'teams';
        $('#pickNField').hidden = teams; $('#pickRemoveCard').hidden = teams; $('#pickTeamsField').hidden = !teams;
        slot.hidden = teams; chips.hidden = teams; results.hidden = teams; teamsOut.hidden = !teams;
        btn.innerHTML = `${RP.icon(teams ? 'users' : 'spark-f')}${teams ? 'Разделить на команды' : 'Выбрать случайно'}`;
        resetOut(); persist();
      }
      ui.initSeg($('#pickModeSeg'), 'mode', setMode);
      ui.setSeg($('#pickModeSeg'), 'mode', mode);

      const warn = (msg) => { RP.host.say('picker', 'warn'); ui.toast(msg, { type: 'bad', icon: 'info' }); RP.audio.sfx('bad'); box.focus(); };

      /* ---------- Выбор ---------- */
      async function pick() {
        const list = parse();
        if (list.length < 1) return warn('Добавь хотя бы один вариант');
        const n = RP.clamp(parseInt(nEl.value, 10) || 1, 1, Math.min(10, list.length)); nEl.value = n;
        const winners = RP.rand.sample(list.map((_, i) => i), n);
        busy = true; ui.lock([btn, again], true); resetOut(); renderChips();
        RP.host.say('picker', 'start'); RP.audio.sfx('whoosh');
        nameEl.classList.add('is-roll');
        const chipEls = $$('.chip', chips);
        if (RP.motion() && list.length > 1) {
          let prev = -1, step = 0;
          for (let delay = 55; delay < 300; delay = delay * 1.13 + 3, step++) {
            let i; do { i = RP.rand.int(0, list.length - 1); } while (i === prev && list.length > 1); prev = i;
            nameEl.textContent = list[i];
            chipEls.forEach((c) => c.classList.toggle('is-hot', Number(c.dataset.i) === i));
            RP.audio.sfx('tick', step % 8);
            await RP.sleep(delay);
          }
        }
        nameEl.classList.remove('is-roll'); nameEl.textContent = list[winners[0]]; ui.restart(nameEl, 'is-lock');
        chipEls.forEach((c) => c.classList.toggle('is-hot', winners.includes(Number(c.dataset.i))));
        slot.classList.add('is-done');
        results.innerHTML = winners.map((w, k) => `<span class="medal" style="animation:popIn .6s var(--ease-spring) both;animation-delay:${k * 120}ms"><b>${k + 1}</b>${esc(list[w])}</span>`).join('');
        RP.audio.sfx('win'); RP.fx.confettiAt(slot, { count: 70 });
        const names = winners.map((w) => list[w]);
        RP.host.say('picker', 'win', { r: names.join(', ') });
        RP.log('picker', names.join(', '), `${list.length} в списке`);
        again.hidden = false; busy = false; ui.lock([btn, again], false);
        if (removeEl.checked) setTimeout(() => { const rest = list.filter((_, i) => !winners.includes(i)); box.value = rest.join('\n'); count(); renderChips(); persist(); }, 1500);
      }

      /* ---------- Команды ---------- */
      function makeTeams() {
        const list = parse();
        if (list.length < 2) return warn('Для команд нужно хотя бы два участника');
        const k = RP.clamp(parseInt(teamsEl.value, 10) || 2, 2, Math.min(8, list.length)); teamsEl.value = k;
        busy = true; ui.lock([btn, again], true); resetOut();
        const mixed = RP.rand.shuffle(list), teams = Array.from({ length: k }, () => []);
        mixed.forEach((name, i) => teams[i % k].push(name));
        // небольшая случайность в том, какая команда получит лишнего человека — порядок команд уже честный по shuffle
        teamsOut.innerHTML = teams.map((t, i) => `<div class="team" style="--tc:var(--w${(i % 8) + 1});--k:${i}"><h4><i></i>Команда ${i + 1}<span class="badge" style="margin-left:auto">${t.length}</span></h4><ul>${t.map((p, j) => `<li style="--k:${j}">${esc(p)}</li>`).join('')}</ul></div>`).join('');
        RP.audio.sfx('whoosh'); setTimeout(() => RP.audio.sfx('win'), 450);
        RP.host.say('picker', 'teams'); RP.fx.confettiAt(teamsOut, { count: 60 });
        again.hidden = false; busy = false; ui.lock([btn, again], false);
        RP.log('picker', `${k} ${RP.plural(k, ['команда', 'команды', 'команд'])}`, `${list.length} участников`);
      }

      const run = () => { if (!busy) (mode === 'teams' ? makeTeams : pick)(); };
      btn.addEventListener('click', run); again.addEventListener('click', run);
      box.addEventListener('keydown', (e) => { if ((e.ctrlKey || e.metaKey) && e.key === 'Enter') { e.preventDefault(); run(); } });
      ui.primary.picker = run;
      count(); renderChips(); setMode(mode);
    },
  };
})();
