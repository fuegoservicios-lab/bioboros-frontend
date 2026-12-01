/**
 * [Fase 2] Cliente de API para diario consumido y metas nutricionales.
 *
 * Usa `authFetchBridge` para conservar JWT, `X-MF-Session`, flujo global 428 y compatibilidad
 * con los mocks de test existentes sobre `src/config/api`.
 */
import { fetchWithAuth } from '../api/authFetchBridge';
import { ApiHttpError } from '../api/typedFetch';
import type {
    AdjustMealGramsPayload,
    AdjustMealGramsResponse,
    ConsumedDayResponse,
    DeleteConsumedMealResult,
    NutritionTargetsResponse,
} from './diaryTypes';

function parseErrorMessage(data: unknown, fallback: string): string {
    if (data && typeof data === 'object') {
        const rec = data as Record<string, unknown>;
        if (typeof rec.detail === 'string' && rec.detail.trim()) return rec.detail;
        if (typeof rec.message === 'string' && rec.message.trim()) return rec.message;
    }
    return fallback;
}

export async function fetchNutritionTargets(): Promise<NutritionTargetsResponse> {
    try {
        const res = await fetchWithAuth('/api/nutrition/targets');
        const parsed: unknown = await res.json().catch(() => null);
        if (parsed && typeof parsed === 'object' && typeof (parsed as Record<string, unknown>).ok === 'boolean') {
            return parsed as NutritionTargetsResponse;
        }
        return { ok: false, missing_fields: [] };
    } catch {
        return { ok: false, missing_fields: [], reason: 'network' };
    }
}

export async function fetchConsumedDay(
    userId: string,
    dateStr: string,
    tzOffset: number,
): Promise<ConsumedDayResponse> {
    const res = await fetchWithAuth(
        `/api/diary/consumed/${encodeURIComponent(userId)}?date=${encodeURIComponent(dateStr)}&tzOffset=${encodeURIComponent(String(tzOffset))}`,
    );
    const parsed: unknown = await res.json().catch(() => null);
    if (res.ok === false) {
        throw new ApiHttpError(
            res.status,
            parseErrorMessage(parsed, 'Error fetching consumed meals'),
            parsed,
        );
    }
    if (!parsed || typeof parsed !== 'object') {
        return {};
    }
    return parsed as ConsumedDayResponse;
}

export async function deleteConsumedMeal(
    mealId: string,
    sessionId: string | null,
    fallbackError = 'No se pudo eliminar la comida.',
): Promise<DeleteConsumedMealResult> {
    const baseUrl = `/api/diary/consumed/${mealId}`;
    const url = sessionId ? `${baseUrl}?session_id=${encodeURIComponent(sessionId)}` : baseUrl;
    const res = await fetchWithAuth(url, { method: 'DELETE' });
    const alreadyGone = res.status === 404;
    const parsed: unknown = await res.json().catch(() => ({}));
    const success = Boolean(
        parsed && typeof parsed === 'object' && (parsed as Record<string, unknown>).success,
    );
    if (!alreadyGone && (res.ok === false || !success)) {
        throw new ApiHttpError(
            res.status,
            parseErrorMessage(parsed, fallbackError),
            parsed,
        );
    }
    return { success: true, alreadyGone };
}

export async function adjustConsumedMealGrams(
    mealId: string,
    payload: AdjustMealGramsPayload,
): Promise<AdjustMealGramsResponse> {
    const res = await fetchWithAuth(`/api/diary/consumed/${mealId}/gramos`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(payload),
    });
    const parsed: unknown = await res.json().catch(() => null);
    const rec = parsed && typeof parsed === 'object' ? (parsed as Record<string, unknown>) : null;
    if (!res.ok || !rec?.success || !rec.meal) {
        throw new ApiHttpError(
            res.status,
            parseErrorMessage(parsed, 'No se pudo ajustar la cantidad.'),
            parsed,
        );
    }
    return parsed as AdjustMealGramsResponse;
}
