// [P1-PLAN-LOTE-1252 · 2026-12-05] Tarjeta «Tu semana» sin piezas cutres: escudos agotados en palabras, sin «×1»,
// el día salvado lleva el escudo dentro del anillo y el pliegue de logros ocupa el ancho entero en PC.
import { describe, it, expect } from 'vitest';
import { render, screen } from '@testing-library/react';
import { readFileSync } from 'node:fs';
import { resolve } from 'node:path';
import LlamaDeRacha from '../components/dashboard/LlamaDeRacha';

const leer = (f) => readFileSync(resolve(process.cwd(), 'src/components/dashboard', f), 'utf8');

describe('P1-PLAN-LOTE-1252 · racha y escudos legibles', () => {
    it('sin escudos dice «Sin escudos» y no pinta «×1» ni «0/2»', () => {
        const { container } = render(<LlamaDeRacha racha={0} tramo={{ clave: 'ninguno', mult: 1 }} escudos={0} escudosMax={2} />);
        expect(screen.getByText('Sin escudos')).toBeInTheDocument();
        expect(container.textContent).not.toContain('×1');
        expect(container.textContent).not.toContain('0/2');
    });

    it('con escudos y multiplicador, enseña los dos', () => {
        const { container } = render(<LlamaDeRacha racha={9} tramo={{ clave: 'encendida', mult: 1.3 }} escudos={1} escudosMax={2} />);
        expect(container.textContent).toContain('×1.3');
        expect(container.textContent).toContain('1/2');
        expect(screen.queryByText('Sin escudos')).toBeNull();
    });

    it('el día salvado lleva el escudo dentro del anillo (sin el escudito suelto debajo)', () => {
        const jsx = leer('SemanaEnProgreso.jsx');
        const css = leer('SemanaEnProgreso.module.css');
        expect(jsx).toContain("{salvado && <Shield size={15}");
        expect(jsx).not.toContain('styles.escudoDia');
        expect(css).toMatch(/\.diaEscudo \.pista \{[^}]*stroke-dasharray: none/);
    });

    it('en PC el pliegue «Cómo sumar puntos hoy» ocupa las dos columnas', () => {
        const css = leer('PuntosDeHoy.module.css');
        const pc = css.slice(css.indexOf('@media (min-width: 769px)'));
        expect(pc).toMatch(/\.logrosTituloWrap \{\s*grid-column: 1 \/ -1;/);
    });
});
