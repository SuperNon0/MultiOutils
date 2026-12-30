import type { AiProviderId } from '../../../common/types';
import { createAnthropicProvider } from './anthropic';
import { createGeminiProvider } from './gemini';
import { createHubProvider, type AccesHub, type HubFetch } from './hub';
import { createOpenAiProvider } from './openai';
import type { TranslateProvider } from './provider';

/** Les fournisseurs de traduction IA (ajouter ici un nouveau fournisseur). */
export function createProviders(acces: () => AccesHub | null, fetcher: HubFetch): Record<AiProviderId, TranslateProvider> {
  return {
    hub: createHubProvider(acces, fetcher),
    anthropic: createAnthropicProvider(),
    openai: createOpenAiProvider(),
    gemini: createGeminiProvider()
  };
}
