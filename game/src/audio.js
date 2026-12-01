// All sound is synthesized with WebAudio at run time: no audio files, no
// network. Cannon booms, splashes, coin clinks and a low sea wash.
export function createAudio() {
  let ctx = null;
  let muted = false;
  let wash = null;

  function ensure() {
    if (ctx) return ctx;
    try {
      const AudioContext = window.AudioContext || window.webkitAudioContext;
      ctx = new AudioContext();
      // A looping wash of filtered noise for the sea.
      const length = ctx.sampleRate * 2;
      const buffer = ctx.createBuffer(1, length, ctx.sampleRate);
      const data = buffer.getChannelData(0);
      for (let i = 0; i < length; i += 1) data[i] = Math.random() * 2 - 1;
      const noise = ctx.createBufferSource();
      noise.buffer = buffer;
      noise.loop = true;
      const filter = ctx.createBiquadFilter();
      filter.type = 'lowpass';
      filter.frequency.value = 320;
      const gain = ctx.createGain();
      gain.gain.value = 0.05;
      noise.connect(filter).connect(gain).connect(ctx.destination);
      noise.start();
      wash = { gain, filter };
      // The wash swells and ebbs on its own.
      const lfo = ctx.createOscillator();
      lfo.frequency.value = 0.13;
      const lfoGain = ctx.createGain();
      lfoGain.gain.value = 0.025;
      lfo.connect(lfoGain).connect(gain.gain);
      lfo.start();
    } catch {
      ctx = null;
    }
    return ctx;
  }

  function boom() {
    if (!ensure() || muted) return;
    const t = ctx.currentTime;
    const noise = ctx.createBufferSource();
    const length = ctx.sampleRate * 0.4;
    const buffer = ctx.createBuffer(1, length, ctx.sampleRate);
    const data = buffer.getChannelData(0);
    for (let i = 0; i < length; i += 1) data[i] = (Math.random() * 2 - 1) * (1 - i / length);
    noise.buffer = buffer;
    const filter = ctx.createBiquadFilter();
    filter.type = 'lowpass';
    filter.frequency.setValueAtTime(900, t);
    filter.frequency.exponentialRampToValueAtTime(120, t + 0.35);
    const gain = ctx.createGain();
    gain.gain.setValueAtTime(0.5, t);
    gain.gain.exponentialRampToValueAtTime(0.01, t + 0.4);
    noise.connect(filter).connect(gain).connect(ctx.destination);
    noise.start(t);
  }

  function splash() {
    if (!ensure() || muted) return;
    const t = ctx.currentTime;
    const osc = ctx.createOscillator();
    osc.type = 'sine';
    osc.frequency.setValueAtTime(700, t);
    osc.frequency.exponentialRampToValueAtTime(180, t + 0.18);
    const gain = ctx.createGain();
    gain.gain.setValueAtTime(0.12, t);
    gain.gain.exponentialRampToValueAtTime(0.01, t + 0.2);
    osc.connect(gain).connect(ctx.destination);
    osc.start(t);
    osc.stop(t + 0.22);
  }

  function clink() {
    if (!ensure() || muted) return;
    const t = ctx.currentTime;
    for (const [freq, when] of [[1320, 0], [1760, 0.07]]) {
      const osc = ctx.createOscillator();
      osc.type = 'triangle';
      osc.frequency.value = freq;
      const gain = ctx.createGain();
      gain.gain.setValueAtTime(0.14, t + when);
      gain.gain.exponentialRampToValueAtTime(0.01, t + when + 0.25);
      osc.connect(gain).connect(ctx.destination);
      osc.start(t + when);
      osc.stop(t + when + 0.3);
    }
  }

  return {
    unlock() { ensure(); if (ctx && ctx.state === 'suspended') ctx.resume(); },
    boom,
    splash,
    clink,
    toggleMute() {
      muted = !muted;
      if (wash) wash.gain.gain.value = muted ? 0 : 0.05;
      return muted;
    },
    get muted() { return muted; },
  };
}
