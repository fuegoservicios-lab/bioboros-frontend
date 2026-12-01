/**
 * [Fase 2] Provider de TanStack Query montado dentro del shell perezoso del dashboard.
 *
 * Mantiene `@tanstack/react-query` y `zustand` fuera del entry chunk inicial (`arranqueJS`)
 * y sincroniza revalidaciones al recuperar conectividad (`online`).
 */
import { type ReactNode, useEffect } from 'react';
import { QueryClientProvider } from '@tanstack/react-query';
import { appQueryClient } from './appQueryClient';
import { queryKeys } from './queryKeys';

export interface AppQueryProviderProps {
    children: ReactNode;
}

export function AppQueryProvider({ children }: AppQueryProviderProps) {
    useEffect(() => {
        const handleOnline = () => {
            void appQueryClient.invalidateQueries({ queryKey: queryKeys.diary.all, stale: true });
            void appQueryClient.invalidateQueries({ queryKey: queryKeys.nutrition.all, stale: true });
        };
        window.addEventListener('online', handleOnline);
        return () => {
            window.removeEventListener('online', handleOnline);
        };
    }, []);

    return (
        <QueryClientProvider client={appQueryClient}>
            {children}
        </QueryClientProvider>
    );
}

export default AppQueryProvider;
