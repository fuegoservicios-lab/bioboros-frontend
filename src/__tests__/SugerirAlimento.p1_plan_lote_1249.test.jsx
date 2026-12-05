// [P1-PLAN-LOTE-1249 · F18a · BD-6] Sugerir un alimento que falta desde el buscador del diario.
import { describe, it, expect, vi, beforeEach } from 'vitest';
import { render, screen, fireEvent, waitFor } from '@testing-library/react';

const reportProductSuggestion = vi.fn();
vi.mock('../features/barcode/barcodeApi', () => ({ reportProductSuggestion: (...a) => reportProductSuggestion(...a) }));

import SugerirAlimento from '../components/dashboard/SugerirAlimento';

describe('SugerirAlimento (BD-6)', () => {
    beforeEach(() => reportProductSuggestion.mockReset());

    it('manda el nombre a la cola privada como missing_food y agradece', async () => {
        reportProductSuggestion.mockResolvedValue(true);
        render(<SugerirAlimento nombre="  Yaniqueque  " />);
        fireEvent.click(screen.getByRole('button', { name: 'Sugerir que lo añadamos' }));
        await waitFor(() => expect(screen.getByRole('status')).toHaveTextContent('Gracias'));
        expect(reportProductSuggestion).toHaveBeenCalledWith({ kind: 'missing_food', suggested_name: 'Yaniqueque' });
        expect(screen.queryByRole('button')).toBeNull();          // no se reenvía la misma sugerencia
    });

    it('avisa si no se pudo enviar y deja reintentar', async () => {
        reportProductSuggestion.mockResolvedValue(false);
        render(<SugerirAlimento nombre="Yaniqueque" />);
        fireEvent.click(screen.getByRole('button'));
        await waitFor(() => expect(screen.getByRole('alert')).toBeInTheDocument());
        expect(screen.getByRole('button')).toBeEnabled();
    });

    it('sin nombre no ofrece nada', () => {
        const { container } = render(<SugerirAlimento nombre=" " />);
        expect(container).toBeEmptyDOMElement();
    });
});
