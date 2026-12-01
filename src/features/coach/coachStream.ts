/**
 * [Fase 3] Utilidades puras y tipadas del stream SSE y adjuntos durables del Coach IA.
 */

export interface CoachAttachmentInput {
    id?: string;
    attachment_id?: string;
    url?: string;
    image_url?: string;
    thumbUrl?: string;
    thumb_url?: string;
    thumbDataUrl?: string;
    name?: string;
    description?: string;
    kind?: string;
    meal_name?: string;
    supplement_facts?: unknown;
    food_facts?: unknown;
    content_type?: string;
    file?: { name?: string; type?: string };
    sourceFile?: { name?: string };
}

export interface PendingPhotoAttachment {
    id: string | undefined;
    clientKey: string | undefined;
    url: string;
    thumbUrl: string;
    fullUrl: string;
    name: string | undefined;
    description: string | undefined;
    kind: string | undefined;
    image_url: string | undefined;
    thumb_url: string;
}

export interface PendingPhotoBubble {
    role: 'user';
    content: string;
    isImage: boolean;
    imageUrl: string | null;
    attachments: PendingPhotoAttachment[];
    created_at: string;
}

export interface DurableRetryAttachment {
    id: string | undefined;
    attachment_id: string | undefined;
    url: string | undefined;
    image_url: string | undefined;
    thumb_url: string | undefined;
    description: string | undefined;
    kind: string | undefined;
    meal_name: string | undefined;
    supplement_facts: unknown;
    food_facts: unknown;
    content_type: string | undefined;
    name: string | undefined;
    status: 'ready';
}

export type CoachSseEvent =
    | { type: 'progress'; phase?: string; message?: string; [key: string]: unknown }
    | { type: 'chunk'; text?: string; [key: string]: unknown }
    | { type: 'done'; response?: string; [key: string]: unknown }
    | { type: 'error'; detail?: string; message?: string; [key: string]: unknown }
    | { type: string; [key: string]: unknown };

export function parseCoachSseBuffer(buffer: string): { events: CoachSseEvent[]; remainder: string } {
    if (!buffer) return { events: [], remainder: '' };
    const lines = buffer.split('\n');
    const remainder = lines.pop() ?? '';
    const events: CoachSseEvent[] = [];

    for (const rawLine of lines) {
        const trimmed = rawLine.trim();
        if (!trimmed.startsWith('data: ')) continue;
        const payloadText = trimmed.slice(6).trim();
        if (!payloadText || payloadText === '[DONE]') continue;
        try {
            const parsed: unknown = JSON.parse(payloadText);
            if (parsed && typeof parsed === 'object') {
                events.push(parsed as CoachSseEvent);
            }
        } catch {
            /* línea JSON rota o cortada: se ignora igual que en el lector histórico */
        }
    }

    return { events, remainder };
}

export function buildPendingPhotoBubble(
    texto: string,
    items: readonly CoachAttachmentInput[] | null | undefined,
): PendingPhotoBubble {
    const attachments: PendingPhotoAttachment[] = (items ?? [])
        .map((item): PendingPhotoAttachment | null => {
            const url = [item.image_url, item.url, item.thumbDataUrl].find(
                (u): u is string => typeof u === 'string' && Boolean(u) && !u.startsWith('blob:'),
            );
            if (!url) return null;
            return {
                id: item.attachment_id || item.id,
                clientKey: item.id,
                url,
                thumbUrl: item.thumbUrl || item.thumb_url || item.thumbDataUrl || url,
                fullUrl: item.image_url || url,
                name: item.name || item.file?.name || item.sourceFile?.name,
                description: item.description,
                kind: item.kind,
                image_url: item.image_url,
                thumb_url: item.thumb_url || item.thumbUrl || url,
            };
        })
        .filter((x): x is PendingPhotoAttachment => x !== null);

    return {
        role: 'user',
        content: texto || '',
        isImage: attachments.length > 0,
        imageUrl: attachments[0]?.url || null,
        attachments,
        created_at: new Date().toISOString(),
    };
}

export function buildDurableRetryAttachments(
    items: readonly CoachAttachmentInput[] | null | undefined,
): DurableRetryAttachment[] {
    return (items ?? [])
        .map(
            (item): DurableRetryAttachment => ({
                id: item.attachment_id || item.id,
                attachment_id: item.attachment_id,
                url: item.url || item.image_url,
                image_url: item.image_url,
                thumb_url: item.thumb_url || item.thumbUrl,
                description: item.description,
                kind: item.kind,
                meal_name: item.meal_name || undefined,
                supplement_facts: item.supplement_facts,
                food_facts: item.food_facts,
                content_type: item.content_type || item.file?.type,
                name: item.name || item.file?.name || item.sourceFile?.name,
                status: 'ready',
            }),
        )
        .filter((item) => Boolean(item.url || item.attachment_id));
}
