/**
 * [Fase 3] Detección liviana de capacidad de voz local para el botón del compositor.
 *
 * No importa `dictado.js`, `vozNativa.js` ni `vozDelCoach.js`, evitando arrastrar el motor
 * completo de voz al chunk inicial de `AgentPage` hasta que se monte `VoiceCoachBridge`.
 */
export function isLocalVoiceCapable(esNativa: boolean): boolean {
    if (typeof window === 'undefined' || typeof navigator === 'undefined') return false;

    const win = window as Window & {
        SpeechRecognition?: unknown;
        webkitSpeechRecognition?: unknown;
        speechSynthesis?: unknown;
        SpeechSynthesisUtterance?: unknown;
        Capacitor?: { isPluginAvailable?: (name: string) => boolean };
    };

    const nativeSttPlugin = Boolean(win.Capacitor?.isPluginAvailable?.('SpeechRecognition'));
    const nativeTtsPlugin = Boolean(win.Capacitor?.isPluginAvailable?.('TextToSpeech'));
    const hasWebStt = Boolean(win.SpeechRecognition || win.webkitSpeechRecognition);
    const hasWebTts = Boolean(win.speechSynthesis && win.SpeechSynthesisUtterance);

    if (esNativa) {
        const uaHasMic = (navigator.userAgent || '').includes('BioborosNative/mic');
        const hasSpeech = hasWebStt || nativeSttPlugin;
        return (uaHasMic || nativeSttPlugin) && hasSpeech && (hasWebTts || nativeTtsPlugin);
    }

    try {
        const doc = document as Document & {
            permissionsPolicy?: { allowsFeature?: (f: string) => boolean };
            featurePolicy?: { allowsFeature?: (f: string) => boolean };
        };
        const policy = doc.permissionsPolicy || doc.featurePolicy;
        if (policy && typeof policy.allowsFeature === 'function' && policy.allowsFeature('microphone') === false) {
            return false;
        }
    } catch {
        /* sin API de políticas: asumimos permitido */
    }

    return hasWebStt && hasWebTts;
}
