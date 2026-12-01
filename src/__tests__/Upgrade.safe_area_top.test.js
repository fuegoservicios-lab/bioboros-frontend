/**
 * [P1-IOS-UPGRADE-SAFE-AREA · 2026-11-27] En iOS nativo (`contentInset: 'never'`),
 * la cabecera de Upgrade (`/dashboard/upgrade`) chocaba con la hora/barra de estado.
 * Este contrato asegura que `.stickyHeader` reserva `env(safe-area-inset-top)` después
 * del shorthand `padding` y `.root` reserva `env(safe-area-inset-bottom)`.
 */
import { describe, it, expect } from 'vitest';
import fs from 'node:fs';
import path from 'node:path';

const css = fs.readFileSync(path.resolve(__dirname, '../pages/Upgrade.module.css'), 'utf-8');

function rule(selector) {
    const idx = css.indexOf(`${selector} {`);
    expect(idx, `no existe la regla ${selector}`).toBeGreaterThan(-1);
    return css.slice(idx, css.indexOf('}', idx));
}

describe('[P1-IOS-UPGRADE-SAFE-AREA] cabecera y pie de Upgrade respetan el notch', () => {
    it('.stickyHeader reserva env(safe-area-inset-top) después del padding corto', () => {
        const r = rule('.stickyHeader');
        const corto = r.search(/\n\s*padding:\s/);
        const largo = r.search(/\n\s*padding-top:\s*calc\([^;]*env\(safe-area-inset-top/);
        expect(corto).toBeGreaterThan(-1);
        expect(largo).toBeGreaterThan(corto);
    });

    it('.root reserva env(safe-area-inset-bottom) abajo y no se ensancha dentro de un flex padre', () => {
        const r = rule('.root');
        expect(r).toMatch(/env\(safe-area-inset-bottom/);
        expect(r).toMatch(/width:\s*100%/);
        expect(r).toMatch(/min-width:\s*0/);
    });

    // [P1-PLAN-LOTE-1186] El carrusel escondía dos planes a los lados: en el teléfono es una lista que se elige
    // tocando, con la barra del botón pegada abajo y el fondo seguro (home indicator) dentro de esa barra.
    it('en móvil, lista de planes y barra fija que reserva el fondo seguro', () => {
        expect(css).not.toMatch(/scroll-snap-type/);
        const barra = rule('    .barraElegir');
        expect(barra).toMatch(/position:\s*sticky/);
        expect(barra).toMatch(/bottom:\s*0/);
        expect(barra).toMatch(/env\(safe-area-inset-bottom/);
        expect(css).toMatch(/\.planCardSelected \.planFeatures\s*\{\s*display:\s*flex;/);
    });
});
