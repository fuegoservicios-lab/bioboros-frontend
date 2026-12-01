/**
 * [P1-PLAN-LOTE-1229 · F9] Cliente HTTP para consulta de productos por código de barras GTIN.
 */
import { fetchWithAuth } from '../api/authFetchBridge';

export interface BrandedProductPer100g {
    readonly kcal: number;
    readonly protein: number;
    readonly carbs: number;
    readonly fats: number;
    readonly fiber?: number | null;
    readonly sugars?: number | null;
    readonly saturated_fat?: number | null;
    readonly sodium_mg?: number | null;
}

export interface BrandedProductInfo {
    readonly barcode: string;
    readonly barcode_format: string;
    readonly name: string;
    readonly brand?: string | null;
    readonly country_code?: string | null;
    readonly serving_size_g?: number | null;
    readonly serving_label?: string | null;
    readonly package_size_g?: number | null;
    readonly per_100g: BrandedProductPer100g;
    readonly food_id?: string | null;
    readonly generic_food_name?: string | null;
    readonly food_link_method?: string | null;
    readonly source_id: string;
    readonly attribution?: string | null;
    readonly image_url?: string | null;
}

export interface BarcodeLookupResponse {
    readonly found: boolean;
    readonly barcode?: string;
    readonly product?: BrandedProductInfo;
}

/**
 * Consulta un producto por código de barras en `/api/diary/barcode/{code}`.
 */
export async function lookupBarcodeProduct(code: string): Promise<BarcodeLookupResponse> {
    const clean = String(code ?? '').trim();
    const res = await fetchWithAuth(`/api/diary/barcode/${encodeURIComponent(clean)}`);
    const data = (await res.json().catch(() => null)) as
        | (BarcodeLookupResponse & { detail?: string })
        | null;

    if (!res.ok) {
        const err = new Error(data?.detail || `HTTP ${res.status}`) as Error & { status?: number };
        err.status = res.status;
        throw err;
    }

    return data ?? { found: false, barcode: clean };
}
