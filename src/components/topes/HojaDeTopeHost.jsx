// [P1-PLAN-LOTE-1189 · 2026-11-27] «Llegaste al tope»: UNA hoja para todos los topes (coach del día y del mes, fotos,
// voz, planes con IA, gasto de IA). Pedido del dueño: con los pagos nativos, que al llegar al tope «le aparezca en la
// cara que llegó al tope y que mejore su plan para seguir usando».
//
// Dice qué se acabó, cuándo vuelve, que el contador sigue funcionando y qué le daría el plan siguiente, con
// «Ver planes». El botón SOLO donde se puede comprar (`canShowUpgrade`: la web y el iPhone con compras de Apple);
// en un binario sin compras nativas no hay botón (Apple 3.1.1). A quien ya paga Max no se le vende nada.
// Se monta una vez (desde `HojaGuardarPlanHost`) y escucha `avisarTope` (utils/topes). Un mismo tope no se repite
// antes de 10 minutos: el aviso en línea de cada pantalla sigue ahí.
import { useCallback, useEffect, useRef, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { CalendarRange, Camera, Gauge, MessageCircle, Mic } from 'lucide-react';
import Modal from '../common/Modal';
import Button from '../ui/Button';
import { useAssessment } from '../../context/AssessmentContext';
import { canShowUpgrade } from '../../config/platform';
import { TIER_CREDITS, TIER_LIMITS, tierDisplayName } from '../../config/plans';
import { formatDate, formatNumber, useT } from '../../i18n';
import { mensajeDeTope, planSiguiente, suscribirTopes } from '../../utils/topes';
import styles from './HojaDeTope.module.css';

const REPETIR_MS = 10 * 60 * 1000;

function contenido(codigo, t) {
    switch (codigo) {
        case 'tope_fotos_dia':
            return { icono: Camera, titulo: t('Llegaste a tus fotos de hoy'), cuerpo: mensajeDeTope(codigo, t) };
        case 'tope_coach_dia':
            return { icono: MessageCircle, titulo: t('Llegaste a los mensajes de hoy'), cuerpo: mensajeDeTope(codigo, t) };
        case 'coach_mes':
            return { icono: MessageCircle, titulo: t('Llegaste a tus mensajes del mes'),
                cuerpo: t('El contador y todo lo que registraste siguen funcionando.') };
        case 'tope_voz_mes':
            return { icono: Mic, titulo: t('Se acabaron tus minutos de voz'), cuerpo: mensajeDeTope(codigo, t) };
        case 'generacion_mes':
            return { icono: CalendarRange, titulo: t('Llegaste a tus planes del mes'),
                cuerpo: t('Tu plan actual y el contador siguen funcionando.') };
        case 'tope_mes_usd':
            return { icono: Gauge, titulo: t('Llegaste al uso de IA de tu plan'), cuerpo: mensajeDeTope(codigo, t) };
        default:
            return null;
    }
}

/** Lo que el plan siguiente da de ESO que se acabó. */
function beneficio(codigo, plan, t) {
    const nombre = tierDisplayName(plan, t);
    const l = TIER_LIMITS[plan] || {};
    const n = (v) => formatNumber(v);
    switch (codigo) {
        case 'tope_fotos_dia': return t('Con {plan}: {n} fotos al día.', { plan: nombre, n: n(l.fotos_dia) });
        case 'tope_coach_dia': return t('Con {plan}: {n} mensajes al día.', { plan: nombre, n: n(l.coach_dia) });
        case 'coach_mes': return t('Con {plan}: {n} mensajes al mes.', { plan: nombre, n: n(l.coach_mes) });
        case 'tope_voz_mes': return t('Con {plan}: {n} minutos de voz al mes.', { plan: nombre, n: n(l.voz_min_mes) });
        case 'generacion_mes': return t('Con {plan}: {n} planes con IA al mes.', { plan: nombre, n: n(TIER_CREDITS[plan]) });
        case 'tope_mes_usd': return t('Con {plan} tienes más uso de IA cada mes.', { plan: nombre });
        default: return null;
    }
}

/** Cuándo vuelve lo MENSUAL (día 1, UTC, como el contador). Lo diario y el gasto ya lo dicen en su frase: null. */
function cuandoVuelve(codigo, renueva, t) {
    if (!['coach_mes', 'generacion_mes', 'tope_voz_mes'].includes(codigo)) return null;
    let fecha = renueva ? new Date(renueva) : null;
    if (!fecha || Number.isNaN(fecha.getTime())) {
        const ahora = new Date();
        fecha = new Date(Date.UTC(ahora.getUTCFullYear(), ahora.getUTCMonth() + 1, 1));
    }
    return t('Se renueva el {fecha}.', { fecha: formatDate(fecha, { day: 'numeric', month: 'long', timeZone: 'UTC' }) });
}

export default function HojaDeTopeHost() {
    const t = useT();
    const navigate = useNavigate();
    const { userProfile, isGuest } = useAssessment();
    const [aviso, setAviso] = useState(null);
    const vistos = useRef(new Map());

    useEffect(() => suscribirTopes((detalle) => {
        const codigo = detalle?.codigo;
        if (!codigo || !contenido(codigo, (s) => s)) return;
        const ahora = Date.now();
        if (!detalle?.forzar && ahora - (vistos.current.get(codigo) || 0) < REPETIR_MS) return;
        vistos.current.set(codigo, ahora);
        setAviso({ codigo, renueva: detalle?.renueva || null });
    }), []);

    const cerrar = useCallback(() => setAviso(null), []);
    if (!aviso) return null;

    const c = contenido(aviso.codigo, t);
    const vuelve = cuandoVuelve(aviso.codigo, aviso.renueva, t);
    const Icono = c.icono;
    const siguiente = isGuest ? null : planSiguiente(userProfile);
    const puedeMejorar = Boolean(siguiente) && canShowUpgrade();
    const verPlanes = () => {
        cerrar();
        navigate('/dashboard/upgrade');
    };

    return (
        <Modal isOpen onClose={cerrar} titleId="hoja-de-tope-titulo" maxWidth="420px" isBottomSheetOnMobile>
            <div className={styles.hoja}>
                <span className={styles.icono} aria-hidden="true"><Icono size={22} strokeWidth={2.1} /></span>
                <h2 id="hoja-de-tope-titulo" className={styles.titulo}>{c.titulo}</h2>
                <p className={styles.cuerpo}>{c.cuerpo}</p>
                {vuelve && <p className={styles.vuelve}>{vuelve}</p>}
                {puedeMejorar && <p className={styles.beneficio}>{beneficio(aviso.codigo, siguiente, t)}</p>}
                <div className={styles.botones}>
                    {puedeMejorar ? (
                        <>
                            <Button variant="primary" block onClick={verPlanes}>{t('Ver planes')}</Button>
                            <Button variant="text" block onClick={cerrar}>{t('Ahora no')}</Button>
                        </>
                    ) : (
                        <Button variant="primary" block onClick={cerrar}>{t('Entendido')}</Button>
                    )}
                </div>
            </div>
        </Modal>
    );
}
