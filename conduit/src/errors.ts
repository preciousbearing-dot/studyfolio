export type FailureKind =
  | 'rate_limited'
  | 'quota_exhausted'
  | 'overloaded'
  | 'timeout'
  | 'network'
  | 'auth'
  | 'invalid_request'
  | 'context_length'
  | 'model_unavailable'
  | 'server_error'
  | 'bad_response'
  /** It answered, but with nothing in it (often: all of its allowance went on thinking). */
  | 'empty_answer'
  | 'content_filter'
  | 'aborted'
  | 'unknown';

/** What else a refusal told us, for the quota ledger. */
export interface LimitHint {
  scope: 'minute' | 'day';
  /** The limit itself, when it was named. */
  limits?: { rpm?: number; rpd?: number; tpm?: number; tpd?: number };
}

export interface ProviderErrorOptions {
  limit?: LimitHint;
  /** A request field this provider does not take (it can be sent again without it). */
  badParam?: string;
  status?: number;
  retryAfterMs?: number;
  cause?: unknown;
}

/** A failure talking to an upstream provider, already classified. */
export class ProviderError extends Error {
  kind: FailureKind;
  status: number | undefined;
  retryAfterMs: number | undefined;
  limit: LimitHint | undefined;
  badParam: string | undefined;

  constructor(message: string, kind: FailureKind, opts: ProviderErrorOptions = {}) {
    super(message, opts.cause === undefined ? undefined : { cause: opts.cause });
    this.name = 'ProviderError';
    this.kind = kind;
    this.status = opts.status;
    this.retryAfterMs = opts.retryAfterMs;
    this.limit = opts.limit;
    this.badParam = opts.badParam;
  }
}

/** Failures that are worth retrying on the same model after a short backoff. */
export const RETRY_SAME_MODEL: ReadonlySet<FailureKind> = new Set<FailureKind>([
  'network',
  'timeout',
  'overloaded',
  'server_error',
  'bad_response',
]);

/** Maps an HTTP failure from a provider to a FailureKind. */
export function classifyHttpFailure(status: number, body: string): FailureKind {
  const text = body.toLowerCase();
  if (status === 403 && /moderation|flagged/.test(text)) return 'content_filter';
  if (status === 401 || status === 403) return 'auth';
  // Gemini answers a wrong key with 400.
  if (status === 400 && /api[_ ]?key[_ ](not valid|invalid|expired)|api key not found/.test(text)) return 'auth';
  if ((status === 400 || status === 410) && /decommissioned|(model|models\/)[^.]{0,80}(not found|does not exist|no longer|not supported|is not available)/.test(text)) return 'model_unavailable';
  // The provider could not make its own model keep to the JSON shape.
  if (status === 400 && /json_validate_failed|failed to (generate|validate) json/.test(text)) return 'bad_response';
  if (status === 402) return 'quota_exhausted';
  if (status === 404) return text.includes('model') ? 'model_unavailable' : 'invalid_request';
  if (status === 408 || status === 504) return 'timeout';
  if (status === 429) {
    return /per[- _]?day|perday|daily|billing|tokens per day/.test(text)
      ? 'quota_exhausted'
      : 'rate_limited';
  }
  const contextHint =
    /context.{0,24}(length|window)|maximum context|too many tokens|reduce the length|token limit|prompt is too long/.test(
      text,
    );
  if (status === 413) return 'context_length';
  if ((status === 400 || status === 422) && contextHint) return 'context_length';
  if (status === 400 || status === 422) {
    return /content.?(filter|policy)|blocked.{0,20}safety|safety.{0,20}(block|setting|policy|system)/.test(text) ? 'content_filter' : 'invalid_request';
  }
  if (status === 503 || status === 529) return 'overloaded';
  if (status >= 500) return 'server_error';
  return 'unknown';
}

export function toProviderError(error: unknown, callerSignal?: AbortSignal): ProviderError {
  if (error instanceof ProviderError) return error;
  const name = (error as { name?: string } | null)?.name;
  if (callerSignal?.aborted || name === 'AbortError') {
    return new ProviderError('Request aborted', 'aborted', { cause: error });
  }
  const message = error instanceof Error ? error.message : String(error);
  return new ProviderError(message.slice(0, 300), 'unknown', { cause: error });
}

/** An error the gateway reports to its own caller (mapped to an HTTP status by the server). */
export class ConduitError extends Error {
  status: number;
  code: string;
  details: unknown;
  retryAfterMs: number | undefined;

  constructor(status: number, code: string, message: string, details?: unknown, retryAfterMs?: number) {
    super(message);
    this.name = 'ConduitError';
    this.status = status;
    this.code = code;
    this.details = details;
    this.retryAfterMs = retryAfterMs;
  }
}
