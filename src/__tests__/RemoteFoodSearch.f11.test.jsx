import { describe, it, expect, vi, beforeEach } from 'vitest';

vi.mock('../features/api/authFetchBridge', () => ({
    fetchWithAuth: vi.fn(),
}));

import { fetchWithAuth } from '../features/api/authFetchBridge';
import {
    searchRemoteFoods,
    mergeLocalAndRemoteFoodResults,
    previewLine,
} from '../features/food-search';

describe('RemoteFoodSearch (F11)', () => {
    beforeEach(() => {
        vi.clearAllMocks();
    });

    it('searchRemoteFoods queries /api/diary/foods/search with locale and country and handles errors fail-open', async () => {
        fetchWithAuth.mockResolvedValueOnce({
            ok: true,
            json: async () => ({
                items: [
                    {
                        kind: 'food',
                        ref: 'food:11111111-1111-1111-1111-111111111111',
                        label: 'Pain de mie',
                        sub: '265 kcal / 100 g · FR',
                        score: 120.5,
                        item: {
                            id: '11111111-1111-1111-1111-111111111111',
                            name: 'Pain de mie',
                            portions: [
                                { unit: 'cnf_1', label: '1 slice (30 g)', grams_per_qty: 30, default: false },
                                { unit: 'g', label: 'g', grams_per_qty: 1, default: true },
                            ],
                            kcal_per_100g: 265,
                            protein_g_per_100g: 8.5,
                            carbs_g_per_100g: 50,
                            fats_g_per_100g: 3.4,
                        },
                    },
                ],
            }),
        });

        const res = await searchRemoteFoods({
            query: 'pain de mie',
            locale: 'fr-FR',
            country: 'FR',
            limit: 10,
        });
        expect(fetchWithAuth).toHaveBeenCalledTimes(1);
        const url = fetchWithAuth.mock.calls[0][0];
        expect(url).toContain('/api/diary/foods/search?');
        expect(url).toContain('q=pain+de+mie');
        expect(url).toContain('locale=fr-FR');
        expect(url).toContain('country=FR');
        expect(res).toHaveLength(1);
        expect(res[0].ref).toBe('food:11111111-1111-1111-1111-111111111111');

        // Preview calculation on remote portion works seamlessly
        const preview = previewLine(res[0], 2, 'cnf_1');
        expect(preview.grams).toBe(60);
        expect(preview.kcal).toBeCloseTo(159, 0);

        // Short query or network error -> fail-open []
        expect(await searchRemoteFoods({ query: 'a' })).toEqual([]);
        fetchWithAuth.mockRejectedValueOnce(new Error('network down'));
        expect(await searchRemoteFoods({ query: 'pollo' })).toEqual([]);
    });

    it('mergeLocalAndRemoteFoodResults deduplicates by ref while preserving local priority', () => {
        const local = [
            { kind: 'food', ref: 'food:a', label: 'Pollo local', sub: '110 kcal', item: { id: 'a', name: 'Pollo local' }, rank: 100 },
        ];
        const remote = [
            { kind: 'food', ref: 'food:a', label: 'Pollo remoto dup', sub: '110 kcal', item: { id: 'a', name: 'Pollo remoto dup' }, rank: 150 },
            { kind: 'food', ref: 'food:b', label: 'Chicken breast (FR)', sub: '120 kcal · FR', item: { id: 'b', name: 'Chicken breast (FR)' }, rank: 90 },
        ];
        const merged = mergeLocalAndRemoteFoodResults(local, remote, 10);
        expect(merged.map((x) => x.ref)).toEqual(['food:a', 'food:b']);
        expect(merged[0].label).toBe('Pollo local');
    });
});
