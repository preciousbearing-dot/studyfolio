/** Reads what providers say about their limits: in the headers of an answer, and in the text of a refusal. */
import type { LimitHint } from '../errors.ts';
import type { QuotaReport } from './quota.ts';

/** `2m59.56s`, `7.66s`, `1h2m`, `120ms`, `34` (seconds). */
export function parseDuration(text: string | null | undefined): number | undefined {
  if (!text) return undefined;
  const plain = text.trim();
  if (/^\d+(\.\d+)?$/.test(plain)) return Math.round(Number(plain) * 1_000);
  const unit: Record<string, number> = { d: 86_400_000, h: 3_600_000, m: 60_000, s: 1_000, ms: 1 };
  let total = 0;
  let found = false;
  const rest = plain.replace(/(\d+(?:\.\d+)?)\s*(ms|d|h|m|s)/g, (_all, n: string, u: string) => {
    total += Number(n) * unit[u]!;
    found = true;
    return '';
  });
  return found && rest.trim() === '' ? Math.round(total) : undefined;
}

const count = (value: string | null): number | undefined => {
  if (value === null || value.trim() === '') return undefined;
  const n = Number(value);
  return Number.isFinite(n) && n >= 0 ? n : undefined;
};

/** Groq's headers: `requests` always means a day and `tokens` always means a minute (console.groq.com/docs/rate-limits). */
export function readGroqHeaders(headers: Headers, now: number): QuotaReport | undefined {
  const rpd = count(headers.get('x-ratelimit-limit-requests'));
  const tpm = count(headers.get('x-ratelimit-limit-tokens'));
  const leftDay = count(headers.get('x-ratelimit-remaining-requests'));
  const leftMinute = count(headers.get('x-ratelimit-remaining-tokens'));
  if (rpd === undefined && tpm === undefined && leftDay === undefined && leftMinute === undefined) return undefined;
  const minuteReset = parseDuration(headers.get('x-ratelimit-reset-tokens'));
  // The allowance of a day drips back, so with some left the reset time says nothing about when it is empty.
  const dayReset = parseDuration(headers.get('x-ratelimit-reset-requests'));
  return {
    limits: { ...(rpd === undefined ? {} : { rpd }), ...(tpm === undefined ? {} : { tpm }) },
    ...(leftDay === undefined ? {} : { remainingRequestsDay: leftDay }),
    ...(leftMinute === undefined ? {} : { remainingTokensMinute: leftMinute }),
    ...(dayReset === undefined ? {} : { dayResetsAt: now + dayReset }),
    ...(minuteReset === undefined ? {} : { minuteResetsAt: now + minuteReset }),
  };
}

const num = (text: string | undefined): number | undefined => {
  if (text === undefined) return undefined;
  const n = Number(text.replace(/,/g, ''));
  return Number.isFinite(n) && n >= 0 ? n : undefined;
};

/**
 * A refusal for too much use, in any provider's words: which allowance (a minute's or a day's), how big it is,
 * and how long to wait. Written against the refusals of Gemini, Groq and OpenRouter.
 */
export function readRefusal(body: string, now: number): { limit?: LimitHint; retryAfterMs?: number } {
  const out: { limit?: LimitHint; retryAfterMs?: number } = {};
  const delay = /"retryDelay"\s*:\s*"([^"]+)"/.exec(body)?.[1] ?? /(?:try again|retry) in ([\d.]+ ?(?:ms|[dhms])(?: ?[\d.]+ ?(?:ms|[dhms]))*)/i.exec(body)?.[1];
  const wait = parseDuration(delay);
  if (wait !== undefined) out.retryAfterMs = wait;
  const reset = num(/"x-ratelimit-reset"\s*:\s*"?(\d{10,13})"?/i.exec(body)?.[1]);
  if (reset !== undefined) out.retryAfterMs = Math.max(0, (reset < 1e12 ? reset * 1_000 : reset) - now);

  const day = /per[- _]?day|perday|\b(rpd|tpd)\b|daily/i.test(body);
  const minute = /per[- _]?min|perminute|\b(rpm|tpm)\b/i.test(body);
  if (!day && !minute) return out;
  // A refusal can name both; the day's is the one that matters.
  const scope = day ? 'day' : 'minute';
  const tokens = /tokens?[- _]?per[- _]?(day|min)|input_?token|InputTokens|\b(tpd|tpm)\b/i.test(body);
  const value = num(/"quotaValue"\s*:\s*"?([\d,]+)/.exec(body)?.[1] ?? /\blimit:?\s*([\d,]+)/i.exec(body)?.[1]);
  const field = `${tokens ? 't' : 'r'}p${scope === 'day' ? 'd' : 'm'}` as 'rpm' | 'rpd' | 'tpm' | 'tpd';
  // A limit of nothing means this plan does not include the model; it is not a number to count against.
  out.limit = { scope, ...(value ? { limits: { [field]: value } } : {}) };
  return out;
}
