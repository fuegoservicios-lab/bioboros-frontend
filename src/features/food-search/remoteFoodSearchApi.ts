/**
 * [P1-PLAN-LOTE-1231 · F11] Cliente HTTP de búsqueda multi-idioma sobre los 26.000+ alimentos y productos.
 */
import { fetchWithAuth } from '../api/authFetchBridge';
import type { FoodCatalogItem, FoodSearchResult } from './types';

export interface RemoteFoodSearchParams {
    readonly query: string;
    readonly locale?: string;
    readonly country?: string;
    readonly limit?: number;
    readonly signal?: AbortSignal;
}

export interface RemoteFoodSearchItem extends FoodSearchResult {
    readonly country_code?: string | null;
    readonly source_id?: string | null;
    readonly score?: number;
}

/**
 * Consulta `GET /api/diary/foods/search` en modo fail-open (`[]` ante error o cancelación).
 */
export async function searchRemoteFoods({
    query,
    locale,
    country,
    limit = 12,
    signal,
}: RemoteFoodSearchParams): Promise<FoodSearchResult[]> {
    const clean = String(query ?? '').trim();
    if (clean.length < 2) {
        return [];
    }

    const params = new URLSearchParams({
        q: clean,
        limit: String(Math.max(1, Math.min(30, limit || 12))),
    });
    if (locale) params.set('locale', locale);
    if (country) params.set('country', country);

    try {
        const res = await fetchWithAuth(`/api/diary/foods/search?${params.toString()}`, {
            signal,
        } as RequestInit);
        if (!res.ok) {
            return [];
        }
        const payload = (await res.json().catch(() => null)) as {
            items?: Array<{
                kind?: string;
                ref?: string;
                label?: string;
                sub?: string;
                score?: number;
                item?: FoodCatalogItem;
            }>;
        } | null;

        if (!payload || !Array.isArray(payload.items)) {
            return [];
        }

        const normalized: FoodSearchResult[] = [];
        for (const raw of payload.items) {
            if (!raw?.ref || !raw?.label || !raw?.item) continue;
            normalized.push({
                kind: 'food',
                ref: String(raw.ref),
                label: String(raw.label),
                sub: String(raw.sub ?? ''),
                item: raw.item,
                rank: typeof raw.score === 'number' ? raw.score : 0,
            });
        }
        return normalized;
    } catch {
        return [];
    }
}

/**
 * Combina resultados locales instantáneos con remotos de Neon sin duplicar `ref`.
 */
export function mergeLocalAndRemoteFoodResults(
    localResults: readonly FoodSearchResult[] | null | undefined,
    remoteResults: readonly FoodSearchResult[] | null | undefined,
    max = 14,
): FoodSearchResult[] {
    const merged: FoodSearchResult[] = [];
    const seenRefs = new Set<string>();
    const safeMax = Math.max(1, max);

    for (const r of localResults || []) {
        if (!r?.ref || seenRefs.has(r.ref)) continue;
        seenRefs.add(r.ref);
        merged.push(r);
        if (merged.length >= safeMax) return merged;
    }

    for (const r of remoteResults || []) {
        if (!r?.ref || seenRefs.has(r.ref)) continue;
        seenRefs.add(r.ref);
        merged.push(r);
        if (merged.length >= safeMax) return merged;
    }

    return merged;
}
