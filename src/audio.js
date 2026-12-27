// Gentle underwater Web Audio synthesizer — no sudden loud noises, full mute support

class SoundEngine {
  constructor() {
    this.ctx = null;
    this.muted = false;
  }

  init() {
    if (!this.ctx) {
      const AudioCtx = window.AudioContext || window.webkitAudioContext;
      if (AudioCtx) {
        this.ctx = new AudioCtx();
      }
    }
    if (this.ctx && this.ctx.state === 'suspended') {
      this.ctx.resume().catch(() => {});
    }
  }

  setMuted(muted) {
    this.muted = muted;
  }

  isMuted() {
    return this.muted;
  }

  playTone(freq, duration = 0.18, type = 'sine', volume = 0.07, delay = 0) {
    if (this.muted) return;
    this.init();
    if (!this.ctx) return;

    const now = this.ctx.currentTime + delay;
    const osc = this.ctx.createOscillator();
    const gain = this.ctx.createGain();

    osc.type = type;
    osc.frequency.setValueAtTime(freq, now);

    gain.gain.setValueAtTime(0.0001, now);
    gain.gain.exponentialRampToValueAtTime(volume, now + 0.02);
    gain.gain.exponentialRampToValueAtTime(0.0001, now + duration);

    osc.connect(gain);
    gain.connect(this.ctx.destination);

    osc.start(now);
    osc.stop(now + duration + 0.02);
  }

  playClick(depthFactor = 0) {
    // Subtle pitch shift with depth (deeper = slightly warmer lower pitch)
    const base = 490 - depthFactor * 60;
    this.playTone(base, 0.08, 'sine', 0.055);
  }

  playZoom(modeIndex) {
    const freqs = [420, 520, 640];
    this.playTone(freqs[modeIndex % 3], 0.09, 'triangle', 0.05);
  }

  playSonarPulse() {
    this.playTone(740, 0.42, 'sine', 0.065, 0);
    this.playTone(987.77, 0.55, 'sine', 0.035, 0.14);
  }

  playUpdraft() {
    this.playTone(440, 0.16, 'sine', 0.04, 0);
    this.playTone(587.33, 0.2, 'sine', 0.035, 0.08);
  }

  playShyRetract() {
    this.playTone(380, 0.12, 'sine', 0.04, 0);
    this.playTone(280, 0.16, 'sine', 0.035, 0.07);
  }

  playShutter() {
    this.playTone(880, 0.06, 'triangle', 0.08, 0);
    this.playTone(1174, 0.09, 'sine', 0.06, 0.04);
  }

  playHint() {
    this.playTone(659.25, 0.25, 'sine', 0.06, 0);
    this.playTone(523.25, 0.3, 'sine', 0.04, 0.12);
  }

  playError() {
    this.playTone(250, 0.14, 'triangle', 0.05, 0);
    this.playTone(210, 0.18, 'triangle', 0.04, 0.09);
  }

  playTaskComplete() {
    const notes = [523.25, 659.25, 783.99, 1046.5];
    notes.forEach((n, idx) => {
      this.playTone(n, 0.32, 'sine', 0.07, idx * 0.09);
    });
  }

  playVictory() {
    const chord = [523.25, 659.25, 783.99, 987.77, 1046.5, 1318.51];
    chord.forEach((n, idx) => {
      this.playTone(n, 0.5, 'triangle', 0.07, idx * 0.1);
    });
  }
}

export const sound = new SoundEngine();
