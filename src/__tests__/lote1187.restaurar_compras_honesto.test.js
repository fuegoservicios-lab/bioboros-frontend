// [P1-PLAN-LOTE-1187 · 2026-11-27] «Restaurar compras» decía «se restauró correctamente» con la suscripción ya activa.
import { describe, expect, it, vi } from 'vitest';

vi.mock('../config/platform', () => ({ nativeIapAvailable: () => true }));
vi.mock('../config/api', () => ({ fetchWithAuth: vi.fn() }));

import { resultadoDeRestaurar } from '../features/billing/revenuecat';

describe('lote 1187 · aviso de Restaurar compras', () => {
    it('ya activa con el mismo plan en Apple: no se restauró nada', () => {
        expect(resultadoDeRestaurar({ tier: 'plus', provider: 'apple' }, { active: true, plan_tier: 'plus' })).toBe('ya_activa');
    });
    it('Apple tiene una que la cuenta no reflejaba: restaurada', () => {
        expect(resultadoDeRestaurar({ tier: 'gratis', provider: null }, { active: true, plan_tier: 'plus' })).toBe('restaurada');
        expect(resultadoDeRestaurar({ tier: 'basic', provider: 'apple' }, { active: true, plan_tier: 'ultra' })).toBe('restaurada');
        expect(resultadoDeRestaurar({ tier: 'plus', provider: 'paypal' }, { active: true, plan_tier: 'plus' })).toBe('restaurada');
    });
    it('sin suscripción en Apple: ninguna', () => {
        expect(resultadoDeRestaurar({ tier: 'plus', provider: 'apple' }, { active: false })).toBe('ninguna');
        expect(resultadoDeRestaurar({ tier: 'gratis' }, null)).toBe('ninguna');
    });
});
