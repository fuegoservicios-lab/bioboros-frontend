/**
 * [Fase 4] Normalización de unidades de salud y agregación diaria sin duplicados.
 */
import type { DailyHealthSummary, HealthPlatform, HealthSample, HealthUnit } from './types';

const LB_TO_KG = 0.45359237;
const FL_OZ_TO_ML = 29.5735295625;
const KJ_TO_KCAL = 1 / 4.184;

export function convertMassToKg(value: number, unit: HealthUnit): number | null {
    if (!Number.isFinite(value) || value < 0) return null;
    if (unit === 'kg') return value;
    if (unit === 'lb') return Number((value * LB_TO_KG).toFixed(2));
    return null;
}

export function convertVolumeToMl(value: number, unit: HealthUnit): number | null {
    if (!Number.isFinite(value) || value < 0) return null;
    if (unit === 'ml') return value;
    if (unit === 'l') return value * 1000;
    if (unit === 'fl_oz') return Math.round(value * FL_OZ_TO_ML);
    return null;
}

export function convertEnergyToKcal(value: number, unit: HealthUnit): number | null {
    if (!Number.isFinite(value) || value < 0) return null;
    if (unit === 'kcal') return value;
    if (unit === 'kj') return Math.round(value * KJ_TO_KCAL);
    return null;
}

/** Elimina lecturas duplicadas compartiendo `(kind, sourceId, startIso, endIso)`. */
export function deduplicateHealthSamples(samples: readonly HealthSample[]): HealthSample[] {
    const seen = new Set<string>();
    const out: HealthSample[] = [];
    for (const s of samples) {
        const key = `${s.kind}|${s.sourceId}|${s.startIso}|${s.endIso}`;
        if (seen.has(key)) continue;
        seen.add(key);
        out.push(s);
    }
    return out;
}

/** Agrega muestras heterogéneas (HealthKit / Health Connect) en un resumen diario normalizado. */
export function aggregateDailyHealthSummary(
    dateIso: string,
    platform: HealthPlatform,
    samples: readonly HealthSample[],
): DailyHealthSummary {
    const unique = deduplicateHealthSamples(samples);
    let steps = 0;
    let activeCaloriesKcal = 0;
    let waterMl = 0;
    let latestWeightKg: number | null = null;
    let latestWeightEndIso = '';

    for (const sample of unique) {
        if (sample.kind === 'steps' && Number.isFinite(sample.value) && sample.value > 0) {
            steps += Math.round(sample.value);
            continue;
        }
        if (sample.kind === 'active_calories') {
            const kcal = convertEnergyToKcal(sample.value, sample.unit);
            if (kcal !== null) activeCaloriesKcal += Math.round(kcal);
            continue;
        }
        if (sample.kind === 'water_ml') {
            const ml = convertVolumeToMl(sample.value, sample.unit);
            if (ml !== null) waterMl += Math.round(ml);
            continue;
        }
        if (sample.kind === 'weight_kg') {
            const kg = convertMassToKg(sample.value, sample.unit);
            if (kg !== null && sample.endIso >= latestWeightEndIso) {
                latestWeightKg = kg;
                latestWeightEndIso = sample.endIso;
            }
        }
    }

    return {
        dateIso,
        platform,
        steps,
        activeCaloriesKcal,
        waterMl,
        latestWeightKg,
        sampleCount: unique.length,
    };
}
