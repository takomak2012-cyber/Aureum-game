/* ============================================================
   AUREUM — графика
   Ноль внешних файлов: карты, рубашки (гильоше), 7 анимированных
   фонов-сцен и эффекты рисуются процедурно на canvas.
   ============================================================ */
(function (global) {
'use strict';

var TAU = Math.PI * 2;

/* ============================================================
   1. ТЕМЫ КОЛОДЫ
   ============================================================ */
var THEMES = [
  { id: 'aureum', name: 'Золото Ауреум', pattern: 'rosette', mono: 'A',
    accent: '#e0ac4a', accent2: '#8a5f16', accent3: '#fff3cf',
    face: '#fdf9ee', faceHi: '#ffffff', faceLo: '#eadfc6', edge: '#d9c9a3',
    ink: '#241c0e', red: '#b8332c', black: '#20263a',
    backA: '#1d2748', backB: '#0b1120', backC: '#31406e', glow: '#f0c064' },

  { id: 'emerald', name: 'Изумрудная грань', pattern: 'lozenge', mono: 'E',
    accent: '#3fbf95', accent2: '#186b53', accent3: '#bff5e2',
    face: '#f7fbf8', faceHi: '#ffffff', faceLo: '#dcebe2', edge: '#b9d6c8',
    ink: '#122019', red: '#a83232', black: '#1d2a26',
    backA: '#0f2a24', backB: '#06130f', backC: '#1d4a3d', glow: '#4fd3c4' },

  { id: 'azure', name: 'Лазурь и золото', pattern: 'star', mono: 'L',
    accent: '#e3b martin', accent2: '#1b4c8a', accent3: '#d9ecff',
    face: '#f6f9fe', faceHi: '#ffffff', faceLo: '#dde7f5', edge: '#bacbe4',
    ink: '#101a28', red: '#b03a4a', black: '#1b2635',
    backA: '#10294d', backB: '#07142a', backC: '#1e4a80', glow: '#5aa8f5' },

  { id: 'amethyst', name: 'Аметист и холод', pattern: 'wave', mono: 'A',
    accent: '#a583ea', accent2: '#4c2f85', accent3: '#e6dbff',
    face: '#faf7fe', faceHi: '#ffffff', faceLo: '#e7dff5', edge: '#cabce6',
    ink: '#1b1430', red: '#b0346a', black: '#241c3a',
    backA: '#241547', backB: '#100a22', backC: '#3d2470', glow: '#8f7ce8' },

  { id: 'copper', name: 'Медь и патина', pattern: 'rosette', mono: 'C',
    accent: '#d98b4a', accent2: '#7d4318', accent3: '#ffe0bd',
    face: '#fdf6ee', faceHi: '#ffffff', faceLo: '#eddfcd', edge: '#d6bfa3',
    ink: '#2a1a0e', red: '#a83a28', black: '#2a2a26',
    backA: '#2b1d12', backB: '#140d07', backC: '#4d3320', glow: '#e8a45e' },

  { id: 'moon', name: 'Лунное серебро', pattern: 'lozenge', mono: 'M',
    accent: '#c8d2e0', accent2: '#6b7a8e', accent3: '#ffffff',
    face: '#f8fafc', faceHi: '#ffffff', faceLo: '#e4e9ef', edge: '#c3ccd8',
    ink: '#1a1f26', red: '#9a3a44', black: '#232a33',
    backA: '#161c26', backB: '#080b10', backC: '#2b3543', glow: '#dfe8f2' },

  { id: 'sunset', name: 'Пурпур заката', pattern: 'wave', mono: 'S',
    accent: '#e08a5a', accent2: '#7b2f52', accent3: '#ffd9b8',
    face: '#fdf5f8', faceHi: '#ffffff', faceLo: '#eedce5', edge: '#d8bccd',
    ink: '#2a1226', red: '#b83a5a', black: '#2a1a30',
    backA: '#3a1533', backB: '#1a0917', backC: '#5e2a4a', glow: '#f2789a' },

  { id: 'blackgold', name: 'Чёрное золото', pattern: 'star', mono: '✦',
    accent: '#f0d080', accent2: '#4a3a10', accent3: '#fffbe8',
    face: '#1a1a1e', faceHi: '#2c2c33', faceLo: '#0d0d10', edge: '#4a4230',
    ink: '#f0d080', red: '#e06a5a', black: '#cfd6e0',
    backA: '#0a0a0c', backB: '#000000', backC: '#241f14', glow: '#f0d080' }
];
/* исправляем опечатку в теме azure */
THEMES[2].accent = '#e3b04a';

function themeById(id) {
  for (var i = 0; i < THEMES.length; i++) if (THEMES[i].id === id) return THEMES[i];
  return THEMES[0];
}

/* ============================================================
   2. РУБАШКИ КАРТ
   Независимы от темы оформления: игрок может менять рубашку
   в любой момент, не теряя выбранный акцент интерфейса.
   Первые три рубашки доступны сразу, остальные — за победы и звёзды.
   ============================================================ */
var BACKS = [
  { id: 'aureum',    name: 'AURUM',      pattern: 'rosette',  mono: 'A', line: '#f0c064', free: true,
    backA: '#1d2748', backB: '#0b1120', backC: '#4a63a8' },
  { id: 'emperor',   name: 'Император',  pattern: 'star',     mono: '♛', line: '#f0c064', free: true,
    backA: '#3a2a06', backB: '#140f02', backC: '#8a6a18' },
  { id: 'frost',     name: 'Иней',       pattern: 'lozenge',  mono: '❄', line: '#bfe8ff', free: true,
    backA: '#123449', backB: '#050f1a', backC: '#3d7ea8' },
  { id: 'emerald',   name: 'Изумруд',    pattern: 'rosette',  mono: 'E', line: '#5fe0b4', need: { wins: 3 },
    backA: '#0f2a24', backB: '#06130f', backC: '#1d4a3d' },
  { id: 'amethyst',  name: 'Аметист',    pattern: 'wave',     mono: 'A', line: '#b79cff', need: { wins: 8 },
    backA: '#241547', backB: '#100a22', backC: '#4a2f85' },
  { id: 'rose',      name: 'Розарий',    pattern: 'rosette',  mono: '✿', line: '#f78fb0', need: { wins: 16 },
    backA: '#3a1533', backB: '#1a0917', backC: '#6e3058' },
  { id: 'copper',    name: 'Медь',       pattern: 'lozenge',  mono: 'C', line: '#e8a45e', need: { wins: 28 },
    backA: '#2b1d12', backB: '#140d07', backC: '#6b4526' },
  { id: 'starfall',  name: 'Звездопад',  pattern: 'star',     mono: '✦', line: '#ffe6a8', need: { stars: 10 },
    backA: '#0a0a18', backB: '#01010a', backC: '#3a3a7a' }
];

function backById(id) {
  for (var i = 0; i < BACKS.length; i++) if (BACKS[i].id === id) return BACKS[i];
  return BACKS[0];
}
function backUnlocked(id) {
  var b = backById(id);
  if (b.free) return true;
  if (typeof Save !== 'undefined' && Save.get().unlockedBack && Save.get().unlockedBack[id]) return true;
  var d = Save.get();
  if (b.need && b.need.wins && d.wins >= b.need.wins) return true;
  if (b.need && b.need.stars && d.tourStars >= b.need.stars) return true;
  return false;
}
function backReqText(id) {
  var b = backById(id), d = Save.get();
  if (b.need && b.need.wins) {
    return I18N.t('themes.wins') + ': ' + b.need.wins + ' (' + Math.min(b.need.wins, d.wins) + ')';
  }
  if (b.need && b.need.stars) {
    return I18N.t('themes.stars') + ': ' + b.need.stars + ' (' + Math.min(b.need.stars, d.tourStars) + ')';
  }
  return '';
}
function backUnlockedCount() {
  var n = 0;
  for (var i = 0; i < BACKS.length; i++) if (backUnlocked(BACKS[i].id)) n++;
  return n;
}
/* ============================================================
   ПИПСЫ МАСТЕЙ.
   Форма каждой масти должна читаться мгновенно: в углу карты
   эмблема мелкая, размытая тенью и золотом. Поэтому силуэты
   принципиально разные — сердце, ромб, острие с ножкой, три круга.
   Ни одна форма не повторяет соседнюю даже в 10px.
   ============================================================ */
function suitPath(ctx, suit, s, cx, cy) {
  ctx.beginPath();
  /* масть джокера (-1) сюда не попадает: у него своя отрисовка,
     звезда, см. starPath и drawJokerFace */
  if (suit === 0) {     /* ЧЕРВИ — круглые плечи сверху и глубокая
                                 выемка между ними. Две доли мелкие и
                                 разнесённые, поэтому сверху видно вырез */
    var hr = s * 0.255;
    ctx.moveTo(cx, cy + s * 0.40);
    ctx.bezierCurveTo(cx - s * 0.30, cy + s * 0.20, cx - hr * 2.05, cy + s * 0.08, cx - hr * 2.05, cy - s * 0.10);
    ctx.arc(cx - hr, cy - s * 0.10, hr, Math.PI, 0, false);
    ctx.quadraticCurveTo(cx - hr * 0.50, cy - s * 0.20, cx, cy - s * 0.06);
    ctx.quadraticCurveTo(cx + hr * 0.50, cy - s * 0.20, cx + hr, cy - s * 0.10);
    ctx.arc(cx + hr, cy - s * 0.10, hr, Math.PI, 0, false);
    ctx.bezierCurveTo(cx + hr * 2.05, cy + s * 0.08, cx + s * 0.30, cy + s * 0.20, cx, cy + s * 0.40);
    ctx.closePath();
  } else if (suit === 1) {    /* БУБНЫ — широкий ромб с плоскими гранями.
                                Важно: бубны и пики противоположны по вертикали
                                (ромб острый сверху и снизу, пика — только
                                сверху), поэтому силуэты не совпадают */
    /* Ромб: заметно уже и выше, чем сердце. Чем сильнее расходится
       пропорция, тем легче отличить пару «сердце/ромб» в мелком
       размере, где различаются только габариты силуэта. */
    var hw = s * 0.33, hh = s * 0.54;
    ctx.moveTo(cx, cy - hh);
    /* плоское боковое ребро — ромб, а не капля */
    ctx.lineTo(cx + hw, cy - hh * 0.14);
    ctx.lineTo(cx + hw, cy + hh * 0.14);
    ctx.lineTo(cx, cy + hh);
    ctx.lineTo(cx - hw, cy + hh * 0.14);
    ctx.lineTo(cx - hw, cy - hh * 0.14);
    ctx.closePath();
  } else if (suit === 2) {    /* ПИКИ — острый верх и ШИРОКОЕ плоское основание.
                                Основание вместо узкой ножки сделано
                                намеренно: у бубнов снизу острое, и с
                                широкой «пятой» пики перестают с ними
                                сливаться в мелком размере */
    var sr = s * 0.27;
    var bw = s * 0.30;        /* полуширина основания */
    ctx.moveTo(cx, cy - s * 0.48);
    ctx.bezierCurveTo(cx + s * 0.17, cy - s * 0.20, cx + sr * 2.0, cy - s * 0.03, cx + sr * 2.0, cy + s * 0.13);
    /* широкое основание — тупое, в отличие от острия бубна */
    ctx.bezierCurveTo(cx + sr * 2.0, cy + s * 0.26, cx + bw, cy + s * 0.30, cx + bw, cy + s * 0.46);
    ctx.lineTo(cx - bw, cy + s * 0.46);
    ctx.bezierCurveTo(cx - bw, cy + s * 0.30, cx - sr * 2.0, cy + s * 0.26, cx - sr * 2.0, cy + s * 0.13);
    ctx.bezierCurveTo(cx - sr * 2.0, cy - s * 0.03, cx - s * 0.17, cy - s * 0.20, cx, cy - s * 0.48);
    ctx.closePath();
} else {                    /* ТРЕФЫ — три круга, разведённые по сторонам,
                                и длинная ножка. Круги впритык сливались
                                в каплю, поэтому их centres разнесены */
    var cr = s * 0.185;
    ctx.moveTo(cx - s * 0.30 + cr, cy - s * 0.16);
    ctx.arc(cx - s * 0.30, cy - s * 0.16, cr, 0, TAU);
    ctx.moveTo(cx + s * 0.30 + cr, cy - s * 0.16);
    ctx.arc(cx + s * 0.30, cy - s * 0.16, cr, 0, TAU);
    ctx.moveTo(cx + cr, cy + s * 0.14);
    ctx.arc(cx, cy + s * 0.14, cr, 0, TAU);
    /* ножка выходит из-под нижнего круга и расширяется книзу */
    ctx.moveTo(cx - s * 0.13, cy + s * 0.26);
    ctx.bezierCurveTo(cx - s * 0.17, cy + s * 0.38, cx - s * 0.15, cy + s * 0.44, cx - s * 0.20, cy + s * 0.49);
    ctx.lineTo(cx + s * 0.20, cy + s * 0.49);
    ctx.bezierCurveTo(cx + s * 0.15, cy + s * 0.44, cx + s * 0.17, cy + s * 0.38, cx + s * 0.13, cy + s * 0.26);
    ctx.closePath();
  }
}

/* ============================================================
   3. МАСТИ — векторные пипсы
   ============================================================ */
var RANKS = { 1: 'A', 2: '2', 3: '3', 4: '4', 5: '5', 6: '6', 7: '7', 8: '8', 9: '9', 10: '10', 11: 'J', 12: 'Q', 13: 'K' };
function rankLabel(r) { return RANKS[r] || '?'; }
/* Подпись джокера: его номер (2..10) числом, а не буквой.
   Джокер-1 показывается «1», а не «A» — иначе его не отличить от туза. */
function jokerLabel(r) { return String(r); }
/* Цвет масти. Порядок индексов: 0 черви, 1 бубны, 2 пики, 3 трефы.
   Красные — черви и бубны. Раньше здесь стояло s===0||s===2,
   из-за чего бубны рисовались чёрными, а пики красными:
   две масти менялись местами, и половина колоды читалась неверно. */
function isRed(suit, theme) { return suit === 0 || suit === 1; }

/* ============================================================
   4. КЭШ СПРАЙТОВ
   Лица — по теме (52 шт.), рубашки — по рубашке (по одной).
   Кэш держим в разумных пределах: при смене темы старый сбрасываем.
   ============================================================ */
var SPRITE_W = 168, SPRITE_H = 236;
var faceCache = { theme: null, m: {} };
var backCache = { id: null, cv: null };

function makeCanvas(w, h) {
  var c = document.createElement('canvas');
  c.width = Math.max(1, Math.round(w));
  c.height = Math.max(1, Math.round(h));
  return c;
}

function roundRect(ctx, x, y, w, h, r) {
  ctx.beginPath();
  ctx.moveTo(x + r, y);
  ctx.lineTo(x + w - r, y);
  ctx.quadraticCurveTo(x + w, y, x + w, y + r);
  ctx.lineTo(x + w, y + h - r);
  ctx.quadraticCurveTo(x + w, y + h, x + w - r, y + h);
  ctx.lineTo(x + r, y + h);
  ctx.quadraticCurveTo(x, y + h, x, y + h - r);
  ctx.lineTo(x, y + r);
  ctx.quadraticCurveTo(x, y, x + r, y);
  ctx.closePath();
}

/* ДЖОКЕР — карта, которую невозможно спутать с обычной.
   Обычная карта — кремовая с золотой рамкой и мастью. Джокер рисуется
   принципиально иначе: тёмное тело, толстая золотая кайма с угловыми
   ornamentами, лучи за звездой и сам номер — поэтому в стопке, где
   видны только углы и полосы, джокер читается с одного взгляда. */
function drawJokerFace(cv, r, T) {
  var ctx = cv.getContext('2d');
  var w = cv.width, h = cv.height, pad = Math.round(w * 0.030);
  ctx.clearRect(0, 0, w, h);

  /* тёмное тело: от глубокого фиолетового к почти чёрному */
  var g = ctx.createLinearGradient(0, 0, w * 0.4, h);
  g.addColorStop(0, '#2a2140');
  g.addColorStop(0.45, '#1a1430');
  g.addColorStop(1, '#0d0a1c');
  roundRect(ctx, pad, pad, w - pad * 2, h - pad * 2, w * 0.075);
  ctx.fillStyle = g;
  ctx.fill();

  ctx.save();
  roundRect(ctx, pad, pad, w - pad * 2, h - pad * 2, w * 0.075);
  ctx.clip();

  /* лучи из центра — намёк на солнечный диск */
  var cx = w * 0.5, cy = h * 0.52, R = Math.min(w, h) * 0.62;
  ctx.save();
  ctx.translate(cx, cy);
  for (var i = 0; i < 12; i++) {
    ctx.rotate(Math.PI / 6);
    ctx.beginPath();
    ctx.moveTo(0, 0);
    ctx.lineTo(R * 0.20, 0);
    ctx.lineTo(0, R);
    ctx.closePath();
    ctx.fillStyle = i % 2 ? hexA(T.accent, 0.075) : hexA(T.accent, 0.035);
    ctx.fill();
  }
  ctx.restore();

  /* центральная звезда в золотом кольце */
  var sz = Math.min(w, h) * 0.30;
  var sg = ctx.createRadialGradient(cx, cy, sz * 0.1, cx, cy, sz * 1.2);
  sg.addColorStop(0, T.accent3);
  sg.addColorStop(0.55, T.accent);
  sg.addColorStop(1, T.accent2);
  starPath(ctx, cx, cy, sz, sz * 0.44, 5);
  ctx.fillStyle = sg;
  ctx.fill();
  ctx.strokeStyle = hexA('#0d0a1c', 0.55);
  ctx.lineWidth = Math.max(1, w * 0.010);
  ctx.stroke();

  ctx.beginPath();
  ctx.arc(cx, cy, sz * 0.82, 0, TAU);
  ctx.strokeStyle = hexA(T.accent2, 0.42);
  ctx.lineWidth = Math.max(1, w * 0.006);
  ctx.stroke();

  /* номер — крупно поверх звезды */
  ctx.fillStyle = '#140f26';
  ctx.font = '700 ' + Math.round(sz * 0.78) + 'px Georgia, "Times New Roman", serif';
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.fillText(jokerLabel(r), cx, cy + sz * 0.04);
  ctx.restore();

  /* толстая золотая кайма + внутренняя тонкая */
  roundRect(ctx, pad, pad, w - pad * 2, h - pad * 2, w * 0.075);
  ctx.strokeStyle = T.accent;
  ctx.lineWidth = Math.max(2, w * 0.030);
  ctx.stroke();
  var ip = pad + w * 0.060;
  roundRect(ctx, ip, ip, w - ip * 2, h - ip * 2, w * 0.055);
  ctx.strokeStyle = hexA(T.accent2, 0.60);
  ctx.lineWidth = Math.max(1, w * 0.010);
  ctx.stroke();

  /* угловые ромбы — украшение, которого нет у обычных карт */
  var dm = Math.max(2, w * 0.026);
  var dd = w * 0.030;
  var corners = [[pad + dd, pad + dd], [w - pad - dd, pad + dd],
                 [pad + dd, h - pad - dd], [w - pad - dd, h - pad - dd]];
  for (i = 0; i < 4; i++) {
    var x = corners[i][0], y = corners[i][1];
    ctx.beginPath();
    ctx.moveTo(x, y - dm); ctx.lineTo(x + dm, y);
    ctx.lineTo(x, y + dm); ctx.lineTo(x - dm, y);
    ctx.closePath();
    ctx.fillStyle = T.accent;
    ctx.fill();
  }

  /* угловые номера — чтобы номер читался и в мелком размере */
  var lab = jokerLabel(r);
  var fs = Math.round(w * 0.20);
  ctx.font = '700 ' + fs + 'px Georgia, "Times New Roman", serif';
  ctx.fillStyle = T.accent;
  ctx.textAlign = 'left';
  ctx.textBaseline = 'middle';
  var mx = pad + w * 0.150, my = pad + h * 0.060;
  ctx.fillText(lab, mx, my + fs * 0.40);
  ctx.save();
  ctx.translate(w, h); ctx.rotate(Math.PI);
  ctx.textAlign = 'left';
  ctx.fillText(lab, mx, my + fs * 0.40);
  ctx.restore();

  /* маленькая звезда под угловым номером, как масть у обычной карты */
  var ps = fs * 0.56;
  var py = my + fs * 0.40 + ps * 0.52 + fs * 0.10;
  starPath(ctx, mx, py, ps, ps * 0.44, 5);
  ctx.fillStyle = hexA(T.accent2, 0.85);
  ctx.fill();
  ctx.save();
  ctx.translate(w, h); ctx.rotate(Math.PI);
  starPath(ctx, mx, py, ps, ps * 0.44, 5);
  ctx.fillStyle = hexA(T.accent2, 0.85);
  ctx.fill();
  ctx.restore();

  /* спрайт кладётся в кэш faces() по возврату функции, поэтому
     возвращать нужно именно холст */
  return cv;
}

/* Звезда с n лучами: внешний радиус R, внутренний r */
function starPath(ctx, cx, cy, R, r, n) {
  ctx.beginPath();
  for (var i = 0; i < n * 2; i++) {
    var rr = (i % 2 === 0) ? R : r;
    var an = -Math.PI / 2 + i * Math.PI / n;
    var px = cx + Math.cos(an) * rr, py = cy + Math.sin(an) * rr;
    if (i === 0) ctx.moveTo(px, py); else ctx.lineTo(px, py);
  }
  ctx.closePath();
}

function drawFace(cv, r, suit, T) {
  /* джокер рисуется целиком по-своему */
  if (suit === -1) return drawJokerFace(cv, r, T);
  var ctx = cv.getContext('2d');
  var w = cv.width, h = cv.height, pad = Math.round(w * 0.030);
  ctx.clearRect(0, 0, w, h);

  /* тело карты */
  var g = ctx.createLinearGradient(0, 0, w * 0.35, h);
  g.addColorStop(0, T.faceHi);
  g.addColorStop(0.45, T.face);
  g.addColorStop(1, T.faceLo);
  roundRect(ctx, pad, pad, w - pad * 2, h - pad * 2, w * 0.075);
  ctx.fillStyle = g;
  ctx.fill();

  /* внутренняя тень-скос */
  ctx.save();
  roundRect(ctx, pad, pad, w - pad * 2, h - pad * 2, w * 0.075);
  ctx.clip();
  var sh = ctx.createLinearGradient(0, 0, 0, h);
  sh.addColorStop(0, 'rgba(255,255,255,0.55)');
  sh.addColorStop(0.12, 'rgba(255,255,255,0)');
  sh.addColorStop(0.90, 'rgba(120,100,60,0.00)');
  sh.addColorStop(1, 'rgba(120,100,60,0.16)');
  ctx.fillStyle = sh;
  ctx.fillRect(0, 0, w, h);
  ctx.restore();

  /* двойная рамка */
  roundRect(ctx, pad, pad, w - pad * 2, h - pad * 2, w * 0.075);
  ctx.strokeStyle = T.accent2;
  ctx.lineWidth = Math.max(1, w * 0.020);
  ctx.stroke();
  var ip = pad + w * 0.048;
  roundRect(ctx, ip, ip, w - ip * 2, h - ip * 2, w * 0.055);
  ctx.strokeStyle = hexA(T.accent, 0.55);
  ctx.lineWidth = Math.max(1, w * 0.010);
  ctx.stroke();

  var ink = isRed(suit, T) ? T.red : T.black;
  var lab = rankLabel(r);
  var fsBig = Math.round(w * 0.27);
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';

  /* Угловой блок: ранг сверху, масть под ним.
     Ранг рисуется ЗАДЕЛO внутри рамки, иначе он срезается краем карты. */
function corner(cx, cyTop, size) {
    ctx.font = '700 ' + size + 'px Georgia, "Times New Roman", serif';
    ctx.fillStyle = ink;
    ctx.fillText(lab, cx, cyTop + size * 0.40);
    /* Пипс ниже ранга и с зазором: раньше он налезал на букву,
       и в мелком размере обе фигуры сливались в пятно. */
    var ps = size * 0.80;
    var py = cyTop + size * 0.40 + ps * 0.72 + size * 0.14;
    suitPath(ctx, suit, ps, cx, py);
    ctx.fillStyle = ink;
    ctx.fill();
  }
var mx = pad + w * 0.165, my = pad + h * 0.040;
  corner(mx, my, fsBig);

  /* центральная эмблема */
  var cx2 = w * 0.5, cy2 = h * 0.52, sz = Math.min(w, h) * 0.30;
  var gg = ctx.createLinearGradient(cx2 - sz / 2, cy2 - sz / 2, cx2 + sz / 2, cy2 + sz / 2);
  gg.addColorStop(0, T.accent3);
  gg.addColorStop(0.5, T.accent);
  gg.addColorStop(1, T.accent2);
  suitPath(ctx, suit, sz, cx2, cy2);
  ctx.fillStyle = gg;
  ctx.fill();
  ctx.strokeStyle = hexA(T.accent2, 0.55);
  ctx.lineWidth = Math.max(1, w * 0.008);
  ctx.stroke();

  /* нижний угол (повёрнут на 180°) */
  ctx.save();
  ctx.translate(w, h);
  ctx.rotate(Math.PI);
  corner(mx, my, fsBig);
  ctx.restore();

  /* блик по диагонали */
  var gl = ctx.createLinearGradient(0, h, w, 0);
  gl.addColorStop(0, 'rgba(255,255,255,0)');
  gl.addColorStop(0.45, 'rgba(255,255,255,0)');
  gl.addColorStop(0.52, 'rgba(255,255,255,0.16)');
  gl.addColorStop(0.60, 'rgba(255,255,255,0)');
  ctx.save();
  roundRect(ctx, pad, pad, w - pad * 2, h - pad * 2, w * 0.075);
  ctx.clip();
  ctx.fillStyle = gl;
  ctx.fillRect(0, 0, w, h);
  ctx.restore();

  return cv;
}

function drawBack(cv, B) {
  var ctx = cv.getContext('2d');
  var w = cv.width, h = cv.height, pad = Math.round(w * 0.030);
  ctx.clearRect(0, 0, w, h);

  var g = ctx.createLinearGradient(0, 0, w, h);
  g.addColorStop(0, B.backA);
  g.addColorStop(0.5, B.backB);
  g.addColorStop(1, B.backA);
  roundRect(ctx, pad, pad, w - pad * 2, h - pad * 2, w * 0.075);
  ctx.fillStyle = g;
  ctx.fill();

  ctx.save();
  roundRect(ctx, pad, pad, w - pad * 2, h - pad * 2, w * 0.075);
  ctx.clip();

  var cx = w / 2, cy = h / 2;
  var P = B.pattern;

  if (P === 'rosette') {
    for (var ring = 0; ring < 7; ring++) {
      var R = w * (0.10 + ring * 0.052), k = 5 + ring;
      ctx.beginPath();
      for (var a = 0; a <= 200; a++) {
        var th = a / 200 * TAU, rr = R * (1 + 0.20 * Math.cos(k * th));
        var px = cx + Math.cos(th) * rr, py = cy + Math.sin(th) * rr * 1.42;
        if (a === 0) ctx.moveTo(px, py); else ctx.lineTo(px, py);
      }
      ctx.closePath();
      ctx.strokeStyle = hexA(ring % 2 ? B.backC : B.line, ring % 2 ? 0.55 : 0.30);
      ctx.lineWidth = Math.max(0.7, w * 0.005);
      ctx.stroke();
    }
  } else if (P === 'lozenge') {
    ctx.strokeStyle = hexA(B.backC, 0.5);
    ctx.lineWidth = Math.max(0.6, w * 0.004);
    for (var i = -8; i <= 8; i++) {
      ctx.beginPath();
      ctx.moveTo(cx + i * w * 0.075, pad);
      ctx.lineTo(cx + i * w * 0.075 + w * 0.30, h - pad);
      ctx.stroke();
      ctx.beginPath();
      ctx.moveTo(cx + i * w * 0.075, pad);
      ctx.lineTo(cx + i * w * 0.075 - w * 0.30, h - pad);
      ctx.stroke();
    }
    ctx.strokeStyle = hexA(B.line, 0.34);
    ctx.lineWidth = Math.max(0.8, w * 0.006);
    for (var R2 = w * 0.16; R2 < w * 0.62; R2 += w * 0.055) {
      ctx.beginPath();
      ctx.ellipse(cx, cy, R2, R2 * 1.42, 0, 0, TAU);
      ctx.stroke();
    }
  } else if (P === 'wave') {
    ctx.lineWidth = Math.max(0.7, w * 0.005);
    for (var row = 0; row < 9; row++) {
      var yy = pad + row * (h - pad * 2) / 8;
      ctx.beginPath();
      for (var x = 0; x <= w; x += 4) {
        var yv = yy + Math.sin(x * 0.022 + row * 0.7) * h * 0.030;
        if (x === 0) ctx.moveTo(x, yv); else ctx.lineTo(x, yv);
      }
      ctx.strokeStyle = hexA(row % 2 ? B.backC : B.line, row % 2 ? 0.5 : 0.34);
      ctx.stroke();
    }
  } else { /* star */
    ctx.strokeStyle = hexA(B.backC, 0.55);
    ctx.lineWidth = Math.max(0.6, w * 0.004);
    for (var sp = 0; sp < 18; sp++) {
      var an = sp / 18 * TAU, R3 = w * (0.16 + (sp % 3) * 0.13);
      ctx.beginPath();
      ctx.moveTo(cx, cy);
      ctx.lineTo(cx + Math.cos(an) * R3, cy + Math.sin(an) * R3 * 1.42);
      ctx.stroke();
    }
    for (var s2 = 0; s2 < 5; s2++) {
      var aa = s2 / 5 * TAU - Math.PI / 2;
      ctx.beginPath();
      ctx.arc(cx + Math.cos(aa) * w * 0.20, cy + Math.sin(aa) * w * 0.28, w * 0.022, 0, TAU);
      ctx.fillStyle = hexA(B.line, 0.85);
      ctx.fill();
    }
  }

  /* монограмма */
  ctx.font = '600 ' + Math.round(w * 0.30) + 'px Georgia, "Times New Roman", serif';
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.fillStyle = hexA(B.line, 0.95);
  ctx.fillText(B.mono, cx, cy + h * 0.005);

  ctx.restore();

  /* рамка */
  roundRect(ctx, pad, pad, w - pad * 2, h - pad * 2, w * 0.075);
  ctx.strokeStyle = B.line;
  ctx.lineWidth = Math.max(1.5, w * 0.022);
  ctx.stroke();
  return cv;
}

function hexA(hex, a) {
  var h = String(hex).replace('#', '');
  if (h.length === 3) h = h[0] + h[0] + h[1] + h[1] + h[2] + h[2];
  var n = parseInt(h, 16);
  return 'rgba(' + ((n >> 16) & 255) + ',' + ((n >> 8) & 255) + ',' + (n & 255) + ',' + a + ')';
}

function faces(themeId) {
  if (faceCache.theme === themeId) return faceCache.m;
  var T = themeById(themeId);
  var m = {};
  for (var s = 0; s < 4; s++) for (var r = 1; r <= 13; r++) m[s + '_' + r] = drawFace(makeCanvas(SPRITE_W, SPRITE_H), r, s, T);
  /* девять пронумерованных джокеров — своя масть -1 */
  for (var j = 1; j <= 10; j++) m['-1_' + j] = drawFace(makeCanvas(SPRITE_W, SPRITE_H), j, -1, T);
  faceCache = { theme: themeId, m: m };
  return m;
}
function back(backId) {
  if (backCache.id === backId) return backCache.cv;
  backCache = { id: backId, cv: drawBack(makeCanvas(SPRITE_W, SPRITE_H), backById(backId)) };
  return backCache.cv;
}
function buildCache(themeId, backId) {
  faces(themeId);
  back(backId || (typeof Save !== 'undefined' ? Save.get().back : 'aureum'));
  return true;
}
function warmCache(themeId, backId) {
  buildCache(themeId, backId);
}

/* ============================================================
   4. ОТРИСОВКА КАРТ НА ПОЛЕ
   ============================================================ */
function drawCardSprite(ctx, rank, suit, faceUp, x, y, w, h, opts) {
  opts = opts || {};
  var themeId = opts.theme || 'aureum';
  var backId = opts.back || (typeof Save !== 'undefined' ? Save.get().back : 'aureum');
  var sp = faceUp ? faces(themeId)[suit + '_' + rank] : back(backId);
  if (!sp) return;

  ctx.save();
  var lift = opts.lift || 0;
  if (opts.rot) {
    ctx.translate(x + w / 2, y + h / 2);
    ctx.rotate(opts.rot);
    ctx.translate(-w / 2, -h / 2);
    x = 0; y = 0;
  }
  /* тень */
  if (lift > 0) {
    ctx.shadowColor = 'rgba(0,0,0,' + Math.min(0.55, 0.18 + lift * 0.42) + ')';
    ctx.shadowBlur = 6 + lift * 26;
    ctx.shadowOffsetY = 2 + lift * 14;
  } else {
    ctx.shadowColor = 'rgba(0,0,0,0.32)';
    ctx.shadowBlur = 5;
    ctx.shadowOffsetY = 2;
  }
  ctx.globalAlpha = opts.alpha === undefined ? 1 : opts.alpha;
  ctx.drawImage(sp, x, y, w, h);
  ctx.shadowColor = 'transparent';
  ctx.shadowBlur = 0;
  ctx.shadowOffsetY = 0;

  /* золотое свечение подсветки поля назначения */
  if (opts.hint) {
    ctx.globalAlpha = 0.55 + 0.25 * Math.sin(opts.time * 4);
    ctx.strokeStyle = opts.hint;
    ctx.lineWidth = Math.max(2, w * 0.045);
    roundRect(ctx, x + w * 0.02, y + h * 0.02, w * 0.96, h * 0.96, w * 0.075);
    ctx.stroke();
    ctx.globalAlpha = 1;
  }
  /* переворот */
  if (opts.flip !== undefined && opts.flip < 1) {
    ctx.fillStyle = 'rgba(6,10,20,' + (1 - opts.flip) + ')';
    roundRect(ctx, x, y, w, h, w * 0.075);
    ctx.fill();
  }
  ctx.restore();
}

/* Мини-иконка колоды для меню и подписей */
function cardThumb(w, h, themeId, rank, suit, isBack, backId) {
  var cv = makeCanvas(w, h);
  drawCardSprite(cv.getContext('2d'), rank || 13, suit === undefined ? 2 : suit, !isBack, 0, 0, w, h,
    { theme: themeId || 'aureum', back: backId });
  return cv;
}
/* Превью рубашки отдельно — крупно и без полей */
function backThumb(w, h, backId) {
  var src = back(backId);
  var cv = makeCanvas(w, h);
  var ctx = cv.getContext('2d');
  ctx.drawImage(src, 0, 0, w, h);
  return cv;
}

/* ============================================================
   5. АНИМИРОВАННЫЕ ФОНЫ-СЦЕНЫ
   Статичные слои кешируются, движутся только ленты/пыль/снег.
   ============================================================ */
var SCENES = ['aurora', 'azure', 'clouds', 'ocean', 'desert', 'frost', 'goldnight'];

function BG() {
  var cv = document.getElementById('bg-canvas');
  var ctx = cv.getContext('2d');
  var W = 0, H = 0, DPR = 1, scale = 1;
  var scene = 'aurora', tint = '#f0c064';
  var statCv = null, sctx = null, stars = [], dust = [], t = 0, raf = 0, calm = false;
  var lastDraw = 0;

  function rnd(seed) { var x = Math.sin(seed) * 43758.5453; return x - Math.floor(x); }

  function resize() {
    DPR = Math.min(window.devicePixelRatio || 1, 2);
    W = Math.max(1, Math.round(cv.clientWidth));
    H = Math.max(1, Math.round(cv.clientHeight));
    /* тяжёлые эффекты рисуем в половинном разрешении и растягиваем */
    scale = (W * H > 1600000) ? 0.62 : 0.85;
    cv.width = Math.round(W * DPR * scale);
    cv.height = Math.round(H * DPR * scale);
    ctx.setTransform(DPR * scale, 0, 0, DPR * scale, 0, 0);
    buildStars();
    buildStat();
  }

  function buildStars() {
    stars.length = 0;
    var n = Math.round((W * H) / 5200);
    for (var i = 0; i < n; i++) {
      stars.push({
        x: rnd(i * 3.1) * W, y: rnd(i * 7.7) * H,
        r: 0.4 + rnd(i * 1.3) * 1.5,
        a: 0.15 + rnd(i * 5.5) * 0.75,
        tw: 0.4 + rnd(i * 2.9) * 1.6,
        ph: rnd(i * 9.1) * TAU
      });
    }
    dust.length = 0;
    var dn = Math.round((W * H) / 22000) + 26;
    for (var j = 0; j < dn; j++) {
      dust.push({
        x: rnd(j * 2.3) * W, y: rnd(j * 4.1) * H,
        r: 0.5 + rnd(j * 6.1) * 1.8,
        vy: -(0.05 + rnd(j * 8.3) * 0.22),
        vx: (rnd(j * 2.7) - 0.5) * 0.10,
        a: 0.06 + rnd(j * 3.7) * 0.26,
        ph: rnd(j * 5.1) * TAU
      });
    }
  }

  function buildStat() {
    statCv = makeCanvas(cv.width, cv.height);
    sctx = statCv.getContext('2d');
    sctx.setTransform(DPR * scale, 0, 0, DPR * scale, 0, 0);
    drawStatic(sctx);
  }

  function skyGradient(sc, x0, y0, x1, y1) {
    var g = sc.createLinearGradient(x0, y0, x1, y1);
    if (scene === 'aurora') { g.addColorStop(0, '#050914'); g.addColorStop(0.45, '#0a1428'); g.addColorStop(1, '#0d1b2e'); }
    else if (scene === 'azure') { g.addColorStop(0, '#03080f'); g.addColorStop(0.5, '#0a1a33'); g.addColorStop(1, '#071224'); }
    else if (scene === 'clouds') { g.addColorStop(0, '#1b1233'); g.addColorStop(0.45, '#3a2350'); g.addColorStop(0.8, '#7d4a63'); g.addColorStop(1, '#d99a6c'); }
    else if (scene === 'ocean') { g.addColorStop(0, '#0b3550'); g.addColorStop(0.4, '#06263c'); g.addColorStop(1, '#02101d'); }
    else if (scene === 'desert') { g.addColorStop(0, '#1b1030'); g.addColorStop(0.45, '#4a1f3a'); g.addColorStop(0.78, '#a35a37'); g.addColorStop(1, '#e0a45e'); }
    else if (scene === 'frost') { g.addColorStop(0, '#071522'); g.addColorStop(0.5, '#0e2c42'); g.addColorStop(1, '#15384c'); }
    else { g.addColorStop(0, '#020206'); g.addColorStop(0.55, '#0b0a14'); g.addColorStop(1, '#181322'); }
    return g;
  }

  function drawStatic(sc) {
    sc.fillStyle = skyGradient(sc, 0, 0, W * 0.3, H);
    sc.fillRect(0, 0, W, H);

    var i;
    if (scene === 'aurora' || scene === 'goldnight') {
      for (i = 0; i < 5; i++) {
        var nx = (0.15 + i * 0.19) * W, ny = (0.1 + rnd(i) * 0.5) * H;
        var R = (0.28 + rnd(i + 40) * 0.34) * Math.max(W, H);
        var rg = sc.createRadialGradient(nx, ny, 0, nx, ny, R);
        rg.addColorStop(0, hexA(tint, scene === 'aurora' ? 0.10 : 0.07));
        rg.addColorStop(1, hexA(tint, 0));
        sc.fillStyle = rg;
        sc.fillRect(0, 0, W, H);
      }
    } else if (scene === 'clouds') {
      for (i = 0; i < 14; i++) {
        var cx = rnd(i * 3.3) * W, cy = (0.35 + rnd(i * 5.1) * 0.7) * H, R2 = (0.12 + rnd(i * 7.9) * 0.24) * W;
        var cg = sc.createRadialGradient(cx, cy, 0, cx, cy, R2);
        cg.addColorStop(0, 'rgba(255,214,190,0.12)');
        cg.addColorStop(1, 'rgba(255,214,190,0)');
        sc.fillStyle = cg;
        sc.fillRect(0, 0, W, H);
      }
    } else if (scene === 'ocean') {
      for (i = 0; i < 7; i++) {
        var bx = (0.1 + rnd(i * 2.7) * 0.85) * W;
        var bg = sc.createRadialGradient(bx, -H * 0.1, 0, bx, -H * 0.1, H * 0.9);
        bg.addColorStop(0, 'rgba(150,230,255,0.10)');
        bg.addColorStop(1, 'rgba(150,230,255,0)');
        sc.fillStyle = bg;
        sc.fillRect(0, 0, W, H);
      }
    } else if (scene === 'desert') {
      /* три гряды дюн */
      for (i = 0; i < 3; i++) {
        var base = H * (0.72 + i * 0.10), amp = H * (0.05 - i * 0.012);
        sc.beginPath();
        sc.moveTo(0, H);
        for (var x = 0; x <= W; x += 12) {
          var yy = base + Math.sin(x * 0.0032 + i * 2.1) * amp + Math.sin(x * 0.0091 + i) * amp * 0.35;
          sc.lineTo(x, yy);
        }
        sc.lineTo(W, H); sc.closePath();
        sc.fillStyle = ['rgba(90,40,60,0.75)', 'rgba(60,25,45,0.85)', 'rgba(28,12,25,0.95)'][i];
        sc.fill();
      }
    } else if (scene === 'frost') {
      for (i = 0; i < 9; i++) {
        var ix = rnd(i * 4.7) * W, iy = rnd(i * 8.3) * H;
        sc.save(); sc.translate(ix, iy); sc.rotate(rnd(i) * TAU);
        sc.strokeStyle = 'rgba(200,240,255,0.07)';
        sc.lineWidth = 1.2;
        for (var b = 0; b < 6; b++) {
          var an = b / 6 * TAU;
          sc.beginPath(); sc.moveTo(0, 0); sc.lineTo(Math.cos(an) * 22, Math.sin(an) * 22); sc.stroke();
        }
        sc.restore();
      }
    } else if (scene === 'azure') {
      /* колонны */
      for (i = 0; i < 6; i++) {
        var cx2 = (i / 5) * W + (rnd(i) - 0.5) * W * 0.1;
        var cw = W * 0.055;
        sc.fillStyle = 'rgba(8,14,28,0.55)';
        sc.fillRect(cx2 - cw / 2, 0, cw, H);
        sc.fillStyle = 'rgba(90,168,245,0.06)';
        sc.fillRect(cx2 - cw / 2, 0, cw * 0.28, H);
      }
    }

    /* звёзды */
    for (i = 0; i < stars.length; i++) {
      var s = stars[i];
      sc.globalAlpha = s.a * (scene === 'clouds' ? 0.4 : 0.9);
      sc.fillStyle = '#fff';
      sc.beginPath(); sc.arc(s.x, s.y, s.r, 0, TAU); sc.fill();
    }
    sc.globalAlpha = 1;
  }

  function ribbon(sc, yBase, amp, speed, off, thick, colA, colB) {
    sc.beginPath();
    sc.moveTo(-20, yBase);
    for (var x = -20; x <= W + 20; x += 14) {
      var y = yBase
        + Math.sin(x * 0.0042 + t * speed + off) * amp
        + Math.sin(x * 0.0113 + t * speed * 1.7 + off) * amp * 0.42;
      sc.lineTo(x, y);
    }
    for (var x2 = W + 20; x2 >= -20; x2 -= 14) {
      var y2 = yBase + thick
        + Math.sin(x2 * 0.0042 + t * speed + off) * amp * 1.25
        + Math.sin(x2 * 0.0113 + t * speed * 1.7 + off) * amp * 0.5;
      sc.lineTo(x2, y2);
    }
    sc.closePath();
    var g = sc.createLinearGradient(0, yBase - amp, 0, yBase + thick + amp);
    g.addColorStop(0, colA);
    g.addColorStop(0.5, colB);
    g.addColorStop(1, hexA(tint, 0));
    sc.fillStyle = g;
    sc.fill();
  }

  function frame(now) {
    raf = requestAnimationFrame(frame);
    if (calm) return;
    /* 30 кадров в секунду — экономит батарею, фон никогда не дёргается */
    if (now - lastDraw < 32) return;
    var dt = Math.min(0.05, (now - lastDraw) / 1000); lastDraw = now;
    t += dt;

    ctx.clearRect(0, 0, W, H);
    ctx.drawImage(statCv, 0, 0, W, H);

    /* мерцание звёзд */
    var i;
    for (i = 0; i < stars.length; i++) {
      var s = stars[i];
      var al = s.a * (0.55 + 0.45 * Math.sin(t * s.tw + s.ph));
      if (al <= 0.02) continue;
      ctx.globalAlpha = al;
      ctx.fillStyle = scene === 'desert' || scene === 'clouds' ? '#ffe6c0' : '#ffffff';
      ctx.beginPath(); ctx.arc(s.x, s.y, s.r, 0, TAU); ctx.fill();
    }
    ctx.globalAlpha = 1;

    if (scene === 'aurora' || scene === 'goldnight') {
      ctx.globalCompositeOperation = 'lighter';
      if (scene === 'aurora') {
        ribbon(ctx, H * 0.20, H * 0.075, 0.22, 0.0, H * 0.075, hexA('#4fd3c4', 0.20), hexA('#2f8f7a', 0.09));
        ribbon(ctx, H * 0.34, H * 0.090, 0.17, 2.2, H * 0.085, hexA('#8fe6d2', 0.18), hexA(tint, 0.10));
        ribbon(ctx, H * 0.48, H * 0.065, 0.27, 4.1, H * 0.060, hexA(tint, 0.16), hexA('#7a5cc0', 0.07));
      } else {
        ribbon(ctx, H * 0.30, H * 0.070, 0.14, 0.6, H * 0.045, hexA(tint, 0.13), hexA(tint, 0.05));
      }
      ctx.globalCompositeOperation = 'source-over';
    } else if (scene === 'ocean') {
      /* столбы света */
      ctx.globalCompositeOperation = 'lighter';
      for (i = 0; i < 6; i++) {
        var lx = (0.08 + i * 0.17) * W + Math.sin(t * 0.2 + i) * W * 0.02;
        var lg = ctx.createLinearGradient(lx, 0, lx + W * 0.08, H);
        lg.addColorStop(0, 'rgba(150,230,255,0.09)');
        lg.addColorStop(1, 'rgba(150,230,255,0)');
        ctx.fillStyle = lg;
        ctx.beginPath();
        ctx.moveTo(lx - W * 0.02, 0);
        ctx.lineTo(lx + W * 0.03, 0);
        ctx.lineTo(lx + W * 0.13, H);
        ctx.lineTo(lx + W * 0.02, H);
        ctx.closePath(); ctx.fill();
      }
      ctx.globalCompositeOperation = 'source-over';
    }

    /* золотая пыль / снег / планктон */
    ctx.globalCompositeOperation = 'lighter';
    for (i = 0; i < dust.length; i++) {
      var d = dust[i];
      d.y += d.vy; d.x += d.vx + Math.sin(t * 0.6 + d.ph) * 0.10;
      if (d.y < -6) { d.y = H + 6; d.x = Math.random() * W; }
      if (d.x < -6) d.x = W + 6; else if (d.x > W + 6) d.x = -6;
      var da = d.a * (0.6 + 0.4 * Math.sin(t * 1.6 + d.ph));
      ctx.globalAlpha = da;
      ctx.fillStyle = tint;
      ctx.beginPath(); ctx.arc(d.x, d.y, d.r, 0, TAU); ctx.fill();
    }
    ctx.globalAlpha = 1;
    ctx.globalCompositeOperation = 'source-over';
  }

  return {
    init: function () {
      resize();
      window.addEventListener('resize', function () { resize(); });
      window.addEventListener('orientationchange', function () { setTimeout(resize, 240); });
      raf = requestAnimationFrame(frame);
    },
    setScene: function (name) {
      if (SCENES.indexOf(name) < 0) name = 'aurora';
      if (scene === name) return;
      scene = name;
      buildStat();
    },
    setTint: function (c) {
      if (!c) return;
      tint = c; buildStat();
    },
    setCalm: function (v) {
      calm = !!v;
      if (typeof document !== 'undefined' && document.body) document.body.classList.toggle('calm', calm);
    },
    resize: resize,
    stop: function () { if (raf) cancelAnimationFrame(raf); }
  };
}

/* ============================================================
   6. ЭФФЕКТЫ ИГРЫ: частицы, кинцуги, кольцо зажигания масти
   ============================================================ */
function FX() {
  var parts = [], cracks = [], rings = [], shake = { a: 0, t: 0 };
  var MAX = 260;

  function burst(x, y, n, col, spread, life, size) {
    for (var i = 0; i < n && parts.length < MAX; i++) {
      var an = Math.random() * TAU, sp = spread * (0.35 + Math.random() * 0.85);
      parts.push({
        x: x, y: y, vx: Math.cos(an) * sp, vy: Math.sin(an) * sp - spread * 0.35,
        g: spread * 0.55, life: life * (0.6 + Math.random() * 0.7), age: 0,
        r: size * (0.5 + Math.random()), col: col || '#f0c064'
      });
    }
  }
  function ring(x, y, col, max) {
    rings.push({ x: x, y: y, age: 0, life: 0.75, r: 6, max: max || 46, col: col || '#f0c064' });
  }
  /* Золотая трещина кинцуги по экрану */
  function kintsugi(seedAng) {
    var cx = window.innerWidth * (0.2 + Math.random() * 0.6);
    var cy = window.innerHeight * (0.2 + Math.random() * 0.6);
    for (var b = 0; b < 5; b++) {
      var a0 = (seedAng === undefined ? Math.random() : seedAng) + b * (TAU / 5) + Math.random() * 0.5;
      var pts = [{ x: cx, y: cy }], x = cx, y = cy, a = a0;
      for (var s = 0; s < 7; s++) {
        var len = 40 + Math.random() * 130;
        a += (Math.random() - 0.5) * 0.85;
        x += Math.cos(a) * len; y += Math.sin(a) * len;
        pts.push({ x: x, y: y });
      }
      cracks.push({ pts: pts, age: 0, life: 0.95, delay: b * 0.09 });
    }
  }
  function kick(a) { shake.a = a || 0.35; shake.t = 0; }

  function update(dt) {
    var i, p;
    for (i = parts.length - 1; i >= 0; i--) {
      p = parts[i];
      p.age += dt;
      if (p.age >= p.life) { parts.splice(i, 1); continue; }
      p.vy += p.g * dt;
      p.vx *= 0.985; p.vy *= 0.985;
      p.x += p.vx * dt * 60; p.y += p.vy * dt * 60;
    }
    for (i = rings.length - 1; i >= 0; i--) {
      rings[i].age += dt;
      if (rings[i].age >= rings[i].life) rings.splice(i, 1);
    }
    for (i = cracks.length - 1; i >= 0; i--) {
      if (cracks[i].delay > 0) { cracks[i].delay -= dt; continue; }
      cracks[i].age += dt;
      if (cracks[i].age >= cracks[i].life) cracks.splice(i, 1);
    }
    if (shake.t < 0.3) shake.t += dt;
  }

function draw(ctx, W, H) {
    var i, p;
    ctx.save();
    for (i = 0; i < rings.length; i++) {
      var g = rings[i], k = g.age / g.life;
      ctx.globalAlpha = (1 - k) * 0.8;
      ctx.strokeStyle = g.col;
      ctx.lineWidth = 3 * (1 - k) + 1;
      ctx.beginPath(); ctx.arc(g.x, g.y, g.r + (g.max - g.r) * ease(k), 0, TAU); ctx.stroke();
    }
    for (i = 0; i < cracks.length; i++) {
      var c = cracks[i];
      var kk = Math.min(1, c.age / c.life);
      ctx.globalAlpha = (1 - kk) * 0.85;
      ctx.strokeStyle = '#ffd98a';
      ctx.lineWidth = 2.2;
      ctx.shadowColor = '#f0c064'; ctx.shadowBlur = 12;
      ctx.beginPath();
      for (var j = 0; j < c.pts.length; j++) {
        var lim = Math.max(1, Math.floor(c.pts.length * kk));
        if (j > lim) break;
        if (j === 0) ctx.moveTo(c.pts[j].x, c.pts[j].y); else ctx.lineTo(c.pts[j].x, c.pts[j].y);
      }
      ctx.stroke();
    }
    ctx.shadowBlur = 0;
    ctx.globalCompositeOperation = 'lighter';
    for (i = 0; i < parts.length; i++) {
      p = parts[i];
      var life2 = 1 - p.age / p.life;
      ctx.globalAlpha = life2;
      ctx.fillStyle = p.col;
      ctx.beginPath(); ctx.arc(p.x, p.y, p.r * (0.4 + life2 * 0.8), 0, TAU); ctx.fill();
    }
    ctx.globalCompositeOperation = 'source-over';
    ctx.restore();
  }

  return {
    burst: burst, ring: ring, kintsugi: kintsugi, kick: kick,
    update: update, draw: draw,
    shake: function () { return shake.t < 0.3 ? shake.a * (1 - shake.t / 0.3) : 0; },
    clear: function () { parts.length = 0; rings.length = 0; cracks.length = 0; shake.t = 1; },
    count: function () { return parts.length; }
  };
}

function ease(k) { return 1 - Math.pow(1 - k, 3); }

/* ============================================================
   ЭКСПОРТ
   ============================================================ */
var _bg = null;
function bgSingleton() { if (!_bg) _bg = BG(); return _bg; }

/* Звезда джокера отдельной кистью: пустой слот колоды джокеров должен
   показывать, ЧТО придёт, не рисуя карту. Раньше там была либо
   полупрозрачная карта (её принимали за собранную), либо одно число
   (и джокера не узнать вовсе). Рисуем ту же звезду, что и на карте,
   только прозрачную и без номера. */
function jokerStar(ctx, cx, cy, R, colour) {
  starPath(ctx, cx, cy, R, R * 0.44, 5);
  ctx.fillStyle = colour;
  ctx.fill();
}

global.Art = {
  THEMES: THEMES,
  BACKS: BACKS,
  SCENES: SCENES,
  themeById: themeById,
  backById: backById,
  backUnlocked: backUnlocked,
  backReqText: backReqText,
  backUnlockedCount: backUnlockedCount,
 rankLabel: rankLabel,
  jokerLabel: jokerLabel,
  suitPath: suitPath,
  jokerStar: jokerStar,
  isRed: isRed,
  SUIT_NAMES: ['черви', 'бубны', 'пики', 'трефы'],
  roundRect: roundRect,
  hexA: hexA,
  drawCard: drawCardSprite,
  thumb: cardThumb,
  backThumb: backThumb,
  buildCache: buildCache,
  warmCache: warmCache,
  makeCanvas: makeCanvas,
  FX: FX,
  createBG: bgSingleton,
  get BG() { return bgSingleton(); },
  SPRITE_RATIO: SPRITE_H / SPRITE_W
};
})(window);