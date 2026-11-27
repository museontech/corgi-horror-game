/**
 * Pure Web Audio API procedural horror soundscape (zero external audio files).
 */

export class HorrorAudio {
  constructor() {
    this.ctx = null;
    this.master = null;
    this.muted = false;

    this.droneOscA = null;
    this.droneOscB = null;
    this.droneGain = null;

    this.tickTimer = 0;
    this.heartbeatTimer = 0;
    this.bearStepTimer = 0;
    this.corgiStepTimer = 0;
    this.growlTimer = 1.8;
    this.noiseBuffer = null;
  }

  ensureInit() {
    if (this.muted) return false;
    try {
      if (!this.ctx) {
        const AudioCtx = window.AudioContext || window.webkitAudioContext;
        if (!AudioCtx) return false;
        this.ctx = new AudioCtx();
        this.master = this.ctx.createGain();
        this.master.gain.value = 0.7;
        this.master.connect(this.ctx.destination);
        this.noiseBuffer = this._createNoiseBuffer(1.2);
      }
      if (this.ctx.state === 'suspended') {
        this.ctx.resume().catch(() => {});
      }
      return true;
    } catch {
      return false;
    }
  }

  setMuted(muted) {
    this.muted = Boolean(muted);
    if (this.master && this.ctx) {
      this.master.gain.setTargetAtTime(this.muted ? 0 : 0.7, this.ctx.currentTime, 0.04);
    }
  }

  _createNoiseBuffer(seconds) {
    const sr = this.ctx.sampleRate;
    const len = Math.floor(sr * seconds);
    const buf = this.ctx.createBuffer(1, len, sr);
    const data = buf.getChannelData(0);
    for (let i = 0; i < len; i++) {
      data[i] = Math.random() * 2 - 1;
    }
    return buf;
  }

  startDrone() {
    if (!this.ensureInit() || this.droneGain) return;
    try {
      const t = this.ctx.currentTime;
      const gain = this.ctx.createGain();
      gain.gain.setValueAtTime(0.0001, t);
      gain.gain.exponentialRampToValueAtTime(0.09, t + 1.2);
      gain.connect(this.master);

      const filter = this.ctx.createBiquadFilter();
      filter.type = 'lowpass';
      filter.frequency.value = 180;
      filter.connect(gain);

      const oscA = this.ctx.createOscillator();
      oscA.type = 'sawtooth';
      oscA.frequency.value = 46;
      oscA.connect(filter);
      oscA.start(t);

      const oscB = this.ctx.createOscillator();
      oscB.type = 'triangle';
      oscB.frequency.value = 49.2;
      oscB.connect(filter);
      oscB.start(t);

      this.droneOscA = oscA;
      this.droneOscB = oscB;
      this.droneGain = gain;
    } catch {}
  }

  stopDrone() {
    if (!this.ctx || !this.droneGain) return;
    try {
      const t = this.ctx.currentTime;
      this.droneGain.gain.setTargetAtTime(0.0001, t, 0.15);
      const a = this.droneOscA;
      const b = this.droneOscB;
      setTimeout(() => {
        try {
          a?.stop();
          b?.stop();
        } catch {}
      }, 450);
    } catch {}
    this.droneOscA = null;
    this.droneOscB = null;
    this.droneGain = null;
  }

  playClockTick() {
    if (!this.ensureInit()) return;
    try {
      const t = this.ctx.currentTime;
      const osc = this.ctx.createOscillator();
      const gain = this.ctx.createGain();
      osc.type = 'sine';
      osc.frequency.setValueAtTime(1150, t);
      osc.frequency.exponentialRampToValueAtTime(420, t + 0.03);
      gain.gain.setValueAtTime(0.045, t);
      gain.gain.exponentialRampToValueAtTime(0.0001, t + 0.04);
      osc.connect(gain);
      gain.connect(this.master);
      osc.start(t);
      osc.stop(t + 0.05);
    } catch {}
  }

  playFlickerBuzz() {
    if (!this.ensureInit()) return;
    try {
      const t = this.ctx.currentTime;
      const osc = this.ctx.createOscillator();
      const filter = this.ctx.createBiquadFilter();
      const gain = this.ctx.createGain();
      osc.type = 'sawtooth';
      osc.frequency.setValueAtTime(120, t);
      filter.type = 'bandpass';
      filter.frequency.value = 880;
      filter.Q.value = 4;
      gain.gain.setValueAtTime(0.09, t);
      gain.gain.exponentialRampToValueAtTime(0.001, t + 0.12);
      osc.connect(filter);
      filter.connect(gain);
      gain.connect(this.master);
      osc.start(t);
      osc.stop(t + 0.13);
    } catch {}
  }

  playBlackoutSnap() {
    if (!this.ensureInit()) return;
    try {
      const t = this.ctx.currentTime;
      // Sharp breaker clack
      const noise = this.ctx.createBufferSource();
      noise.buffer = this.noiseBuffer;
      const bp = this.ctx.createBiquadFilter();
      bp.type = 'bandpass';
      bp.frequency.value = 1600;
      const ng = this.ctx.createGain();
      ng.gain.setValueAtTime(0.32, t);
      ng.gain.exponentialRampToValueAtTime(0.001, t + 0.09);
      noise.connect(bp);
      bp.connect(ng);
      ng.connect(this.master);
      noise.start(t);
      noise.stop(t + 0.1);

      // Sub power-down drop
      const sub = this.ctx.createOscillator();
      const sg = this.ctx.createGain();
      sub.type = 'sine';
      sub.frequency.setValueAtTime(160, t);
      sub.frequency.exponentialRampToValueAtTime(34, t + 0.65);
      sg.gain.setValueAtTime(0.38, t);
      sg.gain.exponentialRampToValueAtTime(0.0001, t + 0.7);
      sub.connect(sg);
      sg.connect(this.master);
      sub.start(t);
      sub.stop(t + 0.75);
    } catch {}
  }

  playHeartbeat(intensity = 0.5) {
    if (!this.ensureInit()) return;
    try {
      const t = this.ctx.currentTime;
      const pulse = (offset, peakFreq, amp) => {
        const osc = this.ctx.createOscillator();
        const gain = this.ctx.createGain();
        osc.type = 'sine';
        osc.frequency.setValueAtTime(peakFreq, t + offset);
        osc.frequency.exponentialRampToValueAtTime(30, t + offset + 0.14);
        gain.gain.setValueAtTime(0.001, t + offset);
        gain.gain.linearRampToValueAtTime(amp, t + offset + 0.02);
        gain.gain.exponentialRampToValueAtTime(0.0001, t + offset + 0.18);
        osc.connect(gain);
        gain.connect(this.master);
        osc.start(t + offset);
        osc.stop(t + offset + 0.2);
      };
      const amp = 0.12 + intensity * 0.26;
      pulse(0, 74, amp);
      pulse(0.16, 62, amp * 0.72);
    } catch {}
  }

  playStep(isCorgi) {
    if (!this.ensureInit()) return;
    try {
      const t = this.ctx.currentTime;
      const osc = this.ctx.createOscillator();
      const gain = this.ctx.createGain();
      osc.type = isCorgi ? 'triangle' : 'sine';
      osc.frequency.setValueAtTime(isCorgi ? 195 : 135, t);
      osc.frequency.exponentialRampToValueAtTime(isCorgi ? 75 : 55, t + 0.05);
      gain.gain.setValueAtTime(isCorgi ? 0.06 : 0.038, t);
      gain.gain.exponentialRampToValueAtTime(0.0001, t + 0.06);
      osc.connect(gain);
      gain.connect(this.master);
      osc.start(t);
      osc.stop(t + 0.065);
    } catch {}
  }

  playGrowl() {
    if (!this.ensureInit()) return;
    try {
      const t = this.ctx.currentTime;
      const osc = this.ctx.createOscillator();
      const mod = this.ctx.createOscillator();
      const modGain = this.ctx.createGain();
      const filter = this.ctx.createBiquadFilter();
      const gain = this.ctx.createGain();

      osc.type = 'sawtooth';
      osc.frequency.setValueAtTime(92, t);
      osc.frequency.linearRampToValueAtTime(76, t + 0.45);

      mod.type = 'sine';
      mod.frequency.value = 28;
      modGain.gain.value = 18;
      mod.connect(modGain);
      modGain.connect(osc.frequency);

      filter.type = 'lowpass';
      filter.frequency.value = 420;

      gain.gain.setValueAtTime(0.001, t);
      gain.gain.linearRampToValueAtTime(0.14, t + 0.08);
      gain.gain.exponentialRampToValueAtTime(0.0001, t + 0.5);

      osc.connect(filter);
      filter.connect(gain);
      gain.connect(this.master);
      osc.start(t);
      mod.start(t);
      osc.stop(t + 0.52);
      mod.stop(t + 0.52);
    } catch {}
  }

  playCaptureBite() {
    if (!this.ensureInit()) return;
    try {
      const t = this.ctx.currentTime;
      // Sharp snarl + snap
      const osc = this.ctx.createOscillator();
      const gain = this.ctx.createGain();
      osc.type = 'sawtooth';
      osc.frequency.setValueAtTime(340, t);
      osc.frequency.exponentialRampToValueAtTime(95, t + 0.25);
      gain.gain.setValueAtTime(0.32, t);
      gain.gain.exponentialRampToValueAtTime(0.001, t + 0.35);
      osc.connect(gain);
      gain.connect(this.master);
      osc.start(t);
      osc.stop(t + 0.36);

      const noise = this.ctx.createBufferSource();
      noise.buffer = this.noiseBuffer;
      const bp = this.ctx.createBiquadFilter();
      bp.type = 'bandpass';
      bp.frequency.value = 950;
      const ng = this.ctx.createGain();
      ng.gain.setValueAtTime(0.35, t);
      ng.gain.exponentialRampToValueAtTime(0.001, t + 0.24);
      noise.connect(bp);
      bp.connect(ng);
      ng.connect(this.master);
      noise.start(t);
      noise.stop(t + 0.26);
    } catch {}
  }

  playFabricRip() {
    if (!this.ensureInit()) return;
    try {
      const t = this.ctx.currentTime;
      const noise = this.ctx.createBufferSource();
      noise.buffer = this.noiseBuffer;
      const bp = this.ctx.createBiquadFilter();
      bp.type = 'bandpass';
      bp.frequency.setValueAtTime(1400 + Math.random() * 600, t);
      bp.Q.value = 1.6;
      const gain = this.ctx.createGain();
      gain.gain.setValueAtTime(0.22, t);
      gain.gain.exponentialRampToValueAtTime(0.001, t + 0.16);
      noise.connect(bp);
      bp.connect(gain);
      gain.connect(this.master);
      noise.start(t);
      noise.stop(t + 0.18);
    } catch {}
  }

  playDefeatChord() {
    if (!this.ensureInit()) return;
    try {
      const t = this.ctx.currentTime;
      const freqs = [110, 116.54, 155.56];
      for (const f of freqs) {
        const osc = this.ctx.createOscillator();
        const gain = this.ctx.createGain();
        osc.type = 'triangle';
        osc.frequency.setValueAtTime(f, t);
        osc.frequency.exponentialRampToValueAtTime(f * 0.72, t + 1.4);
        gain.gain.setValueAtTime(0.14, t);
        gain.gain.exponentialRampToValueAtTime(0.0001, t + 1.45);
        osc.connect(gain);
        gain.connect(this.master);
        osc.start(t);
        osc.stop(t + 1.5);
      }
    } catch {}
  }

  update(dt, phase, bearSpeed, corgiSpeed, corgiDistance) {
    if (this.muted) return;

    if (phase === 'INTRO_BRIGHT') {
      this.tickTimer -= dt;
      if (this.tickTimer <= 0) {
        this.playClockTick();
        this.tickTimer = 1.0;
      }
    }

    if (phase === 'BLACKOUT_CHASE') {
      this.startDrone();
      const prox = Math.max(0, Math.min(1, 1 - (corgiDistance - 1.2) / 7.8));
      const bpm = 55 + prox * 110;
      const interval = 60 / bpm;
      this.heartbeatTimer -= dt;
      if (this.heartbeatTimer <= 0) {
        this.playHeartbeat(prox);
        this.heartbeatTimer = interval;
      }

      if (corgiSpeed > 0.5) {
        this.corgiStepTimer -= dt;
        if (this.corgiStepTimer <= 0) {
          this.playStep(true);
          this.corgiStepTimer = 0.18;
        }
      }

      if (corgiDistance < 4.5) {
        this.growlTimer -= dt;
        if (this.growlTimer <= 0) {
          this.playGrowl();
          this.growlTimer = 2.0 + Math.random() * 1.4;
        }
      }
    } else if (phase !== 'CAPTURED') {
      this.stopDrone();
    }

    if ((phase === 'INTRO_BRIGHT' || phase === 'FLICKER' || phase === 'BLACKOUT_CHASE') && bearSpeed > 0.5) {
      this.bearStepTimer -= dt;
      if (this.bearStepTimer <= 0) {
        this.playStep(false);
        this.bearStepTimer = bearSpeed > 4.8 ? 0.23 : 0.31;
      }
    }
  }
}
