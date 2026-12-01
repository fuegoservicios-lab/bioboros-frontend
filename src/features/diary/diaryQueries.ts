/**
 * [Fase 2] Hooks TanStack Query v5 + caché offline IndexedDB + mutaciones optimistas
 * para metas nutricionales y diario de hoy.
 */
import { type MutableRefObject, useCallback, useEffect, useMemo } from 'react';
import { useMutation, useQuery } from '@tanstack/react-query';
import { resumirMicros, recordarPanel } from '../../components/dashboard/microsShared';
import { safeLocalStorageGet, safeLocalStorageSet } from '../../utils/safeLocalStorage';
import { readTargetsCache, writeTargetsCache } from '../../utils/targetsCache';
import { appQueryClient } from '../query/appQueryClient';
import { readIdbEntry, writeIdbEntry } from '../query/idbCache';
import { queryKeys } from '../query/queryKeys';
import { useUiStore } from '../ui/uiStore';
import {
    adjustConsumedMealGrams,
    deleteConsumedMeal,
    fetchConsumedDay,
    fetchNutritionTargets,
} from './diaryApi';
import type {
    AdjustMealGramsPayload,
    AdjustMealGramsResponse,
    ConsumedDayTotals,
    ConsumedMeal,
    ConsumedSnapshot,
    DeleteConsumedMealResult,
    MicrosCoverage,
    NutritionTargetsResponse,
} from './diaryTypes';

export const CONSUMED_CACHE_KEY_PREFIX = 'mealfit_tracking_consumed_';

export const CONSUMED_DEFAULT: ConsumedSnapshot = {
    calories: 0,
    protein: 0,
    carbs: 0,
    fats: 0,
    meals: [],
    micros: null,
    microsCoverage: null,
    _cacheKey: null,
};

function macroNumber(value: unknown): number {
    const parsed = Number(value);
    return Number.isFinite(parsed) ? parsed : 0;
}

export function buildConsumedSnapshot({
    meals,
    totals,
    cacheKey,
}: {
    meals?: ConsumedMeal[] | null;
    totals?: ConsumedDayTotals | null;
    cacheKey: string | null;
}): ConsumedSnapshot {
    recordarPanel(totals?.micros_coverage?.panel);
    if (!Array.isArray(meals)) {
        return {
            calories: macroNumber(totals?.calories),
            protein: macroNumber(totals?.protein),
            carbs: macroNumber(totals?.carbs),
            fats: macroNumber(totals?.healthy_fats ?? totals?.fats),
            meals: [],
            micros: totals?.micros ?? null,
            microsCoverage: totals?.micros_coverage ?? { con_datos: 0, total: 0 },
            _fetched: true,
            _cacheKey: cacheKey,
        };
    }

    const resumido = resumirMicros(meals) as {
        micros: Record<string, number | null> | null;
        coverage: MicrosCoverage;
    };
    return {
        calories: Math.round(meals.reduce((sum, meal) => sum + macroNumber(meal?.calories), 0)),
        protein: Math.round(meals.reduce((sum, meal) => sum + macroNumber(meal?.protein), 0)),
        carbs: Math.round(meals.reduce((sum, meal) => sum + macroNumber(meal?.carbs), 0)),
        fats: Math.round(
            meals.reduce((sum, meal) => sum + macroNumber(meal?.healthy_fats ?? meal?.fats), 0),
        ),
        meals,
        micros: resumido.micros,
        microsCoverage: resumido.coverage,
        _fetched: true,
        _cacheKey: cacheKey,
    };
}

export function readConsumedLocalCache(key: string | null): ConsumedSnapshot | null {
    if (!key) return null;
    try {
        const raw = safeLocalStorageGet(key, null) as string | null;
        if (!raw) return null;
        const parsed = JSON.parse(raw) as Partial<ConsumedSnapshot> | null;
        if (!parsed || typeof parsed.calories !== 'number') return null;
        return {
            calories: parsed.calories,
            protein: macroNumber(parsed.protein),
            carbs: macroNumber(parsed.carbs),
            fats: macroNumber(parsed.fats),
            meals: Array.isArray(parsed.meals) ? parsed.meals : [],
            micros: parsed.micros ?? null,
            microsCoverage: parsed.microsCoverage ?? null,
            ...(parsed._fetched !== undefined ? { _fetched: parsed._fetched } : {}),
            _cacheKey: key,
        };
    } catch {
        return null;
    }
}

export function writeConsumedLocalCache(
    key: string | null,
    snapshot: ConsumedSnapshot | null | undefined,
): void {
    if (!key || !snapshot?._fetched || snapshot._cacheKey !== key) return;
    try {
        safeLocalStorageSet(key, JSON.stringify(snapshot));
    } catch {
        /* best-effort */
    }
}

function getTargetsIdbKey(userId: string): string {
    return `targets:${userId}`;
}

function getDiaryTodayIdbKey(userId: string, dateStr: string): string {
    return `diary:today:${userId}:${dateStr}`;
}

function persistConsumedSnapshot(
    userId: string | null | undefined,
    dateStr: string,
    consumedCacheKey: string | null,
    snapshot: ConsumedSnapshot,
): void {
    writeConsumedLocalCache(consumedCacheKey, snapshot);
    if (userId && userId !== 'guest' && dateStr) {
        void writeIdbEntry(getDiaryTodayIdbKey(userId, dateStr), userId, snapshot);
    }
}

export function useNutritionTargetsQuery(userId: string | null | undefined) {
    const queryKey = useMemo(() => queryKeys.nutrition.targets(userId), [userId]);

    const query = useQuery<NutritionTargetsResponse>(
        {
            queryKey,
            initialData: () => {
                const cached = readTargetsCache(userId) as NutritionTargetsResponse | null;
                return cached ?? undefined;
            },
            initialDataUpdatedAt: 0,
            staleTime: 0,
            refetchOnMount: 'always',
            queryFn: async () => {
                const nuevo = await fetchNutritionTargets();
                if (nuevo.ok && userId) {
                    writeTargetsCache(userId, nuevo);
                    void writeIdbEntry(getTargetsIdbKey(userId), userId, nuevo);
                }
                if (!nuevo.ok && !nuevo.missing_fields?.length) {
                    const prevCache = appQueryClient.getQueryData<NutritionTargetsResponse>(queryKey);
                    const localFallback = readTargetsCache(userId) as NutritionTargetsResponse | null;
                    const vigente = prevCache?.ok ? prevCache : localFallback;
                    if (vigente?.ok) {
                        return vigente;
                    }
                }
                return nuevo;
            },
        },
        appQueryClient,
    );

    useEffect(() => {
        if (!userId) return undefined;
        let active = true;
        const current = appQueryClient.getQueryData<NutritionTargetsResponse>(queryKey);
        if (current?.ok || readTargetsCache(userId)) {
            return undefined;
        }
        void readIdbEntry<NutritionTargetsResponse>(getTargetsIdbKey(userId), userId).then((idbData) => {
            if (!active || !idbData?.ok) return;
            const latest = appQueryClient.getQueryData<NutritionTargetsResponse>(queryKey);
            if (!latest || (!latest.ok && !latest.missing_fields?.length)) {
                writeTargetsCache(userId, idbData);
                appQueryClient.setQueryData(queryKey, idbData);
            }
        });
        return () => {
            active = false;
        };
    }, [userId, queryKey]);

    const { refetch } = query;
    const refetchTargets = useCallback(() => refetch(), [refetch]);
    const localSync = readTargetsCache(userId) as NutritionTargetsResponse | null;
    const targets = query.data ?? localSync ?? null;

    return {
        targets,
        isFetching: query.isFetching,
        refetchTargets,
    };
}

export interface UseTodayDiaryQueryOptions {
    userId: string | null | undefined;
    dateStr: string;
    consumedCacheKey: string | null;
    deletedIdsRef?: MutableRefObject<Set<string>>;
}

export function useTodayDiaryQuery({
    userId,
    dateStr,
    consumedCacheKey,
    deletedIdsRef,
}: UseTodayDiaryQueryOptions) {
    const isLoggedIn = Boolean(userId && userId !== 'guest');
    const queryKey = useMemo(() => queryKeys.diary.today(userId, dateStr), [userId, dateStr]);

    const query = useQuery<ConsumedSnapshot>(
        {
            queryKey,
            enabled: isLoggedIn && Boolean(dateStr),
            initialData: () => readConsumedLocalCache(consumedCacheKey) ?? undefined,
            initialDataUpdatedAt: 0,
            staleTime: 0,
            refetchOnMount: 'always',
            queryFn: async () => {
                if (!userId || userId === 'guest') {
                    return { ...CONSUMED_DEFAULT, _cacheKey: consumedCacheKey };
                }
                try {
                    const tzOffset = new Date().getTimezoneOffset();
                    const data = await fetchConsumedDay(userId, dateStr, tzOffset);
                    if (data.totals) {
                        const deletedSet = deletedIdsRef?.current;
                        const filtradas = Array.isArray(data.meals)
                            ? data.meals.filter((m) => !deletedSet?.has(m?.id))
                            : data.meals;
                        const nextSnapshot = buildConsumedSnapshot({
                            meals: filtradas ?? null,
                            totals: data.totals,
                            cacheKey: consumedCacheKey,
                        });
                        persistConsumedSnapshot(userId, dateStr, consumedCacheKey, nextSnapshot);
                        return nextSnapshot;
                    }
                    const existing = appQueryClient.getQueryData<ConsumedSnapshot>(queryKey)
                        ?? readConsumedLocalCache(consumedCacheKey);
                    if (existing?._fetched) {
                        return existing;
                    }
                    return { ...CONSUMED_DEFAULT, _cacheKey: consumedCacheKey };
                } catch (err) {
                    const existing = appQueryClient.getQueryData<ConsumedSnapshot>(queryKey)
                        ?? readConsumedLocalCache(consumedCacheKey);
                    if (existing?._fetched) {
                        return existing;
                    }
                    throw err;
                }
            },
        },
        appQueryClient,
    );

    useEffect(() => {
        if (!isLoggedIn || !userId || !dateStr) return undefined;
        let active = true;
        const current = appQueryClient.getQueryData<ConsumedSnapshot>(queryKey);
        if (current?._fetched || readConsumedLocalCache(consumedCacheKey)?._fetched) {
            return undefined;
        }
        void readIdbEntry<ConsumedSnapshot>(getDiaryTodayIdbKey(userId, dateStr), userId).then(
            (idbSnapshot) => {
                if (!active || !idbSnapshot?._fetched) return;
                const latest = appQueryClient.getQueryData<ConsumedSnapshot>(queryKey);
                if (latest?._fetched) return;
                const normalized: ConsumedSnapshot = { ...idbSnapshot, _cacheKey: consumedCacheKey };
                writeConsumedLocalCache(consumedCacheKey, normalized);
                appQueryClient.setQueryData(queryKey, normalized);
            },
        );
        return () => {
            active = false;
        };
    }, [isLoggedIn, userId, dateStr, consumedCacheKey, queryKey]);

    const localCached = readConsumedLocalCache(consumedCacheKey);
    const snapshot: ConsumedSnapshot = query.data && query.data._cacheKey === consumedCacheKey
        ? query.data
        : localCached ?? { ...CONSUMED_DEFAULT, _cacheKey: consumedCacheKey };

    const loading = isLoggedIn && !snapshot._fetched && query.isPending;

    const applyOptimisticMealAdd = useCallback(
        (optMeal: ConsumedMeal | null | undefined) => {
            if (!isLoggedIn || !optMeal?.id) return;
            appQueryClient.setQueryData<ConsumedSnapshot>(queryKey, (prev) => {
                const base = prev ?? readConsumedLocalCache(consumedCacheKey) ?? undefined;
                const existing = Array.isArray(base?.meals) ? base.meals : [];
                if (existing.some((m) => m?.id === optMeal.id)) return base;
                const next = buildConsumedSnapshot({
                    meals: [optMeal, ...existing],
                    cacheKey: consumedCacheKey,
                });
                persistConsumedSnapshot(userId, dateStr, consumedCacheKey, next);
                return next;
            });
        },
        [isLoggedIn, queryKey, consumedCacheKey, userId, dateStr],
    );

    const applyOptimisticMealRemove = useCallback(
        (mealId: string) => {
            if (!isLoggedIn || !mealId) return;
            appQueryClient.setQueryData<ConsumedSnapshot>(queryKey, (prev) => {
                const base = prev ?? readConsumedLocalCache(consumedCacheKey);
                const existing = Array.isArray(base?.meals) ? base.meals : [];
                const next = buildConsumedSnapshot({
                    meals: existing.filter((m) => m?.id !== mealId),
                    cacheKey: consumedCacheKey,
                });
                persistConsumedSnapshot(userId, dateStr, consumedCacheKey, next);
                return next;
            });
        },
        [isLoggedIn, queryKey, consumedCacheKey, userId, dateStr],
    );

    const { refetch } = query;
    const refetchTodayDiary = useCallback(() => refetch(), [refetch]);

    return {
        consumed: snapshot,
        loading,
        refetchTodayDiary,
        applyOptimisticMealAdd,
        applyOptimisticMealRemove,
    };
}

export interface DeleteMealVariables {
    meal: ConsumedMeal;
    sessionId: string | null;
    isPastMeal?: boolean;
    fallbackError?: string;
}

interface DeleteMealContext {
    previousSnapshot: ConsumedSnapshot | undefined;
    mealId: string;
    isPastMeal: boolean;
}

export interface UseDeleteConsumedMealMutationOptions {
    userId: string | null | undefined;
    dateStr: string;
    consumedCacheKey: string | null;
    deletedIdsRef?: MutableRefObject<Set<string>>;
}

export function useDeleteConsumedMealMutation({
    userId,
    dateStr,
    consumedCacheKey,
    deletedIdsRef,
}: UseDeleteConsumedMealMutationOptions) {
    const queryKey = queryKeys.diary.today(userId, dateStr);

    return useMutation<DeleteConsumedMealResult, Error, DeleteMealVariables, DeleteMealContext>(
        {
            onMutate: async ({ meal, isPastMeal = false }) => {
                useUiStore.getState().markMealPending(meal.id, 'deleting');
                deletedIdsRef?.current.add(meal.id);

                if (isPastMeal || !userId || userId === 'guest') {
                    return { previousSnapshot: undefined, mealId: meal.id, isPastMeal };
                }

                await appQueryClient.cancelQueries({ queryKey });
                const previousSnapshot = appQueryClient.getQueryData<ConsumedSnapshot>(queryKey)
                    ?? readConsumedLocalCache(consumedCacheKey)
                    ?? undefined;

                if (previousSnapshot) {
                    const nextSnapshot = buildConsumedSnapshot({
                        meals: (previousSnapshot.meals || []).filter((m) => m?.id !== meal.id),
                        cacheKey: consumedCacheKey,
                    });
                    appQueryClient.setQueryData(queryKey, nextSnapshot);
                    persistConsumedSnapshot(userId, dateStr, consumedCacheKey, nextSnapshot);
                }

                return { previousSnapshot, mealId: meal.id, isPastMeal };
            },
            mutationFn: async ({ meal, sessionId, fallbackError }) =>
                deleteConsumedMeal(meal.id, sessionId, fallbackError),
            onError: (_err, _vars, ctx) => {
                if (ctx?.mealId) {
                    deletedIdsRef?.current.delete(ctx.mealId);
                }
                if (ctx && !ctx.isPastMeal && ctx.previousSnapshot) {
                    appQueryClient.setQueryData(queryKey, ctx.previousSnapshot);
                    persistConsumedSnapshot(userId, dateStr, consumedCacheKey, ctx.previousSnapshot);
                }
            },
            onSettled: (_data, _err, vars) => {
                useUiStore.getState().clearMealPending(vars.meal.id);
            },
        },
        appQueryClient,
    );
}

export interface AdjustMealGramsVariables {
    mealId: string;
    payload: AdjustMealGramsPayload;
    optimisticTotals?: {
        calories?: number;
        protein?: number;
        carbs?: number;
        healthy_fats?: number;
    };
}

interface AdjustMealGramsContext {
    previousSnapshot: ConsumedSnapshot | undefined;
    mealId: string;
}

export interface UseAdjustMealGramsMutationOptions {
    userId: string | null | undefined;
    dateStr: string;
    consumedCacheKey: string | null;
}

export function useAdjustMealGramsMutation({
    userId,
    dateStr,
    consumedCacheKey,
}: UseAdjustMealGramsMutationOptions) {
    const queryKey = queryKeys.diary.today(userId, dateStr);

    return useMutation<AdjustMealGramsResponse, Error, AdjustMealGramsVariables, AdjustMealGramsContext>(
        {
            onMutate: async ({ mealId, optimisticTotals }) => {
                useUiStore.getState().markMealPending(mealId, 'adjusting');

                if (!userId || userId === 'guest') {
                    return { previousSnapshot: undefined, mealId };
                }

                await appQueryClient.cancelQueries({ queryKey });
                const previousSnapshot = appQueryClient.getQueryData<ConsumedSnapshot>(queryKey)
                    ?? readConsumedLocalCache(consumedCacheKey)
                    ?? undefined;

                if (previousSnapshot && optimisticTotals) {
                    const updatedMeals = (previousSnapshot.meals || []).map((m) =>
                        m?.id === mealId ? { ...m, ...optimisticTotals } : m,
                    );
                    const nextSnapshot = buildConsumedSnapshot({
                        meals: updatedMeals,
                        cacheKey: consumedCacheKey,
                    });
                    appQueryClient.setQueryData(queryKey, nextSnapshot);
                    persistConsumedSnapshot(userId, dateStr, consumedCacheKey, nextSnapshot);
                }

                return { previousSnapshot, mealId };
            },
            mutationFn: async ({ mealId, payload }) => adjustConsumedMealGrams(mealId, payload),
            onSuccess: (data, { mealId }) => {
                if (!userId || userId === 'guest' || !data?.meal) return;
                const current = appQueryClient.getQueryData<ConsumedSnapshot>(queryKey)
                    ?? readConsumedLocalCache(consumedCacheKey);
                if (!current?.meals) return;
                const reconciledMeals = current.meals.map((m) =>
                    m?.id === mealId ? { ...m, ...data.meal } : m,
                );
                const nextSnapshot = buildConsumedSnapshot({
                    meals: reconciledMeals,
                    cacheKey: consumedCacheKey,
                });
                appQueryClient.setQueryData(queryKey, nextSnapshot);
                persistConsumedSnapshot(userId, dateStr, consumedCacheKey, nextSnapshot);
            },
            onError: (_err, _vars, ctx) => {
                if (ctx?.previousSnapshot) {
                    appQueryClient.setQueryData(queryKey, ctx.previousSnapshot);
                    persistConsumedSnapshot(userId, dateStr, consumedCacheKey, ctx.previousSnapshot);
                }
            },
            onSettled: (_data, _err, vars) => {
                useUiStore.getState().clearMealPending(vars.mealId);
            },
        },
        appQueryClient,
    );
}
