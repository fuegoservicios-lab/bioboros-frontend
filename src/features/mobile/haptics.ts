/**
 * [Fase 4] Motor unificado de respuesta háptica nativa (Capacitor) y web fallback,
 * con deduplicación por cooldown para evitar ráfagas táctiles al pulsar rápido.
 */
import { isNativeApp } from '../../config/platform';

export type NativeHapticKind =
    | 'light'
    | 'medium'
    | 'heavy'
    | 'selection'
    | 'success'
    | 'warning'
    | 'error';

export interface HapticOptions {
    readonly cooldownMs?: number;
    readonly respectReducedMotion?: boolean;
}

const DEFAULT_COOLDOWN_MS = 35;
let lastHapticTimestamp = 0;

function prefersReducedMotion(): boolean {
    if (typeof window === 'undefined' || typeof window.matchMedia !== 'function') {
        return false;
    }
    return Boolean(window.matchMedia('(prefers-reduced-motion: reduce)').matches);
}

async function triggerCapacitorHaptic(kind: NativeHapticKind): Promise<void> {
    const { Haptics, ImpactStyle, NotificationType } = await import('@capacitor/haptics');
    if (kind === 'selection') {
        await Haptics.selectionChanged();
        return;
    }
    if (kind === 'success' || kind === 'warning' || kind === 'error') {
        const type =
            kind === 'success'
                ? NotificationType.Success
                : kind === 'warning'
                    ? NotificationType.Warning
                    : NotificationType.Error;
        await Haptics.notification({ type });
        return;
    }
    const style =
        kind === 'heavy'
            ? ImpactStyle.Heavy
            : kind === 'medium'
                ? ImpactStyle.Medium
                : ImpactStyle.Light;
    await Haptics.impact({ style });
}

function triggerWebVibrate(kind: NativeHapticKind): boolean {
    if (typeof navigator === 'undefined' || typeof navigator.vibrate !== 'function') {
        return false;
    }
    switch (kind) {
        case 'selection':
            return navigator.vibrate(10);
        case 'medium':
            return navigator.vibrate(35);
        case 'heavy':
            return navigator.vibrate(50);
        case 'success':
            return navigator.vibrate([15, 30, 15]);
        case 'warning':
            return navigator.vibrate([25, 30, 25]);
        case 'error':
            return navigator.vibrate([35, 30, 35]);
        case 'light':
        default:
            return navigator.vibrate(18);
    }
}

/** Reinicia el estado interno de cooldown para pruebas unitarias deterministas. */
export function resetHapticCooldownForTests(): void {
    lastHapticTimestamp = 0;
}

/**
 * Dispara feedback háptico nativo en Capacitor o vibración ligera en web.
 * Devuelve `true` si se emitió el estímulo, o `false` si fue suprimido/no soportado.
 */
export function triggerNativeHaptic(
    kind: NativeHapticKind = 'light',
    opts: HapticOptions = {},
): boolean {
    const cooldownMs = opts.cooldownMs ?? DEFAULT_COOLDOWN_MS;
    if (opts.respectReducedMotion && prefersReducedMotion()) {
        return false;
    }

    const now = Date.now();
    if (cooldownMs > 0 && lastHapticTimestamp > 0 && now - lastHapticTimestamp < cooldownMs) {
        return false;
    }

    if (isNativeApp()) {
        lastHapticTimestamp = now;
        void triggerCapacitorHaptic(kind).catch(() => {});
        return true;
    }

    const vibrated = triggerWebVibrate(kind);
    if (vibrated) {
        lastHapticTimestamp = now;
    }
    return vibrated;
}
