import type {
    DishCatalogItem,
    FoodCatalogItem,
    FoodSearchResult,
    FoodUnitOption,
    LinePreviewMacros,
} from './types';

export declare function rankOf(haystackNorm: string, qNorm: string): number;

export declare function searchFoods(
    query: string,
    foods: readonly FoodCatalogItem[] | null | undefined,
    dishes: readonly DishCatalogItem[] | null | undefined,
    max?: number,
): FoodSearchResult[];

export declare function previewLine(
    entry: FoodSearchResult,
    qty: number | string,
    unit: string,
): LinePreviewMacros;

export declare function unitsFor(entry: FoodSearchResult): FoodUnitOption[];
export declare function defaultUnitFor(entry: FoodSearchResult): string;
export declare function defaultQtyFor(entry: FoodSearchResult, unit: string): number;
