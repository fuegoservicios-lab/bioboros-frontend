// [P1-PLAN-LOTE-1209 · 2026-11-28] Base de alimentos, F4: derivados y panel por condición.
//
// Los derivados (hierro hemo / no hemo, calidad de la proteína, carga ácida PRAL, omega-6:omega-3 y, en el embarazo,
// la colina) los calcula `nutrient_derivatives` en el servidor y su espejo `microsShared.resumirDerivados`; aquí solo
// se pintan. El panel por condición lo manda el servidor con el perfil y solo ORDENA: lo que importa para la condición
// declarada sale primero. Nada de esto es un diagnóstico, y la tarjeta lo dice.
//
// [P1-PLAN-LOTE-1213 · 2026-11-28] Rediseño para que se ENTIENDA: cada tarjeta = estado + cifra + qué significa en
// lenguaje llano + un medidor + qué hacer. Las dos cifras del hierro llevan su nombre (antes «0.2 mg · 3.5 mg» sin
// decir cuál era cuál), el PRAL y el omega tienen una escala con su referencia, el dato parcial es una etiqueta
// discreta (en amarillo parecía un error) y las fórmulas y citas bajan a un único «Cómo se calcula».
import PropTypes from 'prop-types';
import { Info } from 'lucide-react';
import { useT, formatNumber, formatPercent } from '../../i18n';
import { filasMicros } from './microsShared';
import styles from './DerivadosNutricion.module.css';

const nombreAa = (g, t) => ({
    histidina: t('Histidina'), isoleucina: t('Isoleucina'), leucina: t('Leucina'), lisina: t('Lisina'),
    azufrados: t('Metionina + cistina'), aromaticos: t('Fenilalanina + tirosina'), treonina: t('Treonina'),
    triptofano: t('Triptófano'), valina: t('Valina'),
}[g] || g);

/** Qué alimentos suben el aminoácido que falta (los dos limitantes que de verdad aparecen en una dieta mixta). */
const consejoAa = (g, t) => ({
    lisina: t('Las legumbres, el huevo y los lácteos aportan lisina.'),
    azufrados: t('Los cereales, el huevo y el pescado aportan metionina y cistina.'),
}[g] || t('Combinar legumbres y cereales suele subirla.'));

const num = (v, d = 1) => formatNumber(Math.round(Number(v) * 10 ** d) / 10 ** d);
const entre = (x, a, b) => Math.min(b, Math.max(a, x));

//: escalas de los medidores. El PRAL de un día mixto cae casi siempre entre −30 y +30 mEq; el omega-6:omega-3, entre
//: 1 y 20. La zona orientativa del omega (hasta 4 : 1) es una referencia, no una meta oficial (la nota lo dice).
const PRAL_MAX = 30;
const OMEGA_MAX = 16;
const OMEGA_ZONA = 4;

const Estado = ({ tono = 'neutro', children }) => (
    <span className={`${styles.estado} ${styles[`tono_${tono}`]}`}>{children}</span>);
Estado.propTypes = { tono: PropTypes.oneOf(['bien', 'ok', 'atencion', 'neutro']), children: PropTypes.node };

const Parcial = ({ children }) => (
    <span className={styles.parcial}><Info size={13} aria-hidden="true" />{children}</span>);
Parcial.propTypes = { children: PropTypes.node };

const ParcialIngredientes = ({ d, t, plan }) => (d?.status === 'partial'
    ? <Parcial>{plan
        ? t('Con {known} de {total} ingredientes del plan', { known: d.known, total: d.total })
        : t('Con {known} de {total} ingredientes', { known: d.known, total: d.total })}</Parcial>
    : null);
ParcialIngredientes.propTypes = { d: PropTypes.object, t: PropTypes.func, plan: PropTypes.bool };

/** «Para ti»: qué sale primero por la condición declarada en el perfil. */
export const ParaTi = ({ condiciones, soloAmpliados = false }) => {
    const t = useT();
    if (!Array.isArray(condiciones) || !condiciones.length) return null;
    const filas = filasMicros(t);
    const nombre = (k) => filas.find((f) => f.key === k)?.label;
    const derivado = { pral: t('Carga ácida (PRAL)'), hierro: t('Hierro hemo y no hemo'), proteina: t('Calidad de la proteína'),
        omega: t('Omega-6 : omega-3'), colina: t('Colina') };
    return <div className={styles.paraTi}>
        <p className={styles.paraTiTitulo}>{t('Para ti')}</p>
        {condiciones.map((c) => {
            const lista = [...c.claves.map(nombre).filter(Boolean), ...(c.proteina ? [t('Proteína')] : []),
                ...c.derivados.map((k) => derivado[k]).filter(Boolean)];
            return <div key={c.id} className={styles.condicion}>
                <span className={styles.chip}>{t(c.label)}</span>
                {lista.length > 0 && <span className={styles.claves}>{lista.join(' · ')}</span>}
                {!soloAmpliados && c.motivo && <p className={styles.motivo}>{t(c.motivo, { condicion: t(c.label) })}</p>}
            </div>;
        })}
    </div>;
};
ParaTi.propTypes = { condiciones: PropTypes.array, soloAmpliados: PropTypes.bool };

const Tarjeta = ({ titulo, estado, children }) => (
    <li className={styles.tarjeta}>
        <div className={styles.cabeza}>
            <span className={styles.titulo}>{titulo}</span>
            {estado}
        </div>
        {children}
    </li>);
Tarjeta.propTypes = { titulo: PropTypes.node, estado: PropTypes.node, children: PropTypes.node };

const DerivadosNutricion = ({ derivados, condiciones = [], metas = null, plan = false }) => {
    const t = useT();
    if (!derivados || typeof derivados !== 'object') return null;
    const { hierro, proteina, pral, omega, colina } = derivados;
    const quiereColina = (condiciones || []).some((c) => (c.derivados || []).includes('colina'));
    const metaColina = Number(metas?.choline_mg?.target) || 0;
    const tarjetas = [];
    const notas = [];

    if (hierro) {
        const total = Number(hierro.hemo_mg || 0) + Number(hierro.no_hemo_mg || 0);
        const pctHemo = total > 0 ? entre((Number(hierro.hemo_mg) / total) * 100, 0, 100) : 0;
        tarjetas.push(<Tarjeta key="hierro" titulo={t('Hierro hemo y no hemo')}>
            <span className={styles.cifra}>{num(total, 1)} <small>mg</small></span>
            <span className={styles.sub}>{hierro.hemo_pct === null
                ? t('Sin hierro registrado')
                : t('{pct} es del tipo que mejor se absorbe', { pct: formatPercent(Math.round(hierro.hemo_pct)) })}</span>
            {total > 0 && <>
                <div className={styles.barraDoble} aria-hidden="true">
                    <span className={styles.segHemo} style={{ width: `${pctHemo}%` }} />
                </div>
                <ul className={styles.leyenda}>
                    <li><span className={`${styles.punto} ${styles.puntoHemo}`} />{t('De carnes, aves y pescados')}
                        <strong>{num(hierro.hemo_mg, 1)} mg</strong></li>
                    <li><span className={styles.punto} />{t('De vegetales y otros')}
                        <strong>{num(hierro.no_hemo_mg, 1)} mg</strong></li>
                </ul>
            </>}
            {Number(hierro.no_hemo_mg) > Number(hierro.hemo_mg) && <p className={styles.consejo}>
                {t('Toma el hierro vegetal con vitamina C (cítricos, ají, tomate) para absorberlo mejor.')}</p>}
            <ParcialIngredientes d={hierro} t={t} plan={plan} />
        </Tarjeta>);
        notas.push([t('Hierro hemo y no hemo'), t('El hierro hemo viene de carnes, aves y pescados y se absorbe mejor. Se estima como el 40 % del hierro de esos alimentos.')]);
    }

    if (proteina) {
        const p = Number(proteina.puntuacion) || 0;
        const [tono, etiqueta] = p >= 1 ? ['bien', t('Completa')] : p >= 0.8 ? ['ok', t('Casi completa')] : ['atencion', t('Incompleta')];
        tarjetas.push(<Tarjeta key="proteina" titulo={t('Calidad de la proteína')} estado={<Estado tono={tono}>{etiqueta}</Estado>}>
            <span className={styles.cifra}>{formatPercent(Math.round(p * 100))}</span>
            <span className={styles.sub}>{t('Qué tan completa es tu proteína: 100 % trae todos los aminoácidos esenciales.')}</span>
            <div className={styles.barra} aria-hidden="true">
                <span className={`${styles.relleno} ${styles[`relleno_${tono}`]}`} style={{ width: `${entre(p, 0, 1) * 100}%` }} />
            </div>
            <span className={styles.detalle}>{proteina.limitante
                ? t('Aminoácido limitante: {aa}', { aa: nombreAa(proteina.limitante, t) })
                : t('Cubre todos los aminoácidos esenciales')}</span>
            {proteina.limitante && <p className={styles.consejo}>{consejoAa(proteina.limitante, t)}</p>}
            {proteina.proteina_con_datos_pct !== null && proteina.proteina_con_datos_pct < 100 && <Parcial>{plan
                ? t('Calculada con el {pct} de la proteína del plan', { pct: formatPercent(Math.round(proteina.proteina_con_datos_pct)) })
                : t('Calculada con el {pct} de tu proteína', { pct: formatPercent(Math.round(proteina.proteina_con_datos_pct)) })}</Parcial>}
        </Tarjeta>);
        notas.push([t('Calidad de la proteína'), t('Puntuación de aminoácidos frente al patrón de FAO/OMS (2007), sin contar la digestibilidad. Combinar legumbres y cereales suele subirla.')]);
    }

    if (pral) {
        const m = Number(pral.meq) || 0;
        const pos = ((entre(m, -PRAL_MAX, PRAL_MAX) + PRAL_MAX) / (2 * PRAL_MAX)) * 100;
        tarjetas.push(<Tarjeta key="pral" titulo={t('Carga ácida (PRAL)')}
            estado={<Estado>{m > 0 ? t('Tiende a ácida') : m < 0 ? t('Tiende a alcalina') : t('Neutra')}</Estado>}>
            <span className={styles.cifra}>{m > 0 ? '+' : ''}{num(m, 1)} <small>mEq</small></span>
            <span className={styles.sub}>{t('Si la comida deja más ácidos (carnes, quesos, cereales) o más bases (frutas y verduras).')}</span>
            <div className={styles.escala} aria-hidden="true">
                <span className={styles.cero} />
                <span className={styles.marca} style={{ left: `${pos}%` }} />
            </div>
            <div className={styles.extremos} aria-hidden="true"><span>{t('Alcalina')}</span><span>0</span><span>{t('Ácida')}</span></div>
            {m > 0 && <p className={styles.consejo}>{t('Más frutas y verduras la bajan.')}</p>}
            <ParcialIngredientes d={pral} t={t} plan={plan} />
        </Tarjeta>);
        notas.push([t('Carga ácida (PRAL)'), t('Fórmula de Remer y Manz (1995): la proteína y el fósforo suben la carga; el potasio, el magnesio y el calcio la bajan.')]);
    }

    if (omega) {
        const r = omega.ratio === null ? null : Number(omega.ratio);
        const enZona = r !== null && r <= OMEGA_ZONA;
        tarjetas.push(<Tarjeta key="omega" titulo={t('Omega-6 : omega-3')}
            estado={r === null ? null : <Estado tono={enZona ? 'bien' : 'atencion'}>{enZona ? t('En la zona orientativa') : t('Mucho omega-6')}</Estado>}>
            <span className={styles.cifra}>{r === null ? '—' : `${num(r, 1)} : 1`}</span>
            {r !== null && <span className={styles.sub}>{t('Por cada gramo de omega-3 hay {r} g de omega-6.', { r: num(r, 1) })}</span>}
            {r !== null && <>
                <div className={styles.escala} aria-hidden="true">
                    <span className={styles.zona} style={{ width: `${(OMEGA_ZONA / OMEGA_MAX) * 100}%` }} />
                    <span className={styles.marca} style={{ left: `${entre(r / OMEGA_MAX, 0, 1) * 100}%` }} />
                </div>
                <span className={styles.detalle}>{t('Zona orientativa: hasta 4 : 1')}</span>
            </>}
            <span className={styles.detalle}>{t('{n6} g de omega-6 · {n3} g de omega-3', { n6: num(omega.n6_g, 1), n3: num(omega.n3_g, 2) })}</span>
            {r !== null && !enZona && <p className={styles.consejo}>{t('Sardina, salmón, linaza y chía suben el omega-3.')}</p>}
            <ParcialIngredientes d={omega} t={t} plan={plan} />
        </Tarjeta>);
        notas.push([t('Omega-6 : omega-3'), t('Es una proporción orientativa: no existe una meta oficial.')]);
    }

    if (colina && quiereColina) {
        tarjetas.push(<Tarjeta key="colina" titulo={t('Colina')}>
            <span className={styles.cifra}>{num(colina.mg, 0)}{metaColina > 0 ? ` / ${num(metaColina, 0)}` : ''} <small>mg</small></span>
            {metaColina > 0 && <div className={styles.barra} aria-hidden="true">
                <span className={`${styles.relleno} ${styles.relleno_ok}`} style={{ width: `${entre(Number(colina.mg) / metaColina, 0, 1) * 100}%` }} />
            </div>}
            <ParcialIngredientes d={colina} t={t} plan={plan} />
        </Tarjeta>);
        notas.push([t('Colina'), t('Pocos alimentos traen este dato: el total real puede ser mayor.')]);
    }

    if (!tarjetas.length) return null;
    return <section className={styles.wrap} aria-label={t('Calidad de la dieta')}>
        <p className={styles.encabezado}>{t('Calidad de la dieta')}<span className={styles.estimado}>{t('Estimado')}</span></p>
        <ul className={styles.lista}>{tarjetas}</ul>
        <details className={styles.como}>
            <summary>{t('Cómo se calcula')}</summary>
            <dl>{notas.map(([k, v]) => <div key={k}><dt>{k}</dt><dd>{v}</dd></div>)}</dl>
        </details>
        <p className={styles.pie}>{t('Estimaciones a partir de la composición de los alimentos. No son un diagnóstico.')}</p>
    </section>;
};
DerivadosNutricion.propTypes = { derivados: PropTypes.object, condiciones: PropTypes.array, metas: PropTypes.object, plan: PropTypes.bool };
export default DerivadosNutricion;
