// Durable key/value backends (spec §10). Progress must survive a WebView
// data wipe, so the real backend is Capacitor Preferences (native storage
// on Android), NOT localStorage. localStorage is used only as a one-time
// migration source for installs that already saved under the old key.
import { Preferences } from '@capacitor/preferences';

export interface KeyValueBackend {
  get(key: string): Promise<string | null>;
  set(key: string, value: string): Promise<void>;
  remove(key: string): Promise<void>;
}

/** Capacitor Preferences — the production backend (native on Android). */
export class PreferencesBackend implements KeyValueBackend {
  async get(key: string): Promise<string | null> {
    const { value } = await Preferences.get({ key });
    return value;
  }

  async set(key: string, value: string): Promise<void> {
    await Preferences.set({ key, value });
  }

  async remove(key: string): Promise<void> {
    await Preferences.remove({ key });
  }
}

/** Plain Storage (e.g. window.localStorage) wrapped as an async backend. */
export class LocalStorageBackend implements KeyValueBackend {
  constructor(private readonly storage: Storage) {}

  async get(key: string): Promise<string | null> {
    return this.storage.getItem(key);
  }

  async set(key: string, value: string): Promise<void> {
    this.storage.setItem(key, value);
  }

  async remove(key: string): Promise<void> {
    this.storage.removeItem(key);
  }
}

/** In-memory backend — for tests (and only for tests). */
export class MemoryBackend implements KeyValueBackend {
  private readonly data = new Map<string, string>();

  async get(key: string): Promise<string | null> {
    return this.data.get(key) ?? null;
  }

  async set(key: string, value: string): Promise<void> {
    this.data.set(key, value);
  }

  async remove(key: string): Promise<void> {
    this.data.delete(key);
  }
}
