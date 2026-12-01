/**
 * [Fase 1 — Contratos OpenAPI] Helpers de tipo sobre `openapi.d.ts` generado desde FastAPI.
 *
 * Permite tipar rutas, request bodies, query params y responses directamente contra el esquema
 * real del backend sin duplicar interfaces a mano.
 */
import type { components, paths } from './openapi';

export type ApiPaths = paths;
export type ApiSchemas = components['schemas'];
export type ApiPath = keyof paths;
export type HttpMethod = 'get' | 'post' | 'put' | 'patch' | 'delete';

export type ApiMethodFor<P extends ApiPath> = {
  [M in HttpMethod]: NonNullable<paths[P][M]> extends never ? never : M;
}[HttpMethod];

type _Operation<P extends ApiPath, M extends HttpMethod> =
  M extends keyof paths[P] ? Exclude<paths[P][M], never | undefined> : never;

export type ApiRequestBody<P extends ApiPath, M extends HttpMethod> =
  _Operation<P, M> extends { requestBody?: infer RB }
    ? NonNullable<RB> extends { content: { 'application/json': infer Body } }
      ? Body
      : undefined
    : undefined;

export type ApiResponseBody<
  P extends ApiPath,
  M extends HttpMethod,
  Status extends number = 200,
> = _Operation<P, M> extends { responses: infer R }
  ? Status extends keyof R
    ? R[Status] extends { content: { 'application/json': infer Body } }
      ? Body
      : unknown
    : unknown
  : unknown;

export type ApiQueryParams<P extends ApiPath, M extends HttpMethod> =
  _Operation<P, M> extends { parameters: { query?: infer Q } }
    ? NonNullable<Q>
    : never;
