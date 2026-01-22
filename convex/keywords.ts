import { v } from "convex/values";
import { mutation, query } from "./_generated/server";

export const listByProject = query({
  args: { projectId: v.id("projects") },
  handler: async (ctx, args) => {
    return await ctx.db
      .query("keywords")
      .withIndex("by_project", (q) => q.eq("projectId", args.projectId))
      .collect();
  },
});

export const create = mutation({
  args: {
    projectId: v.id("projects"),
    keyword: v.string(),
    focusPageId: v.optional(v.id("pages")),
  },
  handler: async (ctx, args) => {
    return await ctx.db.insert("keywords", {
      projectId: args.projectId,
      keyword: args.keyword,
      focusPageId: args.focusPageId,
      createdAt: Date.now(),
    });
  },
});

export const createMany = mutation({
  args: {
    projectId: v.id("projects"),
    keywords: v.array(v.string()),
  },
  handler: async (ctx, args) => {
    const now = Date.now();
    const ids = await Promise.all(
      args.keywords.map((keyword) =>
        ctx.db.insert("keywords", {
          projectId: args.projectId,
          keyword,
          createdAt: now,
        })
      )
    );
    return ids;
  },
});

export const update = mutation({
  args: {
    id: v.id("keywords"),
    keyword: v.optional(v.string()),
    focusPageId: v.optional(v.id("pages")),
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
  args: { id: v.id("keywords") },
  handler: async (ctx, args) => {
    await ctx.db.delete(args.id);
  },
});

export const setFocusPage = mutation({
  args: {
    keywordId: v.id("keywords"),
    focusPageId: v.id("pages"),
  },
  handler: async (ctx, args) => {
    await ctx.db.patch(args.keywordId, {
      focusPageId: args.focusPageId,
    });
  },
});

export const clearFocusPage = mutation({
  args: {
    keywordId: v.id("keywords"),
  },
  handler: async (ctx, args) => {
    await ctx.db.patch(args.keywordId, {
      focusPageId: undefined,
    });
  },
});
