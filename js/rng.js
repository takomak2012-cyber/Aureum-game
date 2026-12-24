/* ============================================================
   AUREUM — детерминированный ГПСЧ и колода
   Один и тот же сид обязан давать один и тот же расклад на всех
   устройствах: это база «Золотого расклада» (дневной расклад).
   ============================================================ */
(function (global) {
'use strict';

/* xmur3 — превращает строку в 32-битное зерно */
function xmur3(str) {
  var h = 1779033703 ^ str.length;
  for (var i = 0; i < str.length; i++) {
    h = Math.imul(h ^ str.charCodeAt(i), 3432918353);
    h = (h << 13) | (h >>> 19);
  }
  return function () {
    h = Math.imul(h ^ (h >>> 16), 2246822507);
    h = Math.imul(h ^ (h >>> 13), 3266489909);
    h ^= h >>> 16;
    return h >>> 0;
  };
}

/* mulberry32 — быстрый, качественный для игровых задач */
function mulberry32(a) {
  return function () {
    a |= 0; a = (a + 0x6D2B79F5) | 0;
    var t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

function RNG(seed) {
  var s = seed;
  if (typeof seed === 'string') s = xmur3(seed)();
  var f = mulberry32(s >>> 0);
  return {
    seed: s >>> 0,
    next: f,
    /* целое в [0, n) */
    int: function (n) { return Math.floor(f() * n); },
    /* плавающее в [a, b) */
    range: function (a, b) { return a + f() * (b - a); },
    pick: function (arr) { return arr[Math.floor(f() * arr.length)]; },
    shuffle: function (arr) {
      for (var i = arr.length - 1; i > 0; i--) {
        var j = Math.floor(f() * (i + 1));
        var t = arr[i]; arr[i] = arr[j]; arr[j] = t;
      }
      return arr;
    }
  };
}

/* Дата по UTC в компактном виде — ключ дневного расклада */
function dayKeyUTC(d) {
  d = d || new Date();
  var y = d.getUTCFullYear(), m = d.getUTCMonth() + 1, dd = d.getUTCDate();
  return y + '-' + (m < 10 ? '0' + m : m) + '-' + (dd < 10 ? '0' + dd : dd);
}
function dayIndexUTC(d) {
  d = d || new Date();
  return Math.floor(Date.UTC(d.getUTCFullYear(), d.getUTCMonth(), d.getUTCDate()) / 86400000);
}
/* локальная дата (игрок видит «свой» день) */
function dayKeyLocal(d) {
  d = d || new Date();
  var m = d.getMonth() + 1, dd = d.getDate();
  return d.getFullYear() + '-' + (m < 10 ? '0' + m : m) + '-' + (dd < 10 ? '0' + dd : dd);
}

/* Небольшой 32-битный хеш строки — для кодов раскладов */
function hashStr(s) {
  return xmur3(String(s))();
}
function base36(n) {
  return (n >>> 0).toString(36).toUpperCase();
}
function humanSeed(s) {
  var v = (typeof s === 'number' ? s : hashStr(s)) >>> 0;
  return base36(v).slice(0, 6);
}

global.RNG = RNG;
global.DayUtil = {
  keyUTC: dayKeyUTC,
  idxUTC: dayIndexUTC,
  keyLocal: dayKeyLocal,
  hash: hashStr,
  b36: base36,
  human: humanSeed
};
})(window);