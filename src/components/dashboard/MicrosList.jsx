import { useRef, useState } from 'react';
import PropTypes from 'prop-types';
import { BookOpen, ChevronDown, FlaskConical, Info } from 'lucide-react';
import { useT, formatPercent } from '../../i18n';
import { healthSourcesFor } from '../../data/healthSources';
import { HealthSourcesPanel } from '../common/HealthSources';
import { formatoMicro, filasMicros, cantidadMicro, coberturaMicro, fuentesAgrupadas, pistaSodio, grupoDeFila, condicionesVigentes } from './microsShared';
import DerivadosNutricion, { ParaTi } from './DerivadosNutricion';
import styles from './MicrosList.module.css';

/** Los que se ven sin desplegar. */
const BASE = 8;

/** Organismo de la referencia en el idioma de la app («WHO» → «OMS»); RDA/AI/DRI son siglas técnicas. */
const organismo = (tipo, t) => (tipo === 'WHO' ? t('OMS') : tipo || 'DRI');

/** [MICROS-ORIGEN · 2026-11-11] El detalle de un nutriente: de dónde vino, qué falta y con qué se calculó. */
const DetalleNutriente = ({ f, unit, value, cov, meta, target, techo, partial, t, plan = false }) => {
    const top = Array.isArray(cov.top) ? cov.top : [];
    const otros = cov.others && cov.others.count > 0 ? cov.others : null;
    const faltan = Array.isArray(cov.missing) ? cov.missing : [];
    const base = value && value > 0 ? value : 0;
    const parte = (v) => (base > 0 ? Math.round((v / base) * 100) : 0);
    const fuentes = fuentesAgrupadas(cov.sources, t);
    const dominante = techo && top.length > 1 && parte(top[0].value) >= 30 ? top[0] : null;
    // [P1-PLAN-LOTE-1207] En el plan la cobertura cuenta INGREDIENTES (la media diaria sale de todos ellos), no comidas.
    const cobertura = plan
        ? (value === null ? t('Ningún ingrediente del plan trae este dato.')
            : partial ? t('Calculado con {known} de {total} ingredientes del plan. Lo que no tiene datos no se suma, así que el total real puede ser mayor.', { known: cov.known, total: cov.total })
                : t('Calculado con todos los ingredientes del plan.'))
        : (value === null ? t('Ninguna comida registrada trae este dato todavía.')
            : partial ? t('Calculado con {known} de {total} comidas. Lo que no tiene datos no se suma, así que el total real puede ser mayor.', { known: cov.known, total: cov.total })
                : t('Calculado con todas tus comidas registradas.'));
    return <div className={styles.evidenceBody}>
        <p>{cobertura}</p>
        {top.length > 0 && <>
            <p className={styles.originTitle}>{t('Lo que más aportó')}</p>
            <ol className={styles.origin}>
                {top.map((a, i) => <li key={`${a.food}-${i}`} className={styles.originRow}>
                    <span className={styles.originName}>
                        <span className={styles.originFood}>{a.food}</span>
                        {a.meal && a.meal !== a.food && <span className={styles.originMeal}>{a.meal}</span>}
                    </span>
                    <span className={styles.originValue}>{formatoMicro(a.value, unit)} {unit}<small>{formatPercent(parte(a.value))}</small></span>
                    <span className={styles.originBar} aria-hidden="true"><span style={{ width: `${Math.max(2, parte(a.value))}%` }} /></span>
                </li>)}
                {otros && <li className={`${styles.originRow} ${styles.originOthers}`}>
                    <span className={styles.originName}><span className={styles.originFood}>{t('Otros alimentos ({n})', { n: otros.count })}</span></span>
                    <span className={styles.originValue}>{formatoMicro(otros.value, unit)} {unit}<small>{formatPercent(parte(otros.value))}</small></span>
                </li>}
            </ol>
            {dominante && <p className={styles.insight}>{t('{food} aportó el {pct} de tu {nutrient} registrado.', { food: dominante.food, pct: formatPercent(parte(dominante.value)), nutrient: f.label.toLowerCase() })}</p>}
        </>}
        {faltan.length > 0 && <>
            <p className={styles.originTitle}>{t('Sin datos de {nutrient}', { nutrient: f.label.toLowerCase() })}</p>
            <ul className={styles.missing}>
                {faltan.map((m, i) => <li key={`${m.meal}-${i}`}>
                    <b>{m.meal || t('Comida sin nombre')}</b>{' · '}{m.whole_meal
                        ? <span>{t('toda la comida (foto o registro sin ingredientes)')}</span>
                        : m.foods.map((food, j) => {
                            const pista = f.key === 'sodium_mg' ? pistaSodio(food, t) : null;
                            return <span key={`${food}-${j}`}>{j > 0 ? ', ' : ''}{food}{pista && <span className={styles.hint}> ({pista})</span>}</span>;
                        })}
                </li>)}
            </ul>
            {f.key === 'sodium_mg' && faltan.some((m) => !m.whole_meal && m.foods.some((food) => pistaSodio(food, t))) && <p className={styles.hintNote}>{t('Referencias aproximadas; no se suman al total.')}</p>}
        </>}
        {meta && <p className={styles.reference}>{techo ? t('Máximo recomendado') : t('Referencia diaria')}: {formatoMicro(target, unit)} {unit} · {organismo(meta.reference_type, t)}
            {meta.source && <> · <a href={meta.source} target="_blank" rel="noopener noreferrer">{t('Ver la referencia')} ↗</a></>}</p>}
        {f.key === 'folate_mcg' && <p>{t('DFE: equivalentes de folato dietético; no es la cantidad de ácido fólico.')}</p>}
        {f.key === 'vit_e_mg' && <p>{t('Vitamina E expresada como alfa-tocoferol.')}</p>}
        {fuentes.length > 0 && <p className={styles.sources}>{t('Composición')}: {fuentes.map((g, i) => <span key={g.nombre}>{i > 0 ? ' · ' : ''}{g.url ? <a href={g.url} target="_blank" rel="noopener noreferrer">{g.nombre}</a> : g.nombre}{g.n > 1 ? ` (${g.n})` : ''}</span>)}</p>}
    </div>;
};
DetalleNutriente.propTypes = { f: PropTypes.object, unit: PropTypes.string, value: PropTypes.number, cov: PropTypes.object, meta: PropTypes.object, target: PropTypes.number, techo: PropTypes.bool, partial: PropTypes.bool, t: PropTypes.func, plan: PropTypes.bool };
/** [P1-PLAN-LOTE-1207 · F3] Grupos de «Ver todos». Solo se muestra un filtro si tiene filas. */
const GRUPOS = ['minerales', 'vitaminas', 'grasas', 'aminoacidos', 'otros'];
/** Orden de las secciones en «Ver todos»: la fibra (en «otros») no puede quedar detrás de veinte aminoácidos. */
const ORDEN_LISTA = ['minerales', 'vitaminas', 'otros', 'grasas', 'aminoacidos'];
const MicrosList = ({ micros, coverage, metas, compact = false, showNotes = true, sourcesContext = null, soloAmpliados = false, plan = false }) => {
    const t = useT();
    const wrapRef = useRef(null);
    const [expanded, setExpanded] = useState(false);
    const [group, setGroup] = useState('all');
    const [panel, setPanel] = useState(null);
    // El detalle se monta al abrirlo: 17 listas ocultas inflaban el DOM y repetían nombres de comidas.
    const [abiertos, setAbiertos] = useState(() => new Set());
    const alternar = (key, open) => setAbiertos((prev) => { const n = new Set(prev); if (open) n.add(key); else n.delete(key); return n; });
    const nSources = sourcesContext ? healthSourcesFor(sourcesContext, '').length : 0;
    const rows = filasMicros(t, { soloAmpliados });
    // [P1-PLAN-LOTE-1209 · F4] panel por condición (ordena las filas en `filasMicros`) y derivados del día o del plan
    const condiciones = condicionesVigentes();
    const filtradas = (expanded ? rows : rows.slice(0, BASE)).filter((f) => group === 'all' || grupoDeFila(f) === group);
    // [P1-PLAN-LOTE-1250] «Ver todos» sin filtro va POR GRUPO (orden estable: dentro de cada uno, lo prioritario y las 17
    // primero); sin esto las 17 y el panel ampliado se intercalaban y «Minerales» salía dos veces.
    const visible = expanded && group === 'all'
        ? filtradas.map((f, i) => [f, i]).sort((x, y) => ORDEN_LISTA.indexOf(grupoDeFila(x[0])) - ORDEN_LISTA.indexOf(grupoDeFila(y[0])) || x[1] - y[1]).map(([f]) => f)
        : filtradas;
    const etiquetaGrupo = { minerales: t('Minerales'), vitaminas: t('Vitaminas'), grasas: t('Grasas'), aminoacidos: t('Aminoácidos'), otros: t('Otros') };
    const filtros = [['all', t('Todos'), rows.length], ...GRUPOS.map((id) => [id, etiquetaGrupo[id], rows.filter((f) => grupoDeFila(f) === id).length]).filter(([, , n]) => n > 0)];
    const hayMetas = !!(metas && Object.keys(metas).length);
    const estadoDe = (f) => { const v = cantidadMicro(micros?.[f.key]); return v === null ? 'none' : coberturaMicro(f.key, v, coverage).status === 'partial' ? 'partial' : 'full'; };
    const presentes = new Set(visible.map(estadoDe));
    const ESTADOS = [['full', t('Con datos'), styles.dotFull], ['partial', t('Datos parciales'), styles.dotPartial], ['none', t('Sin datos'), styles.dotNone]];
    const alternarLista = () => {
        const cerrar = expanded;
        setExpanded(!expanded);
        setGroup('all');
        // Al plegar, la lista encoge bajo el dedo: se vuelve al inicio del bloque en vez de quedar mirando otra tarjeta.
        if (cerrar && typeof requestAnimationFrame === 'function') requestAnimationFrame(() => {
            const el = wrapRef.current;
            if (el && el.getBoundingClientRect().top < 0) el.scrollIntoView?.({ block: 'start', behavior: window.matchMedia?.('(prefers-reduced-motion: reduce)').matches ? 'auto' : 'smooth' });
        });
    };
    return <div ref={wrapRef} className={`${styles.wrap} ${compact ? styles.compact : ''}`}>
        {!soloAmpliados && <ParaTi condiciones={condiciones} />}
        {expanded && <div className={styles.filters} role="group" aria-label={t('Grupo de nutrientes')}>
            {filtros.map(([id, label, n]) => <button type="button" key={id} aria-pressed={group === id} onClick={() => setGroup(id)}>{label}<span className={styles.filterCount} aria-hidden="true">{n}</span></button>)}
        </div>}
        <div className={styles.sheet}>
            <ul className={`${styles.list} ${expanded ? styles.listAll : ''}`}>{visible.flatMap((f, idx) => {
                const value = cantidadMicro(micros?.[f.key]);
                const cov = coberturaMicro(f.key, value, coverage);
                const meta = metas?.[f.key];
                const target = cantidadMicro(meta?.target) || 0;
                const ratio = value !== null && target > 0 ? value / target : 0;
                const techo = meta?.kind === 'ceiling';
                const partial = cov.status === 'partial';
                const status = value === null ? t('Sin datos') : partial ? t('Datos parciales') : t('Con datos');
                const unit = f.key === 'vit_a_mcg' ? 'mcg RAE' : f.unit;
                const state = value === null || !target ? '' : techo ? (ratio > 1 ? styles.over : ratio > .85 ? styles.near : styles.ok) : ratio >= 1 ? styles.done : '';
                const extra = rows.indexOf(f) - BASE;
                // [P1-PLAN-LOTE-1250] Sin meta no hay barra que llenar: la fila es UN renglón (nombre · cifra), no una pista vacía.
                const linea = !(target > 0);
                const nombre = <span className={styles.name}>
                    <span className={`${styles.dot} ${value === null ? styles.dotNone : partial ? styles.dotPartial : styles.dotFull}`} aria-hidden="true" />
                    <span className={styles.label}>{f.label}{techo && <span className={styles.tag} title={t('Máximo recomendado')}>{t('máx.')}</span>}</span>
                    <span className={styles.srOnly}>{status}</span>
                </span>;
                const cifra = <span className={styles.value}><b>{formatoMicro(value, unit)}{partial && value !== null ? <span className={styles.atLeast} title={t('Al menos: faltan datos de alguna comida')}>+</span> : ''}</b>{target > 0 ? ` / ${formatoMicro(target, unit)}` : ''} {unit}</span>;
                // En «Ver todos» sin filtro, cada grupo abre con su rótulo: 89 renglones seguidos no se pueden leer.
                const grupo = expanded && group === 'all' ? grupoDeFila(f) : null;
                const cabecera = grupo && (idx === 0 || grupoDeFila(visible[idx - 1]) !== grupo)
                    ? [<li key={`g-${grupo}`} className={styles.groupHead}><span>{etiquetaGrupo[grupo]}</span><small>{rows.filter((r) => grupoDeFila(r) === grupo).length}</small></li>] : [];
                return [...cabecera, <li className={`${styles.row} ${abiertos.has(f.key) ? styles.rowOpen : ''} ${extra >= 0 ? styles.rowNew : ''} ${linea ? styles.rowLinea : ''}`} style={extra >= 0 ? { '--i': Math.min(extra, 10) } : undefined} key={f.key}>
                    {/* Toda la fila abre el detalle: en el teléfono el blanco es la fila entera, no un renglón suelto. */}
                    <details className={styles.evidence} onToggle={(e) => alternar(f.key, e.currentTarget.open)}>
                        <summary>
                            {linea ? <div className={styles.rowLine}>
                                {nombre}{cifra}
                                <ChevronDown className={styles.evidenceChevron} size={15} strokeWidth={2.2} aria-hidden="true" />
                            </div> : <>
                            <div className={styles.rowTop}>{nombre}{cifra}</div>
                            <div className={styles.meter}>
                                <div className={styles.track} {...(value !== null && target > 0 ? { role: 'progressbar', 'aria-label': f.label, 'aria-valuemin': 0, 'aria-valuemax': target, 'aria-valuenow': Math.min(value, target), 'aria-valuetext': `${partial ? t('al menos') + ' ' : ''}${formatoMicro(value, unit)} ${unit} · ${status}` } : {})}>
                                    <div className={`${styles.fill} ${state}`} style={{ width: `${Math.min(100, Math.round(ratio * 100))}%` }} />
                                    {/* Pasado el máximo, la barra se reescala: la marca indica dónde queda el límite. */}
                                    {techo && ratio > 1 && <span className={styles.limitMark} style={{ left: `${Math.round(100 / ratio)}%` }} aria-hidden="true" />}
                                </div>
                                <span className={`${styles.pct} ${state}`} aria-hidden="true">{value !== null && target > 0 ? formatPercent(Math.round(ratio * 100)) : ''}</span>
                                <ChevronDown className={styles.evidenceChevron} size={15} strokeWidth={2.2} aria-hidden="true" />
                            </div>
                            {techo && value !== null && target > 0 && value > target && <span className={styles.limitNote}>{`${t('{n} {unit} sobre el máximo recomendado ({pct})', { n: formatoMicro(value - target, unit), unit, pct: formatPercent(Math.round(ratio * 100)) })}${partial ? ` · ${t('puede ser más')}` : ''}`}</span>}
                            {!compact && techo && !partial && value !== null && target > value && <span className={styles.ceilingRemaining}>{t('A {n} {unit} del máximo recomendado', { n: formatoMicro(target - value, unit), unit })}</span>}
                            </>}
                        </summary>
                        {abiertos.has(f.key) && <DetalleNutriente f={f} unit={unit} value={value} cov={cov} meta={meta} target={target} techo={techo} partial={partial} t={t} plan={plan} />}
                    </details>
                </li>];
            })}</ul>
            <button type="button" className={styles.expand} aria-expanded={expanded} onClick={alternarLista}>
                <span className={styles.expandIcon} aria-hidden="true"><FlaskConical size={15} strokeWidth={2.2} /></span>
                <span className={styles.expandLabel}>{expanded ? t('Mostrar menos') : t('Ver todos los nutrientes')}</span>
                <span className={styles.expandCount} aria-hidden="true">{rows.length}</span>
                <ChevronDown className={styles.expandChevron} size={16} strokeWidth={2.2} aria-hidden="true" />
            </button>
        </div>
        <DerivadosNutricion derivados={coverage?.derivados || null} condiciones={condiciones} metas={metas} plan={plan} />
        {/* El estado de los datos ya no se repite en cada fila: el punto lo dice y esta leyenda lo nombra. */}
        <ul className={styles.legend}>
            {ESTADOS.filter(([id]) => presentes.has(id)).map(([id, label, cls]) => <li key={id}><span className={`${styles.dot} ${cls}`} aria-hidden="true" />{label}</li>)}
        </ul>
        {/* Pie discreto: «Sobre los datos» y «Fuentes» en una sola fila; se abre un panel debajo. */}
        {showNotes && <div className={styles.footer}>
            <div className={styles.footerLinks}>
                <button type="button" className={styles.footerLink} aria-expanded={panel === 'refs'} aria-controls="micros-panel" onClick={() => setPanel(panel === 'refs' ? null : 'refs')}>
                    <Info size={14} aria-hidden="true" />
                    <span>{t('Sobre los datos')}</span>
                    <ChevronDown className={styles.footerChevron} size={13} strokeWidth={2.2} aria-hidden="true" />
                </button>
                {nSources > 0 && <button type="button" className={styles.footerLink} aria-expanded={panel === 'sources'} aria-controls="micros-panel" aria-label={t('Fuentes de salud y nutrición')} onClick={() => setPanel(panel === 'sources' ? null : 'sources')}>
                    <BookOpen size={14} aria-hidden="true" />
                    <span>{t('Fuentes')} ({nSources})</span>
                    <ChevronDown className={styles.footerChevron} size={13} strokeWidth={2.2} aria-hidden="true" />
                </button>}
            </div>
            {panel && <div id="micros-panel" className={styles.explanationBody}>
                {panel === 'refs' ? <>
                    <p>{t('Las referencias diarias orientan tu alimentación; superarlas no significa peligro. No son un diagnóstico ni un límite universal de seguridad.')}</p>
                    <p>{t('El máximo de magnesio se aplica a suplementos, no al magnesio de los alimentos. B12 no tiene un máximo establecido; el folato requiere distinguir su forma.')}</p>
                    <p>{t('Los datos se calculan con los ingredientes registrados y el catálogo. Las fotos sin ingredientes pueden quedar sin datos. Una actualización del catálogo puede corregir días anteriores.')}</p>
                </> : <HealthSourcesPanel context={sourcesContext} />}
            </div>}
        </div>}
        {showNotes && !hayMetas && <p className={styles.note}>{t('Sin metas todavía: completa sexo y edad en Configuración.')}</p>}
    </div>;
};
MicrosList.propTypes = { micros: PropTypes.object, coverage: PropTypes.object, metas: PropTypes.object, compact: PropTypes.bool, showNotes: PropTypes.bool, sourcesContext: PropTypes.string, soloAmpliados: PropTypes.bool, plan: PropTypes.bool };
export default MicrosList;
