// [P1-PLAN-LOTE-1192 · 2026-11-28] El plan a la vista: tarjeta arriba en Configuración (directo a Planes), fila con
// «Mejorar» en el menú «Más» del teléfono y «Plan X» + «Mejorar» en la barra lateral de PC sin abrir el menú.
import { describe, it, expect, vi, afterEach } from 'vitest';
import { cleanup, fireEvent, render, screen } from '@testing-library/react';
import { readFileSync } from 'node:fs';
import { resolve } from 'node:path';

const estado = vi.hoisted(() => ({ perfil: { plan_tier: 'gratis' }, invitado: false, puede: true }));
vi.mock('../context/AssessmentContext', () => ({ useAssessment: () => ({ userProfile: estado.perfil, isGuest: estado.invitado }) }));
vi.mock('../config/platform', async (orig) => ({ ...(await orig()), canShowUpgrade: () => estado.puede }));

import TarjetaDePlan from '../components/dashboard/TarjetaDePlan';

const leer = (rel) => readFileSync(resolve(process.cwd(), rel), 'utf8');

describe('lote 1192 · el plan a la vista', () => {
    afterEach(() => { cleanup(); estado.perfil = { plan_tier: 'gratis' }; estado.invitado = false; estado.puede = true; });

    it('la tarjeta invita a mejorar y lleva directo a Planes', () => {
        const ir = vi.fn();
        render(<TarjetaDePlan onIr={ir} />);
        expect(screen.getByRole('heading', { name: 'Obtén más de Bioboros' })).toBeTruthy();
        fireEvent.click(screen.getByRole('button', { name: /Mejorar plan/ }));
        expect(ir).toHaveBeenCalledTimes(1);
    });

    it('con el plan más alto dice cuál tiene y ofrece «Ver planes»', () => {
        estado.perfil = { plan_tier: 'ultra' };
        render(<TarjetaDePlan onIr={() => {}} />);
        expect(screen.getByRole('heading', { name: 'Tu plan: Max' })).toBeTruthy();
        expect(screen.getByRole('button', { name: /Ver planes/ })).toBeTruthy();
    });

    it('donde no se puede comprar, la tarjeta no existe y la fila solo dice el plan', () => {
        estado.puede = false;
        const { container } = render(<TarjetaDePlan onIr={() => {}} />);
        expect(container.innerHTML).toBe('');
        cleanup();
        estado.perfil = { plan_tier: 'plus' };
        render(<TarjetaDePlan variante="fila" onIr={() => {}} />);
        expect(screen.getByText('Plus')).toBeTruthy();
        expect(screen.queryByRole('button')).toBeNull();
    });

    it('la fila del menú «Más» lleva «Mejorar»; un invitado no ve nada', () => {
        const ir = vi.fn();
        render(<TarjetaDePlan variante="fila" onIr={ir} />);
        fireEvent.click(screen.getByRole('button', { name: 'Mejorar' }));
        expect(ir).toHaveBeenCalled();
        cleanup();
        estado.invitado = true;
        const { container } = render(<TarjetaDePlan variante="fila" onIr={() => {}} />);
        expect(container.innerHTML).toBe('');
    });

    it('la barra de PC dice el plan sin abrir el menú y Configuración lo pone arriba', () => {
        const layout = leer('src/components/dashboard/DashboardLayout.jsx');
        expect(layout).toContain("t('Plan {plan}', { plan: planLabel })");
        expect(layout).toContain('subLabel={accountPlanLine}');
        expect(layout).toContain("const mostrarMejorar = !isGuest && canShowUpgrade() && !isUltraTier && !isAdminTier;");
        expect(layout).toContain('<TarjetaDePlan variante="fila"');
        // [1196] «Mejorar» DENTRO de la fila de cuenta (hermana del botón), y sin flecha mientras se ve
        const fila = layout.indexOf('<div className={styles.accountTrigger}>');
        expect(layout.indexOf('className={styles.mejorarPill}')).toBeGreaterThan(fila);
        expect(layout).toContain("className={mostrarMejorar ? styles.accountConMejorar : ''}");
        expect(layout).not.toContain('mejorarFila');
        const ajustes = leer('src/pages/Settings.jsx');
        expect(ajustes).toContain("<TarjetaDePlan soloMovil onIr={() => navigate('/dashboard/upgrade')} />");   // [1196] en PC no
        const general = ajustes.indexOf("{ id: 'profile', label: t('General')");
        const suscripcion = ajustes.indexOf("{ id: 'subscription', label: t('Suscripción')");
        const alergias = ajustes.indexOf("{ id: 'health', label: t('Alergias y dieta')");
        expect(general).toBeLessThan(suscripcion);
        expect(suscripcion).toBeLessThan(alergias);
    });
});
