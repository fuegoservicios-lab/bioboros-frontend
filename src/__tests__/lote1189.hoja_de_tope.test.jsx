// [P1-PLAN-LOTE-1189 · 2026-11-27] «Llegaste al tope»: qué se acabó, cuándo vuelve y «Ver planes» SOLO donde se puede comprar.
import { describe, expect, it, vi, beforeEach, afterEach } from 'vitest';
import { act, cleanup, render, screen } from '@testing-library/react';

const estado = { perfil: { plan_tier: 'gratis' }, puedeComprar: true, navegar: vi.fn() };

vi.mock('react-router-dom', () => ({ useNavigate: () => estado.navegar }));
vi.mock('../context/AssessmentContext', () => ({ useAssessment: () => ({ userProfile: estado.perfil, isGuest: false }) }));
vi.mock('../config/platform', () => ({ canShowUpgrade: () => estado.puedeComprar }));
vi.mock('../components/common/Modal', () => ({ default: ({ isOpen, children }) => (isOpen ? <div role="dialog">{children}</div> : null) }));

import HojaDeTopeHost from '../components/topes/HojaDeTopeHost';
import { avisarTope, planSiguiente } from '../utils/topes';

describe('lote 1189 · hoja del tope', () => {
    beforeEach(() => { estado.perfil = { plan_tier: 'gratis' }; estado.puedeComprar = true; estado.navegar.mockClear(); });
    afterEach(cleanup);

    it('ofrece el plan siguiente por encima de lo que disfruta y de lo que paga', () => {
        expect(planSiguiente({ plan_tier: 'gratis' })).toBe('basic');
        expect(planSiguiente({ plan_tier: 'plus' })).toBe('ultra');
        expect(planSiguiente({ plan_tier: 'ultra' })).toBe(null);
        expect(planSiguiente({ plan_tier: 'admin' })).toBe(null);
    });

    it('con compras disponibles dice qué da el plan siguiente y lleva a Planes', () => {
        render(<HojaDeTopeHost />);
        act(() => avisarTope({ codigo: 'tope_fotos_dia' }));
        expect(screen.getByText('Llegaste a tus fotos de hoy')).toBeTruthy();
        expect(screen.getByText(/Con Básico: 10 fotos al día/)).toBeTruthy();
        act(() => screen.getByRole('button', { name: 'Ver planes' }).click());
        expect(estado.navegar).toHaveBeenCalledWith('/dashboard/upgrade');
    });

    it('sin compras (binario viejo) o con Max: informa sin vender', () => {
        estado.puedeComprar = false;
        render(<HojaDeTopeHost />);
        act(() => avisarTope({ codigo: 'coach_mes', renueva: '2026-12-01T00:00:00Z', forzar: true }));
        expect(screen.getByText('Llegaste a tus mensajes del mes')).toBeTruthy();
        expect(screen.queryByRole('button', { name: 'Ver planes' })).toBeNull();
        expect(screen.getByRole('button', { name: 'Entendido' })).toBeTruthy();
    });

    it('un mismo tope no se repite antes de 10 minutos salvo que se pida con un botón', () => {
        render(<HojaDeTopeHost />);
        act(() => avisarTope({ codigo: 'tope_coach_dia' }));
        act(() => screen.getByRole('button', { name: 'Ahora no' }).click());
        act(() => avisarTope({ codigo: 'tope_coach_dia' }));
        expect(screen.queryByRole('dialog')).toBeNull();
        act(() => avisarTope({ codigo: 'tope_coach_dia', forzar: true }));
        expect(screen.getByRole('dialog')).toBeTruthy();
    });
});
