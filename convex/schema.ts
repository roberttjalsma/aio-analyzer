import { defineSchema, defineTable } from "convex/server";
import { v } from "convex/values";

export default defineSchema({
  // Projects - main container for analysis
  projects: defineTable({
    userId: v.string(),
    name: v.string(),
    description: v.optional(v.string()),
    createdAt: v.number(),
    updatedAt: v.number(),
  })
    .index("by_user", ["userId"])
    .index("by_user_and_name", ["userId", "name"]),

  // Target domains for a project
  targetDomains: defineTable({
    projectId: v.id("projects"),
    domain: v.string(),
    mentionTerms: v.array(v.string()), // brandname, domain variants, etc.
    createdAt: v.number(),
  })
    .index("by_project", ["projectId"]),

  // Keywords to analyze
  keywords: defineTable({
    projectId: v.id("projects"),
    keyword: v.string(),
    focusPageId: v.optional(v.id("pages")), // selected focus page for optimization
    createdAt: v.number(),
  })
    .index("by_project", ["projectId"]),

  // Pages (URLs) in a project
  pages: defineTable({
    projectId: v.id("projects"),
    url: v.string(),
    title: v.optional(v.string()),
    createdAt: v.number(),
  })
    .index("by_project", ["projectId"]),

  // AI Overview results from DataForSEO
  aiOverviewResults: defineTable({
    keywordId: v.id("keywords"),
    projectId: v.id("projects"),
    rawResponse: v.optional(v.string()), // JSON string of raw API response
    fetchedAt: v.number(),
    provider: v.string(), // "dataforseo"
    environment: v.string(), // "sandbox" | "live"
  })
    .index("by_keyword", ["keywordId"])
    .index("by_project", ["projectId"]),

  // Citation blocks - segments of AI text with their citations
  citationBlocks: defineTable({
    aiOverviewResultId: v.id("aiOverviewResults"),
    blockIndex: v.number(),
    text: v.string(),
    createdAt: v.number(),
  })
    .index("by_result", ["aiOverviewResultId"]),

  // Citation references - sources cited in a block
  citationRefs: defineTable({
    citationBlockId: v.id("citationBlocks"),
    position: v.number(), // 1-based position in citation cluster
    domain: v.string(),
    url: v.string(),
    title: v.optional(v.string()),
  })
    .index("by_block", ["citationBlockId"])
    .index("by_domain", ["domain"]),

  // Mentions - text matches found in citation blocks
  mentions: defineTable({
    citationBlockId: v.id("citationBlocks"),
    targetDomainId: v.id("targetDomains"),
    term: v.string(), // the matched term
    startOffset: v.number(),
    endOffset: v.number(),
    contextSnippet: v.string(),
  })
    .index("by_block", ["citationBlockId"])
    .index("by_target_domain", ["targetDomainId"]),

  // Gap segments - analysis of visibility gaps per block/domain
  gapSegments: defineTable({
    citationBlockId: v.id("citationBlocks"),
    targetDomainId: v.id("targetDomains"),
    gapType: v.string(), // "A" | "B" | "C" - A: no mention/no citation, B: mention/no citation, C: no mention/citation
    hasMention: v.boolean(),
    hasCitation: v.boolean(),
    createdAt: v.number(),
  })
    .index("by_block", ["citationBlockId"])
    .index("by_target_domain", ["targetDomainId"])
    .index("by_gap_type", ["gapType"]),

  // Optimization suggestions
  optimizationSuggestions: defineTable({
    keywordId: v.id("keywords"),
    targetDomainId: v.id("targetDomains"),
    focusPageId: v.optional(v.id("pages")),
    gapSegmentId: v.optional(v.id("gapSegments")),
    suggestionType: v.string(), // "topic" | "heading" | "faq" | "structured_data"
    content: v.string(), // JSON string with suggestion details
    createdAt: v.number(),
  })
    .index("by_keyword", ["keywordId"])
    .index("by_target_domain", ["targetDomainId"]),

  // LLM Mentions data from DataForSEO
  llmMentionsResults: defineTable({
    projectId: v.id("projects"),
    targetDomainId: v.optional(v.id("targetDomains")),
    keywordId: v.optional(v.id("keywords")),
    endpointType: v.string(), // "search_mentions" | "aggregated_metrics" | "top_domains" | "top_pages"
    rawResponse: v.string(), // JSON string of raw API response
    fetchedAt: v.number(),
    provider: v.string(),
    environment: v.string(),
  })
    .index("by_project", ["projectId"])
    .index("by_target_domain", ["targetDomainId"])
    .index("by_keyword", ["keywordId"]),

  // AI Visibility summary per domain/page
  aiVisibilitySummaries: defineTable({
    projectId: v.id("projects"),
    targetDomainId: v.id("targetDomains"),
    totalMentions: v.number(),
    totalCitations: v.number(),
    gapACount: v.number(), // no mention, no citation
    gapBCount: v.number(), // mention, no citation
    gapCCount: v.number(), // no mention, citation
    calculatedAt: v.number(),
  })
    .index("by_project", ["projectId"])
    .index("by_target_domain", ["targetDomainId"]),

  // App settings (for admin config)
  appSettings: defineTable({
    userId: v.string(),
    dataForSeoEnv: v.string(), // "sandbox" | "live"
    llmMentionsEnabled: v.boolean(),
    updatedAt: v.number(),
  })
    .index("by_user", ["userId"]),
});
