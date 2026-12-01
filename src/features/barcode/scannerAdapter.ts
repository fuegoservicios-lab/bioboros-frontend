/**
 * [Fase 4 / F9 / F10 · P1-PLAN-LOTE-1230] Adaptador de capacidades de escaneo de código de barras
 * (Capacitor BarcodeScanner nativo iOS SPM + Android MLKit, Web BarcodeDetector).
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
        isNativePlatform?: () => boolean;
    };
}

export interface CapacitorBarcodeScannerModuleLike {
    CapacitorBarcodeScanner: {
        scanBarcode(options: {
            hint: number;
            cameraDirection?: number;
            scanOrientation?: number;
            android?: { scanningLibrary?: string };
        }): Promise<{ ScanResult?: string | null } | null>;
    };
    CapacitorBarcodeScannerTypeHint?: { ALL?: number };
    CapacitorBarcodeScannerCameraDirection?: { BACK?: number };
    CapacitorBarcodeScannerScanOrientation?: { ADAPTIVE?: number };
    CapacitorBarcodeScannerAndroidScanningLibrary?: { MLKIT?: string };
}

export type CapacitorBarcodeModuleLoader = () => Promise<CapacitorBarcodeScannerModuleLike>;

let customScannerProvider: BarcodeScannerProvider | null = null;

/** Inyecta un proveedor de escáner nativo o de prueba (`null` para limpiar). */
export function registerBarcodeScannerProvider(provider: BarcodeScannerProvider | null): void {
    customScannerProvider = provider;
}

/** Indica si existe un proveedor de escáner registrado actualmente. */
export function hasRegisteredBarcodeScannerProvider(): boolean {
    return customScannerProvider !== null;
}

/**
 * Construye el proveedor nativo basado en `@capacitor/barcode-scanner` (iOS SPM + Android MLKit).
 * Se carga perezosamente para no penalizar el bundle web ni fallar si el binario nativo no lo trae.
 */
export function createCapacitorBarcodeScannerProvider(
    loader: CapacitorBarcodeModuleLoader = () => import('@capacitor/barcode-scanner'),
): BarcodeScannerProvider {
    return {
        source: 'capacitor',
        async scan() {
            try {
                const mod = await loader();
                const scanner = mod?.CapacitorBarcodeScanner;
                if (!scanner || typeof scanner.scanBarcode !== 'function') {
                    return { cancelled: true };
                }
                const hint = mod.CapacitorBarcodeScannerTypeHint?.ALL ?? 17;
                const cameraDirection = mod.CapacitorBarcodeScannerCameraDirection?.BACK ?? 1;
                const scanOrientation = mod.CapacitorBarcodeScannerScanOrientation?.ADAPTIVE ?? 3;
                const mlkit = mod.CapacitorBarcodeScannerAndroidScanningLibrary?.MLKIT ?? 'mlkit';

                const outcome = await scanner.scanBarcode({
                    hint,
                    cameraDirection,
                    scanOrientation,
                    android: { scanningLibrary: mlkit },
                });
                const rawValue = typeof outcome?.ScanResult === 'string' ? outcome.ScanResult.trim() : '';
                if (!rawValue) {
                    return { cancelled: true };
                }
                return { rawValue };
            } catch (err: unknown) {
                const msg = String(
                    (err as { message?: unknown; code?: unknown } | null)?.message ??
                        (err as { code?: unknown } | null)?.code ??
                        err ??
                        '',
                ).toLowerCase();
                if (msg.includes('permission') || msg.includes('denied') || msg.includes('0007')) {
                    return { denied: true };
                }
                return { cancelled: true };
            }
        },
    };
}

/** Detecta sin efectos secundarios si el dispositivo soporta escaneo nativo o Web `BarcodeDetector`. */
export function detectBarcodeCapabilities(): BarcodeScannerCapabilities {
    if (typeof window === 'undefined') {
        return { nativePlugin: false, webBarcodeDetector: false, available: false };
    }
    const win = window as ScannerWindowLike;
    const nativePlugin = Boolean(
        win.Capacitor?.isPluginAvailable?.('CapacitorBarcodeScanner') ||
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

/**
 * Registra automáticamente el proveedor nativo de Capacitor cuando el plugin está disponible en el binario.
 * Retorna `true` si hay un proveedor listo para `scanBarcodeNativeOrWeb()`.
 */
export function bootstrapNativeBarcodeScanner(loader?: CapacitorBarcodeModuleLoader): boolean {
    if (customScannerProvider !== null) {
        return true;
    }
    if (!detectBarcodeCapabilities().nativePlugin) {
        return false;
    }
    registerBarcodeScannerProvider(createCapacitorBarcodeScannerProvider(loader));
    return true;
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
