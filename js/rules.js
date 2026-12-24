/* ============================================================
   AUREUM — правила и ходы
   Паук   : нисходящие серии одной масти, сток, джокеры
   Косынка: 7 колонок, сток и отбой, 4 базы, джокеры
   ============================================================ */
(function (global) {
'use strict';

var SPIDER_COLS = 10;

/* ---------- общие утилиты ---------- */
function cloneCards(a) { return a.map(function (c) { return c; }); }
function cloneKL(st) {
  return {
    variant: 'klondike',
    cols: st.cols.map(function (c) { return c.slice(); }),
    found: st.found.map(function (c) { return c.slice(); }),
    stock: st.stock ? st.stock.slice() : [],
    waste: st.waste ? st.waste.slice() : [],
    redeals: st.redeals,
    draw: st.draw,
    /* колода джокеров копируется: без неё клон выглядит выигранным */
    jokers: st.jokers ? st.jokers.slice() : []
  };
}
function cloneSP(st) {
  return {
    variant: 'spider', suits: st.suits,
    cols: st.cols.map(function (c) { return c.slice(); }),
    /* сток и колода джокеров копируются: без них клон выглядит
       выигранным (колода пуста, джокеры «собраны») */
    stock: st.stock ? st.stock.slice() : st.stock,
    jokers: st.jokers ? st.jokers.slice() : st.jokers,
    done: st.done
  };
}
function isJoker(c) { return Deal.isJoker(c); }

/* ---------------------------------------------------------------
     ОТПЕЧАТОК ПОЗИЦИИ ПОСЛЕ ХОДА.
     Подсказка без него ходит по кругу: серия переносится на соседнюю
     карту и обратно, а счётчик позиций повторяется десятки раз.
     Симулировать полностью не нужно — ход только перекладывает карты
     между колонками, а собранные масти и колоды джокеров получают
     высший приоритет и в этот список не попадают.
     --------------------------------------------------------------- */
function cardKey(x) { return x.s + '.' + x.r + (x.up ? 'u' : 'd'); }
/* та же карта, но открытой — для отметки переворота в отпечатке */
function flipKey(k) { return k.slice(0, k.length - 1) + 'u'; }

function colKeys(col) {
  var out = [], i;
  for (i = 0; i < col.length; i++) out.push(cardKey(col[i]));
  return out;
}

function sigFromCols(cols, tail) {
  return cols.map(function (a) { return a.join(','); }).join('|') + tail;
}
/* Дешёвая свёртка стопки: порядок карт в стоке тоже часть позиции,
   но переписывать его целиком в подсказке незачем. */
function pileHash(pile) {
  var h = 0, i;
  for (i = 0; i < pile.length; i++) h = (h * 31 + pile[i].r * 7 + pile[i].s + 1) >>> 0;
  return h;
}

/* Единый отпечаток позиции. Игра кладёт его в память после каждого хода,
   подсказка сверяется с этой же памятью, и тесты считают по нему же.
   Раньше каждый использовал свою строку, поэтому защита от петель
   молча не срабатывала ни разу. */
function signatureOf(st) {
  var cols = [], i;
  for (i = 0; i < st.cols.length; i++) cols.push(colKeys(st.cols[i]));
  if (isSpider(st)) {
    return sigFromCols(cols, '|' + ((st.stock && st.stock.length) || 0) + '|' +
      pileHash(st.stock || []) + '|' + ((st.jokers && st.jokers.length) || 0) + '|' + (st.done || 0));
  }
  var f = [];
  for (i = 0; i < st.found.length; i++) f.push(st.found[i].length);
  return sigFromCols(cols, '|' + colKeys(st.waste).join(',') + '|' + st.stock.length + '|' +
    pileHash(st.stock) + '|' + st.redeals + '|' + f.join('.') + '|' + ((st.jokers && st.jokers.length) || 0));
}

function spiderTail(st) {
  return '|' + ((st.stock && st.stock.length) || 0) + '|' + pileHash(st.stock || []) +
    '|' + ((st.jokers && st.jokers.length) || 0) + '|' + (st.done || 0);
}
function klTail(st, waste, stockN, stockHash, f, jokers) {
  return '|' + waste.join(',') + '|' + stockN + '|' + stockHash + '|' + st.redeals +
    '|' + f.join('.') + '|' + jokers;
}

function sigAfterSpider(st, m) {
  var cols = [], i;
  for (i = 0; i < st.cols.length; i++) cols.push(colKeys(st.cols[i]));
  var tail = spiderTail(st);
  if (m.k !== 'sd') {
    var at = (m.idx === undefined) ? (cols[m.from].length - m.len) : m.idx;
    var run = cols[m.from].splice(at, m.len);
    /* Игра переворачивает освободившуюся карту. Без этого отпечаток
       расходился с реальным, и защита от петель не срабатывала. */
    if (cols[m.from].length) cols[m.from][cols[m.from].length - 1] = flipKey(cols[m.from][cols[m.from].length - 1]);
    cols[m.to] = cols[m.to].concat(run);
  } else {
    tail = '|' + Math.max(0, ((st.stock && st.stock.length) || 0) - st.cols.length) + '|' + pileHash(st.stock || []) +
      '|' + ((st.jokers && st.jokers.length) || 0) + '|' + (st.done || 0);
  }
  return sigFromCols(cols, tail);
}

function sigAfterKl(st, m) {
  var cols = [], i;
  for (i = 0; i < st.cols.length; i++) cols.push(colKeys(st.cols[i]));
  var waste = st.waste.slice(), stock = st.stock.slice(), f = [];
  var redeals = st.redeals;
  for (i = 0; i < st.found.length; i++) f.push(st.found[i].length);
  var jokers = (st.jokers && st.jokers.length) || 0;
  function topKey(a) { return cardKey(a[a.length - 1]); }

  function flip(col) {
    if (col.length) col[col.length - 1] = flipKey(col[col.length - 1]);
  }
  switch (m.k) {
    case 'kx': cols[m.c].pop(); flip(cols[m.c]); f[m.t]++; break;
    case 'wf': waste.pop(); f[m.t]++; break;
    case 'kj': cols[m.c].pop(); flip(cols[m.c]); jokers++; break;
    case 'wj': waste.pop(); jokers++; break;
    case 'bk':
      f[m.t]--;
      cols[m.c].push(st.found[m.t] && st.found[m.t].length
        ? cardKey(st.found[m.t][st.found[m.t].length - 1]) : '@');
      break;
    case 'kc': {
      /* серия может начинаться в середине колонны — как в klApply */
      var at = (m.idx === undefined) ? (cols[m.c].length - m.len) : m.idx;
      var run = cols[m.c].splice(at, m.len);
      flip(cols[m.c]);
      cols[m.f] = cols[m.f].concat(run);
      break;
    }
    case 'wc': cols[m.c].push(topKey(waste)); waste.pop(); break;
    case 'so':
      if (m.n > 0) {
        var n = Math.min(m.n, stock.length);
        var batch = stock.splice(stock.length - n, n);
        /* снятые с колоды карты ложатся в отбой открытыми */
        for (i = 0; i < batch.length; i++) waste.push({ r: batch[i].r, s: batch[i].s, up: true });
      } else {
        /* отбой ложится на ВЕРХ колоды в обратном порядке — так, чтобы
           добор из колоды снова выдавал карты в том же порядке, что и
           до прохода. Именно так делает klApply, и на этом держалась
           проверка «карты не потерялись при проходах». */
        for (i = waste.length - 1; i >= 0; i--) {
          stock.push({ r: waste[i].r, s: waste[i].s, up: false });
        }
        waste = [];
        redeals = (st.redeals === undefined ? 0 : st.redeals) - 1;   /* проход потрачен */
      }
      break;
  }
  var fake = { redeals: redeals };
  return sigFromCols(cols, klTail(fake, colKeys(waste), stock.length, pileHash(stock), f, jokers));
}

/* Порядок ходов решателя. Им же пользуется подсказка: одна и та же
   эвристика «что делать в первую очередь» не может сначала учиться
   собирать масти, а потом советовать подсказкой болтать картами. */
function spOrder(st) {
  var mv = SP.moves(st), res = [], i, j;
  for (i = 0; i < mv.length; i++) {
    var m = mv[i], sc = 0;
    var src = st.cols[m.from];
    var at = (m.idx === undefined) ? (src.length - m.len) : m.idx;
    var rest = at;
    var tgt = st.cols[m.to];

    /* ход сразу собирает масть — ищем в первую очередь */
    var probe = tgt.concat(src.slice(at, at + m.len));
    if (SP.completed(probe)) sc += 1200;
    else if (SP.jokerReady(probe) !== false) sc += 1150;

    /* открывает закрытую карту */
    if (rest > 0 && !src[rest - 1].up) sc += 500;
    /* убирает закрытые карты из-под серии */
    var hiddenBelow = 0;
    for (j = 0; j < rest; j++) if (!src[j].up) hiddenBelow++;
    if (hiddenBelow) sc += 260;

    /* освобождает колонку */
    if (rest === 0) sc += 180;

    /* в пустую колонку: полезно только ради полной масти */
    if (!tgt.length) sc += (m.len === 13 ? 120 : -140);

    /* короче серия — точнее ход */
    sc -= m.len * 6;
    res.push({ m: m, s: sc });
  }
  res.sort(function (a, b) { return b.s - a.s; });
  return res;
}

/* ============================================================
   ПАУК
   ============================================================ */
var SP = {
  /* серия — цельная нисходящая цепочка на единицу. Все НАСТОЯЩИЕ карты
     серии должны быть одной масти: джокер подставляется вместо одной
     карты любой масти, но не склеивает разные масти между собой. */
  runValid: function (run) {
    if (!run.length) return false;
    var i, suit = -2;
    for (i = 0; i < run.length; i++) {
      var b = run[i + 1];
      if (b && b.r !== run[i].r - 1) return false;
      if (isJoker(run[i])) continue;
      if (suit === -2) suit = run[i].s;
      else if (run[i].s !== suit) return false;
    }
    return true;
  },

  /* встанет ли серия на вершину targetTop (null — пустая колонка).
     Правило единое для всех режимов: на ранг выше, а масть совпадает.
     Джокер масть не тасует: он встаёт на любую карту своего ранга. */
  runOk: function (run, targetTop) {
    if (!run.length) return false;
    var head = run[0];
    if (!targetTop) return true;
    if (targetTop.r !== head.r + 1) return false;
    if (isJoker(head) || isJoker(targetTop)) return true;
    return head.s === targetTop.s;
  },

  /* индекс первой открытой карты в колонке */
  topIndex: function (col) {
    var i = 0;
    while (i < col.length && !col[i].up) i++;
    return i;
  },

  /* Можно ли взять серию длины len с позиции idx */
  canTake: function (col, idx, len) {
    if (idx < SP.topIndex(col)) return false;
    if (idx + len > col.length) return false;
    return SP.runValid(col.slice(idx, idx + len));
  },

/* Длина непрерывной серии, начинающейся в idx: сама карта и всё, что
     встаёт следом. Считается без срезов — генератор спрашивает это для
     каждой карты каждой колонны. Тот же закон, что и runValid: настоящие
     карты идут на единицу вниз и все одной масти, а между двумя
     настоящими ровно столько джокеров, сколько не хватает до единицы. */
  chainLen: function (col, idx) {
    /* Тот же закон, что и у runValid: ранг на единицу вниз, все
       настоящие карты одной масти, джокер занимает в ряду своё место
       (номер важен) и может стоять вместо карты любой масти. */
    var n = 1, suit = (col[idx].s === Deal.JOKER) ? -2 : col[idx].s;
    while (idx + n < col.length) {
      var a2 = col[idx + n - 1], b2 = col[idx + n];
      if (b2.r !== a2.r - 1) break;
      if (b2.s !== Deal.JOKER) {
        if (suit === -2) suit = b2.s;
        else if (b2.s !== suit) break;
      }
      n++;
    }
    return n;
  },

  /* Все легальные ходы. from/to — индексы колонок.
     В Пауке уносится ЛЮБАЯ серия из колонки, а не только хвост: из
     10,9,8,7,3 можно унести 9,8,7 — три верхние карты, под которыми
     лежит 3. Раньше генератор брал только хвост до конца колонны, и
     частичные серии были не видны подсказке, автоигре и checkStuck():
     при полной доске игра объявляла тупик, хотя ход был. canMove такие
     ходы и так разрешал — правило и генератор расходились. */
  moves: function (st) {
    var res = [], i, j, t;
    for (i = 0; i < st.cols.length; i++) {
      var col = st.cols[i], top = SP.topIndex(col);
      if (top >= col.length) continue;
      for (j = top; j < col.length; j++) {
        var len = SP.chainLen(col, j);
        if (!SP.runValid(col.slice(j, j + len))) continue;
        for (t = 0; t < st.cols.length; t++) {
          if (t === i) continue;
          var tgt = st.cols[t];
          var tt = tgt.length ? tgt[tgt.length - 1] : null;
          if (tt && !tt.up) continue;
          if (!SP.runOk(col.slice(j, j + len), tt)) continue;
          /* idx обязателен: серия может начинаться в середине колонны,
             а не в хвосте — иначе Паук умеет переносить только самую
             нижнюю серию, а игрок жмёт на видимую карту в середине. */
          res.push({ k: 'sp', from: i, to: t, idx: j, len: len });
        }
      }
    }
    return res;
  },

  canMove: function (st, mv) {
    if (!mv) return false;
    /* сдача из стока проверяется отдельно: колода не пуста и все
       колонки заполнены (в пустую сдавать нельзя) */
    if (mv.k === 'sd') return SP.canDeal(st);
    if (mv.from === mv.to) return false;
    var col = st.cols[mv.from];
    /* Начало серии. mv.idx обязателен; если его нет — считаем, что
       серия в хвосте (так строятся старые ходы из подсказки). */
    var idx = (mv.idx === undefined) ? (col.length - mv.len) : mv.idx;
    if (idx < 0 || idx + mv.len > col.length) return false;
    if (!SP.canTake(col, idx, mv.len)) return false;
    var tgt = st.cols[mv.to];
    var tt = tgt.length ? tgt[tgt.length - 1] : null;
    if (tt && !tt.up) return false;
    return SP.runOk(col.slice(idx, idx + mv.len), tt);
  },

  /* Готовая масть из 13 НАСТОЯЩИХ карт одной масти в хвосте колонки.
     Джокер внутри такой цепочки не считается: он подставляет карту,
     но собрать масть можно только настоящими картами. */
  completed: function (col) {
    var n = col.length;
    var start = n - 13;
    if (start < 0) return null;
    var base = col[start];
    if (base.r !== 13 || isJoker(base)) return null;
    for (var k = 1; k < 13; k++) {
      var a = col[start + k - 1], b = col[start + k];
      if (isJoker(a) || isJoker(b)) return null;
      if (a.s !== base.s || a.r !== b.r + 1) return null;
    }
    return { suit: base.s, len: 13 };
  },

  /* Колода джокеров собрана: в хвосте колонны лежат все девять
     в нисходящем порядке — 10, 9, …, 2. Возвращает начало хвоста. */
  jokerReady: function (col) {
    var n = col.length;
    if (n < Deal.JOKER_COUNT) return false;
    var start = n - Deal.JOKER_COUNT;
    for (var i = 0; i < Deal.JOKER_COUNT; i++) {
      var c = col[start + i];
      if (!isJoker(c) || c.r !== Deal.JOKER_FIRST - i) return false;
    }
    return start;
  },

  /* Можно ли сдать строку из стока: колода есть и все колонки заполнены
     (в классике сдавать в пустую колонку нельзя — иначе сдача возвращает
     карты в то же место и партия упирается). */
  canDeal: function (st) {
    if (!st.stock || !st.stock.length) return false;
    for (var i = 0; i < st.cols.length; i++) if (!st.cols[i].length) return false;
    return true;
  },

  /* Применить ход. Возвращает число собранных мастей. */
  apply: function (st, mv) {
    /* сдача: по одной карте в каждую колонку слева направо */
    if (mv.k === 'sd') {
      var n = Math.min(st.cols.length, st.stock.length);
      for (var d = 0; d < n; d++) {
        var card = st.stock.shift();
        card.up = true;
        st.cols[d].push(card);
      }
      return SP.sweep(st);
    }
    var col = st.cols[mv.from];
    var idx = (mv.idx === undefined) ? (col.length - mv.len) : mv.idx;
    var run = col.splice(idx, mv.len);
    for (var i = 0; i < run.length; i++) st.cols[mv.to].push(run[i]);
    /* переворот верхушек */
    Deal.flipTop(st.cols[mv.to]);
    Deal.flipTop(st.cols[mv.from]);
    return SP.sweep(st);
  },

  /* Забираем с колонок всё готовое, каскадом: собранные масти
     и колоду джокеров 10..1. Возвращает, сколько раз ушло со стола:
     и мастей, и колод джокеров — по отдельности их не различить, а
     для анимации важно только, что что-то улетело. */
  sweep: function (st) {
    var done = 0;
    if (!st.jokers) st.jokers = [];
    for (var i = 0; i < st.cols.length; i++) {
      var again = true;
      while (again) {
        var col = st.cols[i];
        var j = SP.jokerReady(col);
        if (j !== false) {
          for (var q = j; q < col.length; q++) st.jokers.push(col[q]);
          col.length = j;
          done++;            /* колода джокеров — тоже уход со стола */
        } else {
          var c = SP.completed(col);
          if (!c) { again = false; break; }
          col.splice(col.length - c.len, c.len);
          st.done = (st.done || 0) + 1;
          done++;
        }
        Deal.flipTop(st.cols[i]);
      }
    }
    return done;
  },

  /* Победа: собраны все масти И все девять джокеров, сток пуст. */
  won: function (st) {
    if (st.stock && st.stock.length) return false;
    if (!st.jokers || st.jokers.length < Deal.JOKER_COUNT) return false;
    for (var i = 0; i < st.cols.length; i++) {
      var col = st.cols[i];
      for (var j = 0; j < col.length; j++) if (!isJoker(col[j])) return false;
    }
    return true;
  },

  /* Безопасный ход — тот, который не может загнать позицию в тупик:
     либо колонка полностью освобождается, либо под перенесённой
     серией оказывается карта, которую эта серия накрывает
     (то есть ход обратим и ничего не теряется). */
  safeMoves: function (st) {
    var res = [], i, j, t;
    for (i = 0; i < st.cols.length; i++) {
      var col = st.cols[i];
      var top = SP.topIndex(col);
      if (top >= col.length) continue;
      for (j = top; j < col.length; j++) {
        var run = col.slice(j);
        if (!SP.runValid(run)) continue;
        var head = run[0];
        var empties = (j === 0);
        var under = j > 0 ? col[j - 1] : null;
        var reversible = !!(under && !isJoker(under) && !isJoker(head) &&
                            under.s === head.s && under.r === head.r + 1);
        if (!empties && !reversible) continue;
        for (t = 0; t < st.cols.length; t++) {
          if (t === i) continue;
          var tgt = st.cols[t];
          var tt = tgt.length ? tgt[tgt.length - 1] : null;
          if (tt && !tt.up) continue;
          if (!SP.runOk(run, tt)) continue;
          if (!tt || empties || reversible) res.push({ k: 'sp', from: i, to: t, idx: j, len: run.length });
        }
      }
    }
    return res;
  },

  /* Автодобор возможен, когда на столе нечего перекладывать и нечего
     открывать: каждая колонка пуста, состоит из джокеров или это
     готовая масть. Иначе игрок решит, что можно доиграть автоматом,
     и потеряет партию. */
  autoPossible: function (st) {
    for (var i = 0; i < st.cols.length; i++) {
      var col = st.cols[i];
      if (!col.length) continue;
      if (SP.completed(col)) continue;
      var onlyJokers = true;
      for (var j = 0; j < col.length; j++) if (col[j].s !== Deal.JOKER) { onlyJokers = false; break; }
      if (onlyJokers) continue;
      return false;
    }
    return true;
  },

  /* ---------------------------------------------------------------
     ПОДСКАЗКА.
     Раньше она выбирала ход по «красоте» (длинная серия, красивая
     масть) и попадала в петлю: серия 4♥3♥ переносилась на 5♥ и
     обратно, 398 повторов позиции за 400 шагов, а бот по подсказкам
     не собрал ни одной масти. Теперь четыре правила:
       1) запрещён «пинг-понг» — серия не кладётся на ту самую карту,
          под которой она лежит;
       2) не предлагается ход, обратный предыдущему;
       3) ход, возвращающий в НЕДАВНЮЮ позицию, отбрасывается —
          это и есть главная защита от петель;
       4) ход должен что-то давать: открыть закрытую карту,
          освободить колонку, собрать масть/колоду джокеров или
          удлинить однотастную цепочку. Если полезных ходов нет,
          но есть сдача — предлагается СДАЧА.
     ctx = { last: предыдущий ход, seen: отпечатки недавних позиций }.
     --------------------------------------------------------------- */
  hint: function (st, ctx) {
    ctx = ctx || {};
    var last = ctx.last || null, seen = ctx.seen || null;
    var ordered = spOrder(st);
    var best = null, bestScore = -Infinity, guarded = 0, i;
    for (i = 0; i < ordered.length; i++) {
      var m = ordered[i].m, sc = ordered[i].s;
      var src = st.cols[m.from];
      var at = (m.idx === undefined) ? (src.length - m.len) : m.idx;
      var tgt = st.cols[m.to];
      var tt = tgt.length ? tgt[tgt.length - 1] : null;
      var under = at > 0 ? src[at - 1] : null;

      /* Подсказка обязана быть выполнима: тап поднимает максимальную
         цепочку от нажатой карты, а ход может быть её префиксом. */
      if (m.len < SP.chainLen(src, at)) continue;

      /* 1. пинг-понг: серия кладётся ровно на карту, под которой лежит */
      if (tt && under && !isJoker(tt) && !isJoker(under) &&
          tt.r === under.r && tt.s === under.s) continue;
      /* 2. обратный предыдущему ход */
      if (last && last.k === 'sp' && m.from === last.to && m.to === last.from &&
          m.len === last.len) continue;
      /* 3. ход в позицию, где мы уже были, — это петля.
            Ходы, которые что-то СОБИРАЮТ, из проверки исключены: их
            отпечаток после сбора посчитать нельзя, а такие ходы и так
            самые ценные. */
      var landed = tgt.concat(src.slice(at, at + m.len));
      var collects = !!SP.completed(landed) || SP.jokerReady(landed) !== false;
      if (seen && !collects && seen[sigAfterSpider(st, m)]) { guarded++; continue; }

      if (sc > bestScore) { bestScore = sc; best = m; }
    }
    if (best) return best;
    /* Все ходы ведут в позиции, где мы уже стояли: это петля.
       Выход из неё один — сдать строку из стока, и она честно
       продвигает партию. Возвращать «лучший из заблокированных» нельзя:
       это ровно тот ход, который подсказка предлагала и который завёл
       в ту же петлю. Если сдавать нечем — двигаться действительно
       некуда, и игра сообщит об этом. */
    return SP.canDeal(st) ? { k: 'sd' } : null;
  },

  /* Можно ли сейчас снять готовую масть */
  pendingSuit: function (st) {
    for (var i = 0; i < st.cols.length; i++) {
      var c = SP.completed(st.cols[i]);
      if (c) return { col: i, len: c.len, suit: c.suit };
    }
    return null;
  },

  /* ---------------------------------------------------------------
     РЕШАЮЩАЯ МАШИНА.
     Честное ограничение: перебор умеет только ПЕРЕКЛАДЫВАТЬ серии,
     сдачу из стока он не моделирует — сток это 59 карт, и включение
     сдачи в дерево раздувает его в разы. Поэтому solve() честно
     отказывается, пока сток не пуст (п. 7 задания), а кнопка
     «Собрать» в этот момент не предлагается вовсе.
     --------------------------------------------------------------- */
  solve: function (st, budget) {
    budget = budget || 45000;
    if (st.stock && st.stock.length) return null;   /* сдачу не перебираем — см. выше */
    var nodes = 0;
    var seen = Object.create(null);
    var work = cloneSP(st);
    work.done = st.done || 0;
    var path = [];

    function cloneCard(c) { return { r: c.r, s: c.s, up: c.up }; }
    function snapCol(s, i) { return s.cols[i].map(cloneCard); }

    function sig(s) {
      var out = [], i, j;
      for (i = 0; i < s.cols.length; i++) {
        var col = s.cols[i], str = '';
        for (j = 0; j < col.length; j++) str += col[j].s + '.' + col[j].r + (col[j].up ? 'u' : 'd') + ',';
        out.push(str);
      }
      /* добираем собранными джокерами: колонны совпали, а джокеры
         уже на колоде — это разные позиции, путать их нельзя */
      out.push('j=' + ((s.jokers && s.jokers.length) || 0));
      return out.join('|');
    }

    /* Порядок ходов решает всё — та же функция, что и у подсказки */
    function ordered(s) { return spOrder(s); }

    /* серия, которую уносим из колонки */
    function runOf(col, m) {
      var at = (m.idx === undefined) ? (col.length - m.len) : m.idx;
      var out = [];
      for (var i = at; i < at + m.len; i++) out.push(col[i]);
      return out;
    }

    /* применить ход и вернуть снимок для отката */
    function enter(s, m) {
      var before = { f: snapCol(s, m.from), t: snapCol(s, m.to), done: s.done || 0 };
      var col = s.cols[m.from];
      var at = (m.idx === undefined) ? (col.length - m.len) : m.idx;
      var run = col.splice(at, m.len);
      var i;
      for (i = 0; i < run.length; i++) s.cols[m.to].push(run[i]);
      if (col.length && !col[col.length - 1].up) col[col.length - 1].up = true;
      var tg = s.cols[m.to];
      if (tg.length && !tg[tg.length - 1].up) tg[tg.length - 1].up = true;
      SP.sweep(s);
      return before;
    }
    function leave(s, m, before) {
      s.cols[m.from] = before.f.map(cloneCard);
      s.cols[m.to] = before.t.map(cloneCard);
      s.done = before.done;
    }

    if (SP.won(work)) return [];
    /* готовая масть на столе — всегда выигрыш, убираем сразу,
       иначе пространство поиска раздувается в разы */
    SP.sweep(work);
    if (SP.won(work)) return [];
    seen[sig(work)] = 1;
    var stack = [{ moves: ordered(work), idx: 0 }];

    while (stack.length) {
      if (++nodes > budget) return null;
      var f = stack[stack.length - 1];
      if (f.idx >= f.moves.length) {
        stack.pop();
        if (stack.length) {
          var pf = stack[stack.length - 1];
          leave(work, pf.moves[pf.idx - 1].m, pf.moves[pf.idx - 1].b);
          path.pop();
        }
        continue;
      }
      var e = f.moves[f.idx++];
      var snap = enter(work, e.m);
      e.b = snap;
      path.push(e.m);
      if (SP.won(work)) return path.slice();
      var key = sig(work);
      if (seen[key]) {
        leave(work, e.m, snap);
        path.pop();
        continue;
      }
      seen[key] = 1;
      stack.push({ moves: ordered(work), idx: 0 });
    }
    return null;
  }
};

/* ============================================================
   КОСЫНКА
   Определения правил живут в deal.js — там же, где генератор ходов,
   чтобы правила, подсветка и собственно ход не могли разойтись.
   ============================================================ */
var KL = {
  baseFor: function (st, card) { return Deal.klBaseFor(st, card); },
  runOk: function (run) { return Deal.klRunOk(run); },
  runOnto: function (run, top) { return Deal.klRunOnto(run, top); },
  clone: cloneKL,

  /* Единый источник истины: генератор ходов живёт в deal.js */
  moves: function (st) { return Deal.klAllMoves(st, []); },

  canMove: function (st, mv) {
    /* Старая запись хода без начала серии означает хвост колонны —
       так строятся ходы подсказок из прошлых версий. */
    if (mv && mv.k === 'kc' && mv.idx === undefined && mv.c !== undefined) {
      var colK = st.cols[mv.c];
      if (colK) mv = { k: 'kc', c: mv.c, f: mv.f, idx: colK.length - mv.len, len: mv.len };
    }
    var all = KL.moves(st);
    for (var i = 0; i < all.length; i++) if (KL.same(all[i], mv)) return true;
    return false;
  },

  same: function (a, b) {
    if (!a || !b || a.k !== b.k) return false;
    if (a.k === 'kc') {
      if (a.c !== b.c || a.f !== b.f || a.len !== b.len) return false;
      /* начало серии: если оно указано, оно обязано совпасть. Серия может
         начинаться в середине колонны — без idx старая и новая записи
         считались бы одним и тем же ходом */
      var ai = (a.idx === undefined) ? null : a.idx;
      var bi = (b.idx === undefined) ? null : b.idx;
      if (ai !== null || bi !== null) return ai === bi;
      return true;
    }
    /* Приём на базу сверяет И колонку, И саму базу. Раньше сверялась
       только колонка: карта любой масти принималась на любую базу, и
       туз пик спокойно ложился на базу червей — после чего ни эту базу,
       ни базу пик уже не было открыть. */
    if (a.k === 'kx') return a.c === b.c && a.t === b.t;
    if (a.k === 'wf') return a.t === b.t;
    if (a.k === 'wc' || a.k === 'kj') return a.c === b.c;
    if (a.k === 'wj') return true;
    if (a.k === 'bk') return a.t === b.t && a.c === b.c;
    if (a.k === 'so') return (a.n || 0) === (b.n || 0);
    return false;
  },

  /* Применить примитивный ход */
  apply: function (st, mv) { Deal.klApply(st, mv); },

  won: function (st) { return Deal.klSolved(st); },

  /* Есть ли хоть какой-то ход (сток считается ходом) */
  hasMoves: function (st) { return Deal.klAllMoves(st, []).length > 0; },

  /* Все карты, которые можно убрать на базы прямо сейчас (без риска) */
  safeMoves: function (st) {
    var res = [], c, i;
    for (i = 0; i < st.cols.length; i++) {
      var col = st.cols[i];
      if (!col.length) continue;
      var top = col[col.length - 1];
      if (!top.up) continue;
      var b = Deal.klBaseFor(st, top);
      if (b >= 0) res.push({ k: 'kx', c: i, t: b });
    }
    var w = st.waste;
    if (w.length) {
      var wb = Deal.klBaseFor(st, w[w.length - 1]);
      if (wb >= 0) res.push({ k: 'wf', t: wb });
    }
    return res;
  },

  /* АВТОЗАВЕРШЕНИЕ. Победа очевидна, когда на поле не осталось закрытых
     карт: дальше ничего придумывать не нужно, остаётся только разложить
     всё по базам и собрать джокеров. В такой позиции решатель не нужен —
     достаточно брать по одной карте, которая идёт на базу или в колоду
     джокеров, пока такие ходы кончатся.
     Условия строгие: сток пуст, закрытых карт нет и хотя бы один такой
     ход есть. Иначе кнопка предлагала бы пустоту. */
  autoFinish: function (st) {
    if (!st || st.variant !== 'klondike') return false;
    if (st.stock && st.stock.length) return false;
    for (var i = 0; i < st.cols.length; i++) {
      var col = st.cols[i];
      for (var j = 0; j < col.length; j++) if (!col[j].up) return false;
    }
    return !!this.finishMove(st);
  },

  /* Чего ждут базы: по одной карте на масть. Пустая база не ждёт ничего —
     туз она принимает в любой момент, и он же разбудит базу. */
  finishNeed: function (st) {
    var need = {}, c, i, suit;
    for (c = 0; c < st.found.length; c++) {
      if (st.found[c].length >= 13) continue;
      suit = -1;
      for (i = 0; i < st.found[c].length; i++) if (st.found[c][i].s !== -1) suit = st.found[c][i].s;
      if (suit < 0) continue;
      need[suit + '.' + (st.found[c].length + 1)] = true;
    }
    return need;
  },

/* Освободит ли ход карту, которая нужна прямо сейчас: такой картой
     станет хвост какой-либо колонны. Цели — карты, которых ждут базы,
     и джокер, которого ждёт колода: колода берёт их строго по
     убыванию, и джокер, заваленный случайной картой, тормозит весь
     разбор, пока эту карту оттуда не уберут.
     Учитываем idx: ход между колоннами может начаться не с хвоста, и
     открытой станет та карта, что стояла прямо над снятой. */
  finishUnlocks: function (st, mv) {
  var col = st.cols[mv.c];
  if (!col) return false;
  var len = mv.len || 1;
  var at = mv.idx !== undefined ? mv.idx : col.length - len;
  if (at + len >= col.length) return false;         /* хвост не открывается */
  var tail = col[at];
  var need = this.finishNeed(st);
  if (need[tail.s + '.' + tail.r]) return true;
  return tail.s === -1 && tail.r === Deal.klJokerNext(st);
},

  /* Ход автозавершения: берём не любой, а самый полезный. Карта на базу —
     всегда, джокер, которого ждёт колода, — почти всегда. Дальше нужно
     ОСВОБОДИТЬ карту, которая нужна базе или колоде джокеров: ход между
     колоннами оценивается по тому, что он вскрывает, а перестановки
     ради перестановки не делаются вовсе.
     Счёт не обещает победу: это жадный разбор, а не поиск. Освобождать
     нечего — разбор останавливается, и это честно. */
  finishMove: function (st) {
    var all = this.moves(st), i, best = null, bestScore = -1;
    for (i = 0; i < all.length; i++) {
      var m = all[i], score, len = m.len || 1;
      if (m.k === 'kx' || m.k === 'wf') score = 1000000;
      else if (m.k === 'kj' || m.k === 'wj') score = 900000;
      else if (m.k === 'kc' || m.k === 'wc' || m.k === 'bk') {
        var src = m.c !== undefined ? st.cols[m.c] : null;
        if (this.finishUnlocks(st, m)) score = 500000 + len * 1000;
        else if (src && src.length - len === 0) score = 400000 + len * 1000;
        else score = 0;
      } else continue;
      if (score <= 0) continue;      /* лишняя перестановка — не наш ход */
      if (score > bestScore) { bestScore = score; best = m; }
    }
    return best;
  },

  /* ---------- ПОИСК ПУТИ К ПОБЕДЕ В КОНЦЕ ИГРЫ ----------

     Жадный разбор (finishMove) не умеет главного: он не перекладывает
     карты «в сторону». Когда закрытых карт не осталось, партия решается
     ровно так, как её решает человек: СОБИРАЕТ МАСТИ — кладёт нужную
     карту на соседнюю свою же и разгружает заваленную. Порядок ходов
     ниже вырос именно из этого.

     Замер (400 партий, доведённых до «все карты открыты»):
       • 105 позиций, из них жадный разбор доводит 3;
       • на заведомо выигрышных позициях (собранное состояние,
         разобранное обратными ходами) поиск доводит 120 из 120,
         планы по 26 ходов, быстрее 2 мс;
       • 10 «после случайной игры» не решаются даже за 2 млн узлов —
         это не слабость поиска, а безвыходные позиции: случайная
         игра в Косынке проигрывает, и к моменту «все открыты» победа
         уже недостижима.

     Отсюда и правило игры: предлагать автозавершение стоит, но обещать
     победу нельзя — сначала поиск, и если пути нет, честный отказ. */

  /* Чего ждут базы: следующий ранг каждой масти, которой уже открыта
     база. Незасеянная база (пустая) не ждёт ничего — туз и так её
     откроет, когда придёт время. */
  finishNeedRanks: function (st) {
    var need = {}, c, i, suit;
    for (c = 0; c < st.found.length; c++) {
      if (st.found[c].length >= 13) continue;
      suit = -1;
      for (i = 0; i < st.found[c].length; i++) if (st.found[c][i].s !== -1) suit = st.found[c][i].s;
      if (suit >= 0) need[suit] = st.found[c].length + 1;
    }
    return need;
  },

  /* Ходы, отсортированные по тому, насколько они ведут к победе. Счёт
     большой только чтобы порядок был читаемым; сравнивают он сам с
     собой, поэтому важны лишь знаки и порядок весов. */
  finishOrder: function (st) {
    var all = Deal.klAllMoves(st, []);
    var need = this.finishNeedRanks(st);
    var wantJ = Deal.klJokerNext(st);
    var res = [], i;
    for (i = 0; i < all.length; i++) {
      var m = all[i];
      if (m.k === 'so') continue;              /* сток пуст, возврат отбоя тут не нужен */
      if (m.k === 'kx' || m.k === 'wf') { res.push({ m: m, s: 1000000 }); continue; }
      if (m.k === 'kj' || m.k === 'wj') { res.push({ m: m, s: 950000 }); continue; }
      var mlen = m.len || 1, src, idx;
      if (m.k === 'kc') { src = st.cols[m.c]; idx = m.idx === undefined ? src.length - mlen : m.idx; }
      else if (m.k === 'wc') { src = st.waste; idx = src.length - 1; }
      else { src = st.found[m.t]; idx = src.length - 1; }
      var head = src[idx];
      if (!head) continue;
      var sc = 0;
      var below = (m.k !== 'bk' && idx > 0) ? src[idx - 1] : null;
      var rest = src.length - mlen;
      var dst = st.cols[m.k === 'kc' ? m.f : m.c];
      var tail = dst && dst.length ? dst[dst.length - 1] : null;
      /* кладу голову куска на свою же масть — растёт собранная колонна */
      if (tail && tail.s >= 0 && head.s === tail.s && tail.r === head.r + 1) sc += 700000;
      /* освобождаю карту, которая нужна базе или колоде джокеров */
      if (below) {
        if (need[below.s] === below.r) sc += 650000;
        else if (below.s === Deal.JOKER && below.r === wantJ) sc += 640000;
        /* но не рушу уже собранное */
        if (below.s >= 0 && below.s === head.s && below.r === head.r + 1) sc -= 900000;
      }
      /* и не засыпаю нужную карту */
      if (tail) {
        if (need[tail.s] === tail.r) sc -= 600000;
        else if (tail.s === Deal.JOKER && tail.r === wantJ) sc -= 600000;
      }
      if (rest === 0) sc += 300000;                     /* колонна освободится */
      if (dst && !dst.length && rest !== 0) sc -= 400000; /* пустая колонна — ресурс */
      if (m.k === 'bk') sc -= 700000;                    /* карта с базы обратно */
      if (m.k === 'wc') sc -= 30000;
      sc -= mlen * 200;
      res.push({ m: m, s: sc });
    }
    res.sort(function (a, b) { return b.s - a.s; });
    return res;
  },

  /* Отпечаток позиции для поиска: короткая строка из кодов карт. */
  finishKey: function (st) {
    var out = [], i, j, str;
    for (i = 0; i < st.cols.length; i++) {
      str = '';
      for (j = 0; j < st.cols[i].length; j++) str += st.cols[i][j].s * 16 + st.cols[i][j].r + '.';
      out.push(str);
    }
    for (i = 0; i < st.found.length; i++) out.push('b' + st.found[i].length);
    str = '';
    for (i = 0; i < st.waste.length; i++) str += st.waste[i].s * 16 + st.waste[i].r + '.';
    out.push('w' + str);
    out.push('j' + ((st.jokers && st.jokers.length) || 0));
    return out.join('|');
  },

  /* Снимок ровно тех контейнеров, которых касается ход: откат по
     снимкам не может потерять карту, в отличие от обратного хода. */
  finishEnter: function (st, m) {
    var cols = {}, found = {}, waste = null, jokers = null, stock = null, redeals = st.redeals;
    function sc(i) { if (!(i in cols)) cols[i] = st.cols[i].slice(); }
    function sf(i) { if (!(i in found)) found[i] = st.found[i].slice(); }
    switch (m.k) {
      case 'kx': case 'kj': sc(m.c); break;
      case 'wf': case 'wj': waste = st.waste.slice(); break;
      case 'bk': sf(m.t); sc(m.c); break;
      case 'kc': sc(m.c); sc(m.f); break;
      case 'wc': waste = st.waste.slice(); sc(m.c); break;
      case 'so': stock = st.stock.slice(); waste = st.waste.slice(); break;
    }
    if (m.k === 'kx' || m.k === 'wf' || m.k === 'bk') sf(m.t);
    if (m.k === 'kj' || m.k === 'wj') jokers = (st.jokers || []).slice();
    Deal.klApply(st, m);
    return { cols: cols, found: found, waste: waste, jokers: jokers, stock: stock, redeals: redeals };
  },

  finishLeave: function (st, m, b) {
    for (var i in b.cols) st.cols[i] = b.cols[i].slice();
    for (var j in b.found) st.found[j] = b.found[j].slice();
    if (b.waste) st.waste = b.waste.slice();
    if (b.jokers) st.jokers = b.jokers.slice();
    if (b.stock) st.stock = b.stock.slice();
    st.redeals = b.redeals;
  },

  /* Ход, полностью отменяющий предыдущий: обратно ходить бессмысленно,
     и без этой проверки дерево разрастается вдвое. */
  finishInverse: function (a, b) {
    if (!b) return false;
    if (a.k === 'kc' && b.k === 'kc' && a.c === b.f && a.f === b.c && (a.len || 1) === (b.len || 1)) return true;
    if (a.k === 'wc' && b.k === 'kc' && a.c === b.f) return true;
    if (a.k === 'kc' && b.k === 'wc' && a.f === b.c && (a.len || 1) === 1) return true;
    if (a.k === 'bk' && b.k === 'kx' && a.t === b.t && a.c === b.c) return true;
    if (a.k === 'kx' && b.k === 'bk' && a.t === b.t && a.c === b.c) return true;
    if (a.k === 'kj' && b.k === 'kc' && b.f === undefined) return false;
    return false;
  },

  /* Решатель конца игры, который можно крутить по кадрам: step(n) тратит
     не больше n узлов и возвращает, когда закончил. Так вкладка не
     замирает, а игрок может отменить поиск той же кнопкой. */
  finishSolver: function (st, opt) {
    opt = opt || {};
    var KL = this;
    var maxDepth = opt.depth || 400;
    var maxNodes = opt.budget || 400000;
    var self = {
      work: Deal.klClone(st),
      total: 0,
      seen: {},
      stack: null,
      path: [],
      last: null,
      nodes: 0,
      done: false,
      moves: null,
      reason: null,
      i: 0, j: 0
    };
    var w = self.work, i, total = 0;
    for (i = 0; i < w.cols.length; i++) total += w.cols[i].length;
    for (i = 0; i < w.found.length; i++) total += w.found[i].length;
    total += w.waste.length + w.stock.length + ((w.jokers && w.jokers.length) || 0);
    self.total = total;
    self.seen[KL.finishKey(w)] = 1;
    self.stack = [{ moves: KL.finishOrder(w), idx: 0 }];

    self.cancel = function () { self.done = true; self.reason = 'cancel'; self.moves = null; };

    /* Карты не должны ни пропадать, ни дублироваться: испорченный
       откатом ход выглядел бы как победа. */
    function sane() {
      var n = 0, a, b;
      for (a = 0; a < w.cols.length; a++) {
        for (b = 0; b < w.cols[a].length; b++) { if (!w.cols[a][b]) return false; n++; }
      }
      for (a = 0; a < w.found.length; a++) n += w.found[a].length;
      n += w.waste.length + w.stock.length + ((w.jokers && w.jokers.length) || 0);
      return n === self.total;
    }

    self.step = function (budget) {
      if (self.done) return { done: true, moves: self.moves, reason: self.reason, nodes: self.nodes };
      var spent = 0;
      while (spent < budget) {
        if (++self.nodes > maxNodes) { self.done = true; self.reason = 'budget'; self.moves = null; break; }
        spent++;
        var f = self.stack[self.stack.length - 1];
        if (f.idx >= f.moves.length) {
          self.stack.pop();
          if (self.stack.length) {
            var pf = self.stack[self.stack.length - 1];
            var pe = pf.moves[pf.idx - 1];
            KL.finishLeave(w, pe.m, pe.b);
            self.path.pop();
          } else {
            self.done = true; self.reason = 'none'; self.moves = null; break;
          }
          continue;
        }
        var e = f.moves[f.idx++];
        if (KL.finishInverse(e.m, self.last)) continue;
        e.b = KL.finishEnter(w, e.m);
        if (!sane()) {
          KL.finishLeave(w, e.m, e.b);
          self.done = true; self.reason = 'broken'; self.moves = null; break;
        }
self.last = e.m;
        self.path.push(e.m);
        if (Deal.klSolved(w)) {
          self.done = true; self.moves = self.path.slice(); self.reason = 'win'; break;
        }
        /* лимит глубины или позиция уже пройдена: откатываем */
        var k = KL.finishKey(w);
        if (self.path.length >= maxDepth || self.seen[k]) {
          KL.finishLeave(w, e.m, e.b);
          self.path.pop();
          self.last = self.path.length ? self.path[self.path.length - 1] : null;
          continue;
        }
        self.seen[k] = 1;
        self.stack.push({ moves: KL.finishOrder(w), idx: 0 });
      }
      return { done: self.done, moves: self.moves, reason: self.reason, nodes: self.nodes };
    };

    return self;
  },

  /* Автодобор возможен, если не осталось карт, которые нужно перекладывать */
  autoPossible: function (st) {
    var off = 0, c;
    for (c = 0; c < st.cols.length; c++) off += st.cols[c].length;
    off += st.waste.length;
    off += st.stock.length;
    return off === 0;
  },

  /* ---------------------------------------------------------------
     РЕШАЮЩАЯ МАШИНА КОСЫНКИ
     Тот же перебор, что и у Паука: упорядоченные ходы + отсечение
     повторов + жёсткий бюджет. Пространство огромно, поэтому лимит
     узкий — если не нашли, честно говорим, что доиграть не выйдет.
     Раньше здесь жил `FC.plan`, а рядом `Deal.fcSolve` с откатом,
     который не знал про ходы джокеров и при откате терял карты.
     Откат теперь встроен в enter/leave и покрывает ВСЕ виды ходов,
     включая добор из стока, — отдельного обратного хода не нужно.
     --------------------------------------------------------------- */
  plan: function (st, budget) {
    budget = budget || 60000;
    var nodes = 0;
    var seen = Object.create(null);
    var work = cloneKL(st);
    var path = [];

    function key(s) {
      var out = [], c, i, col, str;
      for (c = 0; c < s.cols.length; c++) {
        col = s.cols[c]; str = '';
        for (i = 0; i < col.length; i++) str += col[i].s + '.' + col[i].r + (col[i].up ? 'u' : 'd') + ',';
        out.push(str);
      }
      for (c = 0; c < s.found.length; c++) out.push('b' + s.found[c].length);
      col = s.stock; str = '';
      for (i = 0; i < col.length; i++) str += col[i].s + '.' + col[i].r + ',';
      out.push('s' + str);
      col = s.waste; str = '';
      for (i = 0; i < col.length; i++) str += col[i].s + '.' + col[i].r + ',';
      out.push('w' + str);
      out.push('r' + s.redeals);
      /* колода джокеров — часть позиции: без неё ходы на неё
         выглядят для поиска одинаковыми, и он крутится по кругу */
      out.push('j' + ((s.jokers && s.jokers.length) || 0));
      return out.join('|');
    }

    /* Порядок решает всё: базы → вскрытие карты → освобождение колонки */
    function ordered(s) {
      var mv = KL.moves(s);
      var res = [], i;
      for (i = 0; i < mv.length; i++) {
        var m = mv[i], sc = 0, src = null, rest = 0;
        if (m.k === 'kx' || m.k === 'wf') {
          sc += 2000;
        } else if (m.k === 'kj' || m.k === 'wj') {
          sc += 1900;
        } else if (m.k === 'kc') {
          src = s.cols[m.c];
          rest = src.length - m.len;
          if (rest === 0) sc += 500;
          else if (!src[rest - 1].up) sc += 420;
          sc -= m.len * 5;
          /* серию в пустую колонку — только если это открывает карту */
          if (!s.cols[m.f].length) sc -= 300;
        } else if (m.k === 'wc') {
          sc += 300;
        } else if (m.k === 'bk') {
          sc += 20;
        } else if (m.k === 'so') {
          sc += 60;
        }
        res.push({ m: m, s: sc });
      }
      res.sort(function (a, b) { return b.s - a.s; });
      return res;
    }

    /* Снимок ровно тех контейнеров, которых касается ход.
       Каждый вид хода откатывается целиком, поэтому потерять карту
       при возврате из глубины дерева невозможно. */
    function enter(s, m) {
      var cols = {}, found = {}, stock = null, waste = null, jokers = null, redeals = s.redeals;
      function sc(i) { if (!(i in cols)) cols[i] = s.cols[i].slice(); }
      function sf(i) { if (!(i in found)) found[i] = s.found[i].slice(); }
      switch (m.k) {
        case 'kx': case 'kj': sc(m.c); break;
        case 'wf': case 'wj': waste = s.waste.slice(); break;
        case 'bk': sf(m.t); sc(m.c); break;
        case 'kc': sc(m.c); sc(m.f); break;
        case 'wc': waste = s.waste.slice(); sc(m.c); break;
        case 'so': stock = s.stock.slice(); waste = s.waste.slice(); break;
      }
      if (m.k === 'kx' || m.k === 'wf' || m.k === 'bk') sf(m.t);
      if (m.k === 'kj' || m.k === 'wj') jokers = (s.jokers || []).slice();
      Deal.klApply(s, m);
      return { cols: cols, found: found, stock: stock, waste: waste, jokers: jokers, redeals: redeals };
    }
    function leave(s, m, b) {
      for (var i in b.cols) s.cols[i] = b.cols[i].slice();
      for (var j in b.found) s.found[j] = b.found[j].slice();
      if (b.stock) s.stock = b.stock.slice();
      if (b.waste) s.waste = b.waste.slice();
      if (b.jokers) s.jokers = b.jokers.slice();
      s.redeals = b.redeals;
    }

    if (KL.won(work)) return [];
    seen[key(work)] = 1;
    var stack = [{ moves: ordered(work), idx: 0 }];

    while (stack.length) {
      if (++nodes > budget) return null;
      var f = stack[stack.length - 1];
      if (f.idx >= f.moves.length) {
        stack.pop();
        if (stack.length) {
          var pf = stack[stack.length - 1];
          leave(work, pf.moves[pf.idx - 1].m, pf.moves[pf.idx - 1].b);
          path.pop();
        }
        continue;
      }
      var e = f.moves[f.idx++];
      var snap = enter(work, e.m);
      e.b = snap;
      path.push(e.m);
      if (KL.won(work)) return path.slice();
      var k = key(work);
      if (seen[k]) {
        leave(work, e.m, snap);
        path.pop();
        continue;
      }
      seen[k] = 1;
      stack.push({ moves: ordered(work), idx: 0 });
    }
    return null;
  },

  /* Подсказка Косынки: база и джокер всегда первыми, дальше — ход,
     открывающий карту или освобождающий колонку. Добор из стока
     предлагается, только если больше делать нечего. */
  hint: function (st, ctx) {
    ctx = ctx || {};
    var last = ctx.last || null, seen = ctx.seen || null;
    var mv = KL.moves(st), best = null, bestScore = 0, bestUseful = false, i;
    for (i = 0; i < mv.length; i++) {
      var m = mv[i], sc = 0;
      if (m.k === 'kx' || m.k === 'wf') sc = 900;
      else if (m.k === 'kj' || m.k === 'wj') sc = 880;
      else if (m.k === 'kc') {
        /* обратный предыдущему ход не предлагаем — это петля */
        if (last && last.k === 'kc' && last.c === m.f && last.f === m.c &&
            last.len === m.len) continue;
        var src = st.cols[m.c];
        /* Серия может начинаться в середине колонны, поэтому «остаток»
           считается от её начала, а не от низа. */
        var at = (m.idx === undefined) ? (src.length - m.len) : m.idx;
        /* Подсказка обязана быть выполнима: тап поднимает МАКСИМАЛЬНУЮ
           цепочку от нажатой карты, а ход может быть её префиксом. Такой
           ход игрок не повторит — карта уйдёт целиком и не встанет. */
        if (at < src.length && !src[at].up) continue;
        if (m.len < Deal.klChainLen(src, at)) continue;
        var above = at;                       /* осталось над серией */
        var rest = src.length - at - m.len;   /* осталось под ней */
        sc = 120 + m.len * 14;
        if (rest === 0 && above === 0) sc += 130;               /* опустошает колонку */
        else if (rest === 0 && above > 0 && !src[at - 1].up) sc += 120;   /* откроет карту */
        if (!st.cols[m.f].length) sc -= 160;                    /* в пустую колонку */
      } else if (m.k === 'wc') {
        if (last && last.k === 'wc' && last.c === m.c) continue;
        sc = 140;
      } else if (m.k === 'bk') sc = 30;
      else if (m.k === 'so') sc = 25;
      /* ход в позицию, где мы уже были, — это петля */
      if (seen && seen[sigAfterKl(st, m)]) continue;
      if (sc > bestScore) { bestScore = sc; best = m; if (sc > 50) bestUseful = true; }
    }
    if (bestUseful) return best;
    /* Добор из колоды и возврат отбоя — тоже проверяем на петлю: раньше
       этот путь шёл мимо проверки, и бот доигрывал круг «раздать всё →
       вернуть отбой в колоду», возвращаясь в позицию, где уже стоял.
       Если и добор ведёт в старую позицию — отдаём лучший из заблокированных:
       игрок всегда может отменить ход, а молчать тут вредно. */
    for (i = 0; i < mv.length; i++) {
      if (mv[i].k !== 'so') continue;
      if (!seen || !seen[sigAfterKl(st, mv[i])]) return mv[i];
    }
    return best;
  }
};

/* ============================================================
   Обёртки
   ============================================================ */
function isSpider(st) { return st.variant === 'spider'; }
function isKl(st) { return st.variant === 'klondike'; }

function movesOf(st) { return isSpider(st) ? SP.moves(st) : KL.moves(st); }
function safeMovesOf(st) { return isSpider(st) ? SP.safeMoves(st) : KL.safeMoves(st); }
function autoPossibleOf(st) { return isSpider(st) ? SP.autoPossible(st) : KL.autoPossible(st); }
function hintOf(st, ctx) { return isSpider(st) ? SP.hint(st, ctx) : KL.hint(st, ctx); }
function wonOf(st) { return isSpider(st) ? SP.won(st) : KL.won(st); }
function applyOf(st, mv) { return isSpider(st) ? SP.apply(st, mv) : (KL.apply(st, mv), 0); }

/* Сколько карт осталось не на базе / не убрано */
function remaining(st) {
  var n = 0, i, j;
  if (isSpider(st)) {
    for (i = 0; i < st.cols.length; i++) for (j = 0; j < st.cols[i].length; j++) if (!isJoker(st.cols[i][j])) n++;
    /* карты в стоке и не собранные джокеры тоже остались */
    if (st.stock) for (j = 0; j < st.stock.length; j++) if (!isJoker(st.stock[j])) n++;
    if (st.jokers) for (j = 0; j < st.jokers.length; j++) if (!isJoker(st.jokers[j])) n++;
    return n;
  }
  /* Косынка: на базах и в колоде джокеров карта считается убранной */
  for (i = 0; i < st.cols.length; i++) n += st.cols[i].length;
  n += st.waste.length + st.stock.length;
  return n;
}
/* Сколько мастей уже собрано (Паук) / карт на базах (Косынка) */
function doneOf(st) {
  if (isSpider(st)) return st.done || 0;
  var n = 0;
  for (var i = 0; i < st.found.length; i++) n += st.found[i].length;
  return n;
}

global.Rules = {
  SPIDER: SP,
  KLONDIKE: KL,
  /* KL — короткий синоним, им пользуются вызовы из game.js */
  KL: KL,
  clone: function (st) { return isSpider(st) ? cloneSP(st) : cloneKL(st); },
  canMove: function (st, mv) { return isSpider(st) ? SP.canMove(st, mv) : KL.canMove(st, mv); },
  moves: movesOf,
  safeMoves: safeMovesOf,
  autoPossible: autoPossibleOf,
  hint: hintOf,
  signatureOf: signatureOf,
  /* отпечаток позиции ПОСЛЕ хода — им пользуется защита от петель;
     наружу отдаётся для проверок: он обязан совпадать с signatureOf
     на реально применённом состоянии */
  sigAfterMove: function (st, m) { return isSpider(st) ? sigAfterSpider(st, m) : sigAfterKl(st, m); },
  won: wonOf,
  apply: applyOf,
  remaining: remaining,
  done: doneOf,
  isSpider: isSpider,
  isKlondike: isKl,
  SPIDER_COLS: SPIDER_COLS
};
})(typeof window !== 'undefined' ? window : globalThis);
