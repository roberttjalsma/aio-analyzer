import { v } from "convex/values";
import { mutation, query } from "./_generated/server";

// Store AI Overview analysis results
export const storeResults = mutation({
  args: {
    projectId: v.id("projects"),
    keywordId: v.id("keywords"),
    environment: v.string(),
    blocks: v.array(
      v.object({
        blockIndex: v.number(),
        text: v.string(),
        citations: v.array(
          v.object({
            position: v.number(),
            domain: v.string(),
            url: v.string(),
            title: v.optional(v.string()),
          })
        ),
      })
    ),
    rawResponse: v.optional(v.string()),
  },
  handler: async (ctx, args) => {
    const now = Date.now();

    // Create AI Overview result
    const resultId = await ctx.db.insert("aiOverviewResults", {
      keywordId: args.keywordId,
      projectId: args.projectId,
      rawResponse: args.rawResponse,
      fetchedAt: now,
      provider: "dataforseo",
      environment: args.environment,
    });

    // Create citation blocks
    for (const block of args.blocks) {
      const blockId = await ctx.db.insert("citationBlocks", {
        aiOverviewResultId: resultId,
        blockIndex: block.blockIndex,
        text: block.text,
        createdAt: now,
      });

      // Create citation refs
      for (const citation of block.citations) {
        await ctx.db.insert("citationRefs", {
          citationBlockId: blockId,
          position: citation.position,
          domain: citation.domain,
          url: citation.url,
          title: citation.title,
        });
      }
    }

    return resultId;
  },
});

// Store gap analysis for a domain
export const storeGapAnalysis = mutation({
  args: {
    citationBlockId: v.id("citationBlocks"),
    targetDomainId: v.id("targetDomains"),
    gapType: v.string(),
    hasMention: v.boolean(),
    hasCitation: v.boolean(),
  },
  handler: async (ctx, args) => {
    return await ctx.db.insert("gapSegments", {
      citationBlockId: args.citationBlockId,
      targetDomainId: args.targetDomainId,
      gapType: args.gapType,
      hasMention: args.hasMention,
      hasCitation: args.hasCitation,
      createdAt: Date.now(),
    });
  },
});

// Store mentions found in a block
export const storeMention = mutation({
  args: {
    citationBlockId: v.id("citationBlocks"),
    targetDomainId: v.id("targetDomains"),
    term: v.string(),
    startOffset: v.number(),
    endOffset: v.number(),
    contextSnippet: v.string(),
  },
  handler: async (ctx, args) => {
    return await ctx.db.insert("mentions", {
      citationBlockId: args.citationBlockId,
      targetDomainId: args.targetDomainId,
      term: args.term,
      startOffset: args.startOffset,
      endOffset: args.endOffset,
      contextSnippet: args.contextSnippet,
    });
  },
});

// Update visibility summary for a domain
export const updateVisibilitySummary = mutation({
  args: {
    projectId: v.id("projects"),
    targetDomainId: v.id("targetDomains"),
    totalMentions: v.number(),
    totalCitations: v.number(),
    gapACount: v.number(),
    gapBCount: v.number(),
    gapCCount: v.number(),
  },
  handler: async (ctx, args) => {
    // Check if summary exists
    const existing = await ctx.db
      .query("aiVisibilitySummaries")
      .withIndex("by_target_domain", (q) =>
        q.eq("targetDomainId", args.targetDomainId)
      )
      .first();

    const now = Date.now();

    if (existing) {
      await ctx.db.patch(existing._id, {
        totalMentions: args.totalMentions,
        totalCitations: args.totalCitations,
        gapACount: args.gapACount,
        gapBCount: args.gapBCount,
        gapCCount: args.gapCCount,
        calculatedAt: now,
      });
      return existing._id;
    } else {
      return await ctx.db.insert("aiVisibilitySummaries", {
        projectId: args.projectId,
        targetDomainId: args.targetDomainId,
        totalMentions: args.totalMentions,
        totalCitations: args.totalCitations,
        gapACount: args.gapACount,
        gapBCount: args.gapBCount,
        gapCCount: args.gapCCount,
        calculatedAt: now,
      });
    }
  },
});

// Get latest analysis results for a project
export const getProjectResults = query({
  args: { projectId: v.id("projects") },
  handler: async (ctx, args) => {
    const results = await ctx.db
      .query("aiOverviewResults")
      .withIndex("by_project", (q) => q.eq("projectId", args.projectId))
      .order("desc")
      .collect();

    // Get detailed data for each result
    const detailedResults = await Promise.all(
      results.map(async (result) => {
        const keyword = await ctx.db.get(result.keywordId);
        const blocks = await ctx.db
          .query("citationBlocks")
          .withIndex("by_result", (q) =>
            q.eq("aiOverviewResultId", result._id)
          )
          .collect();

        // Get citations for each block
        const blocksWithCitations = await Promise.all(
          blocks.map(async (block) => {
            const citations = await ctx.db
              .query("citationRefs")
              .withIndex("by_block", (q) => q.eq("citationBlockId", block._id))
              .collect();

            const gapSegments = await ctx.db
              .query("gapSegments")
              .withIndex("by_block", (q) => q.eq("citationBlockId", block._id))
              .collect();

            const mentions = await ctx.db
              .query("mentions")
              .withIndex("by_block", (q) => q.eq("citationBlockId", block._id))
              .collect();

            return {
              ...block,
              citations,
              gapSegments,
              mentions,
            };
          })
        );

        return {
          ...result,
          keyword: keyword?.keyword || "Unknown",
          blocks: blocksWithCitations,
        };
      })
    );

    return detailedResults;
  },
});

// Get visibility summaries for a project
export const getVisibilitySummaries = query({
  args: { projectId: v.id("projects") },
  handler: async (ctx, args) => {
    const summaries = await ctx.db
      .query("aiVisibilitySummaries")
      .withIndex("by_project", (q) => q.eq("projectId", args.projectId))
      .collect();

    // Get domain details for each summary
    const detailedSummaries = await Promise.all(
      summaries.map(async (summary) => {
        const domain = await ctx.db.get(summary.targetDomainId);
        return {
          ...summary,
          domain: domain?.domain || "Unknown",
        };
      })
    );

    return detailedSummaries;
  },
});

// Delete all analysis results for a project (for re-running)
export const clearProjectResults = mutation({
  args: { projectId: v.id("projects") },
  handler: async (ctx, args) => {
    // Get all AI overview results
    const results = await ctx.db
      .query("aiOverviewResults")
      .withIndex("by_project", (q) => q.eq("projectId", args.projectId))
      .collect();

    for (const result of results) {
      // Get blocks
      const blocks = await ctx.db
        .query("citationBlocks")
        .withIndex("by_result", (q) => q.eq("aiOverviewResultId", result._id))
        .collect();

      for (const block of blocks) {
        // Delete citations
        const citations = await ctx.db
          .query("citationRefs")
          .withIndex("by_block", (q) => q.eq("citationBlockId", block._id))
          .collect();
        for (const citation of citations) {
          await ctx.db.delete(citation._id);
        }

        // Delete gap segments
        const gaps = await ctx.db
          .query("gapSegments")
          .withIndex("by_block", (q) => q.eq("citationBlockId", block._id))
          .collect();
        for (const gap of gaps) {
          await ctx.db.delete(gap._id);
        }

        // Delete mentions
        const mentions = await ctx.db
          .query("mentions")
          .withIndex("by_block", (q) => q.eq("citationBlockId", block._id))
          .collect();
        for (const mention of mentions) {
          await ctx.db.delete(mention._id);
        }

        // Delete block
        await ctx.db.delete(block._id);
      }

      // Delete result
      await ctx.db.delete(result._id);
    }

    // Delete visibility summaries
    const summaries = await ctx.db
      .query("aiVisibilitySummaries")
      .withIndex("by_project", (q) => q.eq("projectId", args.projectId))
      .collect();
    for (const summary of summaries) {
      await ctx.db.delete(summary._id);
    }
  },
});
