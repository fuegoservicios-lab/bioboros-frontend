# AGENTS.md — frontend de Bioboros

Entrada para cualquier agente IA que trabaje en ESTE repo (la web, la PWA y las apps de iOS y Android). Las reglas
completas del producto viven en el `CLAUDE.md` del workspace y del repo del backend; aquí va lo que se rompe desde el
frontend. Antes se llamaba *MealfitRD*: las claves `mealfit_*` de almacenamiento y los eventos `mealfit:*` **no se
renombran**.

## Stack

React 19 + Vite · Capacitor (iOS `com.bioboros.app` y Android, con actualizaciones OTA) · Neon Auth vía
`@neondatabase/neon-js` (`src/supabase.js` es un adaptador; Supabase ya no existe).

## Reglas que más se rompen

- **El frontend no escribe en la base de datos**: todo dato pasa por endpoints del backend.
- **Un solo gate de plataforma**: `src/config/platform.js` (nativo vs web, comercio oculto en iOS). Es el único
  módulo que importa `@capacitor/core`.
- **En la app nativa, las llamadas directas a Neon Auth** salen con `Origin: capacitor://localhost` y Neon las
  rechaza: usar la pila nativa (`nativeHttpPost`), como `authClient.sendEmailOtp`.
- **i18n propio, 5 idiomas** (es-DO base, en-US, pt-BR, fr-FR, it-IT): la clave ES el texto en español; no crees
  `es-DO.json`; tras cambiar un texto corre `npm run i18n:check`. **Los nombres de alimentos no se traducen** (el
  motor los usa como identidad; cambiará con la fase F6 de la base de alimentos).
- **Francés**: espacio fino irrompible (U+202F) antes de `?`, `!`, `;` y entre cifra y `%`; irrompible (U+00A0)
  antes de `:` y dentro de « ». Lo vigila `src/__tests__/tipografia.p3_i18n_fr.test.js`.
- **Estilo**: lee [`docs/diseno/ESTILO.md`](docs/diseno/ESTILO.md) antes de maquetar (tokens, escala de letra,
  botón `components/ui/Button`, iconos `lucide-react`). Los techos del sistema de diseño (colores y
  tamaños sueltos que solo pueden bajar) los vigilan `src/__tests__/lote1063`-`lote1067`.
- **`console.log/warn/info/debug` se eliminan en producción**; `console.error` se conserva (lo recoge Sentry).
- **UTF-8 sin BOM y finales de línea LF** (cuidado con `Set-Content`/`Out-File` en PowerShell).

## Comprobar y desplegar

```powershell
npx vitest run src/__tests__/<archivo>     # dirigido
npm test                                   # completa
npm run i18n:check
npm run build
```

**Despliegue (solo si el usuario lo pide explícitamente)** desde la raíz del workspace: `.\deploy-mealfit.ps1 all` (web + paquete OTA para las apps). Un cambio en
plugins nativos o en `capacitor.config.ts` necesita binario nuevo, no basta la OTA. Más documentación en `docs/`
(p. ej. `docs/gates_de_ci.md`).
