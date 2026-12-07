// Sound without a single audio file: a whistle, a boot on the ball, the crowd.
// WebAudio oscillators and filtered noise, built on the first gesture so the
// browser never blocks it. Mute lives here too.
export function createAudio() {
  let ctx = null;
  let muted = false;
  let noiseBuf = null;

  function ensure() {
    if (ctx) return ctx;
    try {
      const AC = window.AudioContext || window.webkitAudioContext;
      ctx = new AC();
      noiseBuf = ctx.createBuffer(1, ctx.sampleRate * 1.2, ctx.sampleRate);
      const data = noiseBuf.getChannelData(0);
      for (let i = 0; i < data.length; i += 1) data[i] = Math.random() * 2 - 1;
    } catch {
      ctx = null;
    }
    return ctx;
  }

  function tone(freq, dur, type, gain, slideTo) {
    if (muted || !ensure()) return;
    const t = ctx.currentTime;
    const osc = ctx.createOscillator();
    const g = ctx.createGain();
    osc.type = type;
    osc.frequency.setValueAtTime(freq, t);
    if (slideTo) osc.frequency.exponentialRampToValueAtTime(slideTo, t + dur);
    g.gain.setValueAtTime(gain, t);
    g.gain.exponentialRampToValueAtTime(0.001, t + dur);
    osc.connect(g).connect(ctx.destination);
    osc.start(t);
    osc.stop(t + dur);
  }

  function noise(dur, filterFreq, gain, sweepTo) {
    if (muted || !ensure()) return;
    const t = ctx.currentTime;
    const src = ctx.createBufferSource();
    src.buffer = noiseBuf;
    src.loop = true;
    const filter = ctx.createBiquadFilter();
    filter.type = 'bandpass';
    filter.frequency.setValueAtTime(filterFreq, t);
    if (sweepTo) filter.frequency.exponentialRampToValueAtTime(sweepTo, t + dur);
    const g = ctx.createGain();
    g.gain.setValueAtTime(gain, t);
    g.gain.exponentialRampToValueAtTime(0.001, t + dur);
    src.connect(filter).connect(g).connect(ctx.destination);
    src.start(t);
    src.stop(t + dur);
  }

  return {
    unlock() {
      ensure();
      if (ctx && ctx.state === 'suspended') ctx.resume();
    },
    setMuted(v) {
      muted = v;
    },
    isMuted() {
      return muted;
    },
    kick(power) {
      noise(0.09, 300 + power * 500, 0.25);
      tone(120, 0.08, 'sine', 0.2, 60);
    },
    whistle(times) {
      for (let i = 0; i < times; i += 1) {
        setTimeout(() => tone(2350, 0.28, 'square', 0.06), i * 340);
      }
    },
    cheer() {
      noise(1.6, 900, 0.32, 1600);
      tone(520, 0.5, 'sine', 0.05, 780);
    },
    click() {
      tone(700, 0.05, 'triangle', 0.12);
    },
    save() {
      noise(0.5, 1200, 0.2, 500);
    },
  };
}
