import type { ChatMessage, ChatRequest } from '../types.ts';

const IMAGE_TOKENS = 800;

export function contentToText(content: ChatMessage['content']): string {
  if (content == null) return '';
  if (typeof content === 'string') return content;
  return content.map((part) => (part.type === 'text' ? part.text : '')).join('\n');
}

export function hasImages(messages: readonly ChatMessage[]): boolean {
  return messages.some(
    (m) => Array.isArray(m.content) && m.content.some((p) => p.type === 'image_url'),
  );
}

function clamp(value: number, min: number, max: number): number {
  return Math.min(max, Math.max(min, value));
}

/**
 * Cheap cross-provider token estimate that learns from real usage numbers.
 * It is a heuristic (about 3.5 characters per token) corrected by a ratio that
 * is nudged toward the provider-reported prompt token counts.
 */
export class TokenEstimator {
  private ratio = 1;

  get calibration(): number {
    return this.ratio;
  }

  private baseEstimate(req: Pick<ChatRequest, 'messages' | 'tools'>): number {
    let chars = 0;
    let extra = 3;
    for (const message of req.messages) {
      extra += 4;
      chars += contentToText(message.content).length;
      if (Array.isArray(message.content)) {
        extra += IMAGE_TOKENS * message.content.filter((p) => p.type === 'image_url').length;
      }
      for (const call of message.tool_calls ?? []) {
        chars += call.function.name.length + call.function.arguments.length;
      }
    }
    if (req.tools?.length) chars += JSON.stringify(req.tools).length;
    return chars / 3.5 + extra;
  }

  estimateRequest(req: Pick<ChatRequest, 'messages' | 'tools'>): number {
    return Math.ceil(this.baseEstimate(req) * this.ratio);
  }

  estimateText(text: string): number {
    return Math.ceil((text.length / 3.5) * this.ratio);
  }

  /** Feed back a provider-reported prompt token count for a request we estimated. */
  calibrate(estimated: number, actual: number): void {
    if (!Number.isFinite(estimated) || !Number.isFinite(actual) || estimated <= 0 || actual <= 0) return;
    const base = estimated / this.ratio;
    const observed = actual / base;
    this.ratio = clamp(this.ratio * 0.85 + observed * 0.15, 0.5, 2.5);
  }
}
