type Listener = (level: number) => void;

/**
 * Tiny shared store for the microphone input level (0..1).
 *
 * Kept outside React so the waveform can animate without re-rendering the
 * whole trainer screen on every audio sample.
 */
class InputLevel {
  private level = 0;
  private listeners = new Set<Listener>();

  get() {
    return this.level;
  }

  set(next: number) {
    const level = Math.min(1, Math.max(0, next));
    if (Math.abs(level - this.level) < 0.01) return;
    this.level = level;
    this.listeners.forEach((listener) => listener(level));
  }

  reset() {
    if (this.level === 0) return;
    this.level = 0;
    this.listeners.forEach((listener) => listener(0));
  }

  subscribe(listener: Listener) {
    this.listeners.add(listener);
    return () => {
      this.listeners.delete(listener);
    };
  }
}

export const inputLevel = new InputLevel();
