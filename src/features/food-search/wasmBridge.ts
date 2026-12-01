/**
 * [Fase 4] Registro fail-open del motor Rust/WASM cliente de `bioboros-core`.
 * Por defecto usa `jsFoodSearchEngine`; al registrar un módulo WASM, cualquier excepción
 * o salida inválida revierte silenciosamente a la implementación JavaScript de referencia.
 */
import { jsFoodSearchEngine } from './jsEngine';
import type {
    DishCatalogItem,
    FoodCatalogItem,
    FoodSearchBackend,
    FoodSearchEngine,
    FoodSearchResult,
    WasmFoodSearchExports,
} from './types';

let registeredWasmEngine: FoodSearchEngine | null = null;

/** Registra (o limpia con `null`) el motor WASM activo para búsqueda de alimentos. */
export function registerWasmFoodSearchEngine(engine: FoodSearchEngine | null): void {
    registeredWasmEngine = engine;
}

/** Construye un adaptador `FoodSearchEngine` sobre exports `wasm-bindgen` con fallback fail-open a JS. */
export function createWasmAdapter(
    wasmModule: WasmFoodSearchExports,
    fallback: FoodSearchEngine = jsFoodSearchEngine,
): FoodSearchEngine {
    return {
        backend: 'wasm',
        search(
            query: string,
            foods: readonly FoodCatalogItem[] | null | undefined,
            dishes: readonly DishCatalogItem[] | null | undefined,
            max = 12,
        ): FoodSearchResult[] {
            try {
                const rawJson = wasmModule.search_foods_json(
                    query,
                    JSON.stringify(foods ?? []),
                    JSON.stringify(dishes ?? []),
                    max,
                );
                const parsed: unknown = JSON.parse(rawJson);
                if (Array.isArray(parsed)) {
                    return parsed as FoodSearchResult[];
                }
            } catch {
                /* fail-open: ante cualquier error en WASM cae al motor JS sin romper el UI */
            }
            return fallback.search(query, foods, dishes, max);
        },
        rankOf(haystackNorm: string, qNorm: string): number {
            if (typeof wasmModule.rank_of === 'function') {
                try {
                    const value = wasmModule.rank_of(haystackNorm, qNorm);
                    if (typeof value === 'number') return value;
                } catch {
                    /* fallback abajo */
                }
            }
            return fallback.rankOf ? fallback.rankOf(haystackNorm, qNorm) : Number.POSITIVE_INFINITY;
        },
    };
}

/** Devuelve qué backend atiende actualmente las búsquedas cliente (`'js'` o `'wasm'`). */
export function getActiveFoodSearchBackend(): FoodSearchBackend {
    return registeredWasmEngine ? registeredWasmEngine.backend : 'js';
}

/** Devuelve la instancia de motor activa (WASM si está registrada, JS en caso contrario). */
export function getActiveFoodSearchEngine(): FoodSearchEngine {
    return registeredWasmEngine ?? jsFoodSearchEngine;
}
