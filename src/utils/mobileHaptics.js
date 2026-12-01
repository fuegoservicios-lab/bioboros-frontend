import { triggerNativeHaptic } from '../features/mobile';

export function triggerMobileHaptic(kind = 'light') {
    return triggerNativeHaptic(kind);
}
