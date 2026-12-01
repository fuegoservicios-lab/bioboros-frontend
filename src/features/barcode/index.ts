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

export { lookupBarcodeProduct } from './barcodeApi';
export type {
    BarcodeLookupResponse,
    BrandedProductInfo,
    BrandedProductPer100g,
} from './barcodeApi';

export {
    detectBarcodeCapabilities,
    registerBarcodeScannerProvider,
    scanBarcodeNativeOrWeb,
    scanVideoElementOnce,
} from './scannerAdapter';

export {
    default as BarcodeScannerPanel,
    buildEntryFromBrandedProduct,
} from './BarcodeScannerPanel';

export type {
    BarcodeFormat,
    BarcodeScanFailureReason,
    BarcodeScanResult,
    BarcodeScannerCapabilities,
    BarcodeScannerProvider,
    BarcodeValidationResult,
} from './types';
