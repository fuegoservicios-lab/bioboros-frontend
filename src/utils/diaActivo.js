// [P1-PLAN-LOTE-1145 · 2026-11-21] Pedir y elegir el día que el usuario vive (`/api/diary/dia-activo`); la regla vive en
// `backend/dia_extendido.py` y se aplica en `diaBiologico.js`. Si el día cambia, `mealfit:diary-changed` rehace el contador.
import { fetchWithAuth } from '../config/api';
import { fijarDiaActivo } from './diaBiologico';

const _avisarCambio = () => {
    try {
        window.dispatchEvent(new CustomEvent('mealfit:diary-changed', { detail: { source: 'dia-activo' } }));
    } catch { /* sin ventana: nada que avisar */ }
};

export async function pedirDiaActivo() {
    try {
        const tz = new Date().getTimezoneOffset();
        const r = await fetchWithAuth(`/api/diary/dia-activo?tzOffset=${tz}`);
        if (!r.ok) return null;
        const estado = await r.json();
        if (fijarDiaActivo(estado)) _avisarCambio();
        return estado;
    } catch {
        return null;
    }
}

// [P1-PLAN-LOTE-1197 · 2026-11-28] Uso REAL (ratón, teclas, toques, abrir la app): «estoy despierto» sin tener que
// escribir. Solo con la página VISIBLE y tras un gesto humano; como mucho una cada 5 min (el servidor lo vuelve a
// imponer). Una pestaña abierta toda la noche no mueve el ratón: el hueco de sueño sigue apareciendo.
export const USO_CADA_MS = 5 * 60 * 1000;
let _ultimoUso = 0;
export function _reiniciarUsoParaPruebas() { _ultimoUso = 0; }

export function marcarUso(ahora = Date.now()) {
    if (typeof document !== 'undefined' && document.visibilityState !== 'visible') return false;
    if (ahora - _ultimoUso < USO_CADA_MS) return false;
    _ultimoUso = ahora;
    // [P1-PLAN-LOTE-1220] el servidor decide el seguimiento de comida al abrir la app; si escribió, el chat se recarga
    fetchWithAuth('/api/diary/interaccion', { method: 'POST' })
        .then((r) => (r && r.ok && typeof r.json === 'function' ? r.json() : null))
        .then((d) => {
            if (d && d.coach && typeof window !== 'undefined') window.dispatchEvent(new Event('mealfit:refresh-chat'));
        })
        .catch(() => { /* sin red: la próxima vale */ });
    return true;
}

export async function elegirDiaActivo(accion) {
    const r = await fetchWithAuth('/api/diary/dia-activo', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ accion }),
    });
    if (!r.ok) throw new Error(`POST /api/diary/dia-activo → HTTP ${r.status}`);
    const estado = await r.json();
    fijarDiaActivo(estado);
    _avisarCambio();
    return estado;
}

