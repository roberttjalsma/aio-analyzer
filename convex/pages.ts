import { v } from "convex/values";
import { mutation, query } from "./_generated/server";

export const listByProject = query({
  args: { projectId: v.id("projects") },
  handler: async (ctx, args) => {
    return await ctx.db
      .query("pages")
      .withIndex("by_project", (q) => q.eq("projectId", args.projectId))
      .collect();
  },
});

export const create = mutation({
  args: {
    projectId: v.id("projects"),
    url: v.string(),
    title: v.optional(v.string()),
  },
  handler: async (ctx, args) => {
    return await ctx.db.insert("pages", {
      projectId: args.projectId,
      url: args.url,
      title: args.title,
      createdAt: Date.now(),
    });
  },
});

export const createMany = mutation({
  args: {
    projectId: v.id("projects"),
    pages: v.array(
      v.object({
        url: v.string(),
        title: v.optional(v.string()),
      })
    ),
  },
  handler: async (ctx, args) => {
    const now = Date.now();
    const ids = await Promise.all(
      args.pages.map((page) =>
        ctx.db.insert("pages", {
          projectId: args.projectId,
          url: page.url,
          title: page.title,
          createdAt: now,
        })
      )
    );
    return ids;
  },
});

export const update = mutation({
  args: {
    id: v.id("pages"),
    url: v.optional(v.string()),
    title: v.optional(v.string()),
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
  args: { id: v.id("pages") },
  handler: async (ctx, args) => {
    await ctx.db.delete(args.id);
  },
});
