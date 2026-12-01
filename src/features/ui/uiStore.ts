/**
 * [Fase 2] Store UI liviano con Zustand v5 para estado transitorio de interfaz.
 *
 * Desacopla el estado visual (hojas activas del diario, expansión de lista y
 * mutaciones optimistas en vuelo) de `AssessmentContext`.
 */
import { create } from 'zustand';

export type PendingMealKind = 'deleting' | 'adjusting';
export type DiarySheetKind = 'none' | 'scan' | 'log' | 'share' | 'history';

export interface UiStoreState {
    pendingMealIds: Record<string, PendingMealKind>;
    activeDiarySheet: DiarySheetKind;
    diaryMealsExpanded: boolean;
    markMealPending: (mealId: string, kind: PendingMealKind) => void;
    clearMealPending: (mealId: string) => void;
    isMealPending: (mealId: string) => boolean;
    setActiveDiarySheet: (sheet: DiarySheetKind) => void;
    setDiaryMealsExpanded: (expanded: boolean) => void;
    resetUiState: () => void;
}

export const useUiStore = create<UiStoreState>((set, get) => ({
    pendingMealIds: {},
    activeDiarySheet: 'none',
    diaryMealsExpanded: false,

    markMealPending: (mealId, kind) => {
        if (!mealId) return;
        set((state) => ({
            pendingMealIds: {
                ...state.pendingMealIds,
                [mealId]: kind,
            },
        }));
    },

    clearMealPending: (mealId) => {
        if (!mealId) return;
        set((state) => {
            if (!(mealId in state.pendingMealIds)) return state;
            const nextPending = { ...state.pendingMealIds };
            delete nextPending[mealId];
            return { pendingMealIds: nextPending };
        });
    },

    isMealPending: (mealId) => {
        if (!mealId) return false;
        return Boolean(get().pendingMealIds[mealId]);
    },

    setActiveDiarySheet: (sheet) => set({ activeDiarySheet: sheet }),

    setDiaryMealsExpanded: (expanded) => set({ diaryMealsExpanded: expanded }),

    resetUiState: () => set({
        pendingMealIds: {},
        activeDiarySheet: 'none',
        diaryMealsExpanded: false,
    }),
}));
