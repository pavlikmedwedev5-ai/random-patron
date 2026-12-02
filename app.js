(() => {
  'use strict';

  const $ = (selector, root = document) => root.querySelector(selector);
  const $$ = (selector, root = document) => [...root.querySelectorAll(selector)];
  const STORAGE = {
    history: 'randomPatronHistory', theme: 'randomPatronTheme', motion: 'randomPatronMotion', sound: 'randomPatronSound', metrics: 'randomPatronMetrics', unlocks: 'randomPatronUnlocks', skin: 'randomPatronSkin', font: 'randomPatronFont'
  };
  const PALETTE = ['#e985b9', '#a89ddd', '#f4b9d4', '#91c4b5', '#e9a1c6', '#b6a8e6', '#f0c2d7', '#d78dbb', '#a4cbbd', '#edaccb', '#b2a1d9', '#f2c5ad'];
  let history = readJSON(STORAGE.history, []);
  let metrics = readJSON(STORAGE.metrics, { total: history.length, byType: {} });
  if (!metrics || typeof metrics !== 'object') metrics = { total: history.length, byType: {} };
  if (!metrics.byType || typeof metrics.byType !== 'object') metrics.byType = {};
  if (!Number.isFinite(metrics.total)) metrics.total = history.length;
  if (!localStorage.getItem(STORAGE.metrics) && history.length) {
    history.forEach(item => { metrics.byType[item.type] = (metrics.byType[item.type] || 0) + 1; });
    localStorage.setItem(STORAGE.metrics, JSON.stringify(metrics));
  }
  let unlockedAchievements = readJSON(STORAGE.unlocks, {});
  if (!unlockedAchievements || typeof unlockedAchievements !== 'object') unlockedAchievements = {};
  let musicContext = null;
  let musicTimer = null;
  let musicStep = 0;
  let musicActive = false;
  let wheelRotation = 0;
  let wheelBusy = false;
  let diceSides = 6;
  let lastNumberResult = '';
  let coinCounts = { heads: 0, tails: 0 };
  let guessSecret = randomInt(1, 20);
  let guessAttempts = 5;
  let currentCard = null;
  let soundEnabled = localStorage.getItem(STORAGE.sound) === 'true';
  let motionEnabled = localStorage.getItem(STORAGE.motion) !== 'false';
  let toastTimer;

  function readJSON(key, fallback) {
    try { const value = JSON.parse(localStorage.getItem(key)); return value ?? fallback; }
    catch { return fallback; }
  }
  function saveHistory() {
    localStorage.setItem(STORAGE.history, JSON.stringify(history.slice(0, 100)));
  }
  function randomInt(min, max) {
    return Math.floor(Math.random() * (max - min + 1)) + min;
  }
  function parseLines(value) {
    return value.split(/\r?\n/).map(x => x.trim()).filter(Boolean);
  }
  function showToast(message) {
    const toast = $('#toast');
    toast.textContent = message;
    toast.classList.add('show');
    clearTimeout(toastTimer);
    toastTimer = setTimeout(() => toast.classList.remove('show'), 2400);
  }
  function beep(frequency = 590, duration = .07) {
    if (!soundEnabled) return;
    try {
      const AudioContext = window.AudioContext || window.webkitAudioContext;
      if (!AudioContext) return;
      const context = new AudioContext();
      const oscillator = context.createOscillator();
      const gain = context.createGain();
      oscillator.type = 'sine'; oscillator.frequency.value = frequency;
      gain.gain.setValueAtTime(.035, context.currentTime);
      gain.gain.exponentialRampToValueAtTime(.001, context.currentTime + duration);
      oscillator.connect(gain); gain.connect(context.destination);
      oscillator.start(); oscillator.stop(context.currentTime + duration);
      oscillator.onended = () => context.close();
    } catch { /* sound is optional */ }
  }
  function addHistory(type, result, detail = '') {
    const item = { id: Date.now() + Math.random(), type, result: String(result), detail, time: new Date().toISOString() };
    history.unshift(item);
    history = history.slice(0, 100);
    saveHistory();
    metrics.total += 1;
    metrics.byType[type] = (metrics.byType[type] || 0) + 1;
    localStorage.setItem(STORAGE.metrics, JSON.stringify(metrics));
    renderHistory();
    updateStats();
    renderAchievements(true);
  }
  function timeLabel(iso) {
    const date = new Date(iso);
    return date.toLocaleString('ru-RU', { day: '2-digit', month: 'short', hour: '2-digit', minute: '2-digit' });
  }
  const historyIcons = { 'Колесо фортуны': '◉', 'Генератор чисел': '#', 'Кубики': '⚄', 'Случайный выбор': '⇄', 'Монетка': '◒', 'Карта настроения': '▤', 'Угадай число': '🔮', 'Камень, ножницы, бумага': '✊', 'Предсказание дня': '✦' };
  function renderHistory() {
    const list = $('#historyList');
    if (!list) return;
    if (!history.length) {
      list.innerHTML = '<div class="empty-state"><span>♡</span><b>Пока здесь тихо</b><p>Сделай первый случайный выбор — и он появится здесь.</p></div>';
      return;
    }
    list.innerHTML = history.map(item => `
      <div class="history-item">
        <div class="history-icon">${historyIcons[item.type] || '✦'}</div>
        <div class="history-main"><b>${escapeHTML(item.type)}: ${escapeHTML(item.result)}</b><small>${escapeHTML(item.detail || 'Случайный результат')}</small></div>
        <time class="history-time">${timeLabel(item.time)}</time>
      </div>`).join('');
  }
  function escapeHTML(value) {
    return String(value).replace(/[&<>"']/g, char => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[char]));
  }
  function updateStats() {
    const stat = $('#homeSpinCount');
    if (stat) stat.textContent = metrics.total.toLocaleString('ru-RU');
  }

  const achievementDefinitions = [
    { id: 'first', icon: '✿', title: 'Первый шаг', description: 'Сделай свой первый случайный выбор.', goal: 1, value: () => metrics.total, hint: '1 действие' },
    { id: 'wheel', icon: '◉', title: 'Мастер колеса', description: 'Запусти колесо фортуны пять раз.', goal: 5, value: () => metrics.byType['Колесо фортуны'] || 0, hint: '5 вращений' },
    { id: 'numbers', icon: '#', title: 'Повелитель чисел', description: 'Сгенерируй пять наборов чисел.', goal: 5, value: () => metrics.byType['Генератор чисел'] || 0, hint: '5 генераций' },
    { id: 'dice', icon: '⚄', title: 'Кубическая удача', description: 'Брось кубики пять раз.', goal: 5, value: () => metrics.byType['Кубики'] || 0, hint: '5 бросков' },
    { id: 'picker', icon: '⇄', title: 'Решение найдено', description: 'Доверь списку пять непростых выборов.', goal: 5, value: () => metrics.byType['Случайный выбор'] || 0, hint: '5 выборов' },
    { id: 'cards', icon: '▤', title: 'Коллекционер посланий', description: 'Вытяни три карты настроения.', goal: 3, value: () => metrics.byType['Карта настроения'] || 0, hint: '3 карты' },
    { id: 'games', icon: '♧', title: 'Любитель игр', description: 'Сыграй три раунда в мини-игры.', goal: 3, value: () => ['Угадай число','Камень, ножницы, бумага','Предсказание дня'].reduce((n, key) => n + (metrics.byType[key] || 0), 0), hint: '3 раунда' },
    { id: 'regular', icon: '♡', title: 'Свой человек', description: 'Сделай 25 действий в Random Patron.', goal: 25, value: () => metrics.total, hint: '25 действий' },
    { id: 'legend', icon: '★', title: 'Легенда клуба', description: 'Сделай 50 случайных действий.', goal: 50, value: () => metrics.total, hint: '50 действий' }
  ];
  function renderAchievements(announce = false) {
    const grid = $('#achievementGrid');
    if (!grid) return;
    let unlocked = 0;
    const markup = achievementDefinitions.map(item => {
      const progress = Math.min(item.goal, item.value());
      const earned = progress >= item.goal;
      if (earned) {
        unlocked++;
        if (!unlockedAchievements[item.id]) {
          unlockedAchievements[item.id] = new Date().toISOString();
          if (announce) showToast(`Новое достижение: ${item.title} ♡`);
        }
      }
      return `<article class="achievement-card panel ${earned ? 'unlocked' : 'locked'}"><div class="achievement-badge">${item.icon}</div><h3>${escapeHTML(item.title)}</h3><p>${escapeHTML(item.description)}</p><small>${earned ? 'ОТКРЫТО ♡' : `${progress} / ${item.goal} · ${item.hint}`}</small></article>`;
    }).join('');
    localStorage.setItem(STORAGE.unlocks, JSON.stringify(unlockedAchievements));
    grid.innerHTML = markup;
    const total = achievementDefinitions.length;
    const percent = Math.round(unlocked / total * 100);
    $('#achievementUnlocked').textContent = unlocked;
    $('#achievementTotal').textContent = total;
    $('#achievementPercent').textContent = `${percent}%`;
    $('#achievementProgress').style.width = `${percent}%`;
  }

  // Navigation
  const routeNames = { home: 'Главная', wheel: 'Колесо фортуны', numbers: 'Случайные числа', dice: 'Кубики', picker: 'Выбор из списка', coin: 'Орёл или решка', cards: 'Карты настроения', games: 'Мини-игры', gallery: 'Галерея', themes: 'Темы оформления', achievements: 'Достижения', history: 'История', about: 'О проекте' };
  function navigate(route) {
    if (!routeNames[route]) route = 'home';
    $$('.page').forEach(page => page.classList.toggle('active', page.dataset.page === route));
    $$('.nav-item').forEach(button => button.classList.toggle('active', button.dataset.route === route));
    $('#currentCrumb').textContent = routeNames[route];
    if (route === 'wheel') requestAnimationFrame(refreshWheel);
    if (route === 'achievements') renderAchievements(false);
    $('#sidebar').classList.remove('open');
    window.location.hash = route === 'home' ? 'home' : route;
    window.scrollTo({ top: 0, behavior: motionEnabled ? 'smooth' : 'auto' });
  }
  $$('[data-route]').forEach(button => button.addEventListener('click', event => {
    const route = button.dataset.route;
    if (route) { event.preventDefault(); navigate(route); }
  }));
  $$('[data-open]').forEach(card => card.addEventListener('click', event => {
    if (event.target.closest('button')) return;
    navigate(card.dataset.open);
  }));
  $('#mobileMenu').addEventListener('click', () => $('#sidebar').classList.toggle('open'));
  document.addEventListener('click', event => {
    if (window.innerWidth <= 850 && !event.target.closest('#sidebar') && !event.target.closest('#mobileMenu')) $('#sidebar').classList.remove('open');
  });
  window.addEventListener('hashchange', () => navigate(location.hash.slice(1) || 'home'));

  // Home greeting and quote
  const today = new Date();
  $('#todayDate').textContent = today.toLocaleDateString('ru-RU', { weekday: 'long', day: 'numeric', month: 'long' });
  const quotes = [
    '«Случайность — это просто возможность, которую мы ещё не заметили».',
    '«Иногда достаточно одного маленького шага, чтобы началась новая история».',
    '«Не бойся выбирать: даже неожиданный путь может привести к чему-то хорошему».',
    '«Пусть сегодня будет место для чего-то прекрасного и совершенно случайного».',
    '«Самые интересные страницы редко бывают заранее написаны».',
    '«Удача любит тех, кто готов немного поиграть с судьбой».'
  ];
  let quoteIndex = randomInt(0, quotes.length - 1);
  $('#dailyQuote').textContent = quotes[quoteIndex];
  $('#newQuote').addEventListener('click', () => {
    let next = randomInt(0, quotes.length - 1);
    if (quotes.length > 1 && next === quoteIndex) next = (next + 1) % quotes.length;
    quoteIndex = next; $('#dailyQuote').textContent = quotes[quoteIndex]; beep(520);
  });

  // Fortune wheel
  const wheel = $('#fortuneWheel');
  const wheelOptions = $('#wheelOptions');
  function refreshWheel() {
    let items = parseLines(wheelOptions.value).slice(0, 24);
    if (parseLines(wheelOptions.value).length > 24) showToast('Максимум 24 варианта — лишние строки пока не учитываются.');
    $('#wheelCount').textContent = `${items.length} шт.`;
    const count = Math.max(items.length, 2);
    const stops = [];
    for (let i = 0; i < count; i++) stops.push(`${PALETTE[i % PALETTE.length]} ${i * 360 / count}deg ${(i + 1) * 360 / count}deg`);
    wheel.style.background = `conic-gradient(${stops.join(',')})`;
    const labels = $('#wheelLabels');
    labels.innerHTML = '';
    if (items.length <= 12) {
      const radius = Math.max(75, wheel.clientWidth * .32);
      items.forEach((item, index) => {
        const label = document.createElement('span');
        label.className = 'wheel-label';
        label.textContent = item.length > 17 ? item.slice(0, 16) + '…' : item;
        const angle = (index + .5) * 360 / count;
        label.style.transform = `rotate(${angle}deg) translateY(-${radius}px) rotate(${-angle}deg)`;
        labels.appendChild(label);
      });
    }
  }
  wheelOptions.addEventListener('input', refreshWheel);
  $('#wheelShuffle').addEventListener('click', () => {
    const lines = parseLines(wheelOptions.value);
    for (let i = lines.length - 1; i > 0; i--) { const j = randomInt(0, i); [lines[i], lines[j]] = [lines[j], lines[i]]; }
    wheelOptions.value = lines.join('\n'); refreshWheel(); showToast('Варианты перемешаны ♡');
  });
  $('#wheelClear').addEventListener('click', () => { wheelOptions.value = ''; refreshWheel(); showToast('Список очищен. Добавь свои варианты!'); });
  $('#spinWheel').addEventListener('click', () => {
    if (wheelBusy) return;
    const items = parseLines(wheelOptions.value).slice(0, 24);
    if (items.length < 2) { showToast('Добавь хотя бы два варианта для колеса.'); return; }
    wheelBusy = true; $('#spinWheel').disabled = true;
    const slice = 360 / items.length;
    const winnerIndex = randomInt(0, items.length - 1);
    const angleInsideSlice = slice * (winnerIndex + Math.random());
    const desiredMod = (360 - angleInsideSlice) % 360;
    const currentMod = ((wheelRotation % 360) + 360) % 360;
    const correction = (desiredMod - currentMod + 360) % 360;
    wheelRotation += 360 * 6 + correction;
    wheel.style.transform = `rotate(${wheelRotation}deg)`;
    beep(340, .12);
    window.setTimeout(() => {
      const result = items[winnerIndex];
      $('#wheelResult').innerHTML = `<span class="result-kicker">ТВОЙ РЕЗУЛЬТАТ</span><strong>${escapeHTML(result)}</strong><small>Колесо выбрало за тебя ♡</small>`;
      addHistory('Колесо фортуны', result, `${items.length} вариантов в колесе`);
      beep(760, .12);
      if ($('#removeWinner').checked && items.length > 2) {
        items.splice(winnerIndex, 1); wheelOptions.value = items.join('\n');
        wheel.style.transition = 'none'; wheel.style.transform = 'rotate(0deg)'; wheelRotation = 0;
        refreshWheel(); requestAnimationFrame(() => requestAnimationFrame(() => wheel.style.transition = 'transform 5s cubic-bezier(.12,.75,.12,1)'));
      }
      wheelBusy = false; $('#spinWheel').disabled = false;
    }, motionEnabled ? 5100 : 50);
  });
  refreshWheel();

  // Number generator
  function getIntegerInput(id, fallback) {
    const parsed = Number.parseInt($(id).value, 10);
    return Number.isFinite(parsed) ? parsed : fallback;
  }
  $$('[data-step]').forEach(button => button.addEventListener('click', () => {
    const target = $('#' + button.dataset.target);
    const min = Number(target.min || 1), max = Number(target.max || 100);
    target.value = Math.max(min, Math.min(max, getIntegerInput('#' + target.id, 1) + Number(button.dataset.step)));
  }));
  $('#generateNumbers').addEventListener('click', () => {
    let min = getIntegerInput('#numberMin', 1), max = getIntegerInput('#numberMax', 100);
    let amount = getIntegerInput('#numberAmount', 1);
    if (min > max) [min, max] = [max, min];
    amount = Math.max(1, Math.min(100, amount));
    if (!Number.isSafeInteger(min) || !Number.isSafeInteger(max) || max - min > Number.MAX_SAFE_INTEGER) { showToast('Используй целые числа в безопасном диапазоне JavaScript.'); return; }
    const unique = $('#numberUnique').checked;
    if (unique && amount > max - min + 1) { showToast('В диапазоне недостаточно разных чисел для такого количества.'); return; }
    const values = [];
    if (unique) {
      const picked = new Set();
      while (picked.size < amount) picked.add(randomInt(min, max));
      values.push(...picked);
    } else for (let i = 0; i < amount; i++) values.push(randomInt(min, max));
    if ($('#numberSort').checked) values.sort((a, b) => a - b);
    lastNumberResult = values.join(', ');
    const display = $('#numberDisplay');
    display.innerHTML = `<span>${values.length === 1 ? escapeHTML(values[0]) : escapeHTML(values.length > 5 ? `${values.length} шт.` : values.join(' · '))}</span>`;
    $('#numberCaption').textContent = values.length === 1 ? `Случайное число от ${min} до ${max}` : `Получено ${values.length} чисел в диапазоне от ${min} до ${max}`;
    $('#numberHistory').textContent = values.length > 1 ? lastNumberResult : 'Отлично! Число выбрано ♡';
    $('#copyNumbers').disabled = false;
    addHistory('Генератор чисел', lastNumberResult, `Диапазон ${min}–${max}; чисел: ${values.length}`);
    beep(720);
  });
  $('#copyNumbers').addEventListener('click', async () => {
    if (!lastNumberResult) return;
    try { await navigator.clipboard.writeText(lastNumberResult); showToast('Результат скопирован ♡'); }
    catch { showToast('Копирование недоступно в этом браузере.'); }
  });

  // Dice
  $$('.dice-type').forEach(button => button.addEventListener('click', () => {
    $$('.dice-type').forEach(x => x.classList.remove('active'));
    button.classList.add('active'); diceSides = Number(button.dataset.sides);
  }));
  $('#rollDice').addEventListener('click', () => {
    const amount = Math.max(1, Math.min(10, getIntegerInput('#diceAmount', 1)));
    const values = Array.from({ length: amount }, () => randomInt(1, diceSides));
    const total = values.reduce((sum, value) => sum + value, 0);
    $('#diceResults').innerHTML = values.map(value => `<div class="die-value" aria-label="Выпало ${value}">${value}</div>`).join('');
    $('#diceTotal').textContent = amount > 1 ? `Сумма: ${total}` : `Выпало: ${total}`;
    addHistory('Кубики', values.join(', ') + (amount > 1 ? ` (сумма ${total})` : ''), `${amount} × d${diceSides}`);
    beep(650, .1);
  });

  // Random picker
  const pickerOptions = $('#pickerOptions');
  function refreshPickerCount() { const n = parseLines(pickerOptions.value).length; $('#pickerCount').textContent = `${n} вариантов`; }
  pickerOptions.addEventListener('input', refreshPickerCount);
  $('#pickerExample').addEventListener('click', () => { pickerOptions.value = 'Пицца\nСуши\nПаста\nБургер\nТако\nДомашний ужин'; refreshPickerCount(); });
  $('#pickerClear').addEventListener('click', () => { pickerOptions.value = ''; refreshPickerCount(); $('#pickerResult').textContent = 'Кто же это будет?'; });
  function pickOne() {
    const options = parseLines(pickerOptions.value);
    if (!options.length) { showToast('Сначала добавь хотя бы один вариант.'); return; }
    const index = randomInt(0, options.length - 1), result = options[index];
    const panel = $('.picker-result-panel'); panel.classList.add('picking');
    $('#pickerResult').textContent = result; $('#pickerSubtext').textContent = 'Выбор сделан. Пусть это будет хорошим решением!';
    setTimeout(() => panel.classList.remove('picking'), 850);
    addHistory('Случайный выбор', result, `Выбрано из ${options.length} вариантов`);
    if ($('#pickerRemove').checked && options.length > 1) { options.splice(index, 1); pickerOptions.value = options.join('\n'); refreshPickerCount(); }
    beep(780);
  }
  $('#pickOne').addEventListener('click', pickOne);
  $('#pickAgain').addEventListener('click', pickOne);
  refreshPickerCount();

  // Coin flip
  $('#flipCoin').addEventListener('click', () => {
    const button = $('#flipCoin');
    if (button.disabled) return;
    button.disabled = true;
    const isHeads = Math.random() < .5;
    const result = isHeads ? 'Орёл' : 'Решка';
    const coin = $('#largeCoin');
    const spins = randomInt(7, 10) * 360;
    coin.style.transform = `rotateY(${spins + (isHeads ? 0 : 180)}deg) rotateX(${randomInt(-15, 15)}deg)`;
    $('#coinResult').textContent = 'Монетка в воздухе…';
    beep(450, .1);
    setTimeout(() => {
      $('#coinResult').textContent = `Выпал ${result.toLowerCase()}!`;
      coinCounts[isHeads ? 'heads' : 'tails']++;
      $('#headsCount').textContent = coinCounts.heads; $('#tailsCount').textContent = coinCounts.tails;
      addHistory('Монетка', result, 'Честный бросок 50 / 50');
      button.disabled = false; beep(820, .12);
    }, motionEnabled ? 1450 : 50);
  });

  // Mood cards
  const cards = [
    { name: 'Маленькое начало', symbol: '✿', title: 'Начни с малого', text: 'Не обязательно менять всё сразу. Один небольшой шаг сегодня — уже отличный результат.', color: 'pink' },
    { name: 'Тихая уверенность', symbol: '☾', title: 'Доверься себе', text: 'Ты знаешь больше, чем тебе кажется. Дай себе время подумать и не торопи решение.', color: 'lilac' },
    { name: 'Новая идея', symbol: '✦', title: 'Будь любопытным', text: 'Попробуй посмотреть на привычную вещь с другой стороны. Там может прятаться интересная идея.', color: 'mint' },
    { name: 'Тёплая встреча', symbol: '♡', title: 'Поделись моментом', text: 'Небольшой разговор или сообщение близкому человеку могут сделать день лучше.', color: 'peach' },
    { name: 'Время отдыха', symbol: '☁', title: 'Сделай паузу', text: 'Отдых — тоже часть пути. Разреши себе немного выдохнуть и восстановить силы.', color: 'blue' },
    { name: 'Любопытство', symbol: '❀', title: 'Открой что-то новое', text: 'Сегодня хороший день, чтобы попробовать новый навык, игру, книгу или идею.', color: 'pink' },
    { name: 'Смелый выбор', symbol: '♧', title: 'Выбери свой путь', text: 'Не каждый выбор должен быть идеальным. Иногда важно просто начать и посмотреть, что получится.', color: 'gold' },
    { name: 'Хороший знак', symbol: '☼', title: 'Заметь хорошее', text: 'Обрати внимание на одну приятную мелочь вокруг. Из таких моментов складывается день.', color: 'peach' }
  ];
  $('#drawCard').addEventListener('click', () => {
    const available = cards.filter(card => card !== currentCard);
    currentCard = available[randomInt(0, available.length - 1)];
    const card = $('#mysticCard');
    card.classList.remove('revealed'); void card.offsetWidth; card.classList.add('revealed');
    card.style.background = currentCard.color === 'lilac' ? 'linear-gradient(145deg,#eee4fa,#c3b4e7)' : currentCard.color === 'mint' ? 'linear-gradient(145deg,#e1f4e9,#9fc9b9)' : currentCard.color === 'peach' ? 'linear-gradient(145deg,#ffe9df,#efb49f)' : currentCard.color === 'gold' ? 'linear-gradient(145deg,#fff1ce,#e7bd77)' : 'linear-gradient(145deg,#f9dfef,#e9a9cc)';
    card.innerHTML = `<div class="mystic-pattern">✧　♡　✧<br>✿　☾　✿</div><div class="mystic-card-center">${currentCard.symbol}</div><div class="mystic-card-bottom">${escapeHTML(currentCard.name.toUpperCase())}</div>`;
    $('#cardResult').innerHTML = `<b>${escapeHTML(currentCard.title)}</b><p>${escapeHTML(currentCard.text)}</p>`;
    addHistory('Карта настроения', currentCard.title, currentCard.text);
    beep(720);
  });
  $('#resetCard').addEventListener('click', () => {
    currentCard = null; const card = $('#mysticCard'); card.classList.remove('revealed'); card.style.background = ''; card.innerHTML = '<div class="mystic-pattern">✧　✿　☾<br>♡　✦　♡</div><div class="mystic-card-center">R<br><small>P</small></div><div class="mystic-card-bottom">RANDOM PATRON</div>';
    $('#cardResult').innerHTML = '<b>Карта пока не выбрана</b><p>Нажми на кнопку, чтобы открыть своё послание.</p>';
  });

  // Mini games: guess a number
  function resetGuess() {
    guessSecret = randomInt(1, 20); guessAttempts = 5;
    $('#guessInput').value = ''; $('#guessInput').disabled = false; $('#guessButton').disabled = false;
    $('#guessMessage').textContent = 'У тебя 5 попыток. Поехали!';
  }
  $('#guessButton').addEventListener('click', () => {
    const value = Number.parseInt($('#guessInput').value, 10);
    if (!Number.isInteger(value) || value < 1 || value > 20) { $('#guessMessage').textContent = 'Введи целое число от 1 до 20.'; return; }
    guessAttempts--;
    if (value === guessSecret) {
      $('#guessMessage').textContent = `Угадал! Это было число ${guessSecret}. Отличная интуиция! ♡`;
      $('#guessInput').disabled = true; $('#guessButton').disabled = true;
      addHistory('Угадай число', `Угадано ${guessSecret}`, `Попыток осталось: ${guessAttempts}`); beep(820);
    } else if (guessAttempts <= 0) {
      $('#guessMessage').textContent = `Попытки закончились. Загаданное число — ${guessSecret}. Попробуешь ещё?`;
      $('#guessInput').disabled = true; $('#guessButton').disabled = true; beep(250);
    } else {
      $('#guessMessage').textContent = `${value < guessSecret ? 'Моё число больше ↑' : 'Моё число меньше ↓'} Осталось попыток: ${guessAttempts}.`;
      beep(value < guessSecret ? 530 : 430);
    }
  });
  $('#guessInput').addEventListener('keydown', e => { if (e.key === 'Enter') $('#guessButton').click(); });
  $('#newGuess').addEventListener('click', resetGuess);

  // Rock, paper, scissors
  const rps = { rock: { label: 'Камень', icon: '✊' }, scissors: { label: 'Ножницы', icon: '✌' }, paper: { label: 'Бумага', icon: '✋' } };
  const rpsWins = { rock: 'scissors', scissors: 'paper', paper: 'rock' };
  $$('[data-rps]').forEach(button => button.addEventListener('click', () => {
    const player = button.dataset.rps;
    const keys = Object.keys(rps); const computer = keys[randomInt(0, 2)];
    let result = player === computer ? 'Ничья!' : rpsWins[player] === computer ? 'Ты победил! ♡' : 'В этот раз победил компьютер.';
    $('#rpsResult').textContent = `${rps[player].icon} Ты — ${rps[player].label} · ${rps[computer].icon} Я — ${rps[computer].label}. ${result}`;
    addHistory('Камень, ножницы, бумага', result, `Ты: ${rps[player].label}; Random Patron: ${rps[computer].label}`);
    beep(result.startsWith('Ты победил') ? 800 : 500);
  }));

  const fortunes = [
    '«Впереди тебя ждёт интересная идея. Не забудь записать её!»',
    '«Сегодня хороший день, чтобы начать то, что давно откладывалось».',
    '«Маленькая победа тоже заслуживает праздника. Заметь её!»',
    '«Неожиданный разговор может подарить хорошее настроение».',
    '«Попробуй новый маршрут — иногда перемены начинаются с мелочей».',
    '«Твоя любознательность сегодня может привести к приятному открытию».',
    '«Удели время любимому делу. Оно того заслуживает».',
    '«Пусть сегодня будет на одну улыбку больше, чем вчера».'
  ];
  $('#fortuneButton').addEventListener('click', () => {
    const message = fortunes[randomInt(0, fortunes.length - 1)]; $('#fortuneMessage').textContent = message;
    addHistory('Предсказание дня', message, 'Послание Random Patron'); beep(760);
  });

  // Settings, visual palettes, and dark mode
  function applyTheme() {
    const dark = localStorage.getItem(STORAGE.theme) === 'dark';
    document.body.classList.toggle('dark', dark); $('#themeToggle').textContent = dark ? '☀' : '☾';
  }
  function applySkin(skin) {
    const validSkins = ['sakura', 'lavender', 'strawberry', 'midnight'];
    if (!validSkins.includes(skin)) skin = 'sakura';
    document.body.classList.remove('skin-lavender', 'skin-strawberry', 'skin-midnight');
    if (skin !== 'sakura') document.body.classList.add(`skin-${skin}`);
    localStorage.setItem(STORAGE.skin, skin);
    $$('[data-skin]').forEach(button => button.classList.toggle('active', button.dataset.skin === skin));
  }
  $$('[data-skin]').forEach(button => button.addEventListener('click', () => {
    applySkin(button.dataset.skin); showToast(`Тема «${button.querySelector('.theme-meta b').textContent}» применена ♡`); beep(660);
  }));
  $('#themeToggle').addEventListener('click', () => {
    localStorage.setItem(STORAGE.theme, document.body.classList.contains('dark') ? 'light' : 'dark'); applyTheme();
  });

  // Rotating visual-novel scenery for the home hero.
  const heroScenes = { day: 'assets/classroom.webp', sunset: 'assets/classroom.webp', night: 'assets/classroom.webp' };
  function setHeroScene(scene) {
    if (!heroScenes[scene]) scene = 'day';
    const image = $('[data-scene-image]');
    const hero = $('.hero-card');
    if (hero) hero.dataset.sceneMode = scene;
    if (image && image.getAttribute('src') !== heroScenes[scene]) {
      image.style.opacity = '.25';
      window.setTimeout(() => { image.src = heroScenes[scene]; image.style.opacity = '1'; }, 140);
    }
    $$('[data-scene]').forEach(button => {
      const active = button.dataset.scene === scene;
      button.classList.toggle('active', active);
      button.setAttribute('aria-pressed', String(active));
    });
    localStorage.setItem('randomPatronHeroScene', scene);
  }
  $$('[data-scene]').forEach(button => button.addEventListener('click', () => {
    setHeroScene(button.dataset.scene);
    showToast(`Сцена переключена: ${button.textContent.trim()} ♡`);
    beep(640);
  }));

  // Original browser-synthesized ambient melody. It starts only after an explicit click.
  const melodyNotes = [523.25, 659.25, 783.99, 659.25, 587.33, 698.46, 880.00, 698.46, 523.25, 587.33, 659.25, 783.99];
  function playAmbientNote(frequency) {
    if (!musicContext || musicContext.state === 'closed') return;
    const now = musicContext.currentTime;
    const oscillator = musicContext.createOscillator();
    const envelope = musicContext.createGain();
    oscillator.type = 'sine'; oscillator.frequency.setValueAtTime(frequency, now);
    envelope.gain.setValueAtTime(0.0001, now);
    envelope.gain.exponentialRampToValueAtTime(0.018, now + 0.06);
    envelope.gain.exponentialRampToValueAtTime(0.0001, now + 1.05);
    oscillator.connect(envelope); envelope.connect(musicContext.destination);
    oscillator.start(now); oscillator.stop(now + 1.1);
  }
  function scheduleAmbient() {
    if (!musicActive || !musicContext) return;
    playAmbientNote(melodyNotes[musicStep % melodyNotes.length]);
    musicStep++;
    musicTimer = window.setTimeout(scheduleAmbient, 520);
  }
  function updateMusicUI() {
    const player = $('.sidebar-player');
    if (player) player.classList.toggle('playing', musicActive);
    [$('#musicToggle'), $('#musicToggleHome')].filter(Boolean).forEach(button => {
      button.textContent = musicActive ? (button.id === 'musicToggleHome' ? 'Ⅱ Пауза' : 'Ⅱ') : (button.id === 'musicToggleHome' ? '▶ Слушать' : '▶');
      button.setAttribute('aria-pressed', String(musicActive));
      button.setAttribute('aria-label', musicActive ? 'Остановить фоновую мелодию' : 'Включить фоновую мелодию');
    });
    const status = $('#musicStatus');
    if (status) status.textContent = musicActive ? 'Играет · Весенний этюд' : 'Мелодия выключена';
  }
  async function toggleAmbientMusic() {
    if (musicActive) {
      musicActive = false; window.clearTimeout(musicTimer);
      const oldContext = musicContext; musicContext = null;
      try { if (oldContext && oldContext.state !== 'closed') await oldContext.close(); } catch { /* optional audio */ }
      updateMusicUI(); return;
    }
    try {
      const AudioContext = window.AudioContext || window.webkitAudioContext;
      if (!AudioContext) { showToast('В этом браузере нет поддержки аудио.'); return; }
      musicContext = new AudioContext();
      await musicContext.resume();
      musicStep = 0; musicActive = true; updateMusicUI(); scheduleAmbient();
      showToast('Включена мелодия «Весенний этюд» ♡');
    } catch { musicActive = false; updateMusicUI(); showToast('Не удалось запустить мелодию в этом браузере.'); }
  }
  $('#musicToggle').addEventListener('click', toggleAmbientMusic);
  $('#musicToggleHome').addEventListener('click', toggleAmbientMusic);
  document.addEventListener('visibilitychange', () => {
    if (document.hidden && musicActive) { window.clearTimeout(musicTimer); }
    else if (!document.hidden && musicActive) { if (musicContext && musicContext.state === 'suspended') musicContext.resume(); scheduleAmbient(); }
  });
  const modal = $('#settingsModal');
  $('#settingsOpen').addEventListener('click', () => { $('#motionToggle').checked = motionEnabled; $('#soundToggle').checked = soundEnabled; $('#fontScale').value = localStorage.getItem(STORAGE.font) || 'large'; modal.hidden = false; });
  const closeSettings = () => { modal.hidden = true; };
  $('#settingsClose').addEventListener('click', closeSettings);
  $('#settingsDone').addEventListener('click', () => {
    motionEnabled = $('#motionToggle').checked; soundEnabled = $('#soundToggle').checked;
    localStorage.setItem(STORAGE.motion, String(motionEnabled)); localStorage.setItem(STORAGE.sound, String(soundEnabled));
    const fontScale = $('#fontScale').value;
    document.body.classList.remove('font-large', 'font-larger');
    if (fontScale === 'large') document.body.classList.add('font-large');
    if (fontScale === 'larger') document.body.classList.add('font-larger');
    localStorage.setItem(STORAGE.font, fontScale);
    syncMotion(); closeSettings(); showToast('Настройки сохранены ♡');
  });
  modal.addEventListener('click', e => { if (e.target === modal) closeSettings(); });
  function syncMotion() {
    document.body.classList.toggle('no-motion', !motionEnabled);
    if (!motionEnabled) $('#petalLayer').innerHTML = '';
  }
  $('#clearHistory').addEventListener('click', () => {
    if (!history.length) { showToast('История уже пустая.'); return; }
    history = []; saveHistory(); renderHistory(); updateStats(); showToast('История очищена. Начнём заново!');
  });

  // Decorative falling petals
  function createPetal() {
    if (!motionEnabled || document.hidden) return;
    const layer = $('#petalLayer');
    if (layer.childElementCount > 16) return;
    const petal = document.createElement('span');
    petal.className = 'petal'; petal.textContent = ['✿', '❀', '♡', '✧'][randomInt(0, 3)];
    petal.style.left = `${Math.random() * 100}%`;
    petal.style.fontSize = `${10 + Math.random() * 10}px`;
    petal.style.animationDuration = `${9 + Math.random() * 9}s`;
    petal.style.setProperty('--drift', `${-60 + Math.random() * 120}px`);
    layer.appendChild(petal); setTimeout(() => petal.remove(), 19000);
  }
  if (motionEnabled && !window.matchMedia('(prefers-reduced-motion: reduce)').matches) {
    setInterval(createPetal, 1350); for (let i = 0; i < 5; i++) setTimeout(createPetal, i * 500);
  }

  // Initial state
  applyTheme();
  applySkin(localStorage.getItem(STORAGE.skin) || 'sakura');
  setHeroScene(localStorage.getItem('randomPatronHeroScene') || 'day');
  let savedFontScale = localStorage.getItem(STORAGE.font);
  if (!savedFontScale || savedFontScale === 'normal') { savedFontScale = 'large'; localStorage.setItem(STORAGE.font, 'large'); }
  if (savedFontScale === 'large') document.body.classList.add('font-large');
  if (savedFontScale === 'larger') document.body.classList.add('font-larger');
  updateMusicUI(); renderAchievements(false); syncMotion(); renderHistory(); updateStats(); resetGuess();
  const initialRoute = location.hash.slice(1);
  navigate(routeNames[initialRoute] ? initialRoute : 'home');
})();
