import {
  AiOverviewRequest,
  AiOverviewResult,
  MentionRequest,
  MentionResult,
  ProviderConfig,
} from "@/lib/types/ai-search";

/**
 * Abstract interface for AI Search data providers.
 * Allows swapping between DataForSEO, SerpApi, or other providers.
 */
export interface AiSearchDataProvider {
  readonly name: string;
  readonly config: ProviderConfig;

  /**
   * Fetch AI Overview results for the given keywords.
   * Uses Google AI Mode SERP API or equivalent.
   */
  fetchAiOverviews(requests: AiOverviewRequest[]): Promise<AiOverviewResult[]>;

  /**
   * Fetch LLM Mentions data for the given targets (domains/keywords).
   * Uses LLM Mentions API or equivalent.
   */
  fetchMentions(requests: MentionRequest[]): Promise<MentionResult[]>;

  /**
   * Check if the provider is properly configured and ready to use.
   */
  isConfigured(): boolean;
}

/**
 * Factory function type for creating providers.
 */
export type ProviderFactory = (config: ProviderConfig) => AiSearchDataProvider;

/**
 * Registry of available providers.
 */
const providerRegistry = new Map<string, ProviderFactory>();

export function registerProvider(name: string, factory: ProviderFactory): void {
  providerRegistry.set(name, factory);
}

export function getProvider(
  name: string,
  config: ProviderConfig
): AiSearchDataProvider | null {
  const factory = providerRegistry.get(name);
  if (!factory) return null;
  return factory(config);
}

export function getAvailableProviders(): string[] {
  return Array.from(providerRegistry.keys());
}
