/**
 * Sous-ensemble typé de la capacité `mcp` de l'artifact (contrat 0.2.110, source :
 * `describe_capabilities('mcp')`), limité à ce que l'agenda utilise. Étend `ClaudeCapabilityMap`
 * par fusion de déclarations.
 */

export interface McpError {
  /** Code stable ; un code inconnu se traite comme `upstream_error`. */
  code: string;
  server?: string;
  message: string;
  /** Présent et `true` seulement si une nouvelle tentative automatique peut réussir. */
  retryable?: boolean;
  retryAfterMs?: number;
  result?: unknown;
}

export interface McpContentBlock {
  type: string;
  text?: string;
}

export interface McpCallToolResult {
  content: McpContentBlock[];
  structuredContent?: unknown;
  /** Charge JSON : `structuredContent`, sinon le premier bloc texte analysé. */
  payload?: unknown;
  /** Présent seulement si le résultat vient du cache : `storedAt` = production (ms). */
  cache?: { storedAt: number; revalidating: boolean };
}

export interface McpCallToolOptions {
  cache?: false | { staleTime?: number; gcTime?: number; refresh?: boolean };
  signal?: AbortSignal;
}

export type McpWatchEvent = { type: 'data'; result: McpCallToolResult } | { type: 'error'; error: McpError };

export interface McpNamespace {
  callTool(server: string, tool: string, input?: unknown, options?: McpCallToolOptions): Promise<McpCallToolResult>;
  watchTool(
    server: string,
    tool: string,
    input: unknown,
    handler: (event: McpWatchEvent) => void,
    options?: { cache?: { staleTime?: number; gcTime?: number }; refetchInterval?: number },
  ): () => void;
  invalidate(server?: string, tool?: string, input?: unknown): Promise<void>;
}

declare global {
  interface ClaudeCapabilityMap {
    mcp: McpNamespace;
  }
}

/** Forme de rejet `mcp` (sinon : erreur inattendue). */
export function asMcpError(e: unknown): McpError | null {
  if (typeof e !== 'object' || e === null) return null;
  const { code, message } = e as { code?: unknown; message?: unknown };
  if (typeof code !== 'string') return null;
  return { ...(e as McpError), message: typeof message === 'string' ? message : '' };
}
