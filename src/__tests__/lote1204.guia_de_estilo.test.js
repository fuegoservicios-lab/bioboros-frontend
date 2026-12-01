// [P1-PLAN-LOTE-1204 · 2026-11-28] La guía de estilo (docs/diseno/ESTILO.md) no se puede pudrir. CLAUDE.md, el botón
// común y el trinquete del lote 1063 la citaban y no existía. Ahora existe, y esto impide que mienta: todo token que
// cite debe estar definido en index.css, la escala de letra debe ser la misma que mide el trinquete y las variantes del
// botón las mismas que acepta el componente.
import { describe, it, expect } from 'vitest';
import { readFileSync } from 'node:fs';
import { resolve } from 'node:path';

const leer = (p) => readFileSync(resolve(process.cwd(), p), 'utf8');
const GUIA = leer('docs/diseno/ESTILO.md');
const CSS = leer('src/index.css');

describe('[1204] guía de estilo', () => {
    it('todo token que cita la guía existe en index.css', () => {
        const definidos = new Set([...CSS.matchAll(/(--[a-zA-Z0-9-]+)\s*:/g)].map((m) => m[1]));
        const citados = [...new Set([...GUIA.matchAll(/`(--[a-zA-Z0-9-]+)`/g)].map((m) => m[1]))];
        expect(citados.length).toBeGreaterThan(40);
        expect(citados.filter((t) => !definidos.has(t))).toEqual([]);
    });

    it('la escala de letra es la del trinquete', () => {
        const t1063 = leer('src/__tests__/lote1063.sistema_de_diseno.test.js');
        const escala = t1063.match(/ESCALA_PX = new Set\(\[([^\]]+)\]\)/)[1].split(',').map((x) => x.trim());
        const linea = GUIA.match(/\*\*Escala de tamaños \(px\):\*\* ([\d ·]+)/)[1];
        expect(linea.split('·').map((x) => x.trim())).toEqual(escala);
    });

    it('las variantes y tamaños del botón son los del componente', () => {
        const btn = leer('src/components/ui/Button.jsx');
        const variantes = btn.match(/VARIANTES = new Set\(\[([^\]]+)\]\)/)[1].match(/'(\w+)'/g).map((x) => x.slice(1, -1));
        const tamanos = btn.match(/TAMANOS = new Set\(\[([^\]]+)\]\)/)[1].match(/'(\w+)'/g).map((x) => x.slice(1, -1));
        for (const v of [...variantes, ...tamanos]) expect(GUIA).toContain(`\`${v}\``);
        expect(btn).toContain('docs/diseno/ESTILO.md');
    });

    it('los tests y ficheros que cita existen', () => {
        for (const f of ['src/__tests__/lote1063.sistema_de_diseno.test.js', 'src/__tests__/lote1064.decisiones_de_diseno.test.jsx',
            'src/__tests__/lote1065.restos_de_la_auditoria.test.js', 'src/__tests__/lote1066.botones_ajustes_nevera.test.js',
            'src/__tests__/lote1067.botones_resto_de_la_app.test.js', 'src/utils/confirmToast.js',
            'src/components/common/ConfirmDialog.jsx', 'src/components/ui/Button.jsx']) {
            expect(() => leer(f)).not.toThrow();
        }
    });
});
