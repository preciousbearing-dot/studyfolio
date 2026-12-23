/**
 * Public types. The request/response shapes follow the OpenAI chat-completions
 * format so any OpenAI-compatible client can talk to Conduit unchanged.
 * Conduit-specific additions live under the `x_conduit` key.
 */

export type Capability = 'chat' | 'code' | 'reasoning' | 'vision' | 'tools' | 'json';
export type CostTier = 'free' | 'paid' | 'unknown';
export type CostMode = 'strict_free' | 'allow_paid';
export type Prefer = 'quality' | 'speed' | 'balanced';
export type Complexity = 'simple' | 'standard' | 'complex';

export interface TextPart {
  type: 'text';
  text: string;
}
export interface ImagePart {
  type: 'image_url';
  image_url: { url: string; detail?: string };
}
export type ContentPart = TextPart | ImagePart;

export interface ToolCall {
  id: string;
  type: 'function';
  function: { name: string; arguments: string };
}

export interface ChatMessage {
  role: 'system' | 'developer' | 'user' | 'assistant' | 'tool';
  content: string | ContentPart[] | null;
  name?: string;
  tool_calls?: ToolCall[];
  tool_call_id?: string;
}

export interface ToolDefinition {
  type: 'function';
  function: { name: string; description?: string; parameters?: Record<string, unknown> };
}

/** Per-request routing hints. Everything is optional. */
export interface ConduitRequestOptions {
  /** Defaults to `strict_free`. `allow_paid` also requires the caller (app) to be permitted. */
  costMode?: CostMode;
  /** Capabilities the chosen model MUST have (in addition to what is inferred). */
  capabilities?: Capability[];
  /** Restrict routing to these provider ids. */
  providers?: string[];
  excludeProviders?: string[];
  /** When a specific model is requested, allow falling back to other models. Default false. */
  fallback?: boolean;
  prefer?: Prefer;
  /** Opt in to response caching for non-deterministic (temperature != 0) requests. */
  cache?: boolean;
  noCache?: boolean;
}

export interface ChatRequest {
  /** `auto`, `auto-fast`, `auto-code`, `auto-reasoning`, `auto-long`, or `provider/model`. */
  model: string;
  messages: ChatMessage[];
  temperature?: number;
  top_p?: number;
  max_tokens?: number;
  max_completion_tokens?: number;
  stream?: boolean;
  stream_options?: { include_usage?: boolean };
  tools?: ToolDefinition[];
  tool_choice?: unknown;
  response_format?: { type: string; [key: string]: unknown };
  stop?: string | string[];
  seed?: number;
  user?: string;
  x_conduit?: ConduitRequestOptions;
  /** Unknown fields are passed through to the upstream provider untouched. */
  [extra: string]: unknown;
}

export interface Usage {
  prompt_tokens: number;
  completion_tokens: number;
  total_tokens: number;
}

export type FinishReason = 'stop' | 'length' | 'tool_calls' | 'content_filter' | 'function_call' | null;

export interface Choice {
  index: number;
  message: {
    role: 'assistant';
    content: string | null;
    tool_calls?: ToolCall[];
    refusal?: string | null;
  };
  finish_reason: FinishReason;
}

export interface ChatResponse {
  id: string;
  object: 'chat.completion';
  created: number;
  model: string;
  choices: Choice[];
  usage?: Usage;
  x_conduit?: RouteTrace;
}

export interface ChunkChoice {
  index: number;
  delta: {
    role?: 'assistant';
    content?: string | null;
    tool_calls?: unknown[];
    refusal?: string | null;
  };
  finish_reason: FinishReason;
}

export interface ChatChunk {
  id: string;
  object: 'chat.completion.chunk';
  created: number;
  model: string;
  choices: ChunkChoice[];
  usage?: Usage | null;
  x_conduit?: RouteTrace;
}

// ---------------------------------------------------------------- models

export interface ModelLimits {
  /** Requests per minute. */
  rpm?: number;
  /** Requests per rolling 24 hours. */
  rpd?: number;
  /** Tokens per minute (input and output together, as providers count them). */
  tpm?: number;
  /** Tokens per day. */
  tpd?: number;
}

export interface ModelInfo {
  /** Globally unique: `${provider}/${upstreamId}`. */
  id: string;
  provider: string;
  upstreamId: string;
  displayName?: string;
  capabilities: Capability[];
  contextWindow: number;
  maxOutputTokens: number;
  cost: CostTier;
  /**
   * Operator-configured quality prior, 1 (weak) to 5 (frontier). This is a hint,
   * not a measurement; unknown models default to a conservative 2.
   */
  tier: 1 | 2 | 3 | 4 | 5;
  limits?: ModelLimits;
  enabled: boolean;
  source: 'configured' | 'discovered';
  /** Largest input (estimated tokens) that is known to fit, learned from overflow errors. */
  observedMaxInput?: number;
  /**
   * For configured models only: the fields the operator set explicitly. When discovery also
   * knows the model, only these fields override it; everything else keeps the discovered value.
   * When absent, the entry is treated as a complete override.
   */
  explicit?: Array<keyof ModelInfo>;
}

/** The shape operators write in the config file for a model. */
export interface ModelConfig {
  id: string;
  free?: boolean;
  contextWindow?: number;
  maxOutputTokens?: number;
  capabilities?: Capability[];
  tier?: 1 | 2 | 3 | 4 | 5;
  limits?: ModelLimits;
  enabled?: boolean;
  displayName?: string;
}

// ---------------------------------------------------------------- routing

export interface Classification {
  required: Capability[];
  preferred: Capability[];
  complexity: Complexity;
  prefer: Prefer;
  estimatedInputTokens: number;
  maxOutputTokens: number;
  explicitMaxOutput: boolean;
  preferLongContext: boolean;
}

export interface AttemptRecord {
  model: string;
  provider: string;
  outcome: 'success' | 'failed' | 'skipped';
  failure?: string;
  status?: number;
  latencyMs?: number;
  reason?: string;
}

export interface RouteTrace {
  requestId: string;
  appId?: string;
  classification: Classification;
  costMode: CostMode;
  cache: 'hit' | 'miss' | 'bypass';
  selected?: { provider: string; model: string };
  attempts: AttemptRecord[];
  startedAt: string;
  durationMs?: number;
}

export interface Candidate {
  model: ModelInfo;
  score: number;
  breakdown: Record<string, number>;
}

export interface Rejection {
  model: string;
  reasons: string[];
  retryAfterMs?: number;
}

export interface CallContext {
  /** Identifies the calling app for budgets, cache isolation and diagnostics. */
  appId?: string;
  /** Per-app limits, enforced across all models. */
  appLimits?: ModelLimits;
  /** Whether this caller may use paid/unknown-cost models when a request asks for `allow_paid`. */
  allowPaid?: boolean;
  prefer?: Prefer;
  signal?: AbortSignal;
}
