/**
 * Decides when edits to the need bars are sent to the server.
 *
 * - Edits are merged: only the latest value of each need is sent.
 * - At most one save per `minIntervalMs`, and never two saves at once.
 * - A failed save is retried with growing pauses; newer edits win over the
 *   values that failed.
 *
 * Pure logic with injectable clock and timers, so it can be unit tested.
 */

export type SaveStatus = 'idle' | 'pending' | 'saving' | 'error';

export interface SaveQueueOptions<K extends string> {
  save: (patch: Partial<Record<K, number>>) => Promise<void>;
  minIntervalMs?: number;
  retryBaseMs?: number;
  retryMaxMs?: number;
  onStatusChange?: (status: SaveStatus) => void;
  now?: () => number;
  setTimer?: (callback: () => void, delayMs: number) => unknown;
  clearTimer?: (handle: unknown) => void;
}

export class SaveQueue<K extends string> {
  private readonly save: (patch: Partial<Record<K, number>>) => Promise<void>;
  private readonly minIntervalMs: number;
  private readonly retryBaseMs: number;
  private readonly retryMaxMs: number;
  private readonly onStatusChange?: (status: SaveStatus) => void;
  private readonly now: () => number;
  private readonly setTimer: (callback: () => void, delayMs: number) => unknown;
  private readonly clearTimer: (handle: unknown) => void;

  private pending: Partial<Record<K, number>> = {};
  private inFlight: Partial<Record<K, number>> | null = null;
  private timer: unknown = null;
  private lastSentAt = Number.NEGATIVE_INFINITY;
  private failures = 0;
  private currentStatus: SaveStatus = 'idle';
  private disposed = false;

  constructor(options: SaveQueueOptions<K>) {
    this.save = options.save;
    this.minIntervalMs = options.minIntervalMs ?? 1000;
    this.retryBaseMs = options.retryBaseMs ?? 2000;
    this.retryMaxMs = options.retryMaxMs ?? 30000;
    this.onStatusChange = options.onStatusChange;
    this.now = options.now ?? Date.now;
    this.setTimer = options.setTimer ?? ((callback, delayMs) => setTimeout(callback, delayMs));
    this.clearTimer =
      options.clearTimer ?? ((handle) => clearTimeout(handle as ReturnType<typeof setTimeout>));
  }

  get status(): SaveStatus {
    return this.currentStatus;
  }

  /** Needs with an edit that the server has not confirmed yet. */
  dirtyKeys(): K[] {
    const keys = new Set<K>();
    for (const key of Object.keys(this.pending) as K[]) keys.add(key);
    if (this.inFlight) for (const key of Object.keys(this.inFlight) as K[]) keys.add(key);
    return [...keys];
  }

  /** Queue an edit. Later edits to the same need replace earlier ones. */
  commit(patch: Partial<Record<K, number>>): void {
    if (this.disposed) return;
    Object.assign(this.pending, patch);
    if (this.hasPending()) this.schedule();
  }

  /** Send whatever is waiting right now (used when the app goes to the background). */
  async flushNow(): Promise<void> {
    if (this.disposed || this.inFlight || !this.hasPending()) return;
    this.cancelTimer();
    await this.flush();
  }

  dispose(): void {
    this.disposed = true;
    this.cancelTimer();
  }

  private hasPending(): boolean {
    return Object.keys(this.pending).length > 0;
  }

  private setStatus(status: SaveStatus): void {
    if (this.currentStatus === status) return;
    this.currentStatus = status;
    this.onStatusChange?.(status);
  }

  private cancelTimer(): void {
    if (this.timer !== null) {
      this.clearTimer(this.timer);
      this.timer = null;
    }
  }

  private schedule(): void {
    if (this.disposed || this.inFlight || this.timer !== null) {
      if (!this.inFlight && this.currentStatus !== 'error') this.setStatus('pending');
      return;
    }
    const retryDelay =
      this.failures > 0
        ? Math.min(this.retryMaxMs, this.retryBaseMs * 2 ** (this.failures - 1))
        : 0;
    const spacingDelay = Math.max(0, this.lastSentAt + this.minIntervalMs - this.now());
    const delay = Math.max(retryDelay, spacingDelay);
    if (this.failures === 0) this.setStatus('pending');
    this.timer = this.setTimer(() => {
      this.timer = null;
      void this.flush();
    }, delay);
  }

  private async flush(): Promise<void> {
    if (this.disposed || this.inFlight || !this.hasPending()) return;
    const patch = this.pending;
    this.pending = {};
    this.inFlight = patch;
    this.lastSentAt = this.now();
    this.setStatus('saving');
    try {
      await this.save(patch);
      this.inFlight = null;
      this.failures = 0;
    } catch {
      // Put the failed values back underneath any newer edits.
      this.pending = { ...patch, ...this.pending };
      this.inFlight = null;
      this.failures += 1;
      this.setStatus('error');
    }
    if (this.disposed) return;
    if (this.hasPending()) this.schedule();
    else this.setStatus('idle');
  }
}
