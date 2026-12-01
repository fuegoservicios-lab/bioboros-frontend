// [P1-PLAN-LOTE-1194 · 2026-11-28] CUÁNDO fue un chat, para el subtítulo de cada fila del historial (el dueño: «de qué
// sirve un subtítulo corto y sin sentido? lo más útil para mí es la fecha del chat»): «Hoy · 3:42 p. m.»,
// «Ayer · 9:15 a. m.», «mar, 25 nov · 8:03 p. m.» y, de otro año, con el año. Fecha y hora del RELOJ (la última
// actividad), no del día biológico de las 4:00: un chat de la 1:00 de hoy dice «Hoy · 1:00», que es lo que pasó.
import { formatDate } from '../i18n';

const mismoDia = (a, b) => a.getFullYear() === b.getFullYear() && a.getMonth() === b.getMonth() && a.getDate() === b.getDate();

/** [P1-PLAN-LOTE-1196 · 2026-11-28] La fila del historial ES la fecha (el dueño: «yo identifico por fechas; los títulos
 *  largos no se entienden»): `{ dia: 'Hoy' | 'Ayer' | 'Jueves, 26 nov' (+ año si es de otro), hora: '10:27 p. m.' }`.
 *  La hora va aparte, pequeña: distingue dos chats del mismo día. */
export function diaDelChat(valor, t, ahora = new Date()) {
    const d = valor instanceof Date ? valor : (valor ? new Date(valor) : null);
    if (!d || Number.isNaN(d.getTime())) return { dia: '', hora: '' };
    const hora = formatDate(d, { hour: 'numeric', minute: '2-digit' });
    const ayer = new Date(ahora);
    ayer.setDate(ahora.getDate() - 1);
    if (mismoDia(d, ahora)) return { dia: t('Hoy'), hora };
    if (mismoDia(d, ayer)) return { dia: t('Ayer'), hora };
    const fecha = formatDate(d, {
        weekday: 'long', day: 'numeric', month: 'short',
        ...(d.getFullYear() !== ahora.getFullYear() ? { year: 'numeric' } : {}),
    }).replace(/\.(?=\s|$)/g, '');
    return { dia: fecha.charAt(0).toUpperCase() + fecha.slice(1), hora };
}
