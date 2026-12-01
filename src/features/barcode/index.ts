/**
 * [Fase 4 / F9 / F10 · P1-PLAN-LOTE-1230] Fachada pública para escaneo y validación GS1 de códigos de barras.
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
    bootstrapNativeBarcodeScanner,
    createCapacitorBarcodeScannerProvider,
    detectBarcodeCapabilities,
    hasRegisteredBarcodeScannerProvider,
    registerBarcodeScannerProvider,
    scanBarcodeNativeOrWeb,
    scanVideoElementOnce,
} from './scannerAdapter';
export type {
    CapacitorBarcodeModuleLoader,
    CapacitorBarcodeScannerModuleLike,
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
