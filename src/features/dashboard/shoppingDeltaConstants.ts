/**
 * [Fase 3] Constantes de matching, unidades, stop-words y escalado de costos
 * para la lista de compras delta del Dashboard (TS estricto).
 */
import { i18nKey } from '../../i18n';

// [P1-PLAN-LOTE-225 · 2026-09-24] Las frases fijas con que `/api/plans/restock` explica un fallo.
export const MENSAJES_RESTOCK: readonly string[] = [
    i18nKey('Debes iniciar sesión para usar la nevera virtual.'),
    i18nKey('Lista de ingredientes inválida.'),
    i18nKey('Lista de ingredientes demasiado grande.'),
    i18nKey('Hubo un problema actualizando algunos ingredientes.'),
    i18nKey('Plan no encontrado'),
    i18nKey('No autorizado.'),
];

// Envases conocidos (espejo de _PRES_CONTAINER_WORDS del backend).
export const BRAND_CONTAINER_WORDS: ReadonlySet<string> = new Set([
    'botella', 'funda', 'lata', 'paquete', 'frasco', 'tarro', 'pote', 'caja',
    'carton', 'brik', 'sobre', 'bandeja', 'bolsa', 'galon', 'saco',
    'malla', 'tetra', 'pieza', 'barra', 'tubo', 'cubo',
]);

export const MASS_TO_G: Readonly<Record<string, number>> = {
    g: 1,
    gr: 1,
    gramos: 1,
    kg: 1000,
    lb: 453.592,
    lbs: 453.592,
    oz: 28.3495,
    onza: 28.3495,
    onzas: 28.3495,
};

export const VOL_TO_ML: Readonly<Record<string, number>> = {
    ml: 1,
    l: 1000,
    taza: 240,
    tazas: 240,
    cda: 15,
    cdta: 5,
};

export const NAME_STOP_WORDS: readonly string[] = [
    'picada', 'picado', 'en tiras', 'en cubos', 'rallado', 'rallada',
    'magra', 'magro', 'para rebozar', 'en hojuelas', 'hervida', 'desmenuzada',
    'fresco', 'fresca', 'cocido', 'cocida', 'pelada', 'pelado', 'en dados',
    'al gusto', 'en aros', 'en trozos', 'en rodajas', 'en porciones',
    'sin piel', 'sin hueso', 'crudo', 'cruda', 'asado', 'asada',
    'entero', 'entera', 'fina', 'finas', 'gruesa', 'gruesas',
    'horneado', 'grandes', 'firme',
];

export const STOP_WORD_REGEXES: readonly RegExp[] = NAME_STOP_WORDS.map(
    (s) => new RegExp(`\\b${s}\\b`, 'gi'),
);

export const NAME_IRREGULARS: Readonly<Record<string, string>> = {
    nueces: 'nuez',
    aves: 'ave',
    maices: 'maiz',
    arroces: 'arroz',
    peces: 'pez',
    carnes: 'carne',
    tomates: 'tomate',
};

export const DRY_GOODS: readonly string[] = [
    'arroz', 'pasta', 'fideo', 'espagueti', 'macarrón', 'macarron', 'lenteja', 'habichuela',
    'frijol', 'garbanzo', 'gandul', 'moro', 'avena', 'quinoa', 'cuscús', 'cuscus',
    'bulgur', 'cebada', 'harina', 'azúcar', 'azucar', 'sal', 'bicarbonato', 'levadura',
    'cacao', 'café', 'cafe', 'infusión', 'especia', 'condimento', 'maíz seco', 'maiz seco',
    'palomita', 'cereal',
];

export const PANTRY_STAPLES_DELTA: ReadonlySet<string> = new Set([
    'sal y ajo en polvo',
    'aceite de oliva',
    'aceite de coco',
    'aceite de sésamo o maní',
    'salsa de soya',
    'orégano',
    'canela',
    'pimienta',
    'sal',
    'vinagre',
    'ajo en polvo',
]);

export const PDF_PACKAGE_UNITS: ReadonlySet<string> = new Set([
    'pote', 'frasco', 'lata', 'unidad', 'unidades', 'ud', 'und', 'u', 'paquete', 'caja',
    'botella', 'sobre', 'barra', 'docena', 'bandeja', 'funda', 'carton', 'cartón',
]);

export function normalizeBrandText(s: unknown): string {
    return String(s || '')
        .normalize('NFD')
        .replace(/\p{Diacritic}/gu, '')
        .trim()
        .toLowerCase()
        .replace(/\s+/g, ' ');
}

export function brandKeyMatches(itemNameNorm: string, foodKey: string): boolean {
    if (!itemNameNorm || !foodKey) return false;
    if (itemNameNorm === foodKey) return true;
    const singularize = (word: string) =>
        word.length > 4 && word.endsWith('es')
            ? word.slice(0, -2)
            : word.length > 3 && word.endsWith('s')
                ? word.slice(0, -1)
                : word;
    if (singularize(itemNameNorm) === foodKey || itemNameNorm === singularize(foodKey)) {
        return true;
    }
    if (foodKey.length >= 4 && itemNameNorm.length >= 4) {
        const a = ` ${itemNameNorm} `;
        const b = ` ${foodKey} `;
        if (a.includes(b) || b.includes(a)) return true;
    }
    return false;
}

export interface ScalableShoppingItem {
    item_ref?: {
        estimated_cost_rd?: number;
        estimated_cost?: number;
        [key: string]: unknown;
    } | null;
    [key: string]: unknown;
}

export function scaleItemRefCost<T extends ScalableShoppingItem>(
    obj: T,
    finalQty: number,
    rawQty: number,
    unit: string | null | undefined,
): T {
    const ref = obj?.item_ref;
    if (!ref || !(rawQty > 0) || !(finalQty > 0)) return obj;
    const origCost = ref.estimated_cost_rd ?? ref.estimated_cost;
    if (typeof origCost !== 'number' || !(origCost > 0)) return obj;
    const u = String(unit || '').toLowerCase().trim();
    const scaled = PDF_PACKAGE_UNITS.has(u)
        ? (origCost / rawQty) * Math.max(1, Math.ceil(finalQty))
        : origCost * (finalQty / rawQty);
    return {
        ...obj,
        item_ref: {
            ...ref,
            estimated_cost_rd: scaled,
            estimated_cost: scaled,
        },
    };
}
