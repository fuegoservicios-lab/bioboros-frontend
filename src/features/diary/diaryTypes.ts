/**
 * [Fase 2] Contratos de dominio del diario y metas nutricionales (TS estricto).
 */

export interface MealMicrosPayload {
    values?: Record<string, number | null>;
    resolved?: number;
    total?: number;
    items?: Array<Record<string, unknown>>;
    provenance?: Record<string, unknown[]>;
    coverage?: Record<string, { status?: string }>;
    derivados?: Record<string, unknown>;
}

export interface MicrosCoverage {
    con_datos: number;
    total: number;
    by_nutrient?: Record<string, unknown>;
    catalog_version?: string;
    panel?: Array<{ key: string; label: string; unit: string; group?: string }>;
    derivados?: Record<string, unknown>;
}

export interface ConsumedMealIngredientLine {
    nombre?: string;
    ajustable_g?: number | null;
    kcal?: number | null;
    [key: string]: unknown;
}

export interface ConsumedMeal {
    id: string;
    meal_name: string;
    calories: number;
    protein: number;
    carbs: number;
    healthy_fats?: number;
    fats?: number;
    meal_type?: string | null;
    consumed_at?: string | null;
    created_at?: string | null;
    source?: string | null;
    partes?: unknown[];
    micros?: MealMicrosPayload | null;
    ingredientes?: {
        lineas?: ConsumedMealIngredientLine[];
        [key: string]: unknown;
    } | null;
    [key: string]: unknown;
}

export interface ConsumedDayTotals {
    calories?: number;
    protein?: number;
    carbs?: number;
    healthy_fats?: number;
    fats?: number;
    micros?: Record<string, number | null> | null;
    micros_coverage?: MicrosCoverage | null;
}

export interface ConsumedDayResponse {
    totals?: ConsumedDayTotals;
    meals?: ConsumedMeal[];
}

export interface ConsumedSnapshot {
    calories: number;
    protein: number;
    carbs: number;
    fats: number;
    meals: ConsumedMeal[];
    micros: Record<string, number | null> | null;
    microsCoverage: MicrosCoverage | null;
    _fetched?: boolean;
    _cacheKey: string | null;
}

export interface NutritionTargetsResponse {
    ok: boolean;
    calories?: number;
    macros?: {
        protein?: string | number;
        carbs?: string | number;
        fats?: string | number;
    };
    micros?: Record<string, unknown> | null;
    missing_fields?: string[];
    condition_panel?: unknown[];
    reason?: string;
    [key: string]: unknown;
}

export interface DeleteConsumedMealResult {
    success: boolean;
    alreadyGone: boolean;
}

export interface AdjustMealGramsPayload {
    indice: number;
    gramos?: number;
    cantidad?: number;
    session_id?: string;
}

export interface AdjustMealGramsResponse {
    success: boolean;
    meal: ConsumedMeal;
}
