/* ============================================================
   AUREUM — звук
   Полностью синтезируется через WebAudio: ни одного внешнего файла.
   Эмбиент-пэд + короткие эффекты. По требованию 1.3 Яндекс Игр звук
   глушится при потере фокуса.
   ============================================================ */
(function (global) {
'use strict';

var NOTE = { C: 261.63, D: 293.66, E: 329.63, F: 349.23, G: 392.0, A: 440.0, B: 493.88 };

/* тёплая пад-прогрессия: три аккорда по кругу */
var PROG = [
  [NOTE.E / 4, NOTE.B / 4, NOTE.E / 4 * 1.5],
  [NOTE.C / 4, NOTE.G / 4, NOTE.C / 4 * 1.5],
  [NOTE.A / 4 * 0.75, NOTE.E / 4, NOTE.A / 4 * 1.2],
  [NOTE.G / 4 * 0.75, NOTE.D / 4 * 0.75, NOTE.G / 4 * 1.25]
];

function Audio() {
  this.ctx = null;
  this.ready = false;
  this.musicVol = 0.42;
  this.sfxVol = 0.72;
  this.suspended = false;
  this.started = false;
  this.chordIdx = 0;
  this.nextChord = 0;
  this.muted = false;
  var self = this;

  this._onVis = function () { self.setSuspended(document.hidden); };
}

Audio.prototype.init = function () {
  if (this.ctx) return this.ctx;
  var AC = global.AudioContext || global.webkitAudioContext;
  if (!AC) return null;
  try { this.ctx = new AC(); } catch (e) { return null; }

  var ctx = this.ctx;
  this.master = ctx.createGain();
  this.master.gain.value = 0.9;
  this.master.connect(ctx.destination);

  /* мягкая реверберация из сгенерированного импульса */
  this.verb = ctx.createConvolver();
  this.verb.buffer = this.makeIR(2.6, 2.4);
  this.verbGain = ctx.createGain();
  this.verbGain.gain.value = 0.32;
  this.verb.connect(this.verbGain);
  this.verbGain.connect(this.master);

  this.musicGain = ctx.createGain();
  this.musicGain.gain.value = 0;
  this.musicGain.connect(this.master);

  this.musicBus = ctx.createGain();
  this.musicBus.gain.value = 1;
  this.musicBus.connect(this.musicGain);
  this.musicBus.connect(this.verb);

  this.sfxBus = ctx.createGain();
  this.sfxBus.gain.value = 1;
  this.sfxBus.connect(this.master);
  this.sfxBus.connect(this.verb);

  this.ready = true;
  return ctx;
};

Audio.prototype.makeIR = function (dur, decay) {
  var ctx = this.ctx, rate = ctx.sampleRate, len = Math.floor(rate * dur);
  var buf = ctx.createBuffer(2, len, rate);
  for (var ch = 0; ch < 2; ch++) {
    var d = buf.getChannelData(ch);
    for (var i = 0; i < len; i++) {
      var t = i / len;
      d[i] = (Math.random() * 2 - 1) * Math.pow(1 - t, decay) * 0.6;
    }
  }
  return buf;
};

/* Браузеры требуют жеста пользователя перед стартом звука */
Audio.prototype.unlock = function () {
  if (!this.init()) return;
  if (this.ctx.state === 'suspended') {
    var p = this.ctx.resume();
    if (p && p.catch) p.catch(function () {});
  }
  this.started = true;
  this.applyVolumes();
  this.startPad();
};

Audio.prototype.applyVolumes = function () {
  if (!this.ready) return;
  var m = this.muted ? 0 : 1;
  this.musicGain.gain.value = m * this.musicVol * 0.5;
  this.sfxBus.gain.value = m * this.sfxVol;
};

Audio.prototype.setMusic = function (v) { this.musicVol = clamp01(v); this.applyVolumes(); this.rampMusic(); };
Audio.prototype.setSfx = function (v) { this.sfxVol = clamp01(v); this.applyVolumes(); };
function clamp01(v) { v = Number(v); return isFinite(v) ? Math.max(0, Math.min(1, v)) : 0; }

/* ---------- эмбиент-пэд ---------- */
Audio.prototype.startPad = function () {
  if (!this.ready || this.padOn) return;
  this.padOn = true;
  this.rampMusic();
  this.nextChord = this.ctx.currentTime + 0.4;
};

Audio.prototype.rampMusic = function () {
  if (!this.ready) return;
  var t = this.ctx.currentTime;
  var g = (this.muted || !this.padOn) ? 0 : this.musicVol * 0.42;
  try {
    this.musicGain.gain.cancelScheduledValues(t);
    this.musicGain.gain.setValueAtTime(this.musicGain.gain.value, t);
    this.musicGain.gain.linearRampToValueAtTime(g, t + 2.5);
  } catch (e) {}
};

Audio.prototype.tick = function () {
  if (!this.ready || !this.padOn) return;
  var ctx = this.ctx;
  if (ctx.currentTime < this.nextChord) return;
  this.nextChord = ctx.currentTime + 7.5;
  this.playChord(PROG[this.chordIdx % PROG.length]);
  this.chordIdx++;
};

Audio.prototype.playChord = function (notes) {
  var ctx = this.ctx, t = ctx.currentTime;
  /* мягкий фильтр с медленным дыханием */
  var filt = ctx.createBiquadFilter();
  filt.type = 'lowpass';
  filt.frequency.value = 780;
  filt.Q.value = 0.7;
  var lfo = ctx.createOscillator(), lg = ctx.createGain();
  lfo.frequency.value = 0.045; lg.gain.value = 240;
  lfo.connect(lg); lg.connect(filt.frequency);
  lfo.start(t);
  filt.connect(this.musicBus);

  var self = this;
  for (var i = 0; i < notes.length; i++) {
    var o1 = ctx.createOscillator(), o2 = ctx.createOscillator();
    var g1 = ctx.createGain(), g2 = ctx.createGain();
    o1.type = 'sine'; o2.type = 'triangle';
    o1.frequency.value = notes[i];
    o2.frequency.value = notes[i] * 1.0035;
    var amp = 0.10 / (1 + i * 0.35);
    g1.gain.value = 0; g2.gain.value = 0;
    g1.gain.setValueAtTime(0, t);
    g1.gain.linearRampToValueAtTime(amp, t + 2.6);
    g1.gain.linearRampToValueAtTime(amp * 0.7, t + 5.2);
    g1.gain.linearRampToValueAtTime(0, t + 7.4);
    g2.gain.setValueAtTime(0, t);
    g2.gain.linearRampToValueAtTime(amp * 0.42, t + 3.0);
    g2.gain.linearRampToValueAtTime(0, t + 7.4);
    o1.connect(g1); o2.connect(g2);
    g1.connect(filt); g2.connect(filt);
    o1.start(t); o2.start(t);
    o1.stop(t + 7.6); o2.stop(t + 7.6);
    o1.onended = function () { try { lfo.stop(); } catch (e) {} };
  }
};

/* ---------- короткие эффекты ---------- */
Audio.prototype.tone = function (opts) {
  if (!this.ready) return;
  var ctx = this.ctx, t = ctx.currentTime + (opts.delay || 0);
  var o = ctx.createOscillator(), g = ctx.createGain();
  o.type = opts.type || 'sine';
  o.frequency.setValueAtTime(opts.f0, t);
  if (opts.f1 !== undefined) {
    if (opts.f1 > opts.f0) o.frequency.exponentialRampToValueAtTime(opts.f1, t + opts.dur);
    else o.frequency.exponentialRampToValueAtTime(Math.max(20, opts.f1), t + opts.dur);
  }
  var peak = (opts.gain === undefined ? 0.3 : opts.gain);
  g.gain.setValueAtTime(0.0001, t);
  g.gain.exponentialRampToValueAtTime(peak, t + (opts.atk || 0.006));
  g.gain.exponentialRampToValueAtTime(0.0001, t + opts.dur);
  o.connect(g); g.connect(opts.bus || this.sfxBus);
  o.start(t); o.stop(t + opts.dur + 0.05);
};

Audio.prototype.noise = function (opts) {
  if (!this.ready) return;
  var ctx = this.ctx, t = ctx.currentTime + (opts.delay || 0);
  var len = Math.floor(ctx.sampleRate * Math.max(0.03, opts.dur));
  var buf = ctx.createBuffer(1, len, ctx.sampleRate);
  var d = buf.getChannelData(0);
  for (var i = 0; i < len; i++) d[i] = (Math.random() * 2 - 1) * Math.pow(1 - i / len, opts.shape || 2.2);
  var src = ctx.createBufferSource(); src.buffer = buf;
  var f = ctx.createBiquadFilter();
  f.type = opts.filter || 'bandpass';
  f.frequency.setValueAtTime(opts.f0 || 1400, t);
  if (opts.f1) f.frequency.exponentialRampToValueAtTime(opts.f1, t + opts.dur);
  f.Q.value = opts.q || 1.1;
  var g = ctx.createGain();
  g.gain.setValueAtTime(opts.gain === undefined ? 0.2 : opts.gain, t);
  g.gain.exponentialRampToValueAtTime(0.0001, t + opts.dur);
  src.connect(f); f.connect(g); g.connect(this.sfxBus);
  src.start(t);
};

var SFX = {
  place: function (a) {
    a.noise({ dur: 0.10, f0: 900, f1: 260, q: 0.9, gain: 0.16, shape: 3.2 });
    a.tone({ type: 'sine', f0: 210, f1: 120, dur: 0.11, gain: 0.16 });
  },
  flip: function (a) {
    a.noise({ dur: 0.06, f0: 2400, f1: 900, q: 1.6, gain: 0.10, shape: 4 });
  },
  lift: function (a) {
    a.noise({ dur: 0.05, f0: 3200, f1: 1800, q: 2, gain: 0.055, shape: 4 });
  },
  suit: function (a) {
    var base = NOTE.E / 2;
    [0, 4, 7, 12].forEach(function (n, i) {
      a.tone({ type: 'triangle', f0: base * Math.pow(2, n / 12), dur: 0.85, gain: 0.16, delay: i * 0.065, atk: 0.01 });
    });
    a.noise({ dur: 0.5, f0: 5200, f1: 1600, q: 0.7, gain: 0.05, shape: 1.4, delay: 0.02 });
  },
  hint: function (a) {
    a.tone({ type: 'sine', f0: NOTE.A * 1.5, dur: 0.5, gain: 0.13 });
    a.tone({ type: 'sine', f0: NOTE.E * 2, dur: 0.42, gain: 0.08, delay: 0.07 });
  },
  undo: function (a) {
    a.tone({ type: 'triangle', f0: 460, f1: 780, dur: 0.20, gain: 0.11 });
  },
  bad: function (a) {
    a.tone({ type: 'sine', f0: 150, f1: 82, dur: 0.20, gain: 0.20 });
    a.noise({ dur: 0.10, f0: 400, f1: 160, q: 0.8, gain: 0.09, shape: 3 });
  },
  ui: function (a) {
    a.tone({ type: 'sine', f0: 880, dur: 0.05, gain: 0.07 });
  },
  win: function (a) {
    var base = NOTE.C / 2;
    var seq = [0, 4, 7, 12, 16, 19, 24];
    seq.forEach(function (n, i) {
      a.tone({ type: 'triangle', f0: base * Math.pow(2, n / 12), dur: 0.9, gain: 0.15, delay: i * 0.09, atk: 0.01 });
      a.tone({ type: 'sine', f0: base * 2 * Math.pow(2, n / 12), dur: 0.6, gain: 0.07, delay: i * 0.09 + 0.02 });
    });
    a.noise({ dur: 1.6, f0: 6000, f1: 1200, q: 0.5, gain: 0.06, shape: 1.2, delay: 0.1 });
  },
  lose: function (a) {
    var base = NOTE.G / 2;
    [12, 7, 3, 0].forEach(function (n, i) {
      a.tone({ type: 'triangle', f0: base * Math.pow(2, n / 12), dur: 0.7, gain: 0.13, delay: i * 0.13 });
    });
  },
  star: function (a) {
    a.tone({ type: 'sine', f0: NOTE.E * 2, f1: NOTE.E * 3, dur: 0.4, gain: 0.13 });
  },
  reward: function (a) {
    [0, 7, 12].forEach(function (n, i) {
      a.tone({ type: 'triangle', f0: NOTE.C * Math.pow(2, n / 12), dur: 0.6, gain: 0.13, delay: i * 0.08 });
    });
  }
};

Audio.prototype.play = function (name) {
  if (!this.ready || this.suspended) return;
  var f = SFX[name];
  if (f) { try { f(this); } catch (e) {} }
};

/* ---------- приостановка (п. 1.3) ---------- */
Audio.prototype.setSuspended = function (v) {
  this.suspended = !!v;
  if (!this.ctx) return;
  try {
    if (v) { if (this.ctx.state === 'running') this.ctx.suspend(); }
    else if (this.started && this.ctx.state === 'suspended') this.ctx.resume();
  } catch (e) {}
};

Audio.prototype.bindFocus = function () {
  var self = this;
  if (typeof document === 'undefined') return;
  document.addEventListener('visibilitychange', function () { self.setSuspended(document.hidden); });
  global.addEventListener('blur', function () { self.setSuspended(true); });
  global.addEventListener('focus', function () { self.setSuspended(document.hidden); });
  var un = function () { self.unlock(); };
  document.addEventListener('pointerdown', un, { once: true });
  document.addEventListener('keydown', un, { once: true });
  document.addEventListener('touchstart', un, { once: true, passive: true });
};

global.Sound = new Audio();
})(window);