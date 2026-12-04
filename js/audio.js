/* ==========================================================================
   audio.js — звуки интерфейса и фоновая мелодия (всё синтезируется в браузере)
   Один общий AudioContext: создаётся только после первого клика пользователя.
   ========================================================================== */
(() => {
  'use strict';
  const RP = window.RP;
  let ctx = null, master, sfxBus, musicIn, analyser, noiseBuf;
  let musicOn = false, schedTimer = null, step = 0, nextTime = 0;

  function ensure() {
    if (ctx) { if (ctx.state === 'suspended') ctx.resume().catch(() => {}); return ctx; }
    const AC = window.AudioContext || window.webkitAudioContext;
    if (!AC) return null;
    ctx = new AC();
    master = ctx.createGain(); master.gain.value = RP.settings.get('volume');
    analyser = ctx.createAnalyser(); analyser.fftSize = 256; analyser.smoothingTimeConstant = 0.78;
    master.connect(analyser); analyser.connect(ctx.destination);
    sfxBus = ctx.createGain(); sfxBus.gain.value = 0.9; sfxBus.connect(master);

    // мелодия: сухой сигнал + реверберация + мягкое эхо
    musicIn = ctx.createGain(); musicIn.gain.value = 0;
    const dry = ctx.createGain(); dry.gain.value = 0.8;
    const verb = ctx.createConvolver(); verb.buffer = impulse(2.6, 2.4);
    const wet = ctx.createGain(); wet.gain.value = 0.55;
    const delay = ctx.createDelay(1.2); delay.delayTime.value = 0.44;
    const fb = ctx.createGain(); fb.gain.value = 0.3;
    const lp = ctx.createBiquadFilter(); lp.type = 'lowpass'; lp.frequency.value = 2400;
    musicIn.connect(dry); dry.connect(master);
    musicIn.connect(verb); verb.connect(wet); wet.connect(master);
    musicIn.connect(delay); delay.connect(lp); lp.connect(fb); fb.connect(delay); lp.connect(wet);

    noiseBuf = ctx.createBuffer(1, ctx.sampleRate, ctx.sampleRate);
    const data = noiseBuf.getChannelData(0);
    for (let i = 0; i < data.length; i++) data[i] = Math.random() * 2 - 1;
    return ctx;
  }
  function impulse(seconds, decay) {
    const len = ctx.sampleRate * seconds, buf = ctx.createBuffer(2, len, ctx.sampleRate);
    for (let c = 0; c < 2; c++) { const d = buf.getChannelData(c); for (let i = 0; i < len; i++) d[i] = (Math.random() * 2 - 1) * Math.pow(1 - i / len, decay); }
    return buf;
  }

  /* ---------- Примитивы ---------- */
  function tone({ f, f2, type = 'sine', dur = 0.15, vol = 0.1, delay = 0, attack = 0.006, dest }) {
    const t = ctx.currentTime + delay, osc = ctx.createOscillator(), g = ctx.createGain();
    osc.type = type; osc.frequency.setValueAtTime(f, t);
    if (f2) osc.frequency.exponentialRampToValueAtTime(f2, t + dur);
    g.gain.setValueAtTime(0.0001, t); g.gain.exponentialRampToValueAtTime(vol, t + attack); g.gain.exponentialRampToValueAtTime(0.0001, t + dur);
    osc.connect(g); g.connect(dest || sfxBus); osc.start(t); osc.stop(t + dur + 0.05);
  }
  function noise({ f = 2000, f2, q = 1, type = 'bandpass', dur = 0.12, vol = 0.12, delay = 0 }) {
    const t = ctx.currentTime + delay, src = ctx.createBufferSource(), flt = ctx.createBiquadFilter(), g = ctx.createGain();
    src.buffer = noiseBuf; flt.type = type; flt.Q.value = q; flt.frequency.setValueAtTime(f, t);
    if (f2) flt.frequency.exponentialRampToValueAtTime(f2, t + dur);
    g.gain.setValueAtTime(0.0001, t); g.gain.exponentialRampToValueAtTime(vol, t + 0.01); g.gain.exponentialRampToValueAtTime(0.0001, t + dur);
    src.connect(flt); flt.connect(g); g.connect(sfxBus); src.start(t, Math.random() * 0.5); src.stop(t + dur + 0.05);
  }

  const recipes = {
    click: () => tone({ f: 640, f2: 380, type: 'triangle', dur: 0.07, vol: 0.07 }),
    select: () => { tone({ f: 660, dur: 0.08, vol: 0.07, type: 'triangle' }); tone({ f: 880, dur: 0.12, vol: 0.06, delay: 0.06, type: 'triangle' }); },
    tick: (p = 0) => tone({ f: 1500 + p * 40, f2: 1100 + p * 40, type: 'triangle', dur: 0.035, vol: 0.06 }),
    pop: () => { noise({ f: 1800, q: 0.7, dur: 0.12, vol: 0.2 }); tone({ f: 430, f2: 110, dur: 0.15, vol: 0.12 }); },
    whoosh: () => noise({ f: 300, f2: 2600, q: 0.9, dur: 0.55, vol: 0.12 }),
    win: () => [1046.5, 1318.5, 1568, 2093].forEach((f, i) => tone({ f, dur: 0.55, vol: 0.075, delay: i * 0.075, type: 'sine' })),
    unlock: () => [784, 988, 1175, 1568, 1976].forEach((f, i) => tone({ f, dur: 0.6, vol: 0.07, delay: i * 0.09, type: 'triangle' })),
    dice: () => { for (let i = 0; i < 7; i++) { const d = i * 0.065 + Math.random() * 0.03; noise({ f: 2400 + Math.random() * 1500, q: 2, dur: 0.04, vol: 0.12, delay: d }); tone({ f: 170 + Math.random() * 60, dur: 0.04, vol: 0.05, delay: d }); } },
    land: () => { noise({ f: 900, q: 1.2, dur: 0.09, vol: 0.14 }); tone({ f: 200, f2: 120, dur: 0.1, vol: 0.09 }); },
    flip: () => { noise({ f: 5000, type: 'highpass', dur: 0.1, vol: 0.08 }); tone({ f: 900, f2: 1500, dur: 0.1, vol: 0.05, type: 'triangle' }); },
    coin: () => { tone({ f: 1760, dur: 0.7, vol: 0.07 }); tone({ f: 2637, dur: 0.55, vol: 0.05, delay: 0.01 }); },
    bad: () => tone({ f: 260, f2: 150, type: 'sawtooth', dur: 0.28, vol: 0.045 }),
    boom: () => { noise({ f: 900, type: 'lowpass', q: 0.5, dur: 0.45, vol: 0.32 }); tone({ f: 170, f2: 40, dur: 0.4, vol: 0.2 }); recipes.win(); },
    shake: () => { for (let i = 0; i < 5; i++) noise({ f: 1500, q: 1, dur: 0.07, vol: 0.09, delay: i * 0.13 }); },
  };

  RP.audio = {
    sfx(name, arg) {
      if (!RP.settings.get('sound')) return;
      if (!ensure()) return;
      try { recipes[name] && recipes[name](arg); } catch { /* звук необязателен */ }
    },
    /** тот же вызов, но не зависит от настройки (для явной кнопки музыки) */
    isMusicOn: () => musicOn,
    level(bars) { // массив из bars значений 0..1 для визуализатора
      if (!analyser) return null;
      const data = new Uint8Array(analyser.frequencyBinCount); analyser.getByteFrequencyData(data);
      const out = [], maxBin = 70;
      for (let i = 0; i < bars; i++) {
        const a = Math.floor(Math.pow(i / bars, 1.6) * maxBin) + 1, b = Math.max(a + 1, Math.floor(Math.pow((i + 1) / bars, 1.6) * maxBin) + 1);
        let sum = 0; for (let k = a; k < b; k++) sum += data[k]; out.push(sum / (b - a) / 255);
      }
      return out;
    },
    setVolume(v) { if (master) master.gain.setTargetAtTime(v, ctx.currentTime, 0.05); },

    /* ---------- Фоновая мелодия «Весенний этюд» ---------- */
    async toggleMusic(force) {
      const want = typeof force === 'boolean' ? force : !musicOn;
      if (want === musicOn) return musicOn;
      if (want) {
        if (!ensure()) return false;
        await ctx.resume().catch(() => {});
        musicOn = true; step = 0; nextTime = ctx.currentTime + 0.1;
        musicIn.gain.cancelScheduledValues(ctx.currentTime); musicIn.gain.setTargetAtTime(1, ctx.currentTime, 0.6);
        schedTimer = setInterval(schedule, 120); schedule();
      } else {
        musicOn = false; clearInterval(schedTimer);
        if (ctx) musicIn.gain.setTargetAtTime(0, ctx.currentTime, 0.25);
      }
      RP.bus.emit('music', musicOn);
      return musicOn;
    },
  };

  const mtof = (m) => 440 * Math.pow(2, (m - 69) / 12);
  const CHORDS = [[48, 52, 55, 59, 64], [45, 52, 57, 60, 64], [41, 48, 52, 57, 60], [43, 50, 55, 59, 62]];
  const ARP = [1, 3, 2, 4, 3, 2, 4, 3];
  const STEP = 60 / 78 / 2;

  function schedule() {
    if (!musicOn || !ctx) return;
    while (nextTime < ctx.currentTime + 0.6) { playStep(step, nextTime); nextTime += STEP; step++; }
  }
  function voice(freq, t, { type = 'sine', attack = 0.01, dur = 1, vol = 0.04, detune = 0 }) {
    const o = ctx.createOscillator(), g = ctx.createGain();
    o.type = type; o.frequency.value = freq; o.detune.value = detune;
    g.gain.setValueAtTime(0.0001, t); g.gain.exponentialRampToValueAtTime(vol, t + attack); g.gain.exponentialRampToValueAtTime(0.0001, t + dur);
    o.connect(g); g.connect(musicIn); o.start(t); o.stop(t + dur + 0.1);
  }
  function playStep(i, t) {
    const chord = CHORDS[Math.floor(i / 8) % CHORDS.length], pos = i % 8;
    if (pos === 0) {
      chord.slice(1).forEach((m, k) => { voice(mtof(m), t, { type: 'triangle', attack: 0.7, dur: 3.9, vol: 0.011, detune: k * 4 - 6 }); });
      voice(mtof(chord[0] - 12), t, { attack: 0.03, dur: 3.2, vol: 0.05 });
    }
    if (Math.random() < 0.9) {
      const m = chord[ARP[pos] % chord.length] + 12;
      voice(mtof(m), t, { attack: 0.008, dur: 1.1, vol: 0.042 });
      voice(mtof(m + 12), t, { type: 'triangle', attack: 0.008, dur: 0.6, vol: 0.01 });
    }
    if (pos === 4 && Math.random() < 0.4) voice(mtof(chord[2] + 24), t + STEP * 0.5, { attack: 0.01, dur: 2, vol: 0.018 });
  }
  document.addEventListener('visibilitychange', () => {
    if (!ctx) return;
    if (document.hidden) { clearInterval(schedTimer); }
    else if (musicOn) { nextTime = ctx.currentTime + 0.1; schedTimer = setInterval(schedule, 120); }
  });
  RP.bus.on('settings', ({ patch }) => { if ('volume' in patch) RP.audio.setVolume(patch.volume); });
})();
