/**
 * [Fase 3] Helpers puros de estado del plan y mensajes canónicos de suscripción
 * extraídos de `AssessmentContext.jsx` (`Strangler + Facade`).
 */
import { i18nKey } from '../../i18n';

/**
 * Frases fijas con que `/api/subscription/verify` (routers/billing.py) explica un rechazo.
 */
export const PAYMENT_VERIFY_MESSAGES: readonly string[] = [
    i18nKey('Error de autenticación con proveedor de pagos.'),
    i18nKey('La suscripción no fue reconocida por PayPal.'),
    i18nKey('Plan no reconocido. Contacta soporte.'),
];

export interface PlanRecordLike {
    readonly id?: string | number | null;
    readonly plan_id?: string | number | null;
    readonly name?: string | null;
    readonly calories?: number | null;
    readonly totalCalories?: number | null;
    readonly macros?: Record<string, unknown> | null;
    readonly days?: readonly unknown[] | null;
}

export interface RestorePlanBody {
    plan_data: Record<string, unknown>;
    name?: string;
    calories?: number;
    macros?: Record<string, unknown>;
}

/**
 * Resuelve el identificador canónico de un plan admitiendo tanto `id` como `plan_id`.
 */
export function resolvePlanId(plan: PlanRecordLike | null | undefined): string | null {
    if (!plan) return null;
    const raw = plan.plan_id ?? plan.id;
    if (typeof raw === 'string') {
        const trimmed = raw.trim();
        return trimmed || null;
    }
    if (typeof raw === 'number' && Number.isFinite(raw)) {
        return String(raw);
    }
    return null;
}

/**
 * Indica si un objeto plan contiene al menos un día estructurado.
 */
export function planHasDays(plan: PlanRecordLike | null | undefined): boolean {
    return Array.isArray(plan?.days) && plan.days.length > 0;
}

/**
 * Construye el payload atómico para `POST /api/plans/{plan_id}/restore-local`.
 */
export function buildRestorePlanBody(pastPlanData: Record<string, unknown>): RestorePlanBody {
    const body: RestorePlanBody = { plan_data: pastPlanData };
    const name = pastPlanData.name;
    if (typeof name === 'string' && name.trim()) {
        body.name = name;
    }
    const rawCalories = pastPlanData.calories ?? pastPlanData.totalCalories;
    if (typeof rawCalories === 'number' && Number.isFinite(rawCalories)) {
        body.calories = rawCalories;
    }
    const macros = pastPlanData.macros;
    if (macros && typeof macros === 'object' && !Array.isArray(macros)) {
        body.macros = macros as Record<string, unknown>;
    }
    return body;
}
