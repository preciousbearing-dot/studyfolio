/**
 * What is known about each free service: where it answers, how it counts, and which of its models are worth asking.
 * Checked against the services' own pages on 23 December 2026. Model lists change, so a list asked from the service
 * itself (`/models`) decides which of these are used, and `newcomer` lets in new ones of a family that is known.
 */
import type { DayKind } from './core/quota.ts';
import type { Capability, ModelLimits } from './types.ts';

export interface CatalogueModel {
  id: string;
  /** 1 weak .. 5 best, for explaining schoolwork. */
  tier: 1 | 2 | 3 | 4 | 5;
  sees?: boolean;
  context: number;
  /** The longest answer worth asking of it here. */
  output: number;
  limits?: ModelLimits;
}

export interface ServiceSpec {
  id: string;
  name: string;
  baseUrl: string;
  /** Limits counted over all its models together. */
  shared?: ModelLimits;
  day: DayKind;
  headers?: 'groq';
  /** May what is sent be used for training on the free plan? Not stated counts as yes. */
  trains: boolean;
  /** Extra room for thinking, on top of the answer asked for. */
  thinking: number;
  stripParams?: string[];
  models: CatalogueModel[];
  /** A model of the service's list that is not in `models`: may it be used, and as what? */
  newcomer?: (id: string, row: Record<string, unknown>) => CatalogueModel | undefined;
}

const zero = (v: unknown): boolean => v !== undefined && v !== null && v !== '' && Number(v) === 0;

export const SERVICES: ServiceSpec[] = [
  {
    id: 'gemini',
    name: 'Google Gemini',
    baseUrl: 'https://generativelanguage.googleapis.com/v1beta/openai',
    day: 'pacific',
    trains: true,
    thinking: 2_048,
    models: [
      { id: 'gemini-helium', tier: 5, sees: true, context: 1_000_000, output: 32_000 },
      { id: 'gemini-3.8-flash', tier: 5, sees: true, context: 1_000_000, output: 32_000 },
      { id: 'gemini-4-hydrogen', tier: 5, sees: true, context: 1_000_000, output: 32_000 },
      { id: 'gemini-3.6-flash', tier: 4, sees: true, context: 1_000_000, output: 32_000 },
      { id: 'gemini-3.5-flash-lite', tier: 3, sees: true, context: 1_000_000, output: 32_000 },
      { id: 'gemini-3.1-flash-lite', tier: 3, sees: true, context: 1_000_000, output: 32_000 },
    ],
    newcomer: (id) =>
      /^gemini-\d+(\.\d+)?-flash(-lite)?$/.test(id) ? { id, tier: id.endsWith('lite') ? 3 : 4, sees: true, context: 1_000_000, output: 16_000 } : undefined,
  },
  {
    id: 'groq',
    name: 'Groq',
    baseUrl: 'https://api.groq.com/openai/v1',
    day: 'rolling',
    headers: 'groq',
    trains: false,
    thinking: 1_024,
    // 8,000 tokens a minute, question and answer together: long answers belong elsewhere.
    models: [
      { id: 'openai/gpt-oss-120b', tier: 4, context: 131_072, output: 5_000, limits: { rpm: 10, rpd: 100, tpm: 8_000, tpd: 200_000 } },
      { id: 'qwen/qwen3.8-27b', tier: 4, context: 131_072, output: 5_000, limits: { rpm: 10, rpd: 100, tpm: 8_000, tpd: 200_000 } },
      { id: 'openai/gpt-oss-20b', tier: 3, context: 131_072, output: 5_000, limits: { rpm: 10, rpd: 100, tpm: 8_000, tpd: 200_000 } },
    ],
  },
  {
    id: 'openrouter',
    name: 'OpenRouter',
    baseUrl: 'https://openrouter.ai/api/v1',
    shared: { rpm: 20, rpd: 50 },
    day: 'utc',
    trains: true,
    thinking: 2_048,
    models: [
      { id: 'z-ai/glm-5.3:free', tier: 5, context: 1_000_000, output: 32_000 },
      { id: 'nvidia/nemotron-3-ultra-550b-a55b:free', tier: 4, context: 1_000_000, output: 32_000 },
      { id: 'google/gemma-4-31b-it:free', tier: 3, sees: true, context: 262_144, output: 16_000 },
      { id: 'nvidia/nemotron-3.5-lightning:free', tier: 3, context: 1_000_000, output: 16_000 },
      { id: 'google/gemma-4-26b-a4b-it:free', tier: 3, sees: true, context: 262_144, output: 16_000 },
      { id: 'openrouter/free', tier: 2, context: 200_000, output: 8_000 },
    ],
    // Only what is priced at nothing, both ways, and marked free: never a model that could cost money.
    newcomer: (id, row) => {
      const price = (row.pricing ?? {}) as Record<string, unknown>;
      if (!id.endsWith(':free') || !zero(price.prompt) || !zero(price.completion)) return undefined;
      const context = Number(row.context_length) || 32_768;
      const supported = Array.isArray(row.supported_parameters) ? row.supported_parameters : [];
      if (!supported.includes('response_format') || context < 64_000 || /\b1\.\d+b\b/.test(id)) return undefined;
      const into = (row.architecture as { input_modalities?: unknown } | undefined)?.input_modalities;
      return { id, tier: 3, sees: Array.isArray(into) && into.includes('image'), context, output: 16_000 };
    },
  },
  {
    id: 'nvidia',
    name: 'NVIDIA',
    baseUrl: 'https://integrate.api.nvidia.com/v1',
    shared: { rpm: 40 },
    day: 'rolling',
    trains: true,
    thinking: 2_048,
    models: [
      { id: 'moonshotai/kimi-k3', tier: 5, context: 131_072, output: 16_000 },
      { id: 'deepseek-ai/deepseek-v4-pro', tier: 5, context: 131_072, output: 16_000 },
      { id: 'nvidia/nemotron-3-super-120b-a12b', tier: 4, context: 131_072, output: 16_000 },
      { id: 'deepseek-ai/deepseek-v4-flash', tier: 4, context: 131_072, output: 16_000 },
      { id: 'nvidia/nemotron-3.5-lightning-30b-a3b', tier: 3, context: 131_072, output: 16_000 },
    ],
  },
  // Both read on their own pages on 26 December 2026 (0.42.0). Neither has a newcomer: most of what they list costs money.
  {
    id: 'cohere',
    name: 'Cohere',
    baseUrl: 'https://api.cohere.ai/compatibility/v1',
    // A trial key has 1,000 calls a month; the service itself says when they are used up.
    shared: { rpm: 20, rpd: 100 },
    day: 'utc',
    trains: true,
    thinking: 2_048,
    stripParams: ['reasoning_effort'], // it knows only "none" and "high"
    models: [
      { id: 'command-a-plus-05-2026', tier: 4, sees: true, context: 128_000, output: 16_000 },
    ],
  },
  {
    id: 'zai',
    name: 'Z.ai',
    baseUrl: 'https://api.z.ai/api/paas/v4',
    shared: { rpm: 10 },
    day: 'rolling',
    trains: true,
    thinking: 4_096,
    stripParams: ['reasoning_effort'],
    // Only the models its price list gives as free.
    models: [
      { id: 'glm-4.7-flash', tier: 3, context: 128_000, output: 16_000 },
      { id: 'glm-4.6v-flash', tier: 3, sees: true, context: 128_000, output: 8_000 },
      { id: 'glm-4.5-flash', tier: 3, context: 128_000, output: 8_000 },
    ],
  },
];

export const serviceOf = (id: string): ServiceSpec | undefined => SERVICES.find((s) => s.id === id);

/** One entry of a service's own list, kept small enough to store. */
export interface ListedModel {
  id: string;
  /** Set only for a model we did not know. */
  as?: CatalogueModel;
}

/** What a service lists, cut down to the models we would use. */
export function readList(service: ServiceSpec, payload: unknown): ListedModel[] {
  const rows = (payload as { data?: unknown } | null)?.data;
  if (!Array.isArray(rows)) return [];
  const out: ListedModel[] = [];
  for (const row of rows as unknown[]) {
    const raw = (row as { id?: unknown } | null)?.id;
    if (typeof raw !== 'string') continue;
    const id = raw.replace(/^models\//, '');
    if (service.models.some((m) => m.id === id)) out.push({ id });
    else {
      const as = service.newcomer?.(id, row as Record<string, unknown>);
      if (as) out.push({ id, as });
    }
  }
  return out;
}

/** The models to use: ours that the service still lists, then its newcomers. Without a usable list, ours. */
export function modelsFor(service: ServiceSpec, listed: ListedModel[] | undefined): CatalogueModel[] {
  if (!listed?.length) return service.models;
  const ids = new Set(listed.map((l) => l.id));
  const known = service.models.filter((m) => ids.has(m.id) || m.id === 'openrouter/free');
  return [...known, ...listed.flatMap((l) => (l.as && typeof l.as.id === 'string' ? [l.as] : [])).slice(0, 6)];
}

export const abilities = (m: CatalogueModel): Capability[] => ['chat', 'code', 'json', 'reasoning', ...(m.sees ? (['vision'] as const) : [])];
