// Procedural sound synthesizer using Web Audio API. Fully safe: never throws even without user interaction.

export function createAudio() {
  let ctx = null;
  let engineOsc = null;
  let engineGain = null;
  let isMuted = false;

  function initCtx() {
    if (ctx) return true;
    try {
      const AudioCtx = window.AudioContext || window.webkitAudioContext;
      if (!AudioCtx) return false;
      ctx = new AudioCtx();
      return true;
    } catch {
      return false;
    }
  }

  function startEngine() {
    if (!initCtx() || engineOsc) return;
    try {
      if (ctx.state === 'suspended') {
        ctx.resume().catch(() => {});
      }
      engineOsc = ctx.createOscillator();
      engineGain = ctx.createGain();

      engineOsc.type = 'sawtooth';
      engineOsc.frequency.setValueAtTime(65, ctx.currentTime);
      engineGain.gain.setValueAtTime(0.04, ctx.currentTime);

      const filter = ctx.createBiquadFilter();
      filter.type = 'lowpass';
      filter.frequency.setValueAtTime(280, ctx.currentTime);

      engineOsc.connect(filter);
      filter.connect(engineGain);
      engineGain.connect(ctx.destination);
      engineOsc.start();
    } catch {
      // Audio failures must be safely caught
    }
  }

  function updateEngine(throttle, speedRatio) {
    if (!engineOsc || !engineGain || !ctx) return;
    try {
      const targetFreq = 55 + throttle * 90 + speedRatio * 30;
      const targetGain = isMuted ? 0 : 0.02 + throttle * 0.05;
      engineOsc.frequency.setTargetAtTime(targetFreq, ctx.currentTime, 0.08);
      engineGain.gain.setTargetAtTime(targetGain, ctx.currentTime, 0.08);
    } catch {}
  }

  function stopEngine() {
    if (!engineGain || !ctx) return;
    try {
      engineGain.gain.setTargetAtTime(0, ctx.currentTime, 0.05);
    } catch {}
  }

  function playTone(freq, duration, type = 'sine', volume = 0.15) {
    if (!initCtx() || isMuted) return;
    try {
      if (ctx.state === 'suspended') ctx.resume().catch(() => {});
      const osc = ctx.createOscillator();
      const gain = ctx.createGain();
      osc.type = type;
      osc.frequency.setValueAtTime(freq, ctx.currentTime);
      gain.gain.setValueAtTime(volume, ctx.currentTime);
      gain.gain.exponentialRampToValueAtTime(0.001, ctx.currentTime + duration);
      osc.connect(gain);
      gain.connect(ctx.destination);
      osc.start();
      osc.stop(ctx.currentTime + duration);
    } catch {}
  }

  return {
    ensureContext() {
      initCtx();
      if (ctx && ctx.state === 'suspended') {
        ctx.resume().catch(() => {});
      }
    },

    startEngine,
    updateEngine,
    stopEngine,

    playRingChime() {
      // Cheerful rising two-tone chime
      playTone(523.25, 0.18, 'triangle', 0.2); // C5
      setTimeout(() => playTone(783.99, 0.28, 'triangle', 0.25), 90); // G5
    },

    playTouchdown() {
      // Tire friction chirp followed by pleasant landing chord
      playTone(330, 0.25, 'sine', 0.2);
      setTimeout(() => playTone(659.25, 0.4, 'triangle', 0.22), 120);
    },

    playDamageHit() {
      playTone(110, 0.25, 'sawtooth', 0.28);
    },

    playCrashThud() {
      stopEngine();
      if (!initCtx() || isMuted) return;
      try {
        if (ctx.state === 'suspended') ctx.resume().catch(() => {});
        const osc = ctx.createOscillator();
        const gain = ctx.createGain();
        osc.type = 'sawtooth';
        osc.frequency.setValueAtTime(140, ctx.currentTime);
        osc.frequency.exponentialRampToValueAtTime(24, ctx.currentTime + 0.6);
        gain.gain.setValueAtTime(0.4, ctx.currentTime);
        gain.gain.exponentialRampToValueAtTime(0.001, ctx.currentTime + 0.7);
        osc.connect(gain);
        gain.connect(ctx.destination);
        osc.start();
        osc.stop(ctx.currentTime + 0.75);
      } catch {}
    },
  };
}
