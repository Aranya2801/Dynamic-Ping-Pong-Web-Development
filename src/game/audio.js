// All sounds are generated, there are no audio files. The context can only be
// created after a user gesture, so everything is lazy.
export class Sound {
  constructor(volume = 0.6) {
    this.ctx = null;
    this.master = null;
    this.volume = volume;
  }

  unlock() {
    if (this.ctx) {
      if (this.ctx.state === 'suspended') this.ctx.resume();
      return;
    }
    const AC = window.AudioContext || window.webkitAudioContext;
    if (!AC) return;
    this.ctx = new AC();
    this.master = this.ctx.createGain();
    this.master.gain.value = this.volume;
    this.master.connect(this.ctx.destination);
  }

  setVolume(v) {
    this.volume = v;
    if (this.master) this.master.gain.value = v;
  }

  blip(freq, dur = 0.08, type = 'square', gain = 0.25, slideTo = null) {
    if (!this.ctx || this.volume <= 0) return;
    const t = this.ctx.currentTime;
    const o = this.ctx.createOscillator();
    const g = this.ctx.createGain();
    o.type = type;
    o.frequency.setValueAtTime(freq, t);
    if (slideTo) o.frequency.exponentialRampToValueAtTime(slideTo, t + dur);
    g.gain.setValueAtTime(gain, t);
    g.gain.exponentialRampToValueAtTime(0.0001, t + dur);
    o.connect(g).connect(this.master);
    o.start(t);
    o.stop(t + dur + 0.02);
  }

  hit(speed, edge) {
    // faster ball -> higher pitch
    const f = 300 + Math.min(1, speed / 1700) * 420;
    this.blip(edge ? f * 1.5 : f, 0.07, 'square', 0.18);
  }

  wall() {
    this.blip(170, 0.06, 'triangle', 0.3);
  }

  score(good) {
    if (good) {
      this.blip(523, 0.1, 'triangle', 0.25);
      setTimeout(() => this.blip(784, 0.16, 'triangle', 0.25), 90);
    } else {
      this.blip(330, 0.22, 'sawtooth', 0.12, 160);
    }
  }

  pickup() {
    this.blip(660, 0.12, 'sine', 0.3, 1320);
  }

  win(good) {
    const notes = good ? [523, 659, 784, 1046] : [392, 330, 262];
    notes.forEach((n, i) => setTimeout(() => this.blip(n, 0.18, 'triangle', 0.25), i * 130));
  }
}
