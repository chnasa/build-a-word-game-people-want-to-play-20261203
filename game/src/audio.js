// WORDKEEPER sound: every note is synthesized with WebAudio — no audio
// files, no downloads. Pitch wobbles a few percent per play (seeded by the
// world rng where it matters) so the same sound never repeats exactly.

import { saveMuted } from './world.js';

export function createAudio(world) {
  const audio = {
    ctx: null,
    muted: world.muted,
  };

  function context() {
    if (audio.ctx) return audio.ctx;
    try {
      const Ctx = window.AudioContext || window.webkitAudioContext;
      if (!Ctx) return null;
      audio.ctx = new Ctx();
    } catch {
      return null;
    }
    return audio.ctx;
  }

  // One short oscillator note. `when` is a delay in seconds from now.
  function note(freq, seconds, type = 'sine', gain = 0.12, when = 0) {
    if (audio.muted) return;
    const ctx = context();
    if (!ctx || ctx.state === 'suspended') return;
    const t0 = ctx.currentTime + when;
    const osc = ctx.createOscillator();
    const amp = ctx.createGain();
    osc.type = type;
    osc.frequency.value = freq;
    amp.gain.setValueAtTime(0, t0);
    amp.gain.linearRampToValueAtTime(gain, t0 + 0.012);
    amp.gain.exponentialRampToValueAtTime(0.0001, t0 + seconds);
    osc.connect(amp);
    amp.connect(ctx.destination);
    osc.start(t0);
    osc.stop(t0 + seconds + 0.05);
  }

  function wobble(base) {
    return base * (1 + (world.rng.next() - 0.5) * 0.12);
  }

  audio.unlock = () => {
    const ctx = context();
    if (ctx && ctx.state === 'suspended') ctx.resume().catch(() => {});
  };

  audio.tick = (pitch = 1) => {
    note(wobble(660 * pitch), 0.07, 'triangle', 0.07);
  };

  audio.goodWord = (chain) => {
    // A rising chime; longer chains climb higher.
    const base = [523, 659, 784, 1047];
    const steps = Math.min(base.length, 2 + chain);
    for (let i = 0; i < steps; i++) note(wobble(base[i]), 0.22, 'sine', 0.11, i * 0.07);
    note(wobble(1319), 0.3, 'sine', 0.06, steps * 0.07);
  };

  audio.badWord = () => {
    note(wobble(160), 0.16, 'sawtooth', 0.06);
    note(wobble(120), 0.2, 'sawtooth', 0.05, 0.08);
  };

  audio.levelUp = () => {
    [392, 523, 659, 784].forEach((f, i) => note(wobble(f), 0.2, 'triangle', 0.1, i * 0.08));
  };

  audio.gameOver = () => {
    [392, 330, 262, 196].forEach((f, i) => note(f, 0.35, 'sine', 0.1, i * 0.16));
  };

  audio.startJingle = () => {
    note(523, 0.12, 'triangle', 0.09);
    note(784, 0.18, 'triangle', 0.09, 0.09);
  };

  audio.toggleMute = () => {
    audio.muted = !audio.muted;
    world.muted = audio.muted;
    saveMuted(audio.muted);
  };

  return audio;
}
