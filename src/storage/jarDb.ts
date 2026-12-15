import { parsePlainDate } from '../calendar/temporal';
import type { JarEntry, JarSettings } from '../types/jar';

const DB_NAME = 'jar_of_life_v1';
const DB_VERSION = 1;
const STORE_ENTRIES = 'entries';
const STORE_META = 'meta';

const LS_FALLBACK_ENTRIES = 'jar_of_life_entries_fallback_v1';
const LS_FALLBACK_SETTINGS = 'jar_of_life_settings_fallback_v1';
const LS_FALLBACK_EXPLODED = 'jar_of_life_exploded_fallback_v1';

export const DEFAULT_SETTINGS: JarSettings = {
  ownerName: '',
  surfaceMode: 'auto',
  reduceSceneMotion: false,
  simulatedDateTime: null,
  previewEventId: null,
  aiConfig: {
    enabled: false,
    endpointUrl: 'http://localhost:11434/v1/chat/completions',
    apiKey: '',
    model: 'llama3.2',
  },
};

function openDatabase(): Promise<IDBDatabase> {
  return new Promise((resolve, reject) => {
    if (typeof indexedDB === 'undefined') {
      reject(new Error('IndexedDB unavailable'));
      return;
    }
    const req = indexedDB.open(DB_NAME, DB_VERSION);
    req.onupgradeneeded = () => {
      const db = req.result;
      if (!db.objectStoreNames.contains(STORE_ENTRIES)) {
        const store = db.createObjectStore(STORE_ENTRIES, { keyPath: 'id' });
        store.createIndex('byYear', 'year', { unique: false });
        store.createIndex('byDate', 'date', { unique: false });
      }
      if (!db.objectStoreNames.contains(STORE_META)) {
        db.createObjectStore(STORE_META, { keyPath: 'key' });
      }
    };
    req.onsuccess = () => resolve(req.result);
    req.onerror = () => reject(req.error ?? new Error('Failed to open IndexedDB'));
  });
}

async function withStore<T>(
  storeName: string,
  mode: IDBTransactionMode,
  fn: (store: IDBObjectStore) => IDBRequest<T>,
): Promise<T> {
  const db = await openDatabase();
  try {
    return await new Promise<T>((resolve, reject) => {
      const tx = db.transaction(storeName, mode);
      const store = tx.objectStore(storeName);
      const req = fn(store);
      req.onsuccess = () => resolve(req.result);
      req.onerror = () => reject(req.error ?? new Error('IndexedDB request failed'));
    });
  } finally {
    db.close();
  }
}

export async function loadAllEntries(): Promise<JarEntry[]> {
  try {
    const items = await withStore<JarEntry[]>(STORE_ENTRIES, 'readonly', (s) => s.getAll());
    return items.toSorted((a, b) => a.date.localeCompare(b.date) || a.createdAt.localeCompare(b.createdAt));
  } catch {
    try {
      const raw = localStorage.getItem(LS_FALLBACK_ENTRIES);
      const parsed: JarEntry[] = raw ? JSON.parse(raw) : [];
      return parsed.toSorted((a, b) => a.date.localeCompare(b.date) || a.createdAt.localeCompare(b.createdAt));
    } catch {
      return [];
    }
  }
}

export async function saveEntry(entry: JarEntry): Promise<void> {
  try {
    await withStore(STORE_ENTRIES, 'readwrite', (s) => s.put(entry));
  } catch {
    const all = await loadAllEntries();
    const next = [...all.filter((e) => e.id !== entry.id), entry];
    localStorage.setItem(LS_FALLBACK_ENTRIES, JSON.stringify(next));
  }
}

export async function saveManyEntries(entries: JarEntry[]): Promise<void> {
  try {
    const db = await openDatabase();
    try {
      await new Promise<void>((resolve, reject) => {
        const tx = db.transaction(STORE_ENTRIES, 'readwrite');
        const store = tx.objectStore(STORE_ENTRIES);
        for (const entry of entries) {
          store.put(entry);
        }
        tx.oncomplete = () => resolve();
        tx.onerror = () => reject(tx.error ?? new Error('Batch write failed'));
      });
    } finally {
      db.close();
    }
  } catch {
    const all = await loadAllEntries();
    const map = new Map<string, JarEntry>(all.map((e) => [e.id, e]));
    for (const entry of entries) map.set(entry.id, entry);
    localStorage.setItem(LS_FALLBACK_ENTRIES, JSON.stringify([...map.values()]));
  }
}

export async function deleteEntryById(id: string): Promise<void> {
  try {
    await withStore(STORE_ENTRIES, 'readwrite', (s) => s.delete(id));
  } catch {
    const all = await loadAllEntries();
    localStorage.setItem(LS_FALLBACK_ENTRIES, JSON.stringify(all.filter((e) => e.id !== id)));
  }
}

export async function clearSampleEntries(): Promise<void> {
  const all = await loadAllEntries();
  const realOnly = all.filter((e) => !e.isSample);
  try {
    const db = await openDatabase();
    try {
      await new Promise<void>((resolve, reject) => {
        const tx = db.transaction(STORE_ENTRIES, 'readwrite');
        const store = tx.objectStore(STORE_ENTRIES);
        store.clear();
        for (const e of realOnly) store.put(e);
        tx.oncomplete = () => resolve();
        tx.onerror = () => reject(tx.error ?? new Error('Failed clearing sample entries'));
      });
    } finally {
      db.close();
    }
  } catch {
    localStorage.setItem(LS_FALLBACK_ENTRIES, JSON.stringify(realOnly));
  }
}

export async function clearAllEntries(): Promise<void> {
  try {
    await withStore(STORE_ENTRIES, 'readwrite', (s) => s.clear());
  } catch {
    localStorage.removeItem(LS_FALLBACK_ENTRIES);
  }
}

export async function loadSettings(): Promise<JarSettings> {
  try {
    const record = await withStore<{ key: string; value: JarSettings } | undefined>(
      STORE_META,
      'readonly',
      (s) => s.get('settings'),
    );
    if (record?.value) {
      return {
        ...DEFAULT_SETTINGS,
        ...record.value,
        aiConfig: { ...DEFAULT_SETTINGS.aiConfig, ...(record.value.aiConfig ?? {}) },
      };
    }
    return structuredClone(DEFAULT_SETTINGS);
  } catch {
    try {
      const raw = localStorage.getItem(LS_FALLBACK_SETTINGS);
      if (!raw) return structuredClone(DEFAULT_SETTINGS);
      const parsed = JSON.parse(raw) as Partial<JarSettings>;
      return {
        ...DEFAULT_SETTINGS,
        ...parsed,
        aiConfig: { ...DEFAULT_SETTINGS.aiConfig, ...(parsed.aiConfig ?? {}) },
      };
    } catch {
      return structuredClone(DEFAULT_SETTINGS);
    }
  }
}

export async function saveSettings(settings: JarSettings): Promise<void> {
  try {
    await withStore(STORE_META, 'readwrite', (s) => s.put({ key: 'settings', value: settings }));
  } catch {
    localStorage.setItem(LS_FALLBACK_SETTINGS, JSON.stringify(settings));
  }
}

export async function loadExplodedYears(): Promise<number[]> {
  try {
    const record = await withStore<{ key: string; value: number[] } | undefined>(
      STORE_META,
      'readonly',
      (s) => s.get('explodedYears'),
    );
    return Array.isArray(record?.value) ? record.value : [];
  } catch {
    try {
      const raw = localStorage.getItem(LS_FALLBACK_EXPLODED);
      return raw ? (JSON.parse(raw) as number[]) : [];
    } catch {
      return [];
    }
  }
}

export async function markYearExploded(year: number): Promise<number[]> {
  const existing = await loadExplodedYears();
  const next = existing.includes(year) ? existing : [...existing, year];
  try {
    await withStore(STORE_META, 'readwrite', (s) => s.put({ key: 'explodedYears', value: next }));
  } catch {
    localStorage.setItem(LS_FALLBACK_EXPLODED, JSON.stringify(next));
  }
  return next;
}

export async function unmarkYearExploded(year: number): Promise<number[]> {
  const existing = await loadExplodedYears();
  const next = existing.filter((y) => y !== year);
  try {
    await withStore(STORE_META, 'readwrite', (s) => s.put({ key: 'explodedYears', value: next }));
  } catch {
    localStorage.setItem(LS_FALLBACK_EXPLODED, JSON.stringify(next));
  }
  return next;
}

export interface ArchiveExportPayload {
  schema: 'jar-of-life-v1';
  exportedAt: string;
  entries: JarEntry[];
  explodedYears: number[];
}

export async function exportArchiveJson(): Promise<ArchiveExportPayload> {
  const [entries, explodedYears] = await Promise.all([loadAllEntries(), loadExplodedYears()]);
  return {
    schema: 'jar-of-life-v1',
    exportedAt: new Date().toISOString(),
    entries,
    explodedYears,
  };
}

export async function importArchiveJson(rawJson: string): Promise<{ importedCount: number }> {
  const parsed = JSON.parse(rawJson) as Partial<ArchiveExportPayload>;
  if (!parsed || !Array.isArray(parsed.entries)) {
    throw new Error('Invalid archive file: missing an entries array.');
  }

  const validEntries: JarEntry[] = [];
  for (const item of parsed.entries) {
    if (!item || typeof item !== 'object' || typeof item.date !== 'string') continue;
    const pd = parsePlainDate(item.date);
    validEntries.push({
      id: typeof item.id === 'string' && item.id ? item.id : `entry-${crypto.randomUUID()}`,
      date: pd.toString(),
      year: pd.year,
      month: pd.month,
      day: pd.day,
      dayOfYear: pd.dayOfYear,
      title: typeof item.title === 'string' ? item.title : undefined,
      text: typeof item.text === 'string' ? item.text : '',
      photo: item.photo && typeof item.photo.dataUrl === 'string' ? item.photo : undefined,
      mood: item.mood ?? 'craft',
      isGolden: item.isGolden ? true : undefined,
      isSample: Boolean(item.isSample),
      createdAt: typeof item.createdAt === 'string' ? item.createdAt : new Date().toISOString(),
      updatedAt: typeof item.updatedAt === 'string' ? item.updatedAt : new Date().toISOString(),
    });
  }

  if (validEntries.length === 0) {
    throw new Error('No valid journal entries were found inside that file.');
  }

  await saveManyEntries(validEntries);
  if (Array.isArray(parsed.explodedYears)) {
    for (const yr of parsed.explodedYears) {
      if (Number.isInteger(yr)) await markYearExploded(yr);
    }
  }
  return { importedCount: validEntries.length };
}
