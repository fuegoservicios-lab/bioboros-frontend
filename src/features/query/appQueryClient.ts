/**
 * [Fase 2] Singleton `appQueryClient` de TanStack Query v5.
 *
 * Convive bajo Strangler + Fachada con el `MiniQueryClient` eager de `src/queryClient.js`
 * sin aumentar `arranqueJS` y se purga atómicamente en `clearUserQueryCache()` y
 * `clearTargetsCache()`.
 */
import { QueryClient } from '@tanstack/react-query';
import { registerUserQueryCacheCleaner } from '../../queryClient';
import { registerTargetsCacheCleaner } from '../../utils/targetsCache';
import { ApiHttpError } from '../api/typedFetch';
import { useUiStore } from '../ui/uiStore';
import { clearAllIdbEntries } from './idbCache';
import { queryKeys } from './queryKeys';

const IS_TEST = import.meta.env.MODE === 'test';

export const appQueryClient = new QueryClient({
    defaultOptions: {
        queries: {
            staleTime: IS_TEST ? 0 : 30_000,
            gcTime: IS_TEST ? 0 : 30 * 60 * 1000,
            refetchOnWindowFocus: false,
            retry: (failureCount, error) => {
                if (IS_TEST) return false;
                if (error instanceof ApiHttpError && error.status >= 400 && error.status < 500) {
                    return false;
                }
                return failureCount < 2;
            },
        },
        mutations: {
            retry: false,
        },
    },
});

registerUserQueryCacheCleaner(() => {
    appQueryClient.clear();
    void clearAllIdbEntries();
    useUiStore.getState().resetUiState();
});

registerTargetsCacheCleaner(() => {
    appQueryClient.removeQueries({ queryKey: queryKeys.nutrition.all });
});

export function resetAppQueryClient(): void {
    appQueryClient.clear();
    useUiStore.getState().resetUiState();
}
