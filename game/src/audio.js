// Bramble & Bloom — small synthesised sounds, no audio files: a soft
// thup for planting, a splash of noise for water, a pluck for harvest,
// a coin ding, and a short jingle when a day ends. Everything runs
// through one AudioContext, created on the first user gesture.

export function createAudio() {
  let ctx = null;
  let muted = false;

  function ensure() {
    if (ctx === null) {
      const AC = window.AudioContext || window.webkitAudioContext;
      if (!AC) return null;
      ctx = new AC();
    }
    if (ctx.state === 'suspended') void ctx.resume();
    return ctx;
  }

  function tone(freq, dur, type = 'sine', gain = 0.12, when = 0) {
    const c = ensure();
    if (c === null || muted) return;
    const t0 = c.currentTime + when;
    const osc = c.createOscillator();
    const g = c.createGain();
    osc.type = type;
    osc.frequency.setValueAtTime(freq, t0);
    g.gain.setValueAtTime(0, t0);
    g.gain.linearRampToValueAtTime(gain, t0 + 0.01);
    g.gain.exponentialRampToValueAtTime(0.0001, t0 + dur);
    osc.connect(g).connect(c.destination);
    osc.start(t0);
    osc.stop(t0 + dur + 0.05);
  }

  function noise(dur, gain = 0.15, freq = 1200, when = 0) {
    const c = ensure();
    if (c === null || muted) return;
    const t0 = c.currentTime + when;
    const len = Math.max(1, Math.floor(c.sampleRate * dur));
    const buf = c.createBuffer(1, len, c.sampleRate);
    const data = buf.getChannelData(0);
    for (let i = 0; i < len; i += 1) data[i] = (Math.random() * 2 - 1) * (1 - i / len);
    const src = c.createBufferSource();
    src.buffer = buf;
    const filter = c.createBiquadFilter();
    filter.type = 'bandpass';
    filter.frequency.value = freq;
    filter.Q.value = 0.8;
    const g = c.createGain();
    g.gain.value = gain;
    src.connect(filter).connect(g).connect(c.destination);
    src.start(t0);
  }

  return {
    unlock() { ensure(); },
    get muted() { return muted; },
    toggleMute() { muted = !muted; return muted; },
    plant() { tone(180, 0.12, 'triangle', 0.14); noise(0.08, 0.06, 500); },
    water() { noise(0.45, 0.16, 1400); tone(320, 0.3, 'sine', 0.04); },
    harvest() { tone(520, 0.1, 'triangle', 0.12); tone(780, 0.14, 'triangle', 0.1, 0.07); },
    coin() { tone(1320, 0.12, 'sine', 0.1); tone(1760, 0.18, 'sine', 0.08, 0.08); },
    buy() { tone(660, 0.08, 'square', 0.06); tone(880, 0.1, 'square', 0.05, 0.06); },
    error() { tone(140, 0.16, 'sawtooth', 0.07); },
    weed() { noise(0.12, 0.1, 800); tone(240, 0.08, 'triangle', 0.08, 0.02); },
    dayEnd() {
      [523, 659, 784, 1047].forEach((f, i) => tone(f, 0.22, 'triangle', 0.1, i * 0.11));
    },
    click() { tone(440, 0.05, 'square', 0.04); },
  };
}
