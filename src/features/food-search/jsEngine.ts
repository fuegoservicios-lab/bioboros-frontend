/**
 * [Fase 4] Implementación JavaScript de referencia del motor de búsqueda de alimentos.
 */
import { rankOf as rawRankOf, searchFoods as rawSearchFoods } from './foodSearchBridge';
import type { DishCatalogItem, FoodCatalogItem, FoodSearchEngine, FoodSearchResult } from './types';

export const jsFoodSearchEngine: FoodSearchEngine = {
    backend: 'js',
    search(
        query: string,
        foods: readonly FoodCatalogItem[] | null | undefined,
        dishes: readonly DishCatalogItem[] | null | undefined,
        max = 12,
    ): FoodSearchResult[] {
        return rawSearchFoods(query, foods, dishes, max);
    },
    rankOf(haystackNorm: string, qNorm: string): number {
        return rawRankOf(haystackNorm, qNorm);
    },
};
