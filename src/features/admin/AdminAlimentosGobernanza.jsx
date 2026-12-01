// [P1-PLAN-LOTE-1232 · 2026-12-01] F12 · Pestaña Alimentos del panel /admin:
// cifras BD-9 calculadas de Neon, auditoría de calidad (6 checks) y cola privada BD-6 de sugerencias.
import { useCallback, useEffect, useState } from 'react';
import { RefreshCw, ShieldCheck } from 'lucide-react';
import { fetchWithAuth } from '../../config/api';
import { formatNumber } from '../../i18n';
import { CABECERA_ACCION } from '../../utils/adminCuentas';
import styles from '../../pages/AdminPage.module.css';

// [I18N-EXEMPT: panel interno del dueño, solo español]
const FILTROS_SUGERENCIA = [
    ['pending', 'Pendientes'],
    ['approved', 'Aprobadas'],
    ['rejected', 'Rechazadas'],
    ['duplicate', 'Duplicadas'],
    ['all', 'Todas'],
];

// [I18N-EXEMPT: panel interno del dueño, solo español]
const ETIQUETAS_TIPO = {
    missing_food: 'Alimento nuevo',
    branded_product: 'Producto de marca',
    nutrition_correction: 'Corrección nutricional',
};

// [I18N-EXEMPT: panel interno del dueño, solo español]
const ETIQUETAS_ESTADO = {
    pending: 'Pendiente',
    approved: 'Aprobada',
    rejected: 'Rechazada',
    duplicate: 'Duplicada',
};

// [I18N-EXEMPT: panel interno del dueño, solo español]
export default function AdminAlimentosGobernanza() {
    const [overview, setOverview] = useState(null);
    const [sugerencias, setSugerencias] = useState({ items: [], counts: {} });
    const [filtro, setFiltro] = useState('pending');
    const [cargando, setCargando] = useState(true);
    const [error, setError] = useState(null);
    const [auditando, setAuditando] = useState(false);
    const [ultimoAudit, setUltimoAudit] = useState(null);
    const [notasPorId, setNotasPorId] = useState({});
    const [procesandoId, setProcesandoId] = useState(null);

    const cargar = useCallback(async (estadoFiltro = filtro) => {
        setCargando(true);
        setError(null);
        try {
            const [resGov, resSug] = await Promise.all([
                fetchWithAuth('/api/admin/alimentos/gobernanza'),
                fetchWithAuth(`/api/admin/alimentos/sugerencias?status=${encodeURIComponent(estadoFiltro)}`),
            ]);
            if (!resGov.ok) throw new Error(`Error ${resGov.status} cargando gobernanza`);
            if (!resSug.ok) throw new Error(`Error ${resSug.status} cargando sugerencias`);
            const govData = await resGov.json();
            const sugData = await resSug.json();
            setOverview(govData);
            setSugerencias(sugData);
        } catch (err) {
            setError(err?.message || 'No se pudo cargar la gobernanza de alimentos.');
        } finally {
            setCargando(false);
        }
    }, [filtro]);

    useEffect(() => {
        cargar(filtro);
    }, [filtro, cargar]);

    const ejecutarAuditoria = async () => {
        setAuditando(true);
        setError(null);
        try {
            const res = await fetchWithAuth('/api/admin/alimentos/auditar', {
                method: 'POST',
                headers: CABECERA_ACCION,
                body: JSON.stringify({}),
            });
            if (!res.ok) throw new Error(`Error ${res.status} al ejecutar auditoría`);
            const data = await res.json();
            setUltimoAudit(data);
            await cargar(filtro);
        } catch (err) {
            setError(err?.message || 'No se pudo ejecutar la auditoría de calidad.');
        } finally {
            setAuditando(false);
        }
    };

    const revisarSugerencia = async (id, decision) => {
        setProcesandoId(id);
        setError(null);
        try {
            const note = String(notasPorId[id] || '').trim() || null;
            const res = await fetchWithAuth(`/api/admin/alimentos/sugerencias/${encodeURIComponent(id)}/revisar`, {
                method: 'POST',
                headers: CABECERA_ACCION,
                body: JSON.stringify({ decision, review_note: note }),
            });
            if (!res.ok) throw new Error(`Error ${res.status} al revisar sugerencia`);
            await res.json();
            await cargar(filtro);
        } catch (err) {
            setError(err?.message || 'No se pudo registrar la decisión.');
        } finally {
            setProcesandoId(null);
        }
    };

    const facts = overview?.facts || {};
    const counts = sugerencias?.counts || overview?.suggestion_counts || {};
    const recentRuns = overview?.recent_runs || [];
    const latestRun = recentRuns[0] || null;
    const items = sugerencias?.items || [];

    return (
        <section className={styles.seccion} aria-label="Gobernanza de la base de alimentos">
            <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', flexWrap: 'wrap', gap: '0.75rem', marginBottom: '1rem' }}>
                <div>
                    <h2 className={styles.seccionTitulo} style={{ margin: 0 }}>Cifras BD-9 y calidad continua (F12)</h2>
                    <p style={{ margin: '0.25rem 0 0', fontSize: '0.85rem', color: 'var(--text-muted)' }}>
                        Cifras calculadas directamente desde Neon · sugerencias privadas aisladas (BD-6).
                    </p>
                </div>
                <div style={{ display: 'flex', gap: '0.5rem', flexWrap: 'wrap' }}>
                    <button
                        type="button"
                        className={styles.boton}
                        onClick={() => cargar(filtro)}
                        disabled={cargando}
                    >
                        <RefreshCw size={14} aria-hidden="true" />
                        Recargar
                    </button>
                    <button
                        type="button"
                        className={styles.boton}
                        onClick={ejecutarAuditoria}
                        disabled={auditando}
                    >
                        <ShieldCheck size={14} aria-hidden="true" />
                        {auditando ? 'Auditando…' : 'Ejecutar auditoría ahora'}
                    </button>
                </div>
            </div>

            {error && (
                <div className={styles.estadoError} role="alert" style={{ marginBottom: '1rem' }}>
                    <p>{error}</p>
                </div>
            )}

            {cargando && !overview ? (
                <p className={styles.estado}>Cargando gobernanza de alimentos…</p>
            ) : (
                <>
                    <div className={styles.rejilla} style={{ marginBottom: '1.25rem' }}>
                        <div className={styles.bloque}>
                            <div className={styles.tarjetas}>
                                <div className={styles.tarjeta}>
                                    <span className={styles.tarjetaEtiqueta}>Alimentos activos (BD-9)</span>
                                    <strong className={styles.tarjetaValor}>{formatNumber(Number(facts.total_foods || 0))}</strong>
                                </div>
                                <div className={styles.tarjeta}>
                                    <span className={styles.tarjetaEtiqueta}>Genéricos</span>
                                    <strong className={styles.tarjetaValor}>{formatNumber(Number(facts.generic_foods || 0))}</strong>
                                </div>
                                <div className={styles.tarjeta}>
                                    <span className={styles.tarjetaEtiqueta}>Panel nutricional activo</span>
                                    <strong className={styles.tarjetaValor}>{facts.panel_nutrients_total ?? 50} nutrientes</strong>
                                </div>
                                <div className={styles.tarjeta}>
                                    <span className={styles.tarjetaEtiqueta}>Productos de marca</span>
                                    <strong className={styles.tarjetaValor}>{formatNumber(Number(facts.branded_products || 0))}</strong>
                                </div>
                                <div className={styles.tarjeta}>
                                    <span className={styles.tarjetaEtiqueta}>Valores de nutrientes</span>
                                    <strong className={styles.tarjetaValor}>{formatNumber(Number(facts.nutrient_values || 0))}</strong>
                                </div>
                            </div>
                        </div>
                    </div>

                    <div className={styles.bloque} style={{ marginBottom: '1.25rem' }}>
                        <h3 className={styles.bloqueTitulo}>
                            Auditor automático de calidad
                            {latestRun && (
                                <span style={{ marginLeft: '0.6rem', fontSize: '0.8rem', fontWeight: 500, color: 'var(--text-muted)' }}>
                                    Última corrida: {latestRun.status} · anomalías: {latestRun.anomalies_total} · vía {latestRun.triggered_by}
                                </span>
                            )}
                        </h3>

                        {ultimoAudit?.checks ? (
                            <div className={styles.tablaScroll}>
                                <table className={styles.tabla}>
                                    <thead>
                                        <tr>
                                            <th>Check</th>
                                            <th>Estado</th>
                                            <th>Anomalías</th>
                                            <th>Explicadas</th>
                                        </tr>
                                    </thead>
                                    <tbody>
                                        {ultimoAudit.checks.map((c) => (
                                            <tr key={c.id}>
                                                <td>{c.title}</td>
                                                <td>{c.status}</td>
                                                <td>{c.anomalies_count}</td>
                                                <td>{c.explained_count || 0}</td>
                                            </tr>
                                        ))}
                                    </tbody>
                                </table>
                            </div>
                        ) : (
                            <p style={{ margin: '0.5rem 0 0', fontSize: '0.85rem', color: 'var(--text-muted)' }}>
                                {(overview?.open_alerts || []).length === 0
                                    ? 'Sin alertas activas de calidad en la base de alimentos.'
                                    : `${overview.open_alerts.length} alerta(s) de calidad abiertas en revisión.`}
                            </p>
                        )}
                    </div>

                    <div className={styles.bloque}>
                        <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', flexWrap: 'wrap', gap: '0.5rem', marginBottom: '0.75rem' }}>
                            <h3 className={styles.bloqueTitulo} style={{ margin: 0 }}>
                                Cola privada de sugerencias (BD-6)
                            </h3>
                            <span style={{ fontSize: '0.82rem', color: 'var(--text-muted)' }}>
                                Pendientes: {counts.pending || 0} · Aprobadas: {counts.approved || 0} · Rechazadas: {counts.rejected || 0}
                            </span>
                        </div>

                        <div style={{ display: 'flex', gap: '0.4rem', flexWrap: 'wrap', marginBottom: '0.9rem' }}>
                            {FILTROS_SUGERENCIA.map(([key, label]) => (
                                <button
                                    key={key}
                                    type="button"
                                    className={filtro === key ? `${styles.rango} ${styles.rangoActivo}` : styles.rango}
                                    aria-pressed={filtro === key}
                                    onClick={() => setFiltro(key)}
                                >
                                    {label}
                                </button>
                            ))}
                        </div>

                        {items.length === 0 ? (
                            <p style={{ fontSize: '0.86rem', color: 'var(--text-muted)', margin: 0 }}>
                                No hay sugerencias en este estado.
                            </p>
                        ) : (
                            <div style={{ display: 'grid', gap: '0.75rem' }}>
                                {items.map((item) => (
                                    <div
                                        key={item.id}
                                        style={{
                                            border: '1px solid var(--border)',
                                            borderRadius: '12px',
                                            padding: '0.85rem',
                                            background: 'var(--bg-card)',
                                        }}
                                    >
                                        <div style={{ display: 'flex', justifyContent: 'space-between', gap: '0.5rem', flexWrap: 'wrap' }}>
                                            <div>
                                                <strong>{item.suggested_name}</strong>
                                                {item.brand ? ` · ${item.brand}` : ''}
                                                <div style={{ fontSize: '0.8rem', color: 'var(--text-muted)' }}>
                                                    {ETIQUETAS_TIPO[item.kind] || item.kind}
                                                    {item.barcode ? ` · GTIN ${item.barcode}` : ''}
                                                    {item.country_code ? ` · ${item.country_code}` : ''}
                                                    {item.kcal_per_100g != null ? ` · ${item.kcal_per_100g} kcal/100g` : ''}
                                                </div>
                                            </div>
                                            <span style={{ fontSize: '0.78rem', fontWeight: 600 }}>
                                                {ETIQUETAS_ESTADO[item.status] || item.status}
                                            </span>
                                        </div>

                                        {item.notes && (
                                            <p style={{ margin: '0.45rem 0 0', fontSize: '0.82rem' }}>
                                                {item.notes}
                                            </p>
                                        )}

                                        {item.status === 'pending' && (
                                            <div style={{ display: 'flex', gap: '0.5rem', flexWrap: 'wrap', marginTop: '0.65rem', alignItems: 'center' }}>
                                                <input
                                                    type="text"
                                                    aria-label={`Nota de revisión para ${item.suggested_name}`}
                                                    placeholder="Nota de revisión (opcional)"
                                                    value={notasPorId[item.id] || ''}
                                                    onChange={(e) => setNotasPorId((prev) => ({ ...prev, [item.id]: e.target.value }))}
                                                    style={{
                                                        flex: '1 1 200px',
                                                        padding: '0.4rem 0.6rem',
                                                        borderRadius: '8px',
                                                        border: '1px solid var(--border)',
                                                        background: 'var(--bg-page)',
                                                        color: 'var(--text-main)',
                                                    }}
                                                />
                                                <button
                                                    type="button"
                                                    className={styles.boton}
                                                    disabled={procesandoId === item.id}
                                                    onClick={() => revisarSugerencia(item.id, 'approved')}
                                                >
                                                    Aprobar
                                                </button>
                                                <button
                                                    type="button"
                                                    className={styles.boton}
                                                    disabled={procesandoId === item.id}
                                                    onClick={() => revisarSugerencia(item.id, 'rejected')}
                                                >
                                                    Rechazar
                                                </button>
                                                <button
                                                    type="button"
                                                    className={styles.boton}
                                                    disabled={procesandoId === item.id}
                                                    onClick={() => revisarSugerencia(item.id, 'duplicate')}
                                                >
                                                    Duplicada
                                                </button>
                                            </div>
                                        )}
                                    </div>
                                ))}
                            </div>
                        )}
                    </div>
                </>
            )}
        </section>
    );
}
