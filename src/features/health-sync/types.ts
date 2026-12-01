/**
 * [Fase 4] Contratos estrictos para sincronización con Apple HealthKit y Android Health Connect.
 */

export type HealthPlatform = 'apple_health' | 'health_connect' | 'none';

export type HealthMetricKind = 'steps' | 'active_calories' | 'weight_kg' | 'water_ml';

export type HealthPermissionScope = 'steps:read' | 'calories:read' | 'weight:read' | 'water:read';

export type HealthUnit = 'count' | 'kcal' | 'kj' | 'kg' | 'lb' | 'ml' | 'fl_oz' | 'l';

export interface HealthSample {
    readonly kind: HealthMetricKind;
    readonly value: number;
    readonly unit: HealthUnit;
    readonly startIso: string;
    readonly endIso: string;
    readonly sourceId: string;
}

export interface DailyHealthSummary {
    readonly dateIso: string;
    readonly platform: HealthPlatform;
    readonly steps: number;
    readonly activeCaloriesKcal: number;
    readonly waterMl: number;
    readonly latestWeightKg: number | null;
    readonly sampleCount: number;
}

export interface HealthProviderAdapter {
    readonly platform: Exclude<HealthPlatform, 'none'>;
    requestPermissions(scopes: readonly HealthPermissionScope[]): Promise<boolean>;
    readSamples(dateIso: string): Promise<readonly HealthSample[]>;
}
