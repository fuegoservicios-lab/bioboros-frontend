/**
 * [Fase 4] Contratos estrictos del módulo de escáner de código de barras (base para F9).
 */

export type BarcodeFormat =
    | 'ean_13'
    | 'ean_8'
    | 'upc_a'
    | 'upc_e'
    | 'gtin_14'
    | 'code_128'
    | 'unknown';

export interface BarcodeValidationResult {
    readonly valid: boolean;
    readonly format: BarcodeFormat;
    readonly raw: string;
    readonly normalizedDigits: string;
    readonly canonicalEan13: string | null;
    readonly checkDigitValid: boolean;
}

export type BarcodeScanFailureReason =
    | 'unavailable'
    | 'cancelled'
    | 'permission_denied'
    | 'invalid_code';

export type BarcodeScanResult =
    | {
          readonly ok: true;
          readonly validation: BarcodeValidationResult;
          readonly source: 'capacitor' | 'web_barcode_detector' | 'custom';
      }
    | {
          readonly ok: false;
          readonly reason: BarcodeScanFailureReason;
          readonly raw?: string;
      };

export interface BarcodeScannerCapabilities {
    readonly nativePlugin: boolean;
    readonly webBarcodeDetector: boolean;
    readonly available: boolean;
}

export interface BarcodeScannerProvider {
    readonly source: 'capacitor' | 'web_barcode_detector' | 'custom';
    scan(): Promise<
        | { readonly cancelled: true }
        | { readonly denied: true }
        | { readonly rawValue: string }
    >;
}
