// [P1-PLAN-LOTE-1209 · 2026-11-28] Base de alimentos, F4: derivados y panel por condición.
// La aritmética de la app (`resumirDerivados`) debe dar lo mismo que la del servidor (`nutrient_derivatives`): el caso
// compartido `fixtures/derivados_f4.json` lo generó el backend y lo vigila también test_p1_plan_lote_1209_base_alimentos_f4.py.
import { describe, it, expect, afterEach } from 'vitest';
import { render, screen, cleanup } from '@testing-library/react';
import caso from './fixtures/derivados_f4.json';
import MicrosList from '../components/dashboard/MicrosList';
import DerivadosNutricion from '../components/dashboard/DerivadosNutricion';
import { resumirDerivados, resumirMicros, recordarCondiciones, filasMicros } from '../components/dashboard/microsShared';

const ANEMIA = { id: 'anemia', label: 'Anemia', claves: ['iron_mg', 'vit_c_mg', 'b12_mcg', 'folate_mcg'], derivados: ['hierro'], proteina: false,
    motivo: 'Lo ves primero porque en tu perfil indicaste: {condicion}. Es una guía, no un diagnóstico: tus metas las define tu profesional de salud.' };

afterEach(() => { recordarCondiciones([]); cleanup(); });

describe('F4 · derivados', () => {
    it('la app y el servidor calculan lo mismo', () => {
        expect(resumirDerivados(caso.meals)).toEqual(caso.esperado);
        // y el resumen del día lo lleva en la cobertura, como el del servidor
        expect(resumirMicros(caso.meals).coverage.derivados).toEqual(caso.esperado);
    });

    it('sin insumos no hay derivados (fotos o comidas de antes del lote)', () => {
        expect(resumirDerivados([{ micros: null }, { micros: { values: {} } }])).toBeNull();
        expect(resumirMicros([{ micros: null }]).coverage.derivados).toBeUndefined();
    });

    it('pinta las tarjetas como estimación, con la cobertura y sin diagnóstico', () => {
        render(<DerivadosNutricion derivados={caso.esperado} />);
        for (const titulo of ['Hierro hemo y no hemo', 'Calidad de la proteína', 'Carga ácida (PRAL)', 'Omega-6 : omega-3']) {
            // [P1-PLAN-LOTE-1213] el título sale en la tarjeta y en «Cómo se calcula»
            expect(screen.getAllByText(titulo).length).toBeGreaterThan(0);
        }
        expect(screen.getByText('Estimado')).toBeInTheDocument();
        expect(screen.getByText('Cubre todos los aminoácidos esenciales')).toBeInTheDocument();
        expect(screen.getByText('Tiende a ácida')).toBeInTheDocument();
        expect(screen.getByText('Estimaciones a partir de la composición de los alimentos. No son un diagnóstico.')).toBeInTheDocument();
        // la colina solo sale si una condición la pide (embarazo o lactancia)
        expect(screen.queryByText('Colina')).toBeNull();
    });

    it('nombra el aminoácido limitante', () => {
        const d = { ...caso.esperado, proteina: { ...caso.esperado.proteina, puntuacion: 0.91, limitante: 'azufrados' } };
        render(<DerivadosNutricion derivados={d} />);
        expect(screen.getByText('Aminoácido limitante: Metionina + cistina')).toBeInTheDocument();
    });
});

describe('F4 · panel por condición', () => {
    it('lo que importa para la condición sale primero, y el resto conserva su orden', () => {
        const antes = filasMicros((s) => s).map((f) => f.key);
        recordarCondiciones([ANEMIA]);
        const despues = filasMicros((s) => s).map((f) => f.key);
        expect(despues.slice(0, 4)).toEqual(['iron_mg', 'vit_c_mg', 'b12_mcg', 'folate_mcg']);
        expect(despues.slice(4)).toEqual(antes.filter((k) => !ANEMIA.claves.includes(k)));
        recordarCondiciones([]);
        expect(filasMicros((s) => s).map((f) => f.key)).toEqual(antes);
    });

    it('«Para ti» dice la condición y que no es un diagnóstico', () => {
        recordarCondiciones([ANEMIA]);
        render(<MicrosList micros={{ iron_mg: 9 }} coverage={{ total: 1, con_datos: 1, derivados: caso.esperado }} metas={null} showNotes={false} />);
        expect(screen.getByText('Para ti')).toBeInTheDocument();
        expect(screen.getByText(/Lo ves primero porque en tu perfil indicaste: Anemia\. Es una guía, no un diagnóstico/)).toBeInTheDocument();
        expect(screen.getByText(/Hierro · Vitamina C · Vitamina B12 · Folato \(B9\) · Hierro hemo y no hemo/)).toBeInTheDocument();
        // los derivados del día viajan en la cobertura y se pintan bajo la lista
        expect(screen.getAllByText('Calidad de la proteína').length).toBeGreaterThan(0);
    });

    it('ignora lo malformado del servidor', () => {
        expect(recordarCondiciones([{ id: 1 }, null, { id: 'x', label: 'X', claves: 'no' }])).toEqual([]);
    });
});
