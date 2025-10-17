# CLAUDE.md

This file provides guidance to Claude Code (claude.ai/code) when working with code in this repository.

## Project Overview

This is a Comparable Finder AI application built with Convex as the backend and React + Vite as the frontend. The app allows users to enter a company name and ticker symbol to find comparable public companies with detailed financial analysis powered by AI.

**Convex Deployment:** `secret-otter-270` (https://dashboard.convex.dev/d/secret-otter-270)

## Architecture

### Backend (Convex)
- **convex/schema.ts**: Database schema with authentication tables (from @convex-dev/auth) and application tables
  - `stockQueries` table: Stores user queries with status tracking (processing/completed/failed) and AI-generated results
  - Indexed by `userId` for efficient user query lookups

- **convex/stocks.ts**: Core business logic
  - Public mutations: `submitStockQuery` - Creates a query and schedules AI analysis
  - Public queries: `getStockQuery`, `getUserQueries` - Retrieve query results with user authorization
  - Internal actions: `analyzeStock` - Calls OpenAI API (gpt-4.1-nano via bundled Convex OpenAI) to generate comparable company analysis
  - Internal queries/mutations: Helper functions for data access and updates

- **convex/auth.ts** & **convex/auth.config.ts**: Convex Auth with Anonymous authentication enabled
  - Uses @convex-dev/auth for session management
  - Supports anonymous users with optional userId tracking

- **convex/http.ts** & **convex/router.ts**: HTTP routing setup
  - `router.ts` contains user-defined routes (currently empty)
  - `http.ts` integrates auth routes and should not have auth logic modified

### Frontend (React + Vite)
- **src/App.tsx**: Main application component
  - Authenticated/Unauthenticated views
  - StockAnalyzer component: Form for submitting queries and displaying results
  - QueryResult component: Displays processing status, errors, or completed analysis with financial data
  - Recent analyses list for authenticated users

- **src/SignInForm.tsx** & **src/SignOutButton.tsx**: Authentication UI components

### Key Patterns
1. **Async workflow**: User submission → mutation creates query → scheduler triggers internal action → action calls OpenAI → internal mutation updates result
2. **Authorization**: Queries check userId ownership or allow anonymous access for queries without owners
3. **Status tracking**: Queries have three states (processing/completed/failed) to provide real-time feedback
4. **Function calling chain**: Actions use `ctx.runQuery` and `ctx.runMutation` to call internal functions with type annotations

## Development Commands

```bash
# Start both frontend and backend in parallel
npm run dev

# Start only frontend (Vite dev server with auto-open)
npm run dev:frontend

# Start only backend (Convex dev server)
npm run dev:backend

# Build frontend for production
npm run build

# Lint and type-check (runs TypeScript for both convex and app, then builds)
npm run lint
```

## Convex Function Guidelines

### Function Syntax
This project uses the **new Convex function syntax** with explicit `args`, `returns`, and `handler` properties. All functions must include validators:

```typescript
export const exampleQuery = query({
  args: { queryId: v.id("stockQueries") },
  returns: v.union(queryObject, v.null()),
  handler: async (ctx, args) => {
    // Implementation
  },
});
```

### Function Types
- **Public functions** (`query`, `mutation`, `action`): Exposed to the public API, called from frontend
- **Internal functions** (`internalQuery`, `internalMutation`, `internalAction`): Private, only callable by other Convex functions
- Always use internal functions for sensitive operations like AI processing and database updates within workflows

### Calling Functions
- Use `ctx.runQuery`, `ctx.runMutation`, or `ctx.runAction` with function references from `api` or `internal`
- When calling functions in the same file, add type annotations to work around TypeScript circularity:
  ```typescript
  const result: QueryType = await ctx.runQuery(internal.stocks.getQueryById, { queryId });
  ```

### Authentication
- Use `getAuthUserId(ctx)` from @convex-dev/auth to get the current user ID
- Returns `null` for anonymous users
- Store as `userId || undefined` in database records to support both authenticated and anonymous users

## Schema Design

- All tables include system fields: `_id` (v.id(tableName)) and `_creationTime` (v.number())
- Index names should include all indexed fields: e.g., `by_user` for `["userId"]`, `by_field1_and_field2` for `["field1", "field2"]`
- Use discriminated unions with `v.literal()` for status fields (e.g., `v.union(v.literal("processing"), v.literal("completed"), v.literal("failed"))`)

## HTTP Routes

- User-defined HTTP routes belong in **convex/router.ts**
- **Do not modify convex/http.ts** - it contains authentication routes managed by the framework
- HTTP endpoints require `httpAction` decorator and explicit path/method registration

## TypeScript Guidelines

- Import types from `./_generated/dataModel`: `Id<"tableName">`, `Doc<"tableName">`
- Be strict with ID types - use `Id<"users">` instead of `string` for document IDs
- Use `as const` for string literals in discriminated unions
- Always define arrays and records with explicit types: `const arr: Array<T> = [...]`, `const rec: Record<K, V> = {...}`

## Testing and Deployment

- Review [Chef docs](https://docs.convex.dev/chef) for deployment guidance
- Check [Convex Best Practices](https://docs.convex.dev/understanding/best-practices/) for optimization tips
- See [Hosting and Deployment](https://docs.convex.dev/production/) for production setup
