// [P1-PLAN-LOTE-1190 · 2026-11-27] La lista de cuentas del panel dice en qué dispositivo usa cada cuenta la app.
import { describe, it, expect, vi, afterEach } from 'vitest';
import { cleanup, fireEvent, render, screen, waitFor } from '@testing-library/react';
import { MemoryRouter } from 'react-router-dom';

vi.mock('../config/api', () => ({ api: (p) => p, fetchWithAuth: vi.fn() }));

import { fetchWithAuth } from '../config/api';
import AdminCuentasLista from '../pages/AdminCuentasLista';

const jsonRes = (body) => ({ ok: true, status: 200, json: async () => body });
const cuenta = (email, dispositivo) => ({
    user_id: `id-${email}`, email, nombre: null, alta: '2026-11-01T10:00:00Z', plan_pagado: 'gratis',
    plan_efectivo: 'gratis', es_admin: false, verificador_android: false, dispositivo, prueba: null,
    actividad: { ultima: '2026-11-27T12:00:00Z', comidas_total: 1, comidas_30d: 1, planes: 0, mensajes_coach: 0,
        escaneos: 0, gasto_ia_30d_usd: 0, dias_activos_30d: 1, dias_continuos: 1 },
    modo: 'tracking', idioma: 'es-DO', pais: 'DO',
});

describe('lote 1190 · el dispositivo en la lista de cuentas', () => {
    afterEach(() => { cleanup(); fetchWithAuth.mockReset(); });

    it('enseña la última plataforma, las demás en la nota y «Sin datos» si no hay huella', async () => {
        fetchWithAuth.mockImplementation(async () => jsonRes({
            cuentas: [
                cuenta('iphone@x.com', { ultimo: 'ios', todos: ['ios', 'web'] }),
                cuenta('android@x.com', { ultimo: 'android', todos: ['android'] }),
                cuenta('nada@x.com', null),
            ],
            total: 3, pagina: 1, por_pagina: 50,
        }));
        render(<MemoryRouter><AdminCuentasLista oculta={false} version={0} onAbrir={() => {}} onDisponible={() => {}} /></MemoryRouter>);
        await waitFor(() => expect(screen.getByText('iphone@x.com')).toBeTruthy());
        expect(screen.getByRole('columnheader', { name: 'Dispositivo' })).toBeTruthy();
        const celda = (email) => screen.getByText(email).closest('tr').querySelector('td[data-etiqueta^="Dispositivo"]');
        expect(celda('iphone@x.com').textContent).toBe('iPhonetambién Web');
        expect(celda('iphone@x.com').querySelector('[data-plataforma="ios"]')).toBeTruthy();
        expect(celda('android@x.com').textContent).toBe('Android');
        expect(celda('nada@x.com').textContent).toBe('Sin datos');
    });

    it('filtra por iPhone y por Android', async () => {
        fetchWithAuth.mockImplementation(async () => jsonRes({ cuentas: [], total: 0, pagina: 1, por_pagina: 50 }));
        render(<MemoryRouter><AdminCuentasLista oculta={false} version={0} onAbrir={() => {}} onDisponible={() => {}} /></MemoryRouter>);
        await waitFor(() => expect(screen.getByLabelText('Filtro')).toBeTruthy());
        fireEvent.change(screen.getByLabelText('Filtro'), { target: { value: 'iphone' } });
        await waitFor(() => expect(fetchWithAuth.mock.calls.some(([u]) => String(u).includes('filtro=iphone'))).toBe(true));
        fireEvent.change(screen.getByLabelText('Filtro'), { target: { value: 'android' } });
        await waitFor(() => expect(fetchWithAuth.mock.calls.some(([u]) => String(u).includes('filtro=android'))).toBe(true));
    });
});
