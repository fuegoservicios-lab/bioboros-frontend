// [P1-PLAN-LOTE-1198 · 2026-11-28] Los atajos contestan al aviso del coach que sigue esperando y desaparecen cuando
// cumplió su papel (comida registrada, contestado o franja vencida). El dueño: «las sugerencias deben ser proactivas y
// desaparecer cuando cumplen su papel y aparecer otra cuando lo requiere».
import { describe, it, expect } from 'vitest';
import { readFileSync } from 'node:fs';
import { resolve } from 'node:path';
import { atajosDelChat } from '../utils/atajosDelChat';
import { avisoPendiente } from '../utils/saludoDelCoach';

const t = (k) => k;
const a = (h, m = 0) => new Date(2026, 10, 27, h, m).toISOString();
const ahora = new Date(2026, 10, 27, 22, 0);

const HILO = [
    { role: 'user', content: 'Registré mi almuerzo: arroz con carne', created_at: a(14, 18) },
    { role: 'model', content: 'Anoté tu almuerzo: 765 kcal.', created_at: a(14, 19) },
    { role: 'model', content: 'Unos sándwiches tostados de jamón y queso te pueden quedar como una cena bien servida.', created_at: a(19, 0) },
];

describe('lote 1198 · el aviso pendiente', () => {
    it('la cena sugerida a las 7 sigue esperando mientras no se registre', () => {
        expect(avisoPendiente(HILO, ahora, [{ meal_type: 'almuerzo' }])).toBe('cena');
    });
    it('al registrar la cena, deja de esperar', () => {
        expect(avisoPendiente(HILO, ahora, [{ meal_type: 'almuerzo' }, { meal_type: 'cena' }])).toBeNull();
    });
    it('si el usuario contestó, ya no espera', () => {
        const contestado = [...HILO, { role: 'user', content: 'Hoy no voy a cenar', created_at: a(21, 0) }];
        expect(avisoPendiente(contestado, ahora, [])).toBeNull();
    });
    it('el seguimiento «¿Almorzaste?» espera hasta las 19:00', () => {
        const hilo = [{ role: 'model', content: '¿Almorzaste? Todavía no veo el almuerzo de hoy… una merienda… la cena', created_at: a(16, 0) }];
        expect(avisoPendiente(hilo, new Date(2026, 10, 27, 17, 0), [])).toBe('almuerzo');
        expect(avisoPendiente(hilo, new Date(2026, 10, 27, 19, 30), [])).toBeNull();
    });
});

describe('lote 1198 · los atajos que contestan', () => {
    it('con la cena pendiente: «Ya cené» (rellena, no gasta), escanear y otra opción; sin informe médico', () => {
        const at = atajosDelChat({ hora: 20, modoContador: false, comidas: ['almuerzo'], soloAcciones: true, avisoPendiente: 'cena', t });
        expect(at.map((x) => x.id)).toEqual(['ya-comi', 'escanear', 'otra-opcion']);
        expect(at[0]).toMatchObject({ tipo: 'accion', accion: 'rellenar', relleno: 'Cené ', texto: 'Ya cené' });
        expect(at[2]).toMatchObject({ tipo: 'mensaje', mensaje: 'Dame otra opción de cena' });
        expect(at.some((x) => x.id === 'informe')).toBe(false);
    });
    it('de madrugada la tercera es «algo ligero para dormir», no otra cena', () => {
        const at = atajosDelChat({ hora: 2, modoContador: false, avisoPendiente: 'cena', t });
        expect(at.map((x) => x.id)).toEqual(['ya-comi', 'escanear', 'ligero-dormir']);
    });
    it('sin aviso pendiente vuelven los de siempre (en un chat largo, las dos acciones)', () => {
        const at = atajosDelChat({ hora: 20, modoContador: false, soloAcciones: true, avisoPendiente: null, t });
        expect(at.map((x) => x.id)).toEqual(['escanear', 'informe']);
    });
    it('cada comida rellena su verbo', () => {
        for (const [comida, verbo] of [['desayuno', 'Desayuné '], ['almuerzo', 'Almorcé '], ['merienda', 'Merendé ']]) {
            expect(atajosDelChat({ hora: 12, avisoPendiente: comida, t })[0].relleno).toBe(verbo);
        }
    });
    it('el coach los conecta: aviso pendiente, rellenar la caja y, en PC, solo mientras espera', () => {
        const ap = readFileSync(resolve(process.cwd(), 'src/pages/AgentPage.jsx'), 'utf8');
        expect(ap).toContain('avisoPendiente: comidaDelAviso,');
        expect(ap).toContain("else if (a.accion === 'rellenar' && a.relleno) {");
        expect(ap).toContain('const atajosVisibles = (isMobile || Boolean(comidaDelAviso))');
    });
});
