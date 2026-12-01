// [P1-PLAN-LOTE-1197 · 2026-11-28] Seguir despierto sin escribir: el ratón, las teclas, los toques y abrir la app
// cuentan (con la página visible y como mucho una vez cada 5 min); una pestaña abierta sin tocar no cuenta.
import { describe, it, expect, vi, beforeEach, afterEach } from 'vitest';
import { cleanup, render, fireEvent } from '@testing-library/react';

const llamadas = [];
vi.mock('../config/api', () => ({
    fetchWithAuth: vi.fn((url, opts) => { llamadas.push([url, opts?.method || 'GET']); return Promise.resolve({ ok: true, json: () => Promise.resolve({ extendido: false }) }); }),
}));

const { marcarUso, USO_CADA_MS, _reiniciarUsoParaPruebas } = await import('../utils/diaActivo');
const { SincronizarDiaActivo } = await import('../components/dashboard/DiaActivo');

const usos = () => llamadas.filter(([u, m]) => u === '/api/diary/interaccion' && m === 'POST').length;
const visibilidad = (v) => Object.defineProperty(document, 'visibilityState', { configurable: true, get: () => v });

describe('lote 1197 · uso real = despierto', () => {
    beforeEach(() => { llamadas.length = 0; _reiniciarUsoParaPruebas(); visibilidad('visible'); });
    afterEach(() => { cleanup(); visibilidad('visible'); });

    it('como mucho una marca cada 5 minutos', () => {
        expect(USO_CADA_MS).toBe(5 * 60 * 1000);
        expect(marcarUso(1_000_000)).toBe(true);
        expect(marcarUso(1_000_000 + 60_000)).toBe(false);
        expect(marcarUso(1_000_000 + USO_CADA_MS)).toBe(true);
        expect(usos()).toBe(2);
    });

    it('con la página oculta no marca nada (una pestaña en segundo plano no es una persona)', () => {
        visibilidad('hidden');
        expect(marcarUso(5_000_000)).toBe(false);
        expect(usos()).toBe(0);
    });

    it('abrir el panel marca; mover el ratón marca tras el intervalo; sin cuenta no escucha', () => {
        vi.useFakeTimers({ toFake: ['Date', 'setInterval', 'clearInterval'] });
        vi.setSystemTime(10_000_000);
        render(<SincronizarDiaActivo activo />);
        expect(usos()).toBe(1);                        // abrir la app cuenta
        fireEvent.pointerMove(window);
        expect(usos()).toBe(1);                        // dentro de los 5 min: nada
        vi.setSystemTime(10_000_000 + USO_CADA_MS);
        fireEvent.pointerMove(window);
        expect(usos()).toBe(2);
        vi.setSystemTime(10_000_000 + 2 * USO_CADA_MS);
        fireEvent.keyDown(window, { key: 'a' });
        expect(usos()).toBe(3);
        cleanup();
        vi.setSystemTime(10_000_000 + 3 * USO_CADA_MS);
        render(<SincronizarDiaActivo activo={false} />);
        fireEvent.pointerMove(window);
        expect(usos()).toBe(3);
        vi.useRealTimers();
    });
});
