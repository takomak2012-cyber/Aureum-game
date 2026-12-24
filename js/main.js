/* ============================================================
   AUREUM — старт
   Порядок: сохранение → язык → фон → игра → SDK → Game Ready.
   Игра сообщает о готовности, когда поле уже интерактивно.
   ============================================================ */
(function (global) {
'use strict';

/* Версия игры — единственный источник правды.
   Правило: после каждой пересборки +0.0.01 (1.01 → 1.02 → 1.03 …).
   Всё остальное (меню, настройки, событие SDK) читает UI.VERSION. */
var VERSION = '1.45';
var game = null;
var fx = null;
var loaderDone = false;

function $(s) { return document.querySelector(s); }

function setLoad(pct, textKey) {
  var f = $('#loader-fill'), n = $('#loader-num'), t = $('#loader-num');
  if (f) f.style.width = pct + '%';
  if (n) n.textContent = Math.round(pct) + '%';
  if (textKey && typeof I18N !== 'undefined') {
    var s = $('#loader-text');
    if (s) s.textContent = I18N.t(textKey);
  }
}

function finishLoading() {
  if (loaderDone) return;
  loaderDone = true;
  setLoad(100);
  var scr = $('#scr-loader');
  if (scr) {
    scr.style.transition = 'opacity .32s ease';
    scr.style.opacity = '0';
    setTimeout(function () { scr.classList.remove('on'); scr.style.opacity = ''; }, 340);
  }
  /* Платформа должна узнать о готовности, когда игра уже принимает ввод. */
  setTimeout(function () { YSDK.loadingReady(); }, 80);
  /* и только теперь показываем первый экран */
  setTimeout(showInitialScreen, 300);
}

/* Небольшая незавершённая партия показывается в меню кнопкой
   «Продолжить» — это и сохранение прогресса (п. 1.9), и отсутствие
   вторжения в игрока сразу после запуска.

   Раньше здесь стоял Save.clearGame() ПЕРЕД Save.getGame(), и кнопка
   «Продолжить» не появлялась НИКОГДА: getGame() всегда возвращал null,
   а партия, закрытая вкладкой, терялась безвозвратно. Сохранение
   теперь стирается только в понятных местах: победа, поражение,
   «Новая партия» и выход сдаться (game.dropSave). */
function showInitialScreen() {
  UI.hasSavedGame = false;
  try {
    var g = Save.getGame();
    UI.hasSavedGame = !!(g && g.s && g.s.cols &&
      (g.s.v === 'spider' || g.s.v === 'klondike'));
  } catch (e) {}
  UI.show('menu');
}

function boot() {
  /* 1. сохранение */
  try { Save.load(); } catch (e) {}

  /* 2. язык: сначала из сохранения, потом из SDK, потом браузера */
  var d = Save.get();
  var saved = (d.settings && d.settings.lang) || null;
  I18N.set(saved || I18N.detect());

  /* 3. фон */
  Art.BG.init();

  /* 4. звук */
  Sound.bindFocus();

  /* 5. поле */
  fx = Art.FX();
  game = new GameCtl();
  global.game = game;
  game.attach($('#board'), fx);

  /* 6. интерфейс */
  UI.VERSION = VERSION;
  UI.bind(game);
  applyVisuals();

  setLoad(30, 'loader.prep');

  /* 7. SDK */
  YSDK.init().then(function () {
    /* язык из окружения, если игрок ещё не выбрал */
    if (!saved) I18N.set(I18N.detect(YSDK.lang));
    try { if (d.settings) d.settings.lang = I18N.lang; } catch (e) {}
    Save.mark();
    applyVisuals();
    setLoad(70, 'loader.shine');
    /* если загрузка уже завершилась — обновляем экран под облако */
    if (loaderDone && UI.cur === 'menu') UI.renderMenu();
    /* SDK мог ответить позже загрузочного экрана: тогда сигнал готовности
       отправляем здесь. loadingReady() сам следит за тем, чтобы отправить
       ровно один раз. */
    YSDK.loadingReady();
  });

  setLoad(55, 'loader.aurora');

/* прогревочный расклад нужен только чтобы прогреть кэш спрайтов и
   показать непустое поле. noSave: true — он не должен ни сохраниться,
   ни отложенным game.save() затереть настоящую партию игрока. */
  game.newGame({ mode: 'klondike', variant: 'std', noSave: true, noAnim: true });
  game.pause();

  setTimeout(finishLoading, 520);

  /* прогрев кэша спрайтов — иначе первый ход «дёрнется» */
  setTimeout(function () { try { Art.warmCache(Save.get().theme, Save.get().back); } catch (e) {} }, 120);

  /* поддержка смены ориентации без перезагрузки (п. 1.14) */
  window.addEventListener('pageshow', function () { game.resize(); });
}

function applyVisuals() {
  var d = Save.get();
  var th = Art.themeById(d.theme);
  document.documentElement.style.setProperty('--accent', th.accent);
  document.documentElement.style.setProperty('--accent-2', th.accent2);
  Art.BG.setTint(th.glow);
  var s = d.settings || {};
  if (global.UI && UI.game) {
    UI.game.theme = d.theme;
    UI.game.back = d.back || 'aureum';
    UI.game.bigCards = !!s.big;
    UI.game.reducedMotion = !s.anim;
  }
  document.body.classList.toggle('no-glow', !s.glow);
}

/* Продолжить сохранённую партию по кнопке «Продолжить» */
function resumeSaved() {
  var g = Save.getGame();
  if (!g || !g.s) return false;
  try {
    /* Нечитаемое сохранение (например, от старой свободной ячейки)
       не должно висеть в меню вечно — стираем и начинаем заново. */
    if (!game.deserialize(g)) { Save.clearGame(); UI.hasSavedGame = false; return false; }
    UI.curMode = guessMode(g);
    UI.show('game');
    UI.updateHud();
    UI.toast(I18N.t('pause.title') + ' · ' + Meta.fmtTime(g.elapsed || 0));
    return true;
  } catch (e) { return false; }
}
function guessMode(g) {
  /* Сохранения от версии со свободной ячейкой (variant 'freecell',
     восемь колонок и четыре ячейки) к Косынке не подходят — их форма
     и набор ходов другие. Такое сохранение честно отбрасывается
     в resumeSaved(), и здесь до этого случая дело не доходит. */
  var v = g.s.v, suits = g.s.suits;
  if (v === 'klondike') return 'kl';
  if (suits === 1) return 'sp1';
  if (suits === 2) return 'sp2';
  return 'sp4';
}
global.AUREUM = { resume: resumeSaved };

/* Блокируем контекстное меню и «жесты браузера» — п. 1.6.1.8 / 1.10.2 */
document.addEventListener('contextmenu', function (e) {
  if (e.target && (e.target.id === 'board' || e.target.tagName === 'CANVAS')) e.preventDefault();
}, false);
document.addEventListener('dragstart', function (e) { e.preventDefault(); }, false);

/* Не даём браузеру «тянуть» страницу на мобильных */
document.addEventListener('touchmove', function (e) {
  var t = e.target;
  var scrollable = t && t.closest && t.closest('.sub-scroll, .pkb-doc-body, .pkb-modal');
  if (!scrollable) e.preventDefault();
}, { passive: false });

if (document.readyState === 'loading') {
  document.addEventListener('DOMContentLoaded', boot);
} else {
  boot();
}


})(window);