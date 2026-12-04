/* ==========================================================================
   core.js — ядро: утилиты, честный рандом, хранилище, шина событий, настройки
   Все модули регистрируются в глобальном пространстве имён RP.
   ========================================================================== */
(() => {
  'use strict';
  const RP = (window.RP = window.RP || {});

  /* ---------- DOM-помощники ---------- */
  RP.$ = (selector, root = document) => root.querySelector(selector);
  RP.$$ = (selector, root = document) => Array.from(root.querySelectorAll(selector));
  RP.esc = (value) => String(value).replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
  RP.icon = (name, cls = '') => `<svg class="i ${cls}" aria-hidden="true"><use href="#i-${name}"/></svg>`;
  RP.html = (markup) => { const t = document.createElement('template'); t.innerHTML = markup.trim(); return t.content.firstElementChild; };
  RP.clamp = (v, min, max) => Math.min(max, Math.max(min, v));
  RP.sleep = (ms) => new Promise((resolve) => setTimeout(resolve, ms));
  RP.plural = (n, [one, few, many]) => {
    const a = Math.abs(n) % 100, b = a % 10;
    return a > 10 && a < 20 ? many : b > 1 && b < 5 ? few : b === 1 ? one : many;
  };
  RP.rafThrottle = (fn) => { let queued = false; return (...args) => { if (queued) return; queued = true; requestAnimationFrame(() => { queued = false; fn(...args); }); }; };
  RP.isTyping = (el) => !!el && (/^(INPUT|TEXTAREA|SELECT)$/.test(el.tagName) || el.isContentEditable);

  /* ---------- Честный рандом (crypto.getRandomValues) ---------- */
  const buf32 = new Uint32Array(2);
  const cryptoOK = !!(window.crypto && crypto.getRandomValues);
  const rand = {
    /** число в [0, 1) с 53 битами случайности */
    float() {
      if (!cryptoOK) return Math.random();
      crypto.getRandomValues(buf32);
      return (buf32[0] * 2097152 + (buf32[1] >>> 11)) / 9007199254740992;
    },
    /** целое в [min, max] без смещения (rejection sampling для малых диапазонов) */
    int(min, max) {
      if (min > max) [min, max] = [max, min];
      const range = max - min + 1;
      if (!cryptoOK || range > 4294967296) return Math.floor(rand.float() * range) + min;
      const limit = Math.floor(4294967296 / range) * range;
      let x;
      do { crypto.getRandomValues(buf32); x = buf32[0]; } while (x >= limit);
      return min + (x % range);
    },
    pick: (arr) => arr[rand.int(0, arr.length - 1)],
    chance: (p) => rand.float() < p,
    shuffle(arr) {
      const a = arr.slice();
      for (let i = a.length - 1; i > 0; i--) { const j = rand.int(0, i); [a[i], a[j]] = [a[j], a[i]]; }
      return a;
    },
    sample: (arr, n) => rand.shuffle(arr).slice(0, n),
    /** n разных целых из [min, max] (частичный Фишер–Йейтс для больших, Set для малых долей) */
    uniqueInts(min, max, n) {
      const range = max - min + 1;
      if (n > range) throw new RangeError('Недостаточно разных чисел');
      if (range <= 5000) { const pool = Array.from({ length: range }, (_, i) => min + i); for (let i = 0; i < n; i++) { const j = rand.int(i, range - 1); [pool[i], pool[j]] = [pool[j], pool[i]]; } return pool.slice(0, n); }
      const set = new Set(); while (set.size < n) set.add(rand.int(min, max)); return [...set];
    },
  };
  RP.rand = rand;

  /** Предсказуемый генератор по строке (для «удачи дня») */
  RP.seeded = (seedText) => {
    let h = 1779033703 ^ seedText.length;
    for (let i = 0; i < seedText.length; i++) { h = Math.imul(h ^ seedText.charCodeAt(i), 3432918353); h = (h << 13) | (h >>> 19); }
    let a = h >>> 0;
    return () => { a |= 0; a = (a + 0x6d2b79f5) | 0; let t = Math.imul(a ^ (a >>> 15), 1 | a); t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t; return ((t ^ (t >>> 14)) >>> 0) / 4294967296; };
  };

  /* ---------- Хранилище (с запасным вариантом, если localStorage недоступен) ---------- */
  const memory = new Map();
  RP.store = {
    get(key, fallback = null) {
      try { const raw = localStorage.getItem(key); if (raw === null) return memory.has(key) ? memory.get(key) : fallback; const v = JSON.parse(raw); return v ?? fallback; }
      catch { return memory.has(key) ? memory.get(key) : fallback; }
    },
    raw(key) { try { return localStorage.getItem(key); } catch { return null; } },
    set(key, value) { memory.set(key, value); try { localStorage.setItem(key, JSON.stringify(value)); } catch { /* приватный режим */ } },
    remove(key) { memory.delete(key); try { localStorage.removeItem(key); } catch { /* ignore */ } },
  };

  /* ---------- Шина событий ---------- */
  const listeners = new Map();
  RP.bus = {
    on(name, fn) { if (!listeners.has(name)) listeners.set(name, new Set()); listeners.get(name).add(fn); return () => listeners.get(name).delete(fn); },
    emit(name, data) { (listeners.get(name) || []).forEach((fn) => { try { fn(data); } catch (err) { console.error(`[bus:${name}]`, err); } }); },
  };

  /* ---------- Настройки ---------- */
  const SETTINGS_KEY = 'randomPatronSettings';
  const reduced = !!(window.matchMedia && matchMedia('(prefers-reduced-motion: reduce)').matches);
  const finePointer = !!(window.matchMedia && matchMedia('(hover: hover) and (pointer: fine)').matches);
  const prefersDark = !!(window.matchMedia && matchMedia('(prefers-color-scheme: dark)').matches);
  const SKINS = ['sakura', 'lavender', 'strawberry', 'midnight', 'mint', 'sunset'];
  const defaults = () => ({ mode: prefersDark ? 'dark' : 'light', skin: 'sakura', text: 'large', motion: !reduced, particles: true, trail: finePointer, sound: false, volume: 0.6, scene: 'day', modeBeforeMidnight: null });

  let current = (() => {
    const saved = RP.store.get(SETTINGS_KEY, null);
    const base = defaults();
    if (saved && typeof saved === 'object') return { ...base, ...saved };
    // миграция со старой версии сайта
    const legacy = (k) => RP.store.raw(k);
    if (legacy('randomPatronTheme')) base.mode = legacy('randomPatronTheme') === 'dark' ? 'dark' : 'light';
    if (legacy('randomPatronSkin')) base.skin = legacy('randomPatronSkin');
    if (legacy('randomPatronFont') === 'larger') base.text = 'larger';
    if (legacy('randomPatronMotion') === 'false') base.motion = false;
    if (legacy('randomPatronSound') === 'true') base.sound = true;
    if (legacy('randomPatronHeroScene')) base.scene = legacy('randomPatronHeroScene');
    return base;
  })();
  if (!SKINS.includes(current.skin)) current.skin = 'sakura';

  function applySettings() {
    const root = document.documentElement;
    root.dataset.mode = current.mode;
    root.dataset.skin = current.skin;
    root.dataset.text = current.text;
    root.dataset.motion = current.motion ? 'on' : 'off';
    const meta = document.querySelector('meta[name="theme-color"]');
    if (meta) meta.content = current.mode === 'dark' ? '#241a2e' : '#ffeef7';
  }
  RP.SKINS = SKINS;
  RP.settings = {
    get: (key) => current[key],
    all: () => ({ ...current }),
    set(patch) {
      const prev = current;
      current = { ...current, ...patch };
      RP.store.set(SETTINGS_KEY, current);
      applySettings();
      RP.bus.emit('settings', { prev, next: current, patch });
      if ('mode' in patch && patch.mode !== prev.mode) RP.bus.emit('mode', current.mode);
      if ('skin' in patch && patch.skin !== prev.skin) RP.bus.emit('skin', current.skin);
    },
    reset() { current = defaults(); RP.store.set(SETTINGS_KEY, current); applySettings(); RP.bus.emit('settings', { prev: current, next: current, patch: {} }); RP.bus.emit('mode', current.mode); RP.bus.emit('skin', current.skin); },
  };
  RP.motion = () => current.motion;
  RP.canParticles = () => current.motion && current.particles;
  RP.finePointer = finePointer;
  applySettings();

  /* ---------- Реестр инструментов ---------- */
  RP.TOOLS = {
    wheel: { label: 'Колесо фортуны', icon: 'wheel', route: 'wheel' },
    numbers: { label: 'Случайные числа', icon: 'hash', route: 'numbers' },
    dice: { label: 'Кубики', icon: 'dice', route: 'dice' },
    picker: { label: 'Выбор и команды', icon: 'shuffle', route: 'picker' },
    coin: { label: 'Монетка', icon: 'coin', route: 'coin' },
    cards: { label: 'Карты настроения', icon: 'cards', route: 'cards' },
    roulette: { label: 'Рулетка-хлопушка', icon: 'party', route: 'roulette' },
    guess: { label: 'Угадай число', icon: 'compass', route: 'games' },
    rps: { label: 'Камень, ножницы, бумага', icon: 'gamepad', route: 'games' },
    ball8: { label: 'Магический шар', icon: 'ball', route: 'games' },
    fortune: { label: 'Предсказание дня', icon: 'spark', route: 'games' },
  };
  RP.ROUTES = {
    home: 'Главная', wheel: 'Колесо фортуны', numbers: 'Случайные числа', dice: 'Кубики', picker: 'Выбор и команды', coin: 'Орёл или решка',
    cards: 'Карты настроения', roulette: 'Рулетка-хлопушка', games: 'Мини-игры', gallery: 'Галерея', themes: 'Темы оформления',
    achievements: 'Достижения', history: 'История', about: 'О проекте',
  };

  /* ---------- Прочее ---------- */
  RP.copy = async (text) => {
    try { await navigator.clipboard.writeText(text); return true; }
    catch {
      try { const ta = Object.assign(document.createElement('textarea'), { value: text }); ta.style.cssText = 'position:fixed;opacity:0'; document.body.appendChild(ta); ta.select(); const ok = document.execCommand('copy'); ta.remove(); return ok; }
      catch { return false; }
    }
  };
  RP.fmtTime = (iso) => {
    const d = new Date(iso), diff = (Date.now() - d.getTime()) / 1000;
    if (diff < 45) return 'только что';
    if (diff < 3600) { const m = Math.round(diff / 60); return `${m} ${RP.plural(m, ['минуту', 'минуты', 'минут'])} назад`; }
    return d.toLocaleTimeString('ru-RU', { hour: '2-digit', minute: '2-digit' });
  };
  RP.dayLabel = (iso) => {
    const d = new Date(iso), t = new Date();
    const key = (x) => `${x.getFullYear()}-${x.getMonth()}-${x.getDate()}`;
    const y = new Date(t); y.setDate(t.getDate() - 1);
    if (key(d) === key(t)) return 'Сегодня';
    if (key(d) === key(y)) return 'Вчера';
    return d.toLocaleDateString('ru-RU', { day: 'numeric', month: 'long' });
  };
})();
