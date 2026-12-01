/**
 * [Fase 2] Persistencia IndexedDB liviana para caché offline del diario y metas.
 *
 * Acota cada entrada por `userId` y TTL; si IndexedDB no está disponible
 * (SSR, Vitest sin mock o modo privado restrictivo), degrada en silencio sin lanzar.
 */
const DB_NAME = 'bioboros_query_cache_v1';
const STORE_NAME = 'entries';
const DB_VERSION = 1;
const DEFAULT_TTL_MS = 24 * 60 * 60 * 1000;

export interface IdbCacheEnvelope<T> {
    key: string;
    userId: string;
    savedAt: number;
    ttlMs: number;
    data: T;
}

export function isIdbAvailable(): boolean {
    try {
        return typeof indexedDB !== 'undefined' && indexedDB !== null && typeof indexedDB.open === 'function';
    } catch {
        return false;
    }
}

function openCacheDb(): Promise<IDBDatabase | null> {
    if (!isIdbAvailable()) return Promise.resolve(null);
    return new Promise((resolve) => {
        try {
            const request = indexedDB.open(DB_NAME, DB_VERSION);
            request.onupgradeneeded = () => {
                const db = request.result;
                if (!db.objectStoreNames.contains(STORE_NAME)) {
                    db.createObjectStore(STORE_NAME, { keyPath: 'key' });
                }
            };
            request.onsuccess = () => resolve(request.result);
            request.onerror = () => resolve(null);
            request.onblocked = () => resolve(null);
        } catch {
            resolve(null);
        }
    });
}

async function withStore<T>(
    mode: IDBTransactionMode,
    run: (store: IDBObjectStore) => Promise<T>,
    fallback: T,
): Promise<T> {
    const db = await openCacheDb();
    if (!db) return fallback;
    try {
        const tx = db.transaction(STORE_NAME, mode);
        const store = tx.objectStore(STORE_NAME);
        return await run(store);
    } catch {
        return fallback;
    } finally {
        try {
            db.close();
        } catch {
            /* best-effort */
        }
    }
}

function requestToPromise<T>(request: IDBRequest<T>): Promise<T> {
    return new Promise((resolve, reject) => {
        request.onsuccess = () => resolve(request.result);
        request.onerror = () => reject(request.error ?? new Error('IDB request failed'));
    });
}

export async function readIdbEntry<T>(key: string, expectedUserId: string): Promise<T | null> {
    if (!key || !expectedUserId) return null;
    return withStore<T | null>(
        'readonly',
        async (store) => {
            const raw = (await requestToPromise(store.get(key))) as IdbCacheEnvelope<T> | undefined;
            if (!raw || typeof raw !== 'object') return null;
            if (raw.userId !== expectedUserId) return null;
            const ageMs = Date.now() - Number(raw.savedAt || 0);
            const ttlMs = Number(raw.ttlMs || DEFAULT_TTL_MS);
            if (!Number.isFinite(ageMs) || ageMs < 0 || ageMs > ttlMs) {
                return null;
            }
            return raw.data ?? null;
        },
        null,
    );
}

export async function writeIdbEntry<T>(
    key: string,
    userId: string,
    data: T,
    ttlMs: number = DEFAULT_TTL_MS,
): Promise<void> {
    if (!key || !userId) return;
    const envelope: IdbCacheEnvelope<T> = {
        key,
        userId,
        savedAt: Date.now(),
        ttlMs,
        data,
    };
    await withStore<void>(
        'readwrite',
        async (store) => {
            await requestToPromise(store.put(envelope));
        },
        undefined,
    );
}

export async function deleteIdbEntry(key: string): Promise<void> {
    if (!key) return;
    await withStore<void>(
        'readwrite',
        async (store) => {
            await requestToPromise(store.delete(key));
        },
        undefined,
    );
}

export async function clearAllIdbEntries(): Promise<void> {
    await withStore<void>(
        'readwrite',
        async (store) => {
            await requestToPromise(store.clear());
        },
        undefined,
    );
}
