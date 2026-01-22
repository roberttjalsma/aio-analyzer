import { NextRequest, NextResponse } from "next/server";
import { auth } from "@clerk/nextjs/server";
import { getProvider } from "@/lib/providers";
import { ProviderConfig, MentionRequest } from "@/lib/types/ai-search";

interface LlmMentionsApiRequest {
  targets: { target: string; targetType: "domain" | "keyword" }[];
  environment: "sandbox" | "live";
  llmMentionsEnabled: boolean;
}

export async function POST(request: NextRequest) {
  try {
    const { userId } = await auth();
    if (!userId) {
      return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
    }

    const body: LlmMentionsApiRequest = await request.json();
    const { targets, environment, llmMentionsEnabled } = body;

    if (!targets?.length) {
      return NextResponse.json(
        { error: "At least one target is required" },
        { status: 400 }
      );
    }

    // Create provider configuration
    const config: ProviderConfig = {
      environment,
      llmMentionsEnabled,
    };

    // Get the DataForSEO provider using the abstraction layer
    const provider = getProvider("dataforseo", config);
    if (!provider || !provider.isConfigured()) {
      return NextResponse.json(
        { error: "DataForSEO provider not configured. Check your credentials." },
        { status: 500 }
      );
    }

    console.log(`Fetching LLM Mentions for ${targets.length} targets in ${environment} mode using ${provider.name}`);

    // Convert targets to MentionRequest format
    const mentionRequests: MentionRequest[] = targets.map(t => ({
      target: t.target,
      targetType: t.targetType,
    }));

    // Fetch mentions using the provider
    const mentionResults = await provider.fetchMentions(mentionRequests);

    // Transform results to match the expected UI format
    const results = mentionResults.map(result => ({
      target: result.target,
      targetType: result.targetType,
      topDomains: {
        items: result.topDomains?.map(d => ({
          domain: d.domain,
          mentionCount: d.mentionCount,
          citationCount: d.citationCount,
          competition: 0,
        })) ?? [],
      },
      topPages: {
        items: result.topPages?.map(p => ({
          url: p.url,
          domain: p.domain,
          keyword: "",
          position: 0,
          searchVolume: p.mentionCount,
        })) ?? [],
      },
      searchMentions: {
        items: result.mentions?.slice(0, 5).map(m => ({
          keyword: m.question,
          searchVolume: m.aiSearchVolume ?? 0,
          competition: 0,
          cpc: 0,
        })) ?? [],
      },
      aggregatedMetrics: result.aggregatedMetrics,
    }));

    return NextResponse.json({
      success: true,
      environment,
      provider: provider.name,
      results,
    });
  } catch (error) {
    console.error("LLM Mentions error:", error);
    return NextResponse.json(
      { error: error instanceof Error ? error.message : "LLM Mentions fetch failed" },
      { status: 500 }
    );
  }
}
