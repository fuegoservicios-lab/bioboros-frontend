/**
 * [Fase 4] Fachada pública para sincronización con Apple HealthKit y Android Health Connect.
 */
export {
    detectHealthPlatform,
    isHealthSyncSupported,
    readDailyHealthSummary,
    registerHealthProvider,
    requestHealthPermissions,
    useHealthSyncAvailability,
} from './healthAdapter';

export {
    aggregateDailyHealthSummary,
    convertEnergyToKcal,
    convertMassToKg,
    convertVolumeToMl,
    deduplicateHealthSamples,
} from './healthNormalizer';

export type {
    DailyHealthSummary,
    HealthMetricKind,
    HealthPermissionScope,
    HealthPlatform,
    HealthProviderAdapter,
    HealthSample,
    HealthUnit,
} from './types';
