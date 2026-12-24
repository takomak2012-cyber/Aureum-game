/* ============================================================
   AUREUM — расклады и генераторы ходов
   Паук   : колода тасуется по-настоящему, на стол уходят 54 карты
            рубашкой вниз (открыт только верхний ряд), остальное — в сток.
Косынка: классика — 7 колонок (1,2,…,7), сток 33 карты и отбой,
             4 базы по мастям. Плюс девять пронумерованных джокеров —
             они тасуются вместе с обычными картами и раздаются как
             обычные: часть в колоннах, часть в стоке.
   В обоих режимах — 9 джокеров, см. ниже.
   ============================================================ */
(function (global) {
'use strict';

var SPIDER_COLS = 10;
var KL_COLS = 7;          /* колонок в Косынке */
var KL_FOUND = 4;         /* баз */
var KL_DEAL_REDEALS = 3;  /* сколько раз отбой возвращается в сток по умолчанию */

/* ============================================================
   ДЖОКЕРЫ — общая часть обоих режимов.
   Девять штук, пронумерованы 10..2, живут в общей шкале с картами
   (туз = 1 … король = 13). Джокер N — это «карта N любой масти»:
   он встаёт на любую карту и на любой джокер с номером N+1, и
   принимает на себя любую карту с номером N-1.
   Отдельная колода джокеров собирается по убыванию: первым
   кладётся десятый, на него девятый, и так до второго.
   ============================================================ */
var JOKER = -1;            /* масть джокера */
var JOKER_COUNT = 9;       /* сколько джокеров в игре: 10, 9, …, 2 — единицы нет */
var JOKER_FIRST = 10;      /* первым на колоду джокеров ложится этот */

function isJoker(c) { return !!c && c.s === JOKER; }
/* Колода джокеров: девять карт с номерами 10, 9, …, 2.
   Единицы нет: джокер означает карту своего номера, и первый ранг
   (туз) и так открывает базу — держать под него джокер незачем. */
function jokerDeck() {
  var d = [], r;
  for (r = JOKER_FIRST; r >= JOKER_FIRST - JOKER_COUNT + 1; r--) d.push({ r: r, s: JOKER });
  return d;
}

/* ---------- Создание карт ---------- */
function deck52() {
  var d = [];
  for (var s = 0; s < 4; s++) for (var r = 1; r <= 13; r++) d.push({ r: r, s: s });
  return d;
}
/* Две колоды — как в настоящем Пауке. Половина карт уходит в сток,
   и именно он делает случайную раздачу играбельной. */
function deck104() { var d = deck52(); return d.concat(deck52()); }

/* 1 масть — один костюм по 8 копий                (104)
   2 масти — два костюма по 4 копии                 (104)
   4 масти — четыре костюма по 2 копии              (104)
   Плюс в каждом режиме девять пронумерованных джокеров, итого 113. */
function spiderDeck(suitCount) {
  var d = [], k, c, r;
  if (suitCount === 1) {
    for (k = 0; k < 8; k++) for (r = 1; r <= 13; r++) d.push({ r: r, s: 0 });
  } else if (suitCount === 2) {
    /* Два костюма по четыре копии.
       Раньше здесь стоял цикл по двум значениям, который ничего не делал:
       карты всё равно клались с мастью k, и «2 масти» на деле оказывались
       четырьмя костюмами по две копии — то есть тем же, что и режим
       «4 масти», но с другой раскладкой. Игроку обещали две масти,
       а на поле были четыре. */
    for (c = 0; c < 2; c++) for (k = 0; k < 4; k++) for (r = 1; r <= 13; r++) d.push({ r: r, s: c });
  } else {
    d = deck104();
  }
  return d.concat(jokerDeck());
}

function distribute(cards, col) {
  var base = Math.floor(cards.length / col), rem = cards.length % col, out = [], p = 0;
  for (var i = 0; i < col; i++) {
    var k = base + (i < rem ? 1 : 0);
    out.push(cards.slice(p, p + k));
    p += k;
  }
  return out;
}

/* ============================================================
   ПАУК
   spiderSolved — ВЫИГРАННАЯ позиция. В раздаче она больше не
   участвует: её используют тесты и замеры как эталон доигрывания.
   ============================================================ */
function makeRun(suit) {
  var run = [];
  for (var r = 13; r >= 1; r--) run.push({ r: r, s: suit });
  return run;
}

function spiderSolved(suitCount) {
  var runs = [], i, s;
  /* Восемь рядов 13..1 — по числу мастей в двух колодах:
     1 масть 8 копий, 2 масти по 4, 4 масти по 2. */
  if (suitCount === 1) { for (i = 0; i < 8; i++) runs.push(makeRun(0)); }
  else if (suitCount === 2) { for (s = 0; s < 2; s++) for (i = 0; i < 4; i++) runs.push(makeRun(s)); }
  else { for (s = 0; s < 4; s++) for (i = 0; i < 2; i++) runs.push(makeRun(s)); }

  /* Каждая готовая масть занимает СВОЮ колонку — иначе её не собрать. */
  var cols = [], c, k;
  for (i = 0; i < runs.length; i++) cols.push(runs[i].slice());
  /* Девять джокеров в отдельной колонне, по убыванию номера: сверху
     десятый, снизу второй. Порядок как есть — разворачивать не надо,
     jokerReady ждёт именно 10, 9, …, 2 в массиве. */
  cols.push(jokerDeck().slice());
  while (cols.length < SPIDER_COLS) cols.push([]);

  for (c = 0; c < cols.length; c++) for (k = 0; k < cols[c].length; k++) cols[c][k].up = true;
  return {
    variant: 'spider', cols: cols, suits: suitCount, done: 0,
    stock: [], jokers: []
  };
}

/* Серия встаёт на вершину top ГОЛОВОЙ — той картой, за которую взяли,
   ровно как в Косынке. ДЖОКЕР — карта своего номера любой масти: ранг
   проверяется как обычно, а вот масть джокеру любая. */
function spiderRunOk(run, top) {
  if (!run.length) return false;
  var head = run[0];
  if (!top) return true;
  if (top.r !== head.r + 1) return false;
  if (isJoker(head) || isJoker(top)) return true;   /* масть джокера любая */
  return head.s === top.s;
}

/* Серия — цельная нисходящая цепочка на единицу. Масть обязательна
   для всех НАСТОЯЩИХ карт серии: джокер подставляется вместо одной
   карты любой масти, но не склеивает разные масти. */
function spiderRunValid(run) {
  if (!run.length) return false;
  for (var i = 0; i < run.length; i++) {
    var a = run[i], b = run[i + 1];
    if (!b) continue;
    if (b.r !== a.r - 1) return false;
  }
  var suit = -2;
  for (i = 0; i < run.length; i++) {
    if (isJoker(run[i])) continue;
    if (suit === -2) suit = run[i].s;
    else if (run[i].s !== suit) return false;
  }
  return true;
}

/* Настоящая раздача Паука, как в классике: колода вперемешку,
   на стол уходят 54 карты (6/6/6/6/5×6), остальное — в сток.
   Открыт ТОЛЬКО верхний ряд: последняя карта каждой колонки лежит
   лицом вверх, все прочие — рубашкой вниз (п. 5 задания).
   Строк сдачи — по одной карте в каждую из 10 колонн.

   Раньше расклад строился ОБРАТНЫМИ ходами из готового ряда. Это
   давало гарантированно решаемую позицию, но и делало её почти
   выигранной: после перемешивания целыми сериями `sweep` снимал
   6-8 готовых мастей, на столе оставалось 15-26 карт из 104, и
   партия кончалась за 1-2 хода. Перемешать эту методику нельзя
   в принципе: обратные ходы переносят только целые цепочки и никогда
   их не ломают — при 56, 800, 3000 и даже 12000 шагов готовая масть
   в хвосте колонны оставалась в 60/60 раздачах. */
function spiderDeal(suitCount, rng) {
  var deck = spiderDeck(suitCount).slice(), i, j, c, p;
  /* Фишер-Йейтс */
  for (i = deck.length - 1; i > 0; i--) {
    var k = Math.floor(rng.next() * (i + 1));
    var t = deck[i]; deck[i] = deck[k]; deck[k] = t;
  }
  /* первые четыре колонки по шесть карт, остальные по пять */
  var per = [6, 6, 6, 6, 5, 5, 5, 5, 5, 5];
  var cols = [];
  p = 0;
  for (c = 0; c < SPIDER_COLS; c++) {
    var col = [];
    for (j = 0; j < per[c] && p < deck.length; j++, p++) {
      /* рубашкой вниз всё, кроме верхней карты колонки */
      col.push({ r: deck[p].r, s: deck[p].s, up: (j === per[c] - 1) });
    }
    cols.push(col);
  }
  var stock = [];
  for (; p < deck.length; p++) stock.push({ r: deck[p].r, s: deck[p].s, up: false });
  /* 113 карт: 54 на столе и 59 в стоке — пять строк сдачи по десять */
  return {
    variant: 'spider', cols: cols, suits: suitCount,
    done: 0, stock: stock, jokers: []
  };
}

/* Насколько расклад «щедрый»: 0 — глухой, 100 — вольный. */
function spiderScore(st) {
  var free = 0, pairs = 0, i, j;
  for (i = 0; i < st.cols.length; i++) {
    var col = st.cols[i];
    if (!col.length) { free++; continue; }
    if (col.length === 1) free += 0.6;
    for (j = 1; j < col.length; j++) {
      var a = col[j - 1], b = col[j];
      if (a.up && b.up && a.s === b.s && a.r === b.r + 1) pairs++;
    }
  }
  return Math.max(0, Math.min(100, free * 12 + pairs * 5));
}

/* ============================================================
   КОСЫНКА
   Единый источник правды для правил, генератора ходов и
   подсветки. Раньше эти правила жили в трёх местах, и они разошлись:
   генератор разрешал джокеру любой цвет, а выбор серии при нажатии —
   нет. Теперь определение одно.
   ============================================================ */

/* ЦВЕТ МАСТИ. Порядок индексов: 0 черви, 1 бубны, 2 пики, 3 трефы.
   Красные — черви и бубны (0 и 1), чёрные — пики и трефы. */
function klIsRed(suit) { return suit === 0 || suit === 1; }

/* Чередуются ли цвета. ДЖОКЕР совместим с ЛЮБЫМ цветом:
   у него масти нет, и правило «масть не важна» из ТЗ это прямо
   разрешает. Раньше джокер имел s = -1, isRed(-1) === false,
   то есть считался чёрным: джокер 6 можно было положить только
   на красную 7 и принять только красную 5. */
function klColorDiffers(a, b) {
  if (a === JOKER || b === JOKER) return true;
  return klIsRed(a) !== klIsRed(b);
}

/* Нисходящая чередующаяся последовательность — то, что можно переносить.

   ДЖОКЕР — «КАРТА СВОЕГО НОМЕРА ЛЮБОЙ МАСТИ»: на джокера N ложится
   карта N-1 любой масти, а сам джокер N встаёт на карту N+1 любой масти.
   Никаких «недостающих» карт: номер джокера — его ранг в общей шкале,
   поэтому в серии он занимает своё место между настоящими картами.

   Цвет, как и раньше, сверяется ТОЛЬКО между соседними НАСТОЯЩИМИ
   картами: у джокера цвета нет, и он не склеивает соседей одного
   цвета. 7♦, джокер-6, 5♠ — законная серия, 7♦, джокер-6, 5♦ — нет. */
function klRunOk(run) {
  if (!run || !run.length) return false;
  var i, prev = null;
  for (i = 0; i < run.length; i++) {
    var card = run[i];
    if (i > 0) {
      var up = run[i - 1];
      if (card.r !== up.r - 1) return false;
      /* Цвет сверяем с ПРЕДЫДУЩЕЙ НАСТОЯЩЕЙ картой, а не с предыдущей
         позицией: джокер не должен «разрывать» чередование,
         7♦, джокер-6, 5♦ проходит не должно. */
      if (prev && !isJoker(card) && !klColorDiffers(card.s, prev.s)) return false;
    }
    if (!isJoker(card)) prev = card;
  }
  return true;
}

/* Длина серии, начинающейся в idx: сама карта и всё, что встаёт следом.
   Тот же закон, что klRunOk, только без срезов: ранг на единицу вниз и
   чередование цвета между НАСТОЯЩИМИ картами. Генератор ходов и слой
   ввода спрашивают её оба — если они посчитают по-разному, игрок
   поднимет стопку, которую положить некуда. */
function klChainLen(col, idx) {
  var n = 1, i;
  /* Ранг считается от предыдущей КАРТЫ (джокер занимает в ряду своё
     место), а цвет — от последней НАСТОЯЩЕЙ карты: джокер цвет не тасует,
     но и не склеивает соседей одного цвета. */
  var prevCard = col[idx];
  var prevReal = isJoker(col[idx]) ? null : col[idx];
  for (i = idx + 1; i < col.length; i++) {
    var card = col[i];
    if (card.r !== prevCard.r - 1) break;
    if (!isJoker(card) && prevReal && !klColorDiffers(card.s, prevReal.s)) break;
    prevCard = card;
    if (!isJoker(card)) prevReal = card;
    n++;
  }
  return n;
}
/* Встанет ли серия на вершину top (null — пустая колонка).
   Правило ВЗЯТОЙ КАРТЫ: на цель встаёт ПЕРВАЯ карта серии — та, за
   которую игрок ухватился, — а карты ниже неё уезжают вместе с ней.
   В колонке 8♥, 7♣ взять 8♥ и положить на 9♣ можно: 8 ложится на 9,
   а 7 уезжает следом.
   ДЖОКЕР — карта своего номера любой масти: джокер N встаёт только на
   карту N+1, и на него кладётся только карта N-1. Масть при этом не
   важна. Пустую колонку открывает король — или джокер. */
function klRunOnto(run, top) {
  if (!run || !run.length) return false;
  var head = run[0];
  if (!top) return head.r === 13 || isJoker(head);
  if (top.r !== head.r + 1) return false;
  return klColorDiffers(head.s, top.s);
}

/* ПРИЁМ НА БАЗУ (классическая Косынка).
   Базы НЕ закреплены за мастями: пустую базу открывает ЛЮБОЙ туз, и
   база после этого становится базой его масти. Дальше на неё идёт
   строго следующая по стартинству карта той же масти.
   Раньше база была прибита к масти (`st.found[card.s]`), и четыре базы
   можно было открыть только четырьмя тузами своей масти — при том что
   в классической Косынке туз кладут на любую свободную базу.

   klBaseAccepts — «встанет ли карта на базу b», klBaseFor — первая
   такая база (подсказка, автоигра, решатель берут любую подходящую). */
function klBaseAccepts(st, card, b) {
  if (isJoker(card)) return false;
  var f = st.found[b];
  if (!f) return false;
  if (!f.length) return card.r === 1;      /* пустую базу открывает любой туз */
  var t = f[f.length - 1];
  return t.s === card.s && t.r === card.r - 1;
}
function klBaseFor(st, card) {
  for (var b = 0; b < st.found.length; b++) if (klBaseAccepts(st, card, b)) return b;
  return -1;
}
/* Все базы, куда встанет карта: туз открывает любую из пустых. */
function klBasesFor(st, card) {
  var out = [];
  for (var b = 0; b < st.found.length; b++) if (klBaseAccepts(st, card, b)) out.push(b);
  return out;
}
/* Колода джокеров: первым ложится десятый, дальше 9, 8, …, 2 */
/* Какой джокер колода берёт следующим: 10, 9, …, 2. Ноль — колода
   собрана. Игрок должен видеть это на самом слоте, иначе отказ
   «не тот номер» выглядит как поломка. */
function klJokerNext(st) {
  var n = (st.jokers || []).length;
  return n >= JOKER_COUNT ? 0 : JOKER_FIRST - n;
}
function klJokerFor(st, card) {
  if (!isJoker(card)) return false;
  if (!st.jokers) st.jokers = [];
  /* собрана — не берём больше ничего. Без этой проверки формула
     «10 − сколько собрано» на девяти джокерах давала 1, и джокер-1,
     которого в игре нет, проскакивал в полную колоду. */
  if (st.jokers.length >= JOKER_COUNT) return false;
  return card.r === JOKER_FIRST - st.jokers.length;
}

function klNewState(opts) {
  opts = opts || {};
  return {
    variant: 'klondike',
    cols: emptyCols(KL_COLS),
    found: emptyCols(KL_FOUND),
    stock: [], waste: [],
    redeals: opts.redeals === undefined ? KL_DEAL_REDEALS : opts.redeals,
    jokers: []
  };
}
function emptyCols(n) { var a = [], i; for (i = 0; i < n; i++) a.push([]); return a; }

/* Полный набор легальных ходов Косынки.
   Виды:
     kx — вершина колонки → база          wf — отбой → база
     kj — джокер с верха колонки → колода джокеров   wj — то же из отбоя
     kc — серия колонки → колонка         wc — вершина отбоя → колонка
     bk — вершина базы → колонка
     so — добор из стока (n карт) или возврат отбоя в сток (n = 0) */
function klAllMoves(st, out) {
  out = out || [];
  out.length = 0;
  var i, c, j, t, k;
  var cols = st.cols, nCols = cols.length;

  /* 1) вершина колонки → база. Туз идёт на ЛЮБУЮ пустую базу, поэтому
        ходов может быть несколько: игрок сам выбирает, какой масти будет
        эта база. */
  for (c = 0; c < nCols; c++) {
    var col = cols[c];
    if (!col.length) continue;
    var top = col[col.length - 1];
    if (!top.up) continue;
    var bs = klBasesFor(st, top), bi;
    for (bi = 0; bi < bs.length; bi++) out.push({ k: 'kx', c: c, t: bs[bi] });
  }
  /* 2) отбой → база */
  var wTop = st.waste.length ? st.waste[st.waste.length - 1] : null;
  if (wTop) {
    var wbs = klBasesFor(st, wTop), wi;
    for (wi = 0; wi < wbs.length; wi++) out.push({ k: 'wf', t: wbs[wi] });
  }
  /* 3) джокер на колоду джокеров. Порядок один на всех:
        десятый, девятый, …, второй. */
  if (wTop && klJokerFor(st, wTop)) out.push({ k: 'wj' });
  for (c = 0; c < nCols; c++) {
    var colJ = cols[c];
    if (!colJ.length) continue;
    var tj = colJ[colJ.length - 1];
    if (tj.up && klJokerFor(st, tj)) out.push({ k: 'kj', c: c });
  }
  /* 4) вершина базы → колонка. Возврат карты с базы нужен, чтобы
        освободить место для другой масти и не потерять партию из-за
        одного неудачного хода. */
  for (t = 0; t < st.found.length; t++) {
    var fd = st.found[t];
    if (!fd.length) continue;
    var top = fd[fd.length - 1];
    for (c = 0; c < nCols; c++) {
      if (cols[c].length && cols[c][cols[c].length - 1].up && klRunOnto([top], cols[c][cols[c].length - 1])) {
        out.push({ k: 'bk', t: t, c: c });
      }
    }
  }
  /* 5) серия колонки → колонка. Серия берётся с ЛЮБОЙ открытой карты и
        имеет ЛЮБУЮ длину — в том числе такую, которая не доходит до низа
        колонны: в колонне 8♠, джокер-7, 6♣ унести можно и пару
        8♠+джокер-7, оставив 6♣ на месте. Раньше генератор выдавал
        только хвосты, и поднимать было нечего: часть столба с джокером
        не переносилась вовсе. */
  for (c = 0; c < nCols; c++) {
    var col2 = cols[c];
    if (!col2.length) continue;
    var firstUp = 0;
    while (firstUp < col2.length && !col2[firstUp].up) firstUp++;
    if (firstUp >= col2.length) continue;
    for (j = firstUp; j < col2.length; j++) {
      var maxLen = klChainLen(col2, j);
      for (var len = 1; len <= maxLen; len++) {
        var run = col2.slice(j, j + len);
        for (k = 0; k < nCols; k++) {
          if (k === c) continue;
          var tgt = cols[k];
          var tt = tgt.length ? tgt[tgt.length - 1] : null;
          if (tt && !tt.up) continue;
          if (klRunOnto(run, tt)) out.push({ k: 'kc', c: c, f: k, idx: j, len: len });
        }
      }
    }
  }
  /* 6) вершина отбоя → колонка. Из отбоя доступна только одна карта. */
  if (wTop) {
    for (c = 0; c < nCols; c++) {
      var tg = cols[c];
      var tt2 = tg.length ? tg[tg.length - 1] : null;
      if (tt2 && !tt2.up) continue;
      if (klRunOnto([wTop], tt2)) out.push({ k: 'wc', c: c });
    }
  }
  /* 7) сток: добор или возврат отбоя.
        redeals — остаток проходов; -1 означает «без лимита»,
        поэтому проверка именно на ноль, а не на положительное число. */
  if (st.stock.length) out.push({ k: 'so', n: st.draw || 1 });
  else if (st.waste.length && st.redeals !== 0) out.push({ k: 'so', n: 0 });

  return out;
}

function flipTop(col) {
  if (col && col.length && !col[col.length - 1].up) col[col.length - 1].up = true;
}

function klApply(st, m) {
  var i, tmp;
  switch (m.k) {
    case 'kx':
      st.found[m.t].push(st.cols[m.c].pop());
      flipTop(st.cols[m.c]);
      break;
    case 'wf':
      st.found[m.t].push(st.waste.pop());
      break;
    case 'kj':
      if (!st.jokers) st.jokers = [];
      st.jokers.push(st.cols[m.c].pop());
      flipTop(st.cols[m.c]);
      break;
    case 'wj':
      if (!st.jokers) st.jokers = [];
      st.jokers.push(st.waste.pop());
      break;
    case 'bk':
      st.cols[m.c].push(st.found[m.t].pop());
      break;
    case 'kc':
      /* Серия может начинаться в середине колонны: карты снизу остаются.
         splice отдаёт карты в исходном порядке, поэтому ложим их как есть. */
      var at = (m.idx === undefined) ? (st.cols[m.c].length - m.len) : m.idx;
      tmp = st.cols[m.c].splice(at, m.len);
      for (i = 0; i < tmp.length; i++) st.cols[m.f].push(tmp[i]);
      flipTop(st.cols[m.c]);
      break;
    case 'wc':
      st.cols[m.c].push(st.waste.pop());
      break;
    case 'so':
      if (m.n > 0) {
        /* Карты берутся ПАЧКОЙ, иначе добор по три переворачивал бы их
           порядок: верх отбоя оказался бы самой нижней картой колоды,
           а должен быть верхней. */
        var n = Math.min(m.n, st.stock.length);
        var batch = st.stock.splice(st.stock.length - n, n);
        for (i = 0; i < batch.length; i++) { batch[i].up = true; st.waste.push(batch[i]); }
      } else {
        /* возврат отбоя в сток: карты ложатся рубашкой вниз */
        var w = st.waste;
        for (i = w.length - 1; i >= 0; i--) { w[i].up = false; st.stock.push(w[i]); }
        st.waste = [];
        st.redeals--;
      }
      break;
  }
}

/* Сколько карт уходит на базы и на колоду джокеров без единого
   «неправильного» хода — по этому числу расклад считается щедрым. */
function klFreeOut(st) {
  if (!st.jokers) st.jokers = [];
  var n = 0, changed = true, guard = 0;
  while (changed && guard++ < 200) {
    changed = false;
    for (var c = 0; c < st.cols.length; c++) {
      var col = st.cols[c];
      if (!col.length) continue;
      var top = col[col.length - 1];
      if (!top.up) continue;
      if (klJokerFor(st, top)) { st.jokers.push(col.pop()); flipTop(col); n++; changed = true; continue; }
      var b = klBaseFor(st, top);
      if (b >= 0) { st.found[b].push(col.pop()); flipTop(col); n++; changed = true; }
    }
    var w = st.waste;
    if (w.length) {
      var wt = w[w.length - 1];
      if (klJokerFor(st, wt)) { st.jokers.push(w.pop()); n++; changed = true; }
      else {
        var wb = klBaseFor(st, wt);
        if (wb >= 0) { st.found[wb].push(w.pop()); n++; changed = true; }
      }
    }
  }
  return n;
}
function klEase(st) {
  var probe = klClone(st);
  return Math.min(100, klFreeOut(probe) * 10);
}
function klClone(st) {
  function cc(a) { return a.map(function (c) { return c.slice(); }); }
  return {
    variant: 'klondike', cols: cc(st.cols), found: cc(st.found),
    stock: st.stock.slice(), waste: st.waste.slice(),
    redeals: st.redeals, draw: st.draw, jokers: (st.jokers || []).slice()
  };
}

/* Классическая раскладка Косынки: 61 карта — 52 обычных и 9 джокеров.
   28 карт уходят в колонки (1,2,…,7), остальные 33 — в сток рубашкой
   вниз; открыта только верхняя карта каждой колонны.

   ДЖОКЕРЫ ТАСУЮТСЯ ВМЕСТЕ С ОБЫЧНЫМИ КАРТАМИ. Раньше они
   разкладывались отдельной тасовкой и клались ОТКРЫТЫМИ поверх колонн по
   кругу — и потому всегда висели в хвосте стопок, никогда не
   перемешиваясь с остальными картами. Теперь джокер приходит таким же
   случайным ходом, как и любая карта: часть лежит в колоннах (и открыта
   только тогда, когда попала в верхний ряд), часть — в стоке. Разница в
   том, что игрок видит их не сразу, — зато колода действительно
   перемешана.

   Способность взять партию НЕ обещается: решателя для Косынки с
   джокерами в проекте нет, а «Испытание» раньше обещало гарантию и
   выдавало разложенный по мастям набор из двух ходов (п. 12). */
function klDeal(rng, opts) {
  opts = opts || {};
  var deck = rng.shuffle(deck52().concat(jokerDeck()));
  var st = klNewState(opts);
  st.draw = opts.draw || 1;

  var p = 0, c, i;
  for (c = 0; c < KL_COLS; c++) {
    for (i = 0; i <= c; i++) {
      var card = deck[p++];
      /* рубашкой вниз всё, кроме верхней карты колонки */
      card.up = (i === c);
      st.cols[c].push(card);
    }
  }
  for (; p < deck.length; p++) {
    var s2 = deck[p];
    s2.up = false;
    st.stock.push(s2);
  }
  return st;
}

global.Deal = {
  spider: spiderDeal,
  spiderDeck: spiderDeck,
  spiderScore: spiderScore,
  spiderSolved: spiderSolved,
  spiderRunOk: spiderRunOk,
  spiderRunValid: spiderRunValid,
  kl: klDeal,
  klNewState: klNewState,
  klAllMoves: klAllMoves,
  klApply: klApply,
  klBaseFor: klBaseFor,
  klBaseAccepts: klBaseAccepts,
  klBasesFor: klBasesFor,
  klChainLen: klChainLen,
  klJokerFor: klJokerFor,
  klJokerNext: klJokerNext,
  klRunOk: klRunOk,
  klRunOnto: klRunOnto,
  klIsRed: klIsRed,
  klColorDiffers: klColorDiffers,
  klEase: klEase,
  klFreeOut: klFreeOut,
  klClone: klClone,
  klSolved: function (st) {
    for (var i = 0; i < KL_FOUND; i++) if (st.found[i].length < 13) return false;
    return !!(st.jokers && st.jokers.length >= JOKER_COUNT);
  },
  isJoker: isJoker,
  jokerDeck: jokerDeck,
  flipTop: flipTop,
  JOKER: JOKER,
  JOKER_COUNT: JOKER_COUNT,
  JOKER_FIRST: JOKER_FIRST,
  KL_DEAL_REDEALS: KL_DEAL_REDEALS,
  deck52: deck52,
  distribute: distribute,
  SPIDER_COLS: SPIDER_COLS,
  KL_COLS: KL_COLS,
  KL_FOUND: KL_FOUND
};
})(typeof window !== 'undefined' ? window : globalThis);
