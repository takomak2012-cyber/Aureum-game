/* ============================================================
   AUREUM — сохранение игрока
   Локально в localStorage + облако Яндекса. При конфликте берём
   более свежую запись (updatedAt), поэтому облако не затирает
   более новый локальный прогресс.
   ============================================================ */
(function (global) {
'use strict';

var KEY = 'aureum.save.v1';
var CLOUD_KEY = 'save';

function now() { return Date.now(); }

function blank() {
  return {
    v: 1,
    updatedAt: 0,

    /* общая статистика */
    wins: 0, games: 0, losses: 0, moves: 0,
    hintsUsed: 0, undosUsed: 0, perfectWins: 0,
    playTime: 0,
    /* Лучшее время по Косынке. Ключ назывался bestTimeNormal — от
       старого режима FreeCell «обычный»; переименован, но старые
       значения всё равно подхватываются в migrate(). */
    bestTimeKl: 0,
    winStreak: 0, curWinStreak: 0,
    longRun: 0,

    /* ежедневный расклад */
    dayStreak: 0, bestDayStreak: 0, dailyDone: 0,
    daily: {},          /* ключ дня → {done:1, tries:n} */
    dailyLevel: 1,

    /* испытания */
    tour: {},           /* id → звёзды 0..3 */
    tourStars: 0,
    bonusStars: 0,      /* звёзды, полученные за просмотр рекламы */
    adBonusDate: '',    /* день, за который учтены рекламные звёзды */
    adBonusToday: 0,    /* сколько рекламных звёзд получено за день */

/* настройки. Раньше блока не было вовсе: значения по умолчанию
       создавались только внутри экрана настроек, поэтому до первого
       захода туда s.anim был undefined, а !undefined === true —
       анимации выключались у всех. */
    settings: {
      music: 50, sfx: 70, haptics: true,
      big: false, anim: true, glow: true, autocard: true,
      /* Косынка: добор из колоды (1 или 3) и число проходов отбоя
         через сток (0 = без лимита). */
      draw: 1, redeals: 3
    },

    /* коллекция */
  theme: 'aureum',
  back: 'aureum',
  unlocked: { aureum: 1 },
  unlockedBack: { aureum: 1, emperor: 1, frost: 1 },

    /* достижения */
    ach: {},

    /* по вариантам. 'fc' — бывшая свободная ячейка: статистику по ней
       больше не ведём, но старые записи не удаляем, чтобы не потерять
       общую историю побед игрока. */
    byMode: {
      /* ключ режима: 'sp1' | 'sp2' | 'sp4' | 'kl' */
      sp1: mk(), sp2: mk(), sp4: mk(), kl: mk()
    },

    /* текущая партия */
    game: null,
    seenHow: false,
    reviewAsked: false
  };
}

function mk() {
  return { games: 0, wins: 0, losses: 0, moves: 0, bestTime: 0, undos: 0, hints: 0 };
}

var data = null;
var dirty = false;
var saveTimer = null;

function read() {
  try {
    var raw = localStorage.getItem(KEY);
    if (!raw) return null;
    var o = JSON.parse(raw);
    if (!o || typeof o !== 'object') return null;
    return o;
  } catch (e) { return null; }
}

function write() {
  try {
    data.updatedAt = now();
    localStorage.setItem(KEY, JSON.stringify(data));
    dirty = false;
    /* Хук нужен площадке с облаком: после каждой локальной записи
       копия прогресса отправляется в хранилище Пикабу. */
    if (typeof Save === 'object' && Save && typeof Save.onWrite === 'function') {
      try { Save.onWrite(); } catch (e) {}
    }
    return true;
  } catch (e) { return false; }
}

function migrate(o) {
  var b = blank();
  for (var k in b) {
    if (!(k in o)) { o[k] = b[k]; continue; }
    if (b[k] && typeof b[k] === 'object' && !Array.isArray(b[k]) && b[k] !== null) {
      for (var j in b[k]) if (!(j in o[k])) o[k][j] = b[k][j];
    }
  }
  if (!o.byMode) o.byMode = b.byMode;
  /* переименование bestTimeNormal → bestTimeKl после смены FreeCell
     на Косынку: старое лучшее время остаётся рекордом, а не пропадает */
  if (o.bestTimeNormal) {
    if (!o.bestTimeKl || o.bestTimeNormal < o.bestTimeKl) o.bestTimeKl = o.bestTimeNormal;
    delete o.bestTimeNormal;
  }
  return o;
}

var Save = {
  load: function () {
    var o = read();
    data = migrate(o || blank());
    return data;
  },
  get: function () { if (!data) Save.load(); return data; },
  set: function (patch) {
    var d = Save.get();
    for (var k in patch) d[k] = patch[k];
    Save.mark();
    return d;
  },
  mark: function () {
    dirty = true;
    if (saveTimer) return;
    saveTimer = setTimeout(function () {
      saveTimer = null;
      if (dirty) write();
    }, 600);
  },
  flush: function () { if (saveTimer) { clearTimeout(saveTimer); saveTimer = null; } write(); },

  reset: function () {
    data = blank();
    write();
    return data;
  },

  /* ---------- текущая партия ---------- */
  setGame: function (g) {
    var d = Save.get();
    d.game = g;
    Save.mark();
  },
  getGame: function () { return Save.get().game; },
  clearGame: function () {
    var d = Save.get();
    d.game = null;
    Save.mark();
  },

  /* ---------- облако ---------- */
  export: function () {
    var d = Save.get();
    return { updatedAt: d.updatedAt, data: d };
  },
  mergeCloud: function (payload) {
    if (!payload) return false;
    var d = Save.get();
    /* updatedAt лежит рядом с данными, а не внутри них */
    var cloudData = payload.data || payload;
    if (!cloudData || typeof cloudData !== 'object') return false;
    var cu = payload.updatedAt || cloudData.updatedAt || 0;
    if (cu <= d.updatedAt) return false;          /* локальная свежее — не трогаем */
    /* принимаем облачную запись */
    for (var k in cloudData) {
      if (k === 'updatedAt') continue;
      d[k] = cloudData[k];
    }
    d.updatedAt = cu;
    write();
    return true;
  },

  /* ---------- итог партии ---------- */
  finish: function (modeKey, res) {
    var d = Save.get();
    var m = d.byMode[modeKey] || (d.byMode[modeKey] = mk());
    d.games++; m.games++;
    d.moves += res.moves || 0;
    m.moves += res.moves || 0;
    d.undosUsed += res.undos || 0; m.undos += res.undos || 0;
    d.hintsUsed += res.hints || 0; m.hints += res.hints || 0;

    if (res.win) {
      d.wins++; m.wins++;
      d.curWinStreak++;
      if (d.curWinStreak > d.winStreak) d.winStreak = d.curWinStreak;
      if (d.curWinStreak > d.longRun) d.longRun = d.curWinStreak;
      if (!res.undos && !res.hints) { d.perfectWins++; }
      var t = res.time || 0;
      if (!m.bestTime || t < m.bestTime) m.bestTime = t;
      /* быстрой Косынки больше нет — осталось одно время по Косынке */
      if (!d.bestTimeKl || t < d.bestTimeKl) d.bestTimeKl = t;
      d.playTime += t;
      if (res.stars) { d.tourStars += res.stars; }
    } else {
      d.losses++; m.losses++;
      d.curWinStreak = 0;
      d.playTime += res.time || 0;
    }
    Save.mark();
    return d;
  },

  /* ---------- ежедневный расклад ---------- */
  dailyKey: function () {
    try { return DayUtil.keyUTC(new Date()); } catch (e) { return 'x'; }
  },
  dailyRecord: function (key) {
    var d = Save.get();
    if (!d.daily[key]) d.daily[key] = { done: 0, tries: 0 };
    return d.daily[key];
  },
  dailyTriesLeft: function (key) {
    var r = Save.dailyRecord(key);
    return Math.max(0, 3 - (r.tries || 0));
  },
  dailyUseTry: function (key) {
    var d = Save.get();
    var r = Save.dailyRecord(key);
    r.tries = (r.tries || 0) + 1;
    /* серия обновляется только в день победы */
    Save.mark();
    return r;
  },
  dailyWin: function (key) {
    var d = Save.get();
    var r = Save.dailyRecord(key);
    if (!r.done) {
      r.done = 1;
      d.dailyDone++;
      d.dayStreak++;
      if (d.dayStreak > d.bestDayStreak) d.bestDayStreak = d.dayStreak;
    }
    Save.mark();
    return d;
  },
  /* серия обнуляется, если пропущен день */
  dailyStreakCheck: function () {
    var d = Save.get();
    var today = Save.dailyKey();
    if (!d._lastDay) { d._lastDay = today; Save.mark(); return; }
    if (d._lastDay === today) return;
    var prev = parseDay(d._lastDay), cur = parseDay(today);
    if (isFinite(prev) && isFinite(cur) && cur - prev > 1) d.dayStreak = 0;
    d._lastDay = today;
    Save.mark();
  },

  /* ---------- испытания ---------- */
  tourStar: function (id, stars) {
    var d = Save.get();
    var old = d.tour[id] || 0;
    if (stars <= old) return old;
    d.tour[id] = stars;
    d.tourStars += (stars - old);
    Save.mark();
    return stars;
  },
  /* Дополнительные звёзды за рекламу: начисляются поверх собранных
     и не меняют лучший результат уровня. */
  addBonusStars: function (n) {
    n = Math.max(0, n | 0);
    if (!n) return 0;
    var d = Save.get();
    d.bonusStars = (d.bonusStars | 0) + n;
    d.tourStars = (d.tourStars | 0) + n;
    Save.mark();
    return n;
  },
  /* Награда за рекламу в меню и после победы: не более 3 звёзд в сутки. */
  adBonusLimit: 3,
  adBonusLeft: function () {
    var d = Save.get();
    var k = Save.dailyKey();
    var used = d.adBonusDate === k ? (d.adBonusToday | 0) : 0;
    return Math.max(0, Save.adBonusLimit - used);
  },
  useAdBonus: function () {
    var d = Save.get();
    var k = Save.dailyKey();
    if (d.adBonusDate !== k) { d.adBonusDate = k; d.adBonusToday = 0; }
    d.adBonusToday = (d.adBonusToday | 0) + 1;
    Save.mark();
    return Math.max(0, Save.adBonusLimit - d.adBonusToday);
  },
  tourStarOf: function (id) { return Save.get().tour[id] || 0; },
  tourUnlocked: function (id) {
    var d = Save.get();
    var prev = d.tour[id - 1] || 0;
    return id === 1 || prev > 0;
  },
  tourSolvedCount: function () {
    var d = Save.get(), n = 0;
    for (var k in d.tour) if (d.tour[k] > 0) n++;
    return n;
  },

  /* ---------- коллекция ---------- */
  useTheme: function (id) { Save.set({ theme: id }); },
  useBack: function (id) { Save.set({ back: id }); },
  getBack: function () { return Save.get().back || 'aureum'; },
  unlockBack: function (id) {
    var d = Save.get();
    if (d.unlockedBack && d.unlockedBack[id]) return false;
    d.unlockedBack = d.unlockedBack || {};
    d.unlockedBack[id] = 1;
    Save.mark();
    return true;
  },
  unlock: function (id) {
    var d = Save.get();
    if (d.unlocked[id]) return false;
    d.unlocked[id] = 1;
    Save.mark();
    return true;
  },
  isUnlocked: function (id) { return !!Save.get().unlocked[id]; },

  /* ---------- достижения ---------- */
  achSet: function (id, progress) {
    var d = Save.get();
    d.ach[id] = Math.max(d.ach[id] || 0, progress || 1);
    Save.mark();
  },
  achHas: function (id) { return (Save.get().ach[id] || 0) > 0; },
  achCount: function () { return Object.keys(Save.get().ach).length; }
};

function parseDay(s) {
  var m = /^(\d{4})-(\d{2})-(\d{2})$/.exec(s || '');
  if (!m) return NaN;
  return Date.UTC(+m[1], +m[2] - 1, +m[3]) / 86400000;
}

global.Save = Save;
})(window);