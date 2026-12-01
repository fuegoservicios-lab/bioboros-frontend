// [P1-PLAN-LOTE-1220 · 2026-11-28] Al abrir la app el servidor decide el seguimiento de comida en el acto; si escribió
// (`coach: true`), el chat se recarga solo (`mealfit:refresh-chat`) en vez de enseñar la sugerencia de las 7 p. m.
import { describe, it, expect, vi, beforeEach, afterEach } from 'vitest';

let respuesta = { coach: false };
vi.mock('../config/api', () => ({
    fetchWithAuth: vi.fn(() => Promise.resolve({ ok: true, json: () => Promise.resolve(respuesta) })),
}));

const { marcarUso, _reiniciarUsoParaPruebas } = await import('../utils/diaActivo');
const esperar = () => new Promise((r) => setTimeout(r, 0));

describe('lote 1220 · seguimiento al abrir', () => {
    let recargas = 0;
    const alRecargar = () => { recargas += 1; };
    beforeEach(() => { recargas = 0; _reiniciarUsoParaPruebas(); window.addEventListener('mealfit:refresh-chat', alRecargar); });
    afterEach(() => window.removeEventListener('mealfit:refresh-chat', alRecargar));

    it('si el coach escribió, recarga el chat', async () => {
        respuesta = { ok: true, coach: true };
        expect(marcarUso(50_000_000)).toBe(true);
        await esperar(); await esperar();
        expect(recargas).toBe(1);
    });

    it('si no escribió, no toca el chat', async () => {
        respuesta = { ok: true, coach: false };
        expect(marcarUso(90_000_000)).toBe(true);
        await esperar(); await esperar();
        expect(recargas).toBe(0);
    });
});
