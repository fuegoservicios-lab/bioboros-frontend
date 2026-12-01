// [P1-PLAN-LOTE-1192 · 2026-11-28] El plan a la vista, al estilo de la app de Anthropic (el dueño: «quiero que la
// suscripción se vea desde afuera», «en Configuración directo a los planes, más notorio y de primeros»).
//
// Dos formas, UNA regla:
// - `tarjeta` (Configuración, arriba del todo): «Obtén más de Bioboros» + «Mejorar plan», directo a Planes. Con el plan
//   más alto (Max) o una cuenta admin dice qué tiene y ofrece «Ver planes».
// - `fila` (menú «Más» del teléfono): «Tu plan · Plus» + la pastilla «Mejorar».
// Donde no se puede comprar (binario de iPhone sin compras de Apple, Apple 3.1.1) la tarjeta no existe y la fila solo
// dice el plan: nunca invita a pagar fuera.
import PropTypes from 'prop-types';
import { ArrowRight, Crown } from 'lucide-react';
import { useAssessment } from '../../context/AssessmentContext';
import { canShowUpgrade } from '../../config/platform';
import { tierDisplayName } from '../../config/plans';
import { BRAND } from '../../data/routeMeta';
import { useT } from '../../i18n';
import styles from './TarjetaDePlan.module.css';

const TOPE = new Set(['ultra', 'admin']);

/** El plan que la persona DISFRUTA ahora (cortesía incluida) y si está en el más alto. */
function planDeLaCuenta(perfil, t) {
    const tier = String(perfil?.plan_tier || 'gratis').toLowerCase();
    const conocido = ['gratis', 'basic', 'plus', 'ultra', 'admin'].includes(tier) ? tier : 'gratis';
    return {
        tier: conocido,
        nombre: conocido === 'admin' ? t('Administrador') : tierDisplayName(conocido, t),
        enElTope: TOPE.has(conocido),
    };
}

export default function TarjetaDePlan({ variante = 'tarjeta', onIr, soloMovil = false }) {
    const t = useT();
    const { userProfile, isGuest } = useAssessment();
    if (isGuest || !userProfile) return null;
    const plan = planDeLaCuenta(userProfile, t);
    const puedeComprar = canShowUpgrade();
    const accion = plan.enElTope ? t('Ver planes') : t('Mejorar plan');

    if (variante === 'fila') {
        return (
            <div className={styles.fila}>
                <span className={styles.filaTexto}>
                    <span className={styles.filaKicker}>{t('Tu plan')}</span>
                    <span className={styles.filaNombre}>{plan.nombre}</span>
                </span>
                {puedeComprar && (
                    <button type="button" className={styles.filaBoton} onClick={onIr}>
                        {plan.enElTope ? t('Ver planes') : t('Mejorar')}
                    </button>
                )}
            </div>
        );
    }

    if (!puedeComprar) return null;
    return (
        <section className={`${styles.tarjeta} ${soloMovil ? styles.soloMovil : ''}`.trim()} data-tope={plan.enElTope ? 'true' : undefined} aria-labelledby="tarjeta-plan-titulo">
            <span className={styles.icono} aria-hidden="true"><Crown size={18} strokeWidth={2.2} /></span>
            <div className={styles.texto}>
                <h2 id="tarjeta-plan-titulo" className={styles.titulo}>
                    {plan.enElTope ? t('Tu plan: {plan}', { plan: plan.nombre }) : t('Obtén más de {app}', { app: BRAND })}
                </h2>
                <p className={styles.cuerpo}>
                    {plan.tier === 'admin'
                        ? t('Cuenta de administración: sin límites.')
                        : plan.enElTope
                            ? t('Ya tienes el plan más alto.')
                            : t('Mejora tu plan para tener más fotos analizadas, más coach y voz en vivo.')}
                </p>
                <button type="button" className={styles.boton} onClick={onIr}>
                    {accion}
                    <ArrowRight size={16} strokeWidth={2.25} aria-hidden="true" />
                </button>
            </div>
        </section>
    );
}

TarjetaDePlan.propTypes = {
    variante: PropTypes.oneOf(['tarjeta', 'fila']),
    onIr: PropTypes.func.isRequired,
    /** [P1-PLAN-LOTE-1196] Configuración: en PC el plan ya está en la barra lateral («Mejorar»), la tarjeta sobra. */
    soloMovil: PropTypes.bool,
};
