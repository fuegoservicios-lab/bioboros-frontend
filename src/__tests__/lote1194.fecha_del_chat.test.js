// [P1-PLAN-LOTE-1194 → 1196 · 2026-11-28] Cada fila del historial ES su fecha: «Hoy», «Ayer» o «Jueves, 26 nov», y la
// hora aparte (distingue dos chats del mismo día). El dueño: «yo identifico los chats por fechas».
import { describe, it, expect } from 'vitest';
import { readFileSync } from 'node:fs';
import { resolve } from 'node:path';
import { diaDelChat } from '../utils/fechaDelChat';

const t = (k) => k;
const AHORA = new Date(2026, 10, 28, 12, 0);   // sáb 28 nov 2026, 12:00 locales

describe('lote 1194/1196 · la fecha del chat', () => {
    it('hoy y ayer, con la hora aparte', () => {
        const hoy = diaDelChat(new Date(2026, 10, 28, 9, 5), t, AHORA);
        expect(hoy.dia).toBe('Hoy');
        expect(hoy.hora).toMatch(/9:05/);
        expect(diaDelChat(new Date(2026, 10, 27, 20, 41), t, AHORA).dia).toBe('Ayer');
    });

    it('los demás días: día de la semana y fecha, con mayúscula y sin punto; de otro año, con el año', () => {
        const { dia } = diaDelChat(new Date(2026, 10, 25, 8, 3), t, AHORA);
        expect(dia).toMatch(/^[A-ZÁÉÍÓÚ]/);
        expect(dia).toMatch(/25/);
        expect(dia).not.toMatch(/2026/);
        expect(dia).not.toMatch(/\.$/);
        expect(diaDelChat(new Date(2025, 11, 31, 23, 0), t, AHORA).dia).toMatch(/2025/);
    });

    it('sin fecha no inventa nada', () => {
        expect(diaDelChat(null, t, AHORA)).toEqual({ dia: '', hora: '' });
        expect(diaDelChat('no es fecha', t, AHORA)).toEqual({ dia: '', hora: '' });
    });

    it('la lista pinta la fecha como fila y el tema queda de tooltip', () => {
        const sb = readFileSync(resolve(process.cwd(), 'src/components/agent/SidebarRecientes.jsx'), 'utf8');
        expect(sb).toContain('const { dia, hora } = diaDelChat(dateObj, t);');
        expect(sb).toContain('<span title={originalTitle}');
        expect(sb).not.toContain('{group.label}');
    });
});
