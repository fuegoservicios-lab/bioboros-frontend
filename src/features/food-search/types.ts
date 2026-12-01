/**
 * [Fase 4] Contratos estrictos del motor cliente de búsqueda de alimentos,
 * preparado para enchufar el núcleo Rust/WASM (`bioboros-core`) con fail-open a JS.
 */

export type FoodSearchBackend = 'js' | 'wasm';

export interface FoodPortionSpec {
    readonly unit: string;
    readonly label: string;
    readonly grams_per_qty: number;
    readonly default?: boolean;
}

export interface FoodCatalogItem {
    readonly id: string | number;
    readonly name: string;
    readonly portions?: readonly FoodPortionSpec[];
    readonly kcal_per_100g?: number;
    readonly protein_g_per_100g?: number;
    readonly carbs_g_per_100g?: number;
    readonly fats_g_per_100g?: number;
    readonly [key: string]: unknown;
}

export interface DishCatalogItem {
    readonly slug: string;
    readonly label: string;
    readonly finished_g?: number;
    readonly per_100g?: {
        readonly kcal?: number;
        readonly protein?: number;
        readonly carbs?: number;
        readonly fats?: number;
    };
    readonly [key: string]: unknown;
}

export interface FoodSearchResult {
    readonly kind: 'dish' | 'food';
    readonly ref: string;
    readonly label: string;
    readonly sub: string;
    readonly item: FoodCatalogItem | DishCatalogItem;
    readonly rank: number;
}

export interface LinePreviewMacros {
    readonly grams: number;
    readonly kcal: number;
    readonly protein: number;
    readonly carbs: number;
    readonly fats: number;
}

export interface FoodUnitOption {
    readonly unit: string;
    readonly label: string;
}

export interface FoodSearchEngine {
    readonly backend: FoodSearchBackend;
    search(
        query: string,
        foods: readonly FoodCatalogItem[] | null | undefined,
        dishes: readonly DishCatalogItem[] | null | undefined,
        max?: number,
    ): FoodSearchResult[];
    rankOf?(haystackNorm: string, qNorm: string): number;
}

/**
 * Interfaz ABI esperada de `wasm-bindgen` (`crates/bioboros-core`).
 */
export interface WasmFoodSearchExports {
    search_foods_json(
        query: string,
        foodsJson: string,
        dishesJson: string,
        max: number,
    ): string;
    rank_of?(haystackNorm: string, qNorm: string): number;
}
