export type AuthFetchOptions = RequestInit & { timeout?: number };

export declare function fetchWithAuth(url: string, options?: AuthFetchOptions): Promise<Response>;
