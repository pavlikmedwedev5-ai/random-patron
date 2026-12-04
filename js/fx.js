/* ==========================================================================
   fx.js — визуальные эффекты: лепестки, искорки, конфетти (canvas),
   наклон карточек, рябь на кнопках, магнитные кнопки, появление блоков,
   печатающийся текст, анимация чисел
   ========================================================================== */
(() => {
  'use strict';
  const RP = window.RP, { $, $$ } = RP;
  const fx = (RP.fx = {});

  /* ---------- WAAPI-обёртка: при выключенных анимациях ничего не делает ---------- */
  const noop = { finished: Promise.resolve(), cancel() {}, finish() {} };
  fx.animate = (el, keyframes, options) => {
    if (!el || !RP.motion() || !el.animate) return noop;
    return el.animate(keyframes, { fill: 'both', ...options });
  };

  /* ---------- Цвета из текущей темы ---------- */
  let palette = ['#e8639f', '#9b84db', '#f7cf86', '#7cc3ab', '#f6bdd7'];
  function readPalette() {
    const cs = getComputedStyle(document.documentElement);
    const get = (n) => cs.getPropertyValue(n).trim();
    const list = [get('--accent'), get('--accent-2'), get('--gold'), get('--mint'), get('--w3'), get('--w1')].filter(Boolean);
    if (list.length) palette = list;
  }
  RP.bus.on('skin', () => requestAnimationFrame(readPalette));
  RP.bus.on('mode', () => requestAnimationFrame(readPalette));

  /* ---------- Canvas ---------- */
  const canvas = $('#fx');
  const g = canvas.getContext('2d');
  let W = 0, H = 0, DPR = 1, running = false, last = 0;
  const petals = [], sparks = [], bits = [];
  const pointer = { x: -999, y: -999, vx: 0, vy: 0 };

  function resize() {
    DPR = Math.min(window.devicePixelRatio || 1, 2);
    W = window.innerWidth; H = window.innerHeight;
    canvas.width = Math.round(W * DPR); canvas.height = Math.round(H * DPR);
    g.setTransform(DPR, 0, 0, DPR, 0, 0);
  }
  window.addEventListener('resize', RP.rafThrottle(resize));
  resize();

  const petalPath = new Path2D();
  petalPath.moveTo(0, 1); petalPath.bezierCurveTo(-0.9, 0.5, -1, -0.5, -0.45, -1);
  petalPath.quadraticCurveTo(-0.15, -0.8, 0, -0.55); petalPath.quadraticCurveTo(0.15, -0.8, 0.45, -1);
  petalPath.bezierCurveTo(1, -0.5, 0.9, 0.5, 0, 1);
  const starPath = new Path2D();
  starPath.moveTo(0, -1); starPath.quadraticCurveTo(0.12, -0.12, 1, 0); starPath.quadraticCurveTo(0.12, 0.12, 0, 1);
  starPath.quadraticCurveTo(-0.12, 0.12, -1, 0); starPath.quadraticCurveTo(-0.12, -0.12, 0, -1);
  const heartPath = new Path2D();
  heartPath.moveTo(0, 0.9); heartPath.bezierCurveTo(-1.3, 0, -1, -1, 0, -0.4); heartPath.bezierCurveTo(1, -1, 1.3, 0, 0, 0.9);

  const petalTarget = () => (RP.finePointer ? 16 : 8);
  function spawnPetal(initial = false) {
    petals.push({
      x: Math.random() * W, y: initial ? Math.random() * H : -20, s: 5 + Math.random() * 6,
      vy: 0.35 + Math.random() * 0.55, vx: 0, sway: 0.4 + Math.random() * 0.9, phase: Math.random() * 6.28,
      rot: Math.random() * 6.28, vr: (Math.random() - 0.5) * 0.03, flip: Math.random() * 6.28,
      col: palette[Math.floor(Math.random() * 3) % palette.length], a: 0.4 + Math.random() * 0.35,
    });
  }

  fx.confetti = (x = W / 2, y = H / 2, { count = 80, power = 9, angle = -Math.PI / 2, spread = Math.PI * 1.1, gravity = 0.2 } = {}) => {
    if (!RP.canParticles()) return;
    for (let i = 0; i < count; i++) {
      const a = angle + (Math.random() - 0.5) * spread, v = power * (0.4 + Math.random() * 0.8);
      bits.push({
        x, y, vx: Math.cos(a) * v, vy: Math.sin(a) * v, g: gravity, rot: Math.random() * 6.28, vr: (Math.random() - 0.5) * 0.4,
        w: 6 + Math.random() * 7, h: 4 + Math.random() * 5, shape: ['rect', 'circle', 'heart', 'star'][Math.floor(Math.random() * 4)],
        col: palette[Math.floor(Math.random() * palette.length)], life: 0, max: 130 + Math.random() * 90, flip: Math.random() * 6.28,
      });
    }
    start();
  };
  fx.confettiAt = (el, opts) => {
    if (!el) return fx.confetti(undefined, undefined, opts);
    const r = el.getBoundingClientRect();
    fx.confetti(r.left + r.width / 2, r.top + r.height / 2, opts);
  };
  fx.rain = (count = 120) => {
    if (!RP.canParticles()) return;
    for (let i = 0; i < count; i++) setTimeout(() => fx.confetti(Math.random() * W, -10, { count: 2, power: 2, angle: Math.PI / 2, spread: 0.6, gravity: 0.12 }), i * 14);
  };
  fx.sparkBurst = (x, y, n = 9) => {
    if (!RP.motion()) return;
    for (let i = 0; i < n; i++) {
      const a = (i / n) * 6.28 + Math.random() * 0.5, v = 1.5 + Math.random() * 2.6;
      sparks.push({ x, y, vx: Math.cos(a) * v, vy: Math.sin(a) * v, s: 4 + Math.random() * 6, rot: Math.random() * 3, life: 0, max: 28 + Math.random() * 18, col: palette[i % palette.length], drag: 0.93 });
    }
    start();
  };

  function drawShape(p, alpha) {
    g.save(); g.translate(p.x, p.y); g.rotate(p.rot); g.globalAlpha = alpha; g.fillStyle = p.col;
    if (p.shape === 'rect') { g.scale(1, Math.cos(p.flip)); g.fillRect(-p.w / 2, -p.h / 2, p.w, p.h); }
    else if (p.shape === 'circle') { g.beginPath(); g.arc(0, 0, p.h / 1.6, 0, 6.283); g.fill(); }
    else if (p.shape === 'heart') { g.scale(p.h * 0.9, p.h * 0.9); g.fill(heartPath); }
    else { g.scale(p.w * 0.8, p.w * 0.8); g.fill(starPath); }
    g.restore();
  }

  function frame(ts) {
    const dt = Math.min(2.2, (ts - last) / 16.67 || 1); last = ts;
    g.clearRect(0, 0, W, H);

    const wantPetals = RP.canParticles() && !document.hidden;
    if (wantPetals && petals.length < petalTarget() && Math.random() < 0.04) spawnPetal();
    const pw = Math.hypot(pointer.vx, pointer.vy);
    for (let i = petals.length - 1; i >= 0; i--) {
      const p = petals[i];
      p.phase += 0.012 * dt; p.flip += 0.03 * dt;
      p.vx += (Math.sin(p.phase) * p.sway * 0.04 - p.vx * 0.02) * dt;
      if (pw > 3) { const dx = p.x - pointer.x, dy = p.y - pointer.y, d2 = dx * dx + dy * dy; if (d2 < 22000) { const f = (1 - d2 / 22000) * 0.12; p.vx += pointer.vx * f * 0.1; p.vy += pointer.vy * f * 0.04; } }
      p.vy += (0.5 - p.vy) * 0.01;
      p.x += p.vx * dt + Math.sin(p.phase) * 0.6; p.y += p.vy * dt; p.rot += p.vr * dt;
      if (p.y > H + 30 || p.x < -50 || p.x > W + 50 || !wantPetals) { if (!wantPetals) p.a -= 0.02; if (p.y > H + 30 || p.a <= 0 || p.x < -50 || p.x > W + 50) { petals.splice(i, 1); continue; } }
      g.save(); g.translate(p.x, p.y); g.rotate(p.rot); g.scale(p.s, p.s * Math.max(0.35, Math.abs(Math.cos(p.flip)))); g.globalAlpha = p.a; g.fillStyle = p.col; g.fill(petalPath); g.restore();
    }
    pointer.vx *= 0.85; pointer.vy *= 0.85;

    for (let i = sparks.length - 1; i >= 0; i--) {
      const s = sparks[i]; s.life += dt;
      if (s.life > s.max) { sparks.splice(i, 1); continue; }
      s.x += s.vx * dt; s.y += s.vy * dt; s.vx *= s.drag ** dt; s.vy = s.vy * s.drag ** dt + 0.02 * dt; s.rot += 0.08 * dt;
      const k = 1 - s.life / s.max;
      g.save(); g.translate(s.x, s.y); g.rotate(s.rot); g.scale(s.s * k + 1, s.s * k + 1); g.globalAlpha = k; g.fillStyle = s.col; g.shadowColor = s.col; g.shadowBlur = 8; g.fill(starPath); g.restore();
    }
    for (let i = bits.length - 1; i >= 0; i--) {
      const b = bits[i]; b.life += dt;
      if (b.life > b.max || b.y > H + 40) { bits.splice(i, 1); continue; }
      b.vx *= 0.985 ** dt; b.vy = b.vy * 0.985 ** dt + b.g * dt; b.x += b.vx * dt; b.y += b.vy * dt; b.rot += b.vr * dt; b.flip += 0.18 * dt;
      drawShape(b, Math.min(1, (b.max - b.life) / 30));
    }

    if (wantPetals || petals.length || sparks.length || bits.length) requestAnimationFrame(frame); else running = false;
  }
  function start() { if (running) return; running = true; last = performance.now(); requestAnimationFrame(frame); }
  fx.start = start;
  document.addEventListener('visibilitychange', () => { if (!document.hidden) start(); });

  /* ---------- Указатель: след из искорок, ветер для лепестков, параллакс ---------- */
  let lastSpark = { x: 0, y: 0 };
  let heroEl = null, heroRaf = 0, heroEvent = null;
  document.addEventListener('pointermove', (e) => {
    if (e.pointerType === 'touch') return;
    pointer.vx = e.clientX - pointer.x; pointer.vy = e.clientY - pointer.y; pointer.x = e.clientX; pointer.y = e.clientY;
    if (RP.settings.get('trail') && RP.motion() && Math.hypot(e.clientX - lastSpark.x, e.clientY - lastSpark.y) > 22) {
      lastSpark = { x: e.clientX, y: e.clientY };
      sparks.push({ x: e.clientX, y: e.clientY, vx: (Math.random() - 0.5) * 0.8, vy: Math.random() * 0.6, s: 3 + Math.random() * 4, rot: Math.random() * 3, life: 0, max: 30, col: palette[Math.floor(Math.random() * palette.length)], drag: 0.96 });
      if (sparks.length > 70) sparks.shift();
      start();
    }
    if (heroEl) {
      const r = heroEl.getBoundingClientRect();
      if (e.clientX >= r.left && e.clientX <= r.right && e.clientY >= r.top && e.clientY <= r.bottom) {
        heroEvent = { x: ((e.clientX - r.left) / r.width - 0.5) * 2, y: ((e.clientY - r.top) / r.height - 0.5) * 2 };
        if (!heroRaf) heroRaf = requestAnimationFrame(() => { heroRaf = 0; heroEl.style.setProperty('--px', heroEvent.x.toFixed(3)); heroEl.style.setProperty('--py', heroEvent.y.toFixed(3)); });
      } else if (heroEvent) { heroEvent = null; heroEl.style.setProperty('--px', 0); heroEl.style.setProperty('--py', 0); }
    }
  }, { passive: true });
  fx.bindParallax = (el) => { heroEl = el; };

  /* ---------- Наклон карточек ---------- */
  let tiltEl = null, tiltEvt = null, tiltRaf = 0;
  const tiltRelease = (el) => { el.classList.remove('is-tilting'); ['--rx', '--ry', '--lift'].forEach((p) => el.style.removeProperty(p)); };
  function tiltApply() {
    tiltRaf = 0; if (!tiltEl || !tiltEvt) return;
    const r = tiltEl.getBoundingClientRect(), x = (tiltEvt.clientX - r.left) / r.width, y = (tiltEvt.clientY - r.top) / r.height;
    tiltEl.style.setProperty('--ry', ((x - 0.5) * 13).toFixed(2) + 'deg');
    tiltEl.style.setProperty('--rx', ((0.5 - y) * 11).toFixed(2) + 'deg');
    tiltEl.style.setProperty('--mx', (x * 100).toFixed(1) + '%'); tiltEl.style.setProperty('--my', (y * 100).toFixed(1) + '%');
    tiltEl.style.setProperty('--lift', '-7px');
  }
  document.addEventListener('pointermove', (e) => {
    if (e.pointerType === 'touch' || !RP.motion()) return;
    const t = e.target.closest && e.target.closest('[data-tilt]');
    if (t !== tiltEl) { if (tiltEl) tiltRelease(tiltEl); tiltEl = t; if (t) t.classList.add('is-tilting'); }
    if (!tiltEl) return; tiltEvt = e; if (!tiltRaf) tiltRaf = requestAnimationFrame(tiltApply);
  }, { passive: true });
  document.addEventListener('pointerleave', () => { if (tiltEl) { tiltRelease(tiltEl); tiltEl = null; } }, true);
  window.addEventListener('blur', () => { if (tiltEl) { tiltRelease(tiltEl); tiltEl = null; } });

  /* ---------- Рябь на кнопках + искорки при нажатии ---------- */
  document.addEventListener('pointerdown', (e) => {
    const btn = e.target.closest && e.target.closest('.btn');
    if (!btn || btn.disabled || !RP.motion()) return;
    const r = btn.getBoundingClientRect(), size = Math.max(r.width, r.height) * 2.2;
    const rip = document.createElement('span'); rip.className = 'ripple';
    rip.style.cssText = `width:${size}px;height:${size}px;left:${e.clientX - r.left - size / 2}px;top:${e.clientY - r.top - size / 2}px`;
    btn.appendChild(rip); setTimeout(() => rip.remove(), 750);
    if (btn.classList.contains('btn--primary')) fx.sparkBurst(e.clientX, e.clientY, 7);
  });

  /* ---------- Магнитные кнопки ---------- */
  let magEl = null;
  document.addEventListener('pointermove', (e) => {
    if (e.pointerType === 'touch' || !RP.motion()) return;
    const m = e.target.closest && e.target.closest('[data-magnetic]');
    if (m !== magEl && magEl) { magEl.style.translate = ''; }
    magEl = m;
    if (!m) return;
    const r = m.getBoundingClientRect();
    m.style.translate = `${((e.clientX - r.left) / r.width - 0.5) * 10}px ${((e.clientY - r.top) / r.height - 0.5) * 8}px`;
  }, { passive: true });
  document.addEventListener('pointerleave', () => { if (magEl) { magEl.style.translate = ''; magEl = null; } }, true);

  /* ---------- Появление блоков при прокрутке ---------- */
  const seen = new WeakSet();
  const io = 'IntersectionObserver' in window ? new IntersectionObserver((entries) => {
    entries.forEach((en) => {
      if (!en.isIntersecting) return;
      io.unobserve(en.target);
      const el = en.target;
      el.classList.add('in');
      const wait = 900 + (parseFloat(el.style.getPropertyValue('--i')) || 0) * 70;
      setTimeout(() => { el.classList.remove('reveal', 'in'); }, wait); // дальше элемент живёт со своими стилями/переходами
    });
  }, { threshold: 0.08, rootMargin: '0px 0px -4% 0px' }) : null;

  fx.prepareReveal = (root) => {
    const items = $$('[data-rv]', root).filter((el) => el.offsetParent !== null || true);
    items.forEach((el, i) => { el.classList.add('reveal'); el.classList.remove('in'); el.style.setProperty('--i', Math.min(i, 14)); });
    return items;
  };
  fx.playReveal = (root) => {
    const items = $$('[data-rv]', root);
    if (!io || !RP.motion()) { items.forEach((el) => el.classList.remove('reveal', 'in')); return; }
    items.forEach((el) => { io.unobserve(el); io.observe(el); });
  };
  fx.initReveal = () => { $$('.reveal').forEach((el) => { el.dataset.rv = '1'; }); };

  /* ---------- Печатающийся текст ---------- */
  fx.type = (el, text, { speed = 22, onStart, onEnd } = {}) => {
    if (!el) return Promise.resolve();
    el._typeToken = (el._typeToken || 0) + 1; const token = el._typeToken;
    onStart && onStart();
    if (!RP.motion()) { el.textContent = text; el.classList.remove('is-typing'); onEnd && onEnd(); return Promise.resolve(); }
    el.textContent = ''; el.classList.add('is-typing');
    return new Promise((resolve) => {
      let i = 0;
      const tick = () => {
        if (el._typeToken !== token) return resolve();
        i++; el.textContent = text.slice(0, i);
        if (i >= text.length) { el.classList.remove('is-typing'); onEnd && onEnd(); return resolve(); }
        setTimeout(tick, speed + Math.random() * 14);
      };
      tick();
    });
  };

  /* ---------- Анимация числа ---------- */
  fx.countTo = (el, to, { duration = 900, format = (v) => v.toLocaleString('ru-RU') } = {}) => {
    if (!el) return;
    const from = Number(el.dataset.v || 0); el.dataset.v = to;
    if (!RP.motion() || from === to) { el.textContent = format(to); return; }
    const t0 = performance.now(); el._countTok = (el._countTok || 0) + 1; const tok = el._countTok;
    const step = (now) => {
      if (el._countTok !== tok) return;
      const k = Math.min(1, (now - t0) / duration), e = 1 - Math.pow(1 - k, 3);
      el.textContent = format(Math.round(from + (to - from) * e));
      if (k < 1) requestAnimationFrame(step);
    };
    requestAnimationFrame(step);
  };

  /* ---------- Россыпь искр в контейнере ---------- */
  fx.sparkField = (container, n = 10, colors = ['#fff', '#ffe8a8', '#ffd1ea']) => {
    if (!container) return;
    for (let i = 0; i < n; i++) {
      const s = document.createElementNS('http://www.w3.org/2000/svg', 'svg');
      s.setAttribute('class', 'i spark'); s.setAttribute('aria-hidden', 'true');
      s.innerHTML = '<use href="#i-spark-f"/>';
      s.style.cssText = `--x:${(Math.random() * 96).toFixed(1)}%;--y:${(Math.random() * 90).toFixed(1)}%;--s:${(0.6 + Math.random() * 1.3).toFixed(2)}rem;--d:${(2.4 + Math.random() * 3).toFixed(1)}s;--dl:${(-Math.random() * 5).toFixed(1)}s;--c:${colors[i % colors.length]};fill:currentColor;stroke:none`;
      container.appendChild(s);
    }
  };

  /* ---------- Прокрутка: полоска, залипающая шапка, кнопка «наверх» ---------- */
  const bar = $('#scrollProgress'), topbar = $('#topbar'), toTop = $('#toTop');
  const onScroll = RP.rafThrottle(() => {
    const y = window.scrollY, max = document.documentElement.scrollHeight - window.innerHeight;
    bar.style.transform = `scaleX(${max > 0 ? Math.min(1, y / max) : 0})`;
    topbar.classList.toggle('is-stuck', y > 8);
    toTop.classList.toggle('is-shown', y > 700);
  });
  window.addEventListener('scroll', onScroll, { passive: true });
  toTop.addEventListener('click', () => window.scrollTo({ top: 0, behavior: RP.motion() ? 'smooth' : 'auto' }));

  fx.init = () => { readPalette(); if (RP.canParticles()) { for (let i = 0; i < petalTarget() / 2; i++) spawnPetal(true); } start(); };
  RP.bus.on('settings', () => { readPalette(); start(); });
})();
