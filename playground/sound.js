/* Zero-dependency low-latency Web Audio sound synthesizer for Mahjong table feedback.
   Pre-warms AudioContext on pointerdown/keydown and caches percussive noise buffer
   for crisp, lag-free tile clacks. Safely no-ops in headless / Node VM environments. */
(function (global) {
  'use strict';

  const KEY = 'mj-sound-enabled';
  let ctx = null;
  let noiseBuf = null;
  let silentBuf = null;
  let lastActiveMs = 0;
  let enabled = true;

  try {
    const saved = global.localStorage && global.localStorage.getItem(KEY);
    if (saved === '0') enabled = false;
  } catch (_) {}

  function createContext() {
    const AudioCtx = global.AudioContext || global.webkitAudioContext;
    if (typeof AudioCtx !== 'function') return null;
    try {
      return new AudioCtx({ latencyHint: 'interactive' });
    } catch (_) {
      try {
        return new AudioCtx();
      } catch (__) {
        return null;
      }
    }
  }

  function ensureBuffers(ac) {
    if (!noiseBuf || noiseBuf.sampleRate !== ac.sampleRate) {
      const length = Math.max(1, Math.floor(ac.sampleRate * 0.028));
      const buf = ac.createBuffer(1, length, ac.sampleRate);
      const data = buf.getChannelData(0);
      for (let i = 0; i < length; i++) {
        data[i] = (Math.random() * 2 - 1) * Math.exp(-i / (length * 0.2));
      }
      noiseBuf = buf;
    }
    if (!silentBuf || silentBuf.sampleRate !== ac.sampleRate) {
      silentBuf = ac.createBuffer(1, 1, ac.sampleRate);
    }
  }

  function ensureContext() {
    if (!enabled) return null;
    try {
      if (!ctx) {
        ctx = createContext();
        if (!ctx) return null;
      }
      if (ctx.state === 'suspended' && typeof ctx.resume === 'function') {
        ctx.resume().catch(() => {});
      }
      ensureBuffers(ctx);
      return ctx;
    } catch (_) {
      return null;
    }
  }

  // Pre-warm audio pipeline on pointerdown/touchstart/keydown BEFORE click fires,
  // eliminating AudioContext cold-start & macOS coreaudiod idle wake-up lag.
  function warmup() {
    const ac = ensureContext();
    if (!ac) return;
    const nowMs = Date.now();
    if (nowMs - lastActiveMs > 1500 && silentBuf) {
      try {
        const src = ac.createBufferSource();
        src.buffer = silentBuf;
        src.connect(ac.destination);
        src.start(0);
      } catch (_) {}
      lastActiveMs = nowMs;
    }
  }

  function tone(ac, freq, duration, type, gainPeak, delay, attackSec) {
    const now = ac.currentTime + (delay || 0);
    const atk = attackSec !== undefined ? attackSec : 0.002;
    const osc = ac.createOscillator();
    const gain = ac.createGain();
    osc.type = type || 'triangle';
    osc.frequency.setValueAtTime(freq, now);
    gain.gain.setValueAtTime(0.0001, now);
    gain.gain.exponentialRampToValueAtTime(Math.max(0.0002, gainPeak), now + atk);
    gain.gain.exponentialRampToValueAtTime(0.0001, now + Math.max(duration, atk + 0.005));
    osc.connect(gain);
    gain.connect(ac.destination);
    osc.start(now);
    osc.stop(now + duration + 0.01);
  }

  function clack(ac, freq, gainPeak, delay) {
    const now = ac.currentTime + (delay || 0);
    const f = freq || 1350;
    const peak = gainPeak || 0.15;
    if (noiseBuf) {
      const noise = ac.createBufferSource();
      noise.buffer = noiseBuf;
      const filter = ac.createBiquadFilter();
      filter.type = 'bandpass';
      filter.frequency.setValueAtTime(f, now);
      filter.Q.setValueAtTime(2.0, now);
      const gain = ac.createGain();
      gain.gain.setValueAtTime(peak, now);
      gain.gain.exponentialRampToValueAtTime(0.0001, now + 0.028);
      noise.connect(filter);
      filter.connect(gain);
      gain.connect(ac.destination);
      noise.start(now);
    }
    tone(ac, f * 0.44, 0.038, 'triangle', peak * 0.5, delay || 0, 0.001);
  }

  function play(kind, delaySec) {
    const ac = ensureContext();
    if (!ac) return;
    const d = typeof delaySec === 'number' && delaySec > 0 ? delaySec : 0;
    lastActiveMs = Date.now();
    try {
      if (kind === 'select') {
        clack(ac, 1900, 0.065, d);
      } else if (kind === 'draw') {
        clack(ac, 1320, 0.075, d);
      } else if (kind === 'discard') {
        clack(ac, 980, 0.16, d);
      } else if (kind === 'discard-bot') {
        clack(ac, 1220, 0.115, d);
      } else if (kind === 'prompt') {
        tone(ac, 587.33, 0.11, 'sine', 0.07, d, 0.003);
        tone(ac, 783.99, 0.15, 'sine', 0.07, d + 0.07, 0.003);
      } else if (kind === 'claim') {
        clack(ac, 1400, 0.14, d);
        tone(ac, 523.25, 0.11, 'triangle', 0.08, d + 0.015, 0.002);
        tone(ac, 659.25, 0.15, 'triangle', 0.08, d + 0.08, 0.002);
      } else if (kind === 'win') {
        [523.25, 659.25, 783.99, 1046.5].forEach((f, idx) => {
          tone(ac, f, 0.24, 'triangle', 0.09, d + idx * 0.085, 0.003);
        });
      } else if (kind === 'unbox') {
        [440, 554.37, 659.25, 880].forEach((f, idx) => {
          tone(ac, f, 0.18, 'sine', 0.08, d + idx * 0.065, 0.003);
        });
      } else if (kind === 'ssr') {
        [523.25, 659.25, 783.99, 987.77, 1174.66, 1567.98].forEach((f, idx) => {
          tone(ac, f, 0.34, 'triangle', 0.095, d + idx * 0.07, 0.003);
        });
      }
    } catch (_) {}
  }

  function isEnabled() {
    return enabled;
  }

  function setEnabled(next) {
    enabled = !!next;
    try {
      if (global.localStorage) global.localStorage.setItem(KEY, enabled ? '1' : '0');
    } catch (_) {}
    if (enabled) play('select');
    return enabled;
  }

  function toggle() {
    return setEnabled(!enabled);
  }

  if (typeof global.addEventListener === 'function') {
    const onGesture = () => warmup();
    ['pointerdown', 'touchstart', 'keydown'].forEach(ev => {
      try {
        global.addEventListener(ev, onGesture, { capture: true, passive: true });
      } catch (_) {}
    });
  }

  const api = { play, warmup, isEnabled, setEnabled, toggle };
  global.MahjongSound = api;
  if (typeof module !== 'undefined' && module.exports) {
    module.exports = api;
  }
})(typeof globalThis !== 'undefined' ? globalThis : window);
