import { ConduitError } from '../errors.ts';
import type { ChatRequest } from '../types.ts';

const ROLES = new Set(['system', 'developer', 'user', 'assistant', 'tool']);

function bad(message: string): never {
  throw new ConduitError(400, 'invalid_request', message);
}

/** Validates the parts of a chat request the engine depends on. Extra fields pass through. */
export function validateChatRequest(body: unknown): ChatRequest {
  if (typeof body !== 'object' || body === null || Array.isArray(body)) bad('Request body must be a JSON object.');
  const req = body as Record<string, unknown>;

  if (typeof req.model !== 'string' || req.model.trim() === '') bad("'model' must be a non-empty string.");
  if (!Array.isArray(req.messages) || req.messages.length === 0) bad("'messages' must be a non-empty array.");

  for (const [index, raw] of (req.messages as unknown[]).entries()) {
    if (typeof raw !== 'object' || raw === null) bad(`messages[${index}] must be an object.`);
    const message = raw as Record<string, unknown>;
    if (typeof message.role !== 'string' || !ROLES.has(message.role)) {
      bad(`messages[${index}].role must be one of: ${[...ROLES].join(', ')}.`);
    }
    const content = message.content;
    const ok =
      content === null ||
      content === undefined ||
      typeof content === 'string' ||
      (Array.isArray(content) && content.every((p) => typeof p === 'object' && p !== null));
    if (!ok) bad(`messages[${index}].content must be a string, an array of parts, or null.`);
    if (content === undefined && message.tool_calls === undefined) {
      bad(`messages[${index}] needs 'content' or 'tool_calls'.`);
    }
  }

  const numeric = ['temperature', 'top_p', 'max_tokens', 'max_completion_tokens'] as const;
  for (const key of numeric) {
    const value = req[key];
    if (value !== undefined && (typeof value !== 'number' || !Number.isFinite(value))) {
      bad(`'${key}' must be a number.`);
    }
  }
  for (const key of ['max_tokens', 'max_completion_tokens'] as const) {
    const value = req[key] as number | undefined;
    if (value !== undefined && (value < 1 || !Number.isInteger(value))) bad(`'${key}' must be a positive integer.`);
  }
  if (req.tools !== undefined && !Array.isArray(req.tools)) bad("'tools' must be an array.");
  if (req.stream !== undefined && typeof req.stream !== 'boolean') bad("'stream' must be a boolean.");

  const opts = req.x_conduit;
  if (opts !== undefined) {
    if (typeof opts !== 'object' || opts === null || Array.isArray(opts)) bad("'x_conduit' must be an object.");
    const costMode = (opts as Record<string, unknown>).costMode;
    if (costMode !== undefined && costMode !== 'strict_free' && costMode !== 'allow_paid') {
      bad("x_conduit.costMode must be 'strict_free' or 'allow_paid'.");
    }
  }
  return req as unknown as ChatRequest;
}
