// [P1-PLAN-LOTE-1195 · 2026-11-28] UN interruptor para la puerta del modo invitado («Probar sin cuenta» en el login y la
// ruta `/probar` que enlaza el landing). El dueño: «ocultemos esto por ahora, el generador de planes lo tenemos en beta y
// en fases de pruebas». CERRADA por defecto; se abre sin tocar código con `VITE_MODO_INVITADO=true` en el build.
//
// Solo cierra la ENTRADA: quien ya era invitado conserva su plan de muestra, y la hoja «Guarda tu plan» y la adopción del
// plan al crear la cuenta siguen igual.
export const MODO_INVITADO_ABIERTO = String(import.meta.env?.VITE_MODO_INVITADO || '').toLowerCase() === 'true';
