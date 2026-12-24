/* ============================================================
   AUREUM — стартовый экран версии для Пикабу Игр
   Показывает возрастную категорию, условия и политику
   конфиденциальности до первого запуска. Документ открывается
   внутри страницы: внешних переходов нет, только почта поддержки.
   ============================================================ */
(function () {
'use strict';

var CONSENT_KEY = 'aureum_pkb_consent_v1';
var docEl = null;

function T(key) {
  try { return I18N.t(key); } catch (e) { return key; }
}
function $(id) { return document.getElementById(id); }

function closeDoc() {
  if (!docEl) return;
  var d = docEl;
  docEl = null;
  if (d.parentNode) d.parentNode.removeChild(d);
  var gateEl = $('pkb-gate');
  if (gateEl) gateEl.style.visibility = '';
  var opening = d._opener;
  if (opening && opening.focus) {
    try { opening.focus({ preventScroll: true }); } catch (e) { try { opening.focus(); } catch (e2) {} }
  }
}

function showDoc(toSupport, opener) {
  if (docEl) return;
  var d = document.createElement('div');
  d.className = 'ovl pkb-doc on';
  d.setAttribute('role', 'dialog');
  d.setAttribute('aria-modal', 'true');
  d._opener = opener || null;
  d.innerHTML =
    '<div class="modal pkb-doc-modal">' +
      '<button class="pkb-doc-close" type="button" aria-label="' + T('gate.close') + '">×</button>' +
      '<div class="pkb-doc-body" tabindex="0">' + (window.PKB_PRIVACY_HTML || '') + '</div>' +
      '<div class="pkb-doc-foot"><button class="btn btn-gold pkb-doc-ok" type="button">' + T('gate.ok') + '</button></div>' +
    '</div>';
  document.body.appendChild(d);
  docEl = d;

  var gateEl = $('pkb-gate');
  if (gateEl && gateEl.classList.contains('on')) gateEl.style.visibility = 'hidden';

  var close = d.querySelector('.pkb-doc-close');
  var ok = d.querySelector('.pkb-doc-ok');
  close.addEventListener('click', closeDoc);
  ok.addEventListener('click', closeDoc);
  d.addEventListener('click', function (e) { if (e.target === d) closeDoc(); });

  if (toSupport) {
    var body = d.querySelector('.pkb-doc-body');
    var sup = body && body.querySelector('#pkb-support');
    if (sup) {
      sup.classList.add('pkb-doc-hit');
      try { sup.scrollIntoView({ block: 'start' }); } catch (e) { try { sup.scrollIntoView(); } catch (e2) {} }
    }
  }
  try { close.focus({ preventScroll: true }); } catch (e) { try { close.focus(); } catch (e2) {} }
}

function agreed() {
  try { return localStorage.getItem(CONSENT_KEY) === '1'; } catch (e) { return false; }
}
function remember() {
  try { localStorage.setItem(CONSENT_KEY, '1'); } catch (e) {}
}

function buildGate() {
  var d = document.createElement('div');
  d.id = 'pkb-gate';
  d.className = 'ovl pkb-gate';
  d.setAttribute('role', 'dialog');
  d.setAttribute('aria-modal', 'true');
  d.setAttribute('aria-labelledby', 'pkb-gate-title');
  d.innerHTML =
    '<div class="modal pkb-modal">' +
      '<div class="pkb-emblem" aria-hidden="true"></div>' +
      '<h2 class="pkb-title" id="pkb-gate-title">' + T('gate.title') + '</h2>' +
      '<p class="pkb-lead">' + T('gate.lead') + '</p>' +
      '<ul class="pkb-list">' +
        '<li><span class="pkb-age">6+</span><span>' + T('gate.age') + '</span></li>' +
      '</ul>' +
      '<p class="pkb-legal">' + T('gate.legal') + '</p>' +
      '<div class="pkb-actions">' +
        '<button class="btn btn-gold btn-xl" id="pkb-gate-play" type="button">' + T('gate.play') + '</button>' +
        '<div class="pkb-links">' +
          '<button class="btn btn-teal btn-sm" id="pkb-gate-privacy" type="button">' + T('gate.privacy') + '</button>' +
          '<button class="btn btn-steel btn-sm" id="pkb-gate-support" type="button">' + T('gate.support') + '</button>' +
        '</div>' +
      '</div>' +
    '</div>';
  document.body.appendChild(d);

  $('pkb-gate-play').addEventListener('click', function () {
    remember();
    d.classList.remove('on');
    try {
      if (window.Sound) { Sound.unlock(); Sound.play('click'); }
    } catch (e) {}
  });
  $('pkb-gate-privacy').addEventListener('click', function () { showDoc(false, this); });
  $('pkb-gate-support').addEventListener('click', function () { showDoc(true, this); });
  return d;
}

function gateOpen() {
  var g = $('pkb-gate');
  return !!(g && g.classList.contains('on')) || !!docEl;
}

/* Пока открыто окно входа или документ, клавиатура не должна управлять
   игрой. Кнопки самого окна остаются доступны с клавиатуры. */
window.addEventListener('keydown', function (e) {
  if (!gateOpen()) return;
  if (e.key === 'Escape' && docEl) {
    e.preventDefault();
    closeDoc();
    e.stopImmediatePropagation();
    return;
  }
  var t = e.target;
  var inModal = t && t.closest && t.closest('#pkb-gate, .pkb-doc');
  if (!inModal) {
    e.preventDefault();
    e.stopImmediatePropagation();
  }
}, true);

function start() {
  var g = buildGate();
  if (!agreed()) g.classList.add('on');

  var ver = $('set-version');
  if (ver && window.UI && UI.VERSION) ver.textContent = 'v' + UI.VERSION;
  var privacy = $('set-privacy');
  var support = $('set-support');
  if (privacy) privacy.addEventListener('click', function () { showDoc(false, this); });
  if (support) support.addEventListener('click', function () { showDoc(true, this); });

  window.Pkb = window.Pkb || {};
  window.Pkb.gateOpen = gateOpen;
}

if (document.readyState === 'loading') {
  document.addEventListener('DOMContentLoaded', start);
} else {
  start();
}

})();
