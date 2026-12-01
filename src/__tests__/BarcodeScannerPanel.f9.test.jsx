import { describe, it, expect, vi, beforeEach } from 'vitest';
import { render, screen, fireEvent, waitFor } from '@testing-library/react';
import BarcodeScannerPanel, { buildEntryFromBrandedProduct } from '../features/barcode/BarcodeScannerPanel';
import { I18nProvider } from '../i18n';

vi.mock('../features/barcode/barcodeApi', () => ({
    lookupBarcodeProduct: vi.fn(),
}));

import { lookupBarcodeProduct } from '../features/barcode/barcodeApi';

const renderPanel = (onAddProduct = vi.fn(), onClose = vi.fn()) =>
    render(
        <I18nProvider initialLocale="es-DO">
            <BarcodeScannerPanel onAddProduct={onAddProduct} onClose={onClose} />
        </I18nProvider>,
    );

describe('BarcodeScannerPanel (F9)', () => {
    beforeEach(() => {
        vi.clearAllMocks();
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
});
