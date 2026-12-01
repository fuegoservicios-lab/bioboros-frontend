/**
 * [Fase 2] Catálogo tipado de queryKeys de TanStack Query.
 *
 * Todas las claves con PII llevan `userId` para garantizar aislamiento estructural
 * entre cuentas en dispositivos compartidos y limpieza selectiva por dominio.
 */
export const queryKeys = {
    nutrition: {
        all: ['nutrition'] as const,
        targets: (userId: string | null | undefined) =>
            ['nutrition', 'targets', userId || 'anon'] as const,
    },
    diary: {
        all: ['diary'] as const,
        today: (userId: string | null | undefined, dateStr: string) =>
            ['diary', 'today', userId || 'anon', dateStr] as const,
        day: (userId: string | null | undefined, dateStr: string) =>
            ['diary', 'day', userId || 'anon', dateStr] as const,
        mealDetail: (mealId: string) => ['diary', 'meal', mealId] as const,
    },
    pantry: {
        all: ['pantry'] as const,
        list: (userId: string | null | undefined) =>
            ['pantry', 'list', userId || 'anon'] as const,
    },
    history: {
        all: ['history'] as const,
        list: (userId: string | null | undefined) =>
            ['history', 'list', userId || 'anon'] as const,
    },
} as const;
