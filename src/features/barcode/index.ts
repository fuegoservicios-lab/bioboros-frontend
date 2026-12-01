/**
 * [Fase 4] Fachada pública para escaneo y validación GS1 de códigos de barras (F9).
 */
export {
    detectBarcodeFormat,
    normalizeBarcodeDigits,
    parseBarcodePayload,
    toCanonicalEan13,
    validateGtinCheckDigit,
} from './gtinValidator';

export {
    detectBarcodeCapabilities,
    registerBarcodeScannerProvider,
    scanBarcodeNativeOrWeb,
} from './scannerAdapter';

export type {
    BarcodeFormat,
    BarcodeScanFailureReason,
    BarcodeScanResult,
    BarcodeScannerCapabilities,
    BarcodeScannerProvider,
    BarcodeValidationResult,
} from './types';
