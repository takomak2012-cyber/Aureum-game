/* ============================================================
   AUREUM — контроллер игрового поля
   Раскладка считается от доступного места: карты, вентиляция стопок
   и высота ряда подстраиваются под любой экран (п. 1.10 Яндекс Игр).
   ============================================================ */
(function (global) {
'use strict';

var RATIO = 1.405;          /* высота карты / ширина */
var MIN_W = 26, MAX_W = 132;
var FAN_UP_MAX = 0.34, FAN_DOWN_MAX = 0.16;

/* ---------- мелкие утилиты ---------- */
function clamp(v, a, b) { return v < a ? a : v > b ? b : v; }
function easeOut(t) { return 1 - Math.pow(1 - t, 3); }
function easeIO(t) { return t < 0.5 ? 4 * t * t * t : 1 - Math.pow(-2 * t + 2, 3) / 2; }
/* Самая мягкая кривая из обычных: quintic smootherstep. На обоих концах
   ноль не только первой, но и второй производной — движение начинается
   и заканчивается без заметного ускорения. Перелёты карт ею пользоваться
   не должны (там нужна отзывчивость), она только для перестроения доски. */
function easeSoft(t) { return t * t * t * (t * (t * 6 - 15) + 10); }

function newCard(r, s, up) { return { r: r, s: s, up: !!up }; }

/* ============================================================
   РАСКЛАДКА
   ============================================================ */
function Layout(state) {
  this.state = state;
  this.W = 0; this.H = 0; this.padX = 8; this.padY = 8;
  this.cardW = 60; this.cardH = 84; this.gap = 6;
  this.fanUp = 22; this.fanDown = 8;
  this.topH = 0; this.topGap = 0;
  this.cells = []; this.founds = []; this.cols = [];
  this.stock = null;   /* слот стока: у Паука — колода рубашкой, у Косынки — сток */
  this.waste = null;   /* слот отбоя (только Косынка) */
  this.jokerFound = null;  /* слот колоды джокеров: верхняя строка */
  this.colOff = [];   /* суммарные смещения внутри каждой колонки */
  this.scale = 1;
}

Layout.prototype.solve = function (W, H, opts) {
  opts = opts || {};
  this.W = W; this.H = H;
  var st = this.state;
  var isKL = st.variant === 'klondike';
  var isSP = st.variant === 'spider';
  var nCols = isKL ? Deal.KL_COLS : Deal.SPIDER_COLS;
  /* Косынка: сток, отбой, колода джокеров и четыре базы — верхняя строка.
     Паук: одна карта стока над первой колонкой — строка сверху занимает
     высоту, но не ширину. */
  var nTop = 1;

  var big = !!opts.big;
  var MAXC = big ? 150 : MAX_W;
  /* Узкий экран: поля и зазоры съедают ширину, а её и так впритык.
     Ужимаем их до минимума — карта становится крупнее на несколько пикселей. */
  var tight = W < 560;
  var padX = tight ? 3 : Math.max(5, Math.min(20, W * 0.022));
  var padY = Math.max(4, Math.min(18, H * 0.018));

  var availW = W - padX * 2;
  /* Верхняя строка в Косынке выровнена по колонкам: сток, отбой,
     колода джокеров и четыре базы занимают те же семь позиций.
     Паук: сток стоит над первой колонкой и ширины колонн не берёт. */
  var cols = nCols;
  var g2 = tight ? 2 : Math.max(3, Math.min(9, availW * 0.012));

  /* высота самой глубокой колонки при текущей вентиляции */
  function deepest(fu, fd, chh) {
    var m = chh, i2, j2;
    for (i2 = 0; i2 < nCols; i2++) {
      var col = st.cols[i2], n = col.length, h = chh;
      for (j2 = 1; j2 < n; j2++) h += (col[j2].up ? fu : fd);
      if (h > m) m = h;
    }
    return m;
  }

  /* 1. размер карты по ширине */
  var cw = clamp((availW - g2 * (cols - 1)) / cols, MIN_W, MAXC);
  var ch = Math.round(cw * RATIO);
  var fanU = Math.max(4, Math.round(ch * FAN_UP_MAX));
  var fanD = Math.max(3, Math.round(ch * FAN_DOWN_MAX));
  var availH = H - padY * 2 - (nTop ? ch + g2 : 0);
  if (availH < ch) availH = ch;
  var need = deepest(fanU, fanD, ch);

  /* 2. подгоняем под высоту: сначала режем вентиляцию, затем карты.
        Так раскладка гарантированно помещается в любой экран (п. 1.10). */
  var guard, k, nU, nD, next;
  for (guard = 0; guard < 80 && need > availH; guard++) {
    k = availH / need;
    nU = Math.max(4, Math.round(fanU * k));
    nD = Math.max(3, Math.round(fanD * k));
    if (nU < fanU || nD < fanD) {
      fanU = nU; fanD = nD;
      need = deepest(fanU, fanD, ch);
      continue;
    }
    /* вентиляция уже на минимуме — уменьшаем карту */
    next = Math.max(MIN_W, Math.round(cw * k * 0.97));
    if (next >= cw) break;
    cw = next;
    ch = Math.round(cw * RATIO);
    g2 = tight ? 2 : Math.max(2, Math.round(cw * 0.10));
    availH = H - padY * 2 - (nTop ? ch + g2 : 0);
    if (availH < ch) availH = ch;
    fanU = Math.max(4, Math.round(ch * FAN_UP_MAX));
    fanD = Math.max(3, Math.round(ch * FAN_DOWN_MAX));
    need = deepest(fanU, fanD, ch);
  }
  /* последняя страховка: если карта не влезла даже на минимальной вентиляции */
  for (guard = 0; guard < 30 && need > availH && ch > 8; guard++) {
    next = Math.max(MIN_W, Math.round(cw * (availH / need) * 0.97));
    if (next >= cw) break;
    cw = next;
    ch = Math.round(cw * RATIO);
    g2 = tight ? 2 : Math.max(2, Math.round(cw * 0.10));
    availH = H - padY * 2 - (nTop ? ch + g2 : 0);
    if (availH < ch) availH = ch;
    fanU = Math.max(3, Math.round(ch * FAN_UP_MAX));
    fanD = Math.max(2, Math.round(ch * FAN_DOWN_MAX));
    need = deepest(fanU, fanD, ch);
  }

/* 3. Если по высоте остался запас — сначала раздвигаем веер.
         Карта под серией должна оставаться узнаваемой, поэтому
         открытые ограничены 62% высоты, закрытые — 22%. */
  for (guard = 0; guard < 16; guard++) {
    var slack = availH - deepest(fanU, fanD, ch);
    if (slack <= 3) break;
    var capU = Math.round(ch * 0.62), capD = Math.round(ch * 0.22);
    var nU2 = Math.min(capU, fanU + Math.max(1, Math.round(slack / 14)));
    var nD2 = Math.min(capD, fanD + Math.max(1, Math.round(slack / 40)));
    if (nU2 === fanU && nD2 === fanD) break;
    fanU = nU2; fanD = nD2;
  }

  /* 3b. В портрете ширина упирается в число колонок: карту увеличить
         нельзя, а высоты экрана остаётся много. Тогда карту растягиваем
         по высоте — она становится крупнее по площади, и на неё
         попасть пальцем заметно проще. Пропорция карты при этом
         отклоняется от физической, но не ломает геометрию поля. */
  var slack2 = availH - deepest(fanU, fanD, ch);
  if (tight && slack2 > 8 && cw < MIN_W * 1.9) {
    /* Не вытягиваем карту в трубу: пропорция должна остаться узнаваемой */
    var MAX_RATIO = 1.62;
    var want = Math.round(ch * Math.sqrt(1 + slack2 / (deepest(fanU, fanD, ch) || 1)));
    var cap = Math.round(cw * MAX_RATIO);
    if (want > ch) ch = Math.min(want, cap);
    if (deepest(fanU, fanD, ch) > availH) ch = Math.round(ch * availH / deepest(fanU, fanD, ch));
  }

  this.padX = padX; this.padY = padY;
  this.cardW = Math.round(cw); this.cardH = ch; this.gap = g2;
  this.fanUp = fanU; this.fanDown = fanD;
  this.topH = nTop ? ch : 0; this.topGap = nTop ? g2 : 0;
  this.nCols = nCols; this.isKL = isKL; this.isSP = isSP;

  /* --- позиции --- */
  var fullW = this.cardW * cols + g2 * (cols - 1);
  var startX = (W - fullW) / 2;
  this.originX = startX;

  /* вертикальное размещение: центрируем по САМОЙ ГЛУБОКОЙ колонке,
     иначе глубокие стопки уезжают за нижний край экрана (п. 1.10) */
  var contentH = Math.max(ch, deepest(fanU, fanD, ch));
  var topH = this.topH, topGap = this.topGap;
  var boxH = Math.max(ch, H - padY * 2 - (nTop ? topH + topGap : 0));
  var y0 = padY + Math.max(0, (boxH - contentH) / 2);

  this.cells.length = 0; this.founds.length = 0; this.cols.length = 0;
  this.stock = null; this.waste = null; this.jokerFound = null;
  var i;

  var slot = function (k) {
    return { x: Math.round(startX + k * (this.cardW + g2)), y: Math.round(y0), w: this.cardW, h: this.cardH };
  }.bind(this);

  if (isKL) {
    /* Косынка, верхняя строка слева направо:
       сток · отбой · колода джокеров · база ♠ · база ♣ · база ♥ · база ♦ */
    this.stock = slot(0);
    this.waste = slot(1);
    this.jokerFound = slot(2);
    for (i = 0; i < Deal.KL_FOUND; i++) this.founds.push(slot(3 + i));
  } else if (isSP) {
    /* Паук: сток слева, колода джокеров справа — обе в строке сверху,
       ширину колонн они не трогают. */
    this.stock = slot(0);
    this.jokerFound = slot(nCols - 1);
  }

  for (i = 0; i < nCols; i++) {
    this.cols.push({
      x: Math.round(startX + i * (this.cardW + g2)),
      y: Math.round(y0 + this.topH + this.topGap), w: this.cardW, h: this.cardH
    });
  }

  /* смещения карт внутри колонок */
  this.colOff.length = 0;
  for (i = 0; i < nCols; i++) {
    var off = [0], acc = 0;
    var col3 = st.cols[i];
    for (var q = 1; q < col3.length; q++) { acc += (col3[q].up ? fanU : fanD); off.push(acc); }
    this.colOff.push(off);
  }
  return this;
};

Layout.prototype.cardRect = function (colIdx, cardIdx, out) {
  var base = this.cols[colIdx], off = this.colOff[colIdx];
  out = out || {};
  out.x = base.x; out.y = base.y + (off[cardIdx] || 0);
  out.w = this.cardW; out.h = this.cardH;
  return out;
};
Layout.prototype.cardHeight = function (colIdx) {
  var off = this.colOff[colIdx];
  return this.cardH + (off[off.length - 1] || 0);
};

/* Прямоугольник ИМЕННО той серии, а не всей колонки.
   Для подсветки подсказки это критично: раньше там брался mvRect(),
   а для хода Паука он возвращает колонку целиком — игрок видел
   подсвеченную «всю разрозненную пачку», а снять мог одну-две
   нижние карты. */
Layout.prototype.runRect = function (colIdx, idx, len) {
  var base = this.cols[colIdx], off = this.colOff[colIdx];
  idx = Math.max(0, idx);
  len = Math.max(1, len);
  var y0 = base.y + (off[idx] || 0);
  var last = Math.min(off.length - 1, idx + len - 1);
  var y1 = base.y + (off[last] || 0);
  return { x: base.x, y: y0, w: this.cardW, h: (y1 - y0) + this.cardH };
};

/* ============================================================
   КОНТРОЛЛЕР
   ============================================================ */
function Game() {
  this.canvas = null;
  this.ctx = null;
  this.state = null;
  this.layout = new Layout({ cols: [], variant: 'klondike' });
  this.theme = 'aureum';
  this.back = 'aureum';

  this.moves = 0; this.undoUsed = 0; this.hintsUsed = 0;
  this.startedAt = 0; this.elapsed = 0; this.running = false; this.finished = false;
  this.limit = 0;                 /* лимит ходов (испытание), 0 = нет */
  this.seedLabel = '';

  this.undoStack = [];
  this.flies = [];
  this.gathers = [];               /* карты, летящие в колоду (сбор масти) */
  this.endFx = null;               /* финальная анимация: победа или поражение */
  this.pops = [];                 /* исчезающие масти */
  this.shakeCol = { idx: -1, t: 0 };

  this.drag = null;
  this.selected = null;           /* поднятая серия без перетаскивания */
  this.hover = null;
  this.hintFx = null;
  this.stockPulse = 0;            /* пульсация стока, когда сдача уже доступна */
  this.autoTimer = 0;
  this.autoOn = false;
  this.cursor = { col: 0, idx: -1 };

  this.handlers = {};
  this.fx = null;
  this.muted = false;
  this.sound = null;
  this.reducedMotion = false;
  /* Палец шире курсора: зона приёма и порог «это движение пальцем»
     на осязательном вводе делаем больше. Определяется по устройству,
     а не по ширине окна — планшет на паузе тоже осязательный. */
  this.touchMode = ('ontouchstart' in window) ||
    (navigator.maxTouchPoints > 0) ||
    (window.matchMedia && window.matchMedia('(pointer:coarse)').matches) || false;
  this.dragThreshold = this.touchMode ? 9 : 5;

  var self = this;
  this._loop = function (t) { self.frame(t); };
}

Game.prototype.on = function (ev, fn) { (this.handlers[ev] = this.handlers[ev] || []).push(fn); return this; };
Game.prototype.emit = function (ev, a, b) {
  var l = this.handlers[ev]; if (!l) return;
  for (var i = 0; i < l.length; i++) l[i](a, b);
};

/* ---------- инициализация холста ---------- */
Game.prototype.attach = function (canvas, fx) {
  this.canvas = canvas;
  this.ctx = canvas.getContext('2d');
  this.fx = fx;
  this.bindInput();
  this.resize();
  /* цикл кадров запускаем сразу — иначе поле не рисуется */
  if (!this._running) {
    this._running = true;
    this._last = 0;
    requestAnimationFrame(this._loop);
  }
};

/* ---------- создание партии ---------- */
Game.prototype.newGame = function (cfg) {
  cfg = cfg || {};
  var mode = cfg.mode || 'klondike';
  var rng = cfg.rng || RNG('r' + Math.floor(Math.random() * 1e9));
  var st;

  if (mode === 'spider') {
    var suits = cfg.variant || 4;
    st = cfg.state || Deal.spider(suits, rng, cfg.effort);
  } else {
    var set = (Save.get().settings) || {};
    st = cfg.state || Deal.kl(rng, {
      draw: (set.draw === 3 ? 3 : 1),
      /* 0 в настройках означает «без лимита», внутри это -1:
         так счётчик проходов нельзя случайно спутать с нулём. */
      redeals: (set.redeals === 0 ? -1 : (set.redeals || Deal.KL_DEAL_REDEALS))
    });
  }
  st.variant = (mode === 'spider') ? 'spider' : 'klondike';

  this.state = st;
  this.moves = 0; this.undoUsed = 0; this.hintsUsed = 0;
  this.elapsed = 0; this.startedAt = 0;
  this.finished = false; this.running = false;
  this.limit = cfg.limit || 0;
  this.seedLabel = cfg.seedLabel || '';
  this.undoStack.length = 0;
  this.flies.length = 0; this.pops.length = 0;
  this.gathers.length = 0; this.endFx = null;
  this.drag = null; this.selected = null; this.hintFx = null;
  this.hover = null;
  this.autoOn = false; this.autoTimer = 0;
  this.cursor.idx = -1;
  this.lastMove = null;
  this.stuckShown = false;
  this.recentPos = null; this.recentOrder = null;
  this.suitIgnited = { 0: false, 1: false, 2: false, 3: false };

  this.layout.state = st;
  this.relayout();
  /* Раздача партии: карты вылетают из стока по очереди. Только что
     начатую партию — а не загруженную: при загрузке из сохранения
     доска уже готова, и летящие карты мигнули бы на экране. */
  if (cfg.noAnim !== true) this.playDeal();
  /* Прогревочный расклад при загрузке не должен попасть в сохранение.
     Раньше он попадал: newGame() ставил отложенный save(), и через
     350 мс пустая партия затирала настоящий прогресс игрока. */
  this.noSave = !!cfg.noSave;
  if (!this.noSave) this.save();
  this.emit('change');
  return st;
};

/* ---------- сохранение/загрузка ---------- */
Game.prototype.serialize = function () {
  if (!this.state) return null;
  var st = this.state;
  var out = { v: this.state.variant, cols: [], free: [], found: [], suits: st.suits, done: st.done || 0 };
  var i, j;
  for (i = 0; i < st.cols.length; i++) {
    var c = [];
    for (j = 0; j < st.cols[i].length; j++) c.push([st.cols[i][j].r, st.cols[i][j].s, st.cols[i][j].up ? 1 : 0]);
    out.cols.push(c);
  }
  /* сток Паука: без него сохранённая партия продолжается на пустом столе */
  if (st.stock) {
    out.stock = [];
    for (i = 0; i < st.stock.length; i++) out.stock.push([st.stock[i].r, st.stock[i].s, st.stock[i].up ? 1 : 0]);
  }
  /* колода джокеров — общая для обоих режимов */
  if (st.jokers) {
    out.jokers = [];
    for (i = 0; i < st.jokers.length; i++) out.jokers.push([st.jokers[i].r, st.jokers[i].s, st.jokers[i].up ? 1 : 0]);
  }
  if (out.v === 'klondike') {
    /* отбой и остаток проходов — без них партия продолжалась бы
       с пустым отбоем и бесконечным числом переворотов */
    out.waste = [];
    for (i = 0; i < st.waste.length; i++) out.waste.push([st.waste[i].r, st.waste[i].s, st.waste[i].up ? 1 : 0]);
    out.redeals = st.redeals;
    out.draw = st.draw;
    for (i = 0; i < Deal.KL_FOUND; i++) {
      var g = [];
      for (j = 0; j < st.found[i].length; j++) g.push([st.found[i][j].r, st.found[i][j].s, 1]);
      out.found.push(g);
    }
  }
  return {
    s: out, moves: this.moves, undoUsed: this.undoUsed, hints: this.hintsUsed,
    elapsed: this.elapsed, limit: this.limit, seed: this.seedLabel, started: this.startedAt
  };
};

Game.prototype.deserialize = function (data) {
  if (!data || !data.s) return false;
  var s = data.s;
  /* Сохранения от старой версии (свободные ячейки, 8 колонок) сюда
     не подходят: у них другая форма и другой набор ходов. Лучше честно
     отказаться — игрок увидит «новую партию», чем сломанную доску. */
  if (s.v !== 'spider' && s.v !== 'klondike') return false;
  var st = { variant: s.v, suits: s.suits, done: s.done || 0, cols: [], free: [], found: [] };
  var i, j;
  for (i = 0; i < s.cols.length; i++) {
    var c = [];
    for (j = 0; j < s.cols[i].length; j++) c.push(newCard(s.cols[i][j][0], s.cols[i][j][1], s.cols[i][j][2]));
    st.cols.push(c);
  }
  /* сток Паука; у старых сохранений его нет — тогда колода считается пустой */
  if (s.stock) {
    st.stock = [];
    for (i = 0; i < s.stock.length; i++) st.stock.push(newCard(s.stock[i][0], s.stock[i][1], s.stock[i][2]));
  }
  /* колода джокеров */
  if (s.jokers) {
    st.jokers = [];
    for (i = 0; i < s.jokers.length; i++) st.jokers.push(newCard(s.jokers[i][0], s.jokers[i][1], s.jokers[i][2]));
  }
  if (s.v === 'klondike') {
    st.waste = [];
    if (s.waste) for (i = 0; i < s.waste.length; i++) st.waste.push(newCard(s.waste[i][0], s.waste[i][1], s.waste[i][2]));
    st.redeals = s.redeals === undefined ? Deal.KL_DEAL_REDEALS : s.redeals;
    st.draw = s.draw || 1;
    for (i = 0; i < Deal.KL_FOUND; i++) {
      var g = [];
      if (s.found && s.found[i]) for (j = 0; j < s.found[i].length; j++) g.push(newCard(s.found[i][j][0], s.found[i][j][1], true));
      st.found.push(g);
    }
  } else {
    st.stock = st.stock || [];
  }
  this.state = st;
  this.moves = data.moves || 0;
  this.undoUsed = data.undoUsed || 0;
  this.hintsUsed = data.hints || 0;
  this.elapsed = data.elapsed || 0;
  this.limit = data.limit || 0;
  this.seedLabel = data.seed || '';
  this.startedAt = data.started || 0;
  this.undoStack.length = 0;
  this.finished = false; this.running = false;
  this.drag = null; this.selected = null; this.hintFx = null;
  this.hover = null;
  this.autoOn = false;
  this.lastMove = null;
  this.stuckShown = false;
  this.noSave = false;
  this.recentPos = null; this.recentOrder = null;
  this.resetAuto();
  this.suitIgnited = { 0: false, 1: false, 2: false, 3: false };
  this.layout.state = st;
  this.relayout();
  this.emit('change');
  return true;
};

Game.prototype.save = function () {
  /* Прогревочная партия при загрузке в сохранение не идёт: иначе
     пустой расклад затирает настоящий прогресс игрока. */
  if (this._saveTimer) return;
  if (this.noSave) return;
  var self = this;
  this._saveTimer = setTimeout(function () {
    self._saveTimer = null;
    if (self.noSave) return;
    if (typeof Save === 'undefined' || !Save) return;
    try { Save.setGame(self.serialize()); } catch (e) {}
  }, 350);
};

/* Сбросить сохранение партии. Вызывается при победе, поражении,
   «Новая партия» и выходе сдаться — и только в этих случаях. */
Game.prototype.dropSave = function () {
  if (this._saveTimer) { clearTimeout(this._saveTimer); this._saveTimer = null; }
  try { if (typeof Save !== 'undefined' && Save) Save.clearGame(); } catch (e) {}
};

/* ---------- геометрия ---------- */
Game.prototype.resize = function () {
  if (!this.canvas) return;
  var W = this.canvas.clientWidth || window.innerWidth;
  var H = this.canvas.clientHeight || window.innerHeight;
  var dpr = Math.min(window.devicePixelRatio || 1, 2);
  this.canvas.width = Math.round(W * dpr);
  this.canvas.height = Math.round(H * dpr);
  this.ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
  this.vw = W; this.vh = H;
  this.relayout();
};

Game.prototype.availableBox = function () {
  var top = 0, bottom = 0;
  try {
    var hud = document.querySelector('#scr-game .hud');
    var hud2 = document.querySelector('#scr-game .hud2');
    if (hud) top = hud.getBoundingClientRect().height;
    if (hud2) bottom = hud2.getBoundingClientRect().height;
  } catch (e) {}
  /* Подложки HUD стали прозрачными, поэтому карты могут подступать
     к самому краю. Запас берём от высоты самих полос — тогда поле
     гарантированно не наезжает на кнопки ни на одном экране. */
  var extraTop = 8, extraBottom = 8;
  var cs = null;
  try { cs = getComputedStyle(document.documentElement); } catch (e) {}
  var sbTop = 0, sbBottom = 0, safeT = 0, safeB = 0;
  if (cs) {
    sbTop = px(cs.getPropertyValue('--sb-top'));
    sbBottom = px(cs.getPropertyValue('--sb-bottom'));
    safeT = px(cs.getPropertyValue('--safe-t'));
    safeB = px(cs.getPropertyValue('--safe-b'));
  }
  return {
    x: 0, y: top + extraTop + safeT + sbTop,
    w: this.vw, h: Math.max(120, this.vh - top - bottom - extraTop - extraBottom - safeT - safeB - sbTop - sbBottom)
  };
};
function px(v) { v = parseFloat(v); return isFinite(v) ? v : 0; }

Game.prototype.relayout = function () {
  if (!this.state || !this.vw) return;
  var box = this.availableBox();
  var big = false;
  try { big = !!this.bigCards; } catch (e) {}
  this.layout.state = this.state;
  this.layout.solve(box.w, box.h, { big: big });
  this.boardY = box.y;
  this.emit('layout');
};

/* ============================================================
   ВВОД
   ============================================================ */
Game.prototype.bindInput = function () {
  var self = this, c = this.canvas;
  if (!c) return;
  if (this._bound) return;
  this._bound = true;

  c.addEventListener('pointerdown', function (e) { self.onDown(e); }, { passive: false });
  c.addEventListener('pointermove', function (e) { self.onMove(e); }, { passive: false });
  c.addEventListener('pointerup', function (e) { self.onUp(e); }, { passive: false });
  c.addEventListener('pointercancel', function (e) { self.cancelDrag(); });
  c.addEventListener('contextmenu', function (e) { e.preventDefault(); });
  window.addEventListener('keydown', function (e) { self.onKey(e); });
};

Game.prototype.pt = function (e) {
  var r = this.canvas.getBoundingClientRect();
  return { x: e.clientX - r.left, y: e.clientY - r.top - this.boardY };
};

Game.prototype.hitCard = function (px, py) {
  var st = this.state, L = this.layout;
  /* Запас вокруг полосы карты берём от её СОБСТВЕННОЙ высоты.
     Раньше он был фиксированным (4px у Косынки, до 26px у Паука) и не
     зависел от веера: в плотной стопке полосы карт уже 5px, зоны
     соседей перекрывались, и нажатие на верхнюю карту брало нижнюю.
     Из нижней серия короче — игрок видел пять карт, а переносил две.
     Треть от высоты полосы гарантирует, что зона не заходит за
     середину соседа: точка в середине карты всегда даёт эту карту. */
  var n = st.cols.length;
  for (var c = n - 1; c >= 0; c--) {
    var col = st.cols[c], base = L.cols[c], off = L.colOff[c], len = col.length;
    if (px < base.x || px > base.x + L.cardW) continue;
    for (var i = len - 1; i >= 0; i--) {
      var y = base.y + off[i];
      var h = (i === len - 1) ? L.cardH : (off[i + 1] - off[i]);
      /* запас ограничен зазором СВЕРХУ: иначе нижняя карта, у которой
         полоса во всю высоту, забирала бы край соседа над собой */
      var above = (i > 0) ? (off[i] - off[i - 1]) : L.cardH;
      var slF = Math.min(4, above / 3);
      if (py >= y - slF && py <= y + h + slF) return { col: c, idx: i };
    }
  }
  if (st.variant === 'klondike') {
    /* отбой: видна всегда только верхняя карта */
    if (L.waste && st.waste.length) {
      var wb = L.waste;
      if (px >= wb.x - 3 && px <= wb.x + wb.w + 3 && py >= wb.y - 3 && py <= wb.y + wb.h + 3) return { waste: true };
    }
    for (var b = 0; b < st.found.length; b++) {
      if (!st.found[b].length) continue;
      var fb = L.founds[b];
      var nn = st.found[b].length;
      var yy = fb.y - (nn - 1) * Math.max(3, L.fanDown);
      if (px >= fb.x - 3 && px <= fb.x + fb.w + 3 && py >= yy - 3 && py <= fb.y + fb.h + 3) return { found: b };
    }
  }
  return null;
};

/* Попал ли палец в слот стока. Зона намеренно строго по карте:
   рядом первая колонна, и широкий запас увёл бы нажатие на карту стола. */
Game.prototype.hitStock = function (px, py) {
  var st = this.state, L = this.layout;
  if (!st || !L.stock) return false;
  return px >= L.stock.x && px <= L.stock.x + L.stock.w &&
    py >= L.stock.y && py <= L.stock.y + L.stock.h;
};

/* Отбой Косынки: с него забирают. Запас маленький — рядом базы. */
Game.prototype.hitWaste = function (px, py) {
  var st = this.state, L = this.layout;
  if (!st || st.variant !== 'klondike' || !L.waste || !st.waste.length) return false;
  return px >= L.waste.x - 3 && px <= L.waste.x + L.waste.w + 3 &&
    py >= L.waste.y - 3 && py <= L.waste.y + L.waste.h + 3;
};

Game.prototype.pickRun = function (col, idx) {
  var st = this.state, arr = st.cols[col];
  if (st.variant === 'spider') {
    if (!arr[idx].up) return null;
    /* Серия, которая уходит вместе с нажатой картой: сама карта и
       всё, что можно положить следом. Раньше сначала требовалась
       серия ДО САМОГО НИЗА колонны, а если она не собиралась — игра
       отказывала в ходе. В колонне 10,9,8,7,3 нельзя было взять ни 10,
       ни 9, ни 8, хотя правила разрешают унести 9,8,7 и отдельно 8.
       Длина считается ТЕМ ЖЕ chainLen, что и в генераторе ходов, —
       подъём и список ходов не могут разойтись (иначе поднятое
       оказывается некуда положить). */
    var len = Rules.SPIDER.chainLen(arr, idx);
    if (!Rules.SPIDER.runValid(arr.slice(idx, idx + len))) return null;
    return { col: col, idx: idx, len: len };
  }
  /* Косынка: то же самое — серия от нажатой карты вниз, какой бы длины
     она ни была. Именно это нужно для столба с джокером: в колонне
     8♠, джокер-7, 6♣ тап по 8♠ поднимает пару 8♠+джокер-7, и её можно
     положить на 9 другой масти — карты снизу (6♣) остаются на месте,
     ровно как при переносе части обычной стопки. Правило приёма на
     цель то же самое, что и у Паука, различаются только масть и цвет. */
  if (!arr[idx].up) return null;
  var klen = Deal.klChainLen(arr, idx);
  if (!Deal.klRunOk(arr.slice(idx, idx + klen))) return null;
  return { col: col, idx: idx, len: klen };
};

Game.prototype.onDown = function (e) {
  if (!this.state || this.finished) return;
  if (e.button !== undefined && e.button !== 0 && e.pointerType === 'mouse') return;
  e.preventDefault();
  this.stopAuto();
  var p = this.pt(e);
  var hit = this.hitCard(p.x, p.y);
  this.pointerId = e.pointerId;

  /* Смещение точки захвата внутри карты. Без него карта «прыгает»
     так, что её левый верхний угол мгновенно оказывается под пальцем. */
  var grabDX = 0, grabDY = 0;

  /* сток: у Паука — сдать строку, у Косынки — добор из колоды */
  if (this.hitStock(p.x, p.y)) { this.drawStock(); return; }
  /* отбой Косынки: единственная доступная карта */
  if (this.hitWaste(p.x, p.y)) {
    var orgW = { x: this.layout.waste.x, y: this.layout.waste.y };
    grabDX = p.x - orgW.x; grabDY = p.y - orgW.y;
    this.drag = {
      run: { waste: true, len: 1 }, x: p.x, y: p.y, ox: p.x, oy: p.y,
      grabDX: grabDX, grabDY: grabDY,
      vx: 0, rot: 0, moved: false,
      from: orgW
    };
    this.tapInfo = { t: Date.now(), run: this.drag.run, waste: true };
    this.emit('select', this.drag.run);
    if (this.canvas.setPointerCapture) {
      try { this.canvas.setPointerCapture(e.pointerId); } catch (err) {}
    }
    return;
  }

  if (!hit) {
    /* Палец не попал ни на какую карту.
       Если серия уже поднята — даём жесту начаться от неё: тап по цели
       её положит, тап мимо снимет выделение, а сдвиг пальца станет
       обычным перетаскиванием. Раньше выделение здесь безусловно
       стиралось, и «поднять → тапнуть пустую колонку» никогда не
       доигрывалось до хода. */
    if (this.selected) {
      var orgS = this.stackOrigin(this.selected);
      this.drag = {
        run: this.selected, x: p.x, y: p.y, ox: p.x, oy: p.y,
        grabDX: p.x - orgS.x, grabDY: p.y - orgS.y,
        vx: 0, rot: 0, moved: false, from: orgS
      };
      if (this.canvas.setPointerCapture) {
        try { this.canvas.setPointerCapture(e.pointerId); } catch (err) {}
      }
      return;
    }
    this.emit('select', null);
    return;
  }

  if (hit.col !== undefined) {
    var run = this.pickRun(hit.col, hit.idx);
    /* Закрытая карта просто не реагирует. Раньше здесь играла ошибка
       «ход невозможен» — игрок тапал по рубашке и получал красный тост
       с тряской, хотя ничего неправильного не делал. */
    if (!run) return;
    var org = this.stackOrigin(run);
    grabDX = p.x - org.x; grabDY = p.y - org.y;
    this.drag = {
      run: run, x: p.x, y: p.y, ox: p.x, oy: p.y,
      grabDX: grabDX, grabDY: grabDY,
      vx: 0, rot: 0, moved: false,
      from: org
    };
    this.tapInfo = { t: Date.now(), run: run, col: hit.col };
    this.emit('select', run);
  } else if (hit.found !== undefined) {
    var fd = this.state.found[hit.found];
    if (!fd.length) return;
    var orgF = { x: this.layout.founds[hit.found].x, y: this.layout.founds[hit.found].y };
    grabDX = p.x - orgF.x; grabDY = p.y - orgF.y;
    this.drag = {
      run: { found: hit.found, len: 1 }, x: p.x, y: p.y, ox: p.x, oy: p.y,
      grabDX: grabDX, grabDY: grabDY,
      vx: 0, rot: 0, moved: false,
      from: orgF
    };
    this.tapInfo = { t: Date.now(), run: this.drag.run, found: hit.found };
    this.emit('select', this.drag.run);
  }
  if (this.canvas.setPointerCapture) {
    try { this.canvas.setPointerCapture(e.pointerId); } catch (err) {}
  }
};

Game.prototype.stackOrigin = function (run) {
  var L = this.layout;
  if (run.waste) return { x: L.waste.x, y: L.waste.y };
  if (run.found !== undefined) return { x: L.founds[run.found].x, y: L.founds[run.found].y };
  var r = L.cardRect(run.col, run.idx);
  return { x: r.x, y: r.y };
};

/* Единая проверка «можно ли это положить сюда».
   Возвращает: ход — если законен, 'same' — если это исходная колонка
   (карта вернётся на место, ошибкой это не считается), иначе null.

   Подсветка и сам ход обязаны решать ОДНО И ТО ЖЕ. Раньше подсветка
   брала только геометрию и загоралась на любой колонке под пальцем,
   а законность проверялась лишь при отпускании: игра подсвечивала
   место, куда ход невозможен, и только потом отказывала. Для игрока
   это выглядело как поломка. */
Game.prototype.moveTo = function (run, tgt) {
  var st = this.state;
  if (!run || !tgt || !st) return null;
  var mv = null;

  if (st.variant === 'spider') {
    if (run.found !== undefined) return null;
    if (tgt.col === undefined) return null;
    if (tgt.col === run.col) return 'same';
    mv = { k: 'sp', from: run.col, to: tgt.col, idx: run.idx, len: run.len };
    return Rules.SPIDER.canMove(st, mv) ? mv : null;
  }

  /* ---------- КОСЫНКА ---------- */
  /* колода джокеров: на неё кладётся одна карта — джокер,
     и только тот, чей номер продолжает убывающий ряд. Отказ с
     причиной: игрок должен знать, что ждёт колода, иначе слот
     выглядит нерабочим. */
  if (tgt.joker !== undefined) {
    this.rejectReason = 'joker';
    if (run.len > 1) return null;
    if (run.col !== undefined) mv = { k: 'kj', c: run.col };
    else if (run.waste) mv = { k: 'wj' };
    else return null;
    return Rules.KL.canMove(st, mv) ? mv : null;
  }
  if (tgt.found !== undefined) {
    if (run.found !== undefined) return null;
    /* На базу принимается ровно одна карта, и решает правило приёма
       (Deal.klBaseAccepts), а не сверка со списком ходов. Базы не
       закреплены за мастями: пустую открывает любой туз, и база
       становится базой его масти. */
    var card = null;
    if (run.col !== undefined) {
      if (run.len > 1) return null;
      if (!st.cols[run.col].length) return null;
      card = st.cols[run.col][st.cols[run.col].length - 1];
      mv = { k: 'kx', c: run.col, t: tgt.found };
    } else if (run.waste) {
      if (run.len > 1) return null;
      if (!st.waste.length) return null;
      card = st.waste[st.waste.length - 1];
      mv = { k: 'wf', t: tgt.found };
    } else return null;
    if (!card || !Deal.klBaseAccepts(st, card, tgt.found)) return null;
    return Rules.KL.canMove(st, mv) ? mv : null;
  }
  if (tgt.col !== undefined) {
    if (run.col === tgt.col) return 'same';
    if (run.found !== undefined) mv = { k: 'bk', t: run.found, c: tgt.col };
    else if (run.col !== undefined) mv = { k: 'kc', c: run.col, f: tgt.col, idx: run.idx, len: run.len };
    else if (run.waste) {
      /* с отбоя доступна только одна карта */
      if (run.len > 1) return null;
      mv = { k: 'wc', c: tgt.col };
    }
    else return null;
    return Rules.KL.canMove(st, mv) ? mv : null;
  }
  return null;
};

/* Прямоугольник серии для подсветки подсказки: ровно те карты,
   которые игрок снимет, нажав на них. */
Game.prototype.hintRect = function (h) {
  var L = this.layout, st = this.state;
  if (!h || !st) return null;
  /* подсказка «сдайте строку из стока» / «возьмите из колоды» —
     светится сам слот */
  if (h.k === 'sd' || h.k === 'so') {
    return L.stock ? { x: L.stock.x, y: L.stock.y, w: L.stock.w, h: L.stock.h } : null;
  }
  if (h.k === 'sp') {
    var col = st.cols[h.from];
    var at = (h.idx === undefined) ? (col.length - h.len) : h.idx;
    return L.runRect(h.from, at, h.len);
  }
  if (h.k === 'kc') {
    var c = st.cols[h.c];
    var at2 = (h.idx === undefined) ? (c.length - h.len) : h.idx;
    return L.runRect(h.c, at2, h.len);
  }
  if (h.k === 'kx') return L.runRect(h.c, st.cols[h.c].length - 1, 1);
  if (h.k === 'wc') return L.waste ? { x: L.waste.x, y: L.waste.y, w: L.cardW, h: L.cardH } : null;
  if (h.k === 'wf' || h.k === 'wj') {
    return L.waste ? { x: L.waste.x, y: L.waste.y, w: L.cardW, h: L.cardH } : null;
  }
  if (h.k === 'kj') return L.runRect(h.c, st.cols[h.c].length - 1, 1);
  if (h.k === 'bk') {
    var fb = L.founds[h.t];
    var n = st.found[h.t].length;
    return fb ? { x: fb.x, y: fb.y - (n - 1) * Math.max(3, L.fanDown), w: L.cardW, h: L.cardH } : null;
  }
  return this.mvRect(h);
};

Game.prototype.onMove = function (e) {
  if (!this.drag) return;
  e.preventDefault();
  var p = this.pt(e);
  var dx = p.x - this.drag.ox, dy = p.y - this.drag.oy;
  if (Math.abs(dx) > this.dragThreshold || Math.abs(dy) > this.dragThreshold) this.drag.moved = true;
  this.drag.x = p.x; this.drag.y = p.y;
  this.drag.vx = dx;
  var target = clamp(dx / 90, -0.16, 0.16);
  this.drag.rot = this.reducedMotion ? 0 : target;

  /* Подсвечиваем ТОЛЬКО то, куда ход действительно пройдёт.
     Иначе игра загорается под невозможный ход и отказывает после
     отпускания — выглядит как поломка, хотя правила соблюдены. */
  var geo = this.targetAt(p.x, p.y, this.drag.run);
  var verdict = geo ? this.moveTo(this.drag.run, geo) : null;
  var tgt = verdict && verdict !== 'same' ? geo : null;
  this.drag.target = tgt;
  /* Колонка под пальцем при перетаскивании: верхняя карта этой колонки
     приподнимается (см. draw), показывая, куда серия встанет.
       Раньше this.hover никогда не присваивался — подсветка была мёртвым
       кодом. */
  this.hover = (tgt && tgt.col !== undefined) ? tgt.col : null;
  this.emit('hover', tgt);
};

Game.prototype.onUp = function (e) {
  if (!this.drag) return;
  e.preventDefault();
  var d = this.drag, p = this.pt(e);
  this.tapInfo = null;
  this.hover = null;

  if (!d.moved) {
    /* Одиночное касание (палец не сдвигали). Три случая:
         1) по поднятой серии — положить туда, куда ткнули, иначе опустить;
         2) при выделении — попробовать положить выделенное в цель под пальцем;
         3) без выделения — поднять то, что под пальцем.
       Раньше быстрый тап считался «двойным»: tapInfo записывался в onDown
       и сравнивался в onUp сам с собой, поэтому ветка подъёма была
       недостижимой. Игрок не мог поднять карту тапом (только долгим
       нажатием), а тап по отбою или базе уходил в commit без хода и
       отвечал ложной ошибкой с тряской. */
    var sel = this.selected;
    if (sel && this.sameRun(sel, d.run)) {
      var t1 = this.targetAt(p.x, p.y, d.run);
      var v1 = t1 ? this.moveTo(d.run, t1) : null;
      /* «Свой» слот (своя колонка, свой отбой, своя база) — это не цель,
         а место, откуда серию взяли: второй тап по нему просто опускает. */
      var ownSlot = t1 && ((t1.col !== undefined && t1.col === d.run.col) ||
        (t1.waste && d.run.waste) ||
        (t1.found !== undefined && t1.found === d.run.found));
      this.drag = null;
      if (v1 && v1 !== 'same') {
        this.selected = null;
        this.commit(d.run, t1);
        return;
      }
      if (t1 && !v1 && !ownSlot) {
        /* причина отказа важна: колода джокеров требует свой номер,
           и общее правило про цвет с рангом тут ни при чём */
        this.invalid(this.rejectReason);
        this.rejectReason = null;
        return;
      }
      this.selected = null;
      this.emit('select', null);
      return;
    }
    if (sel) {
      var t2 = this.targetAt(p.x, p.y, sel);
      var v2 = t2 ? this.moveTo(sel, t2) : null;
      if (v2 && v2 !== 'same') {
        this.drag = null;
        this.selected = null;
        this.commit(sel, t2);
        return;
      }
      /* Тап пришёлся на другую карту — выделение просто переходит на неё.
         Так ведут себя тап-солитёры: промах тапа не читается как отказ. */
    }
    this.selected = d.run;
    this.emit('select', d.run);
    this.drag = null;
    return;
  }

  this.drag = null;
  this.selected = null;
  var tgt = this.targetAt(p.x, p.y, d.run);
  if (tgt) this.commit(d.run, tgt);
  else this.returnAnim(d);
  this.rejectReason = null;
};

Game.prototype.sameRun = function (a, b) {
  if (!a || !b) return false;
  return a.col === b.col && a.waste === b.waste && a.found === b.found && a.idx === b.idx && a.len === b.len;
};

Game.prototype.cancelDrag = function () {
  if (this.drag) this.returnAnim(this.drag);
  this.drag = null; this.selected = null; this.hover = null;
};

/* ---------------------------------------------------------------
   ЗОНА ПРИЁМА И ПОДСВЕТКА — ОДИН И ТОТ ЖЕ ПРЯМОУГОЛЬНИК.
   Раньше зона приёма была шире подсветки (запас не рисовался),
   из-за чего игрок вёл карту в «пустое место», где не было рамки.
   Теперь обе вещи берутся из dropZone(), расхождение невозможно.
   --------------------------------------------------------------- */
Game.prototype.dropZone = function (t) {
  var L = this.layout, st = this.state, r = null;
  var isTop = (t.found !== undefined || t.joker !== undefined || t.waste !== undefined);
  if (t.stock !== undefined) {
    if (L.stock) r = { x: L.stock.x, y: L.stock.y, w: L.cardW, h: L.cardH };
  } else if (t.found !== undefined) {
    var fb = L.founds[t.found];
    if (fb && st.found[t.found]) {
      var n = st.found[t.found].length;
      var spread = (n - 1) * Math.max(3, L.fanDown);
      r = { x: fb.x, y: fb.y - spread, w: L.cardW, h: L.cardH + spread };
    }
  } else if (t.joker !== undefined) {
    /* колода джокеров — свой слот в верхней строке */
    if (L.jokerFound) r = { x: L.jokerFound.x, y: L.jokerFound.y, w: L.jokerFound.w, h: L.jokerFound.h };
  } else if (t.waste !== undefined) {
    if (L.waste) r = { x: L.waste.x, y: L.waste.y, w: L.cardW, h: L.cardH };
  } else if (t.col !== undefined) {
    var base = L.cols[t.col];
    if (base) r = { x: base.x, y: base.y, w: L.cardW, h: L.cardHeight(t.col) };
  }
  if (!r) return null;
  /* Запас под палец. Колонки прощают промах, там он щедрый.
     Верхний ряд — маленький и точный, там запас крошечный: раньше он
     был таким же, и зона ячейки накрывала верх колонки. Сброс в
     колонку уходил в ячейку, а та ход отвергала. */
  var pad = isTop
    ? (this.touchMode ? 6 : 4)
    : (this.touchMode ? Math.max(26, L.cardW * 0.42) : Math.max(16, L.cardW * 0.24));
  var z = { x: r.x - pad, y: r.y - pad, w: r.w + pad * 2, h: r.h + pad * 2, base: r };
  /* Верхний ряд не заходит на колонны ни при каком запасе. */
  if (isTop) {
    var bottom = (L.cols && L.cols.length) ? L.cols[0].y : Infinity;
    if (z.y + z.h > bottom) z.h = Math.max(1, bottom - z.y);
  } else if (z.y < r.y) {
    /* Колонна тоже не забирается в верхний ряд: запас нужен вниз и
       вбок, где стопка глубокая и палец промахивается. */
    z.h = Math.max(1, z.h - (r.y - z.y));
    z.y = r.y;
  }
  return z;
};

Game.prototype.targetAt = function (x, y, run) {
  var L = this.layout, best = null, bestD = 1e9;
  var colTop = (L.cols && L.cols.length) ? L.cols[0].y : Infinity;
  var what = run || (this.drag ? this.drag.run : this.selected);
  var cands = [];

  /* Верхний ряд и колонны разнесены по вертикали: палец выше верхнего
     края колонн относится к стоку, отбою, колоде джокеров и базам,
     ниже — к колоннам. */
  if (this.state.variant === 'klondike' && y < colTop) {
    for (var b = 0; b < L.founds.length; b++) {
      var zb = this.dropZone({ found: b });
      if (zb && insideRect(x, y, zb)) return { found: b };
    }
    /* колода джокеров — между отбоем и базами */
    var zj = this.dropZone({ joker: true });
    if (zj && insideRect(x, y, zj)) return { joker: true };
    /* сток и отбой — слева; на них карта не кладётся, но возврат
       отбоя в сток («так можно» — подсказка про добор) подсвечивается */
    var zs = this.dropZone({ stock: true });
    if (zs && insideRect(x, y, zs)) return { stock: true };
    var zw = this.dropZone({ waste: true });
    if (zw && insideRect(x, y, zw)) return { waste: true };
  }

  /* Колонки: собираем ВСЕ, чья зона содержит палец. Раньше бралась
     ближайшая по центру — промах между колонками уходил в соседнюю,
     она отказывала, и ход, который правила разрешают, выглядел
     как «не даёт переложить». Сначала пробуем те, куда серия
     реально встанет, и только если таких нет — ближайшую, чтобы
     игра показала объяснение, а не молча вернула карту. */
  for (var i = 0; i < L.nCols; i++) {
    var zi = this.dropZone({ col: i });
    if (!zi) continue;
    if (x < zi.x || x > zi.x + zi.w) continue;
    /* по вертикали достаточно попасть в верхнюю половину карты
       либо в саму колонку — глубокая стопка тянется далеко вниз */
    if (y < zi.y || y > zi.y + zi.h) continue;
    cands.push({ col: i, d: Math.abs(x - (zi.base.x + L.cardW / 2)) });
    if (Math.abs(x - (zi.base.x + L.cardW / 2)) < bestD) {
      bestD = Math.abs(x - (zi.base.x + L.cardW / 2)); best = { col: i };
    }
  }
  if (cands.length > 1 && what) {
    cands.sort(function (a, b2) { return a.d - b2.d; });
    for (var q = 0; q < cands.length; q++) {
      var v = this.moveTo(what, { col: cands[q].col });
      if (v && v !== 'same') return { col: cands[q].col };
    }
  }
  return best;
};

function insideRect(x, y, r) {
  if (!r) return false;
  return x >= r.x && x <= r.x + r.w && y >= r.y && y <= r.y + r.h;
}

/* ============================================================
   ХОДЫ
   ============================================================ */
Game.prototype.pushUndo = function () {
  this.undoStack.push({
    s: this.serialize(),
    moves: this.moves,
    elapsed: this.elapsed
  });
  if (this.undoStack.length > 120) this.undoStack.shift();
};

Game.prototype.canUndo = function () { return this.undoStack.length > 0; };

Game.prototype.undo = function () {
  if (!this.undoStack.length || this.finished) return false;
  this.stopAuto();
  var prev = this.undoStack.pop();
  var anim = this.serialize();
  this.deserialize(prev.s);
  this.moves = prev.moves;
  this.elapsed = prev.elapsed;
  this.undoUsed++;
  this.clearFlights();
  this.gathers.length = 0;
  this.hintFx = null;
  /* короткая вспышка «назад» */
  this.emit('undo', anim);
  this.emit('change');
  this.save();
  if (this.sound) this.sound.play('undo');
  return true;
};

Game.prototype.commit = function (run, tgt) {
  var st = this.state, mv = null;
  /* ход игрока всегда сбрасывает расчётный план */
  this.stopAuto();
  this.resetAuto();

  /* Решение принимает та же функция, что и подсветка. Иначе они
     разойдутся — и игра снова станет подсвечивать невозможный ход. */
  var verdict = this.moveTo(run, tgt);
  if (verdict === 'same') { this.returnAnim({ run: run }); return; }
  if (!verdict) {
    /* причина отказа: колода джокеров требует свой номер, и об этом
       надо сказать прямо, а не общим правилом про цвет и ранг */
    this.invalid(this.rejectReason);
    this.rejectReason = null;
    return;
  }
  this.rejectReason = null;
  mv = verdict;

  this.pushUndo();
  this.snapshotCards(run);
  var suitsBefore = this.foundCounts();
  /* Прямоугольники ДО хода: после apply карты уже на новых местах,
     и без этого снимка им некуда «долетать» — они просто щёлкали
     в новое место. Тем же снимком оседают карты, которые сдвинулись
     под ними. */
  var rects = this.reducedMotion ? null : this.snapshotRects();
  /* геометрия доски ДО хода: если после хода раскладка пересчитается
     иначе — весь стол перетекает в новое состояние плавно */
  var geo = this.reducedMotion ? null : this.snapshotLayout();

  /* Геометрию сбора в колоду снимаем ДО применения хода: после
     apply карт на прежнем месте уже нет, и летящей стопке неоткуда
     взяться — столб масти просто исчезал. */
  var gath = this.gatherPlan(run, mv);

  /* Правила возвращают, сколько мастей (или колод джокеров) собрал ход.
     Раньше этот ответ отбрасывался, и полёт собранного не запускался
     вовсе: у Паука анимация ждёт флага «собрано», а флаг всегда был
     нулём. Масть просто исчезала со стола без полёта. */
  var collected = Rules.apply(st, mv);
  this.relayout();
  var adapting = !!(geo && this.layoutChanged(geo));
  if (adapting) this.startAdapt(geo, ADAPT_DUR);
  this.slideTo(rects, adapting ? ADAPT_DUR : 0.24);
  this.moves++;
  /* предыдущий ход помнит подсказка: обратный ход она не предлагает */
  this.lastMove = mv;

  this.afterMove(run, mv, collected ? 1 : 0, suitsBefore, gath);
  return true;
};

/* Сдача из стока Паука: по одной карте в каждую колонку.
   Отказываемся, когда колоды нет или есть пустая колонка — тогда
   игроку показывается объяснение, а не молчаливый возврат. */
Game.prototype.dealStock = function () {
  var st = this.state;
  if (!st || st.variant !== 'spider') return false;
  if (this.finished) return false;
  if (!Rules.SPIDER.canDeal(st)) {
    this.invalid();
    return false;
  }
  this.stopAuto();
  this.resetAuto();
  this.pushUndo();

  var n = Math.min(st.cols.length, st.stock.length);
  var suitsBefore = this.foundCounts();
  /* откуда вылетают карты — снимаем до apply: после хода сток пустеет */
  var from = this.stockRect();

  /* Сдача тоже может собрать масть: по одной карте в каждую колонку.
     План строим ДО apply по предсказанному хвосту, иначе готовая масть
     исчезнет молча — ровно так же, как это было при обычном ходе. */
  var gath = null;
  for (var d = 0; d < n && !gath; d++) {
    var pred = st.cols[d].concat([st.stock[d]]);
    gath = this.spiderGather(d, pred, st.cols[d].length);
  }

  var doneNow = Rules.apply(st, { k: 'sd' });
  this.playStockDeal(from, n);
  this.moves++;
  this.stockPulse = 0;
  this.lastMove = { k: 'sd' };
  this.afterMove(null, { k: 'sd', n: n }, doneNow, suitsBefore, gath);
  return true;
};

/* Прямоугольник стока — точка, откуда вылетают карты сдачи и добора. */
Game.prototype.stockRect = function () {
  var L = this.layout;
  if (L && L.stock) return { x: L.stock.x, y: L.stock.y };
  return this.dealOrigin();
};

/* Добор из стока Косынки. Нажатие на сток берёт из колоды n карт
   (по умолчанию одну); если колода пуста, а отбой нет и проходы
   ещё остались — отбой возвращается в сток рубашкой вниз. */
Game.prototype.drawStock = function () {
  var st = this.state;
  if (!st) return false;
  /* Паук: тот же жест (тап или клавиша по стоку) сдаёт строку.
     Раньше ниже стоял жёсткий `variant !== 'klondike'`, и тап по стоку
     в Пауке молча ничего не делал — ни пальцем, ни с клавиатуры. */
  if (st.variant === 'spider') return this.dealStock();
  if (st.variant !== 'klondike') return false;
  if (this.finished) return false;
  var mv = null;
  var all = Rules.KL.moves(st), i;
  for (i = 0; i < all.length; i++) if (all[i].k === 'so') { mv = all[i]; break; }
  if (!mv) { this.invalid(); return false; }
  this.stopAuto();
  this.resetAuto();
  this.pushUndo();
  this.snapshotCards({ col: 0, len: 1 });
  var suitsBefore = this.foundCounts();
  var wasRedeal = (mv.n === 0);
  /* ДОБОР: карта (или три) вылетает из колоды в отбой. Возврат отбоя —
     наоборот, весь отбой улетает обратно в колоду. Летят копии
     поверх доски, а сам отбой на это время не рисуется, иначе карта
     мигнёт сразу в двух местах. */
  var from = this.stockRect();
  var backTo = !this.reducedMotion && wasRedeal ? st.waste.map(plainCard) : null;
  var flyOut = !this.reducedMotion && mv.n > 0 ? st.stock.slice(-mv.n).map(plainCard) : null;

  Rules.apply(st, mv);
  if (flyOut) this.flyWasteCards(flyOut, from);
  else if (backTo) this.flyWasteBack(backTo);

  this.moves++;
  this.lastMove = mv;
  this.afterMove(null, mv, 0, suitsBefore, null);
  if (wasRedeal) this.emit('redeal', { left: st.redeals });
  return true;
};

/* Карты из колоды в отбой: каждая летит из стока на своё место. */
Game.prototype.flyWasteCards = function (cards, from) {
  var L = this.layout;
  if (!L || !L.waste || !cards.length) return;
  for (var i = 0; i < cards.length; i++) {
    var c = plainCard(cards[i]);
    c.up = true;
    this.flies.push({
      cards: [c],
      x: from.x, y: from.y,
      tx: L.waste.x - (cards.length - 1 - i) * L.cardW * 0.10,
      ty: L.waste.y - (cards.length - 1 - i) * L.fanDown * 0.6,
      t: -i * 0.05, dur: 0.28, arc: Math.min(20, L.cardH * 0.15)
    });
  }
  this.stockFly = { t: 0, dur: 0.28 + (cards.length - 1) * 0.05 };
};

/* Возврат отбоя в колоду: карты одна за другой уходят на сток рубашкой. */
Game.prototype.flyWasteBack = function (cards) {
  var L = this.layout;
  if (!L || !L.waste || !L.stock || !cards.length) return;
  for (var i = 0; i < cards.length; i++) {
    this.flies.push({
      cards: [plainCard(cards[i])],
      x: L.waste.x, y: L.waste.y,
      tx: L.stock.x, ty: L.stock.y,
      t: -i * 0.035, dur: 0.3, arc: Math.min(18, L.cardH * 0.14)
    });
  }
  /* Отбой не рисуется ровно до конца полёта последней карты: иначе
     он мигнёт пустым после того, как карты уже долетели. */
  this.stockFly = { t: 0, dur: 0.3 + (cards.length - 1) * 0.035 };
};

/* Плоские копии карт для анимации: после хода оригиналы могут
   уехать в другое место состояния, а летящая стопка нужна прежняя. */
function plainCard(c) { return { r: c.r, s: c.s, up: c.up }; }

/* ============================================================
   ПЛАВНЫЕ ПЕРЕЛЁТЫ КАРТ
   Карта помнит, откуда она пришла: card._fx.fly = {x0, y0, t, dur, arc}.
   Пока t отрицателен, карта ещё не вылетает и на месте не рисуется;
   потом она летит из (x0, y0) в своё настоящее место и там остаётся.
   Один механизм обслуживает раздачу, добор, сдачу и перенос карт —
   поэтому движение везде одинаковое и плавное.
   ============================================================ */

/* Прямоугольник карты в колонке или в верхнем ряду. */
Game.prototype.cardRectAt = function (col, idx) {
  var L = this.layout;
  if (!L || !L.cols[col]) return null;
  return L.cardRect(col, idx);
};

/* Откуда карты вылетают: сток, а если его нет (Паук на сдаче) — центр
   верхнего ряда. От этой точки всегда есть куда лететь. */
Game.prototype.dealOrigin = function () {
  var L = this.layout;
  if (L && L.stock) return { x: L.stock.x, y: L.stock.y };
  return { x: (L.W - L.cardW) / 2, y: L.stockTop !== undefined ? L.stockTop : 0 };
};

/* Прикрепить полёт к карте. delay > 0 — карта ждёт своей очереди. */
Game.prototype.flyCard = function (card, from, dur, delay, opts) {
  if (!card || this.reducedMotion) return;
  opts = opts || {};
  card._fx = card._fx || {};
  card._fx.fly = {
    x0: from.x, y0: from.y,
    t: -(delay || 0), dur: dur || 0.3,
    arc: opts.arc === undefined ? Math.min(30, this.layout.cardH * 0.22) : opts.arc,
    down: !!opts.down,          /* летит рубашкой вверх */
    lift: opts.lift === undefined ? 1 : opts.lift,
    drop: opts.drop === undefined ? Math.min(46, this.layout.cardH * 0.34) : opts.drop
  };
};

/* Снять все полёты — новая партия, отмена хода, загрузка. */
Game.prototype.clearFlights = function () {
  var st = this.state, i, j;
  if (!st) return;
  for (i = 0; i < st.cols.length; i++) {
    for (j = 0; j < st.cols[i].length; j++) {
      var c = st.cols[i][j];
      if (c._fx) c._fx.fly = undefined;
    }
  }
  this.flies.length = 0;
};

/* РАЗДАЧА ПАРТИИ: карты вылетают из стока по очереди, колонка за
   колонкой, и ложатся лицом вверх последней картой. */
Game.prototype.playDeal = function () {
  if (this.reducedMotion || !this.state) return;
  var st = this.state, from = this.dealOrigin();
  var step = 0.055, n = 0;
  for (var i = 0; i < st.cols.length; i++) n += st.cols[i].length;
  if (n > 40) step = 0.028;
  var k = 0;
  for (var c = 0; c < st.cols.length; c++) {
    for (var j = 0; j < st.cols[c].length; j++) {
      this.flyCard(st.cols[c][j], from, 0.34, k * step, { down: true, arc: -18, drop: 0 });
      k++;
    }
  }
};

/* СДАЧА ИЗ СТОКА ПАУКА: по одной карте в каждую колонну, слева
   направо, с короткой задержкой между ними. */
Game.prototype.playStockDeal = function (from, n) {
  if (this.reducedMotion || !this.state) return;
  var st = this.state;
  for (var i = 0; i < st.cols.length; i++) {
    var col = st.cols[i];
    if (!col.length) continue;
    this.flyCard(col[col.length - 1], from, 0.3, i * 0.035, { down: false, arc: -12, drop: 0 });
  }
  void n;
};

/* Перенос карт и оседание тех, что сдвинулись. rects — снимок
   прямоугольников ДО хода; после apply у каждой карты свой
   настоящий прямоугольник, и она летит из прежнего места в новое. */
/* Перестроение доски. Раскладка пересчитывается целиком: при росте
   глубокой колонны меняются веер и иногда размер самой карты. Раньше
   это происходило одним кадром — карты прыгали и «ужимались» рывком.
   Теперь вся доска перетекает из старой геометрии в новую. */
Game.prototype.snapshotLayout = function () {
  var L = this.layout, i;
  var s = {
    cardW: L.cardW, cardH: L.cardH, fanUp: L.fanUp, fanDown: L.fanDown,
    gap: L.gap, topH: L.topH, topGap: L.topGap, nCols: L.nCols,
    cols: [], colOff: [],
    stock: L.stock && { x: L.stock.x, y: L.stock.y, w: L.stock.w, h: L.stock.h },
    waste: L.waste && { x: L.waste.x, y: L.waste.y, w: L.waste.w, h: L.waste.h },
    jokerFound: L.jokerFound && { x: L.jokerFound.x, y: L.jokerFound.y, w: L.jokerFound.w, h: L.jokerFound.h },
    founds: []
  };
  for (i = 0; i < L.founds.length; i++) {
    var f = L.founds[i];
    s.founds.push({ x: f.x, y: f.y, w: f.w, h: f.h });
  }
  for (i = 0; i < L.cols.length; i++) {
    s.cols.push({ x: L.cols[i].x, y: L.cols[i].y, w: L.cols[i].w, h: L.cols[i].h });
    s.colOff.push((L.colOff[i] || []).slice());
  }
  return s;
};

/* Менялась ли геометрия доски? Если да — её надо показать переходом. */
Game.prototype.layoutChanged = function (prev) {
  var L = this.layout, i;
  if (!prev) return false;
  if (Math.abs(L.cardW - prev.cardW) > 0.5 || Math.abs(L.cardH - prev.cardH) > 0.5) return true;
  if (Math.abs(L.fanUp - prev.fanUp) > 0.5 || Math.abs(L.fanDown - prev.fanDown) > 0.5) return true;
  for (i = 0; i < L.cols.length; i++) {
    if (!prev.cols[i]) return true;
    if (Math.abs(L.cols[i].x - prev.cols[i].x) > 0.5 || Math.abs(L.cols[i].y - prev.cols[i].y) > 0.5) return true;
  }
  return false;
};

/* Длительность перестроения доски: когда колонна растёт, меняются веер и
   размер карты, и доска целиком перетекает в новую раскладку. Раньше это
   были 0.32 с для ручного хода и 0.2 с для авторазбора — при быстром
   темпе игры масштаб успевал дёрнуться, и переход читался как рывок.
   Теперь длительность живёт здесь, в одном месте, и её видно. */
var ADAPT_DUR = 0.8;         /* ручной ход */
var ADAPT_DUR_AUTO = 0.55;   /* автозавершение: ходы идут подряд, ждать дольше нельзя */

Game.prototype.startAdapt = function (prev, dur) {
  if (this.reducedMotion) return;
  /* Если перестроение уже идёт, новое продолжает его от того, что сейчас
     на экране. Со сроком 0.32 с это случалось редко, с медленным —
     почти каждый ход в быстром темпе, и доска возвращалась к старой
     геометрии на полпути. */
  var from = this.adapt ? this.drawMetrics() : prev;
  this.adapt = { t: 0, dur: dur || ADAPT_DUR, prev: from };
};

function lerp(a, b, k) { return a + (b - a) * k; }

function lerpSlot(a, b, k) {
  if (!a && !b) return null;
  if (!a) return { x: b.x, y: b.y, w: b.w, h: b.h };
  if (!b) return { x: a.x, y: a.y, w: a.w, h: a.h };
  return { x: lerp(a.x, b.x, k), y: lerp(a.y, b.y, k), w: lerp(a.w, b.w, k), h: lerp(a.h, b.h, k) };
}

/* Геометрия доски НА КАДР. Пока идёт перестроение — это смесь старой и
   новой раскладки; иначе это обычная. Смещения внутри колонок считаются
   на лету из текущего веера, поэтому карты едут вместе с ним. */
Game.prototype.drawMetrics = function () {
  var L = this.layout;
  var a = this.adapt;
  if (!a || !a.prev) return L;
  var k = Math.min(1, a.t / a.dur);
  var e = easeSoft(k);
  var p = a.prev;
  var A = {
    W: L.W, vw: L.vw, vh: L.vh, boardY: L.boardY, nCols: L.nCols,
    isKL: L.isKL, isSP: L.isSP,
    cardW: lerp(p.cardW, L.cardW, e),
    cardH: lerp(p.cardH, L.cardH, e),
    fanUp: lerp(p.fanUp, L.fanUp, e),
    fanDown: lerp(p.fanDown, L.fanDown, e),
    gap: lerp(p.gap, L.gap, e),
    topH: lerp(p.topH, L.topH, e),
    topGap: lerp(p.topGap, L.topGap, e),
    cols: [], colOff: [],
    stock: lerpSlot(p.stock, L.stock, e),
    waste: lerpSlot(p.waste, L.waste, e),
    jokerFound: lerpSlot(p.jokerFound, L.jokerFound, e),
    founds: []
  };
  for (var i = 0; i < L.founds.length; i++) {
    A.founds.push(lerpSlot(p.founds[i], L.founds[i], e));
  }
  var st = this.state;
  for (i = 0; i < L.cols.length; i++) {
    var pc = p.cols[i] || L.cols[i];
    var col = { x: lerp(pc.x, L.cols[i].x, e), y: lerp(pc.y, L.cols[i].y, e), w: A.cardW, h: A.cardH };
    A.cols.push(col);
    /* веер считаем заново: промежуточных раскладок в системе нет */
    var off = [0], acc = 0;
    var cards = st && st.cols[i] ? st.cols[i] : [];
    for (var j = 1; j < cards.length; j++) {
      acc += (cards[j].up ? A.fanUp : A.fanDown);
      off.push(acc);
    }
    A.colOff.push(off);
  }
  A.cardRect = function (colIdx, cardIdx, out) {
    var base = this.cols[colIdx], offs = this.colOff[colIdx];
    out = out || {};
    out.x = base.x; out.y = base.y + (offs[cardIdx] || 0);
    out.w = this.cardW; out.h = this.cardH;
    return out;
  };
  return A;
};

Game.prototype.slideTo = function (rects, dur, delay) {
  if (this.reducedMotion || !rects || !this.state) return;
  /* смещения внутри колонок пересчитаны только в relayout(), а ход уже
     применён — без него «новое место» карты было бы старым. */
  this.relayout();
  var st = this.state, i, j;
  for (i = 0; i < st.cols.length; i++) {
    for (j = 0; j < st.cols[i].length; j++) {
      var c = st.cols[i][j];
      var was = rects.get(c);
      if (!was) continue;
      /* карта, которая осталась в своей колонне, едет вместе с
         перестроением доски — свой полёт ей не нужен, иначе движение
         посчиталось бы дважды */
      if (this.adapt && was.col === i) continue;
      var now = this.layout.cardRect(i, j);
      if (!now) continue;
      if (Math.abs(now.x - was.x) < 0.5 && Math.abs(now.y - was.y) < 0.5) continue;
      this.flyCard(c, was, dur || 0.22, delay || 0, { arc: -10, drop: 0 });
    }
  }
};

/* Снимок прямоугольников всех карт колонн — до хода. Карты опознаются
   по самому объекту: Rules.apply переносит те же карты, а не копии.

   Именно Map, а не обычный объект. Ключом объекта может быть только
   строка, и все карты превращались в один и тот же «[object Object]»:
   снимок помнил прямоугольник ПОСЛЕДНЕЙ карты, и каждая «улетевшая»
   начинала путь не оттуда, где была. Отсюда карты, которые моргали и
   вздрагивали на пустом месте. */
Game.prototype.snapshotRects = function () {
  var st = this.state, out = new Map();
  if (!st) return out;
  for (var i = 0; i < st.cols.length; i++) {
    for (var j = 0; j < st.cols[i].length; j++) {
      var r = this.layout.cardRect(i, j);
      if (r) out.set(st.cols[i][j], { x: r.x, y: r.y, col: i });
    }
  }
  return out;
};

/* Что и куда полетит после этого хода. Для Паука возвращаем план
   всегда, а запускается он только при полной собранной масти. */
Game.prototype.gatherPlan = function (run, mv) {
  var st = this.state;
  if (st.variant === 'klondike') {
    /* джокер летит на свою колоду — отдельный слот */
    if (mv.k === 'kj' || mv.k === 'wj') {
      var rJ = this.mvRect(mv);
      if (!rJ) return null;
      var srcJ = (mv.k === 'kj') ? st.cols[mv.c].slice(-1) : st.waste.slice(-1);
      return { suit: false, joker: true, rect: rJ, cards: srcJ.map(plainCard) };
    }
    if (mv.k !== 'kx' && mv.k !== 'wf') return null;
    var r0 = this.mvRect(mv);
    if (!r0) return null;
    var src = (mv.k === 'kx') ? st.cols[mv.c].slice(-1) : st.waste.slice(-1);
    return { suit: false, to: mv.t, rect: r0, cards: src.map(plainCard) };
  }
  if (run.col === undefined) return null;
  /* У Паука улетает не то, что игрок перенёс, а то, что окажется
     готым в целевой колонне: собранная масть из 13 настоящих карт либо
     колода джокеров 10..2. Спрашиваем у правил, а не угадываем по длине
     хвоста — прежняя проверка «хвост из 13 карт» пропускала колоду
     джокеров и срабатывала там, где масть собрана не была. */
  var from = st.cols[run.col];
  var at = (run.idx === undefined) ? Math.max(0, from.length - run.len) : run.idx;
  var result = st.cols[mv.to].concat(from.slice(at, at + run.len));
  return this.spiderGather(mv.to, result);
};

/* План ухода со стола у Паука: что именно и откуда. baseLen — длина
   колонки ДО хода, по ней берётся прямоугольник старта. */
Game.prototype.spiderGather = function (colIdx, result, baseLen) {
  var st = this.state;
  var n = baseLen === undefined ? result.length : baseLen;
  var jStart = Rules.SPIDER.jokerReady(result);
  var start, suit;
  if (jStart !== false) { start = jStart; suit = false; }
  else {
    var c = Rules.SPIDER.completed(result);
    if (!c) return null;
    start = result.length - c.len;
    suit = true;
  }
  var idx = Math.max(0, Math.min(start, Math.max(0, n - 1)));
  var rect = this.layout.cardRect(colIdx, idx);
  if (!rect) return null;
  var plan = { suit: suit, spider: true, rect: rect, cards: result.slice(start).map(plainCard) };
  if (suit) plan.col = colIdx; else plan.joker = true;
  return plan;
};

/* Запуск полёта карт в колоду. arc — насколько карта приподнимается
   над прямой в середине пути: без этого движение выглядит липким.
   hold — короткая задержка перед стартом, чтобы успел отработать
   золотой взрыв колонны: масть сначала вспыхивает на месте, потом
   улетает. */
Game.prototype.spawnGather = function (g, dest) {
  if (this.reducedMotion || !g || !g.cards.length) return;
  this.gathers.push({
    cards: g.cards,
    x0: g.rect.x, y0: g.rect.y,
    x1: dest.x, y1: dest.y,
    arc: g.suit ? Math.min(78, this.layout.cardH * 0.62) : Math.min(34, this.layout.cardH * 0.30),
    spin: g.suit ? 0.22 : 0.10,
    t: -(g.suit ? 0.22 : 0.04),
    dur: g.suit ? 0.68 : 0.34,
    stagger: g.suit ? 0.014 : 0,
    suit: g.suit
  });
};

/* Куда улетает собранное. Косынка — на своё место в колоде.
   У Паука баз нет, поэтому стопка уходит вверх за край доски. */
Game.prototype.gatherDest = function (g) {
  var L = this.layout;
  /* джокер улетает на колоду джокеров — слот свой */
  if (g.joker) {
    if (g.spider) return { x: (L.W - L.cardW) / 2, y: -L.cardH * 0.45 };
    if (!L.jokerFound) return null;
    return { x: L.jokerFound.x, y: L.jokerFound.y };
  }
  /* у Паука баз нет, поэтому всё улетает вверх за край доски */
  if (g.suit) return { x: (L.W - L.cardW) / 2, y: -L.cardH * 0.45 };
  if (!g.suit) {
    var fd = L.founds[g.to];
    if (!fd) return null;
    var n = this.state.found[g.to].length;
    return { x: fd.x, y: fd.y - (n - 1) * Math.max(3, L.fanDown) };
  }
  return { x: (L.W - L.cardW) / 2, y: -L.cardH * 0.45 };
};

Game.prototype.snapshotCards = function (run) {
  var st = this.state, i;
  var list;
  if (run.col !== undefined) list = st.cols[run.col].slice(-run.len);
  else if (run.waste) list = st.waste.slice(-run.len);
  else if (run.found !== undefined) list = st.found[run.found].slice(-run.len);
  else list = [];
  for (i = 0; i < list.length; i++) list[i]._fx = list[i]._fx || {};
};

Game.prototype.foundCounts = function () {
  var st = this.state;
  if (st.variant === 'klondike') {
    var out = [0, 0, 0, 0];
    for (var i = 0; i < Deal.KL_FOUND; i++) out[i] = st.found[i].length;
    return out;
  }
  return null;
};

Game.prototype.afterMove = function (run, mv, doneNow, suitsBefore, gath) {
  var st = this.state;

  /* переворот только что открытых карт */
  this.markFlips();

  /* Плавный сбор в колоду. Косынка — каждая карта на базу;
     Паук — вся собранная масть целиком. */
  if (gath && (doneNow || !gath.suit)) {
    var dest = this.gatherDest(gath);
    if (dest) this.spawnGather(gath, dest);
  }

  /* подсказка «золотого кольца» при полной масти */
  if (st.variant === 'klondike') {
    for (var i = 0; i < 4; i++) {
      if (suitsBefore && st.found[i].length === 13 && suitsBefore[i] < 13) {
        this.suitIgnited[i] = true;
        if (this.fx) {
          var r = this.layout.founds[i];
          this.fx.ring(r.x + r.w / 2, r.y + this.boardY + r.h / 2, this.themeColor(), 90);
          this.fx.kintsugi();
        }
        if (this.sound) this.sound.play('suit');
        this.emit('suit', i);
      }
    }
  }

  if (this.sound) {
    if (doneNow) this.sound.play('suit');
    else this.sound.play('place');
  }
  if (this.fx && doneNow) {
    var b = this.layout.cols[mv.to];
    if (b) this.fx.burst(b.x + this.layout.cardW / 2, b.y + this.boardY + 30, 26, this.themeColor(), 2.6, 0.8, 2.2);
  }

  this.relayout();
  this.emit('change');

  /* победа */
  if (Rules.won(st)) {
    this.finished = true;
    this.running = false;
    this.stopAuto();
    this.win();
    return;
  }
  /* лимит ходов исчерпан */
  if (this.limit && this.moves >= this.limit) {
    this.finished = true;
    this.running = false;
    this.stopAuto();
    this.lose('limit');
    return;
  }
  if (this.autoOn) this.autoTimer = 0.28;
  this.save();
  this.rememberPos();

  /* ТУПИК. Раньше проверялись только победа и лимит ходов: в позиции,
     где ходов нет и сдавать нечем, игра просто молчала — игрок думал,
     что что-то сломалось. Теперь мы говорим прямо и предлагаем
     «Отменить ход» / «Заново» / «Новая партия». Партия при этом
     НЕ теряется: сохранение остаётся, вернуться можно всегда. */
  if (!this.stuckShown && this.checkStuck()) {
    this.stuckShown = true;
    this.emit('stuck');
  }
};

/* Есть ли в позиции хоть что-то, что можно сделать.
   Паук: ходы или сдача из стока. Косынка: ходы; добор из стока и
   возврат отбоя — тоже ходы, пока не кончились проходы. */
Game.prototype.checkStuck = function () {
  var st = this.state;
  if (!st || this.finished) return false;
  if (st.variant === 'spider') {
    if (Rules.SPIDER.canDeal(st)) return false;
    return Rules.SPIDER.moves(st).length === 0;
  }
  if (st.stock && st.stock.length) return false;
  if (st.waste && st.waste.length && st.redeals !== 0) return false;
  return Rules.KL.moves(st).length === 0;
};

Game.prototype.markFlips = function () {
  var st = this.state, i, j;
  for (i = 0; i < st.cols.length; i++) {
    var col = st.cols[i];
    for (j = 0; j < col.length; j++) {
      var c = col[j];
      c._fx = c._fx || {};
      if (c.up && !c._fx.revealed) { c._fx.flip = 0; c._fx.revealed = true; }
    }
  }
};

Game.prototype.themeColor = function () {
  var T = Art.themeById(this.theme);
  return T ? T.glow : '#f0c064';
};

Game.prototype.invalid = function (why) {
  var run = this.drag ? this.drag.run : this.selected;
  if (run && run.col !== undefined) { this.shakeCol.idx = run.col; this.shakeCol.t = 0.26; }
  this.returnAnim(this.drag ? { run: run } : null);
  this.drag = null; this.selected = null; this.hover = null;
  if (this.sound) this.sound.play('bad');
  this.emit('invalid', why || null);
};

Game.prototype.returnAnim = function (d) {
  if (!d || !d.run) return;
  var from = { x: d.x !== undefined ? d.x : this.stackOrigin(d.run).x, y: d.y !== undefined ? d.y : this.stackOrigin(d.run).y };
  var o = this.stackOrigin(d.run);
  if (Math.abs(from.x - o.x) < 2 && Math.abs(from.y - o.y) < 2) return;
  this.flies.push({
    cards: this.runCards(d.run), x: from.x, y: from.y,
    tx: o.x, ty: o.y, t: 0, dur: 0.18
  });
};

Game.prototype.runCards = function (run) {
  var st = this.state;
  if (run.col !== undefined) return st.cols[run.col].slice(-run.len);
  if (run.waste) return st.waste.slice(-run.len);
  if (run.found !== undefined) return st.found[run.found].slice(-run.len);
  return [];
};

/* ---------- автодобор ---------- */
/* АВТОЗАВЕРШЕНИЕ. Когда на поле не осталось закрытых карт, победа
   очевидна и решатель не нужен: остаётся разложить всё по базам. Отдельный
   режим, а не план поиска, — он никогда не врёт и всегда честно
   останавливается, когда разкладывать больше нечего. */
Game.prototype.canFinish = function () {
  var st = this.state;
  if (!st || this.finished) return false;
  if (this.finishOn) return true;
  return Rules.KL.autoFinish(st);
};

Game.prototype.startFinish = function () {
  if (this.finished || this.finishOn) return false;
  if (!Rules.KL.autoFinish(this.state)) { this.emit('auto-none'); return false; }
  this.stopAuto();
  this.resetAuto();
  this.pushUndo();
  this.finishSeen = {};
  this.finishSolve = null;
  this.finishPlan = null;
  this.finishDone = 0;
  this.finishOn = true;
  this.finishTimer = 0.05;
  this.emit('finish', true);
  return true;
};

Game.prototype.stopFinish = function () {
  this.finishSeen = null;
  this.finishSolve = null;
  this.finishPlan = null;
  this.finishDone = 0;
  if (!this.finishOn) return;
  this.finishOn = false;
  this.emit('finish', false);
};

/* Один шаг автозавершения. Ход берётся из плана, если поиск его нашёл,
   иначе — жадный выбор: карта на базу, джокер на колоду, ход, который
   освобождает нужную карту. Ход идёт через те же входные ворота, что и
   ручной, поэтому работают все анимации, звук и счётчик ходов. */
Game.prototype.finishStep = function () {
  var st = this.state;
  if (this.finished) { this.stopFinish(); return false; }
  var mv;
  if (this.finishPlan) {
    if (this.finishDone >= this.finishPlan.length) {
      /* план закончился: это победа, карт на поле быть не должно */
      this.finishPlan = null;
      this.stopFinish();
      this.emit('finish-stuck', Rules.remaining(this.state));
      return false;
    }
    mv = this.finishPlan[this.finishDone++];
    if (!Rules.KL.canMove(st, mv)) {
      /* позицию увели игрок — план больше не действителен */
      this.finishPlan = null;
      this.finishDone = 0;
      return this.finishStep();
    }
  } else {
    mv = Rules.KL.finishMove(st);
    if (!mv) return this.finishSearch();
    if (!this.finishSeen) this.finishSeen = {};
    var key = this.signature();
    /* жадный разбор ходит по полю и иногда возвращается в позицию,
       которую уже видел: карта туда-сюда и цикл */
    if (this.finishSeen[key]) return this.finishSearch();
    this.finishSeen[key] = 1;
  }
  var suitsBefore = this.foundCounts();
  var run = null;
  if (mv.k === 'kx' || mv.k === 'kj') run = { col: mv.c, idx: st.cols[mv.c].length - 1, len: 1 };
  else if (mv.k === 'wf' || mv.k === 'wj') run = { waste: true, len: 1 };
  else if (mv.k === 'wc') run = { waste: true, len: 1 };
  else if (mv.k === 'bk') run = { found: mv.t, idx: st.found[mv.t].length - 1, len: 1 };
  else if (mv.k === 'kc') {
    var len = mv.len || 1;
    run = { col: mv.c, idx: mv.idx === undefined ? st.cols[mv.c].length - len : mv.idx, len: len };
  }
  if (run) this.snapshotCards(run);
  var rects = this.reducedMotion ? null : this.snapshotRects();
  var geo = this.reducedMotion ? null : this.snapshotLayout();
  var gath = this.gatherPlan(run, mv);
  if (!Rules.KL.canMove(st, mv)) { this.stopFinish(); return false; }
  Rules.apply(st, mv);
  /* Как и в ручном ходе: сначала перестроение, потом полёты, иначе карты
     приземляются раньше доски и дёргаются за ней. */
  this.relayout();
  var adapting = !!(geo && this.layoutChanged(geo));
  if (adapting) this.startAdapt(geo, ADAPT_DUR_AUTO);
  this.slideTo(rects, adapting ? ADAPT_DUR_AUTO : 0.18);
  this.moves++;
  this.lastMove = mv;
  this.afterMove(run, mv, 0, suitsBefore, gath);
  /* следующий ход сразу, но кадром позже — карта должна долететь */
  this.finishTimer = 0.13;
  return true;
};

/* Жадный разбор разложил всё, до чего дотянулся без перестановок «в
   сторону». Дальше нужен настоящий поиск: он раскладывает каждую масть
   в упорядоченную колонну и выкладывает на базы — ровно тем, чем партию
   доигрывает человек. */
Game.prototype.finishSearch = function () {
  if (!this.finishSolve) {
    this.finishSolve = Rules.KL.finishSolver(this.state, { budget: 600000, depth: 400 });
    this.emit('finish-search');
    return true;
  }
  return false;
};

/* Поиск крутится по кадрам: вкладка не замирает, а кнопка «Авто»
   отменяет его так же, как сам разбор. */
Game.prototype.finishSearchStep = function () {
  if (!this.finishSolve) return false;
  var r = this.finishSolve.step(12000);
  if (!r.done) return true;
  this.finishSolve = null;
  if (r.moves && r.moves.length) {
    this.finishPlan = r.moves;
    this.finishDone = 0;
    this.emit('finish-found', r.moves.length);
    this.finishTimer = 0.1;
    return true;
  }
  this.stopFinish();
  this.emit('finish-stuck', Rules.remaining(this.state));
  return false;
};

/* Автодобор честный: сначала ищем полное решение, потом показываем его ход за ходом.
   Решения нет — значит, доиграть автоматически нельзя. Никакой имитации. */
Game.prototype.planKey = function () {
  return this.state.variant + '#' + this.signature();
};

Game.prototype.resetAuto = function () {
  this.autoPlan = null;
  this.autoKey = null;
  this.autoDone = 0;
};

/* План до конца партии. Считается один раз на позицию, а не на каждый кадр. */
Game.prototype.buildPlan = function (silent, budget) {
  var st = this.state;
  if (!st) return null;
  /* пока идёт автодобор, план ведём до конца и не пересчитываем */
  if (this.autoOn && this.autoPlan && this.autoDone < this.autoPlan.length) return this.autoPlan;
  var key = this.planKey();
  if (this.autoKey === key) return this.autoPlan;
  /* Бюджеты подобраны замером: у Паука поиск почти мгновенный,
     у Косынки пространство огромно — там ищем недолго и честно отказываем.
     Автозавершение ищет с запасом: это явное действие игрока, и позиция
     к этому моменту простая — карты открыты и раскладываются по базам. */
  var plan = st.variant === 'klondike'
    ? Rules.KL.plan(st, budget || 20000)
    : Rules.SPIDER.solve(st, 120000);
  this.autoKey = key;
  this.autoPlan = plan;
  this.autoDone = 0;
  if (!silent) this.emit('change');
  return plan;
};

/* Подсказка «партию можно доиграть».
   У Паука это дешёвая эвристика. У Косынки план ищется по-настоящему,
   когда осталось мало карт: эвристика однажды пообещала победу в
   позиции, где решения нет. Поиск на таких остатках занимает единицы
   миллисекунд и кэшируется по позиции.

   У Паука важная оговорка: solve() НЕ умеет сдавать из стока (59 карт
   в дереве перебора раздувают его в разы), поэтому при непустом стоке
   кнопку предлагать нельзя. Раньше она всё равно показывалась и
   молча отказывала — README обещал «100% раздач за 1–2 мс». */
Game.prototype.canAuto = function () {
  var st = this.state;
  if (!st || this.finished) return false;
  /* план для этой позиции уже считали — доверяем результату */
  if (this.autoKey === this.planKey()) return !!this.autoPlan;
  if (st.variant === 'klondike') {
    if (Rules.KL.autoPossible(st)) return true;
    /* на середине партии поиск Косынки упрётся в бюджет и не найдёт
       ничего — обещать нельзя, поэтому просто не обещаем */
    if (Rules.remaining(st) > 12) return false;
    return !!this.buildPlan(true);
  }
  /* сток не пуст — решения в принципе нет, сдачу перебор не моделирует */
  if (st.stock && st.stock.length) return false;
  /* готовая масть — всегда можно снять */
  if (Rules.SPIDER.pendingSuit(st)) return true;
  /* у Паука автодобор честный: подсказываем, когда осталось мало карт */
  var suits = st.suits || 4;
  return Rules.remaining(st) <= suits * 3;
};

Game.prototype.toggleAuto = function () {
  if (this.autoOn) { this.stopAuto(); return false; }
  /* уже идёт разбор по базам — та же кнопка его останавливает */
  if (this.finishOn) { this.stopFinish(); return false; }
  /* победа очевидна — сперва разложим всё по базам, решение не ищем */
  if (this.canFinish()) { this.startFinish(); return true; }
  /* здесь уже нужен настоящий план */
  if (!this.buildPlan()) { this.emit('auto-none'); return false; }
  this.autoOn = true;
  this.autoTimer = 0;
  this.emit('auto', true);
  return true;
};

Game.prototype.stopAuto = function () {
  this.stopFinish();
  if (!this.autoOn) return;
  this.autoOn = false;
  this.emit('auto', false);
};

/* Отпечаток позиции — чтобы кэш плана и защита от циклов работали */
Game.prototype.signature = function () {
  var st = this.state, out = [];
  for (var i = 0; i < st.cols.length; i++) {
    var s = '', col = st.cols[i];
    for (var j = 0; j < col.length; j++) s += col[j].s + '.' + col[j].r + (col[j].up ? 'u' : 'd') + ',';
    out.push(s);
  }
  if (st.variant === 'klondike') {
    for (var d = 0; d < Deal.KL_FOUND; d++) out.push('b' + st.found[d].length);
    out.push('s' + st.stock.map(function (c) { return c.s + '.' + c.r; }).join(','));
    out.push('w' + st.waste.map(function (c) { return c.s + '.' + c.r; }).join(','));
    out.push('r' + st.redeals);
  }
  out.push('j' + ((st.jokers && st.jokers.length) || 0));
  return out.join('|');
};

/* Один шаг автодобора: играем строго по плану */
Game.prototype.autoStep = function () {
  var st = this.state;
  if (this.finished) { this.stopAuto(); return false; }

  var plan = this.buildPlan();
  if (!plan || this.autoDone >= plan.length) {
    /* Паук: ходов на столе нет — единственное, что можно сделать,
       это сдать следующую строку из стока. Иначе автоигрка просто
       остановилась бы на заведомо безнадёжной раздаче. */
    if (st.variant === 'spider' && Rules.SPIDER.canDeal(st)) {
      this.dealStock();
      if (!this.finished) { this.autoOn = true; this.autoTimer = 0.28; }
      return true;
    }
    this.stopAuto(); this.emit('auto-done'); return false;
  }

  var mv = plan[this.autoDone];
  /* позицию могли изменить вручную — тогда план больше не действителен */
  if (!Rules.canMove(st, mv)) {
    this.resetAuto();
    plan = this.buildPlan();
    if (!plan || this.autoDone >= plan.length) { this.stopAuto(); this.emit('auto-done'); return false; }
    mv = plan[this.autoDone];
    if (!Rules.canMove(st, mv)) { this.stopAuto(); this.emit('auto-done'); return false; }
  }
  this.autoDone++;

  this.pushUndo();
  var d = Rules.apply(st, mv);
  this.moves++;
  this.lastMove = mv;
  this.sound && this.sound.play(d ? 'suit' : 'place');
  this.markFlips();
  this.relayout();
  this.emit('change');
  if (Rules.won(st)) { this.finished = true; this.autoOn = false; this.win(); return true; }
  if (this.limit && this.moves >= this.limit) { this.finished = true; this.autoOn = false; this.lose('limit'); }
  this.save();
  return true;
};

/* ---------- подсказка ---------- */
/* Недавние позиции доски. Подсказка не предлагает ход, который
   возвращает игрока туда, где он уже был: без этого она ходила по
   кругу (398 повторов позиции за 400 шагов). Память небольшая —
   иначе подсказка «застревает» в собственных запретах. */
Game.prototype.rememberPos = function () {
  if (!this.state) return;
  if (!this.recentPos) this.recentPos = Object.create(null);
  var key = Rules.signatureOf(this.state);
  this.recentPos[key] = 1;
  this.recentOrder = this.recentOrder || [];
  this.recentOrder.push(key);
  while (this.recentOrder.length > 600) {
    var old = this.recentOrder.shift();
    delete this.recentPos[old];
  }
};

Game.prototype.hint = function () {
  if (!this.state || this.finished) return null;
  /* последний ход и история позиций уходят в подсказку: она не
     предлагает обратный ход и не возвращает в знакомое место */
  var h = Rules.hint(this.state, { last: this.lastMove, seen: this.recentPos });
  if (!h) { this.hintFx = null; this.emit('hint', null); return null; }
  this.hintsUsed++;
  /* Подсказка держится долго: раньше она светилась 2.4 с и гасла за
     0.8 — успеть прочитать успевали немногие, а подсказка, которую
     не успел прочесть, хуже отсутствующей. Теперь 6.5 с ровным
     свечением и 1.2 с угасания. Длина свечения не зависит от
     настройки анимаций: читаемость здесь не украшение. */
  this.hintFx = { h: h, t: 0, life: 7.7, hold: 6.5 };
  if (this.sound) this.sound.play('hint');
  this.emit('hint', h);
  this.save();
  return h;
};

/* ---------- победа / поражение ---------- */

/* Победа: доска вспыхивает золотом, по ней идёт волна, сверху сыплются
   искры. Окно результата появляется, когда анимация уже идёт, а не
   обрывает её. */
Game.prototype.win = function () {
  var self = this;
  var calm = this.reducedMotion;
  var W = this.vw, H = this.vh;
  this.endFx = { kind: 'win', t: 0, dur: calm ? 0.01 : 1.35, calm: calm };
  if (this.fx && !calm) {
    for (var i = 0; i < 9; i++) {
      (function (k) {
        setTimeout(function () {
          if (!self.fx || !self.endFx || self.endFx.kind !== 'win') return;
          self.fx.burst(W * (0.10 + 0.8 * Math.random()), H * (0.20 + 0.55 * Math.random()),
            22, self.themeColor(), 3.4, 1.5, 2.6);
        }, 70 + k * 120);
      })(i);
    }
    this.fx.kintsugi(0.6);
  }
  if (this.sound) this.sound.play('win');
  setTimeout(function () { self.emit('win'); }, calm ? 60 : 760);
};

/* Настоящее поражение — исчерпан лимит ходов. Выход по кнопке
   «в меню» сюда НЕ попадает: там анимация провала смотрелась бы
   как наказание за обычное решение. */
Game.prototype.lose = function (reason) {
  var self = this;
  var calm = this.reducedMotion;
  this.endFx = { kind: 'lose', t: 0, dur: calm ? 0.01 : 0.95, calm: calm };
  if (this.fx && !calm) this.fx.kick(0.30);
  if (this.sound) this.sound.play('lose');
  setTimeout(function () { self.emit('fail', reason); }, calm ? 60 : 780);
};

Game.prototype.abandon = function () {
  this.finished = true;
  this.running = false;
  this.stopAuto();
  if (this.sound) this.sound.play('lose');
  this.emit('fail', 'quit');
};

/* ============================================================
   ОТРИСОВКА
   ============================================================ */
Game.prototype.frame = function (now) {
  if (!this._running) return;
  requestAnimationFrame(this._loop);
  if (!this.ctx || !this.state) return;
  var dt = Math.min(0.05, (now - (this._last || now)) / 1000);
  this._last = now;

  if (this.running && !this.finished) this.elapsed += dt;

  /* анимации */
  var i;
  /* карты, летящие в колоду. Отрицательный t — задержка перед взлётом,
     время тикает всегда, иначе отложенный полёт не начнётся никогда. */
  for (i = this.gathers.length - 1; i >= 0; i--) {
    var gt = this.gathers[i];
    gt.t += dt;
    if (gt.t >= gt.dur) this.gathers.splice(i, 1);
  }
  /* летящие одиночки и стопки: отрицательное t — карта ждёт очереди,
     время тикает всегда, а на отрицательном карта не рисуется */
  for (i = this.flies.length - 1; i >= 0; i--) {
    var fl0 = this.flies[i];
    fl0.t += dt;
    if (fl0.t >= fl0.dur) this.flies.splice(i, 1);
  }
  if (this.endFx) {
    this.endFx.t += dt;
    if (this.endFx.t >= this.endFx.dur + 2.4) this.endFx = null;
  }
  if (this.shakeCol.t > 0) this.shakeCol.t -= dt;
  /* перестроение доски: веер и размер карт меняются не рывком */
  if (this.adapt) {
    this.adapt.t += dt;
    if (this.adapt.t >= this.adapt.dur) this.adapt = null;
  }
  /* пульсация стока живёт только пока сдача доступна */
  if (this.state && this.state.variant === 'spider' && Rules.SPIDER.canDeal(this.state)) {
    this.stockPulse += dt;
  } else if (this.stockPulse !== 0) {
    this.stockPulse = 0;
  }
  if (this.hintFx) {
    this.hintFx.t += dt;
    if (this.hintFx.t >= this.hintFx.life) this.hintFx = null;
  }
  var st = this.state;
  for (i = 0; i < st.cols.length; i++) {
    for (var j = 0; j < st.cols[i].length; j++) {
      var c = st.cols[i][j];
      if (c._fx && c._fx.flip !== undefined && c._fx.flip < 1) {
        c._fx.flip = Math.min(1, c._fx.flip + dt * 5.2);
      }
      /* перелёт карты: пока не начался — карты нет, пришёл — долетает
         и на последнем кадре отдаёт её обычному перевороту */
      var f = c._fx && c._fx.fly;
      if (f) {
        f.t += dt;
        if (f.t >= f.dur) {
          c._fx.fly = undefined;
          if (f.down && c.up && c._fx.flip === undefined) c._fx.flip = 0;
        }
      }
    }
  }
  /* такие же полёты у карт отбоя (добор и возврат) */
  if (st.waste) {
    for (i = 0; i < st.waste.length; i++) {
      var wf = st.waste[i]._fx && st.waste[i]._fx.fly;
      if (wf) {
        wf.t += dt;
        if (wf.t >= wf.dur) st.waste[i]._fx.fly = undefined;
      }
    }
  }
  if (this.stockFly) {
    this.stockFly.t += dt;
    if (this.stockFly.t >= this.stockFly.dur) this.stockFly = null;
  }
  if (this.autoOn && !this.finished) {
    this.autoTimer -= dt;
    if (this.autoTimer <= 0) this.autoStep();
  }
  if (this.finishOn && !this.finished) {
    if (this.finishSolve) {
      this.finishSearchStep();
    } else {
      this.finishTimer -= dt;
      if (this.finishTimer <= 0) {
        if (!this.finishStep()) this.finishOn = false;
      }
    }
  }
  this.draw(now / 1000);
};

Game.prototype.draw = function (time) {
  /* Пока идёт перестроение, рисуем по смешанной геометрии — доска
     перетекает в новую раскладку, а не прыгает в неё. */
  var ctx = this.ctx, L = this.drawMetrics(), st = this.state;
  var W = this.vw, H = this.vh;
  ctx.clearRect(0, 0, W, H);

  ctx.save();
  var sh = this.fx ? this.fx.shake() : 0;
  if (sh > 0.001) {
    ctx.translate((Math.random() - 0.5) * sh * 16, (Math.random() - 0.5) * sh * 16);
  }
  ctx.translate(0, this.boardY);

  this.drawSlots(ctx, time);

  var glow = this.themeColor();
  var i, j, col, n, base, off;

  /* карты по колонкам. Берём меньшую из длин: раскладка и состояние
     могут разойтись на кадр при смене режима. */
  var drawCols = Math.min(L.nCols, st.cols.length);
  for (i = 0; i < drawCols; i++) {
    col = st.cols[i]; base = L.cols[i]; off = L.colOff[i]; n = col.length;
    var sx = 0;
    if (this.shakeCol.idx === i && this.shakeCol.t > 0) sx = Math.sin(this.shakeCol.t * 70) * 5 * (this.shakeCol.t / 0.26);
    for (j = 0; j < n; j++) {
      var c = col[j];
      if (this.drag && this.drag.run.col === i && j >= this.drag.run.idx) continue;
      if (this.selected && this.selected.col === i && j >= this.selected.idx) continue;
      var y = base.y + off[j];
      /* ПЕРЕЛЁТ: карта летит из прежнего места в своё. Пока не
         вылетела — на месте её нет, иначе она мигнёт в обоих местах. */
      var f = c._fx && c._fx.fly;
      if (f) {
        if (f.t < 0) continue;
        var fk = Math.min(1, f.t / f.dur);
        var fe = easeIO(fk);
        var bx = base.x + sx, by = base.y + off[j];
        var fxPos = f.x0 + (bx - f.x0) * fe;
        var flyY = f.y0 + (by - f.y0) * fe - Math.sin(Math.PI * fe) * f.arc;
        var liftNow = f.lift * Math.sin(Math.PI * fk);
        /* карта, летящая рубашкой, открывается только в конце полёта */
        var reveal = 1;
        if (f.down && c.up) reveal = fk > 0.72 ? easeOut(Math.min(1, (fk - 0.72) / 0.28)) : 0;
        Art.drawCard(ctx, c.r, c.s, reveal >= 1 ? c.up : false, fxPos, flyY, L.cardW, L.cardH,
          { theme: this.theme, back: this.back, lift: liftNow, flip: reveal });
        continue;
      }
      var lift = 0;
      if (this.hover === i && j === n - 1 && this.drag) lift = 0.35;
      if (c._fx && c._fx.flip !== undefined && c._fx.flip < 1) {
        Art.drawCard(ctx, c.r, c.s, c.up, base.x + sx, y, L.cardW, L.cardH,
          { theme: this.theme, back: this.back, flip: easeOut(c._fx.flip) });
      } else {
        Art.drawCard(ctx, c.r, c.s, c.up, base.x + sx, y, L.cardW, L.cardH, { theme: this.theme, back: this.back });
      }
    }
  }

  /* Верхний ряд Косынки: сток, отбой и базы */
  if (st.variant === 'klondike') {
    /* сток — рубашкой вверх; счётчик показывает остаток проходов */
    if (L.stock) {
      var sk = st.stock || [];
      if (sk.length) {
        Art.drawCard(ctx, 0, -1, false, L.stock.x, L.stock.y, L.cardW, L.cardH,
          { theme: this.theme, back: this.back });
        this.drawRedealBadge(ctx, L, sk.length, st.redeals);
      } else if (st.waste.length && st.redeals !== 0) {
        this.drawSlotFrame(ctx, L.stock, 0.22);
        /* отбой возвращается в сток — подсказываем это рамкой */
        ctx.save();
        ctx.strokeStyle = glow;
        ctx.lineWidth = 2;
        ctx.setLineDash([L.cardW * 0.14, L.cardW * 0.11]);
        Art.roundRect(ctx, L.stock.x, L.stock.y, L.cardW, L.cardH, L.cardW * 0.075);
        ctx.stroke();
        ctx.restore();
      } else {
        this.drawSlotFrame(ctx, L.stock, 0.22);
      }
    }
    /* отбой — видна верхняя карта. Пока она летит из колоды, отбой
       не рисуем: карта уже летит поверх, иначе она мигнёт в двух местах */
    if (L.waste && st.waste.length && !this.stockFly) {
      var wt = st.waste[st.waste.length - 1];
      Art.drawCard(ctx, wt.r, wt.s, true, L.waste.x, L.waste.y, L.cardW, L.cardH,
        { theme: this.theme, back: this.back });
      this.drawWasteBadge(ctx, L, st.waste.length);
    } else if (L.waste && !this.stockFly) {
      this.drawSlotFrame(ctx, L.waste, 0.18);
    }
    /* базы: карты ложатся веером вниз-вверх, как в настоящей Косынке */
    var nF = Math.min(Deal.KL_FOUND, st.found.length);
    for (i = 0; i < nF; i++) {
      var fd = st.found[i];
      if (!fd.length || !L.founds[i]) continue;
      var fb = L.founds[i];
      for (j = 0; j < fd.length; j++) {
        Art.drawCard(ctx, fd[j].r, fd[j].s, true, fb.x, fb.y - (fd.length - 1 - j) * Math.max(3, L.fanDown),
          L.cardW, L.cardH, { theme: this.theme, back: this.back });
      }
    }
  }

  /* Колода джокеров — своя стопка в верхней строке. Показываем верхний
     джокер (последний собранный) и сколько их всего. Пустой слот
     показывает, КАКОЙ джокер ждёт: иначе попытка положить «не тот»
     выглядит как поломка базы, а не как правило порядка. */
  if (L.jokerFound) {
    var jk = st.jokers || [];
    var wantJ0 = Deal.klJokerNext(st);
    if (jk.length) {
      var topJ = jk[jk.length - 1];
      Art.drawCard(ctx, topJ.r, topJ.s, true, L.jokerFound.x, L.jokerFound.y, L.cardW, L.cardH,
        { theme: this.theme, back: this.back });
      this.drawJokerBadge(ctx, L, jk.length);
    } else {
      /* Ожидаемый джокер показываем ОДНОЙ ЗВЕЗДОЙ — той же, что на карте,
       — полупрозрачной и без карточной рамки. Так видно, что придёт,
       и при этом слот не выглядит уже собранным. Раньше здесь была
       полупрозрачная карта (её приняли за собранного джокера), потом
       одно число (и джокера не узнать вовсе). Номер остаётся в углу —
       как счётчик, а не как карта. */
      if (wantJ0) {
        var Tj = Art.themeById(this.theme);
        var star = L.cardW * 0.30;
        ctx.save();
        ctx.globalAlpha = 0.42;
        Art.jokerStar(ctx, L.jokerFound.x + L.cardW / 2, L.jokerFound.y + L.cardH / 2, star,
          Tj ? Tj.accent2 : '#e6c07a');
        ctx.restore();
      }
      this.drawSlotFrame(ctx, L.jokerFound, 0.30);
      if (wantJ0) {
        var Tj = Art.themeById(this.theme);
        var rad = Math.max(9, L.cardW * 0.19);
        var bx = L.jokerFound.x + L.cardW - rad * 1.15;
        var by = L.jokerFound.y + rad * 1.15;
        ctx.save();
        ctx.beginPath();
        ctx.arc(bx, by, rad, 0, Math.PI * 2);
        ctx.fillStyle = Tj ? Tj.accent : '#e0ac4a';
        ctx.fill();
        ctx.strokeStyle = 'rgba(0,0,0,0.35)';
        ctx.lineWidth = 1.5;
        ctx.stroke();
        ctx.fillStyle = '#1a1410';
        ctx.font = '700 ' + Math.round(rad * 1.05) + 'px system-ui, sans-serif';
        ctx.textAlign = 'center'; ctx.textBaseline = 'middle';
        ctx.fillText(String(wantJ0), bx, by + 0.5);
        ctx.restore();
      }
    }
    var wantJ = wantJ0;
    /* поднятый джокер: слот загорается, если он его примет */
    var held = this.drag && this.drag.run ? this.drag.run : this.selected;
    if (wantJ && held) {
      var cardJ = held.col !== undefined
        ? (st.cols[held.col][st.cols[held.col].length - 1])
        : (st.waste.length ? st.waste[st.waste.length - 1] : null);
      if (cardJ && cardJ.s === Deal.JOKER) {
        var fits = cardJ.r === wantJ;
        ctx.save();
        ctx.globalAlpha = fits ? 0.85 : 0.35;
        ctx.strokeStyle = fits ? glow : 'rgba(220,120,110,0.9)';
        ctx.lineWidth = Math.max(2, L.cardW * 0.05);
        ctx.setLineDash(fits ? [] : [L.cardW * 0.12, L.cardW * 0.09]);
        Art.roundRect(ctx, L.jokerFound.x - 4, L.jokerFound.y - 4, L.cardW + 8, L.cardH + 8,
          L.cardW * 0.09);
        ctx.stroke();
        ctx.restore();
      }
    }
  }

  /* сток Паука — карта рубашкой вверх над первой колонкой */
  if (st.variant === 'spider' && L.stock) {
    var sk = st.stock || [];
    var can = Rules.SPIDER.canDeal(st);
    if (sk.length) {
      Art.drawCard(ctx, 0, -1, false, L.stock.x, L.stock.y, L.cardW, L.cardH,
        { theme: this.theme, back: this.back });
      this.drawStockBadge(ctx, L, sk.length, can);
    } else {
      this.drawSlotFrame(ctx, L.stock, 0.22);
    }
    if (can && this.stockPulse > 0) {
      ctx.save();
      ctx.globalAlpha = 0.35 + 0.35 * Math.sin(this.stockPulse * 8);
      ctx.strokeStyle = glow;
      ctx.lineWidth = Math.max(2, L.cardW * 0.06);
      var rr = Math.max(4, L.cardW * 0.10);
      Art.roundRect(ctx, L.stock.x - 3, L.stock.y - 3, L.stock.w + 6, L.cardH + 6, rr);
      ctx.stroke();
      ctx.restore();
    }
  }

  /* подсветка подсказки */
  if (this.hintFx) {
    var h = this.hintFx.h, k = this.hintFx.t;
    var hold = this.hintFx.hold || 6.5;
    var alpha = k < hold ? 1 : 1 - (k - hold) / Math.max(0.001, this.hintFx.life - hold);
    var r1 = this.hintRect(h);
    if (r1) {
      ctx.globalAlpha = alpha * (0.6 + 0.4 * Math.sin(time * 6));
      Art.roundRect(ctx, r1.x - 4, r1.y - 4, r1.w + 8, r1.h + 8, 10);
      ctx.strokeStyle = glow; ctx.lineWidth = 3; ctx.stroke();
      ctx.globalAlpha = 1;
    }
  }

  /* летящие стопки (возврат хода, добор из колоды) */
  for (i = 0; i < this.flies.length; i++) {
    var fl = this.flies[i];
    if (fl.t < 0) continue;
    var e = easeIO(Math.min(1, fl.t / fl.dur));
    var fx2 = fl.x + (fl.tx - fl.x) * e;
    var fy2 = fl.y + (fl.ty - fl.y) * e - Math.sin(Math.PI * e) * (fl.arc || 0);
    for (j = 0; j < fl.cards.length; j++) {
      var cc = fl.cards[j];
      Art.drawCard(ctx, cc.r, cc.s, cc.up, fx2, fy2 + j * L.fanUp * 0.4, L.cardW, L.cardH,
        { theme: this.theme, back: this.back, lift: 0.5 * Math.sin(Math.PI * e) });
    }
  }

  /* СБОР В КОЛоду: карты не исчезают, а улетают на базу.
     Стопка масти Паука ложится веером и гаснет у верхнего края,
     причём карты уходят не разом, а каскадом — так видно, что
     собралась именно вся масть. */
  for (i = 0; i < this.gathers.length; i++) {
    var g = this.gathers[i];
    if (g.t < 0) continue;
    var k2 = Math.min(1, g.t / g.dur);
    var ge = easeIO(k2);
    var gx = g.x0 + (g.x1 - g.x0) * ge;
    var gy = g.y0 + (g.y1 - g.y0) * ge - Math.sin(Math.PI * ge) * g.arc;
    /* карта слегка уменьшается и гаснет в конце полёта */
    var gscale = 1 - 0.10 * ge;
    var galpha = k2 > 0.78 ? 1 - (k2 - 0.78) / 0.22 : 1;
    var gw = L.cardW * gscale, gh = L.cardH * gscale;
    /* серия масти сохраняет раздельный вид, иначе сливается в точку */
    var gfan = g.suit ? Math.min(L.fanDown * 0.55, Math.max(3, L.fanDown)) : 0;
    var tilt = Math.sin(Math.PI * ge) * g.spin;
    ctx.save();
    ctx.translate(gx + gw / 2, gy + gh / 2);
    ctx.rotate(tilt);
    ctx.translate(-gw / 2, -gh / 2);
    ctx.globalAlpha = galpha;
    /* каскад: нижняя карта уходит первой, верхняя догоняет её */
    var stag = g.stagger || 0;
    for (j = g.cards.length - 1; j >= 0; j--) {
      var gc = g.cards[j];
      var kj = stag ? Math.max(0, Math.min(1, (g.t - j * stag) / g.dur)) : k2;
      var ej = easeIO(kj);
      var ox = (g.x1 - g.x0) * (ej - ge);
      var oy = (g.y1 - g.y0) * (ej - ge) - Math.sin(Math.PI * ej) * g.arc + Math.sin(Math.PI * ge) * g.arc;
      var off = j * gfan * (1 - ej * 0.55);
      Art.drawCard(ctx, gc.r, gc.s, gc.up, ox, oy + off, gw, gh,
        { theme: this.theme, back: this.back, lift: 0.55 * Math.sin(Math.PI * ej) });
    }
    ctx.restore();
    ctx.globalAlpha = 1;
  }

  /* Финальная анимация: золотая волна при победе, холодный пепел
     при поражении. Рисуется поверх карт. */
  if (this.endFx) this.drawEndFx(ctx, time);

  /* перетаскиваемая стопка — всегда сверху */
  var act = this.drag ? this.drag.run : this.selected;
  this._tailMark = null;
  if (act) {
    var cards = this.runCards(act);
    var ox, oy;
    if (this.drag) {
      /* карта остаётся под пальцем ровно там, где её взяли */
      ox = this.drag.x - this.drag.grabDX;
      oy = this.drag.y - this.drag.grabDY;
      var rot = this.drag.rot;
    } else {
      var o0 = this.stackOrigin(act); ox = o0.x; oy = o0.y - Math.round(L.cardH * 0.14); rot = 0;
    }
    ctx.save();
    if (rot) {
      var ccx = ox + L.cardW / 2, ccy = oy + L.cardH / 2;
      ctx.translate(ccx, ccy); ctx.rotate(rot); ctx.translate(-ccx, -ccy);
    }
    for (j = 0; j < cards.length; j++) {
      var cd = cards[j];
      var yy = oy + j * L.fanUp;
      if (cd._fx && cd._fx.flip !== undefined && cd._fx.flip < 1) {
        Art.drawCard(ctx, cd.r, cd.s, cd.up, ox, yy, L.cardW, L.cardH,
          { theme: this.theme, back: this.back, lift: 1, flip: easeOut(cd._fx.flip) });
      } else {
        Art.drawCard(ctx, cd.r, cd.s, cd.up, ox, yy, L.cardW, L.cardH, { theme: this.theme, back: this.back, lift: 1 });
      }
    }

    /* Какая карта встанет на цель: ВСЕГДА НИЖНЯЯ из взятых.
       Цепляет игрок при этом обычно верхнюю — «беру даму», а на колонку
       встаёт валет под ней, и получается отказ, который читается как баг.
       Показываем это знаком прямо в руке, без единого слова: рамка вокруг
       встающей карты и стрелка вниз. */
    if (cards.length > 1) {
      var tY = oy + (cards.length - 1) * L.fanUp;
      Art.roundRect(ctx, ox - 3, tY - 3, L.cardW + 6, L.cardH + 6, 11);
      ctx.strokeStyle = glow; ctx.lineWidth = 3.5; ctx.stroke();
      var bX = ox + L.cardW - 8, bY = tY + L.cardH - 8;
      ctx.beginPath(); ctx.arc(bX, bY, 15, 0, Math.PI * 2);
      ctx.fillStyle = glow; ctx.fill();
      ctx.beginPath();
      ctx.moveTo(bX, bY - 8); ctx.lineTo(bX, bY + 5);
      ctx.moveTo(bX - 5.5, bY); ctx.lineTo(bX, bY + 6); ctx.lineTo(bX + 5.5, bY);
      ctx.strokeStyle = '#141019'; ctx.lineWidth = 2.5;
      ctx.lineCap = 'round'; ctx.lineJoin = 'round'; ctx.stroke();
      ctx.lineCap = 'butt'; ctx.lineJoin = 'miter';
      this._tailMark = { x: ox, y: tY, w: L.cardW, h: L.cardH, card: cards[cards.length - 1] };
    }

    ctx.restore();
    /* Подсветка цели: рисуем ровно ту зону, которая принимает ход.
       Мигает — но мигает та область, куда реально нужно отпустить. */
    if (this.drag && this.drag.target) {
      var zone = this.dropZone(this.drag.target);
      if (zone) {
        var pulse = 0.30 + 0.22 * Math.sin(time * 6);
        /* мягкая заливка — видно, куда встанет карта */
        ctx.globalAlpha = pulse * 0.55;
        ctx.fillStyle = glow;
        Art.roundRect(ctx, zone.base.x, zone.base.y, zone.base.w, zone.base.h, 12);
        ctx.fill();
        /* рамка по границам зоны приёма */
        ctx.globalAlpha = pulse;
        Art.roundRect(ctx, zone.x, zone.y, zone.w, zone.h, 16);
        ctx.strokeStyle = glow; ctx.lineWidth = 3; ctx.stroke();
        ctx.globalAlpha = 1;
      }
    }
  }

  /* курсор клавиатуры */
  if (this.cursor.idx >= 0 && !this.drag) {
    /* у Паука и Косынки col = -1 — слот стока, col = -2 — отбой */
    var cr;
    if (this.cursor.col === -2) {
      cr = L.waste ? { x: L.waste.x, y: L.waste.y, w: L.waste.w, h: L.waste.h } : null;
    } else if (this.cursor.col < 0) {
      cr = L.stock ? { x: L.stock.x, y: L.stock.y, w: L.stock.w, h: L.stock.h } : null;
    } else {
      var cc2 = st.cols[this.cursor.col] || [];
      var cIdx = Math.min(Math.max(0, this.cursor.idx), Math.max(0, cc2.length - 1));
      cr = L.cardRect(this.cursor.col, cIdx);
    }
    if (cr) {
      ctx.globalAlpha = 0.8;
      Art.roundRect(ctx, cr.x - 3, cr.y - 3, cr.w + 6, cr.h + 6, 10);
      ctx.strokeStyle = glow; ctx.lineWidth = 2.5; ctx.stroke();
      ctx.globalAlpha = 1;
    }
  }

  ctx.restore();

  if (this.fx) this.fx.draw(ctx, W, H);
};

/* Финальный эффект доски.
   Победа: по полю идёт золотая волна, от краёв сходятся лучи.
   Поражение: доска гаснет и засыпается серым пеплом.
   Всё это поверх already нарисованной доски, координаты — экранные. */
Game.prototype.drawEndFx = function (ctx, time) {
  var e = this.endFx;
  var W = this.vw, H = this.vh;
  var k = Math.min(1, e.t / e.dur);

  if (e.kind === 'win') {
    /* вспышка прихода победы */
    if (k < 0.42) {
      ctx.save();
      ctx.globalAlpha = (1 - k / 0.42) * 0.34;
      ctx.fillStyle = this.themeColor();
      ctx.fillRect(0, 0, W, H);
      ctx.restore();
    }
    /* волна: тёплая полоса, идущая снизу вверх */
    var wave = easeIO(k);
    var bandH = H * 0.55;
    var by = H - wave * (H + bandH) + bandH * 0.5;
    var gr = ctx.createLinearGradient(0, by - bandH / 2, 0, by + bandH / 2);
    gr.addColorStop(0, 'rgba(255,214,130,0)');
    gr.addColorStop(0.5, 'rgba(255,224,160,0.30)');
    gr.addColorStop(1, 'rgba(255,214,130,0)');
    ctx.save();
    ctx.globalAlpha = k < 0.85 ? 1 : 1 - (k - 0.85) / 0.15;
    ctx.fillStyle = gr;
    ctx.fillRect(0, by - bandH / 2, W, bandH);
    /* мягкое золотое свечение от центра */
    var rg = ctx.createRadialGradient(W / 2, H * 0.46, 0, W / 2, H * 0.46, Math.max(W, H) * 0.62);
    rg.addColorStop(0, 'rgba(255,216,140,0.20)');
    rg.addColorStop(1, 'rgba(255,216,140,0)');
    ctx.fillStyle = rg;
    ctx.fillRect(0, 0, W, H);
    ctx.restore();
  } else {
    /* поражение: холодная пелена, затем серый пепел сверху вниз */
    ctx.save();
    ctx.globalAlpha = Math.min(0.62, k * 1.15);
    var dg = ctx.createLinearGradient(0, 0, 0, H);
    dg.addColorStop(0, 'rgba(28,34,48,0.92)');
    dg.addColorStop(1, 'rgba(12,16,26,0.96)');
    ctx.fillStyle = dg;
    ctx.fillRect(0, 0, W, H);
    ctx.restore();
    /* осыпающиеся частицы — тот же слой, но заметно холоднее */
    if (!e.calm) {
      var ash = 46;
      ctx.save();
      for (var i = 0; i < ash; i++) {
        var seed = i * 0.6180339887;
        var px2 = ((seed * 7.13) % 1) * W;
        var speed = 26 + ((seed * 3.7) % 1) * 54;
        var py2 = ((e.t * speed + (seed * 11) % 1 * H) % (H + 40)) - 20;
        var a = 0.20 + 0.22 * Math.sin(time * 1.7 + i);
        ctx.globalAlpha = a;
        ctx.fillStyle = i % 7 === 0 ? '#c9d3e6' : '#7f8aa3';
        var sz = 1 + (i % 3);
        ctx.fillRect(px2 + Math.sin(time * 0.9 + i) * 7, py2, sz, sz);
      }
      ctx.restore();
    }
  }
  ctx.globalAlpha = 1;
};

/* Прямоугольник, куда карта физически встанет (для анимации полёта).
   Зона приёма — dropZone(), этот метод только про геометрию посадки. */
Game.prototype.targetRect = function (t) {
  var L = this.layout, st = this.state;
  if (t.found !== undefined) {
    var n = st.found[t.found].length;
    var fb = L.founds[t.found];
    return { x: fb.x, y: fb.y - (n - 1) * Math.max(3, L.fanDown), w: L.cardW, h: L.cardH };
  }
  if (t.stock !== undefined || t.joker !== undefined) {
    var sr = (t.joker !== undefined) ? L.jokerFound : L.stock;
    return sr ? { x: sr.x, y: sr.y, w: L.cardW, h: L.cardH } : null;
  }
  if (t.waste !== undefined) {
    return L.waste ? { x: L.waste.x, y: L.waste.y, w: L.cardW, h: L.cardH } : null;
  }
  if (t.col !== undefined) {
    var base = L.cols[t.col];
    return { x: base.x, y: base.y, w: L.cardW, h: L.cardHeight(t.col) };
  }
  return null;
};

Game.prototype.mvRect = function (m) {
  var L = this.layout, st = this.state;
  if (!m) return null;
  if (m.k === 'sp') {
    var idx = st.cols[m.from].length - (m.len || 1);
    return L.cardRect(m.from, Math.max(0, idx));
  }
  if (m.k === 'kc') {
    var col2 = st.cols[m.c];
    var i2 = (m.idx === undefined) ? (col2.length - (m.len || 1)) : m.idx;
    return L.cardRect(m.c, Math.max(0, i2));
  }
  if (m.k === 'kj') {
    var cj = st.cols[m.c];
    return L.cardRect(m.c, Math.max(0, cj.length - 1));
  }
  if (m.k === 'wj' || m.k === 'wf') {
    return L.waste ? { x: L.waste.x, y: L.waste.y, w: L.cardW, h: L.cardH } : null;
  }
  if (m.k === 'bk') {
    var fb = L.founds[m.t], n = st.found[m.t].length;
    return fb ? { x: fb.x, y: fb.y - (n - 1) * Math.max(3, L.fanDown), w: L.cardW, h: L.cardH } : null;
  }
  if (m.k === 'kx') return { x: L.cols[m.c].x, y: L.cols[m.c].y, w: L.cardW, h: L.cardHeight(m.c) };
  if (m.k === 'wc') {
    return L.waste ? { x: L.waste.x, y: L.waste.y, w: L.cardW, h: L.cardH } : null;
  }
  if (m.k === 'so') {
    return L.stock ? { x: L.stock.x, y: L.stock.y, w: L.cardW, h: L.cardH } : null;
  }
  return null;
};

/* Счётчик проходов Косынки: сколько раз отбой ещё можно вернуть в сток.
   redeals = -1 — без лимита, показываем бесконечность. */
Game.prototype.drawRedealBadge = function (ctx, L, n, left) {
  var T = Art.themeById(this.theme);
  var cx = L.stock.x + L.cardW - L.cardW * 0.16;
  var cy = L.stock.y + L.cardH * 0.16;
  var rad = Math.max(9, L.cardW * 0.20);
  ctx.save();
  ctx.beginPath();
  ctx.arc(cx, cy, rad, 0, Math.PI * 2);
  ctx.fillStyle = (left !== 0) ? (T ? T.accent : '#e0ac4a') : 'rgba(130,130,130,0.85)';
  ctx.fill();
  ctx.strokeStyle = 'rgba(0,0,0,0.35)';
  ctx.lineWidth = 1.5;
  ctx.stroke();
  ctx.fillStyle = '#1a1410';
  ctx.font = '700 ' + Math.round(rad * 1.05) + 'px system-ui, sans-serif';
  ctx.textAlign = 'center'; ctx.textBaseline = 'middle';
  ctx.fillText(left < 0 ? '∞' : String(left), cx, cy + 0.5);
  ctx.restore();
  void n;
};

/* Счётчик отбоя: сколько карт лежит открытым рядом со стоком. */
Game.prototype.drawWasteBadge = function (ctx, L, n) {
  var T = Art.themeById(this.theme);
  var cx = L.waste.x + L.cardW - L.cardW * 0.16;
  var cy = L.waste.y + L.cardH * 0.16;
  var rad = Math.max(9, L.cardW * 0.20);
  ctx.save();
  ctx.beginPath();
  ctx.arc(cx, cy, rad, 0, Math.PI * 2);
  ctx.fillStyle = (T ? T.accent : '#e0ac4a');
  ctx.fill();
  ctx.strokeStyle = 'rgba(0,0,0,0.35)';
  ctx.lineWidth = 1.5;
  ctx.stroke();
  ctx.fillStyle = '#1a1410';
  ctx.font = '700 ' + Math.round(rad * 1.1) + 'px system-ui, sans-serif';
  ctx.textAlign = 'center'; ctx.textBaseline = 'middle';
  ctx.fillText(String(n), cx, cy + 0.5);
  ctx.restore();
};

/* Пустой слот стока: тот же пунктирный контур, что у пустой колонки,
   но тише — он рабочее пространство, а не цель хода. */
Game.prototype.drawSlotFrame = function (ctx, r, alpha) {
  var T = Art.themeById(this.theme);
  ctx.save();
  ctx.globalAlpha = alpha;
  Art.roundRect(ctx, r.x, r.y, r.w, r.h, r.w * 0.075);
  ctx.strokeStyle = T ? T.accent : '#e0ac4a';
  ctx.lineWidth = 1.5;
  ctx.setLineDash([r.w * 0.13, r.w * 0.10]);
  ctx.stroke();
  ctx.setLineDash([]);
  ctx.restore();
};

/* Счётчик строк сдачи: сколько раз ещё можно нажать сток. */
Game.prototype.drawStockBadge = function (ctx, L, n, can) {
  var T = Art.themeById(this.theme);
  var deals = Math.ceil(n / L.nCols);
  var cx = L.stock.x + L.cardW - L.cardW * 0.16;
  var cy = L.stock.y + L.cardH * 0.16;
  var rad = Math.max(9, L.cardW * 0.20);
  ctx.save();
  ctx.beginPath();
  ctx.arc(cx, cy, rad, 0, Math.PI * 2);
  ctx.fillStyle = can ? (T ? T.accent : '#e0ac4a') : 'rgba(130,130,130,0.85)';
  ctx.fill();
  ctx.strokeStyle = 'rgba(0,0,0,0.35)';
  ctx.lineWidth = 1.5;
  ctx.stroke();
  ctx.fillStyle = '#1a1410';
  ctx.font = '700 ' + Math.round(rad * 1.1) + 'px system-ui, sans-serif';
  ctx.textAlign = 'center'; ctx.textBaseline = 'middle';
  ctx.fillText(String(deals), cx, cy + 0.5);
  ctx.restore();
};

/* Счётчик собранных джокеров: «сколько из девяти уже на колоде». */
Game.prototype.drawJokerBadge = function (ctx, L, n) {
  var T = Art.themeById(this.theme);
  var cx = L.jokerFound.x + L.cardW - L.cardW * 0.16;
  var cy = L.jokerFound.y + L.cardH * 0.16;
  var rad = Math.max(9, L.cardW * 0.20);
  ctx.save();
  ctx.beginPath();
  ctx.arc(cx, cy, rad, 0, Math.PI * 2);
  ctx.fillStyle = n >= Deal.JOKER_COUNT ? (T ? T.accent : '#e0ac4a') : 'rgba(120,120,120,0.85)';
  ctx.fill();
  ctx.strokeStyle = 'rgba(0,0,0,0.35)';
  ctx.lineWidth = 1.5;
  ctx.stroke();
  ctx.fillStyle = '#1a1410';
  ctx.font = '700 ' + Math.round(rad * 1.1) + 'px system-ui, sans-serif';
  ctx.textAlign = 'center'; ctx.textBaseline = 'middle';
  ctx.fillText(String(n), cx, cy + 0.5);
  ctx.restore();
};

Game.prototype.drawSlots = function (ctx, time) {
  var L = this.layout, st = this.state, i;
  var T = Art.themeById(this.theme);
  var a = 0.16 + 0.04 * Math.sin(time * 1.4);

  /* Пустые места рисуем заметно: для игрока это рабочее пространство.
     Раскладка и состояние могут разойтись на один кадр (смена режима
     или подстановка позиции), поэтому берём меньшую из длин. */
  var nCols = Math.min(L.nCols, st.cols.length);
  for (i = 0; i < nCols; i++) {
    var col = st.cols[i];
    if (col.length && col[col.length - 1].up) continue;
    var r = L.cols[i];
    var emptyCol = !col.length;
    ctx.save();
    var g2 = ctx.createLinearGradient(r.x, r.y, r.x, r.y + L.cardH);
    if (emptyCol) {
      g2.addColorStop(0, Art.hexA(T ? T.accent : '#e0ac4a', 0.13));
      g2.addColorStop(1, Art.hexA(T ? T.accent : '#e0ac4a', 0.03));
    } else {
      g2.addColorStop(0, 'rgba(255,255,255,0.09)');
      g2.addColorStop(1, 'rgba(255,255,255,0.02)');
    }
    Art.roundRect(ctx, r.x, r.y, L.cardW, L.cardH, L.cardW * 0.075);
    ctx.fillStyle = g2; ctx.fill();
    ctx.strokeStyle = Art.hexA(T ? T.accent : '#e0ac4a', emptyCol ? 0.42 : 0.22);
    ctx.lineWidth = emptyCol ? 2 : 1.2;
    ctx.setLineDash([L.cardW * 0.13, L.cardW * 0.10]);
    ctx.stroke();
    ctx.setLineDash([]);
    if (emptyCol) {
      ctx.globalAlpha = 0.30;
      ctx.font = '400 ' + Math.round(L.cardW * 0.42) + 'px Georgia, serif';
      ctx.textAlign = 'center'; ctx.textBaseline = 'middle';
      ctx.fillStyle = T ? T.accent : '#e0ac4a';
      ctx.fillText('+', r.x + L.cardW / 2, r.y + L.cardH / 2 + 1);
    }
    ctx.restore();
  }
  /* базы Косынки: на пустой базе рисуем туз и его масть — игрок сразу
     видит, что именно сюда пойдёт первая карта. */
  if (st.variant === 'klondike') {
    var acc = T ? T.accent : '#e0ac4a';
    for (i = 0; i < Math.min(Deal.KL_FOUND, st.found.length); i++) {
      var fb2 = L.founds[i];
      if (!fb2 || !st.found[i]) continue;
      if (st.found[i].length > 0) continue;      /* база занята — карта нарисована */
      ctx.save();
      var fg = ctx.createLinearGradient(fb2.x, fb2.y, fb2.x, fb2.y + fb2.h);
      fg.addColorStop(0, 'rgba(255,255,255,0.07)');
      fg.addColorStop(1, 'rgba(255,255,255,0.015)');
      Art.roundRect(ctx, fb2.x, fb2.y, fb2.w, fb2.h, fb2.w * 0.075);
      ctx.fillStyle = fg; ctx.fill();
      ctx.strokeStyle = Art.hexA(acc, 0.42);
      ctx.lineWidth = 1.5;
      ctx.setLineDash([fb2.w * 0.14, fb2.w * 0.11]);
      ctx.stroke();
      ctx.setLineDash([]);
      ctx.globalAlpha = 0.42;
      ctx.font = '600 ' + Math.round(fb2.w * 0.30) + 'px Georgia, serif';
      ctx.textAlign = 'center'; ctx.textBaseline = 'middle';
      ctx.fillStyle = acc;
      ctx.fillText('A', fb2.x + fb2.w / 2, fb2.y + fb2.h / 2 - fb2.w * 0.10);
      ctx.globalAlpha = 0.30;
      Art.suitPath(ctx, i, fb2.w * 0.30, fb2.x + fb2.w / 2, fb2.y + fb2.h / 2 + fb2.w * 0.16);
      ctx.fillStyle = acc; ctx.fill();
      ctx.restore();
    }
  }
};

/* ============================================================
   КЛАВИАТУРА
   ============================================================ */
Game.prototype.onKey = function (e) {
  if (!this.state) return;
  var k = e.key;
  var L = this.layout, st = this.state;
  var handled = false;

  if (k === 'Escape') { this.emit('key', 'escape'); handled = true; }
  else if (k === 'z' || k === 'Z' || k === 'я' || k === 'Я') { this.undo(); handled = true; }
  else if (k === 'h' || k === 'H' || k === 'р' || k === 'Р') { this.hint(); handled = true; }
  else if (k === 'n' || k === 'N' || k === 'т' || k === 'Т') { this.emit('key', 'new'); handled = true; }
  else if (k === 'a' || k === 'A' || k === 'ф' || k === 'Ф') { this.toggleAuto(); handled = true; }
  else if (k === 'ArrowLeft' || k === 'ArrowRight' || k === 'ArrowUp' || k === 'ArrowDown') {
    handled = true;
    this.moveCursor(k);
  } else if (k === ' ' || k === 'Enter') {
    handled = true;
    this.cursorPick();
  } else if (k === 'Backspace') { handled = true; this.cancelDrag(); }

  if (handled) { e.preventDefault(); return; }
};

/* высота стопки под курсором меняется в зависимости от направления.
   Для Паука col = -1 означает слот стока: наверх из первой колонны
   попадаем на сок, обратно — снова в колонну.
   Для Косынки col = -1 — сток, -2 — отбой. */
Game.prototype.moveCursor = function (k) {
  var L = this.layout, st = this.state, i;
  if (k === 'ArrowLeft') {
    if (this.cursor.col <= 0) {
      /* стоим на стоке или левее — держимся, левее некуда */
    } else {
      this.cursor.col -= 1;
      this.cursor.idx = Math.min(this.cursor.idx < 0 ? 0 : this.cursor.idx, Math.max(0, st.cols[this.cursor.col].length - 1));
    }
  } else if (k === 'ArrowRight') {
    if (this.cursor.col < 0) {
      this.cursor.col = 0;
      this.cursor.idx = Math.min(this.cursor.idx < 0 ? 0 : this.cursor.idx, Math.max(0, st.cols[0].length - 1));
    } else if (this.cursor.col < L.nCols - 1) {
      this.cursor.col++;
      this.cursor.idx = Math.min(this.cursor.idx < 0 ? 0 : this.cursor.idx, Math.max(0, st.cols[this.cursor.col].length - 1));
    }
  } else if (k === 'ArrowUp') {
    if (this.cursor.col < 0) return;                       /* уже на стоке или отбое */
    if (this.cursor.idx > 0) this.cursor.idx--;
    else if (L.stock && this.cursor.col === 0) {
      this.cursor.col = -1; this.cursor.idx = 0;
    } else this.cursor.idx = 0;
  } else if (k === 'ArrowDown') {
    if (this.cursor.col < 0) {
      /* вверх со стока: сначала отбой (Косынка), потом первая колонна */
      if (st.variant === 'klondike' && this.cursor.col === -1 && st.waste.length && this.cursor.idx === 0) {
        this.cursor.col = -2; this.cursor.idx = 0; return;
      }
      this.cursor.col = 0; this.cursor.idx = 0; return;
    }
    if (this.cursor.col === -2) { this.cursor.col = 0; this.cursor.idx = 0; return; }
    var maxI = Math.max(0, st.cols[this.cursor.col].length - 1);
    if (this.cursor.idx < maxI) this.cursor.idx++;
    else this.cursor.idx = maxI;
  }
  if (this.cursor.idx < 0) this.cursor.idx = 0;
  void i;
};

Game.prototype.cursorPick = function () {
  var st = this.state;
  /* курсор на стоке — нажатие добавляет карту (Косынка) или сдаёт строку (Паук) */
  if (this.cursor.col < 0) { this.drawStock(); return; }
  if (this.selected) {
    var run = this.selected;
    this.selected = null;
    if (this.cursor.col >= 0 && this.cursor.col < this.layout.nCols) this.commit(run, { col: this.cursor.col });
    return;
  }
  if (this.cursor.col < this.layout.nCols) {
    var r = this.pickRun(this.cursor.col, this.cursor.idx);
    if (r) { this.selected = r; this.emit('select', r); }
  }
};

Game.prototype.start = function () {
  if (this.running) return;
  this.running = true;
  if (!this.startedAt) this.startedAt = Date.now();
  this.emit('running', true);
};
Game.prototype.pause = function () {
  if (!this.running) return;
  this.running = false;
  this.emit('running', false);
  this.save();
};

global.GameCtl = Game;
global.GameLayout = Layout;
})(window);
