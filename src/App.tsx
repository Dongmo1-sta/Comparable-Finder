import { Authenticated, Unauthenticated, useQuery, useMutation } from "convex/react";
import { api } from "../convex/_generated/api";
import { SignInForm } from "./SignInForm";
import { SignOutButton } from "./SignOutButton";
import { Toaster } from "sonner";
import { useState } from "react";
import { Id } from "../convex/_generated/dataModel";

export default function App() {
  return (
    <div className="min-h-screen bg-gray-50">
      <header className="bg-white shadow-sm border-b">
        <div className="max-w-4xl mx-auto px-6 py-4 flex justify-between items-center">
          <div className="flex items-center space-x-3">
            <div className="w-8 h-8 bg-primary rounded-lg flex items-center justify-center">
              <span className="text-white font-bold text-sm">CF</span>
            </div>
            <h1 className="text-xl font-semibold text-navy">Comparable Finder</h1>
          </div>
          <Authenticated>
            <SignOutButton />
          </Authenticated>
        </div>
      </header>

      <main className="max-w-4xl mx-auto px-6 py-12">
        <Content />
      </main>
      
      <Toaster />
    </div>
  );
}

function Content() {
  const loggedInUser = useQuery(api.auth.loggedInUser);

  if (loggedInUser === undefined) {
    return (
      <div className="flex justify-center items-center py-20">
        <div className="animate-spin rounded-full h-8 w-8 border-b-2 border-primary"></div>
      </div>
    );
  }

  return (
    <div className="space-y-12">
      <div className="text-center space-y-4">
        <h2 className="text-4xl font-bold text-navy mb-4">
          Find Comparable Companies
        </h2>
        <p className="text-lg text-gray-600 max-w-2xl mx-auto">
          Enter a company name and ticker symbol to discover similar publicly traded companies 
          with detailed financial analysis powered by AI.
        </p>
      </div>

      <Authenticated>
        <StockAnalyzer />
      </Authenticated>

      <Unauthenticated>
        <div className="max-w-md mx-auto">
          <div className="bg-white rounded-lg shadow-sm border p-8">
            <div className="text-center mb-6">
              <h3 className="text-xl font-semibold text-navy mb-2">Sign in to get started</h3>
              <p className="text-gray-600">Access AI-powered stock analysis and comparable company finder</p>
            </div>
            <SignInForm />
          </div>
        </div>
      </Unauthenticated>
    </div>
  );
}

function StockAnalyzer() {
  const [companyName, setCompanyName] = useState("");
  const [tickerSymbol, setTickerSymbol] = useState("");
  const [currentQueryId, setCurrentQueryId] = useState<Id<"stockQueries"> | null>(null);
  
  const submitQuery = useMutation(api.stocks.submitStockQuery);
  const currentQuery = useQuery(api.stocks.getStockQuery, 
    currentQueryId ? { queryId: currentQueryId } : "skip"
  );
  const userQueries = useQuery(api.stocks.getUserQueries);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!companyName.trim() || !tickerSymbol.trim()) return;

    try {
      const queryId = await submitQuery({
        companyName: companyName.trim(),
        tickerSymbol: tickerSymbol.trim(),
      });
      setCurrentQueryId(queryId);
    } catch (error) {
      console.error("Failed to submit query:", error);
    }
  };

  const handleNewQuery = () => {
    setCurrentQueryId(null);
    setCompanyName("");
    setTickerSymbol("");
  };

  return (
    <div className="space-y-8">
      {!currentQueryId ? (
        <div className="max-w-2xl mx-auto">
          <form onSubmit={handleSubmit} className="bg-white rounded-lg shadow-sm border p-8 space-y-6">
            <div className="space-y-4">
              <div>
                <label htmlFor="companyName" className="block text-sm font-medium text-navy mb-2">
                  Company Name
                </label>
                <input
                  id="companyName"
                  type="text"
                  value={companyName}
                  onChange={(e) => setCompanyName(e.target.value)}
                  placeholder="e.g., Apple Inc."
                  className="w-full px-4 py-3 rounded-lg border border-gray-200 focus:border-primary focus:ring-2 focus:ring-primary/20 outline-none transition-all"
                  required
                />
              </div>
              
              <div>
                <label htmlFor="tickerSymbol" className="block text-sm font-medium text-navy mb-2">
                  Ticker Symbol
                </label>
                <input
                  id="tickerSymbol"
                  type="text"
                  value={tickerSymbol}
                  onChange={(e) => setTickerSymbol(e.target.value.toUpperCase())}
                  placeholder="e.g., AAPL"
                  className="w-full px-4 py-3 rounded-lg border border-gray-200 focus:border-primary focus:ring-2 focus:ring-primary/20 outline-none transition-all"
                  required
                />
              </div>
            </div>

            <button
              type="submit"
              disabled={!companyName.trim() || !tickerSymbol.trim()}
              className="w-full bg-primary hover:bg-primary-hover disabled:bg-gray-300 disabled:cursor-not-allowed text-white font-semibold py-3 px-6 rounded-lg transition-colors"
            >
              Find Comparable Companies
            </button>
          </form>
        </div>
      ) : (
        <div className="max-w-3xl mx-auto">
          <QueryResult query={currentQuery} onNewQuery={handleNewQuery} />
        </div>
      )}

      {userQueries && userQueries.length > 0 && !currentQueryId && (
        <div className="max-w-4xl mx-auto">
          <h3 className="text-xl font-semibold text-navy mb-6">Recent Analyses</h3>
          <div className="grid gap-4">
            {userQueries.map((query) => (
              <div
                key={query._id}
                className="bg-white rounded-lg shadow-sm border p-6 cursor-pointer hover:shadow-md transition-shadow"
                onClick={() => setCurrentQueryId(query._id)}
              >
                <div className="flex justify-between items-start">
                  <div>
                    <h4 className="font-semibold text-navy">{query.companyName}</h4>
                    <p className="text-sm text-gray-600">{query.tickerSymbol}</p>
                  </div>
                  <div className="flex items-center space-x-2">
                    <StatusBadge status={query.status} />
                    <span className="text-xs text-gray-500">
                      {new Date(query._creationTime).toLocaleDateString()}
                    </span>
                  </div>
                </div>
              </div>
            ))}
          </div>
        </div>
      )}
    </div>
  );
}

function QueryResult({ query, onNewQuery }: { 
  query: any; 
  onNewQuery: () => void; 
}) {
  if (!query) {
    return (
      <div className="bg-white rounded-lg shadow-sm border p-8 text-center">
        <div className="animate-spin rounded-full h-8 w-8 border-b-2 border-primary mx-auto mb-4"></div>
        <p className="text-gray-600">Loading query...</p>
      </div>
    );
  }

  if (query.status === "processing") {
    return (
      <div className="bg-white rounded-lg shadow-sm border p-8">
        <div className="text-center space-y-4">
          <div className="animate-spin rounded-full h-12 w-12 border-b-2 border-primary mx-auto"></div>
          <div>
            <h3 className="text-lg font-semibold text-navy mb-2">Analyzing {query.companyName}</h3>
            <p className="text-gray-600">Our AI is finding comparable companies and gathering financial data...</p>
          </div>
        </div>
      </div>
    );
  }

  if (query.status === "failed") {
    return (
      <div className="bg-white rounded-lg shadow-sm border p-8">
        <div className="text-center space-y-4">
          <div className="w-12 h-12 bg-red-100 rounded-full flex items-center justify-center mx-auto">
            <span className="text-red-600 text-xl">⚠</span>
          </div>
          <div>
            <h3 className="text-lg font-semibold text-navy mb-2">Analysis Failed</h3>
            <p className="text-gray-600 mb-4">{query.errorMessage || "An error occurred during analysis"}</p>
            <button
              onClick={onNewQuery}
              className="bg-primary hover:bg-primary-hover text-white font-semibold py-2 px-6 rounded-lg transition-colors"
            >
              Try Again
            </button>
          </div>
        </div>
      </div>
    );
  }

  if (query.status === "completed" && query.result) {
    return (
      <div className="space-y-6">
        <div className="bg-white rounded-lg shadow-sm border p-8">
          <div className="flex justify-between items-start mb-6">
            <div>
              <h3 className="text-2xl font-bold text-navy mb-2">Analysis Complete</h3>
              <p className="text-gray-600">Comparable company found for {query.companyName} ({query.tickerSymbol})</p>
            </div>
            <button
              onClick={onNewQuery}
              className="bg-primary hover:bg-primary-hover text-white font-semibold py-2 px-4 rounded-lg transition-colors"
            >
              New Analysis
            </button>
          </div>

          <div className="grid md:grid-cols-2 gap-6">
            <div className="space-y-4">
              <div className="p-4 bg-gray-50 rounded-lg">
                <h4 className="font-semibold text-navy mb-2">Comparable Company</h4>
                <p className="text-lg text-gray-800">{query.result.comparableCompany}</p>
              </div>
              
              <div className="p-4 bg-gray-50 rounded-lg">
                <h4 className="font-semibold text-navy mb-2">Market Capitalization</h4>
                <p className="text-lg text-gray-800">{query.result.marketCap}</p>
              </div>
              
              <div className="p-4 bg-gray-50 rounded-lg">
                <h4 className="font-semibold text-navy mb-2">Trading Volume</h4>
                <p className="text-lg text-gray-800">{query.result.tradingVolume}</p>
              </div>
            </div>

            <div className="space-y-4">
              <div className="p-4 bg-gray-50 rounded-lg">
                <h4 className="font-semibold text-navy mb-2">Latest Quarterly Earnings</h4>
                <p className="text-lg text-gray-800">{query.result.latestEarnings}</p>
              </div>
              
              <div className="p-4 bg-gray-50 rounded-lg">
                <h4 className="font-semibold text-navy mb-2">Bloomberg Rating</h4>
                <p className="text-lg text-gray-800">{query.result.bloombergRating}</p>
              </div>
              
              <div className="p-4 bg-gray-50 rounded-lg">
                <h4 className="font-semibold text-navy mb-2">Morningstar Rating</h4>
                <p className="text-lg text-gray-800">{query.result.morningstarRating}</p>
              </div>
            </div>
          </div>
        </div>
      </div>
    );
  }

  return null;
}

function StatusBadge({ status }: { status: string }) {
  const styles = {
    processing: "bg-yellow-100 text-yellow-800",
    completed: "bg-green-100 text-green-800",
    failed: "bg-red-100 text-red-800",
  };

  return (
    <span className={`px-2 py-1 rounded-full text-xs font-medium ${styles[status as keyof typeof styles]}`}>
      {status}
    </span>
  );
}
