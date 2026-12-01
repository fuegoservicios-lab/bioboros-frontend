// [P1-PLAN-LOTE-1188 · 2026-11-27] «Plan y límites» del panel: uso exacto de cada tope y edición en el sitio.
import { describe, expect, it, vi, beforeEach, afterEach } from 'vitest';
import { act, cleanup, fireEvent, render, screen } from '@testing-library/react';

const pedidos = [];
vi.mock('../utils/adminCuentas', () => ({
    pedirAdmin: vi.fn(async (url, cuerpo) => { pedidos.push({ url, cuerpo }); return { ok: true, cuenta: { user_id: 'u1', recargada: true } }; }),
}));

import AdminLimitesCuenta from '../pages/AdminLimitesCuenta';

const fila = (clave, extra = {}) => ({ clave, usado: 0, del_plan: 60, personalizado: null, regalo: 0, limite: 60, maximo: 100000, ...extra });

describe('lote 1188 · límites de la cuenta en el panel', () => {
    beforeEach(() => { pedidos.length = 0; });
    afterEach(cleanup);

    it('enseña cuánto lleva y cuánto le queda, con el origen del tope', () => {
        const ficha = { user_id: 'u1', limites: [fila('coach_mes', { usado: 119, del_plan: 300, limite: 300 })] };
        render(<AdminLimitesCuenta ficha={ficha} onCambio={() => {}} />);
        expect(screen.getByText('119')).toBeTruthy();
        expect(screen.getByText(/de 300/)).toBeTruthy();
        expect(screen.getByText(/quedan 181/)).toBeTruthy();
        expect(screen.getByText('Del plan')).toBeTruthy();
    });

    it('edita en el sitio: Enter guarda y la ficha nueva sube al padre', async () => {
        const onCambio = vi.fn();
        render(<AdminLimitesCuenta ficha={{ user_id: 'u1', limites: [fila('fotos_dia', { del_plan: 4, limite: 4 })] }} onCambio={onCambio} />);
        fireEvent.click(screen.getByRole('button', { name: /Cambiar el límite de Fotos analizadas/ }));
        const campo = screen.getByRole('spinbutton');
        fireEvent.change(campo, { target: { value: '12' } });
        await act(async () => { fireEvent.keyDown(campo, { key: 'Enter' }); });
        expect(pedidos).toEqual([{ url: '/api/admin/cuentas/u1/topes', cuerpo: { clave: 'fotos_dia', valor: 12 } }]);
        expect(onCambio).toHaveBeenCalledWith({ user_id: 'u1', recargada: true });
    });

    it('un personalizado se puede devolver al del plan; un valor fuera de rango no se envía', async () => {
        render(<AdminLimitesCuenta ficha={{ user_id: 'u1', limites: [fila('coach_dia', { personalizado: 30, limite: 30, maximo: 10000 })] }} onCambio={() => {}} />);
        expect(screen.getByText('Personalizado')).toBeTruthy();
        fireEvent.click(screen.getByRole('button', { name: /Cambiar el límite de Mensajes del coach/ }));
        fireEvent.change(screen.getByRole('spinbutton'), { target: { value: '-3' } });
        fireEvent.click(screen.getByRole('button', { name: 'Guardar' }));
        expect(screen.getByRole('alert').textContent).toMatch(/entre 0 y/);
        expect(pedidos).toHaveLength(0);
        await act(async () => { fireEvent.click(screen.getByRole('button', { name: /Volver al del plan/ })); });
        expect(pedidos).toEqual([{ url: '/api/admin/cuentas/u1/topes', cuerpo: { clave: 'coach_dia', valor: null } }]);
    });

    it('una cuenta admin no tiene límites', () => {
        render(<AdminLimitesCuenta ficha={{ user_id: 'u1', es_admin: true, limites: [] }} onCambio={() => {}} />);
        expect(screen.getByText(/no tiene límites/)).toBeTruthy();
    });
});
