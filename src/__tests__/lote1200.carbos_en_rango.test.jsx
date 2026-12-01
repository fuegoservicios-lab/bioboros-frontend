// [P1-PLAN-LOTE-1200 · 2026-11-28] «¿Es normal que la misión de carbohidratos esté completa y todavía no he llegado a
// la meta?» Sí: carbos y grasas se cumplen en un RANGO (65-115 %). Ahora la tarjeta lo dice («en rango · 78%») y la
// barra marca el 115 % donde el juego quita el bono, en ámbar, distinto del límite de salud (133-140 %).
import { describe, it, expect } from 'vitest';
import { readFileSync } from 'node:fs';
import { resolve } from 'node:path';
import { conTopeDelBono, getMacroGoalState } from '../utils/macroGoalStatus';
import { CARBOS_TOPE_FRACCION, GRASAS_TOPE_FRACCION } from '../utils/juegoPuntos';

const leer = (p) => readFileSync(resolve(process.cwd(), p), 'utf8');

describe('lote 1200 · el tope del bono en la barra', () => {
    it('entre el 115 % y el límite de salud la barra pasa a ámbar; por encima del límite sigue roja', () => {
        // grasas 57 g, límite 80 g (140 %)
        expect(conTopeDelBono(getMacroGoalState(60, 57, 80), 60, 57, GRASAS_TOPE_FRACCION)).toBe('done');
        expect(conTopeDelBono(getMacroGoalState(70, 57, 80), 70, 57, GRASAS_TOPE_FRACCION)).toBe('tope');
        expect(conTopeDelBono(getMacroGoalState(85, 57, 80), 85, 57, GRASAS_TOPE_FRACCION)).toBe('over');
        // carbos al 78 %: ni tope ni rojo
        expect(conTopeDelBono(getMacroGoalState(196, 251, 334), 196, 251, CARBOS_TOPE_FRACCION)).toBe('progress');
        expect(conTopeDelBono('progress', 10, 0, CARBOS_TOPE_FRACCION)).toBe('progress');
    });

    it('la barra conoce el estado «tope», su muesca y su texto', () => {
        const tp = leer('src/components/dashboard/TrackingProgress.jsx');
        expect(tp).toContain("tope: 'state_tope'");
        expect(tp).toContain('topeBono={CARBOS_TOPE_FRACCION}');
        expect(tp).toContain('topeBono={GRASAS_TOPE_FRACCION}');
        expect(tp).toContain("t('Pasaste el {p}: hoy sin bono del juego'");
        expect(tp).toContain('className={styles.bonoMarker}');
        const css = leer('src/components/dashboard/TrackingProgress.module.css');
        expect(css).toMatch(/\.state_tope \{[^}]*--bar-ink: color-mix\(in srgb, var\(--warning\) 62%, black\)/);
        expect(css).toContain('.bonoMarker {');
    });
});

describe('lote 1200 · la tarjeta dice el criterio', () => {
    it('carbos cumplidos: «en rango» y el %; grasas cumplidas: «sin pasarte» y el %', () => {
        const pd = leer('src/components/dashboard/PuntosDeHoy.jsx');
        expect(pd).toContain("criterioHecho = t('en rango');");
        expect(pd).toContain("criterioHecho = t('sin pasarte');");
        expect(pd).toContain('{criterioHecho && (');
    });
});
