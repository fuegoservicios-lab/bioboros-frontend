/**
 * [Fase 4] Adaptador de plataforma y puente React para Apple HealthKit y Android Health Connect.
 */
import { useMemo } from 'react';
import { isNativeApp, nativePlatform } from '../../config/platform';
import { aggregateDailyHealthSummary } from './healthNormalizer';
import type {
    DailyHealthSummary,
    HealthPermissionScope,
    HealthPlatform,
    HealthProviderAdapter,
} from './types';

let customHealthProvider: HealthProviderAdapter | null = null;

/** Inyecta un adaptador de salud nativo o mock (`null` para restaurar detección por plataforma). */
export function registerHealthProvider(provider: HealthProviderAdapter | null): void {
    customHealthProvider = provider;
}

/** Identifica la plataforma de salud disponible en el host actual (`apple_health`, `health_connect` o `none`). */
export function detectHealthPlatform(): HealthPlatform {
    if (customHealthProvider) return customHealthProvider.platform;
    if (!isNativeApp()) return 'none';
    const plat = nativePlatform();
    if (plat === 'ios') return 'apple_health';
    if (plat === 'android') return 'health_connect';
    return 'none';
}

export function isHealthSyncSupported(): boolean {
    return detectHealthPlatform() !== 'none';
}

/** Solicita permisos granulares de lectura al proveedor nativo registrado. */
export async function requestHealthPermissions(
    scopes: readonly HealthPermissionScope[],
): Promise<boolean> {
    if (!customHealthProvider || scopes.length === 0) return false;
    try {
        return await customHealthProvider.requestPermissions(scopes);
    } catch {
        return false;
    }
}

/** Lee y normaliza las métricas del día indicado (`YYYY-MM-DD`). Devuelve resumen vacío si no hay soporte. */
export async function readDailyHealthSummary(dateIso: string): Promise<DailyHealthSummary> {
    const platform = detectHealthPlatform();
    if (!customHealthProvider) {
        return aggregateDailyHealthSummary(dateIso, platform, []);
    }
    try {
        const samples = await customHealthProvider.readSamples(dateIso);
        return aggregateDailyHealthSummary(dateIso, platform, samples);
    } catch {
        return aggregateDailyHealthSummary(dateIso, platform, []);
    }
}

/** Hook liviano sin efectos de red que expone la disponibilidad de HealthKit / Health Connect. */
export function useHealthSyncAvailability(): {
    readonly supported: boolean;
    readonly platform: HealthPlatform;
} {
    return useMemo(() => {
        const platform = detectHealthPlatform();
        return {
            supported: platform !== 'none',
            platform,
        };
    }, []);
}
