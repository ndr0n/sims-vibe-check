/**
 * The signed-in user's own needs: what the bars show right now, plus the
 * machinery that gets edits to the server.
 *
 * Rules:
 *  - An edit shows immediately; the save happens in the background.
 *  - While a need has an unsaved edit, updates from the server (another of the
 *    user's devices, or a periodic refetch) do not overwrite it.
 *  - Server data older than what is already shown is ignored.
 *
 * Framework-free so it can be unit tested; React reads it with
 * useSyncExternalStore (see state/LiveProvider.tsx).
 */

import type { NeedsSnapshot } from '../../backend/types';
import { NEED_KEYS, clampLevel, defaultLevels, isNewer, type NeedKey, type NeedLevels } from './needs';
import { SaveQueue, type SaveQueueOptions, type SaveStatus } from './saveQueue';

export interface MyNeedsState {
  /** False until the first server snapshot arrives. */
  loaded: boolean;
  levels: NeedLevels;
  /** Server timestamp of the newest snapshot applied. */
  updatedAt: string | null;
  saveStatus: SaveStatus;
}

export type MyNeedsSaver = (patch: Partial<NeedLevels>) => Promise<NeedsSnapshot>;

export type MyNeedsStoreOptions = Pick<
  SaveQueueOptions<NeedKey>,
  'minIntervalMs' | 'retryBaseMs' | 'retryMaxMs' | 'now' | 'setTimer' | 'clearTimer'
>;

export class MyNeedsStore {
  private state: MyNeedsState = {
    loaded: false,
    levels: defaultLevels(),
    updatedAt: null,
    saveStatus: 'idle',
  };
  private readonly listeners = new Set<() => void>();
  private readonly queue: SaveQueue<NeedKey>;
  /** Needs being dragged right now (shown locally, not queued yet). */
  private readonly previewing = new Set<NeedKey>();

  constructor(save: MyNeedsSaver, options: MyNeedsStoreOptions = {}) {
    this.queue = new SaveQueue<NeedKey>({
      ...options,
      save: async (patch) => {
        const snapshot = await save(patch);
        this.applyRemote(snapshot);
      },
      onStatusChange: (saveStatus) => this.setState({ saveStatus }),
    });
  }

  getState = (): MyNeedsState => this.state;

  subscribe = (listener: () => void): (() => void) => {
    this.listeners.add(listener);
    return () => {
      this.listeners.delete(listener);
    };
  };

  /** Show a value without saving it (while a bar is being dragged). */
  preview(key: NeedKey, value: number): void {
    const level = clampLevel(value);
    this.previewing.add(key);
    if (this.state.levels[key] === level) return;
    this.setState({ levels: { ...this.state.levels, [key]: level } });
  }

  /** Show a value and queue it for saving (when the bar is released). */
  commit(key: NeedKey, value: number): void {
    const level = clampLevel(value);
    this.previewing.delete(key);
    if (this.state.levels[key] !== level) {
      this.setState({ levels: { ...this.state.levels, [key]: level } });
    }
    this.queue.commit({ [key]: level } as Partial<Record<NeedKey, number>>);
  }

  /** Take in a snapshot from the server (fetch, save result, or live update). */
  applyRemote(snapshot: NeedsSnapshot): void {
    if (this.state.loaded && this.state.updatedAt && !isNewer(snapshot.updatedAt, this.state.updatedAt)) {
      return;
    }
    const protectedKeys = new Set<NeedKey>([...this.queue.dirtyKeys(), ...this.previewing]);
    const levels = { ...this.state.levels };
    for (const key of NEED_KEYS) {
      if (!protectedKeys.has(key)) levels[key] = clampLevel(snapshot.levels[key]);
    }
    this.setState({ loaded: true, levels, updatedAt: snapshot.updatedAt });
  }

  /** Send any waiting edit right away (app going to the background). */
  flushNow(): Promise<void> {
    return this.queue.flushNow();
  }

  dispose(): void {
    this.queue.dispose();
    this.listeners.clear();
  }

  private setState(change: Partial<MyNeedsState>): void {
    this.state = { ...this.state, ...change };
    for (const listener of [...this.listeners]) listener();
  }
}
