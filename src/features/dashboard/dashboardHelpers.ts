/**
 * [Fase 3] Helpers puros e integración de inventario para el Dashboard (TS estricto).
 */
import { formatDate } from '../../i18n';
import { addNotification as addNotificationRaw, getNotifications, setNotificationData } from '../../utils/notifications';
import { safeLocalStorageGet, safeLocalStorageSet } from '../../utils/safeLocalStorage';
import { fetchWithAuth } from '../api/authFetchBridge';

const addNotification = addNotificationRaw as unknown as (payload: {
    id?: string;
    kind?: string;
    title?: string;
    message?: string;
    severity?: string;
    ts?: number;
    data?: unknown;
}) => string | null;

export function formatShortDayIso(iso: string | Date | null | undefined): string {
    if (!iso) return '';
    return String(formatDate(iso, { weekday: 'long', day: 'numeric', month: 'long' }) || '');
}

export function isSupplementEntry(meal: { meal?: string | null } | null | undefined): boolean {
    return Boolean(meal?.meal?.toLowerCase().includes('suplemento'));
}

export interface BackfillNotificationPayload {
    id: string;
    kind?: string;
    title?: string;
    message?: string;
    severity?: string;
    ts?: number;
    data?: unknown;
    [key: string]: unknown;
}

export function reconcileBackfill(
    notif: BackfillNotificationPayload | null | undefined,
    backfillKey: string,
): void {
    if (!notif || !notif.id) return;
    const notifications = getNotifications() as Array<{ id?: string; data?: unknown }>;
    const existing = notifications.find((n) => n.id === notif.id);
    let done: boolean;
    if (existing) {
        done = existing.data ? true : Boolean(setNotificationData(notif.id, notif.data));
    } else if (safeLocalStorageGet(backfillKey, '') !== '1') {
        done = Boolean(
            addNotification({
                id: notif.id,
                kind: notif.kind,
                title: notif.title ?? '',
                message: notif.message ?? '',
                severity: notif.severity,
                ts: notif.ts ?? Date.now(),
                data: notif.data,
            }),
        );
    } else {
        done = true;
    }
    if (done) safeLocalStorageSet(backfillKey, '1');
}

export interface InventoryFetchResult {
    data: unknown[] | null;
    error: unknown;
}

export async function fetchInventoryFromApi(): Promise<InventoryFetchResult> {
    try {
        const response = await fetchWithAuth('/api/inventory');
        if (!response.ok) {
            return { data: null, error: new Error(`HTTP ${response.status}`) };
        }
        const payload = (await response.json()) as { items?: unknown[] } | null;
        return { data: Array.isArray(payload?.items) ? payload.items : null, error: null };
    } catch (err) {
        return { data: null, error: err };
    }
}
