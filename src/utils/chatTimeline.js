// [P2-CHAT-TIMELINE · 2026-09-03] Fecha y hora en el hilo del coach. Antes ningún mensaje llevaba
// marca de tiempo ni había separadores de día: en una charla de semanas no sabías cuándo dijiste
// algo. Funciones puras (reciben `t` y `formatDate`) para que el separador se calcule igual en el
// render simple y en el virtualizado, y se pueda probar sin React.

/** Fecha del mensaje: `created_at` (ISO del backend o del cliente) o `welcomeAt` (ms) del saludo. */
export function messageDate(msg) {
    const raw = msg?.created_at ?? msg?.welcomeAt ?? null;
    if (raw === null || raw === undefined || raw === '') return null;
    const d = raw instanceof Date ? raw : new Date(raw);
    return Number.isNaN(d.getTime()) ? null : d;
}

function dayKey(d) {
    return `${d.getFullYear()}-${d.getMonth()}-${d.getDate()}`;
}

/** [P1-PLAN-LOTE-1197] Hueco a partir del cual el hilo marca la hora aunque sea el mismo día. */
export const HUECO_CON_HORA_MIN = 60;

/**
 * Etiqueta del separador que va ENCIMA de `msg`, o `null` si no toca.
 * - Cambio de día: «Hoy · 3:36 a. m.» / «Ayer · 7:00 p. m.» / «lunes, 24 de agosto · 9:00 a. m.» / «24 de agosto de
 *   2025 · …».
 * - [P1-PLAN-LOTE-1197 · 2026-11-28] Mismo día pero `HUECO_CON_HORA_MIN` o más desde el anterior: solo la hora
 *   («7:00 p. m.»). El dueño abrió el chat a las 3:34 y leyó como recién escrita una sugerencia de cena de las 7 p. m.:
 *   sin marcas, mensajes con horas de diferencia se ven pegados.
 * - Mensajes seguidos, y el primero del hilo: nada (el dueño, 2026-09-03: «ya dice Hoy en el historial, ¿para qué más?»).
 */
export function daySeparatorLabel(msg, prevMsg, { t, formatDate, now = new Date() } = {}) {
    const d = messageDate(msg);
    if (!d) return null;
    const p = prevMsg ? messageDate(prevMsg) : null;
    if (!p) return null;                        // arranque del hilo: sin etiqueta
    const hora = formatDate(d, { hour: 'numeric', minute: '2-digit' });
    if (dayKey(p) === dayKey(d)) {
        return (d.getTime() - p.getTime()) >= HUECO_CON_HORA_MIN * 60000 ? hora : null;
    }
    const key = dayKey(d);
    let dia;
    if (key === dayKey(now)) dia = t('Hoy');
    else {
        const yesterday = new Date(now);
        yesterday.setDate(yesterday.getDate() - 1);
        if (key === dayKey(yesterday)) dia = t('Ayer');
        else {
            const sameYear = d.getFullYear() === now.getFullYear();
            dia = formatDate(d, sameYear
                ? { weekday: 'long', day: 'numeric', month: 'long' }
                : { day: 'numeric', month: 'long', year: 'numeric' });
        }
    }
    return `${dia} · ${hora}`;
}

/**
 * Último mensaje ANTERIOR a `index` que tenga fecha. Las burbujas locales de error («⏹ Detenido»,
 * «la respuesta no llegó») no llevan fecha: si se tomara el inmediato anterior, el mensaje
 * siguiente volvería a pintar «Hoy» (visto el 2026-09-03: dos «HOY» en el mismo hilo).
 */
export function previousDatedMessage(messages, index) {
    for (let i = index - 1; i >= 0; i -= 1) {
        if (messageDate(messages[i])) return messages[i];
    }
    return null;
}

/** «14:32» en el locale activo, o '' si el mensaje no trae fecha. */
export function timeLabel(msg, formatDate) {
    const d = messageDate(msg);
    return d ? formatDate(d, { hour: '2-digit', minute: '2-digit' }) : '';
}

/** [P1-PLAN-LOTE-364] ¿Esta respuesta contesta a un mensaje del usuario? Los avisos automáticos del coach no: no
 *  hay nada que regenerar, y «Regenerar» re-respondía una pregunta vieja y borraba el aviso. */
export function respondeAlUsuario(messages, index) {
    return index > 0 && messages?.[index - 1]?.role === 'user';
}
