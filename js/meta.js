/* ============================================================
   AUREUM — метаслой: режимы, звания, коллекция, испытания, награды
   Слоя намеренно лёгкого: по данным анализа рынка тяжёлая
   прогрессия в пасьянах рейтинга не добавляет, а вредит.
   ============================================================ */
(function (global) {
'use strict';

/* ============================================================
   1. РЕЖИМЫ
   ============================================================ */
var MODES = {
  /* sub и tag — ключи i18n, а не готовые слова. Раньше здесь стояли
     русские строки вперемешку с английскими ('easier'/'medium'), которых
     в словаре нет, и подписи выходили латиницей на любом языке. */
  sp1: { key: 'sp1', mode: 'spider', variant: 1, name: 'modes.spider', sub: 'modes.one', tag: 'modes.oneTag',  desc: 'modes.spiderDesc', scene: 'aurora' },
  sp2: { key: 'sp2', mode: 'spider', variant: 2, name: 'modes.spider', sub: 'modes.two', tag: 'modes.twoTag', desc: 'modes.spiderDesc', scene: 'azure' },
  sp4: { key: 'sp4', mode: 'spider', variant: 4, name: 'modes.spider', sub: 'modes.four', tag: 'modes.fourTag', desc: 'modes.spiderDesc', scene: 'clouds' },
  /* AUREUM (внутри — klondike). Ключ 'kl' и вариант 'klondike' пришли на смену 'fc'/'freecell':
     тот режим был свободной ячейкой, а не Косынкой. Старые сохранения
     с variant 'freecell' десериализатор отвергает. */
  kl:  { key: 'kl',  mode: 'klondike', variant: 'std', name: 'modes.klondike', sub: 'modes.classic', tag: '', desc: 'modes.klondikeDesc', scene: 'goldnight' }
};
var SPIDER_MODES = ['sp1', 'sp2', 'sp4'];
var KL_MODES = ['kl'];
var ALL_MODES = ['sp1', 'sp2', 'sp4', 'kl'];

/* ============================================================
   2. ЗВАНИЯ
   ============================================================ */
var RANKS = [
  { id: 1, at: 0,     mark: 'I',    key: 'rank.1' },
  { id: 2, at: 5,     mark: 'II',   key: 'rank.2' },
  { id: 3, at: 15,    mark: 'III',  key: 'rank.3' },
  { id: 4, at: 35,    mark: 'IV',   key: 'rank.4' },
  { id: 5, at: 70,    mark: 'V',    key: 'rank.5' },
  { id: 6, at: 120,   mark: 'VI',   key: 'rank.6' },
  { id: 7, at: 200,   mark: 'VII',  key: 'rank.7' },
  { id: 8, at: 320,   mark: 'VIII', key: 'rank.8' },
  { id: 9, at: 480,   mark: 'IX',   key: 'rank.9' },
  { id: 10, at: 700,  mark: 'X',    key: 'rank.10' },
  { id: 11, at: 1000, mark: 'XI',   key: 'rank.11' },
  { id: 12, at: 1400, mark: 'XII',  key: 'rank.12' }
];

function rankOf(wins) {
  var cur = RANKS[0], nxt = null;
  for (var i = 0; i < RANKS.length; i++) {
    if (wins >= RANKS[i].at) { cur = RANKS[i]; nxt = RANKS[i + 1] || null; }
  }
  var from = cur.at;
  var to = nxt ? nxt.at : cur.at + 400;
  var pct = Math.max(0, Math.min(100, (wins - from) / Math.max(1, to - from) * 100));
  return {
    cur: cur, next: nxt, pct: pct,
    name: I18N.t(cur.key),
    nextName: nxt ? I18N.t(nxt.key) : null,
    left: nxt ? Math.max(0, nxt.at - wins) : 0
  };
}

/* ============================================================
   3. КОЛЛЕКЦИЯ КОЛОД
   Каждая тема открывается победами или звёздами — без валюты.
   ============================================================ */
var THEME_REQ = {
  aureum:    { wins: 0 },
  emerald:   { wins: 3 },
  azure:     { wins: 8 },
  amethyst:  { wins: 16 },
  copper:    { wins: 28 },
  moon:      { stars: 8 },
  sunset:    { stars: 20 },
  blackgold: { stars: 36 }
};

function themeUnlocked(id) {
  var req = THEME_REQ[id];
  if (!req) return false;
  var d = Save.get();
  if (d.unlocked[id]) return true;
  if (req.wins && d.wins >= req.wins) return true;
  if (req.stars && d.tourStars >= req.stars) return true;
  return false;
}
function themeReqText(id) {
  var req = THEME_REQ[id] || {};
  if (req.wins) return I18N.t('themes.wins') + ': ' + req.wins + ' (' + Math.min(req.wins, Save.get().wins) + ')';
  if (req.stars) return I18N.t('themes.stars') + ': ' + req.stars + ' (' + Math.min(req.stars, Save.get().tourStars) + ')';
  return '';
}
function themeUnlockedCount() {
  var n = 0;
  for (var i = 0; i < Art.THEMES.length; i++) if (themeUnlocked(Art.THEMES[i].id)) n++;
  return n;
}

/* ============================================================
   4. ИСПЫТАНИЕ — 30 уровней, 6 глав
   Лимит ходов жёсткий, «пар» даёт третью звезду.
   ============================================================ */
var CHAPTERS = [
  { id: 1, scene: 'aurora',    from: 1,  to: 5,  key: 'I' },
  { id: 2, scene: 'azure',     from: 6,  to: 10, key: 'II' },
  { id: 3, scene: 'clouds',    from: 11, to: 15, key: 'III' },
  { id: 4, scene: 'goldnight', from: 16, to: 20, key: 'IV' },
  { id: 5, scene: 'desert',    from: 21, to: 25, key: 'V' },
  { id: 6, scene: 'frost',     from: 26, to: 30, key: 'VI' }
];

/* [режим, лимит ходов] — пар считается как 0.78 от лимита.
   Лимит к концу списка только уменьшается, поэтому уровень 30 — самый
   строгий. Всего ровно 30 уровней: глава в ДОКУМЕНТАЦИЯ описывает 30. */
var TOUR = [
  ['sp1', 220], ['sp1', 195], ['sp1', 180], ['sp1', 170], ['sp1', 160],
  ['sp1', 160], ['sp2', 250], ['sp2', 225], ['sp2', 210], ['sp2', 200],
  ['sp2', 195], ['sp4', 320], ['sp4', 295], ['sp4', 280], ['sp4', 265],
  ['sp4', 260], ['kl', 260],  ['kl', 240],  ['kl', 220],  ['kl', 210],
  ['kl', 205],  ['sp2', 185], ['sp4', 250], ['kl', 200],  ['sp4', 230],
  ['kl', 190],  ['kl', 185],  ['sp2', 180], ['sp4', 220], ['kl', 180]
];

function tourLevel(n) {           /* n = 1..30 */
  var i = n - 1;
  var modeKey = TOUR[i][0], limit = TOUR[i][1];
  var par = Math.round(limit * 0.78);
  var ch = 1;
  for (var c = 0; c < CHAPTERS.length; c++) if (n >= CHAPTERS[c].from && n <= CHAPTERS[c].to) ch = CHAPTERS[c];
  return {
    id: n, modeKey: modeKey, limit: limit, par: par,
    chapter: ch, scene: ch.scene,
    cfg: modeCfg(modeKey)
  };
}
function modeCfg(key) {
  var m = MODES[key];
  return { mode: m.mode, variant: m.variant };
}
function starsFor(level, moves) {
  if (moves <= level.par) return 3;
  if (moves <= Math.round(level.limit * 0.9)) return 2;
  return 1;
}
function tourTotalStars() {
  var n = 0;
  for (var i = 1; i <= 30; i++) n += (Save.get().tour[i] || 0);
  return n;
}

/* ============================================================
   5. НАГРАДЫ
   ============================================================ */
var ACH = [
  { id: 'win1',   ic: 'trophy', goal: 1,    prog: function (d) { return d.wins; } },
  { id: 'win10',  ic: 'trophy', goal: 10,   prog: function (d) { return d.wins; } },
  { id: 'win50',  ic: 'trophy', goal: 50,   prog: function (d) { return d.wins; } },
  { id: 'win200', ic: 'crown',  goal: 200,  prog: function (d) { return d.wins; } },
  { id: 'win500', ic: 'crown',  goal: 500,  prog: function (d) { return d.wins; } },
  { id: 'streak5',  ic: 'flame', goal: 5,   prog: function (d) { return d.winStreak; } },
  { id: 'streak15', ic: 'flame', goal: 15,  prog: function (d) { return d.winStreak; } },
  { id: 'day3',   ic: 'calendar', goal: 3,   prog: function (d) { return d.bestDayStreak; } },
  { id: 'day7',   ic: 'calendar', goal: 7,   prog: function (d) { return d.bestDayStreak; } },
  { id: 'day30',  ic: 'calendar', goal: 30,  prog: function (d) { return d.bestDayStreak; } },
  { id: 'day100', ic: 'calendar', goal: 100, prog: function (d) { return d.dailyDone; } },
  { id: 'ch1', ic: 'map', goal: 5,  prog: function () { return chapterStars(1); } },
  { id: 'ch3', ic: 'map', goal: 15, prog: function () { return chapterStars(3); } },
  { id: 'ch6', ic: 'map', goal: 30, prog: function () { return chapterStars(6); } },
  { id: 'star9',  ic: 'star', goal: 9,  prog: function () { return Save.get().tourStars; } },
  { id: 'star27', ic: 'star', goal: 27, prog: function () { return Save.get().tourStars; } },
  { id: 'star60', ic: 'star', goal: 60, prog: function () { return Save.get().tourStars; } },
  { id: 'themes8', ic: 'hand', goal: 8, prog: function () { return themeUnlockedCount(); } },
  { id: 'perfect', ic: 'check', goal: 10, prog: function (d) { return d.perfectWins; } },
  { id: 'quick',   ic: 'spark', goal: 1, prog: function (d) { return d._quickWin || 0; } },
  { id: 'spiderall', ic: 'medal', goal: 3,  prog: function (d) { return SPIDER_MODES.filter(function (k) { return d.byMode[k] && d.byMode[k].wins > 0; }).length; } },
  { id: 'klall',     ic: 'medal', goal: 1,  prog: function (d) { return KL_MODES.filter(function (k) { return d.byMode[k] && d.byMode[k].wins > 0; }).length; } },
  { id: 'games100', ic: 'chart', goal: 100, prog: function (d) { return d.games; } },
  { id: 'moves5k',  ic: 'chart', goal: 5000, prog: function (d) { return d.moves; } }
];

function chapterStars(chId) {
  var ch = CHAPTERS[chId - 1], n = 0;
  if (!ch) return 0;
  for (var i = ch.from; i <= ch.to; i++) n += (Save.get().tour[i] || 0);
  return n;
}

/* Проверяем и выдаём всё заслуженное. Возвращает список новых наград. */
var achNew = [];
function checkAch(force) {
  var d = Save.get(), fresh = [];
  for (var i = 0; i < ACH.length; i++) {
    var a = ACH[i];
    var p = Math.max(0, Math.min(a.goal, a.prog(d) | 0));
    if ((d.ach[a.id] || 0) >= a.goal) continue;
    Save.achSet(a.id, p);
    if (p >= a.goal) fresh.push(a.id);
  }
  if (fresh.length && !force) {
    for (var k = 0; k < fresh.length; k++) { achNew.push(fresh[k]); }
  }
  return fresh;
}
function takeAchNew() { var a = achNew.slice(); achNew.length = 0; return a; }

/* ============================================================
   6. ИТОГ ПАРТИИ
   ============================================================ */
function onGameEnd(modeKey, res) {
  var d = Save.get();
  Save.finish(modeKey, res);
  if (res.win && res.time && res.time < 90) d._quickWin = 1;
  Save.flush();
  var newAch = checkAch();
  Save.flush();
  return { newAch: newAch, rank: rankOf(d.wins), rankBefore: res.rankBefore };
}

/* ============================================================
   7. ЕЖЕДНЕВНЫЙ РАСКЛАД
   Один и тот же расклад для всех игроков мира: сид = дата UTC.
   ============================================================ */
function dailyConfig(when) {
  var key = DayUtil.keyUTC(when || new Date());
  /* раз в 4 дня чередуем вариант — так расклад не приедается.
     Косынка стоит в цикле наравне с Пауком: FreeCell исчез, а четвёртый
     день иначе повторял бы первый. */
  var idx = DayUtil.idxUTC(when || new Date());
  var cycle = idx % 4;
  var modeKey = ['sp1', 'sp2', 'sp4', 'kl'][cycle];
  return {
    key: key, mode: modeKey,
    cfg: modeCfg(modeKey),
    seed: 'aureum-daily-' + key + '-' + modeKey,
    triesLeft: Save.dailyTriesLeft(key),
    done: !!Save.dailyRecord(key).done,
    label: I18N.t('daily.seed') + ' ' + DayUtil.human(key).slice(0, 4)
  };
}

/* ============================================================
   8. ВСПОМОГАТЕЛЬНОЕ
   ============================================================ */
function modeStats(key) {
  var d = Save.get();
  return d.byMode[key] || { games: 0, wins: 0, losses: 0, moves: 0, bestTime: 0 };
}
function modeWinRate(key) {
  var m = modeStats(key);
  return m.games ? Math.round(m.wins / m.games * 100) : 0;
}
function fmtTime(sec) {
  sec = Math.max(0, Math.round(sec || 0));
  var m = Math.floor(sec / 60), s = sec % 60;
  return m + ':' + (s < 10 ? '0' + s : s);
}

global.Meta = {
  MODES: MODES,
  SPIDER_MODES: SPIDER_MODES,
  KL_MODES: KL_MODES,
  ALL_MODES: ALL_MODES,
  RANKS: RANKS,
  CHAPTERS: CHAPTERS,
  ACH: ACH,
  rankOf: rankOf,
  themeUnlocked: themeUnlocked,
  themeUnlockedCount: themeUnlockedCount,
  themeReqText: themeReqText,
  tourLevel: tourLevel,
  tourTotalStars: tourTotalStars,
  starsFor: starsFor,
  chapterStars: chapterStars,
  checkAch: checkAch,
  takeAchNew: takeAchNew,
  onGameEnd: onGameEnd,
  dailyConfig: dailyConfig,
  modeStats: modeStats,
  modeWinRate: modeWinRate,
  fmtTime: fmtTime,
  modeCfg: modeCfg
};
})(window);