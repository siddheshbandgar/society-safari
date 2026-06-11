let ctx: AudioContext | null = null;

/** Tiny synth "discovery pop" — no audio assets needed. */
export function playPop(rarityBoost = 0) {
  try {
    ctx ??= new AudioContext();
    const t = ctx.currentTime;
    const osc = ctx.createOscillator();
    const gain = ctx.createGain();
    osc.type = "sine";
    osc.frequency.setValueAtTime(440 + rarityBoost * 120, t);
    osc.frequency.exponentialRampToValueAtTime(880 + rarityBoost * 240, t + 0.12);
    gain.gain.setValueAtTime(0.001, t);
    gain.gain.exponentialRampToValueAtTime(0.2, t + 0.02);
    gain.gain.exponentialRampToValueAtTime(0.001, t + 0.35);
    osc.connect(gain).connect(ctx.destination);
    osc.start(t);
    osc.stop(t + 0.4);
  } catch {
    // audio is best-effort
  }
}
