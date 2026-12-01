// [P1-PLAN-LOTE-1213 · 2026-11-28] Los derivados se entienden: cada cifra dice qué es, tiene una referencia y un
// «qué hacer»; lo técnico baja a un solo «Cómo se calcula». Antes: «0.2 mg · 3.5 mg» sin decir cuál era el hierro hemo,
// un PRAL en mEq sin escala, y el dato parcial en amarillo como si fuera un error.
import { describe, it, expect, afterEach } from 'vitest';
import { render, screen, cleanup } from '@testing-library/react';
import DerivadosNutricion from '../components/dashboard/DerivadosNutricion';

afterEach(cleanup);

// el caso de la captura del dueño (diario de un día)
const DIA = {
    hierro: { hemo_mg: 0.2, no_hemo_mg: 3.5, hemo_pct: 4, status: 'complete', known: 4, total: 4 },
    proteina: { puntuacion: 0.51, limitante: 'lisina', proteina_con_datos_pct: 25 },
    pral: { meq: 16.8, status: 'complete', known: 4, total: 4 },
    omega: { ratio: 9.1, n6_g: 1.2, n3_g: 0.13, status: 'partial', known: 3, total: 4 },
};

describe('derivados legibles', () => {
    it('el hierro nombra sus dos cifras y da el consejo de la vitamina C', () => {
        render(<DerivadosNutricion derivados={DIA} />);
        expect(screen.getByText('De carnes, aves y pescados')).toBeInTheDocument();
        expect(screen.getByText('De vegetales y otros')).toBeInTheDocument();
        expect(screen.getByText('4% es del tipo que mejor se absorbe')).toBeInTheDocument();
        expect(screen.getByText(/vitamina C \(cítricos, ají, tomate\)/)).toBeInTheDocument();
    });

    it('la proteína dice si es completa, qué le falta y cómo subirla', () => {
        render(<DerivadosNutricion derivados={DIA} />);
        expect(screen.getByText('Incompleta')).toBeInTheDocument();
        expect(screen.getByText('Aminoácido limitante: Lisina')).toBeInTheDocument();
        expect(screen.getByText('Las legumbres, el huevo y los lácteos aportan lisina.')).toBeInTheDocument();
        expect(screen.getByText('Calculada con el 25% de tu proteína')).toBeInTheDocument();
    });

    it('el PRAL y el omega tienen escala, referencia y qué hacer', () => {
        render(<DerivadosNutricion derivados={DIA} />);
        expect(screen.getByText('Tiende a ácida')).toBeInTheDocument();
        expect(screen.getByText('Más frutas y verduras la bajan.')).toBeInTheDocument();
        expect(screen.getByText('Mucho omega-6')).toBeInTheDocument();
        expect(screen.getByText('Zona orientativa: hasta 4 : 1')).toBeInTheDocument();
        expect(screen.getByText('Sardina, salmón, linaza y chía suben el omega-3.')).toBeInTheDocument();
        expect(screen.getByText('Con 3 de 4 ingredientes')).toBeInTheDocument();
    });

    it('en la zona orientativa no hay consejo ni alarma', () => {
        render(<DerivadosNutricion derivados={{ omega: { ratio: 3.2, n6_g: 1, n3_g: 0.31 } }} />);
        expect(screen.getByText('En la zona orientativa')).toBeInTheDocument();
        expect(screen.queryByText('Sardina, salmón, linaza y chía suben el omega-3.')).toBeNull();
    });

    it('las fórmulas y citas viven en un único «Cómo se calcula»', () => {
        const { container } = render(<DerivadosNutricion derivados={DIA} />);
        expect(container.querySelectorAll('details')).toHaveLength(1);
        expect(screen.getByText('Cómo se calcula')).toBeInTheDocument();
        expect(container.querySelector('details').textContent).toMatch(/Remer y Manz/);
        expect(screen.getByRole('region', { name: 'Calidad de la dieta' })).toBeInTheDocument();
    });
});
