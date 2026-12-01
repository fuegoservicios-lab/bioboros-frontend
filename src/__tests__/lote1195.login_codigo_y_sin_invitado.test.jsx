// [P1-PLAN-LOTE-1195 · 2026-11-28] «Probar sin cuenta» cerrado mientras el generador de planes está en beta (login y
// `/probar`), y el paso del código pulido: cabecera «Revisa tu correo» y el código en seis casillas sobre UN campo real.
import { describe, it, expect, vi, beforeEach } from 'vitest';
import { render, screen, fireEvent } from '@testing-library/react';
import { MemoryRouter, Routes, Route } from 'react-router-dom';

const asm = vi.hoisted(() => ({ value: {} }));
vi.mock('../context/AssessmentContext', () => ({ useAssessment: () => asm.value }));
vi.mock('../authClient', () => ({
    authClient: { auth: { signInWithOAuth: vi.fn().mockResolvedValue({ error: null }), signOut: vi.fn() } },
    sendEmailOtp: vi.fn().mockResolvedValue({ error: null }),
}));
vi.mock('sonner', () => ({ toast: Object.assign(vi.fn(), { error: vi.fn(), success: vi.fn(), info: vi.fn() }) }));
vi.mock('../utils/firstPartySession', () => ({
    verifyEmailOtpFirstParty: vi.fn(() => new Promise(() => {})),
    logoutFirstPartySession: vi.fn().mockResolvedValue(undefined),
}));
vi.mock('../components/auth/PlanShowcase', () => ({ default: () => null }));

import Login from '../pages/Login';
import ProbarSinCuenta from '../pages/ProbarSinCuenta';
import { MODO_INVITADO_ABIERTO } from '../config/invitado';

describe('lote 1195 · sin «Probar sin cuenta» y el código pulido', () => {
    beforeEach(() => {
        localStorage.clear();
        asm.value = { session: null, isGuest: false, planData: null, loadingAuth: false, activateGuestMode: vi.fn() };
    });

    it('la puerta del invitado está cerrada por defecto', () => {
        expect(MODO_INVITADO_ABIERTO).toBe(false);
        render(<MemoryRouter><Login /></MemoryRouter>);
        expect(screen.queryByText('Probar sin cuenta')).toBeNull();
    });

    it('/probar lleva al login sin activar el modo invitado', () => {
        render(
            <MemoryRouter initialEntries={['/probar']}>
                <Routes>
                    <Route path="/probar" element={<ProbarSinCuenta />} />
                    <Route path="/login" element={<p>pantalla de login</p>} />
                </Routes>
            </MemoryRouter>,
        );
        expect(screen.getByText('pantalla de login')).toBeTruthy();
        expect(asm.value.activateGuestMode).not.toHaveBeenCalled();
    });

    it('el paso del código: cabecera, seis casillas y el campo real que acepta un pegado con espacios', () => {
        localStorage.setItem('mf_otp_pending', JSON.stringify({ email: 'ana@correo.com', sentAt: Date.now() }));
        const { container } = render(<MemoryRouter><Login /></MemoryRouter>);
        expect(screen.getByRole('heading', { name: 'Revisa tu correo' })).toBeTruthy();
        expect(screen.getByText('ana@correo.com')).toBeTruthy();
        const casillas = container.querySelectorAll('.mf-otp__casilla');
        expect(casillas).toHaveLength(6);
        const campo = screen.getByLabelText('Código de verificación');
        expect(campo.getAttribute('autocomplete')).toBe('one-time-code');
        fireEvent.change(campo, { target: { value: '12 3' } });
        expect(campo.value).toBe('123');
        expect([...casillas].map((c) => c.textContent).join('')).toBe('123');
        expect(casillas[0].getAttribute('data-llena')).toBe('true');
        expect(casillas[3].getAttribute('data-llena')).toBeNull();
    });
});
