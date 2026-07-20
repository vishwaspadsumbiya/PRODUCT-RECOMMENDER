import React, { useState, useCallback, useRef, useEffect } from "react";
import { Search, Cpu, Loader2, X, Sparkles, ChevronRight } from "lucide-react";

// ---------------------------------------------------------------------------
// DATA: Product catalog. In a real app this comes from a DB / API — kept
// static here so the recommendation logic is easy to follow and test.
// ---------------------------------------------------------------------------
const PRODUCTS = [
  { id: "p01", name: "Pixel Nova 8", category: "Phone", price: 449, specs: "6.1in OLED, 128GB, 5G, 48MP camera", blurb: "Compact flagship feel without the flagship price." },
  { id: "p02", name: "Orion X Pro", category: "Phone", price: 899, specs: "6.7in ProMotion, 256GB, Titanium frame", blurb: "Top-tier camera and performance for power users." },
  { id: "p03", name: "Fenix Lite 5G", category: "Phone", price: 219, specs: "6.0in LCD, 64GB, 5G, 3-day battery", blurb: "Budget 5G phone built for battery life." },
  { id: "p04", name: "Arc Book Air", category: "Laptop", price: 999, specs: "13in, M-series chip, 16GB RAM, 512GB SSD", blurb: "Thin, silent, all-day laptop for everyday work." },
  { id: "p05", name: "Titan Studio 15", category: "Laptop", price: 1799, specs: "15in 4K, RTX GPU, 32GB RAM, 1TB SSD", blurb: "Built for video editing, 3D, and heavy multitasking." },
  { id: "p06", name: "Voyager Chromebook", category: "Laptop", price: 329, specs: "14in FHD, 8GB RAM, 128GB, 12hr battery", blurb: "Simple, cheap, fast enough for browsing and docs." },
  { id: "p07", name: "Echo Buds Pro", category: "Audio", price: 179, specs: "Active noise cancelling, 30hr case battery", blurb: "Everyday ANC earbuds with a snug, secure fit." },
  { id: "p08", name: "Bassline Over-Ear", category: "Audio", price: 89, specs: "Wired + Bluetooth, 40hr battery", blurb: "Warm bass-forward sound for music and gaming." },
  { id: "p09", name: "Pulse Smartwatch", category: "Wearable", price: 249, specs: "AMOLED, heart-rate + SpO2, 7-day battery", blurb: "Fitness tracking that doesn't need daily charging." },
  { id: "p10", name: "Tablet Slate 11", category: "Tablet", price: 549, specs: "11in 120Hz, stylus support, 256GB", blurb: "A drawing-and-notes tablet that also replaces a laptop." },
  { id: "p11", name: "ClearView 27 Monitor", category: "Monitor", price: 329, specs: "27in QHD, 165Hz, USB-C 90W", blurb: "Sharp, fast monitor for both gaming and productivity." },
  { id: "p12", name: "Keystroke TKL", category: "Peripheral", price: 79, specs: "Hot-swappable mechanical, wireless", blurb: "A serious mechanical keyboard without desk clutter." },
];

const CATEGORIES = ["All", ...Array.from(new Set(PRODUCTS.map((p) => p.category)))];

// ---------------------------------------------------------------------------
// AI CALL: sends the catalog + the user's free-text preference to the model
// and asks for a strict JSON list of recommended product ids + reasons.
// Isolated in its own function so it's easy to swap for another API later.
// ---------------------------------------------------------------------------
async function fetchRecommendations(preference, catalog) {
  const systemPrompt = `You are a product recommendation engine for an electronics store.
You will receive a JSON product catalog and a shopper's free-text preference.
Pick the best-matching products (at most 4, at least 1 if anything reasonably fits).
Respond with ONLY raw JSON, no markdown fences, no commentary, in this exact shape:
{"recommendations":[{"id":"p01","reason":"short reason, under 12 words"}]}
If truly nothing in the catalog fits, respond with {"recommendations":[]}.`;

  const userContent = `Catalog:\n${JSON.stringify(catalog)}\n\nShopper preference: "${preference}"`;

  const API_KEY = import.meta.env.VITE_GEMINI_API_KEY;

  const response = await fetch(
    `https://generativelanguage.googleapis.com/v1beta/models/gemini-flash-latest:generateContent?key=${API_KEY}`,
    {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        system_instruction: { parts: [{ text: systemPrompt }] },
        contents: [{ role: "user", parts: [{ text: userContent }] }],
      }),
    }
  );

  if (!response.ok) {
    const errorText = await response.text();
    throw new Error(`API request failed (${response.status}): ${errorText}`);
  }

  const data = await response.json();
  const raw = data.candidates[0].content.parts[0].text.trim();
  const cleaned = raw.replace(/^```json\s*|^```\s*|```$/g, "").trim();

  let parsed;
  try {
    parsed = JSON.parse(cleaned);
  } catch {
    throw new Error("Could not parse AI response as JSON");
  }

  if (!parsed || !Array.isArray(parsed.recommendations)) {
    throw new Error("AI response missing 'recommendations' array");
  }

  return parsed.recommendations;
}

// ---------------------------------------------------------------------------
// UI PIECES
// ---------------------------------------------------------------------------

function CornerBrackets() {
  return (
    <>
      <span className="pointer-events-none absolute left-0 top-0 h-3 w-3 border-l border-t border-cyan-400/60" />
      <span className="pointer-events-none absolute right-0 top-0 h-3 w-3 border-r border-t border-cyan-400/60" />
      <span className="pointer-events-none absolute bottom-0 left-0 h-3 w-3 border-b border-l border-cyan-400/60" />
      <span className="pointer-events-none absolute bottom-0 right-0 h-3 w-3 border-b border-r border-cyan-400/60" />
    </>
  );
}

function ProductCard({ product, recommendation }) {
  const isRecommended = Boolean(recommendation);
  return (
    <div
      className={[
        "relative rounded-sm border p-4 transition-all duration-300",
        isRecommended
          ? "border-cyan-400/70 bg-cyan-400/[0.06] shadow-[0_0_0_1px_rgba(94,234,212,0.15),0_0_24px_-4px_rgba(94,234,212,0.35)]"
          : "border-slate-700/60 bg-slate-900/40 hover:border-slate-500/70",
      ].join(" ")}
    >
      <CornerBrackets />

      {isRecommended && (
        <div className="mb-2 inline-flex items-center gap-1 rounded-sm border border-cyan-400/50 bg-cyan-400/10 px-2 py-0.5 font-mono text-[10px] uppercase tracking-widest text-cyan-300">
          <Sparkles className="h-3 w-3" />
          AI Pick
        </div>
      )}

      <div className="flex items-start justify-between gap-2">
        <h3 className="font-mono text-sm font-semibold text-slate-100">{product.name}</h3>
        <span className="whitespace-nowrap font-mono text-sm text-amber-300">${product.price}</span>
      </div>

      <p className="mt-1 font-mono text-[10px] uppercase tracking-wider text-slate-500">
        {product.category}
      </p>

      <p className="mt-2 text-xs leading-relaxed text-slate-400">{product.specs}</p>
      <p className="mt-2 text-xs leading-relaxed text-slate-300">{product.blurb}</p>

      {isRecommended && recommendation.reason && (
        <div className="mt-3 border-t border-cyan-400/20 pt-2">
          <p className="flex gap-1.5 text-xs leading-relaxed text-cyan-300">
            <ChevronRight className="mt-0.5 h-3 w-3 shrink-0" />
            {recommendation.reason}
          </p>
        </div>
      )}
    </div>
  );
}

function ScanningIndicator() {
  return (
    <div className="flex items-center gap-2 font-mono text-xs uppercase tracking-widest text-cyan-300">
      <Loader2 className="h-3.5 w-3.5 animate-spin" />
      Scanning catalog…
    </div>
  );
}

// ---------------------------------------------------------------------------
// MAIN APP
// ---------------------------------------------------------------------------
export default function ProductRecommender() {
  const [query, setQuery] = useState("");
  const [category, setCategory] = useState("All");
  const [recommendations, setRecommendations] = useState(null); // null = no search yet
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState(null);
  const inputRef = useRef(null);

  useEffect(() => {
    inputRef.current?.focus();
  }, []);

  const runSearch = useCallback(async () => {
    const trimmed = query.trim();
    if (!trimmed || loading) return;

    setLoading(true);
    setError(null);
    try {
      const recs = await fetchRecommendations(trimmed, PRODUCTS);
      setRecommendations(recs);
    } catch (err) {
      setError(err.message || "Something went wrong while getting recommendations.");
      setRecommendations(null);
    } finally {
      setLoading(false);
    }
  }, [query, loading]);

  const handleKeyDown = (e) => {
    if (e.key === "Enter") runSearch();
  };

  const clearSearch = () => {
    setQuery("");
    setRecommendations(null);
    setError(null);
  };

  const recommendationMap = new Map((recommendations || []).map((r) => [r.id, r]));

  const visibleProducts = PRODUCTS.filter(
    (p) => category === "All" || p.category === category
  );

  // When there are recommendations, show recommended items first.
  const sortedProducts = [...visibleProducts].sort((a, b) => {
    const aRec = recommendationMap.has(a.id) ? 1 : 0;
    const bRec = recommendationMap.has(b.id) ? 1 : 0;
    return bRec - aRec;
  });

  return (
    <div className="min-h-screen w-full bg-[#0B1220] px-4 py-10 text-slate-200 sm:px-8">
      <div className="mx-auto max-w-5xl">
        {/* Header */}
        <header className="mb-8 border-b border-slate-800 pb-6">
          <div className="flex items-center gap-2 font-mono text-[11px] uppercase tracking-[0.25em] text-cyan-400/80">
            <Cpu className="h-3.5 w-3.5" />
            Recommendation Engine
          </div>
          <h1 className="mt-2 text-2xl font-semibold text-slate-50 sm:text-3xl">
            Find the right product, described in your own words
          </h1>
          <p className="mt-1 text-sm text-slate-400">
            Type what you need — the AI reads the full catalog and highlights the best matches.
          </p>
        </header>

        {/* Search bar */}
        <div className="relative mb-4">
          <div className="relative flex items-center rounded-sm border border-slate-700 bg-slate-900/60 focus-within:border-cyan-400/70">
            <Search className="ml-3 h-4 w-4 shrink-0 text-slate-500" />
            <input
              ref={inputRef}
              type="text"
              value={query}
              onChange={(e) => setQuery(e.target.value)}
              onKeyDown={handleKeyDown}
              placeholder='e.g. "I want a phone under $500" or "laptop for video editing"'
              className="w-full bg-transparent px-3 py-3 text-sm text-slate-100 placeholder:text-slate-600 focus:outline-none"
            />
            {query && (
              <button
                onClick={clearSearch}
                aria-label="Clear search"
                className="mr-2 rounded-sm p-1 text-slate-500 hover:text-slate-300"
              >
                <X className="h-4 w-4" />
              </button>
            )}
            <button
              onClick={runSearch}
              disabled={loading || !query.trim()}
              className="m-1 flex items-center gap-1.5 whitespace-nowrap rounded-sm bg-cyan-400/10 px-4 py-2 font-mono text-xs uppercase tracking-widest text-cyan-300 border border-cyan-400/40 hover:bg-cyan-400/20 disabled:cursor-not-allowed disabled:opacity-40"
            >
              {loading ? <Loader2 className="h-3.5 w-3.5 animate-spin" /> : <Sparkles className="h-3.5 w-3.5" />}
              {loading ? "Working" : "Recommend"}
            </button>
          </div>
        </div>

        {/* Category filter */}
        <div className="mb-6 flex flex-wrap gap-2">
          {CATEGORIES.map((c) => (
            <button
              key={c}
              onClick={() => setCategory(c)}
              className={[
                "rounded-sm border px-3 py-1 font-mono text-[11px] uppercase tracking-wider transition-colors",
                category === c
                  ? "border-cyan-400/60 bg-cyan-400/10 text-cyan-300"
                  : "border-slate-700 text-slate-400 hover:border-slate-500 hover:text-slate-200",
              ].join(" ")}
            >
              {c}
            </button>
          ))}
        </div>

        {/* Status row */}
        <div className="mb-4 min-h-[20px]">
          {loading && <ScanningIndicator />}
          {error && (
            <p className="font-mono text-xs text-rose-400">
              Error: {error}
            </p>
          )}
          {!loading && !error && recommendations !== null && (
            <p className="font-mono text-xs text-slate-400">
              {recommendations.length > 0
                ? `${recommendations.length} match${recommendations.length > 1 ? "es" : ""} found for "${query}"`
                : `No strong matches found for "${query}" — showing full catalog`}
            </p>
          )}
        </div>

        {/* Product grid */}
        <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-3">
          {sortedProducts.map((product) => (
            <ProductCard
              key={product.id}
              product={product}
              recommendation={recommendationMap.get(product.id)}
            />
          ))}
        </div>

        {sortedProducts.length === 0 && (
          <p className="mt-10 text-center text-sm text-slate-500">
            No products in this category.
          </p>
        )}
      </div>
    </div>
  );
}
