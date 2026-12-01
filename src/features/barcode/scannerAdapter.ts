/**
 * [Fase 4] Adaptador de capacidades de escaneo de código de barras (Capacitor MLKit / Web BarcodeDetector).
 */
import { parseBarcodePayload } from './gtinValidator';
import type {
    BarcodeScannerCapabilities,
    BarcodeScannerProvider,
    BarcodeScanResult,
} from './types';

interface DetectedBarcodeLike {
    readonly rawValue?: string;
}

interface BarcodeDetectorInstanceLike {
    detect(source: unknown): Promise<DetectedBarcodeLike[]>;
}

interface BarcodeDetectorConstructorLike {
    new (options?: { formats?: string[] }): BarcodeDetectorInstanceLike;
}

interface ScannerWindowLike extends Window {
    BarcodeDetector?: BarcodeDetectorConstructorLike;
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

/**
 * Lee un fotograma de un `<video>` HTML usando `window.BarcodeDetector` (cuando está disponible).
 * Retorna el resultado GS1 validado o `null` si todavía no detecta un código válido.
 */
export async function scanVideoElementOnce(
    videoEl: HTMLVideoElement | null,
): Promise<BarcodeScanResult | null> {
    if (typeof window === 'undefined' || !videoEl) {
        return null;
    }
    const win = window as ScannerWindowLike;
    const DetectorCtor = win.BarcodeDetector;
    if (typeof DetectorCtor !== 'function') {
        return null;
    }
    try {
        const detector = new DetectorCtor({
            formats: ['ean_13', 'ean_8', 'upc_a', 'upc_e', 'code_128'],
        });
        const hits = await detector.detect(videoEl);
        for (const hit of hits || []) {
            if (!hit?.rawValue) continue;
            const validation = parseBarcodePayload(hit.rawValue);
            if (validation.valid) {
                return {
                    ok: true,
                    validation,
                    source: 'web_barcode_detector',
                };
            }
        }
    } catch {
        // Ignora errores transitorios de fotograma incompleto
    }
    return null;
}
