import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { render, screen } from '@testing-library/react';

import {
    BioborosLoadingScreen,
    TrackingGoalsSkeleton,
    ChatMessagesSkeleton,
} from '../features/ui/NativeSkeleton';
import { WORDMARK_TEXT } from '../config/brand';
import {
    triggerNativeHaptic,
    resetHapticCooldownForTests,
    computeKeyboardSnapshot,
    blurActiveInputSafely,
} from '../features/mobile';
import {
    searchFoods,
    createWasmAdapter,
    registerWasmFoodSearchEngine,
    getActiveFoodSearchBackend,
    type FoodCatalogItem,
} from '../features/food-search';
import {
    validateGtinCheckDigit,
    parseBarcodePayload,
    toCanonicalEan13,
    detectBarcodeCapabilities,
    registerBarcodeScannerProvider,
    scanBarcodeNativeOrWeb,
} from '../features/barcode';
import {
    convertMassToKg,
    convertVolumeToMl,
    convertEnergyToKcal,
    aggregateDailyHealthSummary,
    detectHealthPlatform,
    registerHealthProvider,
    readDailyHealthSummary,
} from '../features/health-sync';
import { familiaMarcada } from '../../scripts/precacheAudience.mjs';

const SAMPLE_FOODS: FoodCatalogItem[] = [
    {
        id: 1,
        name: 'Pechuga de pollo',
        portions: [{ unit: 'g', label: 'g', grams_per_qty: 1, default: true }],
    },
];

describe('Fase 4 — Native UX, Code-Splitting, WASM Search, Barcode & Health Sync', () => {
    beforeEach(() => {
        resetHapticCooldownForTests();
        registerWasmFoodSearchEngine(null);
        registerBarcodeScannerProvider(null);
        registerHealthProvider(null);
    });

    afterEach(() => {
        vi.restoreAllMocks();
        registerWasmFoodSearchEngine(null);
        registerBarcodeScannerProvider(null);
        registerHealthProvider(null);
    });

    it('features/ui/NativeSkeleton: renders official Bioboros loading screen with accessible status label', () => {
        const { rerender } = render(<BioborosLoadingScreen label="Calculando tus metas…" />);
        const statusEl = screen.getByRole('status');
        expect(statusEl).toHaveAttribute('aria-busy', 'true');
        expect(screen.getByText(WORDMARK_TEXT)).toBeInTheDocument();
        expect(screen.getByText('Calculando tus metas…')).toBeInTheDocument();

        rerender(<TrackingGoalsSkeleton label="Calculando tus metas…" />);
        expect(screen.getByText(WORDMARK_TEXT)).toBeInTheDocument();

        rerender(<ChatMessagesSkeleton label="Cargando mensajes..." />);
        expect(screen.getByRole('status')).toHaveAttribute('aria-busy', 'true');
        expect(screen.getByText(WORDMARK_TEXT)).toBeInTheDocument();
        expect(screen.getByText('Cargando mensajes...')).toBeInTheDocument();
    });

    it('features/mobile: enforces haptic cooldown deduplication and triggers vibrate patterns on web', () => {
        const vibrateMock = vi.fn(() => true);
        Object.defineProperty(navigator, 'vibrate', {
            configurable: true,
            value: vibrateMock,
        });

        expect(triggerNativeHaptic('selection', { cooldownMs: 50 })).toBe(true);
        expect(vibrateMock).toHaveBeenLastCalledWith(10);

        // Inside cooldown window -> deduplicated
        expect(triggerNativeHaptic('medium', { cooldownMs: 50 })).toBe(false);
        expect(vibrateMock).toHaveBeenCalledTimes(1);

        resetHapticCooldownForTests();
        expect(triggerNativeHaptic('success', { cooldownMs: 50 })).toBe(true);
        expect(vibrateMock).toHaveBeenLastCalledWith([15, 30, 15]);
    });

    it('features/mobile: computeKeyboardSnapshot handles iOS viewport pan vs real keyboard height', () => {
        // Real height = innerHeight (844) - visualHeight (520) = 324 even when offsetTop == 324
        const openSnap = computeKeyboardSnapshot(844, 520, 324);
        expect(openSnap.keyboardHeightPx).toBe(324);
        expect(openSnap.isOpen).toBe(true);
        expect(openSnap.offsetTopPx).toBe(324);

        const chromeResize = computeKeyboardSnapshot(844, 790, 0);
        expect(chromeResize.keyboardHeightPx).toBe(54);
        expect(chromeResize.isOpen).toBe(false);

        const input = document.createElement('input');
        document.body.appendChild(input);
        input.focus();
        expect(document.activeElement).toBe(input);
        expect(blurActiveInputSafely()).toBe(true);
        expect(document.activeElement).not.toBe(input);
        input.remove();
    });

    it('features/food-search: defaults to js backend and supports fail-open Rust/WASM adapter', () => {
        expect(getActiveFoodSearchBackend()).toBe('js');
        const jsHits = searchFoods('pollo', SAMPLE_FOODS, [], 5);
        expect(jsHits.length).toBeGreaterThan(0);

        const wasmAdapter = createWasmAdapter({
            search_foods_json: () =>
                JSON.stringify([
                    { kind: 'food', ref: 'food:1', label: 'Pollo WASM', sub: 'wasm', item: SAMPLE_FOODS[0], rank: 0 },
                ]),
        });
        registerWasmFoodSearchEngine(wasmAdapter);
        expect(getActiveFoodSearchBackend()).toBe('wasm');
        expect(searchFoods('pollo', SAMPLE_FOODS, [], 5)[0]?.label).toBe('Pollo WASM');

        // Corrupt/throwing WASM output fails open seamlessly to JS reference engine
        registerWasmFoodSearchEngine(
            createWasmAdapter({
                search_foods_json: () => {
                    throw new Error('wasm unreachable');
                },
            }),
        );
        const recovered = searchFoods('pollo', SAMPLE_FOODS, [], 5);
        expect(recovered[0]?.label).toBe('Pechuga de pollo');
    });

    it('features/barcode: validates GS1 check digits, normalizes UPC-A to EAN-13, and handles providers', async () => {
        expect(validateGtinCheckDigit('4006381333931')).toBe(true);
        expect(validateGtinCheckDigit('4006381333932')).toBe(false);
        expect(toCanonicalEan13('012345678905')).toBe('0012345678905');

        const parsed = parseBarcodePayload(' 012345678905 ');
        expect(parsed.valid).toBe(true);
        expect(parsed.format).toBe('upc_a');
        expect(parsed.canonicalEan13).toBe('0012345678905');

        expect(detectBarcodeCapabilities().available).toBe(false);
        expect(await scanBarcodeNativeOrWeb()).toEqual({ ok: false, reason: 'unavailable' });

        registerBarcodeScannerProvider({
            source: 'custom',
            scan: async () => ({ rawValue: '4006381333931' }),
        });
        const okRes = await scanBarcodeNativeOrWeb();
        expect(okRes.ok).toBe(true);
        if (okRes.ok) {
            expect(okRes.validation.canonicalEan13).toBe('4006381333931');
        }
    });

    it('features/health-sync: converts units, deduplicates samples, and reads daily summaries', async () => {
        expect(convertMassToKg(154.32, 'lb')).toBeCloseTo(70, 1);
        expect(convertVolumeToMl(8, 'fl_oz')).toBe(237);
        expect(convertEnergyToKcal(418.4, 'kj')).toBe(100);

        const summary = aggregateDailyHealthSummary('2026-12-01', 'apple_health', [
            { kind: 'steps', value: 4200, unit: 'count', startIso: '08:00', endIso: '09:00', sourceId: 'watch' },
            { kind: 'steps', value: 4200, unit: 'count', startIso: '08:00', endIso: '09:00', sourceId: 'watch' },
            { kind: 'active_calories', value: 418.4, unit: 'kj', startIso: '08:00', endIso: '09:00', sourceId: 'watch' },
            { kind: 'water_ml', value: 16, unit: 'fl_oz', startIso: '09:00', endIso: '09:01', sourceId: 'iphone' },
            { kind: 'weight_kg', value: 72.4, unit: 'kg', startIso: '07:00', endIso: '07:05', sourceId: 'scale' },
        ]);
        expect(summary.steps).toBe(4200);
        expect(summary.activeCaloriesKcal).toBe(100);
        expect(summary.waterMl).toBe(473);
        expect(summary.latestWeightKg).toBe(72.4);
        expect(summary.sampleCount).toBe(4);

        expect(detectHealthPlatform()).toBe('none');
        registerHealthProvider({
            platform: 'health_connect',
            requestPermissions: async () => true,
            readSamples: async () => [
                { kind: 'steps', value: 1500, unit: 'count', startIso: '10:00', endIso: '10:30', sourceId: 'hc' },
            ],
        });
        const live = await readDailyHealthSummary('2026-12-01');
        expect(live.platform).toBe('health_connect');
        expect(live.steps).toBe(1500);
    });

    it('precacheAudience: excludes PayPal checkout and AdminLoginPage from precache', () => {
        expect(familiaMarcada(['/proj/node_modules/@paypal/react-paypal-js/index.js'])).toBe('paypal');
        expect(familiaMarcada(['/proj/src/components/dashboard/PaymentModal.jsx'])).toBe('paypal');
        expect(familiaMarcada(['/proj/src/pages/AdminLoginPage.jsx'])).toBe('admin-panel');
    });
});
