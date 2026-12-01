/**
 * [Fase 4] Normalización y validación GS1 GTIN (EAN-8, UPC-A, EAN-13, GTIN-14) para F9.
 */
import type { BarcodeFormat, BarcodeValidationResult } from './types';

/** Extrae solo dígitos ASCII del texto crudo leído por el escáner. */
export function normalizeBarcodeDigits(raw: string | null | undefined): string {
    return String(raw ?? '').replace(/\D+/g, '');
}

/** Detecta el formato estándar según longitud de dígitos GTIN. */
export function detectBarcodeFormat(digits: string): BarcodeFormat {
    switch (digits.length) {
        case 8:
            return 'ean_8';
        case 12:
            return 'upc_a';
        case 13:
            return 'ean_13';
        case 14:
            return 'gtin_14';
        default:
            return digits.length > 0 ? 'unknown' : 'unknown';
    }
}

/**
 * Verifica el dígito de control GS1 módulo-10 (EAN-8, UPC-A, EAN-13 y GTIN-14).
 */
export function validateGtinCheckDigit(digitsInput: string): boolean {
    const digits = normalizeBarcodeDigits(digitsInput);
    if (digits.length !== 8 && digits.length !== 12 && digits.length !== 13 && digits.length !== 14) {
        return false;
    }

    const checkDigit = Number(digits.charAt(digits.length - 1));
    if (!Number.isInteger(checkDigit)) return false;

    let sum = 0;
    const dataLen = digits.length - 1;
    for (let i = 0; i < dataLen; i += 1) {
        const digit = Number(digits.charAt(dataLen - 1 - i));
        const weight = i % 2 === 0 ? 3 : 1;
        sum += digit * weight;
    }

    const expected = (10 - (sum % 10)) % 10;
    return checkDigit === expected;
}

/**
 * Convierte UPC-A (12 dígitos) o EAN-13 válido a su forma canónica de 13 dígitos (`0` prefijado en UPC-A).
 * Para EAN-8 o códigos inválidos devuelve el EAN-8 si es válido o `null` cuando no es convertible.
 */
export function toCanonicalEan13(rawOrDigits: string): string | null {
    const digits = normalizeBarcodeDigits(rawOrDigits);
    if (!validateGtinCheckDigit(digits)) return null;
    if (digits.length === 13) return digits;
    if (digits.length === 12) return `0${digits}`;
    if (digits.length === 14 && digits.startsWith('0')) return digits.slice(1);
    return null;
}

/** Analiza un payload crudo de escaneo devolviendo formato, EAN-13 canónico y validez GS1. */
export function parseBarcodePayload(raw: string | null | undefined): BarcodeValidationResult {
    const rawStr = String(raw ?? '').trim();
    const normalizedDigits = normalizeBarcodeDigits(rawStr);
    const format = detectBarcodeFormat(normalizedDigits);
    const checkDigitValid = validateGtinCheckDigit(normalizedDigits);
    const canonicalEan13 = toCanonicalEan13(normalizedDigits);

    return {
        valid: checkDigitValid && (format === 'ean_8' || format === 'upc_a' || format === 'ean_13' || format === 'gtin_14'),
        format,
        raw: rawStr,
        normalizedDigits,
        canonicalEan13,
        checkDigitValid,
    };
}
