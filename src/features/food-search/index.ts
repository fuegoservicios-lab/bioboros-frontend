/**
 * [Fase 4] Fachada pública del buscador cliente de alimentos con puente JS → Rust/WASM.
 */
import {
    defaultQtyFor,
    defaultUnitFor,
    previewLine,
    rankOf as jsRankOf,
    unitsFor,
} from './foodSearchBridge';
import type { DishCatalogItem, FoodCatalogItem, FoodSearchResult } from './types';
import {
    createWasmAdapter,
    getActiveFoodSearchBackend,
    getActiveFoodSearchEngine,
    registerWasmFoodSearchEngine,
} from './wasmBridge';

export { jsFoodSearchEngine } from './jsEngine';
export {
    createWasmAdapter,
    getActiveFoodSearchBackend,
    getActiveFoodSearchEngine,
    registerWasmFoodSearchEngine,
};
export { defaultQtyFor, defaultUnitFor, previewLine, unitsFor };
export {
    searchRemoteFoods,
    mergeLocalAndRemoteFoodResults,
} from './remoteFoodSearchApi';
export type {
    RemoteFoodSearchParams,
    RemoteFoodSearchItem,
} from './remoteFoodSearchApi';

export function rankOf(haystackNorm: string, qNorm: string): number {
    const engine = getActiveFoodSearchEngine();
    return engine.rankOf ? engine.rankOf(haystackNorm, qNorm) : jsRankOf(haystackNorm, qNorm);
}

export function searchFoods(
    query: string,
    foods: readonly FoodCatalogItem[] | null | undefined,
    dishes: readonly DishCatalogItem[] | null | undefined,
    max = 12,
): FoodSearchResult[] {
    return getActiveFoodSearchEngine().search(query, foods, dishes, max);
}

export type {
    DishCatalogItem,
    FoodCatalogItem,
    FoodPortionSpec,
    FoodSearchBackend,
    FoodSearchEngine,
    FoodSearchResult,
    FoodUnitOption,
    LinePreviewMacros,
    WasmFoodSearchExports,
} from './types';
