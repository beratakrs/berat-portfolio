import { AudioSnapshot, BusDevice } from './types';

/**
 * Mini Sound Chip / Piezo Buzzer (Web Audio API • Kare Dalga 8-Bit Retro Ses)
 * Adres Eşlemesi:
 *  - 0x0504: Frekans / Nota değeri (0 = sessiz, 1..255 -> ~150 Hz – 1500 Hz)
 *  - 0x0505: Süre / Tetikleyici (1..255 arası değer yazıldığında belirtilen frekansta bip çalar)
 */
export class AudioDevice implements BusDevice {
  public readonly id = 'AUDIO';
  public readonly name = 'Mini Sound Chip / Piezo Buzzer';
  public readonly startAddress = 0x0504;
  public readonly endAddress = 0x0505;

  private frequencyByte = 0x00;
  private durationByte = 0x00;
  private muted = false;
  private lastTriggerTime = 0;
  private lastDurationMs = 0;
  private lastFrequencyHz = 0;
  private playCount = 0;

  private audioCtx: AudioContext | null = null;

  /**
   * 1..255 arası 8-bit değeri ~150 Hz – 1500 Hz aralığına eşler (0 = sessiz).
   */
  public static byteToHz(val: number): number {
    const b = val & 0xff;
    if (b === 0) return 0;
    return Math.round(150 + ((b - 1) / 254) * 1350);
  }

  /**
   * Tarayıcı autoplay kısıtlamasını aşmak için ilk kullanıcı etkileşiminde çağrılır.
   */
  public unlockAudio(): void {
    const ctx = this.ensureAudioContext();
    if (ctx && ctx.state === 'suspended') {
      ctx.resume().catch(() => {});
    }
  }

  private ensureAudioContext(): AudioContext | null {
    if (typeof window === 'undefined') return null;
    if (!this.audioCtx) {
      const AudioCtxCtor =
        window.AudioContext ||
        (window as unknown as { webkitAudioContext?: typeof AudioContext })
          .webkitAudioContext;
      if (!AudioCtxCtor) return null;
      try {
        this.audioCtx = new AudioCtxCtor();
      } catch {
        return null;
      }
    }
    return this.audioCtx;
  }

  public setMuted(muted: boolean): void {
    this.muted = muted;
  }

  public isMuted(): boolean {
    return this.muted;
  }

  public toggleMute(): boolean {
    this.muted = !this.muted;
    if (!this.muted) {
      this.unlockAudio();
    }
    return this.muted;
  }

  public peek(address: number): number {
    const addr = address & 0xffff;
    if (addr === 0x0504) return this.frequencyByte;
    if (addr === 0x0505) return this.durationByte;
    return 0x00;
  }

  public read(address: number): number {
    return this.peek(address);
  }

  public write(address: number, value: number): void {
    const addr = address & 0xffff;
    const byteVal = value & 0xff;

    if (addr === 0x0504) {
      this.frequencyByte = byteVal;
      this.lastFrequencyHz = AudioDevice.byteToHz(byteVal);
    } else if (addr === 0x0505) {
      this.durationByte = byteVal;
      if (byteVal > 0 && this.frequencyByte > 0) {
        this.triggerBeep(this.frequencyByte, byteVal);
      }
    }
  }

  private triggerBeep(freqByte: number, durByte: number): void {
    const hz = AudioDevice.byteToHz(freqByte);
    const durationMs = Math.max(35, Math.min(1200, durByte * 5));

    this.lastFrequencyHz = hz;
    this.lastDurationMs = durationMs;
    this.lastTriggerTime = Date.now();
    this.playCount++;

    if (this.muted || hz <= 0) return;

    const ctx = this.ensureAudioContext();
    if (!ctx) return;

    if (ctx.state === 'suspended') {
      ctx.resume().catch(() => {});
    }

    try {
      const now = ctx.currentTime;
      const osc = ctx.createOscillator();
      const gain = ctx.createGain();

      osc.type = 'square'; // Klasik 8-bit retro kare dalga
      osc.frequency.setValueAtTime(hz, now);

      // Yumuşak kliksiz zarf (envelope)
      gain.gain.setValueAtTime(0.0001, now);
      gain.gain.exponentialRampToValueAtTime(0.075, now + 0.008);
      gain.gain.exponentialRampToValueAtTime(0.0001, now + durationMs / 1000);

      osc.connect(gain);
      gain.connect(ctx.destination);

      osc.start(now);
      osc.stop(now + durationMs / 1000 + 0.015);
    } catch {
      // Headless veya kısıtlı ortamda sessizce devam et
    }
  }

  public getSnapshot(): AudioSnapshot {
    const now = Date.now();
    const isPlaying =
      this.lastDurationMs > 0 &&
      now - this.lastTriggerTime < Math.max(220, this.lastDurationMs);
    return {
      frequencyByte: this.frequencyByte,
      frequencyHz: this.lastFrequencyHz,
      durationByte: this.durationByte,
      durationMs: this.lastDurationMs,
      muted: this.muted,
      isPlaying,
      lastTriggerTime: this.lastTriggerTime,
      playCount: this.playCount,
    };
  }

  public reset(): void {
    this.frequencyByte = 0x00;
    this.durationByte = 0x00;
    this.lastFrequencyHz = 0;
    this.lastDurationMs = 0;
    this.lastTriggerTime = 0;
    this.playCount = 0;
  }
}
