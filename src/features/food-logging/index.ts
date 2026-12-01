/**
 * [Fase 3 + Fase 4] Fachada pública del dominio de registro de alimentos.
 */
export {
    rankOf,
    searchFoods,
    previewLine,
    unitsFor,
    defaultUnitFor,
    defaultQtyFor,
} from '../food-search';

export {
    detectBarcodeCapabilities,
    parseBarcodePayload,
    scanBarcodeNativeOrWeb,
    toCanonicalEan13,
    validateGtinCheckDigit,
} from '../barcode';

export { LogMealModal } from './logMealModalBridge';

export {
    useTodayDiaryQuery,
    useDeleteConsumedMealMutation,
    useAdjustMealGramsMutation,
} from '../diary/diaryQueries';
