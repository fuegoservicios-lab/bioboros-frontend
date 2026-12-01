/**
 * [Fase 3] Selector tipado y puro de plato alternativo para catálogos locales de respaldo
 * extraído de `AssessmentContext.jsx` (`Strangler + Facade`).
 */

export type MealCategory = 'breakfast' | 'lunch' | 'dinner' | 'merienda';
export type DietTag = 'balanced' | 'vegetarian' | 'vegan' | 'low_carb' | 'keto';

export interface FallbackMealTemplate {
    readonly name: string;
    readonly tags: readonly DietTag[];
    readonly desc: string;
    readonly recipe: readonly string[];
    readonly cals: number;
}

export interface AlternativeMealResult {
    readonly name: string;
    readonly desc: string;
    readonly cals: number;
    readonly recipe: readonly string[];
    readonly isSwapped: true;
}

export function resolveMealCategory(mealType: string): MealCategory {
    const lowerType = mealType.toLowerCase();
    if (lowerType.includes('desayuno')) return 'breakfast';
    if (lowerType.includes('almuerzo')) return 'lunch';
    if (lowerType.includes('cena')) return 'dinner';
    return 'merienda';
}

export function resolveDietFilter(userDietType: string | null | undefined): DietTag {
    if (!userDietType) return 'balanced';
    const normalized = userDietType.toLowerCase();
    if (normalized.includes('keto')) return 'keto';
    if (normalized.includes('low')) return 'low_carb';
    if (normalized.includes('veg') && !normalized.includes('vegetariana')) return 'vegan';
    if (normalized.includes('vegetariana')) return 'vegetarian';
    return 'balanced';
}

/**
 * Selecciona una alternativa desde un catálogo estructurado por franja y etiqueta de dieta.
 */
export function selectAlternativeMeal(
    catalog: Readonly<Record<MealCategory, readonly FallbackMealTemplate[]>>,
    mealType: string,
    currentMealName: string,
    targetCalories?: number | null,
    userDietType?: string | null,
): AlternativeMealResult {
    const category = resolveMealCategory(mealType);
    const dietFilter = resolveDietFilter(userDietType);
    const options = catalog[category]?.length ? catalog[category] : catalog.breakfast;

    let compatibleOptions = dietFilter === 'balanced'
        ? options
        : options.filter((meal) => meal.tags.includes(dietFilter));

    if (compatibleOptions.length === 0) {
        compatibleOptions = options.filter(
            (meal) => meal.tags.includes('balanced') || meal.tags.includes('vegetarian'),
        );
        if (compatibleOptions.length === 0) compatibleOptions = options;
    }

    const availableOptions = compatibleOptions.filter((meal) => meal.name !== currentMealName);
    const picked = availableOptions.length > 0
        ? availableOptions[Math.floor(Math.random() * availableOptions.length)]
        : options[0];

    const fallback: FallbackMealTemplate = options[0] ?? {
        name: currentMealName || 'Meal',
        tags: ['balanced'],
        desc: '',
        recipe: [],
        cals: targetCalories || 400,
    };
    const selectedTemplate = picked ?? fallback;

    return {
        name: selectedTemplate.name,
        desc: selectedTemplate.desc,
        cals: targetCalories || selectedTemplate.cals || 400,
        recipe: selectedTemplate.recipe,
        isSwapped: true,
    };
}
