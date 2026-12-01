/**
 * [Fase 2] Suite de integración y regresión:
 *  1. `queryKeys` (aislamiento por userId) + deduplicación `appQueryClient` + purga atómica vía `clearUserQueryCache()`.
 *  2. `idbCache`: fallback seguro sin `indexedDB` + lectura/escritura/expiración TTL/aislamiento/limpieza total con mock.
 *  3. `useUiStore` (Zustand): pending meals, activeDiarySheet, diaryMealsExpanded y resetUiState.
 *  4. `useNutritionTargetsQuery`: hidratación síncrona desde caché, revalidación, fail-closed en error de red y override con `missing_fields`.
 *  5. `useDeleteConsumedMealMutation`: actualización optimista en 0 ms antes del DELETE, persistencia en localStorage, rollback automático en error e idempotencia 404.
 *  6. `useAdjustMealGramsMutation`: actualización optimista, reconciliación con servidor y rollback en error.
 */
import { describe, it, expect, vi, beforeEach, afterEach } from 'vitest';
import { render, screen, waitFor, fireEvent, act } from '@testing-library/react';
import { appQueryClient, resetAppQueryClient } from '../features/query/appQueryClient';
import { queryKeys } from '../features/query/queryKeys';
import {
    clearAllIdbEntries,
    deleteIdbEntry,
    isIdbAvailable,
    readIdbEntry,
    writeIdbEntry,
} from '../features/query/idbCache';
import { useUiStore } from '../features/ui/uiStore';
import {
    CONSUMED_CACHE_KEY_PREFIX,
    buildConsumedSnapshot,
    useAdjustMealGramsMutation,
    useDeleteConsumedMealMutation,
    useNutritionTargetsQuery,
    useTodayDiaryQuery,
    writeConsumedLocalCache,
} from '../features/diary/diaryQueries';
import { clearUserQueryCache } from '../queryClient';
import { clearTargetsCache, readTargetsCache, writeTargetsCache } from '../utils/targetsCache';
import { fetchWithAuth } from '../config/api';

vi.mock('../config/api', () => ({
    fetchWithAuth: vi.fn(),
}));

const okJson = (body: unknown, ok = true, status = 200) => ({
    ok,
    status,
    json: async () => body,
}) as unknown as Response;

function installMockIndexedDb() {
    const store = new Map<string, unknown>();

    const makeRequest = <T,>(executor: () => T): IDBRequest<T> => {
        const req = {
            onsuccess: null as ((this: IDBRequest<T>, ev: Event) => unknown) | null,
            onerror: null as ((this: IDBRequest<T>, ev: Event) => unknown) | null,
        } as unknown as IDBRequest<T>;
        queueMicrotask(() => {
            try {
                (req as { result: T }).result = executor();
                req.onsuccess?.call(req, new Event('success'));
            } catch (err) {
                (req as { error: DOMException }).error = err as DOMException;
                req.onerror?.call(req, new Event('error'));
            }
        });
        return req;
    };

    const mockDb = {
        objectStoreNames: { contains: () => true },
        createObjectStore: vi.fn(),
        close: vi.fn(),
        transaction: () => ({
            objectStore: () => ({
                get: (key: string) => makeRequest(() => store.get(key)),
                put: (val: { key: string }) => makeRequest(() => {
                    store.set(val.key, val);
                    return val.key;
                }),
                delete: (key: string) => makeRequest(() => {
                    store.delete(key);
                    return undefined;
                }),
                clear: () => makeRequest(() => {
                    store.clear();
                    return undefined;
                }),
            }),
        }),
    };

    const fakeIndexedDb = {
        open: () => {
            const req = {
                onsuccess: null as ((this: IDBRequest<IDBDatabase>, ev: Event) => unknown) | null,
                onerror: null as ((this: IDBRequest<IDBDatabase>, ev: Event) => unknown) | null,
                onupgradeneeded: null as ((this: IDBOpenDBRequest, ev: IDBVersionChangeEvent) => unknown) | null,
                onblocked: null,
            } as unknown as IDBOpenDBRequest;
            queueMicrotask(() => {
                (req as { result: unknown }).result = mockDb;
                req.onupgradeneeded?.call(req, {} as IDBVersionChangeEvent);
                req.onsuccess?.call(req, new Event('success'));
            });
            return req;
        },
    };

    Object.defineProperty(globalThis, 'indexedDB', {
        configurable: true,
        writable: true,
        value: fakeIndexedDb,
    });

    return store;
}

describe('Fase 2 · queryKeys, appQueryClient y teardown atómico', () => {
    beforeEach(() => {
        localStorage.clear();
        clearTargetsCache();
        resetAppQueryClient();
        vi.mocked(fetchWithAuth).mockReset();
    });

    afterEach(() => {
        resetAppQueryClient();
    });

    it('acota las queryKeys por userId yclearUserQueryCache evicta TanStack + uiStore', async () => {
        const keyA = queryKeys.diary.today('user-a', '2026-12-01');
        const keyB = queryKeys.diary.today('user-b', '2026-12-01');
        expect(keyA).toEqual(['diary', 'today', 'user-a', '2026-12-01']);
        expect(keyA).not.toEqual(keyB);

        const fetcher = vi.fn().mockResolvedValue({ ok: true, calories: 2100 });
        const [r1, r2] = await Promise.all([
            appQueryClient.fetchQuery({ queryKey: queryKeys.nutrition.targets('user-a'), queryFn: fetcher }),
            appQueryClient.fetchQuery({ queryKey: queryKeys.nutrition.targets('user-a'), queryFn: fetcher }),
        ]);
        expect(fetcher).toHaveBeenCalledTimes(1);
        expect(r1).toEqual(r2);

        useUiStore.getState().markMealPending('m1', 'deleting');
        useUiStore.getState().setDiaryMealsExpanded(true);
        expect(appQueryClient.getQueryData(queryKeys.nutrition.targets('user-a'))).toBeDefined();

        clearUserQueryCache();

        expect(appQueryClient.getQueryData(queryKeys.nutrition.targets('user-a'))).toBeUndefined();
        expect(useUiStore.getState().pendingMealIds).toEqual({});
        expect(useUiStore.getState().diaryMealsExpanded).toBe(false);
    });
});

describe('Fase 2 · idbCache offline persistence', () => {
    const originalIndexedDb = Object.getOwnPropertyDescriptor(globalThis, 'indexedDB');

    afterEach(() => {
        if (originalIndexedDb) {
            Object.defineProperty(globalThis, 'indexedDB', originalIndexedDb);
        } else {
            delete (globalThis as { indexedDB?: unknown }).indexedDB;
        }
        vi.restoreAllMocks();
    });

    it('degrada en silencio cuando indexedDB no existe', async () => {
        Object.defineProperty(globalThis, 'indexedDB', {
            configurable: true,
            writable: true,
            value: undefined,
        });
        expect(isIdbAvailable()).toBe(false);
        await expect(writeIdbEntry('k1', 'u1', { calories: 500 })).resolves.toBeUndefined();
        await expect(readIdbEntry('k1', 'u1')).resolves.toBeNull();
        await expect(deleteIdbEntry('k1')).resolves.toBeUndefined();
        await expect(clearAllIdbEntries()).resolves.toBeUndefined();
    });

    it('escribe, lee por userId, respeta expiración TTL y soporta delete/clear con indexedDB simulada', async () => {
        const store = installMockIndexedDb();
        expect(isIdbAvailable()).toBe(true);

        await writeIdbEntry('diary:today:u1:2026-12-01', 'u1', { calories: 640 }, 10_000);
        expect(store.size).toBe(1);
        expect(await readIdbEntry('diary:today:u1:2026-12-01', 'u1')).toEqual({ calories: 640 });
        expect(await readIdbEntry('diary:today:u1:2026-12-01', 'u2')).toBeNull();

        await writeIdbEntry('expired', 'u1', { calories: 100 }, -1);
        expect(await readIdbEntry('expired', 'u1')).toBeNull();

        await deleteIdbEntry('diary:today:u1:2026-12-01');
        expect(await readIdbEntry('diary:today:u1:2026-12-01', 'u1')).toBeNull();

        await writeIdbEntry('k2', 'u1', { calories: 200 });
        expect(store.size).toBe(2);
        await clearAllIdbEntries();
        expect(store.size).toBe(0);
    });
});

describe('Fase 2 · Zustand useUiStore', () => {
    beforeEach(() => {
        useUiStore.getState().resetUiState();
    });

    it('gestiona pendingMealIds, sheets activas, expansión y resetUiState', () => {
        useUiStore.getState().markMealPending('meal-1', 'deleting');
        useUiStore.getState().markMealPending('meal-2', 'adjusting');
        expect(useUiStore.getState().isMealPending('meal-1')).toBe(true);
        expect(useUiStore.getState().pendingMealIds).toEqual({
            'meal-1': 'deleting',
            'meal-2': 'adjusting',
        });

        useUiStore.getState().clearMealPending('meal-1');
        expect(useUiStore.getState().isMealPending('meal-1')).toBe(false);
        expect(useUiStore.getState().isMealPending('meal-2')).toBe(true);

        useUiStore.getState().setActiveDiarySheet('log');
        useUiStore.getState().setDiaryMealsExpanded(true);
        expect(useUiStore.getState().activeDiarySheet).toBe('log');
        expect(useUiStore.getState().diaryMealsExpanded).toBe(true);

        useUiStore.getState().resetUiState();
        expect(useUiStore.getState().pendingMealIds).toEqual({});
        expect(useUiStore.getState().activeDiarySheet).toBe('none');
        expect(useUiStore.getState().diaryMealsExpanded).toBe(false);
    });
});

function TargetsHarness({ userId }: { userId: string | null }) {
    const { targets } = useNutritionTargetsQuery(userId);
    if (targets === null) return <div>cargando</div>;
    if (!targets.ok) return <div>faltan:{(targets.missing_fields || []).join(',')}</div>;
    return <div>metas:{targets.calories}</div>;
}

describe('Fase 2 · useNutritionTargetsQuery', () => {
    const METAS = { ok: true, calories: 2150, macros: { protein: '150g', carbs: '220g', fats: '70g' } };

    beforeEach(() => {
        localStorage.clear();
        clearTargetsCache();
        resetAppQueryClient();
        vi.mocked(fetchWithAuth).mockReset();
    });

    it('hidrata desde targetsCache al instante, es fail-closed ante error de red y acata missing_fields', async () => {
        writeTargetsCache('u1', METAS);
        vi.mocked(fetchWithAuth).mockRejectedValueOnce(new Error('network down'));

        render(<TargetsHarness userId="u1" />);
        expect(screen.getByText('metas:2150')).toBeInTheDocument();

        await waitFor(() => expect(fetchWithAuth).toHaveBeenCalledTimes(1));
        expect(screen.getByText('metas:2150')).toBeInTheDocument();

        vi.mocked(fetchWithAuth).mockResolvedValueOnce(
            okJson({ ok: false, missing_fields: ['weight'] }),
        );
        resetAppQueryClient();
        render(<TargetsHarness userId="u1" />);

        await waitFor(() => expect(screen.getByText('faltan:weight')).toBeInTheDocument());

        clearTargetsCache();
        expect(readTargetsCache('u1')).toBeNull();
        expect(appQueryClient.getQueryData(queryKeys.nutrition.targets('u1'))).toBeUndefined();
    });
});

function DiaryMutationsHarness({ userId, dateStr }: { userId: string; dateStr: string }) {
    const cacheKey = `${CONSUMED_CACHE_KEY_PREFIX}${userId}_${dateStr}`;
    const { consumed } = useTodayDiaryQuery({ userId, dateStr, consumedCacheKey: cacheKey });
    const delMutation = useDeleteConsumedMealMutation({ userId, dateStr, consumedCacheKey: cacheKey });
    const adjustMutation = useAdjustMealGramsMutation({ userId, dateStr, consumedCacheKey: cacheKey });

    return (
        <div>
            <div data-testid="totals">{consumed.calories}:{consumed.protein}</div>
            <ul>
                {consumed.meals.map((m) => (
                    <li key={m.id}>{m.meal_name} ({m.calories})</li>
                ))}
            </ul>
            <button
                type="button"
                onClick={() => delMutation.mutate({ meal: consumed.meals[0]!, sessionId: null })}
            >
                delete-first
            </button>
            <button
                type="button"
                onClick={() => adjustMutation.mutate({
                    mealId: 'meal-1',
                    payload: { indice: 0, gramos: 200 },
                    optimisticTotals: { calories: 600 },
                })}
            >
                adjust-first
            </button>
        </div>
    );
}

describe('Fase 2 · mutaciones optimistas en 0 ms y rollback en useDeleteConsumedMealMutation / useAdjustMealGramsMutation', () => {
    const DATE = '2026-12-01';
    const KEY = `${CONSUMED_CACHE_KEY_PREFIX}u1_${DATE}`;
    const M1 = { id: 'meal-1', meal_name: 'Pollo', calories: 400, protein: 40, carbs: 10, healthy_fats: 12 };
    const M2 = { id: 'meal-2', meal_name: 'Avena', calories: 250, protein: 10, carbs: 40, healthy_fats: 5 };

    beforeEach(() => {
        localStorage.clear();
        resetAppQueryClient();
        vi.mocked(fetchWithAuth).mockReset();
    });

    it('borra en 0 ms antes de que responda el DELETE y actualiza localStorage; hace rollback si falla', async () => {
        const snapshot = buildConsumedSnapshot({
            meals: [M1, M2],
            totals: { calories: 650, protein: 50, carbs: 50, healthy_fats: 17 },
            cacheKey: KEY,
        });
        writeConsumedLocalCache(KEY, snapshot);

        let resolveDelete!: (val: Response) => void;
        vi.mocked(fetchWithAuth).mockImplementation((_url, opts) => {
            if (opts?.method === 'DELETE') {
                return new Promise<Response>((r) => {
                    resolveDelete = r;
                });
            }
            return Promise.resolve(okJson({ totals: { calories: 650, protein: 50, carbs: 50, healthy_fats: 17 }, meals: [M1, M2] }));
        });

        render(<DiaryMutationsHarness userId="u1" dateStr={DATE} />);
        await waitFor(() => expect(screen.getByTestId('totals')).toHaveTextContent('650:50'));

        fireEvent.click(screen.getByText('delete-first'));

        // Optimista en 0 ms ANTES de resolver la red:
        await waitFor(() => {
            expect(screen.queryByText(/Pollo/)).toBeNull();
            expect(screen.getByTestId('totals')).toHaveTextContent('250:10');
        });
        expect(useUiStore.getState().isMealPending('meal-1')).toBe(true);
        const storedMid = JSON.parse(localStorage.getItem(KEY) || '{}');
        expect(storedMid.calories).toBe(250);

        // Si el DELETE falla en el servidor -> rollback completo
        await act(async () => {
            resolveDelete(okJson({ detail: 'error' }, false, 500));
        });

        await waitFor(() => {
            expect(screen.getByText(/Pollo/)).toBeInTheDocument();
            expect(screen.getByTestId('totals')).toHaveTextContent('650:50');
        });
        expect(useUiStore.getState().isMealPending('meal-1')).toBe(false);
        const storedAfterRollback = JSON.parse(localStorage.getItem(KEY) || '{}');
        expect(storedAfterRollback.calories).toBe(650);
    });

    it('acepta 404 como borrado idempotente sin revertir el estado optimista', async () => {
        vi.mocked(fetchWithAuth).mockImplementation((_url, opts) => {
            if (opts?.method === 'DELETE') {
                return Promise.resolve(okJson({ detail: 'Not found' }, false, 404));
            }
            return Promise.resolve(okJson({ totals: { calories: 650, protein: 50, carbs: 50, healthy_fats: 17 }, meals: [M1, M2] }));
        });

        render(<DiaryMutationsHarness userId="u1" dateStr={DATE} />);
        await waitFor(() => expect(screen.getByText(/Pollo/)).toBeInTheDocument());

        fireEvent.click(screen.getByText('delete-first'));

        await waitFor(() => {
            expect(screen.queryByText(/Pollo/)).toBeNull();
            expect(useUiStore.getState().isMealPending('meal-1')).toBe(false);
        });
        expect(screen.getByTestId('totals')).toHaveTextContent('250:10');
    });

    it('useAdjustMealGramsMutation aplica totales optimistas en 0 ms, reconcilia con servidor y revierte si falla', async () => {
        let resolvePost!: (val: Response) => void;
        vi.mocked(fetchWithAuth).mockImplementation((_url, opts) => {
            if (opts?.method === 'POST') {
                return new Promise<Response>((r) => {
                    resolvePost = r;
                });
            }
            return Promise.resolve(okJson({ totals: { calories: 400, protein: 40, carbs: 10, healthy_fats: 12 }, meals: [M1] }));
        });

        render(<DiaryMutationsHarness userId="u1" dateStr={DATE} />);
        await waitFor(() => expect(screen.getByTestId('totals')).toHaveTextContent('400:40'));

        fireEvent.click(screen.getByText('adjust-first'));

        await waitFor(() => expect(screen.getByTestId('totals')).toHaveTextContent('600:40'));

        await act(async () => {
            resolvePost(okJson({
                success: true,
                meal: { ...M1, calories: 580, protein: 56 },
            }));
        });

        await waitFor(() => expect(screen.getByTestId('totals')).toHaveTextContent('580:56'));

        // Segundo ajuste que falla -> rollback al valor reconciliado (580:56)
        vi.mocked(fetchWithAuth).mockResolvedValueOnce(okJson({ detail: 'fail' }, false, 500));
        fireEvent.click(screen.getByText('adjust-first'));
        await waitFor(() => expect(screen.getByTestId('totals')).toHaveTextContent('580:56'));
        expect(useUiStore.getState().isMealPending('meal-1')).toBe(false);
    });
});
