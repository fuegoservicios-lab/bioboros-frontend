// [P1-PLAN-LOTE-1201 · 2026-11-28] En el iPhone pedir el código de acceso fallaba SIEMPRE con «Revisa los datos e
// inténtalo de nuevo»: el fetch del WebView sale con `Origin: capacitor://localhost` y Neon Auth responde 403
// INVALID_ORIGIN (su lista de confianza solo admite http/https). En nativo el POST va por la pila nativa con el
// origen de la app web; en la web, igual que siempre.
import { describe, it, expect, vi, beforeEach } from 'vitest';

const estado = vi.hoisted(() => ({ nativo: false, post: null }));

vi.mock('../config/platform', () => ({
    isNativeApp: () => estado.nativo,
    nativeHttpPost: (o) => estado.post(o),
}));

const fetchMock = vi.fn();
vi.mock('../utils/fetchWithTimeout', () => ({ fetchWithTimeout: (...a) => fetchMock(...a) }));

import { sendEmailOtp } from '../authClient';
import { APP_ORIGIN } from '../config/site';

beforeEach(() => {
    estado.nativo = false;
    estado.post = vi.fn();
    fetchMock.mockReset();
});

describe('lote 1201 · el código de acceso en la app nativa', () => {
    it('en nativo va por la pila nativa con el origen de la app web, no por el fetch del WebView', async () => {
        estado.nativo = true;
        estado.post.mockResolvedValue({ status: 200, data: { success: true } });
        const r = await sendEmailOtp('  ana@ejemplo.com ');
        expect(r.error).toBeNull();
        expect(fetchMock).not.toHaveBeenCalled();
        const o = estado.post.mock.calls[0][0];
        expect(o.url).toMatch(/\/email-otp\/send-verification-otp$/);
        expect(o.headers.Origin).toBe(APP_ORIGIN);
        expect(o.data).toEqual({ email: 'ana@ejemplo.com', type: 'sign-in' });
    });

    it('en nativo un error del servidor llega con su estado', async () => {
        estado.nativo = true;
        estado.post.mockResolvedValue({ status: 429, data: '{"message":"Too many requests"}' });
        const r = await sendEmailOtp('ana@ejemplo.com');
        expect(r.error.status).toBe(429);
        expect(r.error.message).toBe('Too many requests');
    });

    it('en nativo una caída de red no revienta: devuelve el error', async () => {
        estado.nativo = true;
        estado.post.mockRejectedValue(new Error('The Internet connection appears to be offline.'));
        const r = await sendEmailOtp('ana@ejemplo.com');
        expect(r.error.message).toMatch(/offline/);
    });

    it('en la web sigue el fetch de siempre', async () => {
        fetchMock.mockResolvedValue({ ok: true, status: 200, json: async () => ({ success: true }) });
        const r = await sendEmailOtp('ana@ejemplo.com');
        expect(r.error).toBeNull();
        expect(estado.post).not.toHaveBeenCalled();
        expect(fetchMock.mock.calls[0][0]).toMatch(/\/email-otp\/send-verification-otp$/);
    });
});
