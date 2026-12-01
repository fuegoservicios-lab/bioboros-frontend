/**
 * Puente ESM hacia `config/api.ts` para que los módulos estrictos de `src/features/`
 * consuman `fetchWithAuth` sin arrastrar helpers legacy de `api.ts` al chequeo estricto
 * ni alterar sus firmas inspeccionadas por tests estáticos.
 */
export { fetchWithAuth } from '../../config/api';
