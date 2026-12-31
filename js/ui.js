/* ============================================================
   AUREUM — интерфейс: экраны, HUD, модальные окна
   Меню и настройки — DOM (чёткий текст, перевод, доступность),
   игровое поле — canvas.
   ============================================================ */
(function (global) {
'use strict';

var $ = function (s, r) { return (r || document).querySelector(s); };
var $$ = function (s, r) { return Array.prototype.slice.call((r || document).querySelectorAll(s)); };

/* ============================================================
   ИКОНКИ (inline SVG как mask)
   ============================================================ */
var ICONS = {
  play: 'M8 5v14l11-7z',
  back: 'M15 5l-7 7 7 7',
  home: 'M4 11l8-7 8 7v8a1 1 0 0 1-1 1h-4v-6H9v6H5a1 1 0 0 1-1-1z',
  retry: 'M20 12a8 8 0 1 1-2.6-5.9M20 4v5h-5',
  pause: 'M9 5v14M15 5v14',
  undo: 'M9 14H5V8M5 14a7 7 0 1 1 2 5',
  bulb: 'M9 18h6M10 21h4M12 3a6 6 0 0 0-3 11v2h6v-2a6 6 0 0 0-3-11z',
  spark: 'M12 3l1.8 5.2L19 10l-5.2 1.8L12 17l-1.8-5.2L5 10l5.2-1.8z',
  map: 'M9 4L3 6v14l6-2 6 2 6-2V4l-6 2zM9 4v14M15 6v14',
  hand: 'M8 12V5a1.2 1.2 0 0 1 2.4 0v6M10.4 11V4a1.2 1.2 0 0 1 2.4 0v7M12.8 11V6a1.2 1.2 0 0 1 2.4 0v9M15.2 12l1.6-1.6a1.2 1.2 0 0 1 1.7 1.7l-3.4 4.2A5 5 0 0 1 11.6 18H10a5 5 0 0 1-4.6-3l-1.7-3.4a1.2 1.2 0 0 1 2-1.3L7 12z',
  trophy: 'M7 4h10v4a5 5 0 0 1-10 0zM7 6H4v1a3 3 0 0 0 3 3M17 6h3v1a3 3 0 0 1-3 3M10 13h4v4h-4zM8 20h8',
  crown: 'M4 8l3 8h10l3-8-5 3-3-5-3 5zM6 19h12',
  chart: 'M4 20V4M4 20h16M8 16v-4M12 16V8M16 16v-6',
  medal: 'M12 3a5 5 0 1 1 0 10 5 5 0 0 1 0-10zM8 12l-3 8 7-3 7 3-3-8',
  gear: 'M12 9a3 3 0 1 1 0 6 3 3 0 0 1 0-6zM12 2v3M12 19v3M4.2 4.2l2.1 2.1M17.7 17.7l2.1 2.1M2 12h3M19 12h3M4.2 19.8l2.1-2.1M17.7 6.3l2.1-2.1',
  music: 'M9 18V6l10-2v12M9 18a2.5 2.5 0 1 1-5 0 2.5 2.5 0 0 1 5 0zM19 16a2.5 2.5 0 1 1-5 0 2.5 2.5 0 0 1 5 0z',
  sound: 'M4 9v6h4l5 4V5L8 9zM16 9a4 4 0 0 1 0 6M18.5 6.5a8 8 0 0 1 0 11',
  eye: 'M2 12s4-6 10-6 10 6 10 6-4 6-10 6-10-6-10-6zM12 9a3 3 0 1 1 0 6 3 3 0 0 1 0-6z',
  globe: 'M12 3a9 9 0 1 1 0 18 9 9 0 0 1 0-18zM3 12h18M12 3c2.5 2.5 3.5 5.5 3.5 9s-1 6.5-3.5 9c-2.5-2.5-3.5-5.5-3.5-9S9.5 5.5 12 3z',
  trash: 'M5 7h14M10 7V5h4v2M7 7l1 13h8l1-13M11 11v6M13 11v6',
  calendar: 'M4 6h16v15H4zM4 10h16M8 3v4M16 3v4',
  flame: 'M12 3c3 4 5 5.5 5 9a5 5 0 0 1-10 0c0-2 1-3.5 2.5-5 .3 1.5 1.2 2.2 2 2.2 1 0 1.5-.8 1.3-2.2A7 7 0 0 0 12 3z',
  star: 'M12 3l2.6 5.6 6 .8-4.4 4.2 1.1 6L12 16.8 6.7 19.6l1.1-6L3.4 9.4l6-.8z',
  check: 'M5 13l4 4L19 7',
  info: 'M12 3a9 9 0 1 1 0 18 9 9 0 0 1 0-18zM9.4 9.2a2.6 2.6 0 1 1 3.6 2.4c-.6.4-1 .9-1 1.7v.5M12 16.8h.01'
};

function paintIcons(root) {
  var els = $$('.mi[data-ic]', root || document);
  for (var i = 0; i < els.length; i++) {
    var n = els[i].getAttribute('data-ic');
    var d = ICONS[n] || ICONS.star;
    var svg = '<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 24 24" fill="none" stroke="black" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="' + d + '"/></svg>';
    var url = 'url("data:image/svg+xml,' + encodeURIComponent(svg) + '")';
    els[i].style.webkitMaskImage = url;
    els[i].style.maskImage = url;
  }
}

/* ============================================================
   UI
   ============================================================ */
var UI = {
  cur: 'loader',
  game: null,
  curMode: 'sp4',
  curTour: null,
  daily: null,
  recTab: 'wins',
  recCache: {},
  confirmCb: null,
  /* выбранная, но ещё не применённая тема оформления стола */
  previewThemeId: null
};

/* ---------- навигация ---------- */
/* Ниже этой ширины карта на телефоне нечитаема — показываем поворот */
var READABLE_CARD = 44;

var SCREENS = {
  loader: '#scr-loader', menu: '#scr-menu', modes: '#scr-modes', game: '#scr-game',
  tour: '#scr-tour', themes: '#scr-themes', ach: '#scr-ach',
  stats: '#scr-stats', records: '#scr-records', settings: '#scr-settings'
};

UI.show = function (name) {
  var prev = UI.cur;
  for (var k in SCREENS) {
    var el = $(SCREENS[k]);
    if (el) el.classList.toggle('on', k === name);
  }
  UI.cur = name;

  /* геометрия поля меняется при показе экрана игры */
  if (name === 'game') {
    $('#board').classList.add('on');
    setTimeout(function () { if (UI.game) UI.game.resize(); }, 30);
  } else {
    $('#board').classList.remove('on');
  }

  /* GameplayAPI: геймплей только во время партии (п. 1.19.3) */
  if (name === 'game') {
    if (UI.game) UI.game.start();
    YSDK.gameplayStart();
  } else {
    if (UI.game) UI.game.pause();
    YSDK.gameplayStop();
  }

  if (name === 'menu') UI.renderMenu();
  if (name === 'modes') UI.renderModes();
  if (name === 'tour') UI.renderTour();
  if (name === 'themes') UI.renderThemes();
  if (name === 'ach') UI.renderAch();
  if (name === 'stats') UI.renderStats();
  if (name === 'records') UI.renderRecords();
  if (name === 'settings') UI.renderSettings();

  try { window.scrollTo(0, 0); } catch (e) {}
  return name;
};

UI.onPlatformPause = function () {
  if (UI.cur === 'game' && UI.game && UI.game.running) {
    UI.game.pause();
    UI.show('game');
    openModal('#ovl-pause');
  }
};
/* Возврат из системной паузы или из рекламы платформы.
   Партия должна продолжиться сама: раньше после game_api_resume
   останавливались и звук, и таймер, и поле не принимало ввод —
   возвращаться приходилось вручную. */
UI.onPlatformResume = function () {
  if (UI.cur !== 'game' || !UI.game) return;
  UI.closeAllModals();
  if (!UI.game.finished) {
    YSDK.gameplayStart();
    UI.game.start();
  }
  UI.updateHud();
};
UI.onCloudLoaded = function () {
  if (UI.cur === 'menu') UI.renderMenu();
  if (UI.cur === 'records') UI.renderRecords();
};
UI.onResize = function () { if (UI.game) UI.game.resize(); };

/* ---------- модальные окна ---------- */
function openModal(sel) { $(sel).classList.add('on'); }
function closeModal(sel) { $(sel).classList.remove('on'); }
UI.closeAllModals = function () {
  $$('.ovl.on').forEach(function (e) { e.classList.remove('on'); });
  /* Окно правил могло закрыться вместе со всеми: партия осталась бы
     висеть на паузе навсегда. */
  UI.howWasRunning = false;
};
/* Универсальное окно вопроса. Подписи кнопок можно задать своими —
   для автозавершения «Да/Нет» звучат невнятно, а «Собрать всё» /
   «Не сейчас» говорят прямо, о чём речь. */
UI.confirm = function (title, text, cb, yesText, noText) {
  $('#cf-title').textContent = title;
  $('#cf-text').textContent = text;
  UI.confirmCb = cb;
  var y = $('#cf-yes'), n = $('#cf-no');
  if (yesText) { y.textContent = yesText; y.removeAttribute('data-i18n'); }
  if (noText) { n.textContent = noText; n.removeAttribute('data-i18n'); }
  openModal('#ovl-confirm');
};

/* Возвращает окну вопроса обычные подписи: следующий вызов без своих
   текстов должен снова показать «Да/Нет» на нужном языке. */
UI.confirmLabelsReset = function () {
  var y = $('#cf-yes'), n = $('#cf-no');
  y.setAttribute('data-i18n', 'common.yes');
  n.setAttribute('data-i18n', 'common.no');
  I18N.apply();
};

/* ---------- предложение автозавершения ----------
   Когда на поле не осталось закрытых карт, победа очевидна, но раньше
   игрок узнавал об этом только по подсказке под кнопкой — заметить её
   можно было и не заметить. Теперь предлагаем прямо и один раз на
   позицию: повторный вопрос после отказа только раздражает. */
UI.finishOfferKey = null;
UI.offerFinish = function () {
  var g = UI.game;
  if (UI.cur !== 'game' || !g || g.finished) return;
  if (g.autoOn || g.finishOn) return;
  if (!g.canFinish()) return;
  if ($('.ovl.on')) return;
  var key = g.signature();
  if (UI.finishOfferKey === key) return;
  UI.finishOfferKey = key;
  UI.confirm(I18N.t('finish.title'), I18N.t('finish.text'), function () {
    UI.finishOfferKey = null;
    g.startFinish();
    UI.updateHud();
  }, I18N.t('finish.yes'), I18N.t('finish.no'));
};

/* ---------- правила текущей партии ----------
   Показываем только те правила, по которым идёт игра: Пауку — паучьи,
   Косынке — её. Оба списка сразу путают и съедают экран. Внизу —
   управление, оно одинаково для обоих режимов. */
UI.howWasRunning = false;
UI.renderHow = function () {
  var M = Meta.MODES[UI.curMode] || Meta.MODES.sp4;
  var spider = M.mode === 'spider';
  var keys = spider
    ? ['how.s0', 'how.s1', 'how.s2', 'how.s3', 'how.s4', 'how.s5', 'how.s6', 'how.s7']
    : ['how.f0', 'how.f1', 'how.f2', 'how.f3', 'how.f4', 'how.f5', 'how.f6', 'how.f7', 'how.f8', 'how.f9'];
  var sub = $('#how-sub');
  if (sub) sub.textContent = (spider ? I18N.t('how.spiderTitle') : I18N.t('how.klTitle'));
  var box = $('#how-list');
  if (!box) return;
  box.innerHTML = '';
  var head = document.createElement('li');
  head.className = 'how-h';
  head.textContent = I18N.t('how.controlsTitle');
  box.appendChild(head);
  keys.concat(['how.f10', 'how.f11']).forEach(function (k) {
    var li = document.createElement('li');
    li.textContent = I18N.t(k);
    box.appendChild(li);
  });
};
UI.showHow = function () {
  UI.renderHow();
  /* Чтение правил не должно стоить игроку времени: партия встаёт на
     паузу. Паузу берём напрямую, а не через UI.pause() — тот открыл бы
     ещё и своё окно поверх правил. */
  UI.howWasRunning = UI.cur === 'game' && game && game.running && !game.finished;
  if (UI.howWasRunning) game.pause();
  openModal('#ovl-how');
};
UI.closeHow = function () {
  closeModal('#ovl-how');
  var was = UI.howWasRunning;
  UI.howWasRunning = false;
  if (was && UI.cur === 'game' && game && !game.finished) UI.resume();
};

/* ---------- тосты ----------
   kind='bad' — объяснение отказа: держится вдвое дольше обычного и
   снимается тапом, потому что это правило нужно успеть прочесть.
   Повтор того же текста НЕ плодит копии, а перезапускает таймер:
   иначе десяток подряд неудачных ходов превращается в стену букв. */
function hideToast(t) {
  if (!t || !t.parentNode || t._gone) return;
  t._gone = 1;
  t.classList.add('out');
  setTimeout(function () { if (t.parentNode) t.parentNode.removeChild(t); }, 300);
}
UI.toast = function (text, kind, holdMs) {
  var zone = $('#toasts');
  if (!zone || !text) return;
  var life = holdMs || 2100;
  var i, t;

  for (i = 0; i < zone.children.length; i++) {
    var ex = zone.children[i];
    if (ex.getAttribute('data-txt') === text) {
      clearTimeout(ex._timer);
      ex.classList.remove('out');
      ex._timer = setTimeout(function () { hideToast(ex); }, life);
      return;
    }
  }

  t = document.createElement('div');
  t.className = 'toast' + (kind ? ' ' + kind : '') + (holdMs ? ' tap' : '');
  t.textContent = text;
  t.setAttribute('data-txt', text);
  zone.appendChild(t);

  var timer = setTimeout(function () { hideToast(t); }, life);
  t._timer = timer;

  if (holdMs) {
    var kill = function (e) { e.stopPropagation(); e.preventDefault(); clearTimeout(timer); hideToast(t); };
    t.addEventListener('pointerdown', kill);
    t.addEventListener('click', kill);
  }
};

/* ============================================================
   ГЛАВНОЕ МЕНЮ
   ============================================================ */
UI.renderMenu = function () {
  var d = Save.get();
  var r = Meta.rankOf(d.wins);
  $('#menu-rank-badge').textContent = r.cur.mark;
  var nm = $('#menu-rank .rk-name');
  if (nm) nm.textContent = r.name;
  $('#menu-xp-fill').style.width = r.pct.toFixed(1) + '%';
  $('#menu-xp-text').textContent = r.next
    ? d.wins + ' / ' + r.next.at
    : d.wins + ' ' + I18N.t('menu.msWins');

  var dly = Meta.dailyConfig();
  $('#daily-streak').textContent = d.dayStreak || 0;
  var dot = $('#daily-dot');
  if (dot) dot.classList.toggle('on', !dly.done && dly.triesLeft > 0);

  var rate = d.games ? Math.round(d.wins / d.games * 100) : 0;
  var items = [
    [d.wins, I18N.t('menu.msWins')],
    [d.games, I18N.t('menu.msGames')],
    [rate + '%', I18N.t('menu.msRate')],
    [d.winStreak, I18N.t('menu.msStreak')],
    [d.tourStars, I18N.t('menu.msStars')],
    [d.dayStreak, I18N.t('menu.msDay')]
  ];
  $('#menu-stats').innerHTML = items.map(function (it) {
    return '<div class="ms-item"><div class="ms-v">' + it[0] + '</div><div class="ms-l">' + it[1] + '</div></div>';
  }).join('');

  var cl = $('#menu-cloud');
  if (cl) {
    var cloudOn = YSDK.hasCloud ? YSDK.hasCloud() : YSDK.isAuthorized();
    cl.textContent = I18N.t(cloudOn ? 'menu.cloudOn' : 'menu.cloudOff');
  }
  /* Версия видна в меню, а не только в настройках: по ней игрок
     сообщает об ошибке. Значение — из UI.VERSION (см. main.js). */
  var mv = $('#menu-ver');
  if (mv) mv.textContent = 'v' + UI.VERSION;
  var achDot = $('#ach-dot');
  if (achDot) achDot.classList.toggle('on', false);

  /* кнопка «Продолжить», если осталась незавершённая партия */
  var cont = $('#btn-continue');
  if (cont) {
    cont.style.display = UI.hasSavedGame ? '' : 'none';
    var cg = Save.getGame();
    if (UI.hasSavedGame && cg) {
      var sub = cont.querySelector('.bc-sub');
      if (sub) sub.textContent = I18N.t('win.moves') + ': ' + (cg.moves || 0) +
        ' · ' + Meta.fmtTime(cg.elapsed || 0);
    }
  }

  /* подсветить, что открылась новая тема */
  var unlockedNow = 0;
  for (var i = 0; i < Art.THEMES.length; i++) {
    var t = Art.THEMES[i];
    if (!d.unlocked[t.id] && Meta.themeUnlocked(t.id)) {
      if (Save.unlock(t.id)) unlockedNow++;
    }
  }
  if (unlockedNow) {
    UI.toast(I18N.t('themes.applyOk') + ' — ' + unlockedNow, 'gold');
    Sound.play('star');
  }
  UI.updateAdBonusButtons();
};

/* ============================================================
   РЕКЛАМА ЗА ЗВЕЗДУ
   ============================================================ */
UI.updateAdBonusButtons = function () {
  var left = Save.adBonusLeft ? Save.adBonusLeft() : 0;
  var chip = $('#bonus-left');
  if (chip) chip.textContent = '★ ×' + left;
  var btn = $('#btn-bonus');
  if (btn) btn.classList.toggle('off', left <= 0);
  var bm = $('#bonus-modal-left');
  if (bm) bm.textContent = left;
  var bw = $('#b-watch');
  if (bw && !bw.dataset.busy) {
    bw.disabled = left <= 0;
    var lbl = $('#b-watch-label');
    if (lbl) {
      lbl.removeAttribute('data-i18n');
      lbl.textContent = I18N.t(left > 0 ? 'adBonus.watch' : 'adBonus.tomorrow');
    }
  }
};

UI.openBonus = function () {
  UI.updateAdBonusButtons();
  openModal('#ovl-bonus');
};

UI.watchBonusStar = function (btn, done) {
  if (btn && (btn.disabled || btn.dataset.busy)) return;
  if (!Save.adBonusLeft || Save.adBonusLeft() <= 0) {
    UI.toast(I18N.t('adBonus.limit'), 'bad');
    return;
  }
  if (btn) { btn.disabled = true; btn.dataset.busy = '1'; }
  YSDK.showRewarded(function (ok) {
    if (btn) { btn.disabled = false; delete btn.dataset.busy; }
    if (!ok) {
      UI.toast(I18N.t('ad.noReward'), 'bad');
      UI.updateAdBonusButtons();
      return;
    }
    Save.useAdBonus();
    Save.addBonusStars(1);
    Save.flush();
    Sound.play('reward');
    UI.toast(I18N.t('adBonus.ok'), 'gold');
    UI.updateAdBonusButtons();
    if (done) done();
  });
};

/* ============================================================
   ВЫБОР РЕЖИМА
   ============================================================ */
function modeThumb(w, h, modeKey) {
  var cv = document.createElement('canvas');
  var dpr = Math.min(window.devicePixelRatio || 1, 2);
  cv.width = w * dpr; cv.height = h * dpr;
  var ctx = cv.getContext('2d');
  ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
  var g = ctx.createLinearGradient(0, 0, w, h);
  g.addColorStop(0, '#16203c'); g.addColorStop(1, '#080d1a');
  ctx.fillStyle = g; ctx.fillRect(0, 0, w, h);
  var m = Meta.MODES[modeKey];
  void m;
  var th = Save.get().theme;
  if (modeKey === 'kl') {
    /* Миниатюра Косынки: рубашка стока, туз на базе и веер в колонке —
       это то, по чему игрок отличает её от Паука. */
    var cw2 = w * 0.22, chh2 = cw2 * 1.4;
    Art.drawCard(ctx, 13, 2, false, w * 0.10, h * 0.16, cw2, chh2, { theme: th });
    Art.drawCard(ctx, 1, 0, true, w * 0.40, h * 0.16, cw2, chh2, { theme: th });
    Art.drawCard(ctx, 2, 1, true, w * 0.70, h * 0.16, cw2, chh2, { theme: th });
    for (var k = 0; k < 4; k++) {
      Art.drawCard(ctx, 0, 2, false, w * 0.12 + k * w * 0.19, h * 0.58, cw2, chh2, { theme: th });
    }
    Art.drawCard(ctx, 6, 1, true, w * 0.12, h * 0.58, cw2, chh2, { theme: th });
    Art.drawCard(ctx, 5, 2, true, w * 0.12, h * 0.58 - chh2 * 0.72, cw2, chh2, { theme: th });
  } else {
    var cards = [
      [13, 2, 0.06, 0.10], [13, 1, 0.16, 0.30], [12, 2, 0.26, 0.50],
      [13, 0, 0.36, 0.14], [11, 1, 0.46, 0.34], [13, 2, 0.56, 0.54]
    ];
    var cw = w * 0.30, chh = cw * 1.4;
    for (var i = 0; i < cards.length; i++) {
      var c = cards[i];
      Art.drawCard(ctx, c[0], c[1], false, c[2] * w, c[3] * h, cw, chh, { theme: th });
      if (i < 3) Art.drawCard(ctx, c[0], c[1], true, c[2] * w + 1, c[3] * h + 1, cw - 2, chh - 2, { theme: th });
    }
  }
  ctx.globalAlpha = 0.5;
  ctx.fillStyle = '#000';
  ctx.fillRect(0, h - 2, w, 2);
  ctx.globalAlpha = 1;
  return cv;
}

UI.renderModes = function () {
  var d = Save.get();
  var list = $('#modes-list');
  var html = '';

  function card(title, descKey, keys, thumbMode) {
    var best = '', rate = '';
    var bg = 0, bw = 0;
    keys.forEach(function (k) {
      var s = Meta.modeStats(k);
      bg += s.games; bw += s.wins;
    });
    for (var i = 0; i < keys.length; i++) {
      var s = Meta.modeStats(keys[i]);
      if (s.bestTime && (!bw || s.bestTime < bw)) { bw = s.bestTime; }
    }
    var bt = 0;
    keys.forEach(function (k) {
      var s = Meta.modeStats(k);
      if (s.bestTime && (!bt || s.bestTime < bt)) bt = s.bestTime;
    });
    best = bt ? I18N.t('modes.best') + ': <b>' + Meta.fmtTime(bt) + '</b>' : I18N.t('modes.bestNA');
    rate = bg ? I18N.t('modes.winrate') + ': <b>' + Math.round(bw / bg * 100) + '%</b> · ' + bg + ' ' + I18N.t('modes.plays') : '';

    var subs = '';
    keys.forEach(function (k) {
      var m = Meta.MODES[k];
      /* метку рисуем, только если она говорит что-то новое: у Косынки
         один вариант, и «Классическая / КЛАССИЧЕСКАЯ» выглядело сдублированной
         строкой, будто сломалось форматирование. */
      var tag = m.tag && m.tag !== m.sub ? I18N.t(m.tag) : '';
      subs += '<button class="sub-btn" data-mode="' + k + '"><b>' + I18N.t(m.sub) + '</b>' +
        (tag ? '<span>' + tag + '</span>' : '') + '</button>';
    });

    return '<div class="mode-card">' +
      '<div class="mc-art" data-thumb="' + thumbMode + '"></div>' +
      '<div class="mc-body">' +
      '<div class="mc-head"><span class="mc-name">' + title + '</span></div>' +
      '<p class="mc-desc">' + I18N.t(descKey) + '</p>' +
      '<div class="mc-best">' + best + '</div>' +
      '<div class="mc-best">' + rate + '</div>' +
      '<div class="mc-subs">' + subs + '</div>' +
      '</div></div>';
  }

  html += card(I18N.t('modes.spider'), 'modes.spiderDesc', Meta.SPIDER_MODES, 'sp4');
  html += card(I18N.t('modes.klondike'), 'modes.klondikeDesc', Meta.KL_MODES, 'kl');
  /* правило джокеров общее для обоих режимов — говорим один раз */
  html += '<div class="modes-jokers">' + I18N.t('modes.jokers') + '</div>';
  list.innerHTML = html;

  $$('#modes-list [data-thumb]').forEach(function (el) {
    var w = el.clientWidth || 88, h = el.clientHeight || 120;
    var cv = modeThumb(w, h, el.getAttribute('data-thumb'));
    cv.style.width = '100%'; cv.style.height = '100%';
    el.appendChild(cv);
  });

  $$('#modes-list .sub-btn').forEach(function (b) {
    b.addEventListener('click', function () {
      UI.startMode(b.getAttribute('data-mode'), {});
    });
  });
};

/* ============================================================
   ЗАПУСК ПАРТИИ
   ============================================================ */
UI.startMode = function (modeKey, opts) {
  opts = opts || {};
  var d = Save.get();
  UI.curMode = modeKey;
  var M = Meta.MODES[modeKey];
  var cfg = Meta.modeCfg(modeKey);

  var gcfg = {
    mode: cfg.mode,
    variant: cfg.variant,
    limit: opts.limit || 0,
    seedLabel: opts.seedLabel || '',
    rng: opts.rng
  };

  var g = UI.game;
  g.theme = d.theme;
  g.back = d.back || 'aureum';
  /* Настройку анимаций ставим ДО newGame: раздача партии запускается
     внутри, и без этого она пошла бы даже при выключенных анимациях. */
  g.reducedMotion = !d.settings.anim;
  g.newGame(gcfg);
  UI.curTour = opts.tour || null;
  UI.daily = opts.daily || null;

  Art.BG.setScene(opts.scene || M.scene);
  Art.BG.setTint(Art.themeById(d.theme).glow);
  UI.show('game');
  UI.updateHud();
  UI.updateRotate();
  Sound.unlock();

  /* реклама только после явного действия игрока (п. 4.4) */
  if (!opts.noAd) {
    setTimeout(function () {
      YSDK.showFullscreen(function () { UI.resumeAfterAd(); });
    }, 60);
  }
};

UI.resumeAfterAd = function () {
  if (UI.cur === 'game' && UI.game) {
    YSDK.gameplayStart();
    UI.game.start();
  }
};

/* ============================================================
   HUD
   ============================================================ */
UI.updateHud = function () {
  var g = UI.game; if (!g || !g.state) return;
  $('#g-moves').textContent = g.moves;
  var tStr = Meta.fmtTime(g.elapsed);
  $('#g-time').textContent = tStr;
  /* на узких экранах верхние часы скрыты — время живёт в нижней полосе */
  var tLow = $('#g-time-low');
  if (tLow) tLow.textContent = tStr;

  var goal = $('#g-goal');
  /* Счётчик джокеров — общий для обоих режимов: колода джокеров
     собирается отдельно от мастей, и без него игрок не видит, сколько
     ещё осталось до победы. */
  var jk = (g.state.jokers && g.state.jokers.length) || 0;
  var jkTxt = I18N.t('hud.jokers', { n: jk, all: Deal.JOKER_COUNT });
  if (g.state.variant === 'spider') {
    /* Восемь мастей: по одной на каждую копию каждой масти в двух колодах.
       Раньше здесь стояло «/4» — показывало вдвое меньше, чем нужно. */
    goal.textContent = I18N.plural('hud.cards', Rules.remaining(g.state)) +
      ' · ' + (g.state.done || 0) + '/8 · ' + jkTxt;
  } else {
    /* Косынка: на базах 52 карты, плюс отдельно колода джокеров */
    var f = 0;
    for (var i = 0; i < Deal.KL_FOUND; i++) f += g.state.found[i].length;
    goal.textContent = I18N.t('hud.found', { n: f }) + ' · ' + jkTxt;
  }

  var M = Meta.MODES[UI.curMode];
  /* name и sub — ключи i18n, поэтому оба проходят через t().
     Раньше здесь подставлялось M.name «как есть», и после переименования
     режимов в HUD вылезал сырой ключ вида «MODES.FREECELL». */
  var vName = I18N.t(M.name), vSub = I18N.t(M.sub);
  $('#g-variant').textContent = (vSub && vSub !== vName) ? (vName + ' · ' + vSub) : vName;
  var seedEl = $('#g-seed');
  seedEl.textContent = g.seedLabel || '';
  seedEl.style.display = g.seedLabel ? '' : 'none';

  var badge = $('#undo-n');
  if (badge) badge.textContent = g.canUndo() ? String(Math.min(99, g.undoUsed + 1)) : '';

  /* одна проверка на обновление HUD — план считать здесь нельзя, это поиск.
   Победа очевидна (закрытых карт не осталось) — тогда предлагаем не решение,
   а разбор по базам: это другой текст и другое действие. */
  var finishOk = g.canFinish();
  var autoOk = g.canAuto();
  var tip = $('#g-auto-tip');
  if (tip) {
    tip.textContent = I18N.t(finishOk ? 'hud.finishTip' : 'hud.autoTip');
    tip.classList.toggle('on', (finishOk || autoOk) && !g.finished);
  }
  var au = $('#g-auto');
  if (au) au.style.opacity = (autoOk || finishOk) ? '1' : '0.45';
};

/* ============================================================
   ИСПЫТАНИЕ
   ============================================================ */
UI.renderTour = function () {
  var d = Save.get();
  var box = $('#tour-chapters');
  var html = '';
  for (var c = 0; c < Meta.CHAPTERS.length; c++) {
    var ch = Meta.CHAPTERS[c];
    var stars = 0;
    for (var i = ch.from; i <= ch.to; i++) stars += (d.tour[i] || 0);
    html += '<div class="chapter">' +
      '<div class="ch-head">' +
      '<div class="ch-art" data-scene="' + ch.scene + '"></div>' +
      '<div class="ch-t"><b>' + I18N.t('tour.tier') + ' ' + ch.key + '</b><span>' + stars + ' / 15 ★</span></div>' +
      '</div><div class="lv-grid">';
    for (var n = ch.from; n <= ch.to; n++) {
      var s = d.tour[n] || 0;
      var unlocked = Save.tourUnlocked(n);
      var cur = unlocked && !s;
      html += '<button class="lv' + (s ? ' done' : '') + (cur ? ' cur' : '') + (unlocked ? '' : ' locked') + '" data-lv="' + n + '">' +
        '<b>' + n + '</b><span class="lv-stars">' +
        '<i class="' + (s > 0 ? 'on' : '') + '"></i><i class="' + (s > 1 ? 'on' : '') + '"></i><i class="' + (s > 2 ? 'on' : '') + '"></i>' +
        '</span></button>';
    }
    html += '</div></div>';
  }
  box.innerHTML = html;

  $$('#tour-chapters [data-scene]').forEach(function (el) {
    var w = el.clientWidth || 54, h = el.clientHeight || 38;
    var cv = document.createElement('canvas');
    var dpr = Math.min(window.devicePixelRatio || 1, 2);
    cv.width = w * dpr; cv.height = h * dpr;
    var ctx = cv.getContext('2d');
    var g = ctx.createLinearGradient(0, 0, w, h);
    g.addColorStop(0, '#1a2440'); g.addColorStop(1, '#080d1a');
    ctx.fillStyle = g; ctx.fillRect(0, 0, w, h);
    var acc = Art.themeById(Save.get().theme).glow;
    for (var i = 0; i < 4; i++) {
      ctx.globalAlpha = 0.14 - i * 0.03;
      ctx.fillStyle = acc;
      ctx.beginPath();
      ctx.moveTo(-10, h * 0.5 + i * 5);
      for (var x = -10; x <= w + 10; x += 6) {
        ctx.lineTo(x, h * 0.5 + i * 5 + Math.sin(x * 0.14 + i) * 5);
      }
      ctx.lineTo(w + 10, h); ctx.lineTo(-10, h); ctx.closePath(); ctx.fill();
    }
    ctx.globalAlpha = 1;
    cv.style.width = '100%'; cv.style.height = '100%';
    el.appendChild(cv);
  });

  $('#tour-stars').textContent = Meta.tourTotalStars() + ' / 90';

  $$('#tour-chapters .lv').forEach(function (b) {
    b.addEventListener('click', function () {
      var n = +b.getAttribute('data-lv');
      if (!Save.tourUnlocked(n)) { UI.toast(I18N.t('tour.locked'), 'bad'); return; }
      var lv = Meta.tourLevel(n);
      UI.startMode(lv.modeKey, {
        limit: lv.limit, scene: lv.scene,
        seedLabel: I18N.t('tour.tier') + ' ' + lv.chapter.key + ' · ' + n,
        tour: lv
      });
    });
  });
};

/* ============================================================
   КОЛЛЕКЦИЯ
   ============================================================ */
/* ============================================================
   РУБАШКИ КАРТ
   ============================================================ */
function renderBacksGrid(boxId) {
  var box = $('#' + boxId);
  if (!box) return;
  var cur = Save.getBack();
  var html = '';
  for (var i = 0; i < Art.BACKS.length; i++) {
    var b = Art.BACKS[i];
    var un = Art.backUnlocked(b.id);
    var on = cur === b.id;
    html += '<button class="bk' + (on ? ' on' : '') + (un ? '' : ' locked') + '" data-bk="' + b.id + '">' +
      '<canvas width="76" height="107"></canvas>' +
      '<span class="bk-n">' + b.name + '</span>' +
      (un ? (on ? '<span class="bk-ok">✓</span>' : '') : '<span class="bk-lock">' + Art.backReqText(b.id) + '</span>') +
      '</button>';
  }
  box.innerHTML = html;
  $$('#' + boxId + ' canvas').forEach(function (cv) {
    var id = cv.parentNode.getAttribute('data-bk');
    var big = Art.backThumb(76, 107, id);
    cv.getContext('2d').drawImage(big, 0, 0);
  });
  $$('#' + boxId + ' .bk').forEach(function (el) {
    el.addEventListener('click', function () {
      var id = el.getAttribute('data-bk');
      if (!Art.backUnlocked(id)) { UI.toast(I18N.t('backs.locked') + ' — ' + Art.backReqText(id), 'bad'); return; }
      UI.setBack(id);
      renderBacksGrid(boxId);
      var quick = $('#backs-grid');
      if (quick && boxId !== 'backs-grid') renderBacksGrid('backs-grid');
    });
  });
}

UI.setBack = function (id) {
  Save.useBack(id);
  try { Save.unlockBack(id); } catch (e) {}
  Art.warmCache(Save.get().theme, id);
  if (UI.game) UI.game.back = id;
  /* Витрина в коллекции рисует карты рубашкой вниз, и `drawCard` берёт
     рубашку из сохранения. Значит, после смены её надо перерисовать —
     иначе в самой коллекции ничего не меняется, а новая рубашка видна
     только за столом. Раньше предпросмотр обновлялся только при выборе
     оформления. */
  if (UI.cur === 'themes') UI.previewTheme(UI.previewThemeId || Save.get().theme);
  Sound.play('star');
  UI.toast(Art.backById(id).name, 'gold');
};

UI.showBacks = function () {
  renderBacksGrid('backs-grid');
  openModal('#ovl-backs');
};

/* ============================================================
   КОЛЛЕКЦИЯ
   ============================================================ */
UI.renderThemes = function () {
  var d = Save.get();
  renderBacksGrid('backs-grid-2');
  var grid = $('#themes-grid');
  var html = '';
  for (var i = 0; i < Art.THEMES.length; i++) {
    var t = Art.THEMES[i];
    var un = Meta.themeUnlocked(t.id);
    var on = d.theme === t.id;
    html += '<button class="th' + (on ? ' on' : '') + (un ? '' : ' locked') + '" data-th="' + t.id + '">' +
      '<canvas width="112" height="158" data-tc="' + t.id + '"></canvas>' +
      '<div class="th-n">' + I18N.t('themes.name.' + (i + 1)) + '</div>' +
      (un ? '' : '<div class="th-lock">' + Meta.themeReqText(t.id) + '</div>') +
      '</button>';
  }
  grid.innerHTML = html;

  $$('#themes-grid canvas').forEach(function (cv) {
    var id = cv.getAttribute('data-tc');
    var th = Art.themeById(id);
    var ctx = cv.getContext('2d');
    var w = cv.width, h = cv.height;
    var g = ctx.createLinearGradient(0, 0, w, h);
    g.addColorStop(0, th.backA); g.addColorStop(1, th.backB);
    ctx.fillStyle = g; ctx.fillRect(0, 0, w, h);
    Art.drawCard(ctx, 13, 2, false, w * 0.13, h * 0.10, w * 0.36, w * 0.50, { theme: id });
    Art.drawCard(ctx, 12, 0, true, w * 0.30, h * 0.32, w * 0.40, w * 0.56, { theme: id });
    Art.drawCard(ctx, 11, 1, true, w * 0.49, h * 0.55, w * 0.40, w * 0.56, { theme: id });
  });

  $$('#themes-grid .th').forEach(function (b) {
    b.addEventListener('click', function () { UI.previewTheme(b.getAttribute('data-th')); });
  });

  $('#themes-chip').textContent = (Meta.themeUnlockedCount() + Art.backUnlockedCount()) + ' / ' + (Art.THEMES.length + Art.BACKS.length);
  UI.previewTheme(d.theme);
};

UI.previewTheme = function (id) {
  var th = Art.themeById(id);
  /* Выбранную тему держим В ОТДЕЛЬНОМ поле. Раньше здесь стояло
     `UI.previewTheme = id`, и функция затирала саму себя: после первого
     открытия коллекции `UI.previewTheme` становилась строкой, плитки
     оформления переставали открываться с ошибкой, а «Применить» до
     последней строки доходил и ронял экран. */
  UI.previewThemeId = id;
  var cv = $('#tp-canvas');
  var dpr = Math.min(window.devicePixelRatio || 1, 2);
  var w = 420, h = 300;
  cv.width = w * dpr; cv.height = h * dpr;
  var ctx = cv.getContext('2d');
  ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
  var g = ctx.createLinearGradient(0, 0, w, h);
  g.addColorStop(0, th.backA); g.addColorStop(1, th.backB);
  ctx.fillStyle = g; ctx.fillRect(0, 0, w, h);
  var st = Deal.spider(4, RNG('preview'));
  var cw = 52, chh = cw * 1.405, gap = 10;
  for (var c = 0; c < 10; c++) {
    var x = 22 + c * (cw + gap), y = 24, col = st.cols[c];
    for (var j = 0; j < Math.min(col.length, 4); j++) {
      var card = col[j];
      Art.drawCard(ctx, card.r, card.s, card.up, x, y, cw, chh, { theme: id });
      y += card.up ? 22 : 8;
    }
    if (!col.length) {
      Art.roundRect(ctx, x, y, cw, chh, 5);
      ctx.strokeStyle = Art.hexA(th.accent, 0.5); ctx.lineWidth = 1.2;
      ctx.setLineDash([5, 4]); ctx.stroke(); ctx.setLineDash([]);
    }
  }
  var i;
  for (i = 0; i < 4; i++) {
    Art.drawCard(ctx, [13, 12, 11, 1][i], i % 2, i > 1, w - 190 + i * 42, h - 96, 38, 53, { theme: id });
  }

  var idx = -1;
  for (i = 0; i < Art.THEMES.length; i++) if (Art.THEMES[i].id === id) idx = i;
  $('#tp-name').textContent = th.name;
  $('#tp-desc').textContent = I18N.t('themes.desc.' + (idx + 1));
  var un = Meta.themeUnlocked(id);
  $('#tp-need').innerHTML = un
    ? (Save.get().theme === id ? '<b>' + I18N.t('themes.applyOk') + '</b>' : '')
    : I18N.t('themes.need') + ' — ' + Meta.themeReqText(id);
  var btn = $('#tp-apply');
  btn.style.display = un ? '' : 'none';
  btn.disabled = (Save.get().theme === id);

  $$('#themes-grid .th').forEach(function (b) {
    b.classList.toggle('on', b.getAttribute('data-th') === Save.get().theme);
  });
};

/* ============================================================
   НАГРАДЫ
   ============================================================ */
UI.renderAch = function () {
  var d = Save.get();
  var box = $('#ach-grid');
  var html = '';
  for (var i = 0; i < Meta.ACH.length; i++) {
    var a = Meta.ACH[i];
    var p = Math.max(0, Math.min(a.goal, a.prog(d) | 0));
    var done = p >= a.goal;
    html += '<div class="ach' + (done ? ' done' : '') + '">' +
      '<div class="ach-ic"><span class="mi" data-ic="' + (ICONS[a.ic] ? a.ic : 'trophy') + '"></span></div>' +
      '<div class="ach-b"><b>' + ACH_NAME[a.id] + '</b>' +
      '<span>' + ACH_DESC[a.id] + '</span>' +
      '<i>' + p + ' / ' + a.goal + '</i></div></div>';
  }
  box.innerHTML = html;
  paintIcons(box);
  $('#ach-chip').textContent = Meta.checkAch(true).length ? '' : (d.ach ? Object.keys(d.ach).filter(function (k) { return d.ach[k] > 0; }).length : 0) + ' / ' + Meta.ACH.length;
};

var ACH_NAME = {
  win1: 'Первая кровь', win10: 'Десять побед', win50: 'Полсотни', win200: 'Двести', win500: 'Пятьсот',
  streak5: 'Серия 5', streak15: 'Серия 15',
  day3: 'Три дня подряд', day7: 'Неделя золота', day30: 'Месяц золота', day100: 'Сто раскладов дня',
  ch1: 'Первая глава', ch3: 'Три главы', ch6: 'Все главы',
  star9: 'Девять звёзд', star27: 'Двадцать семь', star60: 'Все звёзды',
  themes8: 'Вся коллекция', perfect: 'Без единой отмены', quick: 'Скоростная победа',
  spiderall: 'Все масти', klall: 'Первый Aureum', games100: 'Сто партий', moves5k: 'Пять тысяч ходов'
};
var ACH_DESC = {
  win1: 'Выиграть первую партию', win10: 'Одержать 10 побед', win50: 'Одержать 50 побед',
  win200: 'Одержать 200 побед', win500: 'Одержать 500 побед',
  streak5: 'Пять побед подряд', streak15: 'Пятнадцать побед подряд',
  day3: 'Три дня подряд брать расклад дня', day7: 'Неделя подряд', day30: 'Месяц подряд',
  day100: 'Сто побед в раскладе дня',
  ch1: 'Пройти первую главу испытания', ch3: 'Пройти три главы', ch6: 'Пройти всё испытание',
  star9: 'Собрать 9 звёзд', star27: 'Собрать 27 звёзд', star60: 'Собрать все 90 звёзд',
  themes8: 'Открыть все восемь колод', perfect: '10 побед без отмены ходов',
  quick: 'Выиграть быстрее 1:30', spiderall: 'Победить в 1, 2 и 4 масти',
  klall: 'Выиграть партию в Aureum', games100: 'Сыграть 100 партий', moves5k: 'Сделать 5000 ходов'
};

/* ============================================================
   СТАТИСТИКА
   ============================================================ */
UI.renderStats = function () {
  var d = Save.get();
  var box = $('#stats-body');
  var rate = d.games ? Math.round(d.wins / d.games * 100) : 0;

  var general =
    tile(d.wins, I18N.t('stats.wins')) +
    tile(d.games, I18N.t('stats.games')) +
    tile(d.losses, I18N.t('stats.losses')) +
    tile(rate + '%', I18N.t('stats.rate')) +
    tile(d.moves, I18N.t('stats.moves')) +
    tile(d.winStreak, I18N.t('stats.winStreak')) +
    tile(d.bestDayStreak, I18N.t('stats.dayStreak')) +
    tile(d.perfectWins, I18N.t('stats.perfect'));

  var rows = Meta.ALL_MODES.map(function (k) {
    var m = Meta.modeStats(k);
    var r = m.games ? Math.round(m.wins / m.games * 100) : 0;
    return bar(I18N.t(Meta.MODES[k].sub), r, r + '% · ' + m.games + ' ' + I18N.t('modes.plays'));
  }).join('');

  var times = '';
  if (d.bestTimeKl) times += tile(Meta.fmtTime(d.bestTimeKl), I18N.t('modes.classic'));

  box.innerHTML =
    (d.games ? '' : '<div class="sec-note">' + I18N.t('stats.noData') + '</div>') +
    '<h3 class="st-h">' + I18N.t('stats.general') + '</h3>' +
    '<div class="st-grid">' + general + '</div>' +
    (times ? '<h3 class="st-h">' + I18N.t('stats.bestTime') + '</h3><div class="st-grid">' + times + '</div>' : '') +
    '<h3 class="st-h">' + I18N.t('stats.byVariant') + '</h3>' +
    '<div class="panel">' + rows + '</div>' +
    '<button class="btn btn-red btn-sm" id="st-reset">' + I18N.t('stats.reset') + '</button>';

  var rb = $('#st-reset');
  if (rb) rb.addEventListener('click', function () {
    UI.confirm(I18N.t('stats.reset'), I18N.t('set.resetText'), function () {
      Save.reset(); UI.renderStats(); UI.renderMenu();
      UI.toast(I18N.t('stats.resetOk'), 'good');
    });
  });

  function tile(v, l) { return '<div class="st"><b>' + v + '</b><span>' + l + '</span></div>'; }
  function bar(name, pct, val) {
    return '<div class="bar-row"><span>' + name + '</span><div class="bar-t"><i style="width:' +
      Math.max(0, Math.min(100, pct)) + '%"></i></div><em>' + val + '</em></div>';
  }
};

/* ============================================================
   РЕКОРДЫ
   ============================================================ */
UI.renderRecords = function () {
  var d = Save.get();
  var tabs = $('#rec-tabs');
  var BOARDS = [
    { id: 'wins', label: I18N.t('records.wins'), val: d.wins },
    { id: 'streak', label: I18N.t('records.streak'), val: d.dayStreak },
    { id: 'stars', label: I18N.t('records.stars'), val: d.tourStars }
  ];
  tabs.innerHTML = BOARDS.map(function (b) {
    return '<button class="rec-tab' + (UI.recTab === b.id ? ' on' : '') + '" data-b="' + b.id + '">' + b.label + '</button>';
  }).join('');
  $$('#rec-tabs .rec-tab').forEach(function (b) {
    b.addEventListener('click', function () { UI.recTab = b.getAttribute('data-b'); UI.renderRecords(); });
  });

  /* В Пикабу Играх нет входа и общей таблицы лидеров: показываем
     только личные рекорды, сохранённые в этом браузере и облаке. */
  var auth = $('#rec-auth');
  if (auth) { auth.innerHTML = ''; auth.style.display = 'none'; }

  var mine = BOARDS.filter(function (b) { return b.id === UI.recTab; })[0];
  var body = $('#rec-body');
  if (!body || !mine) return;
  body.innerHTML = '<div class="rec-list">' +
    row(1, I18N.t('records.you'), mine.val, true) +
    '</div>' +
    '<p class="hint rec-local-note">' + I18N.t('records.localNote') + '</p>';

  function row(rank, name, val, me) {
    return '<div class="rec-row' + (me ? ' me' : '') + '">' +
      '<div class="rec-rank g' + (rank <= 3 ? rank : '') + '">' + rank + '</div>' +
      '<div class="rec-name">' + name + '</div>' +
      '<div class="rec-val">' + val + '</div></div>';
  }
};

/* ============================================================
   НАСТРОЙКИ
   ============================================================ */
UI.renderSettings = function () {
  var d = Save.get();
  var s = d.settings;

  bind('set-music', 'set-music-o', 'music');
  bind('set-sfx', 'set-sfx-o', 'sfx');
  toggles();

  /* Правила Косынки: сколько карт берётся за одно нажатие и сколько
     раз отбой возвращается в колоду. Применяются к новым партиям —
     партию, начатую с другими правилами, менять на ходу нельзя. */
  fillSelect($('#set-draw'), [[1, I18N.t('set.draw1')], [3, I18N.t('set.draw3')]]);
  $('#set-draw').value = String(s.draw === 3 ? 3 : 1);
  $('#set-draw').onchange = function () {
    s.draw = +this.value; Save.set({ settings: s }); applySettings();
    UI.toast(I18N.t('set.klTitle') + ': ' + I18N.t('set.draw') + ' — ' + this.options[this.selectedIndex].text);
  };
  fillSelect($('#set-redeal'), [[1, '1'], [2, '2'], [3, '3'], [0, I18N.t('set.redealInf')]]);
  $('#set-redeal').value = String(s.redeals === 0 ? 0 : (s.redeals || Deal.KL_DEAL_REDEALS));
  $('#set-redeal').onchange = function () {
    s.redeals = +this.value; Save.set({ settings: s }); applySettings();
    UI.toast(I18N.t('set.klTitle') + ': ' + I18N.t('set.redeal') + ' — ' + this.options[this.selectedIndex].text);
  };

  var sel = $('#set-lang');
  if (!sel.options.length) {
    sel.innerHTML = I18N.langs.map(function (l) {
      return '<option value="' + l.c + '">' + l.n + '</option>';
    }).join('');
  }
  sel.value = s.lang || I18N.lang;
  sel.onchange = function () {
    s.lang = sel.value;
    Save.set({ settings: s });
    I18N.set(sel.value);
    renderIntoast();
    if (UI.game) UI.game.theme = Save.get().theme;
    applySettings();
    UI.toast(I18N.t('settings.title') + ': ' + sel.options[sel.selectedIndex].text);
  };

  $('#set-reset').onclick = function () {
    UI.confirm(I18N.t('set.resetTitle'), I18N.t('set.resetText'), function () {
      Save.reset(); applySettings(); UI.renderMenu(); UI.renderSettings();
      UI.toast(I18N.t('set.resetOk'));
    });
  };

  var bt = $('#build-tag');
  if (bt) bt.textContent = 'AUREUM · v' + UI.VERSION + ' · ' + I18N.t('brand.sub');
  var av = $('#set-version');
  if (av) av.textContent = 'v' + UI.VERSION;

  function bind(id, outId, key) {
    var el = $('#' + id), out = $('#' + outId);
    el.value = s[key];
    out.textContent = s[key];
    el.oninput = function () {
      s[key] = +el.value;
      out.textContent = el.value;
      Save.set({ settings: s });
      applySettings();
    };
  }
  function toggles() {
    [['set-haptics', 'haptics'], ['set-big', 'big'], ['set-anim', 'anim'], ['set-glow', 'glow'], ['set-autocard', 'autocard']]
      .forEach(function (p) {
        var el = $('#' + p[0]);
        el.checked = !!s[p[1]];
        el.onchange = function () { s[p[1]] = el.checked; Save.set({ settings: s }); applySettings(); };
      });
  }
  function fillSelect(sel, opts) {
    if (!sel) return;
    if (sel.options.length) return;
    sel.innerHTML = opts.map(function (o) {
      return '<option value="' + o[0] + '">' + o[1] + '</option>';
    }).join('');
  }
};

function applySettings() {
  var d = Save.get();
  var s = d.settings || {};
  Sound.setMusic((s.music === undefined ? 50 : s.music) / 100);
  Sound.setSfx((s.sfx === undefined ? 70 : s.sfx) / 100);
  if (global.UI && UI.game) {
    UI.game.bigCards = !!s.big;
    UI.game.reducedMotion = !s.anim;
    UI.game.relayout();
  }
  document.body.classList.toggle('no-glow', !s.glow);
  document.body.classList.toggle('calm', !s.anim);
  if (global.Art && Art.BG) Art.BG.setCalm(UI.cur !== 'game' || !s.anim);
  /* применяем выбранную тему */
  var th = Art.themeById(d.theme);
  document.documentElement.style.setProperty('--accent', th.accent);
  document.documentElement.style.setProperty('--accent-2', th.accent2);
  if (Art.BG) { Art.BG.setTint(th.glow); }
}

/* ============================================================
   ИТОГ ПАРТИИ
   ============================================================ */
UI.onWin = function () {
  var g = UI.game;
  var d = Save.get();
  var res = {
    win: true,
    moves: g.moves,
    time: g.elapsed,
    undos: g.undoUsed,
    hints: g.hintsUsed,
    rankBefore: g.rankBefore
  };
  var stars = 0, level = null;
  if (UI.curTour) {
    level = UI.curTour;
    stars = Meta.starsFor(level, g.moves);
    res.stars = stars;
    Save.tourStar(level.id, stars);
  }
  var before = Meta.rankOf(d.wins);
  var out = Meta.onGameEnd(UI.curMode, res);
  /* dropSave, а не Save.clearGame: он ещё и снимает отложенную
     запись, иначе отложенный game.save() вернёт партию в сохранение. */
  if (UI.game) UI.game.dropSave(); else Save.clearGame();

  var isDaily = !!UI.daily;
  if (isDaily) {
    Save.dailyWin(UI.daily.key);
    Save.dailyStreakCheck();
  }
  if (YSDK.noteGameFinished) YSDK.noteGameFinished();
  YSDK.reportProgress();
  Save.flush();

  /* модалка победы */
  $('#win-title').textContent = I18N.t('win.title');
  var sub = isDaily ? I18N.t('win.dailyDone') : (level ? I18N.t('win.tourDone') : '');
  $('#win-sub').textContent = sub;

  var sw = $('#win-stars');
  if (stars > 0) {
    sw.innerHTML = '';
    for (var i = 0; i < 3; i++) {
      var s2 = document.createElement('img');
      s2.className = 'star' + (i < stars ? ' on' : '');
      s2.src = STAR_SVG;
      sw.appendChild(s2);
    }
  } else {
    sw.innerHTML = '';
  }

  $('#win-stats').innerHTML = pill(I18N.t('win.moves'), g.moves) +
    pill(I18N.t('win.time'), Meta.fmtTime(g.elapsed)) +
    pill(I18N.t('win.undo'), g.undoUsed) +
    pill(I18N.t('win.hints'), g.hintsUsed);

  var ru = $('#win-rankup');
  if (out.rank.cur.id !== before.cur.id) {
    ru.classList.add('on');
    ru.innerHTML = '<em>' + I18N.t('win.rankUp') + '</em><b>' + out.rank.name + '</b>';
  } else ru.classList.remove('on');

  $('#w-next').textContent = isDaily ? I18N.t('win.next') : (level ? I18N.t('win.next') : I18N.t('win.next'));
  var dr = $('#w-double');
  var tourReward = stars > 0 && !isDaily;
  dr.disabled = false;
  dr.style.display = '';
  var dl = $('#w-double-label');
  if (dl) {
    dl.removeAttribute('data-i18n');
    dl.textContent = I18N.t(tourReward ? 'win.double' : 'win.starAd');
  }
  dr.onclick = function () {
    if (dr.disabled) return;
    if (!tourReward && Save.adBonusLeft() <= 0) {
      UI.toast(I18N.t('adBonus.limit'), 'bad');
      return;
    }
    dr.disabled = true;
    YSDK.showRewarded(function (ok) {
      dr.disabled = false;
      if (!ok) { UI.toast(I18N.t('ad.noReward'), 'bad'); return; }
      if (tourReward) {
        Save.addBonusStars(stars);
        Save.flush();
        UI.toast(I18N.t('win.doubled'), 'gold');
      } else {
        Save.useAdBonus();
        Save.addBonusStars(1);
        Save.flush();
        UI.toast(I18N.t('adBonus.ok'), 'gold');
      }
      Sound.play('reward');
      dr.style.display = 'none';
      UI.updateAdBonusButtons();
    });
  };

  $('#w-next').onclick = function () { UI.closeAllModals(); UI.nextGame(); };
  $('#w-menu').onclick = function () { UI.closeAllModals(); UI.leaveToMenu(); };
  openModal('#ovl-win');

  /* достижения */
  setTimeout(function () { UI.showAchToast(out.newAch); }, 900);
  UI.maybeAskReview();
};

UI.onFail = function (reason) {
  var g = UI.game;
  var res = { win: false, moves: g.moves, time: g.elapsed, undos: g.undoUsed, hints: g.hintsUsed };
  var out = Meta.onGameEnd(UI.curMode, res);
  if (UI.game) UI.game.dropSave(); else Save.clearGame();
  Save.flush();

  /* Игрок сам нажал «В меню» и подтвердил. Партия засчитана — это
     обещает текст подтверждения, — но ПОКАЗЫВАТЬ «Поражение» с рекламой
     и подсказкой здесь нельзя: он не проиграл, он вышел. Раньше здесь
     всплывал полноценный экран поражения, и кнопка «В меню» уводила
     его в меню только через «Ещё раз». */
  if (reason === 'quit') {
    UI.closeAllModals();
    UI.leaveToMenu(true);
    setTimeout(function () { UI.showAchToast(out.newAch); }, 900);
    return;
  }
  if (YSDK.noteGameFinished) YSDK.noteGameFinished();
  YSDK.reportProgress();

  var tip = reason === 'limit' ? I18N.t('lose.tipLimit')
    : (Rules.safeMoves(g.state).length ? I18N.t('lose.tipStuck') : I18N.t('lose.tipNoMove'));
  $('#lose-title').textContent = I18N.t('lose.title');
  $('#lose-stats').innerHTML =
    pill(I18N.t('win.moves'), g.moves) +
    pill(I18N.t('win.time'), Meta.fmtTime(g.elapsed)) +
    (reason === 'limit' ? pill(I18N.t('lose.moveLimit'), g.moves + '/' + g.limit) : '');
  $('#lose-tip').textContent = tip;

  var hb = $('#l-hint');
  /* Продолжить после проигрыша можно только при лимите ходов: за
     просмотр даём запас ходов и подсказку. Сначала спрашиваем рекламу,
     и только при реальной награде убираем окно поражения. */
  hb.style.display = reason === 'limit' ? '' : 'none';
  hb.onclick = function () {
    if (hb.disabled) return;
    hb.disabled = true;
    YSDK.showRewarded(function (ok) {
      hb.disabled = false;
      if (!ok) { UI.toast(I18N.t('ad.noReward'), 'bad'); return; }
      if (g.limit) g.limit = Math.max(g.limit + 5, g.moves + 5);
      g.finished = false;
      g.stuckShown = false;
      if (g.save) g.save();
      UI.closeAllModals();
      UI.show('game');
      var h = g.hint();
      if (!h) UI.toast(I18N.t('hint.none'));
      UI.updateHud();
    });
  };

  $('#l-retry').onclick = function () { UI.closeAllModals(); UI.nextGame(); };
  $('#l-menu').onclick = function () { UI.closeAllModals(); UI.leaveToMenu(); };
  openModal('#ovl-lose');
  setTimeout(function () { UI.showAchToast(out.newAch); }, 900);
};

UI.nextGame = function (isRetry) {
  var d = Save.get();
  if (UI.curTour) {
    var lv = UI.curTour;
    /* solvable больше не передаётся: для Косынки гарантированно
       решаемый расклад построить нечем, и обещать его нельзя (п. 12). */
    UI.startMode(lv.modeKey, {
      limit: lv.limit, scene: lv.scene,
      seedLabel: I18N.t('tour.tier') + ' ' + lv.chapter.key + ' · ' + lv.id, tour: lv
    });
    return;
  }
  if (UI.daily) {
    UI.startMode(UI.daily.mode, {
      seedLabel: UI.daily.label, rng: RNG(UI.daily.seed), scene: Meta.MODES[UI.daily.mode].scene,
      daily: UI.daily
    });
    return;
  }
  var M = Meta.MODES[UI.curMode];
  var cfg = Meta.modeCfg(UI.curMode);
  UI.startMode(UI.curMode, { scene: M.scene, noAd: !!isRetry });
};

UI.leaveToMenu = function (skipAd) {
  if (UI.game) { UI.game.dropSave(); UI.game.pause(); UI.game.stopAuto(); Save.flush(); }
  Art.BG.setScene('aurora');
  UI.show('menu');
  if (!skipAd) {
    YSDK.showFullscreen(function () {});
  }
};

UI.showAchToast = function (list) {
  if (!list || !list.length) return;
  var names = list.map(function (id) { return ACH_NAME[id] || ''; }).filter(Boolean);
  if (!names.length) return;
  UI.toast(I18N.t('ach.new') + ' ' + names.join(', '), 'gold');
  Sound.play('reward');
  UI.renderAch();
};

UI.maybeAskReview = function () {
  var d = Save.get();
  if (d.reviewAsked) return;
  if (d.wins < 3) return;
  if (d.playTime < 300) return;
  d.reviewAsked = true;
  Save.flush();
  YSDK.requestReview();
};

var STAR_SVG = 'data:image/svg+xml,' + encodeURIComponent(
  '<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 24 24"><defs><linearGradient id="g" x1="0" y1="0" x2="0" y2="1">' +
  '<stop offset="0" stop-color="#fff6dc"/><stop offset=".55" stop-color="#f0c064"/><stop offset="1" stop-color="#b9821f"/>' +
  '</linearGradient></defs><path d="M12 2l3 6.6 7.2.8-5.4 4.9 1.5 7.1L12 17.8 5.7 21.4l1.5-7.1L1.8 9.4 9 8.6z" fill="url(#g)" stroke="#8a5f16" stroke-width=".6"/></svg>');

function pill(label, val) {
  return '<div class="ms-pill"><em>' + label + '</em><b>' + val + '</b></div>';
}
function renderIntoast() { I18N.apply(); }

/* ============================================================
   ПРИВЯЗКА КНОПОК
   ============================================================ */
/* Подсказка о повороте: только узкий портрет и сенсорный ввод */
/* Узкий портрет: советуем повернуть, но НЕ блокируем игру.
   Если карта получилась мельче читаемой, подсказка обязательна:
   в этом случае поле физически неудобно для пальца. */
UI.updateRotate = function () {
  var el = $('#rotate-hint');
  if (!el) return;
  var d = Save.get();
  if (d.rotateDismissed) { el.classList.remove('on'); return; }
  var narrow = window.innerWidth <= 520;
  var portrait = window.innerHeight > window.innerWidth;
  var touch = ('ontouchstart' in window) || navigator.maxTouchPoints > 0;
  if (!(narrow && portrait && touch && UI.cur === 'game')) {
    el.classList.remove('on');
    return;
  }
  /* карта уже читаема — подсказка не нужна, не засоряем экран */
  var cw = UI.game && UI.game.layout ? UI.game.layout.cardW : 99;
  if (cw >= READABLE_CARD) { el.classList.remove('on'); return; }
  el.classList.toggle('on', true);
};

UI.bind = function (game) {
  UI.game = game;
  paintIcons();

  var rotClose = $('#rotate-close');
  if (rotClose) rotClose.addEventListener('click', function (e) {
    e.stopPropagation();
    Save.set({ rotateDismissed: true });
    $('#rotate-hint').classList.remove('on');
  });

  $('#btn-play').addEventListener('click', function () { Sound.unlock(); UI.show('modes'); });
  var cont = $('#btn-continue');
  if (cont) cont.addEventListener('click', function () {
    Sound.unlock();
    if (global.AUREUM && AUREUM.resume && AUREUM.resume()) { UI.hasSavedGame = false; }
    else { UI.show('modes'); }
  });
  $('#btn-daily').addEventListener('click', function () { UI.showDaily(); });
  $('#btn-tour').addEventListener('click', function () { UI.show('tour'); });
  $('#btn-themes').addEventListener('click', function () { UI.show('themes'); });
  $('#btn-ach').addEventListener('click', function () { UI.show('ach'); });
  $('#btn-stats').addEventListener('click', function () { UI.show('stats'); });
  $('#btn-records').addEventListener('click', function () { UI.show('records'); });
  $('#btn-settings').addEventListener('click', function () { UI.show('settings'); });

  $$('[data-back]').forEach(function (b) {
    b.addEventListener('click', function () { Sound.play('ui'); UI.show('menu'); });
  });
  $('#mb-back').addEventListener('click', function () { Sound.play('ui'); UI.show('menu'); });

  /* пауза */
  $('#g-pause').addEventListener('click', function () { UI.pause(); });
  $('#g-menu').addEventListener('click', function () { UI.pause(); });
  $('#g-undo').addEventListener('click', function () { game.undo(); UI.updateHud(); });
  $('#g-hint').addEventListener('click', function () { game.hint(); });
  $('#g-rules').addEventListener('click', function () { UI.showHow(); });
  $('#how-close').addEventListener('click', function () { UI.closeHow(); });
  /* Клик по подложке тоже закрывает — привычно и не требует тянуться
     к кнопке на маленьком экране. */
  $('#ovl-how').addEventListener('click', function (e) {
    if (e.target === this) UI.closeHow();
  });
  $('#g-auto').addEventListener('click', function () {
    var wasFinish = game.finishOn;
    var wasOn = game.autoOn;
    var on = game.toggleAuto();
    if (wasFinish || wasOn) UI.toast(I18N.t('auto.stopped'));
    else if (!on) UI.toast(I18N.t('auto.done'));
    UI.updateHud();
  });
  $('#g-new').addEventListener('click', function () { UI.pause(); });
  $('#g-back-set').addEventListener('click', function () { UI.showBacks(); });
  $('#backs-close').addEventListener('click', function () { closeModal('#ovl-backs'); });

  $('#p-resume').addEventListener('click', function () { UI.resume(); });
  $('#p-undo').addEventListener('click', function () { game.undo(); UI.resume(); UI.updateHud(); });
  var pBonus = $('#p-bonus');
  if (pBonus) pBonus.addEventListener('click', function () { UI.watchBonusStar(pBonus); });
  var btnBonus = $('#btn-bonus');
  if (btnBonus) btnBonus.addEventListener('click', function () { Sound.play('ui'); UI.openBonus(); });
  var bClose = $('#b-close');
  if (bClose) bClose.addEventListener('click', function () { closeModal('#ovl-bonus'); });
  var bWatch = $('#b-watch');
  if (bWatch) bWatch.addEventListener('click', function () {
    UI.watchBonusStar(bWatch, function () {
      if (Save.adBonusLeft() <= 0) closeModal('#ovl-bonus');
    });
  });
  $('#p-new').addEventListener('click', function () { UI.closeAllModals(); UI.nextGame(); });
  $('#p-menu').addEventListener('click', function () {
    UI.confirm(I18N.t('pause.quit'), I18N.t('pause.quitText'), function () {
      UI.closeAllModals();
      game.abandon();
    });
  });

  $('#cf-yes').addEventListener('click', function () {
    var cb = UI.confirmCb;
    closeModal('#ovl-confirm');
    UI.confirmCb = null;
    UI.confirmLabelsReset();
    if (cb) cb();
  });
  $('#cf-no').addEventListener('click', function () {
    closeModal('#ovl-confirm');
    UI.confirmCb = null;
    UI.confirmLabelsReset();
  });

  $('#tp-apply').addEventListener('click', function () {
    if (!UI.previewThemeId) return;
    Save.useTheme(UI.previewThemeId);
    applySettings();
    Sound.play('star');
    UI.toast(I18N.t('themes.applyOk') + ': ' + Art.themeById(UI.previewThemeId).name, 'gold');
    UI.previewTheme(Save.get().theme);
    UI.renderMenu();
  });

  $('#dly-close').addEventListener('click', function () { closeModal('#ovl-daily'); UI.show('menu'); });
  $('#dly-play').addEventListener('click', function () {
    closeModal('#ovl-daily');
    var cfg = Meta.dailyConfig();
    if (cfg.triesLeft <= 0) { UI.toast(I18N.t('daily.attemptsLeft', { n: 0 }), 'bad'); return; }
    Save.dailyUseTry(cfg.key);
    Save.dailyStreakCheck();
    UI.startMode(cfg.mode, {
      seedLabel: cfg.label, rng: RNG(cfg.seed), scene: Meta.MODES[cfg.mode].scene,
      daily: cfg
    });
  });

  /* события игры */
  game.on('change', function () { UI.updateHud(); UI.offerFinish(); });
  game.on('layout', function () { UI.updateHud(); });
  game.on('win', function () { UI.onWin(); });
  game.on('fail', function (r) { UI.onFail(r); });
  game.on('key', function (k) { if (k === 'escape') UI.pause(); if (k === 'new') UI.pause(); });
  game.on('undo', function () { UI.updateHud(); UI.offerFinish(); });
  game.on('auto', function () { UI.updateHud(); });
  game.on('finish', function () { UI.updateHud(); });
  /* Поиск пути крутится по кадрам и может длиться секунды: без надписи
     это выглядит, будто игра зависла. */
  game.on('finish-search', function () { UI.toast(I18N.t('finish.search'), '', 2400); });
  game.on('finish-found', function (n) {
    UI.updateHud();
    UI.toast(I18N.t('finish.found', { n: n }), 'good', 2400);
  });
  /* Пути к победе не нашлось — партия не доиграна, и игрок должен
     знать об этом и сколько карт осталось. */
  game.on('finish-stuck', function (left) {
    UI.updateHud();
    UI.toast(I18N.t('finish.stuck', { n: left }), 'bad', 4200);
  });
  /* ТУПИК. Партия НЕ засчитывается как поражение и НЕ стирается:
     игрок может отменить ход и продолжить. Диалог — три честных
     варианта, а не «вы проиграли». */
  game.on('stuck', function () {
    if (UI.cur !== 'game') return;
    UI.closeAllModals();
    openModal('#ovl-stuck');
    var u = $('#s-undo');
    if (u) u.style.display = game.canUndo() ? '' : 'none';
  });
  $('#s-undo').addEventListener('click', function () {
    closeModal('#ovl-stuck');
    game.stuckShown = false;
    game.undo();
    UI.updateHud();
  });
  $('#s-retry').addEventListener('click', function () {
    closeModal('#ovl-stuck');
    game.stuckShown = false;
    UI.nextGame(true);
  });
  $('#s-menu').addEventListener('click', function () {
    closeModal('#ovl-stuck');
    game.stuckShown = false;
    UI.leaveToMenu(true);
  });
  /* Отказ должен объяснять ПРИЧИНУ и соответствовать режиму. Раньше здесь
   всегда показывалось правило Паука, в том числе в Косынке, где оно
   неверно: игрока, которому отвергли ход, оно сбивало с толку.
   Отдельно — колода джокеров: она принимает только «следующий» номер,
   и общее правило про цвет с рангом тут вообще не о чём.
   Сообщение держится 4 секунды и снимается тапом. */
game.on('invalid', function (why) {
  if (why === 'joker') {
    var want = Deal.klJokerNext(game.state);
    UI.toast(want
      ? I18N.t('invalid.jokerNext', { n: want })
      : I18N.t('invalid.jokerFull'), 'bad', 4000);
    return;
  }
  var spider = game.state && game.state.variant === 'spider';
  UI.toast(I18N.t(spider ? 'invalid.sp' : 'invalid.kl'), 'bad', 4000);
});

/* Подсказка, для которой нет хода, тоже обязана ответить. Раньше
   событие 'hint' уходило в пустоту и кнопка выглядела сломанной.
   Ключ hint.none в проекте уже был — его просто никто не показывал. */
game.on('hint', function (h) {
  if (!h) UI.toast(I18N.t('hint.none'), 'bad', 4000);
});

  /* звук разблокируем первым касанием */
  document.addEventListener('pointerdown', function () { Sound.unlock(); }, { once: true });

  /* окно: звук и состояние (п. 1.3, 1.14) */
  window.addEventListener('resize', function () { game.resize(); UI.updateHud(); UI.updateRotate(); });
  window.addEventListener('orientationchange', function () {
    setTimeout(function () { game.resize(); UI.updateHud(); UI.updateRotate(); }, 260);
  });
  window.addEventListener('popstate', function () {
    if (UI.cur === 'game') UI.pause();
  });
  /* пауза эмбиент-пэда в фоне */
  setInterval(function () { Sound.tick(); }, 900);
};

UI.pause = function () {
  if (UI.cur !== 'game') return;
  UI.game.pause();
  var g = UI.game;
  $('#pause-stats').innerHTML =
    pill(I18N.t('win.moves'), g.moves) +
    pill(I18N.t('win.time'), Meta.fmtTime(g.elapsed)) +
    (g.limit ? pill(I18N.t('lose.moveLimit'), g.moves + '/' + g.limit) : '');
  var ub = $('#p-undo');
  ub.style.display = g.canUndo() ? '' : 'none';
  UI.updateAdBonusButtons();
  openModal('#ovl-pause');
};

UI.resume = function () {
  UI.closeAllModals();
  if (UI.cur === 'game') {
    UI.game.start();
    YSDK.gameplayStart();
    /* вернулись к партии, где все карты уже открыты */
    UI.offerFinish();
  }
};

UI.showDaily = function () {
  var cfg = Meta.dailyConfig();
  $('#dly-date').textContent = cfg.key;
  var card = $('#dly-card');
  var cv = document.createElement('canvas');
  var dpr = Math.min(window.devicePixelRatio || 1, 2);
  cv.width = 132 * dpr; cv.height = 186 * dpr;
  var ctx = cv.getContext('2d');
  ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
  var th = Art.themeById(Save.get().theme);
  var g = ctx.createLinearGradient(0, 0, 132, 186);
  g.addColorStop(0, th.backA); g.addColorStop(1, th.backB);
  ctx.fillStyle = g; ctx.fillRect(0, 0, 132, 186);
  var M = Meta.MODES[cfg.mode];
  ctx.fillStyle = th.accent3;
  ctx.font = '600 15px Georgia, serif';
  ctx.textAlign = 'center';
  ctx.fillText(I18N.t(M.name), 66, 42);
  ctx.font = '600 11px system-ui, sans-serif';
  ctx.fillStyle = th.accent;
  ctx.fillText(I18N.t(M.sub), 66, 62);
  Art.drawCard(ctx, 13, 2, false, 36, 74, 60, 84, { theme: th.id });
  card.innerHTML = '';
  cv.style.width = '100%'; cv.style.height = '100%';
  card.appendChild(cv);

  var st = $('#dly-streak');
  var s = Save.get();
  var html = '';
  for (var i = 0; i < 7; i++) {
    var on = s.dayStreak >= (7 - i);
    html += '<div class="dsq' + (on ? ' on' : '') + (i === 6 ? ' today' : '') + '">' + (7 - i) + '</div>';
  }
  st.innerHTML = html + '<div class="dsq" style="width:auto;padding:0 10px">' + I18N.t('daily.streakOf', { n: s.dayStreak }) + '</div>';

  var btn = $('#dly-play');
  if (cfg.done) { btn.disabled = true; btn.textContent = I18N.t('daily.alreadyPlayed'); }
  else if (cfg.triesLeft <= 0) { btn.disabled = true; btn.textContent = I18N.t('daily.attemptsLeft', { n: 0 }); }
  else { btn.disabled = false; btn.textContent = I18N.t('daily.play') + ' (' + cfg.triesLeft + ')'; }

  openModal('#ovl-daily');
};

/* Заполняется из main.js: единственный источник версии — там */
UI.VERSION = '—';
global.UI = UI;
global.paintIcons = paintIcons;
})(window);