import { describe, it, expect, vi, beforeEach, afterEach } from 'vitest';
import { render, screen, fireEvent, waitFor } from '@testing-library/react';
import BarcodeScannerPanel, { buildEntryFromBrandedProduct } from '../features/barcode/BarcodeScannerPanel';
import {
    createCapacitorBarcodeScannerProvider,
    detectBarcodeCapabilities,
    registerBarcodeScannerProvider,
    scanBarcodeNativeOrWeb,
} from '../features/barcode';
import { I18nProvider } from '../i18n';

vi.mock('../features/barcode/barcodeApi', () => ({
    lookupBarcodeProduct: vi.fn(),
    reportProductSuggestion: vi.fn(),
}));

import { lookupBarcodeProduct } from '../features/barcode/barcodeApi';

const renderPanel = (onAddProduct = vi.fn(), onClose = vi.fn()) =>
    render(
        <I18nProvider>
            <BarcodeScannerPanel onAddProduct={onAddProduct} onClose={onClose} />
        </I18nProvider>,
    );

describe('BarcodeScannerPanel (F9 + F10 Capacitor native plugin)', () => {
    const origCapacitor = window.Capacitor;

    beforeEach(() => {
        vi.clearAllMocks();
        registerBarcodeScannerProvider(null);
        // [P1-PLAN-LOTE-1245] `I18nProvider` no tiene prop de idioma: lo decide lo guardado
        // o el navegador (jsdom = en-US). Sin fijarlo, el catálogo inglés llegaba a veces
        // antes de las búsquedas y el panel salía en inglés (fallo intermitente con -n 4).
        localStorage.setItem('mealfit_locale', 'es-DO');
    });

    afterEach(() => {
        registerBarcodeScannerProvider(null);
        localStorage.removeItem('mealfit_locale');
        if (origCapacitor === undefined) {
            delete window.Capacitor;
        } else {
            window.Capacitor = origCapacitor;
        }
    });

    it('validates GS1 code, looks up product, and adds product:<barcode> line to plate', async () => {
        lookupBarcodeProduct.mockResolvedValue({
            found: true,
            product: {
                barcode: '0012345678905',
                barcode_format: 'upc_a',
                name: 'Yogurt natural Griego',
                brand: 'Lactea',
                serving_size_g: 150,
                serving_label: '1 envase (150 g)',
                per_100g: { kcal: 80, protein: 9, carbs: 4, fats: 3 },
                attribution: 'Open Food Facts contributors (ODbL)',
            },
        });

        const onAddProduct = vi.fn();
        renderPanel(onAddProduct);

        const input = screen.getByLabelText('Código de barras (EAN / UPC)');
        fireEvent.change(input, { target: { value: '12345' } });
        fireEvent.submit(input.closest('form'));
        expect(screen.getByRole('alert')).toHaveTextContent('Ingresa un código de barras válido');
        expect(lookupBarcodeProduct).not.toHaveBeenCalled();

        fireEvent.change(input, { target: { value: '012345678905' } });
        fireEvent.submit(input.closest('form'));

        await waitFor(() => {
            expect(lookupBarcodeProduct).toHaveBeenCalledWith('0012345678905');
            expect(screen.getByText(/Yogurt natural Griego/)).toBeInTheDocument();
        });

        fireEvent.click(screen.getByRole('button', { name: 'Añadir al plato' }));
        expect(onAddProduct).toHaveBeenCalledTimes(1);
        const added = onAddProduct.mock.calls[0][0];
        expect(added.ref).toBe('product:0012345678905');
        expect(added.item.portions[0].unit).toBe('porcion');
        expect(added.item.portions[0].grams_per_qty).toBe(150);
    });

    it('buildEntryFromBrandedProduct falls back to grams when no serving size exists', () => {
        const entry = buildEntryFromBrandedProduct({
            barcode: '8410320131797',
            name: 'Jamón ibérico',
            per_100g: { kcal: 338, protein: 30, carbs: 0.5, fats: 24 },
        });
        expect(entry.ref).toBe('product:8410320131797');
        expect(entry.item.portions).toEqual([
            { unit: 'g', label: 'g', grams_per_qty: 1, default: true },
        ]);
    });

    it('createCapacitorBarcodeScannerProvider handles valid EAN-13, cancel, permission denied, and invalid code', async () => {
        window.Capacitor = {
            isPluginAvailable: (name) => name === 'CapacitorBarcodeScanner',
        };
        expect(detectBarcodeCapabilities().nativePlugin).toBe(true);

        // 1. Valid scan
        registerBarcodeScannerProvider(
            createCapacitorBarcodeScannerProvider(async () => ({
                CapacitorBarcodeScanner: {
                    scanBarcode: async () => ({ ScanResult: '8410320131797' }),
                },
            })),
        );
        const okRes = await scanBarcodeNativeOrWeb();
        expect(okRes.ok).toBe(true);
        if (okRes.ok) {
            expect(okRes.source).toBe('capacitor');
            expect(okRes.validation.canonicalEan13).toBe('8410320131797');
        }

        // 2. Cancelled scan
        registerBarcodeScannerProvider(
            createCapacitorBarcodeScannerProvider(async () => ({
                CapacitorBarcodeScanner: {
                    scanBarcode: async () => {
                        throw new Error('OS-PLUG-BARC-0006 User cancelled');
                    },
                },
            })),
        );
        expect(await scanBarcodeNativeOrWeb()).toEqual({ ok: false, reason: 'cancelled' });

        // 3. Permission denied
        registerBarcodeScannerProvider(
            createCapacitorBarcodeScannerProvider(async () => ({
                CapacitorBarcodeScanner: {
                    scanBarcode: async () => {
                        throw new Error('Camera permission denied (OS-PLUG-BARC-0007)');
                    },
                },
            })),
        );
        expect(await scanBarcodeNativeOrWeb()).toEqual({ ok: false, reason: 'permission_denied' });

        // 4. Invalid GS1 check digit
        registerBarcodeScannerProvider(
            createCapacitorBarcodeScannerProvider(async () => ({
                CapacitorBarcodeScanner: {
                    scanBarcode: async () => ({ ScanResult: '8410320131790' }),
                },
            })),
        );
        expect(await scanBarcodeNativeOrWeb()).toEqual({
            ok: false,
            reason: 'invalid_code',
            raw: '8410320131790',
        });
    });

    it('BarcodeScannerPanel triggers registered native provider when Capacitor plugin is available', async () => {
        window.Capacitor = {
            isPluginAvailable: (name) => name === 'CapacitorBarcodeScanner',
        };
        registerBarcodeScannerProvider({
            source: 'capacitor',
            scan: vi.fn(async () => ({ rawValue: '8410320131797' })),
        });
        lookupBarcodeProduct.mockResolvedValue({
            found: true,
            product: {
                barcode: '8410320131797',
                barcode_format: 'ean_13',
                name: 'Jamón ibérico',
                brand: 'Navidul',
                serving_size_g: 40,
                serving_label: '1 envase (40 g)',
                per_100g: { kcal: 338, protein: 30, carbs: 0.5, fats: 24 },
            },
        });

        renderPanel();
        const camBtn = screen.getByRole('button', { name: 'Apuntar con la cámara' });
        fireEvent.click(camBtn);

        await waitFor(() => {
            expect(lookupBarcodeProduct).toHaveBeenCalledWith('8410320131797');
            expect(screen.getByText(/Jamón ibérico/)).toBeInTheDocument();
        });
    });
});
