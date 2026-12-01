let audioCtx: AudioContext | null = null;

function getCtx(): AudioContext | null {
  if (!audioCtx) {
    try { audioCtx = new (window.AudioContext || (window as any).webkitAudioContext)(); }
    catch { return null; }
  }
  if (audioCtx.state === 'suspended') audioCtx.resume();
  return audioCtx;
}

function playTone(freq: number, type: OscillatorType, dur: number, vol = 0.3, delay = 0) {
  const ctx = getCtx(); if (!ctx) return;
  try {
    const o = ctx.createOscillator();
    const g = ctx.createGain();
    o.connect(g); g.connect(ctx.destination);
    o.type = type;
    o.frequency.setValueAtTime(freq, ctx.currentTime + delay);
    g.gain.setValueAtTime(0, ctx.currentTime + delay);
    g.gain.linearRampToValueAtTime(vol, ctx.currentTime + delay + 0.01);
    g.gain.exponentialRampToValueAtTime(0.001, ctx.currentTime + delay + dur);
    o.start(ctx.currentTime + delay);
    o.stop(ctx.currentTime + delay + dur + 0.05);
  } catch {}
}

export const Sound = {
  connect: () => { playTone(523,'sine',0.15,0.25); playTone(659,'sine',0.15,0.2,0.1); },
  invalid: () => playTone(220,'sawtooth',0.1,0.15),
  complete: () => [523,659,784,1047].forEach((f,i) => playTone(f,'sine',0.3,0.3,i*0.1)),
  click:    () => playTone(880,'sine',0.05,0.1),
  coin:     () => { playTone(1047,'sine',0.1,0.2); playTone(1319,'sine',0.1,0.15,0.08); },
  hint:     () => { playTone(440,'sine',0.1,0.2); playTone(550,'sine',0.1,0.15,0.1); },
};
