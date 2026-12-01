// [P1-APPLE-SIGNIN-HIG · 2026-12-01] Regresión: el botón «Sign in with Apple» sobre el fondo oscuro
// del login (--mf-bg: #080C16) usa el estilo blanco oficial de Apple HIG (#FFFFFF / #000000) con
// prominencia equivalente a Google y área táctil mínima de 44px.
import { describe, it, expect } from 'vitest';
import { readFileSync } from 'node:fs';
import { resolve } from 'node:path';

const CSS = readFileSync(resolve(process.cwd(), 'src/pages/Login.css'), 'utf8').replace(/\r/g, '');
const JSX = readFileSync(resolve(process.cwd(), 'src/pages/Login.jsx'), 'utf8').replace(/\r/g, '');

describe('Sign in with Apple button complies with Apple HIG on dark login', () => {
    it('.mf-btn--apple usa estilo blanco (#FFFFFF) con texto negro (#000000) y min-height 44px', () => {
        const match = CSS.match(/\.mf-btn--apple\s*\{([^}]*)\}/);
        expect(match, 'falta regla .mf-btn--apple en Login.css').toBeTruthy();
        const block = match[1];
        expect(block).toMatch(/background:\s*#FFFFFF;/i);
        expect(block).toMatch(/color:\s*#000000;/i);
        expect(block).toContain('min-height: 44px;');
        expect(block).not.toMatch(/background:\s*#000(?:000)?;/i);
    });

    it('AppleIcon usa 20x20 como GoogleIcon y hereda currentColor', () => {
        const match = JSX.match(/function AppleIcon\(\)\s*\{[\s\S]*?\n\}/);
        expect(match, 'falta AppleIcon en Login.jsx').toBeTruthy();
        const fn = match[0];
        expect(fn).toContain('width="20"');
        expect(fn).toContain('height="20"');
        expect(fn).toContain('fill="currentColor"');
    });
});
