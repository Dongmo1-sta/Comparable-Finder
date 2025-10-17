import { defineSchema, defineTable } from "convex/server";
import { v } from "convex/values";
import { authTables } from "@convex-dev/auth/server";

const applicationTables = {
  stockQueries: defineTable({
    userId: v.optional(v.id("users")),
    companyName: v.string(),
    tickerSymbol: v.string(),
    status: v.union(v.literal("processing"), v.literal("completed"), v.literal("failed")),
    result: v.optional(v.object({
      comparableCompany: v.string(),
      marketCap: v.string(),
      latestEarnings: v.string(),
      tradingVolume: v.string(),
      bloombergRating: v.string(),
      morningstarRating: v.string(),
    })),
    errorMessage: v.optional(v.string()),
  }).index("by_user", ["userId"]),
};

export default defineSchema({
  ...authTables,
  ...applicationTables,
});
