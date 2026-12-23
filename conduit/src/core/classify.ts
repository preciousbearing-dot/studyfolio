import type { Capability, ChatRequest, Classification, Complexity, Prefer } from '../types.ts';
import { contentToText, hasImages, type TokenEstimator } from '../util/tokens.ts';

export const MODEL_ALIASES = ['auto', 'auto-fast', 'auto-code', 'auto-reasoning', 'auto-long'] as const;

export function isAlias(model: string): boolean {
  return (MODEL_ALIASES as readonly string[]).includes(model);
}

const CODE_RE =
  /```|\b(function|class|refactor|debug|stack ?trace|typescript|javascript|python|rust|golang|sql|regex|compile[rd]?|exception|segfault|unit test|endpoint|dockerfile)\b/i;
const REASON_RE =
  /\b(prove|derive|step[- ]by[- ]step|analy[sz]e|trade-?offs?|architecture|design a|plan for|evaluate|compare|optimi[sz]e|why does|reason about)\b/i;

export interface ClassifyOptions {
  defaultMaxOutputTokens: number;
  prefer?: Prefer;
}

function lastUserText(req: ChatRequest): string {
  for (let i = req.messages.length - 1; i >= 0; i -= 1) {
    const message = req.messages[i]!;
    if (message.role === 'user') return contentToText(message.content);
  }
  return '';
}

/**
 * Cheap, deterministic task analysis. It deliberately does not call a model:
 * spending free-tier quota to decide where to spend free-tier quota would defeat the point.
 *
 * Capabilities the request cannot work without (tools, images, JSON mode, explicit
 * x_conduit.capabilities) are `required`. Signals inferred from wording or from the
 * model alias (`auto-code`, `auto-reasoning`) are only `preferred`, so a thin model
 * catalogue degrades gracefully instead of failing.
 */
export function classify(
  req: ChatRequest,
  estimator: TokenEstimator,
  options: ClassifyOptions,
): Classification {
  const opts = req.x_conduit ?? {};
  const required = new Set<Capability>(['chat']);
  const preferred = new Set<Capability>();

  if (req.tools?.length) required.add('tools');
  if (hasImages(req.messages)) required.add('vision');
  const format = req.response_format?.type;
  if (format === 'json_object' || format === 'json_schema') required.add('json');
  for (const capability of opts.capabilities ?? []) required.add(capability);

  const userText = lastUserText(req);
  const looksLikeCode = CODE_RE.test(userText);
  if (req.model === 'auto-code' || looksLikeCode) preferred.add('code');
  if (req.model === 'auto-reasoning') preferred.add('reasoning');

  const estimatedInputTokens = estimator.estimateRequest(req);

  let complexity: Complexity;
  if (
    req.model === 'auto-reasoning' ||
    estimatedInputTokens > 6_000 ||
    (REASON_RE.test(userText) && userText.length > 300)
  ) {
    complexity = 'complex';
  } else if (userText.length < 240 && !looksLikeCode && req.model !== 'auto-code') {
    complexity = 'simple';
  } else {
    complexity = 'standard';
  }

  const explicit = req.max_completion_tokens ?? req.max_tokens;
  const prefer: Prefer =
    req.model === 'auto-fast' ? 'speed' : (opts.prefer ?? options.prefer ?? 'balanced');

  return {
    required: [...required],
    preferred: [...preferred],
    complexity,
    prefer,
    estimatedInputTokens,
    maxOutputTokens: explicit ?? options.defaultMaxOutputTokens,
    explicitMaxOutput: explicit !== undefined,
    preferLongContext: req.model === 'auto-long',
  };
}
