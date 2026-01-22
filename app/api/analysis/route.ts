import { NextRequest, NextResponse } from "next/server";
import { auth } from "@clerk/nextjs/server";
import {
  DataForSeoProvider,
  getProvider,
} from "@/lib/providers";
import { ProviderConfig, CitationBlock, CitationRef } from "@/lib/types/ai-search";

interface AnalysisRequest {
  keywords: string[];
  targetDomains: { domain: string; mentionTerms: string[] }[];
  environment: "sandbox" | "live";
}

// Determine gap type for a block/domain pair
function determineGapType(
  hasMention: boolean,
  hasCitation: boolean
): "A" | "B" | "C" | null {
  if (!hasMention && !hasCitation) return "A"; // No visibility
  if (hasMention && !hasCitation) return "B"; // Mentioned but not cited
  if (!hasMention && hasCitation) return "C"; // Cited but not mentioned
  return null; // Both mention and citation - no gap
}

// Analyze mentions in text for target domains
function findMentions(
  text: string,
  mentionTerms: string[]
): { term: string; startOffset: number; endOffset: number }[] {
  const mentions: { term: string; startOffset: number; endOffset: number }[] = [];
  const lowerText = text.toLowerCase();

  for (const term of mentionTerms) {
    const lowerTerm = term.toLowerCase();
    let startIndex = 0;

    while (true) {
      const index = lowerText.indexOf(lowerTerm, startIndex);
      if (index === -1) break;

      mentions.push({
        term,
        startOffset: index,
        endOffset: index + term.length,
      });

      startIndex = index + 1;
    }
  }

  return mentions.sort((a, b) => a.startOffset - b.startOffset);
}

export async function POST(request: NextRequest) {
  try {
    const { userId } = await auth();
    if (!userId) {
      return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
    }

    const body: AnalysisRequest = await request.json();
    const { keywords, targetDomains, environment } = body;

    if (!keywords?.length) {
      return NextResponse.json(
        { error: "At least one keyword is required" },
        { status: 400 }
      );
    }

    if (!targetDomains?.length) {
      return NextResponse.json(
        { error: "At least one target domain is required" },
        { status: 400 }
      );
    }

    // Create provider configuration
    const config: ProviderConfig = {
      environment,
      llmMentionsEnabled: true, // Not relevant for AI overviews
    };

    // Get the DataForSEO provider using the abstraction layer
    const provider = getProvider("dataforseo", config);
    if (!provider || !provider.isConfigured()) {
      return NextResponse.json(
        { error: "DataForSEO provider not configured. Check your credentials." },
        { status: 500 }
      );
    }

    console.log(`Running analysis for ${keywords.length} keywords in ${environment} mode using ${provider.name}`);

    // Fetch AI Overviews using the provider
    const aiOverviewRequests = keywords.map((keyword) => ({
      keyword,
      languageCode: "en",
      locationCode: 2840, // US
    }));

    const aiOverviewResults = await provider.fetchAiOverviews(aiOverviewRequests);

    // Process results
    const results = aiOverviewResults.map((aiResult) => {
      console.log(`Found ${aiResult.blocks.length} blocks for keyword "${aiResult.keyword}"`);

      // Analyze for each target domain
      const domainAnalysis = targetDomains.map((targetDomain) => {
        const blockAnalysis = aiResult.blocks.map((block) => {
          const mentions = findMentions(block.text, targetDomain.mentionTerms);
          const hasMention = mentions.length > 0;
          const targetDomainClean = targetDomain.domain.replace(/^www\./, "");
          const hasCitation = block.citations.some((c) =>
            c.domain.toLowerCase().includes(targetDomainClean.toLowerCase())
          );
          const gapType = determineGapType(hasMention, hasCitation);

          return {
            blockIndex: block.blockIndex,
            text: block.text,
            mentions,
            citations: block.citations,
            hasMention,
            hasCitation,
            gapType,
          };
        });

        const summary = {
          totalBlocks: blockAnalysis.length,
          blocksWithMention: blockAnalysis.filter((b) => b.hasMention).length,
          blocksWithCitation: blockAnalysis.filter((b) => b.hasCitation).length,
          gapACount: blockAnalysis.filter((b) => b.gapType === "A").length,
          gapBCount: blockAnalysis.filter((b) => b.gapType === "B").length,
          gapCCount: blockAnalysis.filter((b) => b.gapType === "C").length,
        };

        return {
          domain: targetDomain.domain,
          blocks: blockAnalysis,
          summary,
        };
      });

      return {
        keyword: aiResult.keyword,
        aiOverview: aiResult,
        domainAnalysis,
      };
    });

    return NextResponse.json({
      success: true,
      environment,
      provider: provider.name,
      results,
    });
  } catch (error) {
    console.error("Analysis error:", error);
    return NextResponse.json(
      { error: error instanceof Error ? error.message : "Analysis failed" },
      { status: 500 }
    );
  }
}
