/** Wind made in the browser: brighter gusts by day, a lower, calmer air at night. Off until the visitor asks for it. */
let ctx: AudioContext | null = null, gain: GainNode, low: BiquadFilterNode, gust: GainNode;
function build() {
  ctx = new AudioContext();
  const buf = ctx.createBuffer(2, ctx.sampleRate * 8, ctx.sampleRate);
  for (let c = 0; c < 2; c++) { const d = buf.getChannelData(c); let b = 0; for (let i = 0; i < d.length; i++) { b = (b + 0.02 * (Math.random() * 2 - 1)) / 1.02; d[i] = b * 3.2; } for (let i = 0; i < 9600; i++) { const k = i / 9600; d[i] = d[i] * k + d[d.length - 9600 + i] * (1 - k); } }
  const src = ctx.createBufferSource(); src.buffer = buf; src.loop = true; src.loopEnd = 8 - 9600 / ctx.sampleRate;
  low = ctx.createBiquadFilter(); low.type = 'lowpass'; low.frequency.value = 700;
  gust = ctx.createGain(); gust.gain.value = 0.7; gain = ctx.createGain(); gain.gain.value = 0;
  for (const [f, a] of [[0.07, 0.22], [0.19, 0.12]]) { const o = ctx.createOscillator(), g = ctx.createGain(); o.frequency.value = f; g.gain.value = a; o.connect(g).connect(gust.gain); o.start(); }
  src.connect(low).connect(gust).connect(gain).connect(ctx.destination); src.start();
}
export function ambience(level: number, sun: number) {
  if (!ctx) { if (level <= 0) return; build(); }
  if (level > 0) ctx!.resume().catch(() => {});
  gain.gain.setTargetAtTime(level * (0.5 - sun * 0.12), ctx!.currentTime, 0.6); low.frequency.setTargetAtTime(760 - sun * 230, ctx!.currentTime, 0.6);
}

/** a gust as the sand takes a scene away; silent unless the visitor has turned the sound on */
export function gustOf(secs: number) {
  if (!ctx || ctx.state !== 'running' || gain.gain.value < 0.02) return; const t = ctx.currentTime, len = secs + 0.5;
  const buf = ctx.createBuffer(1, Math.ceil(ctx.sampleRate * len), ctx.sampleRate), d = buf.getChannelData(0); for (let i = 0; i < d.length; i++) d[i] = Math.random() * 2 - 1;
  const src = ctx.createBufferSource(), band = ctx.createBiquadFilter(), g = ctx.createGain(); src.buffer = buf; band.type = 'bandpass'; band.Q.value = 0.7;
  band.frequency.setValueAtTime(320, t); band.frequency.exponentialRampToValueAtTime(2600, t + secs * 0.55); band.frequency.exponentialRampToValueAtTime(700, t + len);
  g.gain.setValueAtTime(0.0001, t); g.gain.exponentialRampToValueAtTime(0.16, t + secs * 0.45); g.gain.exponentialRampToValueAtTime(0.0001, t + len);
  src.connect(band).connect(g).connect(ctx.destination); src.start(); src.stop(t + len);
}
