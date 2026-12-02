import { describe, it, expect, vi, beforeEach } from 'vitest';
import { render, screen, fireEvent, waitFor } from '@testing-library/react';
import '@testing-library/jest-dom';
import { MemoryRouter, Routes, Route } from 'react-router-dom';

vi.mock('../config/api', () => ({ fetchWithAuth: vi.fn() }));
import { fetchWithAuth } from '../config/api';
import AdminPage from '../pages/AdminPage';
import {
    FOOD_DB_FACTS,
    FOOD_DB_GENERIC_LABEL,
    MICROS_TRACKED,
    VERIFIED_FOODS_LABEL,
} from '../data/systemFacts';

const jsonResp = (body, status = 200) => ({
    ok: status < 400,
    status,
    json: async () => body,
});

describe('F12 Gobernanza de base de alimentos (Admin UI + systemFacts BD-9)', () => {
    beforeEach(() => {
        vi.clearAllMocks();
        sessionStorage.clear();
        localStorage.clear();
    });

    it('expone cifras BD-9 en systemFacts.js conservando constantes previas', () => {
        expect(MICROS_TRACKED).toBe(17);
        expect(VERIFIED_FOODS_LABEL).toBe('300+');
        expect(FOOD_DB_FACTS.genericFoods).toBeGreaterThanOrEqual(20000);
        expect(FOOD_DB_FACTS.panelNutrientsTotal).toBeGreaterThanOrEqual(50);
        expect(FOOD_DB_GENERIC_LABEL).toMatch(/^\d{2,},\d{3}\+$/);
    });

    it('renderiza pestaña Alimentos, ejecuta auditoría y revisa sugerencia BD-6 con X-Admin-Accion', async () => {
        let reviewed = false;
        fetchWithAuth.mockImplementation(async (url, opts) => {
            if (url === '/api/admin/yo') return jsonResp({ ok: true });
            if (url === '/api/admin/alimentos/gobernanza') {
                return jsonResp({
                    facts: {
                        total_foods: 26181,
                        generic_foods: 20750,
                        panel_nutrients_total: 50,
                        branded_products: 7,
                        nutrient_values: 1657394,
                    },
                    recent_runs: [
                        { id: 'r1', status: 'ok', anomalies_total: 0, triggered_by: 'cron', created_at: '2026-12-01T19:00:00Z' },
                    ],
                    open_alerts: [],
                    suggestion_counts: { pending: reviewed ? 0 : 1, approved: reviewed ? 1 : 0, rejected: 0 },
                });
            }
            if (url.startsWith('/api/admin/alimentos/sugerencias?')) {
                return jsonResp({
                    items: reviewed
                        ? []
                        : [
                              {
                                  id: '11111111-1111-1111-1111-111111111111',
                                  kind: 'missing_food',
                                  status: 'pending',
                                  suggested_name: 'Casabe tostado artesanal',
                                  country_code: 'DO',
                                  kcal_per_100g: 340,
                                  notes: 'Aportado desde diario',
                              },
                          ],
                    counts: { pending: reviewed ? 0 : 1, approved: reviewed ? 1 : 0, rejected: 0 },
                });
            }
            if (url === '/api/admin/alimentos/auditar' && opts?.method === 'POST') {
                return jsonResp({
                    status: 'ok',
                    anomalies_total: 0,
                    checks: [
                        { id: 'atwater_catalog_mismatch', title: 'Catálogo fuera de Atwater (BD-10)', status: 'ok', anomalies_count: 0, explained_count: 0 },
                    ],
                });
            }
            if (url.includes('/api/admin/alimentos/sugerencias/') && url.endsWith('/revisar') && opts?.method === 'POST') {
                reviewed = true;
                return jsonResp({ ok: true, suggestion: { id: '11111111-1111-1111-1111-111111111111', status: 'approved' } });
            }
            return jsonResp({}, 404);
        });

        render(
            <MemoryRouter initialEntries={['/admin']}>
                <Routes>
                    <Route path="/admin" element={<AdminPage />} />
                    <Route path="/dashboard" element={<p>DASHBOARD</p>} />
                </Routes>
            </MemoryRouter>,
        );

        const tabAlimentos = await screen.findByRole('tab', { name: 'Alimentos' });
        fireEvent.click(tabAlimentos);

        expect(await screen.findByText('50 nutrientes')).toBeInTheDocument();
        expect(screen.getByText('Casabe tostado artesanal')).toBeInTheDocument();

        fireEvent.click(screen.getByRole('button', { name: 'Ejecutar auditoría ahora' }));
        await waitFor(() => {
            expect(fetchWithAuth).toHaveBeenCalledWith(
                '/api/admin/alimentos/auditar',
                expect.objectContaining({
                    method: 'POST',
                    headers: expect.objectContaining({ 'X-Admin-Accion': '1' }),
                }),
            );
        });
        expect(await screen.findByText('Catálogo fuera de Atwater (BD-10)')).toBeInTheDocument();

        fireEvent.click(screen.getByRole('button', { name: 'Aprobar' }));
        await waitFor(() => {
            expect(fetchWithAuth).toHaveBeenCalledWith(
                '/api/admin/alimentos/sugerencias/11111111-1111-1111-1111-111111111111/revisar',
                expect.objectContaining({
                    method: 'POST',
                    headers: expect.objectContaining({ 'X-Admin-Accion': '1' }),
                }),
            );
        });
    });
});
