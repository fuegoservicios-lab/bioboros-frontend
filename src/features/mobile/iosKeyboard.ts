/**
 * [Fase 4] Fachada pura de métricas de teclado virtual e iOS Capacitor WebView,
 * alineada con `KB_UMBRAL_PX = 120` de `utils/keyboardViewport.js`.
 */

export const IOS_KEYBOARD_THRESHOLD_PX = 120;

export interface KeyboardViewportSnapshot {
    readonly keyboardHeightPx: number;
    readonly isOpen: boolean;
    readonly isIosWebView: boolean;
    readonly offsetTopPx: number;
}

interface CapacitorWindowLike extends Window {
    Capacitor?: {
        getPlatform?: () => string;
    };
}

/** Detecta si la app corre dentro de un WebView iOS (Capacitor o iPadOS touch). */
export function isIosCapacitorWebView(): boolean {
    if (typeof window === 'undefined' || typeof navigator === 'undefined') {
        return false;
    }
    const win = window as CapacitorWindowLike;
    const capPlatform = win.Capacitor?.getPlatform?.();
    if (capPlatform === 'ios') return true;
    if (capPlatform === 'android') return false;

    const ua = navigator.userAgent || '';
    return /iPhone|iPad|iPod/i.test(ua) || (navigator.platform === 'MacIntel' && navigator.maxTouchPoints > 1);
}

/**
 * Calcula la altura real del teclado (`innerHeight - visualHeight`) independiente del paneo (`offsetTop`),
 * evitando falsos cierres cuando Safari/WebView desplaza el visualViewport hacia arriba.
 */
export function computeKeyboardSnapshot(
    innerHeight: number,
    visualHeight: number,
    offsetTop = 0,
    thresholdPx = IOS_KEYBOARD_THRESHOLD_PX,
): KeyboardViewportSnapshot {
    const safeInner = Number.isFinite(innerHeight) ? innerHeight : 0;
    const safeVisual = Number.isFinite(visualHeight) && visualHeight > 0 ? visualHeight : safeInner;
    const keyboardHeightPx = Math.max(0, Math.round(safeInner - safeVisual));
    const offsetTopPx = Math.max(0, Math.round(Number.isFinite(offsetTop) ? offsetTop : 0));

    return {
        keyboardHeightPx,
        isOpen: keyboardHeightPx >= thresholdPx,
        isIosWebView: isIosCapacitorWebView(),
        offsetTopPx,
    };
}

/** Lee de forma segura el estado actual del teclado virtual en cliente o SSR. */
export function readKeyboardSnapshot(
    thresholdPx = IOS_KEYBOARD_THRESHOLD_PX,
): KeyboardViewportSnapshot {
    if (typeof window === 'undefined') {
        return {
            keyboardHeightPx: 0,
            isOpen: false,
            isIosWebView: false,
            offsetTopPx: 0,
        };
    }
    const vv = window.visualViewport;
    const innerHeight = window.innerHeight || 0;
    const visualHeight = vv?.height ?? innerHeight;
    const offsetTop = vv?.offsetTop ?? 0;
    return computeKeyboardSnapshot(innerHeight, visualHeight, offsetTop, thresholdPx);
}

/** Desenfoca de forma segura el control editable activo al cerrar hojas o cambiar pestaña. */
export function blurActiveInputSafely(): boolean {
    if (typeof document === 'undefined') return false;
    const active = document.activeElement;
    if (!(active instanceof HTMLElement)) return false;

    const tag = active.tagName;
    const isEditable =
        tag === 'INPUT' ||
        tag === 'TEXTAREA' ||
        tag === 'SELECT' ||
        active.isContentEditable;
    if (!isEditable) return false;

    active.blur();
    return true;
}
