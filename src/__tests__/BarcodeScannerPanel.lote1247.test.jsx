// [P1-PLAN-LOTE-1247 · F17] Escáner: aviso de etiqueta incoherente, transparencia del genérico y avisos BD-6.
import { describe, it, expect, vi, beforeEach, afterEach } from 'vitest';
import { render, screen, fireEvent, waitFor } from '@testing-library/react';
import BarcodeScannerPanel, { describeGenericLink } from '../features/barcode/BarcodeScannerPanel';
import { registerBarcodeScannerProvider } from '../features/barcode';
import { I18nProvider } from '../i18n';

vi.mock('../features/barcode/barcodeApi', () => ({
    lookupBarcodeProduct: vi.fn(),
    reportProductSuggestion: vi.fn(),
}));

import { lookupBarcodeProduct, reportProductSuggestion } from '../features/barcode/barcodeApi';

const renderPanel = () =>
    render(
        <I18nProvider>
            <BarcodeScannerPanel onAddProduct={vi.fn()} onClose={vi.fn()} />
        </I18nProvider>,
    );

const buscar = (codigo) => {
    const input = screen.getByLabelText('Código de barras (EAN / UPC)');
    fireEvent.change(input, { target: { value: codigo } });
    fireEvent.submit(input.closest('form'));
};

const producto = (extra = {}) => ({
    barcode: '0012345678905',
    barcode_format: 'upc_a',
    name: 'Mayonesa',
    brand: 'Marca',
    per_100g: { kcal: 0, protein: 0, carbs: 0, fats: 11 },
    source_id: 'off',
    ...extra,
});

describe('describeGenericLink (transparencia honesta)', () => {
    it('solo el genérico del catálogo promete micronutrientes', () => {
        expect(describeGenericLink({ generic_food_name: 'Pollo', generic_in_catalog: true }))
            .toBe('Micronutrientes estimados de «Pollo».');
        expect(describeGenericLink({ generic_food_name: 'Mostaza de Dijon', generic_in_catalog: false, generic_source_id: 'ciqual' }))
            .toBe('Equivale a «Mostaza de Dijon» (CIQUAL (ANSES)). Sin micronutrientes estimados.');
        expect(describeGenericLink({ generic_food_name: null })).toBe('');
    });
});

describe('BarcodeScannerPanel · lote 1247', () => {
    beforeEach(() => {
        vi.clearAllMocks();
        registerBarcodeScannerProvider(null);
        localStorage.setItem('mealfit_locale', 'es-DO');
    });
    afterEach(() => {
        localStorage.removeItem('mealfit_locale');
    });

    it('avisa de la etiqueta incoherente y envía «no cuadra» a la cola BD-6', async () => {
        lookupBarcodeProduct.mockResolvedValue({
            found: true,
            product: producto({ label_quality: 'incoherente', label_quality_note: 'declara 0 kcal y sus macros dan 99' }),
        });
        reportProductSuggestion.mockResolvedValue(true);
        renderPanel();
        buscar('012345678905');
        await waitFor(() => expect(screen.getByText(/Datos de la etiqueta dudosos/)).toBeInTheDocument());
        expect(screen.getByText(/declara 0 kcal/)).toBeInTheDocument();

        fireEvent.click(screen.getByRole('button', { name: /Algo no cuadra/ }));
        await waitFor(() => expect(screen.getByText(/lo revisaremos/)).toBeInTheDocument());
        expect(reportProductSuggestion).toHaveBeenCalledWith(expect.objectContaining({
            kind: 'nutrition_correction', suggested_name: 'Mayonesa', barcode: '0012345678905',
        }));
    });

    it('sin aviso cuando la etiqueta no está marcada', async () => {
        lookupBarcodeProduct.mockResolvedValue({ found: true, product: producto({ per_100g: { kcal: 680, protein: 1, carbs: 1, fats: 75 } }) });
        renderPanel();
        buscar('012345678905');
        await waitFor(() => expect(screen.getByText('Mayonesa')).toBeInTheDocument());
        expect(screen.queryByText(/Datos de la etiqueta dudosos/)).toBeNull();
    });

    it('código no encontrado: se puede sugerir el producto con su nombre', async () => {
        lookupBarcodeProduct.mockResolvedValue({ found: false, barcode: '0012345678905' });
        reportProductSuggestion.mockResolvedValue(true);
        renderPanel();
        buscar('012345678905');
        const nombre = await screen.findByLabelText('Nombre del producto');
        const boton = screen.getByRole('button', { name: 'Sugerir' });
        expect(boton).toBeDisabled();
        fireEvent.change(nombre, { target: { value: 'Salami Induveca' } });
        fireEvent.click(boton);
        await waitFor(() => expect(screen.getByText(/lo revisaremos/)).toBeInTheDocument());
        expect(reportProductSuggestion).toHaveBeenCalledWith({
            kind: 'branded_product', suggested_name: 'Salami Induveca', barcode: '0012345678905',
        });
    });
});
