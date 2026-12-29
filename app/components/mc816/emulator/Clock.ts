export type ClockTickCallback = () => void;

/**
 * Donanım Saat Üreteci (Clock Generator).
 * 1 Hz'den yüksek hızlara kadar ayarlanabilir frekans, Play/Pause, Step ve Reset kontrolü sunar.
 * Tarayıcı ve Node.js ortamlarıyla tam uyumlu saf TypeScript zamanlayıcı kullanır.
 */
export class Clock {
  private hz: number;
  private running = false;
  private timerId: ReturnType<typeof setInterval> | null = null;
  private tickListeners: Set<ClockTickCallback> = new Set();

  constructor(initialHz = 2) {
    this.hz = Math.max(0.5, Math.min(1000, initialHz));
  }

  public getHz(): number {
    return this.hz;
  }

  public isRunning(): boolean {
    return this.running;
  }

  public setHz(newHz: number): void {
    const clamped = Math.max(0.5, Math.min(1000, newHz));
    this.hz = clamped;
    if (this.running) {
      this.stopTimer();
      this.startTimer();
    }
  }

  public start(): void {
    if (this.running) return;
    this.running = true;
    this.startTimer();
  }

  public pause(): void {
    if (!this.running) return;
    this.running = false;
    this.stopTimer();
  }

  public toggle(): boolean {
    if (this.running) {
      this.pause();
    } else {
      this.start();
    }
    return this.running;
  }

  public stepOnce(): void {
    this.emitTick();
  }

  public onTick(cb: ClockTickCallback): () => void {
    this.tickListeners.add(cb);
    return () => this.tickListeners.delete(cb);
  }

  private emitTick(): void {
    this.tickListeners.forEach((cb) => cb());
  }

  private startTimer(): void {
    const intervalMs = Math.max(4, Math.round(1000 / this.hz));
    this.timerId = setInterval(() => {
      this.emitTick();
    }, intervalMs);
  }

  private stopTimer(): void {
    if (this.timerId !== null) {
      clearInterval(this.timerId);
      this.timerId = null;
    }
  }
}
