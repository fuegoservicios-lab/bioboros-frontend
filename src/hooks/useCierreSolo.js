// [P1-PLAN-LOTE-1193 · 2026-11-28] Un panel que se cierra solo tras `ms` SIN usarlo (el dueño: «no quiero que el
// historial esté abierto más de 15 segundos»; acordamos 10 s SIN uso). Cualquier uso DENTRO del panel (mover el ratón, tocar, desplazar,
// teclear, enfocar) vuelve a contar desde cero: así no se cierra mientras eliges un chat, pero tampoco se queda abierto
// si te olvidas de él. `pausa` lo detiene (p. ej. con la confirmación de borrar un chat abierta). Con `conEscape`,
// Escape también lo cierra.
import { useEffect, useRef } from 'react';

// [P1-PLAN-LOTE-1196] 6 s (el dueño: «cuánto le falta de los 6 segundos»), con una barra que lo enseña.
export const CIERRE_HISTORIAL_MS = 6000;
const USOS = ['pointermove', 'pointerdown', 'wheel', 'keydown', 'focusin', 'touchstart', 'scroll'];

export function useCierreSolo({ abierto, ref, cerrar, ms = CIERRE_HISTORIAL_MS, pausa = false, conEscape = false }) {
    const cerrarRef = useRef(cerrar);
    useEffect(() => { cerrarRef.current = cerrar; }, [cerrar]);

    useEffect(() => {
        const panel = ref?.current || null;
        // [P1-PLAN-LOTE-1196] La barra del tiempo que queda (`[data-barra-cierre]` dentro del panel, si la hay). Se
        // reinicia tocando el DOM, no con estado: el ratón la reinicia decenas de veces por segundo y un setState
        // redibujaría el chat entero cada vez.
        const barra = panel?.querySelector?.('[data-barra-cierre]') || null;
        const arrancarBarra = () => {
            if (!barra) return;
            barra.style.animation = 'none';
            void barra.offsetWidth;   // reflujo: sin él el navegador no reinicia la misma animación
            barra.style.animation = '';
            barra.style.animationDuration = `${ms}ms`;
            barra.dataset.corriendo = 'true';
        };
        const pararBarra = () => { if (barra) { barra.style.animation = 'none'; delete barra.dataset.corriendo; } };
        if (!abierto || pausa) { pararBarra(); return undefined; }
        let reloj = setTimeout(() => cerrarRef.current(), ms);
        arrancarBarra();
        const reiniciar = () => {
            clearTimeout(reloj);
            reloj = setTimeout(() => cerrarRef.current(), ms);
            arrancarBarra();
        };
        USOS.forEach((tipo) => panel?.addEventListener(tipo, reiniciar, { passive: true, capture: true }));
        const alTeclear = (e) => { if (e.key === 'Escape') cerrarRef.current(); };
        if (conEscape) document.addEventListener('keydown', alTeclear);
        return () => {
            clearTimeout(reloj);
            pararBarra();
            USOS.forEach((tipo) => panel?.removeEventListener(tipo, reiniciar, { capture: true }));
            if (conEscape) document.removeEventListener('keydown', alTeclear);
        };
    }, [abierto, pausa, ms, ref, conEscape]);
}
