// [P1-PLAN-LOTE-1191 · 2026-11-28] Planes no vende por la segunda vía: PayPal vivo en el iPhone o Apple viva en la web
// cobrarían dos veces. El servidor además cancela la renovación de PayPal si una compra real de Apple entra igual.
import { describe, it, expect, vi, beforeEach, afterEach } from 'vitest';
import { cleanup, fireEvent, render, screen, waitFor } from '@testing-library/react';
import { MemoryRouter } from 'react-router-dom';

const estado = vi.hoisted(() => ({ nativo: true, perfil: null, purchase: null }));

vi.mock('react-router-dom', async (orig) => ({ ...(await orig()), useNavigate: () => vi.fn() }));
vi.mock('../config/platform', async (orig) => ({
    ...(await orig()),
    isNativeApp: () => estado.nativo,
    nativePlatform: () => (estado.nativo ? 'ios' : 'web'),
    nativeHidesCommerce: () => estado.nativo,
    nativeIapAvailable: () => estado.nativo,
    canShowUpgrade: () => true,
}));
vi.mock('../context/AssessmentContext', () => ({
    useAssessment: () => ({
        planData: { days: [{ day: 1 }] }, upgradeUserPlan: vi.fn(), userProfile: estado.perfil, isGuest: false,
        session: { user: { id: 'user-1' } }, refreshProfileAndPlan: vi.fn(async () => {}), checkPlanLimit: vi.fn(async () => {}),
    }),
}));
vi.mock('../features/billing/revenuecat', async (orig) => ({
    resultadoDeRestaurar: (await orig()).resultadoDeRestaurar,
    initRevenueCat: vi.fn(async () => true),
    getNativeOfferings: vi.fn(async () => ({
        plus: { monthly: { aPackage: { id: 'p' }, priceString: '$6.99' }, annual: { aPackage: { id: 'pa' }, priceString: '$49.99' } },
        ultra: { monthly: { aPackage: { id: 'u' }, priceString: '$11.99' }, annual: { aPackage: { id: 'ua' }, priceString: '$89.99' } },
    })),
    purchaseNativePlan: (...a) => estado.purchase(...a),
    restoreNativePurchases: vi.fn(),
}));
vi.mock('../components/dashboard/PaymentModal', () => ({ default: () => <div data-testid="paypal-modal" /> }));

import Upgrade from '../pages/Upgrade';

const NOTA_IPHONE = /Ya tienes una suscripción activa con otro método de pago/;
const NOTA_WEB = /Tu suscripción es de Apple/;

describe('lote 1191 · sin cobro doble entre PayPal y Apple', () => {
    beforeEach(() => { estado.purchase = vi.fn(async () => ({ cancelled: false })); });
    afterEach(cleanup);

    it('en el iPhone, con PayPal vivo, no vende y no nombra ni la web ni PayPal', async () => {
        estado.nativo = true;
        estado.perfil = { id: 'user-1', plan_tier: 'basic', subscription_status: 'ACTIVE', subscription_provider: 'paypal', paypal_subscription_id: 'I-1' };
        render(<MemoryRouter><Upgrade /></MemoryRouter>);
        expect(screen.getByText(NOTA_IPHONE)).toBeTruthy();
        expect(screen.queryByText(/PayPal|bioboros\.com/i)).toBeNull();
        const botones = await screen.findAllByRole('button', { name: 'Cámbialo donde lo contrataste' });
        expect(botones.every((b) => b.disabled)).toBe(true);
        botones.forEach((b) => fireEvent.click(b));
        expect(estado.purchase).not.toHaveBeenCalled();
    });

    it('en el iPhone, con Apple, sube de plan como siempre', async () => {
        estado.nativo = true;
        estado.perfil = { id: 'user-1', plan_tier: 'basic', subscription_status: 'ACTIVE', subscription_provider: 'apple' };
        render(<MemoryRouter><Upgrade /></MemoryRouter>);
        expect(screen.queryByText(NOTA_IPHONE)).toBeNull();
        const plus = await screen.findByRole('button', { name: 'Cambiar a Plus' });
        await waitFor(() => expect(plus.disabled).toBe(false));
        fireEvent.click(plus);
        await waitFor(() => expect(estado.purchase).toHaveBeenCalledTimes(1));
    });

    it('en la web, con Apple viva, no abre PayPal y dice que se cambia en el iPhone', async () => {
        estado.nativo = false;
        estado.perfil = { id: 'user-1', plan_tier: 'plus', subscription_status: 'ACTIVE', subscription_provider: 'apple' };
        render(<MemoryRouter><Upgrade /></MemoryRouter>);
        expect(screen.getByText(NOTA_WEB)).toBeTruthy();
        const botones = screen.getAllByRole('button', { name: 'Cámbialo donde lo contrataste' });
        botones.forEach((b) => { expect(b.disabled).toBe(true); fireEvent.click(b); });
        expect(screen.queryByTestId('paypal-modal')).toBeNull();
    });

    it('una suscripción ya cancelada o gratis no bloquea nada', () => {
        estado.nativo = true;
        estado.perfil = { id: 'user-1', plan_tier: 'basic', subscription_status: 'CANCELLED', subscription_provider: 'paypal' };
        render(<MemoryRouter><Upgrade /></MemoryRouter>);
        expect(screen.queryByText(NOTA_IPHONE)).toBeNull();
        cleanup();
        estado.perfil = { id: 'user-1', plan_tier: 'gratis' };
        render(<MemoryRouter><Upgrade /></MemoryRouter>);
        expect(screen.queryByText(NOTA_IPHONE)).toBeNull();
    });
});
