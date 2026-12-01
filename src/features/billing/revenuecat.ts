import type { PurchasesPackage } from '@revenuecat/purchases-capacitor';
import { nativeIapAvailable } from '../../config/platform';
import { postTypedJson } from '../api/typedFetch';

export type PlanTierPaid = 'basic' | 'plus' | 'ultra';
export type BillingPeriodKey = 'monthly' | 'annual';

export interface NativeOfferingPackage {
    aPackage: PurchasesPackage;
    productId: string;
    priceString: string;
    price: number | null;
    currencyCode: string;
}

export type NativeOfferingsByTier = Partial<
    Record<PlanTierPaid, Partial<Record<BillingPeriodKey, NativeOfferingPackage>>>
>;

export interface AppleSyncResponse {
    active?: boolean;
    plan_tier?: string | null;
    provider?: string | null;
    [key: string]: unknown;
}

export interface RestoreBeforeSnapshot {
    tier?: string | null;
    provider?: string | null;
}

export type RestoreResultKind = 'restaurada' | 'ya_activa' | 'ninguna';

export type NativePurchaseOutcome =
    | { cancelled: true }
    | { cancelled: false; sync: AppleSyncResponse };

export const APPLE_PACKAGE_IDS: Record<string, string> = {
    basic_monthly: 'com.bioboros.basic.monthly',
    basic_annual: 'com.bioboros.basic.annual',
    plus_monthly: 'com.bioboros.plus.monthly',
    plus_annual: 'com.bioboros.plus.annual',
    ultra_monthly: 'com.bioboros.ultra.monthly',
    ultra_annual: 'com.bioboros.ultra.annual',
};

interface TierSlot {
    tier: PlanTierPaid;
    period: BillingPeriodKey;
}

const PRODUCT_TO_SLOT: Record<string, TierSlot> = {
    'com.bioboros.basic.monthly': { tier: 'basic', period: 'monthly' },
    'com.bioboros.basic.annual': { tier: 'basic', period: 'annual' },
    'com.bioboros.plus.monthly': { tier: 'plus', period: 'monthly' },
    'com.bioboros.plus.annual': { tier: 'plus', period: 'annual' },
    'com.bioboros.ultra.monthly': { tier: 'ultra', period: 'monthly' },
    'com.bioboros.ultra.annual': { tier: 'ultra', period: 'annual' },
};

const PACKAGE_ID_TO_SLOT: Record<string, TierSlot> = {
    basic_monthly: { tier: 'basic', period: 'monthly' },
    basic_annual: { tier: 'basic', period: 'annual' },
    plus_monthly: { tier: 'plus', period: 'monthly' },
    plus_annual: { tier: 'plus', period: 'annual' },
    ultra_monthly: { tier: 'ultra', period: 'monthly' },
    ultra_annual: { tier: 'ultra', period: 'annual' },
};

let _configured = false;
let _configuredUserId: string | null = null;

async function _loadPurchases() {
    const mod = await import('@revenuecat/purchases-capacitor');
    // Devolver envuelto para que Promise no invoque `.then` sobre el Proxy de Capacitor.
    return { Purchases: mod.Purchases };
}

export async function initRevenueCat(userId: string | number | null | undefined): Promise<boolean> {
    if (!nativeIapAvailable() || !userId) return false;
    const apiKey = String(import.meta.env.VITE_REVENUECAT_IOS_KEY ?? '').trim();
    if (!apiKey) return false;

    const { Purchases } = await _loadPurchases();
    const normalizedId = String(userId);
    if (!_configured) {
        await Purchases.configure({ apiKey, appUserID: normalizedId });
        _configured = true;
        _configuredUserId = normalizedId;
        return true;
    }
    if (_configuredUserId !== normalizedId) {
        await Purchases.logIn({ appUserID: normalizedId });
        _configuredUserId = normalizedId;
    }
    return true;
}

export async function logoutRevenueCat(): Promise<void> {
    if (!_configured || !nativeIapAvailable()) return;
    try {
        const { Purchases } = await _loadPurchases();
        await Purchases.logOut();
    } finally {
        _configuredUserId = null;
    }
}

export async function getNativeOfferings(): Promise<NativeOfferingsByTier> {
    if (!nativeIapAvailable()) return {};
    const { Purchases } = await _loadPurchases();
    const offerings = await Purchases.getOfferings();
    const pkgs = offerings?.current?.availablePackages || [];
    const mapped: NativeOfferingsByTier = {};

    for (const pkg of pkgs) {
        const productId = pkg?.product?.identifier || '';
        const pkgId = pkg?.identifier || '';
        const slot = PRODUCT_TO_SLOT[productId] || PACKAGE_ID_TO_SLOT[pkgId];
        if (!slot) continue;
        let tierMap = mapped[slot.tier];
        if (!tierMap) {
            tierMap = {};
            mapped[slot.tier] = tierMap;
        }
        tierMap[slot.period] = {
            aPackage: pkg,
            productId: productId || APPLE_PACKAGE_IDS[pkgId] || '',
            priceString: pkg?.product?.priceString || '',
            price: pkg?.product?.price ?? null,
            currencyCode: pkg?.product?.currencyCode || 'USD',
        };
    }
    return mapped;
}

export async function syncAppleSubscription(): Promise<AppleSyncResponse> {
    return postTypedJson<'/api/subscription/apple/sync', AppleSyncResponse>(
        '/api/subscription/apple/sync',
        {
            body: {},
            fallbackError: 'Apple subscription sync failed',
        },
    );
}

function _isUserCancelledError(err: unknown): boolean {
    if (!err || typeof err !== 'object') return false;
    const record = err as { userCancelled?: unknown; code?: unknown };
    if (record.userCancelled === true) return true;
    const code = String(record.code || '').toUpperCase();
    return code === '1' || code === 'PURCHASE_CANCELLED_ERROR' || code === 'USER_CANCELLED';
}

export async function purchaseNativePlan(pkgInfo?: Partial<NativeOfferingPackage> | null): Promise<NativePurchaseOutcome> {
    if (!pkgInfo?.aPackage) {
        throw new Error('Package unavailable');
    }
    const { Purchases } = await _loadPurchases();
    try {
        await Purchases.purchasePackage({ aPackage: pkgInfo.aPackage });
    } catch (err) {
        if (_isUserCancelledError(err)) {
            return { cancelled: true };
        }
        throw err;
    }
    const sync = await syncAppleSubscription();
    return { cancelled: false, sync };
}

/**
 * [P1-PLAN-LOTE-1187 · 2026-11-27] Qué pasó al pulsar «Restaurar compras», comparando con el perfil de ANTES.
 * «Se restauró» solo si de verdad cambió algo: decirlo con la suscripción ya activa es mentir (lo vio el dueño).
 *   'restaurada' → Apple tiene una suscripción que la cuenta no reflejaba (otro plan u otro proveedor);
 *   'ya_activa'  → ya estaba activa con ese plan: no había nada que restaurar;
 *   'ninguna'    → Apple no tiene ninguna activa en ese Apple ID.
 */
export function resultadoDeRestaurar(
    antes?: RestoreBeforeSnapshot | null,
    sync?: AppleSyncResponse | null,
): RestoreResultKind {
    if (!sync?.active) return 'ninguna';
    const mismoPlan = String(antes?.tier || '') === String(sync.plan_tier || '');
    return antes?.provider === 'apple' && mismoPlan ? 'ya_activa' : 'restaurada';
}

export async function restoreNativePurchases(): Promise<AppleSyncResponse> {
    const { Purchases } = await _loadPurchases();
    await Purchases.restorePurchases();
    return syncAppleSubscription();
}

export function syncRevenueCatSession(userId: string | number | null | undefined): void {
    if (!userId || !nativeIapAvailable()) return;
    initRevenueCat(userId).catch(() => {});
}

export async function safeLogoutRevenueCat(): Promise<void> {
    if (!nativeIapAvailable()) return;
    try {
        await logoutRevenueCat();
    } catch { /* no bloquea el logout */ }
}
