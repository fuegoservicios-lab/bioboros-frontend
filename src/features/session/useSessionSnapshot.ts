/**
 * [Fase 3] Selectores tipados y hook de snapshot de sesión sobre `AssessmentContext`
 * para aislar consumidores del objeto de contexto sin duplicar estado paralelo.
 */
import { useMemo } from 'react';
import { useAssessment } from './assessmentBridge';

export interface SessionProfileLike {
    readonly id?: string | null;
    readonly full_name?: string | null;
    readonly nevera_activa?: boolean | null;
    readonly nevera_auto_off_at?: string | null;
    readonly subscription_tier?: string | null;
}

export interface SessionLike {
    readonly user?: {
        readonly id?: string | null;
        readonly email?: string | null;
    } | null;
}

export interface SessionSnapshot {
    readonly userId: string | null;
    readonly isAuthenticated: boolean;
    readonly userProfile: SessionProfileLike | null;
    readonly session: SessionLike | null;
    readonly formData: Record<string, unknown> | null;
    readonly planData: Record<string, unknown> | null;
}

interface RawAssessmentSubset {
    userProfile?: SessionProfileLike | null;
    session?: SessionLike | null;
    formData?: Record<string, unknown> | null;
    planData?: Record<string, unknown> | null;
}

/**
 * Resuelve el `userId` activo priorizando `userProfile.id` y cayendo a `session.user.id`.
 */
export function resolveActiveUserId(
    userProfile: SessionProfileLike | null | undefined,
    session: SessionLike | null | undefined,
): string | null {
    const raw = userProfile?.id ?? session?.user?.id ?? null;
    if (typeof raw !== 'string') return null;
    const trimmed = raw.trim();
    return trimmed || null;
}

/**
 * Indica si existe una sesión o perfil autenticado con identificador válido.
 */
export function isAuthenticatedUser(
    userProfile: SessionProfileLike | null | undefined,
    session: SessionLike | null | undefined,
): boolean {
    return resolveActiveUserId(userProfile, session) !== null;
}

/**
 * Snapshot memorizado del estado de sesión activo consumido por dashboard y progreso.
 */
export function useSessionSnapshot(): SessionSnapshot {
    const ctx = (useAssessment() ?? {}) as RawAssessmentSubset;
    const userProfile = ctx.userProfile ?? null;
    const session = ctx.session ?? null;
    const formData = ctx.formData ?? null;
    const planData = ctx.planData ?? null;

    return useMemo<SessionSnapshot>(() => {
        const userId = resolveActiveUserId(userProfile, session);
        return {
            userId,
            isAuthenticated: userId !== null,
            userProfile,
            session,
            formData,
            planData,
        };
    }, [userProfile, session, formData, planData]);
}
