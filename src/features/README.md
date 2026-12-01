# frontend/src/features/ — Módulos por feature (Bioboros)

Convención para nuevo código y extracción progresiva de páginas grandes (`Dashboard.jsx`, `AgentPage.jsx`, `History.jsx`, `Settings.jsx`, `AssessmentContext.jsx`):

- Cada feature nueva o desacoplada vive bajo `frontend/src/features/<feature>/`.
- **Regla de TypeScript estricto (Fase 1)**: todo módulo nuevo o extraído bajo `src/features/**` nace en `.ts` / `.tsx` con `strict: true` (verificado en `npm run typecheck` via `tsconfig.strict.json`), manteniendo fachadas en sus rutas históricas solo si algún test inspecciona el fichero anterior.
- **Contratos OpenAPI del backend**: regenerar con `npm run api:types` (`src/types/openapi.d.ts` + `src/types/api-contracts.d.ts`) y consumir con [`api/typedFetch.ts`](./api/typedFetch.ts).
- Features actuales:
  - [`api/typedFetch.ts`](./api/typedFetch.ts) — wrapper HTTP tipado sobre `fetchWithAuth` y contratos OpenAPI.
  - [`billing/revenuecat.ts`](./billing/revenuecat.ts) — compras e integración StoreKit 2 / RevenueCat para iOS (TS estricto).
  - [`coach/`](./coach/index.js) — carga progresiva/caché de imágenes del Coach y Markdown memorizado.
  - [`food-logging/`](./food-logging/index.js) — búsqueda indexada de alimentos y registro manual rápido.
