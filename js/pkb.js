/* ============================================================
   AUREUM — интеграция с Пикабу Играми (SDK PkbSDK)
   Интерфейс совместим с YSDK, который вызывает остальной код игры.
   Вне платформы (локально, GitHub Pages, файл) SDK не инициализируется,
   и игра полностью работает на локальном сохранении. На платформе
   прогресс автоматически синхронизируется в облаке PkbSDK.
   ============================================================ */
(function (global) {
'use strict';

var sdk = null;
var CLOUD_KEY = 'save';
var lastPushJson = '';
var pushTimer = 0;
var finishedSinceAd = 0;
var lastAdAt = 0;
var startedSent = false;
var gameLoaded = false;
var storageErrorShown = false;
var startLang = 'ru';
try {
  startLang = String((navigator && navigator.language) || 'ru').toLowerCase().slice(0, 2);
} catch (e) {}

/* Динамическая загрузка SDK: скрипт подключается только на странице
   платформы. При ошибке/таймауте init() спокойно завершается. */
function loadSdkScript() {
  if (global.PkbSDK) return Promise.resolve(global.PkbSDK);
  return new Promise(function (resolve) {
    var done = false;
    function finish(v) { if (!done) { done = true; resolve(v || null); } }
    var s = document.createElement('script');
    s.src = 'https://games.pikabu.ru/sdk/sdk.js';
    s.async = true;
    s.onload = function () { finish(global.PkbSDK); };
    s.onerror = function () { finish(null); };
    setTimeout(function () { finish(global.PkbSDK); }, 7000);
    document.head.appendChild(s);
  });
}

function readCloud() {
  if (!sdk || !sdk.storage) return Promise.resolve(null);
  try {
    var v = sdk.storage.get(CLOUD_KEY);
    if (v && typeof v.then === 'function') {
      return v.then(function (r) {
        return r && typeof r === 'object' ? r : null;
      }).catch(function () { return null; });
    }
    return Promise.resolve(v && typeof v === 'object' ? v : null);
  } catch (e) { return Promise.resolve(null); }
}

function pushNow() {
  if (!sdk || !sdk.storage || typeof global.Save === 'undefined' || !Save.export) return;
  var payload = Save.export();
  if (!payload || !payload.data || !payload.data.updatedAt) return;
  var json;
  try { json = JSON.stringify(payload); } catch (e) { return; }
  if (json === lastPushJson) return;
  lastPushJson = json;
  try {
    var snapshot = JSON.parse(json);
    var r = sdk.storage.set(CLOUD_KEY, snapshot);
    if (r && typeof r.catch === 'function') {
      r.catch(function () { lastPushJson = ''; });
    }
  } catch (e) { lastPushJson = ''; }
}

function schedulePush() {
  if (pushTimer) clearTimeout(pushTimer);
  pushTimer = setTimeout(function () {
    pushTimer = 0;
    pushNow();
  }, 1200);
}

function flushStorage() {
  try {
    if (global.Save && Save.flush && Save.get && Save.get()) Save.flush();
  } catch (e) {}
  if (pushTimer) { clearTimeout(pushTimer); pushTimer = 0; }
  pushNow();
  try {
    if (sdk && sdk.storage && sdk.storage.flush) {
      var r = sdk.storage.flush();
      if (r && typeof r.catch === 'function') r.catch(function () {});
    }
  } catch (e) {}
}

function callGameStarted() {
  if (startedSent || !gameLoaded || !sdk) return;
  startedSent = true;
  try {
    if (typeof sdk.gameStarted === 'function') sdk.gameStarted();
  } catch (e) {}
}

function canShowAd(ad) {
  try {
    if (ad && ad.isSupported === false) return Promise.resolve(false);
    if (!ad || typeof ad.canShow !== 'function') return Promise.resolve(true);
    return Promise.resolve(ad.canShow()).then(function (ok) { return ok !== false; });
  } catch (e) { return Promise.resolve(false); }
}

function shownResult(r) {
  if (!r) return false;
  if (r === true) return true;
  return r.rendered === true;
}

function rewardedResult(r) {
  if (!r) return false;
  if (r === true) return true;
  return r.reward === true;
}

function attachApi(api) {
  sdk = api;
  YSDK.sdk = api;
  YSDK.ready = true;
  YSDK.inPikabu = true;
  try {
    if (api.environment && api.environment.i18n && api.environment.i18n.lang) {
      YSDK.lang = String(api.environment.i18n.lang).toLowerCase().slice(0, 2);
    } else if (api.lang) {
      YSDK.lang = String(api.lang).toLowerCase().slice(0, 2);
    } else if (api.player && api.player.lang) {
      YSDK.lang = String(api.player.lang).toLowerCase().slice(0, 2);
    }
    var pl = api.player || {};
    if (pl.name) YSDK.playerName = String(pl.name);
    if (pl.id) YSDK.uid = String(pl.id);
    if (typeof pl.isAuthorized !== 'undefined') YSDK.authed = !!pl.isAuthorized;
    if (api.on) {
      api.on('userAuthorized', function (p) {
        if (p && p.name) YSDK.playerName = String(p.name);
        if (p && p.id) YSDK.uid = String(p.id);
        if (p && typeof p.isAuthorized !== 'undefined') YSDK.authed = !!p.isAuthorized;
      });
      api.on('storageSaveError', function (reason) {
        if (YSDK.debug && global.console) console.warn('[AUREUM] Pikabu storage:', reason);
        lastPushJson = '';
        if (!storageErrorShown) {
          storageErrorShown = true;
          try {
            if (global.UI && global.I18N && UI.toast) UI.toast(I18N.t('cloud.saveError'), 'bad');
          } catch (e) {}
        }
      });
    }
  } catch (e) {}

  callGameStarted();
  if (global.Save) Save.onWrite = schedulePush;

  readCloud().then(function (cloud) {
    var merged = false;
    if (cloud && global.Save && Save.mergeCloud) {
      try { merged = Save.mergeCloud(cloud); } catch (e) { merged = false; }
    }
    if (merged) {
      try { lastPushJson = JSON.stringify(Save.export()); } catch (e) {}
      if (global.UI && UI.onCloudLoaded) UI.onCloudLoaded();
      return;
    }
    var local = null;
    try { local = Save.get ? Save.get() : null; } catch (e) {}
    if (local && local.updatedAt && (!cloud || (cloud.updatedAt && local.updatedAt > cloud.updatedAt))) {
      pushNow();
    }
  }).catch(function () {});
}

var YSDK = global.YSDK = {
  sdk: null,
  player: null,
  ready: false,
  gameplayOn: false,
  adShowing: false,
  debug: /[?&]debug\b/.test(location.search),
  lang: startLang,
  uid: null,
  playerName: '',
  authed: false,
  inPikabu: false,
  platform: 'pikabu',
  remoteTop: false,
  _initPromise: null,
  _sdkPromise: null,

  init: function () {
    if (this._initPromise) return this._initPromise;
    var self = this;
    this._sdkPromise = new Promise(function (resolve) {
      loadSdkScript().then(function (P) {
        if (!P || typeof P.init !== 'function') { resolve(null); return null; }
        return P.init().then(function (api) {
          if (!api) { resolve(null); return; }
          attachApi(api);
          resolve(api);
        }).catch(function () { resolve(null); });
      }).catch(function () { resolve(null); });
    });

    /* Загрузочный экран не должен зависнуть из-за сети. */
    this._initPromise = new Promise(function (resolve) {
      var done = false;
      function fin() { if (!done) { done = true; resolve(); } }
      setTimeout(fin, 3500);
      self._sdkPromise.then(fin, fin);
    });
    return this._initPromise;
  },

  sdkOrNull: function (retried, then) {
    if (sdk) { if (then) then(); return true; }
    return false;
  },

  hasCloud: function () { return !!(sdk && sdk.storage); },
  hasPlayer: function () { return !!(sdk && sdk.player); },
  isAuthorized: function () {
    try {
      if (!sdk || !sdk.player) return false;
      var a = sdk.player.isAuthorized;
      if (typeof a === 'function') return !!a();
      return !!a || YSDK.authed;
    } catch (e) { return false; }
  },

  openAuth: function () {
    if (!sdk || !sdk.auth || typeof sdk.auth.openAuthDialog !== 'function') {
      return Promise.resolve(false);
    }
    return sdk.auth.openAuthDialog().then(function () {
      var pl = sdk.player || {};
      if (!pl.isAuthorized) return false;
      if (pl.name) YSDK.playerName = String(pl.name);
      if (pl.id) YSDK.uid = String(pl.id);
      return readCloud().then(function (cloud) {
        if (cloud && global.Save && Save.mergeCloud) Save.mergeCloud(cloud);
        return true;
      }).catch(function () { return true; });
    }).catch(function () { return false; });
  },

  openUrl: function (url) {
    if (!url) return;
    try { global.open(url, '_blank', 'noopener'); } catch (e) {}
  },

  /* Таблиц рекордов и липких баннеров в SDK Пикабу нет. */
  reportProgress: function () {},
  getTop: function () { return Promise.resolve(null); },
  getTimeTop: function () { return Promise.resolve(null); },
  getPerfectTop: function () { return Promise.resolve(null); },
  preloadAds: function () {},
  showSticky: function () {},
  hideSticky: function () {},
  watchStickyBanner: function () {},
  shortcutAsk: function () {},
  requestReview: function () {},

  saveCloud: function (data) {
    if (!sdk || !sdk.storage) return;
    if (data && typeof data === 'object') {
      try {
        var payload = (data.data && data.updatedAt) ? data : { updatedAt: Date.now(), data: data };
        lastPushJson = JSON.stringify(payload);
        var r = sdk.storage.set(CLOUD_KEY, payload);
        if (r && typeof r.catch === 'function') r.catch(function () { lastPushJson = ''; });
      } catch (e) { lastPushJson = ''; }
      return;
    }
    pushNow();
  },

  loadingReady: function () {
    gameLoaded = true;
    callGameStarted();
  },
  gameplayStart: function () {
    this.gameplayOn = true;
    try { if (sdk && typeof sdk.gameplayStart === 'function') sdk.gameplayStart(); } catch (e) {}
  },
  gameplayStop: function () {
    this.gameplayOn = false;
    try { if (sdk && typeof sdk.gameplayStop === 'function') sdk.gameplayStop(); } catch (e) {}
  },

  /* Сообщение от игры о завершённой партии: межстраничную рекламу
     можно показать уже после первой партии. Собственный частый
     интервал платформа держит сама (canShow/show). */
  noteGameFinished: function () { finishedSinceAd++; },

  /* Межстраничная реклама. cb(shown) — true, только если ролик был. */
  showFullscreen: function (cb) {
    var self = this, done = false, timer = null;
    function end(shown) {
      if (done) return; done = true;
      if (timer) clearTimeout(timer);
      self.adShowing = false;
      try { if (global.Sound) Sound.setSuspended(false); } catch (e) {}
      if (cb) cb(!!shown);
    }
    if (!sdk || !sdk.ads || !sdk.ads.fullscreen) { end(false); return; }
    if (self.adShowing) { end(false); return; }
    var now = Date.now();
    if (finishedSinceAd < 1 || (lastAdAt && now - lastAdAt < 30000)) { end(false); return; }
    if (!YSDK.debug && global.document && document.visibilityState === 'hidden') { end(false); return; }
    self.adShowing = true;
    self.gameplayStop();
    try { if (global.Sound) Sound.setSuspended(true); } catch (e) {}
    timer = setTimeout(function () { end(false); }, 150000);
    var ad = sdk.ads.fullscreen;
    canShowAd(ad).then(function (ok) {
      if (!ok) { end(false); return; }
      return Promise.resolve(ad.show()).then(function (r) {
        var shown = shownResult(r);
        if (shown) {
          lastAdAt = Date.now();
          finishedSinceAd = 0;
        }
        end(shown);
      });
    }).catch(function () { end(false); });
  },

  /* Поощрительная реклама: награда только при reward === true.
     Вне платформы в отладочном режиме (?debug) ролик имитируется. */
  showRewarded: function (cb) {
    var self = this, done = false, timer = null;
    function end(ok) {
      if (done) return; done = true;
      if (timer) clearTimeout(timer);
      self.adShowing = false;
      try { if (global.Sound) Sound.setSuspended(false); } catch (e) {}
      if (cb) cb(!!ok);
    }
    if (!sdk || !sdk.ads || !sdk.ads.rewarded) {
      end(!!self.debug);
      return;
    }
    if (self.adShowing) { end(false); return; }
    self.adShowing = true;
    self.gameplayStop();
    try { if (global.Sound) Sound.setSuspended(true); } catch (e) {}
    timer = setTimeout(function () { end(false); }, 150000);
    var ad = sdk.ads.rewarded;
    canShowAd(ad).then(function (ok) {
      if (!ok) { end(false); return; }
      return Promise.resolve(ad.show()).then(function (r) {
        end(rewardedResult(r));
      });
    }).catch(function () { end(false); });
  }
};

/* Перед закрытием вкладки отдаём накопленное сохранение в облако. */
global.addEventListener('pagehide', flushStorage);
document.addEventListener('visibilitychange', function () {
  if (document.visibilityState === 'hidden') flushStorage();
});

})(window);
