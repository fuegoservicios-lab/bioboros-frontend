import { planPagado } from './regalosCuenta';

// [P1-PLAN-LOTE-1116 · 2026-11-20] Qué decir cuando un tope de uso frena (fotos del día, coach del día, voz del mes,
// gasto de IA del mes). El backend manda el código en la cabecera `X-Tope` (o como `motivo` en la voz en vivo); aquí
// se traduce. Cada frase dice qué SÍ puede hacer la persona: el contador y lo ya registrado nunca se frenan.

/** El código del tope de una respuesta 402, o null. */
export function codigoDeTope(response) {
    try {
        return response?.headers?.get?.('X-Tope') || null;
    } catch {
        return null;
    }
}

/** El mensaje traducido para un código de tope; null si el código no es de un tope. */
export function mensajeDeTope(codigo, tFn) {
    const t = typeof tFn === 'function' ? tFn : (s) => s;
    switch (codigo) {
        case 'tope_fotos_dia':
            return t('Usaste tus análisis de foto de hoy. Puedes registrar la comida escribiéndola o desde el buscador; mañana vuelven.');
        case 'tope_coach_dia':
            return t('Llegaste a los mensajes con el coach de hoy. Mañana sigue la conversación.');
        case 'tope_voz_mes':
            return t('Usaste tus minutos de voz en vivo de este mes. Puedes seguir hablándole al coach con el micrófono del chat.');
        case 'tope_mes_usd':
            return t('Llegaste al uso de IA incluido en tu plan este mes. Se renueva el día 1; el contador y lo que ya registraste siguen funcionando.');
        default:
            return null;
    }
}

// [P1-PLAN-LOTE-1189 · 2026-11-27] La hoja «Llegaste al tope» (components/topes/HojaDeTopeHost) escucha este evento.
// `codigo` ∈ tope_fotos_dia | tope_coach_dia | tope_voz_mes | tope_mes_usd | coach_mes | generacion_mes;
// `renueva` (opcional) = ISO de cuándo vuelve el cupo mensual.
const EVENTO_TOPE = 'mealfit:tope';

export function avisarTope(detalle) {
    try {
        if (detalle?.codigo && typeof window !== 'undefined') window.dispatchEvent(new CustomEvent(EVENTO_TOPE, { detail: detalle }));
    } catch { /* best-effort: el aviso en línea de cada pantalla sigue ahí */ }
}

export function suscribirTopes(fn) {
    if (typeof window === 'undefined') return () => {};
    const h = (e) => fn(e?.detail || {});
    window.addEventListener(EVENTO_TOPE, h);
    return () => window.removeEventListener(EVENTO_TOPE, h);
}

const ORDEN_PLANES = ['gratis', 'basic', 'plus', 'ultra'];

/** El plan que se ofrece al llegar al tope: el siguiente por encima de lo que DISFRUTA (cortesía incluida) y de lo
 *  que paga. `null` para Max y para admin: a quien ya tiene lo más alto no se le vende nada. */
export function planSiguiente(perfil) {
    const efectivo = String(perfil?.plan_tier || 'gratis').toLowerCase();
    if (efectivo === 'admin') return null;
    const pagado = String(planPagado(perfil) || 'gratis').toLowerCase();
    const actual = Math.max(ORDEN_PLANES.indexOf(efectivo), ORDEN_PLANES.indexOf(pagado), 0);
    return ORDEN_PLANES[actual + 1] || null;
}
