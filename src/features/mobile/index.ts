/**
 * [Fase 4] Fachada pública para UX nativa móvil (haptics y teclado iOS).
 */
export {
    resetHapticCooldownForTests,
    triggerNativeHaptic,
    type HapticOptions,
    type NativeHapticKind,
} from './haptics';

export {
    IOS_KEYBOARD_THRESHOLD_PX,
    blurActiveInputSafely,
    computeKeyboardSnapshot,
    isIosCapacitorWebView,
    readKeyboardSnapshot,
    type KeyboardViewportSnapshot,
} from './iosKeyboard';
