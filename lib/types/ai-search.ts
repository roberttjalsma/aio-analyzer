// Core types for AI Search data

export interface AiOverviewRequest {
  keyword: string;
  languageCode?: string;
  locationCode?: number;
}

export interface CitationRef {
  position: number;
  domain: string;
  url: string;
  title?: string;
}

export interface CitationBlock {
  blockIndex: number;
  text: string;
  citations: CitationRef[];
}

export interface AiOverviewResult {
  keyword: string;
  blocks: CitationBlock[];
  rawResponse?: unknown;
}

export interface MentionRequest {
  target: string; // domain or keyword
  targetType: "domain" | "keyword";
}

export interface MentionItem {
  question: string;
  answerText: string;
  citedSources: string[];
  nonCitedSources: string[];
  aiSearchVolume?: number;
}

export interface TopDomainItem {
  domain: string;
  mentionCount: number;
  citationCount: number;
}

export interface TopPageItem {
  url: string;
  domain: string;
  mentionCount: number;
  citationCount: number;
}

export interface MentionResult {
  target: string;
  targetType: "domain" | "keyword";
  mentions: MentionItem[];
  topDomains?: TopDomainItem[];
  topPages?: TopPageItem[];
  aggregatedMetrics?: {
    totalMentions: number;
    totalImpressions: number;
    trend?: number[];
  };
  rawResponse?: unknown;
}

// Gap types as defined in the spec
export type GapType = "A" | "B" | "C";

export interface GapAnalysis {
  blockIndex: number;
  gapType: GapType;
  hasMention: boolean;
  hasCitation: boolean;
}

// Environment configuration
export type DataForSeoEnvironment = "sandbox" | "live";

export interface ProviderConfig {
  environment: DataForSeoEnvironment;
  llmMentionsEnabled: boolean;
}
