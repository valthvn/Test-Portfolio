export class AudioEngine {
  private context: AudioContext | null = null;
  private master: GainNode | null = null;
  private enabled = false;

  get isEnabled(): boolean {
    return this.enabled;
  }

  async toggle(): Promise<boolean> {
    if (this.enabled) {
      this.enabled = false;
      this.fade(0, 0.25);
      return false;
    }
    try {
      await this.ensureGraph();
      this.enabled = true;
      this.fade(0.055, 0.9);
      return true;
    } catch {
      this.enabled = false;
      return false;
    }
  }

  handleVisibility(hidden: boolean): void {
    if (!this.context) return;
    if (hidden) {
      void this.context.suspend();
    } else if (this.enabled) {
      void this.context.resume();
    }
  }

  private fade(target: number, seconds: number): void {
    if (!this.context || !this.master) return;
    const now = this.context.currentTime;
    this.master.gain.cancelScheduledValues(now);
    this.master.gain.setTargetAtTime(target, now, seconds / 3);
  }

  private async ensureGraph(): Promise<void> {
    if (!this.context) {
      const context = new AudioContext();
      const master = context.createGain();
      master.gain.value = 0;
      master.connect(context.destination);

      const lowpass = context.createBiquadFilter();
      lowpass.type = "lowpass";
      lowpass.frequency.value = 230;
      lowpass.Q.value = 0.7;
      lowpass.connect(master);

      const partials: Array<[number, number]> = [
        [48, 0.5],
        [48.7, 0.32],
        [96, 0.22],
        [144, 0.09],
        [192, 0.04],
      ];
      for (const [frequency, gain] of partials) {
        const oscillator = context.createOscillator();
        oscillator.type = "sine";
        oscillator.frequency.value = frequency;
        const amp = context.createGain();
        amp.gain.value = gain;
        oscillator.connect(amp);
        amp.connect(lowpass);
        oscillator.start();
      }

      const noiseBuffer = context.createBuffer(1, context.sampleRate * 4, context.sampleRate);
      const noiseData = noiseBuffer.getChannelData(0);
      for (let i = 0; i < noiseData.length; i += 1) {
        noiseData[i] = (Math.random() * 2 - 1) * 0.4;
      }
      const noise = context.createBufferSource();
      noise.buffer = noiseBuffer;
      noise.loop = true;
      const band = context.createBiquadFilter();
      band.type = "bandpass";
      band.frequency.value = 380;
      band.Q.value = 0.55;
      const noiseGain = context.createGain();
      noiseGain.gain.value = 0.03;
      noise.connect(band);
      band.connect(noiseGain);
      noiseGain.connect(master);
      noise.start();

      const convolver = context.createConvolver();
      convolver.buffer = this.impulse(context, 2.4);
      const wet = context.createGain();
      wet.gain.value = 0.3;
      master.connect(convolver);
      convolver.connect(wet);
      wet.connect(context.destination);

      this.context = context;
      this.master = master;
    }
    if (this.context.state === "suspended") {
      await this.context.resume();
    }
  }

  private impulse(context: AudioContext, seconds: number): AudioBuffer {
    const length = Math.floor(context.sampleRate * seconds);
    const buffer = context.createBuffer(2, length, context.sampleRate);
    for (let channel = 0; channel < buffer.numberOfChannels; channel += 1) {
      const data = buffer.getChannelData(channel);
      for (let i = 0; i < length; i += 1) {
        const decay = Math.pow(1 - i / length, 2.4);
        data[i] = (Math.random() * 2 - 1) * decay * 0.6;
      }
    }
    return buffer;
  }
}
