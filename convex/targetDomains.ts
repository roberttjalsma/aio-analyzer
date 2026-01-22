import { v } from "convex/values";
import { mutation, query } from "./_generated/server";

export const listByProject = query({
  args: { projectId: v.id("projects") },
  handler: async (ctx, args) => {
    return await ctx.db
      .query("targetDomains")
      .withIndex("by_project", (q) => q.eq("projectId", args.projectId))
      .collect();
  },
});

export const create = mutation({
  args: {
    projectId: v.id("projects"),
    domain: v.string(),
    mentionTerms: v.optional(v.array(v.string())),
  },
  handler: async (ctx, args) => {
    // Default mention terms: domain name and naked domain (deduplicated)
    const terms = args.mentionTerms ?? [
      args.domain,
      args.domain.replace(/^www\./, ""),
    ];
    // Remove duplicates
    const uniqueTerms = [...new Set(terms)];

    return await ctx.db.insert("targetDomains", {
      projectId: args.projectId,
      domain: args.domain,
      mentionTerms: uniqueTerms,
      createdAt: Date.now(),
    });
  },
});

export const update = mutation({
  args: {
    id: v.id("targetDomains"),
    domain: v.optional(v.string()),
    mentionTerms: v.optional(v.array(v.string())),
  },
  handler: async (ctx, args) => {
    const { id, ...updates } = args;
    const filtered = Object.fromEntries(
      Object.entries(updates).filter(([, v]) => v !== undefined)
    );
    await ctx.db.patch(id, filtered);
  },
});

export const remove = mutation({
  args: { id: v.id("targetDomains") },
  handler: async (ctx, args) => {
    await ctx.db.delete(args.id);
  },
});

export const addMentionTerm = mutation({
  args: {
    id: v.id("targetDomains"),
    term: v.string(),
  },
  handler: async (ctx, args) => {
    const domain = await ctx.db.get(args.id);
    if (!domain) throw new Error("Target domain not found");

    if (!domain.mentionTerms.includes(args.term)) {
      await ctx.db.patch(args.id, {
        mentionTerms: [...domain.mentionTerms, args.term],
      });
    }
  },
});

export const removeMentionTerm = mutation({
  args: {
    id: v.id("targetDomains"),
    term: v.string(),
  },
  handler: async (ctx, args) => {
    const domain = await ctx.db.get(args.id);
    if (!domain) throw new Error("Target domain not found");

    await ctx.db.patch(args.id, {
      mentionTerms: domain.mentionTerms.filter((t) => t !== args.term),
    });
  },
});
