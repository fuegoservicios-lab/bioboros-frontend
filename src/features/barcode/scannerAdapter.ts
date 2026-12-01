/**
 * [Fase 4] Adaptador de capacidades de escaneo de código de barras (Capacitor MLKit / Web BarcodeDetector).
 */
import { parseBarcodePayload } from './gtinValidator';
import type {
    BarcodeScannerCapabilities,
    BarcodeScannerProvider,
    BarcodeScanResult,
} from './types';

interface ScannerWindowLike extends Window {
    BarcodeDetector?: unknown;
    Capacitor?: {
        isPluginAvailable?: (name: string) => boolean;
    };
}

let customScannerProvider: BarcodeScannerProvider | null = null;

/** Inyecta un proveedor de escáner nativo o de prueba (`null` para limpiar). */
export function registerBarcodeScannerProvider(provider: BarcodeScannerProvider | null): void {
    customScannerProvider = provider;
}

/** Detecta sin efectos secundarios si el dispositivo soporta escaneo nativo o Web `BarcodeDetector`. */
export function detectBarcodeCapabilities(): BarcodeScannerCapabilities {
    if (typeof window === 'undefined') {
        return { nativePlugin: false, webBarcodeDetector: false, available: false };
    }
    const win = window as ScannerWindowLike;
    const nativePlugin = Boolean(
        win.Capacitor?.isPluginAvailable?.('BarcodeScanner') ||
            win.Capacitor?.isPluginAvailable?.('MLKitBarcodeScanner'),
    );
    const webBarcodeDetector = typeof win.BarcodeDetector === 'function';
    return {
        nativePlugin,
        webBarcodeDetector,
        available: nativePlugin || webBarcodeDetector || customScannerProvider !== null,
    };
}

/** Ejecuta un escaneo de código de barras con validación GS1 estricta (fail-closed si no hay proveedor). */
export async function scanBarcodeNativeOrWeb(): Promise<BarcodeScanResult> {
    if (!customScannerProvider) {
        return { ok: false, reason: 'unavailable' };
    }

    const rawOutcome = await customScannerProvider.scan();
    if ('cancelled' in rawOutcome) {
        return { ok: false, reason: 'cancelled' };
    }
    if ('denied' in rawOutcome) {
        return { ok: false, reason: 'permission_denied' };
    }

    const validation = parseBarcodePayload(rawOutcome.rawValue);
    if (!validation.valid) {
        return { ok: false, reason: 'invalid_code', raw: rawOutcome.rawValue };
    }

    return {
        ok: true,
        validation,
        source: customScannerProvider.source,
    };
}
