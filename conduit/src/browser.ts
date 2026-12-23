/** Entry point for the browser/phone build. Web-standard APIs only; no Node modules. */
export { createEmbeddedConduit, guessTier, guessCapabilities } from './embed.ts';
export type {
  EmbeddedProvider,
  EmbeddedOptions,
  EmbeddedChatInput,
  EmbeddedChatResult,
  EmbeddedConduit,
  EmbeddedStreamEvent,
} from './embed.ts';
export { Conduit } from './core/engine.ts';
export { ConduitError, ProviderError } from './errors.ts';
export { createBrain, explain, sayWait, SEARCH } from './brain.ts';
export type { Brain, BrainOptions, JsonInput, SearchHit, TestResult, Trouble, UsageLine } from './brain.ts';
export { SERVICES, serviceOf } from './catalogue.ts';
export { findJson, misfits } from './json.ts';
export type { Shape } from './json.ts';
