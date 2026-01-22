import {
  AiSearchDataProvider,
  registerProvider,
} from "./ai-search-provider";
import {
  AiOverviewRequest,
  AiOverviewResult,
  CitationBlock,
  CitationRef,
  MentionRequest,
  MentionResult,
  ProviderConfig,
} from "@/lib/types/ai-search";

const SANDBOX_HOST = "https://sandbox.dataforseo.com";
const LIVE_HOST = "https://api.dataforseo.com";

interface DataForSeoCredentials {
  login: string;
  password: string;
}

function getCredentials(): DataForSeoCredentials {
  const login = process.env.DATAFORSEO_LOGIN;
  const password = process.env.DATAFORSEO_PASSWORD;

  if (!login || !password) {
    throw new Error(
      "DataForSEO credentials not configured. Set DATAFORSEO_LOGIN and DATAFORSEO_PASSWORD."
    );
  }

  return { login, password };
}

function getBaseUrl(environment: "sandbox" | "live"): string {
  return environment === "sandbox" ? SANDBOX_HOST : LIVE_HOST;
}

function getAuthHeader(credentials: DataForSeoCredentials): string {
  const encoded = Buffer.from(
    `${credentials.login}:${credentials.password}`
  ).toString("base64");
  return `Basic ${encoded}`;
}

/**
 * DataForSEO implementation of AiSearchDataProvider.
 */
export class DataForSeoProvider implements AiSearchDataProvider {
  readonly name = "dataforseo";
  readonly config: ProviderConfig;

  private credentials: DataForSeoCredentials | null = null;
  private baseUrl: string;

  constructor(config: ProviderConfig) {
    this.config = config;
    this.baseUrl = getBaseUrl(config.environment);

    try {
      this.credentials = getCredentials();
    } catch {
      // Credentials not available - isConfigured() will return false
    }
  }

  isConfigured(): boolean {
    return this.credentials !== null;
  }

  async fetchAiOverviews(
    requests: AiOverviewRequest[]
  ): Promise<AiOverviewResult[]> {
    if (!this.credentials) {
      throw new Error("DataForSEO credentials not configured");
    }

    const results: AiOverviewResult[] = [];

    // DataForSEO supports batch requests
    const postData = requests.map((req) => ({
      keyword: req.keyword,
      language_code: req.languageCode ?? "en",
      location_code: req.locationCode ?? 2840, // US by default
      device: "desktop",
      os: "windows",
    }));

    // Use regular SERP endpoint which includes AI overview data when available
    // This works better in sandbox mode than the dedicated ai_overview endpoint
    const response = await fetch(
      `${this.baseUrl}/v3/serp/google/organic/live/advanced`,
      {
        method: "POST",
        headers: {
          Authorization: getAuthHeader(this.credentials),
          "Content-Type": "application/json",
        },
        body: JSON.stringify(postData),
      }
    );

    if (!response.ok) {
      throw new Error(
        `DataForSEO API error: ${response.status} ${response.statusText}`
      );
    }

    const data = await response.json();
    console.log("API Response status:", data.status_code, data.status_message);

    // Process each task result
    for (let i = 0; i < (data.tasks?.length ?? 0); i++) {
      const task = data.tasks[i];
      const keyword = requests[i]?.keyword ?? "";

      console.log(`Processing keyword "${keyword}": status=${task?.status_code}`);

      if (task.status_code !== 20000) {
        console.log(`Task failed for keyword "${keyword}":`, task?.status_message);
        results.push({
          keyword,
          blocks: [],
          rawResponse: task,
        });
        continue;
      }

      const blocks = this.parseAiOverviewBlocks(task);
      console.log(`Found ${blocks.length} blocks for keyword "${keyword}"`);

      results.push({
        keyword,
        blocks,
        rawResponse: task,
      });
    }

    return results;
  }

  private parseAiOverviewBlocks(task: unknown): CitationBlock[] {
    const blocks: CitationBlock[] = [];
    let blockIndex = 0;

    // eslint-disable-next-line @typescript-eslint/no-explicit-any
    const taskData = task as any;
    const result = taskData?.result?.[0];
    const items = result?.items ?? [];

    console.log(`Found ${items.length} items in result`);

    for (const item of items) {
      console.log(`Processing item type: ${item.type}`);

      // Handle AI Overview specifically
      if (item.type === "ai_overview" || item.type === "featured_snippet" || item.type === "answer_box") {
        console.log("Found AI overview/featured snippet item");

        // Try to extract from nested items
        if (item.items && Array.isArray(item.items)) {
          for (const subItem of item.items) {
            const text = subItem.text || subItem.content || subItem.description || "";
            if (text.trim()) {
              // eslint-disable-next-line @typescript-eslint/no-explicit-any
              const refs = subItem.references || [];
              blocks.push({
                blockIndex: blockIndex++,
                text: text.trim(),
                // eslint-disable-next-line @typescript-eslint/no-explicit-any
                citations: refs.map((ref: any, idx: number) => ({
                  position: idx + 1,
                  domain: ref.domain || this.extractDomain(ref.url || ""),
                  url: ref.url || "",
                  title: ref.title,
                })),
              });
            }
          }
        }

        // Also check direct text
        const directText = item.text || item.content || item.description || "";
        if (directText.trim() && blocks.length === 0) {
          const refs = item.references || [];
          blocks.push({
            blockIndex: blockIndex++,
            text: directText.trim(),
            // eslint-disable-next-line @typescript-eslint/no-explicit-any
            citations: refs.map((ref: any, idx: number) => ({
              position: idx + 1,
              domain: ref.domain || this.extractDomain(ref.url || ""),
              url: ref.url || "",
              title: ref.title,
            })),
          });
        }
      }

      // Handle organic results as fallback (for sandbox which might not have AI overview)
      if (item.type === "organic" && blocks.length === 0) {
        const text = item.description || item.snippet || "";
        if (text.trim()) {
          blocks.push({
            blockIndex: blockIndex++,
            text: text.trim(),
            citations: [{
              position: 1,
              domain: item.domain || this.extractDomain(item.url || ""),
              url: item.url || "",
              title: item.title,
            }],
          });
        }
      }
    }

    // If still no blocks, try recursive extraction as last resort
    if (blocks.length === 0 && result) {
      console.log("No blocks found, trying recursive extraction");
      this.extractBlocksRecursive(result, blocks, { value: blockIndex });
    }

    console.log(`Extracted ${blocks.length} blocks total`);
    return blocks;
  }

  // eslint-disable-next-line @typescript-eslint/no-explicit-any
  private extractBlocksRecursive(obj: any, blocks: CitationBlock[], blockIndex: { value: number }): void {
    if (!obj || typeof obj !== 'object') return;

    // Check if this object has text content
    const text = obj.text || obj.content || obj.description || obj.snippet;
    if (text && typeof text === 'string' && text.trim().length > 20) {
      // eslint-disable-next-line @typescript-eslint/no-explicit-any
      const references = obj.references || obj.items?.filter((i: any) => i.type === 'link') || [];
      const citations: CitationRef[] = [];

      if (Array.isArray(references)) {
        // eslint-disable-next-line @typescript-eslint/no-explicit-any
        references.forEach((ref: any, idx: number) => {
          if (ref.url || ref.domain) {
            citations.push({
              position: idx + 1,
              domain: ref.domain || this.extractDomain(ref.url || ""),
              url: ref.url || "",
              title: ref.title,
            });
          }
        });
      }

      blocks.push({
        blockIndex: blockIndex.value++,
        text: text.trim(),
        citations,
      });
    }

    // Recurse into arrays and objects
    if (Array.isArray(obj)) {
      obj.forEach(item => this.extractBlocksRecursive(item, blocks, blockIndex));
    } else {
      Object.values(obj).forEach(value => {
        if (value && typeof value === 'object') {
          this.extractBlocksRecursive(value, blocks, blockIndex);
        }
      });
    }
  }

  private extractDomain(url: string): string {
    try {
      return new URL(url).hostname;
    } catch {
      return url;
    }
  }

  async fetchMentions(requests: MentionRequest[]): Promise<MentionResult[]> {
    if (!this.credentials) {
      throw new Error("DataForSEO credentials not configured");
    }

    // Check if LLM mentions are enabled
    if (
      this.config.environment === "live" &&
      !this.config.llmMentionsEnabled
    ) {
      throw new Error(
        "LLM Mentions are disabled in live mode. Enable them in settings to use this feature."
      );
    }

    const results: MentionResult[] = [];

    for (const request of requests) {
      // Fetch search mentions
      const searchMentionsData = await this.fetchSearchMentions(request);

      // Fetch top domains and pages
      const [topDomainsData, topPagesData] = await Promise.all([
        this.fetchTopDomains(request),
        this.fetchTopPages(request),
      ]);

      results.push({
        target: request.target,
        targetType: request.targetType,
        mentions: searchMentionsData.mentions,
        topDomains: topDomainsData,
        topPages: topPagesData,
        aggregatedMetrics: searchMentionsData.aggregatedMetrics,
        rawResponse: {
          searchMentions: searchMentionsData.raw,
          topDomains: topDomainsData,
          topPages: topPagesData,
        },
      });
    }

    return results;
  }

  private async fetchSearchMentions(
    request: MentionRequest
    // eslint-disable-next-line @typescript-eslint/no-explicit-any
  ): Promise<{ mentions: any[]; aggregatedMetrics: any; raw: any }> {
    const postData = [
      {
        target: request.target,
        target_type: request.targetType,
      },
    ];

    const response = await fetch(
      `${this.baseUrl}/v3/serp/ai/search_mentions/live`,
      {
        method: "POST",
        headers: {
          Authorization: getAuthHeader(this.credentials!),
          "Content-Type": "application/json",
        },
        body: JSON.stringify(postData),
      }
    );

    if (!response.ok) {
      console.error("Search mentions API error:", response.status);
      return { mentions: [], aggregatedMetrics: undefined, raw: null };
    }

    const data = await response.json();
    const task = data.tasks?.[0];

    if (task?.status_code !== 20000) {
      return { mentions: [], aggregatedMetrics: undefined, raw: task };
    }

    // eslint-disable-next-line @typescript-eslint/no-explicit-any
    const mentions = (task.result?.[0]?.items ?? []).map((item: any) => ({
      question: item.question ?? "",
      answerText: item.answer ?? item.text ?? "",
      citedSources: item.cited_sources ?? [],
      nonCitedSources: item.non_cited_sources ?? [],
      aiSearchVolume: item.ai_search_volume,
    }));

    return {
      mentions,
      aggregatedMetrics: task.result?.[0]?.aggregated_metrics,
      raw: task,
    };
  }

  // eslint-disable-next-line @typescript-eslint/no-explicit-any
  private async fetchTopDomains(request: MentionRequest): Promise<any[]> {
    const postData = [
      {
        target: request.target,
        target_type: request.targetType,
      },
    ];

    const response = await fetch(
      `${this.baseUrl}/v3/serp/ai/top_domains/live`,
      {
        method: "POST",
        headers: {
          Authorization: getAuthHeader(this.credentials!),
          "Content-Type": "application/json",
        },
        body: JSON.stringify(postData),
      }
    );

    if (!response.ok) {
      console.error("Top domains API error:", response.status);
      return [];
    }

    const data = await response.json();
    const task = data.tasks?.[0];

    if (task?.status_code !== 20000) {
      return [];
    }

    // eslint-disable-next-line @typescript-eslint/no-explicit-any
    return (task.result?.[0]?.items ?? []).map((item: any) => ({
      domain: item.domain ?? "",
      mentionCount: item.mention_count ?? 0,
      citationCount: item.citation_count ?? 0,
    }));
  }

  // eslint-disable-next-line @typescript-eslint/no-explicit-any
  private async fetchTopPages(request: MentionRequest): Promise<any[]> {
    const postData = [
      {
        target: request.target,
        target_type: request.targetType,
      },
    ];

    const response = await fetch(`${this.baseUrl}/v3/serp/ai/top_pages/live`, {
      method: "POST",
      headers: {
        Authorization: getAuthHeader(this.credentials!),
        "Content-Type": "application/json",
      },
      body: JSON.stringify(postData),
    });

    if (!response.ok) {
      console.error("Top pages API error:", response.status);
      return [];
    }

    const data = await response.json();
    const task = data.tasks?.[0];

    if (task?.status_code !== 20000) {
      return [];
    }

    // eslint-disable-next-line @typescript-eslint/no-explicit-any
    return (task.result?.[0]?.items ?? []).map((item: any) => ({
      url: item.url ?? "",
      domain: item.domain ?? "",
      mentionCount: item.mention_count ?? 0,
      citationCount: item.citation_count ?? 0,
    }));
  }
}

// Register the provider
registerProvider("dataforseo", (config) => new DataForSeoProvider(config));
