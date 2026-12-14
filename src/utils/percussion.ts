/** One shared noise buffer per playback session. No samples or network requests. */
export function percussion(ctx: AudioContext) {
  const noise = ctx.createBuffer(1, Math.ceil(ctx.sampleRate * 0.18), ctx.sampleRate);
  const channel = noise.getChannelData(0);
  for (let i = 0; i < channel.length; i++) channel[i] = Math.random() * 2 - 1;

  return (track: number, when: number) => {
    const gain = ctx.createGain();
    gain.connect(ctx.destination);
    const duration = [0.24, 0.13, 0.06, 0.18][track];
    gain.gain.setValueAtTime(0, when);
    gain.gain.linearRampToValueAtTime([0.38, 0.19, 0.13, 0.21][track], when + 0.003);
    gain.gain.exponentialRampToValueAtTime(0.0001, when + duration);
    if (track === 0 || track === 3) {
      const osc = ctx.createOscillator();
      osc.frequency.setValueAtTime(track === 0 ? 144 : 288, when);
      osc.frequency.exponentialRampToValueAtTime(track === 0 ? 48 : 147, when + 0.075);
      osc.connect(gain);
      osc.start(when);
      osc.stop(when + duration);
    } else {
      const source = ctx.createBufferSource();
      source.buffer = noise;
      const filter = ctx.createBiquadFilter();
      filter.type = track === 1 ? 'bandpass' : 'highpass';
      filter.frequency.value = track === 1 ? 1800 : 6800;
      source.connect(filter).connect(gain);
      source.start(when);
      source.stop(when + duration);
    }
  };
}
