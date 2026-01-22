import { v } from "convex/values";
import { mutation, query } from "./_generated/server";

export const get = query({
  args: { userId: v.string() },
  handler: async (ctx, args) => {
    const settings = await ctx.db
      .query("appSettings")
      .withIndex("by_user", (q) => q.eq("userId", args.userId))
      .first();

    // Return defaults if no settings exist
    if (!settings) {
      return {
        dataForSeoEnv: "sandbox" as const,
        llmMentionsEnabled: true,
      };
    }

    return settings;
  },
});

export const upsert = mutation({
  args: {
    userId: v.string(),
    dataForSeoEnv: v.optional(v.string()),
    llmMentionsEnabled: v.optional(v.boolean()),
  },
  handler: async (ctx, args) => {
    const existing = await ctx.db
      .query("appSettings")
      .withIndex("by_user", (q) => q.eq("userId", args.userId))
      .first();

    const now = Date.now();

    if (existing) {
      const updates: Record<string, unknown> = { updatedAt: now };
      if (args.dataForSeoEnv !== undefined) {
        updates.dataForSeoEnv = args.dataForSeoEnv;
      }
      if (args.llmMentionsEnabled !== undefined) {
        updates.llmMentionsEnabled = args.llmMentionsEnabled;
      }
      await ctx.db.patch(existing._id, updates);
      return existing._id;
    } else {
      return await ctx.db.insert("appSettings", {
        userId: args.userId,
        dataForSeoEnv: args.dataForSeoEnv ?? "sandbox",
        llmMentionsEnabled: args.llmMentionsEnabled ?? true,
        updatedAt: now,
      });
    }
  },
});

export const setEnvironment = mutation({
  args: {
    userId: v.string(),
    environment: v.union(v.literal("sandbox"), v.literal("live")),
  },
  handler: async (ctx, args) => {
    const existing = await ctx.db
      .query("appSettings")
      .withIndex("by_user", (q) => q.eq("userId", args.userId))
      .first();

    const now = Date.now();

    if (existing) {
      // If switching to sandbox, disable LLM mentions live calls
      const updates: Record<string, unknown> = {
        dataForSeoEnv: args.environment,
        updatedAt: now,
      };
      if (args.environment === "sandbox") {
        updates.llmMentionsEnabled = true; // Sandbox always enabled (no cost)
      }
      await ctx.db.patch(existing._id, updates);
    } else {
      await ctx.db.insert("appSettings", {
        userId: args.userId,
        dataForSeoEnv: args.environment,
        llmMentionsEnabled: args.environment === "sandbox",
        updatedAt: now,
      });
    }
  },
});

export const toggleLlmMentions = mutation({
  args: {
    userId: v.string(),
    enabled: v.boolean(),
  },
  handler: async (ctx, args) => {
    const existing = await ctx.db
      .query("appSettings")
      .withIndex("by_user", (q) => q.eq("userId", args.userId))
      .first();

    if (!existing) {
      throw new Error("Settings not found. Please set environment first.");
    }

    // Only allow enabling in live mode with explicit consent
    if (args.enabled && existing.dataForSeoEnv === "sandbox") {
      // In sandbox mode, LLM mentions are always "enabled" (no cost)
      return;
    }

    await ctx.db.patch(existing._id, {
      llmMentionsEnabled: args.enabled,
      updatedAt: Date.now(),
    });
  },
});
