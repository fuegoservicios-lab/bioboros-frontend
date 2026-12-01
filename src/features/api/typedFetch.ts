/**
 * [Fase 1 — Contratos OpenAPI] Cliente HTTP tipado sobre `fetchWithAuth` y `openapi.d.ts`.
 *
 * Valida en tiempo de compilación que cada ruta y body JSON pertenezcan al contrato real del
 * backend FastAPI, manteniendo intactos JWT, `X-MF-Session`, `X-Bioboros-IAP`, timeouts y el
 * flujo global 428 de consentimiento IA de `config/api.ts`.
 */
import { fetchWithAuth, type AuthFetchOptions } from './authFetchBridge';
export type ApiRequestOptions = AuthFetchOptions;
import type {
    ApiMethodFor,
    ApiPath,
    ApiPaths,
    ApiQueryParams,
    ApiRequestBody,
    ApiResponseBody,
    ApiSchemas,
    HttpMethod,
} from '../../types/api-contracts';

export type { ApiMethodFor, ApiPath, ApiPaths, ApiQueryParams, ApiRequestBody, ApiResponseBody, ApiSchemas, HttpMethod };

export class ApiHttpError extends Error {
    readonly status: number;
    readonly detail: string;
    readonly payload: unknown;

    constructor(status: number, detail: string, payload: unknown = null) {
        super(detail);
        this.name = 'ApiHttpError';
        this.status = status;
        this.detail = detail;
        this.payload = payload;
    }
}

export interface TypedRequestInit<
    P extends ApiPath,
    M extends HttpMethod,
> extends Omit<ApiRequestOptions, 'body' | 'method'> {
    method?: Uppercase<M> | M;
    body?: ApiRequestBody<P, M> extends undefined
        ? ApiRequestBody<P, M> | Record<string, never> | undefined
        : ApiRequestBody<P, M>;
    fallbackError?: string;
}

function extractErrorDetail(payload: unknown, fallback: string): string {
    if (payload && typeof payload === 'object') {
        const record = payload as Record<string, unknown>;
        if (typeof record.detail === 'string' && record.detail.trim()) {
            return record.detail;
        }
        if (typeof record.message === 'string' && record.message.trim()) {
            return record.message;
        }
    }
    return fallback;
}

async function executeTypedJson<TResp>(
    path: ApiPath,
    method: HttpMethod | Uppercase<HttpMethod> | undefined,
    body: unknown,
    headers: HeadersInit | undefined,
    fallbackError: string,
    rest: Omit<ApiRequestOptions, 'body' | 'method' | 'headers'>,
): Promise<TResp> {
    const resolvedHeaders = new Headers(headers);
    if (body !== undefined && !resolvedHeaders.has('Content-Type')) {
        resolvedHeaders.set('Content-Type', 'application/json');
    }

    const requestOptions: ApiRequestOptions = {
        ...rest,
        headers: resolvedHeaders,
        ...(method !== undefined ? { method: String(method).toUpperCase() } : {}),
        ...(body !== undefined ? { body: JSON.stringify(body) } : {}),
    };

    const response = await fetchWithAuth(String(path), requestOptions);
    const payload: unknown = await response.json().catch(() => ({}));
    if (!response.ok) {
        throw new ApiHttpError(response.status, extractErrorDetail(payload, fallbackError), payload);
    }
    return payload as TResp;
}

export async function fetchTypedJson<
    P extends ApiPath,
    M extends ApiMethodFor<P> = ApiMethodFor<P>,
    TResp = ApiResponseBody<P, M>,
>(
    path: P,
    options?: TypedRequestInit<P, M>,
): Promise<TResp> {
    const { body, headers, method, fallbackError = `HTTP error calling ${String(path)}`, ...rest } = options ?? {};
    return executeTypedJson<TResp>(path, method, body, headers, fallbackError, rest);
}

export type ApiPostPath = {
    [K in ApiPath]: 'post' extends ApiMethodFor<K> ? K : never;
}[ApiPath];

export async function postTypedJson<
    P extends ApiPostPath,
    TResp = ApiResponseBody<P, 'post'>,
>(
    path: P,
    options?: Omit<TypedRequestInit<P, 'post'>, 'method'>,
): Promise<TResp> {
    const { body, headers, fallbackError = `HTTP error calling ${String(path)}`, ...rest } = options ?? {};
    return executeTypedJson<TResp>(path, 'POST', body, headers, fallbackError, rest);
}
