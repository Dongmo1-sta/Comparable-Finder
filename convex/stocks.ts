import { v } from "convex/values";
import { mutation, query, internalAction, internalQuery, internalMutation } from "./_generated/server";
import { getAuthUserId } from "@convex-dev/auth/server";
import { internal } from "./_generated/api";

export const submitStockQuery = mutation({
  args: {
    companyName: v.string(),
    tickerSymbol: v.string(),
  },
  handler: async (ctx, args) => {
    const userId = await getAuthUserId(ctx);
    
    const queryId = await ctx.db.insert("stockQueries", {
      userId: userId || undefined,
      companyName: args.companyName,
      tickerSymbol: args.tickerSymbol.toUpperCase(),
      status: "processing",
    });

    // Schedule the AI analysis
    await ctx.scheduler.runAfter(0, internal.stocks.analyzeStock, {
      queryId,
    });

    return queryId;
  },
});

export const getStockQuery = query({
  args: { queryId: v.id("stockQueries") },
  handler: async (ctx, args) => {
    const userId = await getAuthUserId(ctx);
    const query = await ctx.db.get(args.queryId);
    
    if (!query) {
      return null;
    }
    
    // Allow access if user owns the query or if user is anonymous and query has no owner
    if (query.userId !== userId && !(query.userId === undefined && userId === null)) {
      return null;
    }
    
    return query;
  },
});

export const getUserQueries = query({
  args: {},
  handler: async (ctx) => {
    const userId = await getAuthUserId(ctx);
    
    return await ctx.db
      .query("stockQueries")
      .withIndex("by_user", (q) => q.eq("userId", userId || undefined))
      .order("desc")
      .take(10);
  },
});

export const analyzeStock = internalAction({
  args: {
    queryId: v.id("stockQueries"),
  },
  handler: async (ctx, args) => {
    try {
      const query = await ctx.runQuery(internal.stocks.getQueryById, {
        queryId: args.queryId,
      });

      if (!query) {
        throw new Error("Query not found");
      }

      // Use the bundled OpenAI API to analyze the stock
      const prompt = `You are a financial analyst. Given the company "${query.companyName}" with ticker symbol "${query.tickerSymbol}", find the most comparable public company and provide the following information:

1. Comparable company name
2. Market capitalization (in billions, e.g., "$45.2B")
3. Latest quarterly earnings (revenue and net income, e.g., "Q3 2024: $12.5B revenue, $2.1B net income")
4. Average daily trading volume (e.g., "2.5M shares")
5. Bloomberg analyst rating (e.g., "Buy", "Hold", "Sell")
6. Morningstar analyst rating (e.g., "4 stars", "3 stars")

Please provide realistic but example data since this is a demo app. Format your response as JSON with these exact keys:
{
  "comparableCompany": "Company Name",
  "marketCap": "$XX.XB",
  "latestEarnings": "QX 2024: $X.XB revenue, $X.XB net income",
  "tradingVolume": "X.XM shares",
  "bloombergRating": "Rating",
  "morningstarRating": "X stars"
}`;

      const response = await fetch(`${process.env.CONVEX_OPENAI_BASE_URL}/chat/completions`, {
        method: "POST",
        headers: {
          "Authorization": `Bearer ${process.env.CONVEX_OPENAI_API_KEY}`,
          "Content-Type": "application/json",
        },
        body: JSON.stringify({
          model: "gpt-4.1-nano",
          messages: [{ role: "user", content: prompt }],
          temperature: 0.7,
        }),
      });

      if (!response.ok) {
        throw new Error(`OpenAI API error: ${response.statusText}`);
      }

      const data = await response.json();
      const content = data.choices[0].message.content;

      // Parse the JSON response
      let result;
      try {
        result = JSON.parse(content);
      } catch (parseError) {
        throw new Error("Failed to parse AI response");
      }

      // Update the query with the result
      await ctx.runMutation(internal.stocks.updateQueryResult, {
        queryId: args.queryId,
        result,
      });

    } catch (error) {
      // Update the query with error status
      await ctx.runMutation(internal.stocks.updateQueryError, {
        queryId: args.queryId,
        errorMessage: error instanceof Error ? error.message : "Unknown error occurred",
      });
    }
  },
});

export const getQueryById = internalQuery({
  args: { queryId: v.id("stockQueries") },
  handler: async (ctx, args) => {
    return await ctx.db.get(args.queryId);
  },
});

export const updateQueryResult = internalMutation({
  args: {
    queryId: v.id("stockQueries"),
    result: v.object({
      comparableCompany: v.string(),
      marketCap: v.string(),
      latestEarnings: v.string(),
      tradingVolume: v.string(),
      bloombergRating: v.string(),
      morningstarRating: v.string(),
    }),
  },
  handler: async (ctx, args) => {
    await ctx.db.patch(args.queryId, {
      status: "completed",
      result: args.result,
    });
  },
});

export const updateQueryError = internalMutation({
  args: {
    queryId: v.id("stockQueries"),
    errorMessage: v.string(),
  },
  handler: async (ctx, args) => {
    await ctx.db.patch(args.queryId, {
      status: "failed",
      errorMessage: args.errorMessage,
    });
  },
});
