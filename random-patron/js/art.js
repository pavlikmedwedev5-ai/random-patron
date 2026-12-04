/* ==========================================================================
   art.js — генераторы графики: колесо, барабан, монета, кубики, мини-картинки
   ========================================================================== */
(() => {
  'use strict';
  const RP = window.RP, { esc, icon } = RP;
  const art = (RP.art = {});

  const polar = (r, deg) => { const a = (deg * Math.PI) / 180; return [r * Math.sin(a), -r * Math.cos(a)]; };
  const f2 = (n) => n.toFixed(2);

  /* ---------- Колесо фортуны ---------- */
  art.wheel = (items) => {
    const n = Math.max(items.length, 2), step = 360 / n, R = 97;
    const fs = n <= 6 ? 8.2 : n <= 10 ? 7.2 : n <= 14 ? 6.2 : n <= 18 ? 5.2 : 4.4;
    const maxChars = Math.floor(66 / (fs * 0.56));
    let s = '<svg viewBox="-112 -112 224 224" aria-hidden="true">';
    s += '<circle r="111" fill="#fff"/><circle r="108" fill="none" stroke="var(--accent)" stroke-opacity=".35" stroke-width="1.2"/>';
    s += '<g class="bulbs">';
    for (let i = 0; i < 24; i++) { const [x, y] = polar(103.5, i * 15); s += `<circle class="bulb" cx="${f2(x)}" cy="${f2(y)}" r="2.3"/>`; }
    s += '</g><g class="slices">';
    for (let i = 0; i < n; i++) {
      const [x1, y1] = polar(R, i * step), [x2, y2] = polar(R, (i + 1) * step);
      let k = (i % 8) + 1; if (i === n - 1 && n > 1 && i % 8 === 0) k = 5;
      s += `<path class="wslice" data-i="${i}" style="fill:var(--w${k})" d="M0 0L${f2(x1)} ${f2(y1)}A${R} ${R} 0 0 1 ${f2(x2)} ${f2(y2)}Z"/>`;
    }
    s += '</g><circle r="97" fill="url(#shine)" pointer-events="none"/><g class="labels">';
    for (let i = 0; i < items.length; i++) {
      const mid = (i + 0.5) * step; let t = String(items[i]);
      if (t.length > maxChars) t = t.slice(0, maxChars - 1).trimEnd() + '…';
      const flip = mid > 180 && mid < 360; // на левой половине читаем текст «к центру», чтобы он не был вверх ногами
      s += `<text class="wlabel" transform="rotate(${f2(flip ? mid + 90 : mid - 90)})" x="${flip ? -(R - 7) : R - 7}" y="0" text-anchor="${flip ? 'start' : 'end'}" dominant-baseline="central" style="font-size:${fs}px">${esc(t)}</text>`;
    }
    s += '</g><circle class="wheel-hub" r="14"/><circle r="5" fill="#fff" opacity=".85"/></svg>';
    return s;
  };

  /* ---------- Барабан рулетки ---------- */
  art.drum = (numbers = true) => {
    let s = '<svg viewBox="-112 -112 224 224" aria-hidden="true"><circle r="109" fill="#fff"/>';
    s += '<circle r="101" fill="var(--accent-soft)" stroke="var(--accent)" stroke-width="3"/>';
    s += '<circle r="88" fill="none" stroke="var(--line-strong)" stroke-width="1.6" stroke-dasharray="3 6"/>';
    for (let i = 0; i < 6; i++) {
      const [x, y] = polar(58, i * 60);
      s += `<g class="chamber" data-i="${i}"><circle class="hole" cx="${f2(x)}" cy="${f2(y)}" r="27"/><circle cx="${f2(x)}" cy="${f2(y)}" r="19" fill="rgb(120 60 110 / .08)"/>`;
      if (numbers) s += `<text x="${f2(x)}" y="${f2(y)}" text-anchor="middle" dominant-baseline="central" style="font:800 13px var(--font-display);fill:var(--accent-strong);opacity:.7">${i + 1}</text>`;
      s += '</g>';
      const [dx, dy] = polar(91, i * 60 + 30); s += `<circle cx="${f2(dx)}" cy="${f2(dy)}" r="3" fill="var(--accent)" opacity=".5"/>`;
    }
    return s + '<circle class="hub" r="16"/><circle r="5.5" fill="#fff" opacity=".9"/></svg>';
  };

  /* ---------- Кубики ---------- */
  art.cube = (size = '5rem') => {
    const face = (n) => `<div class="face f${n}" data-n="${n}">${'<i></i>'.repeat(n)}</div>`;
    return `<div class="die3d" style="--sz:${size}"><div class="cube">${[1, 2, 3, 4, 5, 6].map(face).join('')}</div><i class="die-shadow"></i></div>`;
  };
  const SHAPES = {
    4: ['50,8 94,86 6,86', 'M50 8V62M6 86 50 62 94 86'],
    8: ['50,4 92,50 50,96 8,50', 'M8 50H92M50 4 30 50 50 96M50 4 70 50 50 96'],
    10: ['50,3 94,40 50,97 6,40', 'M6 40 50 58 94 40M50 58V97M50 3V58'],
    12: ['50,4 95,37 78,92 22,92 5,37', 'M50 26 74 44 65 72H35L26 44ZM50 4V26M95 37 74 44M78 92 65 72M22 92 35 72M5 37 26 44'],
    20: ['50,3 92,27 92,73 50,97 8,73 8,27', 'M50 24 76 69H24ZM50 24V3M76 69 92 73M24 69 8 73M50 24 92 27M50 24 8 27M76 69 50 97M24 69 50 97'],
  };
  art.poly = (sides, value, size = '5.4rem') => {
    const [pts, facets] = SHAPES[sides];
    return `<div class="polydie" style="--sz:${size}"><svg viewBox="0 0 100 100" aria-hidden="true"><polygon class="shape" points="${pts}"/><path class="facet" d="${facets}"/></svg><b>${value}</b></div>`;
  };
  art.kindIcon = (sides) => {
    if (sides === 6) return '<svg viewBox="0 0 100 100" aria-hidden="true"><rect x="10" y="10" width="80" height="80" rx="20"/></svg>';
    const [pts, facets] = SHAPES[sides];
    return `<svg viewBox="0 0 100 100" aria-hidden="true"><polygon points="${pts}"/><path d="${facets}" fill="none"/></svg>`;
  };
  art.DICE_SIDES = [4, 6, 8, 10, 12, 20];

  /* ---------- Монета ---------- */
  art.coinFace = (kind) => {
    const id = `ctp-${kind}`;
    const heads = '<g class="coin-emblem"><circle cx="50" cy="35" r="7"/><circle cx="59" cy="42" r="7"/><circle cx="56" cy="53" r="7"/><circle cx="44" cy="53" r="7"/><circle cx="41" cy="42" r="7"/><circle cx="50" cy="46" r="4.5" fill="#d79635" stroke="none"/></g>';
    const tails = '<g class="coin-emblem"><path d="M57 29a17 17 0 1 0 0 34 13.5 13.5 0 1 1 0-34Z"/><path d="m63 37 1.8 3.8 4.1.5-3 2.9.8 4.1-3.7-2-3.7 2 .8-4.1-3-2.9 4.1-.5Z"/></g>';
    return `<svg viewBox="0 0 100 100" aria-hidden="true"><circle class="coin-rim" cx="50" cy="50" r="48"/><circle class="coin-ring" cx="50" cy="50" r="43.5"/><circle class="coin-inner" cx="50" cy="50" r="33"/>`
      + `<path id="${id}" d="M50 50m-38 0a38 38 0 1 1 76 0a38 38 0 1 1-76 0" fill="none"/>`
      + `<text class="coin-text"><textPath href="#${id}" textLength="236" lengthAdjust="spacing">RANDOM ♡ PATRON ♡ RANDOM ♡ PATRON ♡ </textPath></text>`
      + `${kind === 'h' ? heads : tails}<text class="coin-label" x="50" y="75.5" text-anchor="middle">${kind === 'h' ? 'ОРЁЛ' : 'РЕШКА'}</text></svg>`;
  };
  art.coin = () => {
    let edge = ''; for (let k = 0; k <= 10; k++) edge += `<i style="--k:${k}"></i>`;
    return `<div class="coin-edge">${edge}</div><div class="coin-face coin-face--h">${art.coinFace('h')}</div><div class="coin-face coin-face--t">${art.coinFace('t')}</div>`;
  };

  /* ---------- Карты ---------- */
  art.cardBack = () => `<div class="tcard__back">${icon('flower-f')}<small>RANDOM PATRON</small></div>`;

  /* ---------- Мини-картинки на карточках главной ---------- */
  const miniArts = {
    wheel: () => '<div class="art-wheel"><div class="art-wheel__disc"></div><div class="art-wheel__hub"></div></div>',
    numbers: () => {
      const strip = Array.from({ length: 10 }, (_, i) => `<span>${i}</span>`).join('');
      return `<div class="art-num"><span class="ar"><span class="as" style="--to:4;--dl:0s">${strip}</span></span><span class="ar"><span class="as" style="--to:7;--dl:.25s">${strip}</span></span></div>`;
    },
    dice: () => `<div class="art-cube">${art.cube('4.2rem')}</div>`,
    picker: () => '<div class="art-picker"><span style="--k:0">Пицца</span><span style="--k:1">Суши</span><span style="--k:2">Паста</span></div>',
    coin: () => `<div class="art-coin"><div class="art-coin__body"><div class="art-coin__face">${icon('flower-f')}</div><div class="art-coin__face art-coin__face--b">${icon('heart-f')}</div></div></div>`,
    cards: () => '<div class="art-cards"><i></i><i></i><i></i></div>',
    roulette: () => `<div class="art-drum">${art.drum(false)}</div>`,
    games: () => `<div class="art-games">${icon('gamepad')}<b>✦</b><b>♡</b></div>`,
  };
  art.fillMini = () => RP.$$('[data-art]').forEach((el) => { const make = miniArts[el.dataset.art]; if (make && !el.firstChild) el.innerHTML = make(); });
})();
