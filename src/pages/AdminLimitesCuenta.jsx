// frontend/src/pages/AdminLimitesCuenta.jsx
// [P1-PLAN-LOTE-1188 · 2026-11-27] «Plan y límites» de una cuenta (pedido del dueño: «algo limpio que me diga la
// cantidad exacta de mensajes del coach y límites en todo, y poder personalizarlo a mi gusto»). Cada fila es un tope
// que el servidor APLICA (no uno decorativo): cuánto lleva, la barra y el tope, editable en el sitio. Lo que no se
// personaliza sigue al plan; «Volver al del plan» quita lo personalizado. Cada cambio queda en el rastro del equipo.
import { useEffect, useRef, useState } from 'react';
import { Camera, CalendarRange, Check, Clock, DollarSign, MessageCircle, Mic, Pencil, RotateCcw, X } from 'lucide-react';
import { formatNumber } from '../i18n';
import { pedirAdmin } from '../utils/adminCuentas';
import styles from './AdminLimitesCuenta.module.css';

// [I18N-EXEMPT: panel interno del dueño, solo español]
export const CLAVES_ESENCIALES = ['coach_mes', 'generacion_mes', 'fotos_dia', 'usd_mes'];

export const FILAS_DE_TOPES = {
    coach_mes: { nombre: 'Mensajes del coach', periodo: 'este mes', icono: MessageCircle },
    coach_dia: { nombre: 'Mensajes del coach', periodo: 'últimas 24 horas', icono: MessageCircle },
    generacion_mes: { nombre: 'Planes con IA', periodo: 'este mes', icono: CalendarRange },
    fotos_dia: { nombre: 'Fotos analizadas', periodo: 'últimas 24 horas', icono: Camera },
    voz_min_mes: { nombre: 'Voz en vivo', periodo: 'minutos este mes', icono: Mic, decimales: 1 },
    voz_min_sesion: { nombre: 'Duración de cada llamada de voz', periodo: 'minutos por llamada', icono: Clock, sinUso: true },
    usd_mes: { nombre: 'Gasto de IA', periodo: 'todo, este mes', icono: DollarSign, dinero: true },
    usd_dia: { nombre: 'Gasto de IA del coach y fotos', periodo: 'últimas 24 horas', icono: DollarSign, dinero: true },
};

// [I18N-EXEMPT: panel interno del dueño, solo español]
const TEXTOS = {
    sinLimites: 'Cuenta de administración: no tiene límites.',
    deTope: (u, t) => `${u} de ${t}`,
    quedan: (n) => `quedan ${n}`,
    agotado: 'agotado',
    deRegalo: (n) => `incluye +${n} de regalo`,
    delPlan: 'Del plan',
    personalizado: 'Personalizado',
    planEra: (n) => `el del plan: ${n}`,
    editar: (nombre) => `Cambiar el límite de ${nombre}`,
    guardar: 'Guardar',
    cancelar: 'Cancelar',
    volverAlPlan: 'Volver al del plan',
    guardando: 'Guardando…',
    rango: (max) => `Escribe un número entre 0 y ${max}.`,
    ayuda: 'Toca un límite para cambiarlo solo para esta cuenta. Enter guarda, Esc cancela. Los regalos se suman encima.',
    ajusteAvanzado: (n) => (n > 0 ? `Ajuste avanzado (${n} personalizados)` : 'Ajuste avanzado'),
    ocultarAvanzado: 'Ocultar ajuste avanzado',
};

const fmt = (fila, v) => {
    if (v === null || v === undefined) return '—';
    const conf = FILAS_DE_TOPES[fila.clave] || {};
    if (conf.dinero) return `US$ ${Number(v).toFixed(2)}`;
    const n = Number(v);
    return formatNumber(conf.decimales ? Math.round(n * 10) / 10 : Math.round(n));
};

function nivelDe(usado, limite) {
    if (!(limite > 0)) return usado > 0 ? 'lleno' : 'normal';
    const pct = usado / limite;
    return pct >= 1 ? 'lleno' : (pct >= 0.8 ? 'alto' : 'normal');
}

function FilaDeTope({ fila, userId, onCambio }) {
    const conf = FILAS_DE_TOPES[fila.clave] || { nombre: fila.clave, periodo: '' };
    const Icono = conf.icono || Clock;
    const [editando, setEditando] = useState(false);
    const [valor, setValor] = useState('');
    const [guardando, setGuardando] = useState(false);
    const [error, setError] = useState(null);
    const refCampo = useRef(null);
    const personalizado = fila.personalizado !== null && fila.personalizado !== undefined;
    const tope = personalizado ? fila.personalizado : fila.del_plan;

    useEffect(() => {
        if (editando) refCampo.current?.select?.();
    }, [editando]);

    const abrir = () => {
        setValor(String(tope ?? ''));
        setError(null);
        setEditando(true);
    };
    const cerrar = () => {
        if (guardando) return;
        setEditando(false);
        setError(null);
    };

    const enviar = async (nuevo) => {
        setGuardando(true);
        setError(null);
        try {
            const datos = await pedirAdmin(`/api/admin/cuentas/${encodeURIComponent(userId)}/topes`, { clave: fila.clave, valor: nuevo });
            setEditando(false);
            onCambio?.(datos?.cuenta || null);
        } catch (err) {
            setError(err?.message || 'No se pudo guardar; no se hizo ningún cambio.');   // [I18N-EXEMPT: panel interno del dueño]
        } finally {
            setGuardando(false);
        }
    };

    const guardar = () => {
        const limpio = String(valor).replace(',', '.').trim();
        const n = Number(limpio);
        if (limpio === '' || !Number.isFinite(n) || n < 0 || n > fila.maximo) {
            setError(TEXTOS.rango(formatNumber(fila.maximo)));
            return;
        }
        if (!personalizado && n === Number(fila.del_plan)) {   // escribir el del plan no personaliza nada
            setEditando(false);
            return;
        }
        enviar(n);
    };

    const alTeclear = (e) => {
        if (e.key === 'Enter') { e.preventDefault(); guardar(); }
        if (e.key === 'Escape') { e.preventDefault(); cerrar(); }
    };

    const usado = Number(fila.usado) || 0;
    const limite = Number(fila.limite) || 0;
    const nivel = nivelDe(usado, limite);
    const pct = limite > 0 ? Math.min(100, (usado / limite) * 100) : (usado > 0 ? 100 : 0);
    const queda = Math.max(0, limite - usado);

    return (
        <li className={styles.fila} data-personalizado={personalizado ? 'true' : undefined} data-clave={fila.clave}>
            <div className={styles.que}>
                <span className={styles.icono} aria-hidden="true"><Icono size={16} strokeWidth={2.1} /></span>
                <span className={styles.queTexto}>
                    <span className={styles.nombre}>{conf.nombre}</span>
                    <span className={styles.periodo}>{conf.periodo}</span>
                </span>
            </div>

            <div className={styles.uso}>
                {conf.sinUso ? (
                    <span className={styles.usoNota}>{personalizado ? TEXTOS.planEra(fmt(fila, fila.del_plan)) : ' '}</span>
                ) : (
                    <>
                        <span className={styles.usoTexto}>
                            <strong>{fmt(fila, usado)}</strong>
                            {` de ${fmt(fila, limite)}`}
                            <span className={styles.queda} data-nivel={nivel}>
                                {` · ${queda > 0 ? TEXTOS.quedan(fmt(fila, queda)) : TEXTOS.agotado}`}
                            </span>
                        </span>
                        <span className={styles.carril} aria-hidden="true">
                            <span className={styles.barra} data-nivel={nivel} style={{ width: `${pct}%` }} />
                        </span>
                        {(fila.regalo > 0 || personalizado) && (
                            <span className={styles.usoNota}>
                                {[fila.regalo > 0 && TEXTOS.deRegalo(fmt(fila, fila.regalo)),
                                    personalizado && TEXTOS.planEra(fmt(fila, fila.del_plan))].filter(Boolean).join(' · ')}
                            </span>
                        )}
                    </>
                )}
            </div>

            <div className={styles.tope}>
                {editando ? (
                    <div className={styles.editor}>
                        <input
                            ref={refCampo}
                            className={styles.campo}
                            type="number"
                            inputMode="decimal"
                            min="0"
                            max={fila.maximo}
                            step={conf.dinero ? '0.05' : (conf.decimales ? '0.5' : '1')}
                            value={valor}
                            onChange={(e) => setValor(e.target.value)}
                            onKeyDown={alTeclear}
                            disabled={guardando}
                            aria-label={TEXTOS.editar(`${conf.nombre} (${conf.periodo})`)}
                            aria-invalid={error ? 'true' : undefined}
                        />
                        <button type="button" className={styles.iconoBoton} data-tono="si" onClick={guardar} disabled={guardando}
                            aria-label={TEXTOS.guardar} title={TEXTOS.guardar}>
                            <Check size={16} strokeWidth={2.5} aria-hidden="true" />
                        </button>
                        <button type="button" className={styles.iconoBoton} onClick={cerrar} disabled={guardando}
                            aria-label={TEXTOS.cancelar} title={TEXTOS.cancelar}>
                            <X size={16} strokeWidth={2.5} aria-hidden="true" />
                        </button>
                        {personalizado && (
                            <button type="button" className={styles.volverPlan} onClick={() => enviar(null)} disabled={guardando}>
                                <RotateCcw size={13} strokeWidth={2.3} aria-hidden="true" />
                                {TEXTOS.volverAlPlan}
                            </button>
                        )}
                    </div>
                ) : (
                    <button type="button" className={styles.valorBoton} onClick={abrir}
                        aria-label={`${TEXTOS.editar(`${conf.nombre} (${conf.periodo})`)}: ${fmt(fila, tope)}`}>
                        <span className={styles.valor}>{fmt(fila, tope)}</span>
                        <span className={styles.origen} data-tipo={personalizado ? 'personalizado' : 'plan'}>
                            {personalizado ? TEXTOS.personalizado : TEXTOS.delPlan}
                        </span>
                        <Pencil size={13} strokeWidth={2.2} className={styles.lapiz} aria-hidden="true" />
                    </button>
                )}
                {error && <p className={styles.error} role="alert">{error}</p>}
            </div>
        </li>
    );
}

function FilaSoloLectura({ fila }) {
    const conf = FILAS_DE_TOPES[fila.clave] || { nombre: fila.clave, periodo: '' };
    const Icono = conf.icono || Clock;
    const personalizado = fila.personalizado !== null && fila.personalizado !== undefined;
    const usado = Number(fila.usado) || 0;
    const limite = Number(fila.limite) || 0;
    const nivel = nivelDe(usado, limite);
    const pct = limite > 0 ? Math.min(100, (usado / limite) * 100) : (usado > 0 ? 100 : 0);
    const queda = Math.max(0, limite - usado);

    return (
        <li className={`${styles.fila} ${styles.filaSimple}`} data-personalizado={personalizado ? 'true' : undefined} data-clave={fila.clave}>
            <div className={styles.que}>
                <span className={styles.icono} aria-hidden="true"><Icono size={16} strokeWidth={2.1} /></span>
                <span className={styles.queTexto}>
                    <span className={styles.nombre}>{conf.nombre}</span>
                    <span className={styles.periodo}>{conf.periodo}</span>
                </span>
            </div>
            <div className={styles.uso}>
                <span className={styles.usoTexto}>
                    <strong>{fmt(fila, usado)}</strong>
                    {` de ${fmt(fila, limite)}`}
                    <span className={styles.queda} data-nivel={nivel}>
                        {` · ${queda > 0 ? TEXTOS.quedan(fmt(fila, queda)) : TEXTOS.agotado}`}
                    </span>
                </span>
                <span className={styles.carril} aria-hidden="true">
                    <span className={styles.barra} data-nivel={nivel} style={{ width: `${pct}%` }} />
                </span>
                {(fila.regalo > 0 || personalizado) && (
                    <span className={styles.usoNota}>
                        {[fila.regalo > 0 && TEXTOS.deRegalo(fmt(fila, fila.regalo)),
                            personalizado && TEXTOS.personalizado].filter(Boolean).join(' · ')}
                    </span>
                )}
            </div>
        </li>
    );
}

export default function AdminLimitesCuenta({ ficha, onCambio, simplificado = false }) {
    const [avanzado, setAvanzado] = useState(false);
    if (ficha?.es_admin) return <p className={styles.ayuda}>{TEXTOS.sinLimites}</p>;
    const filas = Array.isArray(ficha?.limites) ? ficha.limites : [];
    if (filas.length === 0) return null;

    if (simplificado && !avanzado) {
        const porClave = new Map(filas.map((f) => [f.clave, f]));
        const esenciales = CLAVES_ESENCIALES.map((k) => porClave.get(k)).filter(Boolean);
        const visibles = esenciales.length > 0 ? esenciales : filas.slice(0, 4);
        const personalizados = filas.filter((f) => f.personalizado !== null && f.personalizado !== undefined).length;
        return (
            <div className={styles.limites}>
                <ul className={styles.lista}>
                    {visibles.map((f) => <FilaSoloLectura key={f.clave} fila={f} />)}
                </ul>
                <div className={styles.pieAvanzado}>
                    <button type="button" className={styles.volverPlan} onClick={() => setAvanzado(true)}>
                        {TEXTOS.ajusteAvanzado(personalizados)}
                    </button>
                </div>
            </div>
        );
    }

    return (
        <div className={styles.limites}>
            <ul className={styles.lista}>
                {filas.map((f) => <FilaDeTope key={f.clave} fila={f} userId={ficha.user_id} onCambio={onCambio} />)}
            </ul>
            <div className={styles.pieAvanzado}>
                <p className={styles.ayuda}>{TEXTOS.ayuda}</p>
                {simplificado && (
                    <button type="button" className={styles.volverPlan} onClick={() => setAvanzado(false)}>
                        {TEXTOS.ocultarAvanzado}
                    </button>
                )}
            </div>
        </div>
    );
}
