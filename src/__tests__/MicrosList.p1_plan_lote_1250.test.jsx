import { describe, it, expect, afterEach } from 'vitest';
import { render, screen, fireEvent, cleanup } from '@testing-library/react';
import MicrosList from '../components/dashboard/MicrosList';
import { recordarPanel } from '../components/dashboard/microsShared';

// [P1-PLAN-LOTE-1250] «Ver todos» en el teléfono: un rótulo por grupo (una sola vez) y filas sin meta en un renglón.
describe('MicrosList · ver todos legible', () => {
    afterEach(cleanup);
    it('groups the expanded list once per group and drops empty bars', () => {
        recordarPanel([
            { key: 'phosphorus_mg', label: 'Fósforo', unit: 'mg', group: 'minerales' },
            { key: 'omega3_g', label: 'Omega-3 totales', unit: 'g', group: 'grasas' },
            { key: 'leucine_g', label: 'Leucina', unit: 'g', group: 'aminoacidos' },
        ]);
        const { container } = render(<MicrosList micros={{ magnesium_mg: 300, phosphorus_mg: 900, omega3_g: 1.2 }} coverage={{ total: 1, con_datos: 1 }} metas={{ magnesium_mg: { target: 400 } }} />);
        expect(container.querySelector('[class*="groupHead"]')).toBeNull();
        fireEvent.click(screen.getByRole('button', { name: /Ver todos los nutrientes/ }));
        const heads = [...container.querySelectorAll('li[class*="groupHead"]')].map((li) => li.firstChild.textContent);
        expect(heads).toEqual(['Minerales', 'Vitaminas', 'Otros', 'Grasas', 'Aminoácidos']);
        expect(screen.getByRole('progressbar', { name: 'Magnesio' })).toBeInTheDocument();
        expect(screen.queryByRole('progressbar', { name: 'Fósforo' })).toBeNull();
        expect(screen.getByText('Fósforo').closest('li').className).toMatch(/rowLinea/);
        fireEvent.click(screen.getByRole('button', { name: /Grasas/ }));
        expect(container.querySelector('li[class*="groupHead"]')).toBeNull();
        expect(screen.getByText('Omega-3 totales')).toBeInTheDocument();
    });
});
