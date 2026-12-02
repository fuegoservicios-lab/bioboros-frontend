// frontend/src/__tests__/AdminCuentas.simplificado.test.jsx
import { describe, expect, it, vi, beforeEach, afterEach } from 'vitest';
import { cleanup, fireEvent, render, screen, waitFor, within } from '@testing-library/react';
import '@testing-library/jest-dom';
import { MemoryRouter, Route, Routes } from 'react-router-dom';

vi.mock('../config/api', () => ({ fetchWithAuth: vi.fn() }));
import { fetchWithAuth } from '../config/api';
import AdminCuentasLista from '../pages/AdminCuentasLista';
import AdminLimitesCuenta from '../pages/AdminLimitesCuenta';
import AdminPage from '../pages/AdminPage';

const UID = '44444444-4444-4444-4444-444444444444';
const okJson = (body, status = 200) => ({ ok: status < 400, status, json: async () => body });

const fila = (clave, extra = {}) => ({
    clave,
    usado: 0,
    del_plan: 60,
    personalizado: null,
    regalo: 0,
    limite: 60,
    maximo: 100000,
    ...extra,
});

const todasLasFilas = [
    fila('coach_mes', { usado: 10, del_plan: 60, limite: 60 }),
    fila('coach_dia', { usado: 2, del_plan: 20, limite: 20 }),
    fila('generacion_mes', { usado: 1, del_plan: 4, limite: 4 }),
    fila('fotos_dia', { usado: 1, del_plan: 4, limite: 4 }),
    fila('voz_min_mes', { usado: 0, del_plan: 5, limite: 5 }),
    fila('voz_min_sesion', { usado: null, del_plan: 3, limite: 3 }),
    fila('usd_mes', { usado: 0.12, del_plan: 0.5, limite: 0.5 }),
    fila('usd_dia', { usado: 0.02, del_plan: 0.1, limite: 0.1 }),
];

const fichaBase = (extra = {}) => ({
    user_id: UID,
    email: 'ios@correo.com',
    nombre: 'Usuario iOS',
    alta: '2026-10-12T00:00:00+00:00',
    plan_pagado: 'gratis',
    plan_efectivo: 'gratis',
    es_admin: false,
    suscripcion: { estado: null, fin: null, paypal: false },
    cortesia: null,
    limites: todasLasFilas,
    creditos: { usados: 1, plan: 4, regalo: 0, tope: 4 },
    coach: { usados: 10, plan: 60, regalo: 0, tope: 60 },
    regalos: [],
    validez_creditos: { mes: '2026-12-01T00:00:00+00:00', mes_siguiente: '2027-01-01T00:00:00+00:00' },
    ...extra,
});

describe('AdminCuentas simplificado', () => {
    beforeEach(() => vi.clearAllMocks());
    afterEach(cleanup);

    it('AdminLimitesCuenta simplificado muestra solo 4 medidores sin lápices y despliega Ajuste avanzado al hacer clic', () => {
        render(<AdminLimitesCuenta ficha={fichaBase()} onCambio={() => {}} simplificado />);
        expect(screen.getAllByRole('listitem')).toHaveLength(4);
        expect(screen.queryByRole('button', { name: /Cambiar el límite/ })).toBeNull();
        expect(screen.queryByText('Duración de cada llamada de voz')).toBeNull();

        fireEvent.click(screen.getByRole('button', { name: 'Ajuste avanzado' }));
        expect(screen.getAllByRole('listitem')).toHaveLength(8);
        expect(screen.getByText('Duración de cada llamada de voz')).toBeInTheDocument();
        expect(screen.getByRole('button', { name: /Cambiar el límite de Fotos analizadas/ })).toBeInTheDocument();
    });

    it('Plan de cortesía preselecciona plus con presets de expiración sin botón duplicado y Volver a Gratis revoca la cortesía activa', async () => {
        const llamadas = [];
        fetchWithAuth.mockImplementation(async (url, opciones = {}) => {
            llamadas.push({ url, opciones });
            if (url.startsWith('/api/admin/yo')) return okJson({ ok: true });
            if (url.startsWith('/api/admin/metricas')) return okJson({ dias: 7, generado: '2026-12-02T04:00:00+00:00', bloques: [] });
            if (url.startsWith('/api/admin/cuentas/buscar')) return okJson({ cuenta: fichaBase() });
            if (url.endsWith('/cortesia')) {
                return okJson({
                    ok: true,
                    cuenta: fichaBase({
                        plan_efectivo: 'plus',
                        cortesia: { plan: 'plus', hasta: '2027-01-02T04:00:00+00:00' },
                        regalos: [
                            { id: 'g-plus-1', tipo: 'plan', usage_scope: 'web', detalle: 'Plus de cortesía', hasta: '2027-01-02T04:00:00+00:00', motivo: 'Prueba iOS', estado: 'vigente' },
                        ],
                    }),
                });
            }
            if (url.includes('/revocar')) {
                return okJson({ ok: true, cuenta: fichaBase({ plan_efectivo: 'gratis', cortesia: null, regalos: [] }) });
            }
            return okJson({ detail: 'no' }, 404);
        });

        render(
            <MemoryRouter initialEntries={['/admin']}>
                <Routes><Route path="/admin" element={<AdminPage />} /></Routes>
            </MemoryRouter>,
        );

        fireEvent.click(await screen.findByRole('tab', { name: 'Cuentas' }));
        fireEvent.change(screen.getByLabelText('Correo de la cuenta'), { target: { value: 'ios@correo.com' } });
        fireEvent.click(screen.getByRole('button', { name: 'Buscar' }));

        expect(await screen.findByRole('button', { name: 'Plan de cortesía' })).toBeInTheDocument();
        expect(screen.queryByRole('button', { name: 'Dar Plus' })).toBeNull();
        fireEvent.click(screen.getByRole('button', { name: 'Plan de cortesía' }));
        const dialogo = screen.getByRole('dialog', { name: 'Dar un plan de cortesía' });
        expect(within(dialogo).getByLabelText('Plan')).toHaveValue('plus');
        fireEvent.click(within(dialogo).getByRole('button', { name: '30 días' }));
        fireEvent.change(within(dialogo).getByLabelText('Motivo'), { target: { value: 'Prueba iOS' } });
        fireEvent.click(within(dialogo).getByRole('button', { name: 'Dar Plus de cortesía' }));

        await waitFor(() => expect(screen.queryByRole('dialog')).toBeNull());
        const petCortesia = llamadas.find((x) => x.url.endsWith('/cortesia'));
        expect(JSON.parse(petCortesia.opciones.body).plan).toBe('plus');
        expect(JSON.parse(petCortesia.opciones.body).hasta).toMatch(/^\d{4}-\d{2}-\d{2}$/);

        fireEvent.click(await screen.findByRole('button', { name: 'Volver a Gratis' }));
        const dialogoRevocar = screen.getByRole('dialog', { name: 'Revertir un regalo' });
        fireEvent.change(within(dialogoRevocar).getByLabelText('Motivo'), { target: { value: 'Fin de prueba' } });
        fireEvent.click(within(dialogoRevocar).getByRole('button', { name: 'Revertir el regalo' }));

        await waitFor(() => expect(screen.queryByRole('dialog')).toBeNull());
        expect(llamadas.some((x) => x.url.includes('/api/admin/regalos/g-plus-1/revocar'))).toBe(true);
    });

    it('AdminCuentasLista permite recargar en bloque por plan desde el botón Recargar por plan', async () => {
        const llamadas = [];
        fetchWithAuth.mockImplementation(async (url, opciones = {}) => {
            llamadas.push({ url, body: opciones?.body ? JSON.parse(opciones.body) : null });
            if (url.startsWith('/api/admin/cuentas?')) {
                return okJson({ cuentas: [], total: 0, pagina: 1, paginas: 1 });
            }
            if (url === '/api/admin/recargar-masivo') {
                const body = JSON.parse(opciones.body);
                if (body.solo_contar) return okJson({ ok: true, filtro: body.filtro, elegibles: 6, con_consumo: 3 });
                return okJson({ ok: true, filtro: body.filtro, elegibles: 6, recargadas: 3, omitidas: 3 });
            }
            return okJson({ detail: 'no' }, 404);
        });

        render(<AdminCuentasLista />);
        fireEvent.click(await screen.findByRole('button', { name: 'Recargar por plan' }));
        const dialogo = screen.getByRole('dialog', { name: 'Recargar cupo del mes por plan' });
        expect(await within(dialogo).findByText(/6 cuentas en este grupo · 3 con consumo este mes/)).toBeInTheDocument();

        fireEvent.change(within(dialogo).getByLabelText('Qué cuentas recargar'), { target: { value: 'plus' } });
        const btnConfirmar = await within(dialogo).findByRole('button', { name: 'Recargar 3 cuentas' });
        fireEvent.click(btnConfirmar);

        await waitFor(() => expect(screen.queryByRole('dialog')).toBeNull());
        expect(llamadas.some((x) => x.url === '/api/admin/recargar-masivo' && x.body?.filtro === 'plus' && x.body?.solo_contar === false)).toBe(true);
    });
});
