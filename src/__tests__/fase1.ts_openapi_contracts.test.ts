import { readFileSync } from 'node:fs';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { beforeEach, describe, expect, it, vi } from 'vitest';

const mocks = vi.hoisted(() => ({
    fetchWithAuth: vi.fn(),
}));

vi.mock('../config/api', () => ({
    fetchWithAuth: mocks.fetchWithAuth,
}));

vi.mock('../config/platform', () => ({
    nativeIapAvailable: () => true,
}));

import { ApiHttpError, fetchTypedJson, postTypedJson } from '../features/api/typedFetch';
import { resultadoDeRestaurar, syncAppleSubscription } from '../features/billing/revenuecat';

const __filename = fileURLToPath(import.meta.url);
const __dirname = dirname(__filename);
const FRONTEND_DIR = join(__dirname, '..', '..');

describe('Fase 1 · Contratos OpenAPI y TypeScript estricto en src/features/', () => {
    beforeEach(() => {
        mocks.fetchWithAuth.mockReset();
    });

    it('openapi.d.ts generado contiene rutas reales del backend y esquemas Pydantic', () => {
        const dts = readFileSync(join(FRONTEND_DIR, 'src', 'types', 'openapi.d.ts'), 'utf8');
        expect(dts.length).toBeGreaterThan(10000);
        for (const ruta of [
            '"/api/diary/consumed"',
            '"/api/diary/consumed/estimate-macros"',
            '"/api/subscription/apple/sync"',
            '"/api/chat/stream"',
        ]) {
            expect(dts).toContain(ruta);
        }
        for (const schema of ['ConsumedMealRequest', 'EstimateMacrosRequest', 'AjusteGramosRequest']) {
            expect(dts).toContain(`${schema}:`);
        }
    });

    it('tsconfig.strict.json exige strict=true e incluye src/features/**/*.ts(x)', () => {
        const cfg = JSON.parse(readFileSync(join(FRONTEND_DIR, 'tsconfig.strict.json'), 'utf8'));
        expect(cfg.compilerOptions.strict).toBe(true);
        expect(cfg.include).toContain('src/features/**/*.ts');
        expect(cfg.include).toContain('src/features/**/*.tsx');
    });

    it('fetchTypedJson y postTypedJson serializan JSON, headers y propagan ApiHttpError en fallos', async () => {
        mocks.fetchWithAuth.mockResolvedValueOnce({
            ok: true,
            status: 200,
            json: async () => ({ name: 'Mangú con huevo', calories: 480 }),
        });

        const res = await postTypedJson<'/api/diary/consumed/estimate-macros', { name: string; calories: number }>(
            '/api/diary/consumed/estimate-macros',
            { body: { text: 'mangú con dos huevos', meal_type: 'desayuno' } },
        );
        expect(res).toEqual({ name: 'Mangú con huevo', calories: 480 });
        expect(mocks.fetchWithAuth).toHaveBeenCalledTimes(1);
        const [url, init] = mocks.fetchWithAuth.mock.calls[0];
        expect(url).toBe('/api/diary/consumed/estimate-macros');
        expect(init.method).toBe('POST');
        expect(new Headers(init.headers).get('Content-Type')).toBe('application/json');
        expect(JSON.parse(init.body)).toEqual({ text: 'mangú con dos huevos', meal_type: 'desayuno' });

        mocks.fetchWithAuth.mockResolvedValueOnce({
            ok: false,
            status: 422,
            json: async () => ({ detail: 'Describe el plato con al menos 3 caracteres' }),
        });
        await expect(
            fetchTypedJson('/api/diary/consumed/estimate-macros', {
                method: 'POST',
                body: { text: 'no' },
            }),
        ).rejects.toMatchObject({
            name: 'ApiHttpError',
            status: 422,
            detail: 'Describe el plato con al menos 3 caracteres',
        });
    });

    it('syncAppleSubscription usa /api/subscription/apple/sync y resultadoDeRestaurar conserva los 3 estados', async () => {
        mocks.fetchWithAuth.mockResolvedValueOnce({
            ok: true,
            status: 200,
            json: async () => ({ active: true, plan_tier: 'plus', provider: 'apple' }),
        });
        const sync = await syncAppleSubscription();
        expect(sync).toEqual({ active: true, plan_tier: 'plus', provider: 'apple' });
        expect(mocks.fetchWithAuth.mock.calls[0][0]).toBe('/api/subscription/apple/sync');

        expect(resultadoDeRestaurar({ tier: 'gratis', provider: null }, sync)).toBe('restaurada');
        expect(resultadoDeRestaurar({ tier: 'plus', provider: 'apple' }, sync)).toBe('ya_activa');
        expect(resultadoDeRestaurar({ tier: 'plus', provider: 'apple' }, { active: false })).toBe('ninguna');

        mocks.fetchWithAuth.mockResolvedValueOnce({
            ok: false,
            status: 503,
            json: async () => ({ detail: 'Apple verification unavailable' }),
        });
        await expect(syncAppleSubscription()).rejects.toBeInstanceOf(ApiHttpError);
    });
});
