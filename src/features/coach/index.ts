/**
 * [Fase 3] Fachada modular del dominio Coach IA.
 */
export {
    useChatImageSrc,
    precargarImagenesDelChat,
    claveDeImagen,
    esRutaDelBackend,
} from './chatImageBridge';

export { default as LazyMarkdown } from '../../components/common/LazyMarkdown';

export { isLocalVoiceCapable } from './voiceAvailability';
export {
    parseCoachSseBuffer,
    buildPendingPhotoBubble,
    buildDurableRetryAttachments,
    type CoachAttachmentInput,
    type CoachSseEvent,
    type DurableRetryAttachment,
    type PendingPhotoAttachment,
    type PendingPhotoBubble,
} from './coachStream';
export type { VoiceBridgeUiState, VoiceCoachBridgeProps, VoiceCoachHandle } from './VoiceCoachBridge';
