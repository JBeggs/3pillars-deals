"use client";

import { useMemo, useState } from "react";
import { DealCard } from "@/components/DealCard";
import type { Deal } from "@/lib/deals";

type DealsExplorerProps = {
  deals: Deal[];
};

function matchesSearch(deal: Deal, query: string): boolean {
  if (query === "") {
    return true;
  }

  const haystack = [deal.company, deal.offer, deal.category ?? "", deal.discount ?? "", deal.code ?? ""]
    .join(" ")
    .toLowerCase();

  return haystack.includes(query);
}

export function DealsExplorer({ deals }: DealsExplorerProps) {
  const [query, setQuery] = useState("");
  const [category, setCategory] = useState("All");
  const [codeOnly, setCodeOnly] = useState(false);

  const categories = useMemo(() => {
    const unique = new Set<string>();
    for (const deal of deals) {
      if (deal.category) {
        unique.add(deal.category);
      }
    }
    return ["All", ...Array.from(unique).sort((a, b) => a.localeCompare(b))];
  }, [deals]);

  const visible = useMemo(() => {
    const normalisedQuery = query.trim().toLowerCase();
    return deals.filter((deal) => {
      if (!matchesSearch(deal, normalisedQuery)) {
        return false;
      }
      if (category !== "All" && deal.category !== category) {
        return false;
      }
      if (codeOnly && !deal.code) {
        return false;
      }
      return true;
    });
  }, [deals, query, category, codeOnly]);

  return (
    <section className="flex flex-col gap-5">
      <div className="flex flex-col gap-3">
        <label className="flex flex-col gap-1 text-sm">
          <span className="font-medium">Search</span>
          <input
            type="search"
            value={query}
            onChange={(event) => setQuery(event.target.value)}
            placeholder="Search deals"
            className="h-11 rounded-md border border-line bg-card px-3 text-base outline-none focus:border-accent"
          />
        </label>

        <div className="flex flex-wrap gap-2" role="group" aria-label="Category">
          {categories.map((item) => {
            const selected = item === category;
            return (
              <button
                key={item}
                type="button"
                onClick={() => setCategory(item)}
                className={`min-h-11 rounded-full border px-3 py-2 text-sm ${
                  selected
                    ? "border-accent bg-accent text-accent-ink"
                    : "border-line bg-card text-foreground"
                }`}
              >
                {item}
              </button>
            );
          })}
        </div>

        <label className="flex min-h-11 items-center gap-2 text-sm">
          <input
            type="checkbox"
            checked={codeOnly}
            onChange={(event) => setCodeOnly(event.target.checked)}
            className="size-5 accent-accent"
          />
          Has promo code
        </label>
      </div>

      <p className="text-sm text-muted">
        Showing {visible.length} of {deals.length} {deals.length === 1 ? "deal" : "deals"}
      </p>

      {visible.length === 0 ? (
        <p className="rounded-xl border border-line bg-card p-4 text-sm text-muted">
          No deals match those filters.
        </p>
      ) : (
        <div className="grid grid-cols-1 gap-4 md:grid-cols-2">
          {visible.map((deal) => (
            <DealCard key={deal.id} deal={deal} />
          ))}
        </div>
      )}
    </section>
  );
}
