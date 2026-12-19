import { DealsExplorer } from "@/components/DealsExplorer";
import { loadDeals } from "@/lib/deals";

export const revalidate = 1800;

const AFFILIATE_DISCLOSURE =
  "Some links on this page are affiliate links. If you buy through them, we may earn a small commission at no extra cost to you. Sponsored links are marked.";

export default async function Home() {
  const result = await loadDeals();
  const dealCount = result.status === "ok" ? result.deals.length : null;

  return (
    <div className="flex min-h-full flex-1 flex-col">
      <header className="border-b border-line bg-card">
        <div className="mx-auto flex w-full max-w-6xl flex-col gap-3 px-4 py-5 sm:flex-row sm:items-end sm:justify-between">
          <div>
            <p className="text-xs font-semibold uppercase tracking-[0.16em] text-accent">
              South Africa
            </p>
            <h1 className="mt-1 text-3xl font-semibold tracking-tight">3Pillars Deals</h1>
            <p className="mt-1 max-w-xl text-sm leading-6 text-muted">
              Current offers and promo codes. Check the expiry date and currency before you buy.
            </p>
          </div>
          <p className="text-sm font-medium text-foreground">
            {dealCount == null
              ? result.status === "unconfigured"
                ? "No feed connected"
                : "Deals unavailable"
              : `${dealCount} live ${dealCount === 1 ? "deal" : "deals"}`}
          </p>
        </div>
      </header>

      <main className="mx-auto flex w-full max-w-6xl flex-1 flex-col gap-6 px-4 py-6">
        <p className="rounded-lg border border-line bg-card px-4 py-3 text-sm leading-6 text-muted">
          {AFFILIATE_DISCLOSURE}
        </p>

        {result.status === "unconfigured" ? (
          <section className="rounded-xl border border-line bg-card p-6">
            <h2 className="text-lg font-semibold">No deals feed connected yet — check back soon</h2>
            <p className="mt-2 text-sm leading-6 text-muted">
              This page will list public deals once the feed is connected.
            </p>
          </section>
        ) : null}

        {result.status === "error" ? (
          <section
            role="alert"
            className="rounded-xl border border-warn/40 bg-card p-6 text-sm leading-6"
          >
            <h2 className="text-lg font-semibold text-warn">Could not load deals</h2>
            <p className="mt-2">{result.message}</p>
            {result.debug ? (
              <pre className="mt-3 overflow-x-auto rounded-md bg-background p-3 font-mono text-xs text-foreground">
                {result.debug}
              </pre>
            ) : null}
          </section>
        ) : null}

        {result.status === "ok" && result.deals.length === 0 ? (
          <section className="rounded-xl border border-line bg-card p-6">
            <h2 className="text-lg font-semibold">No current deals</h2>
            <p className="mt-2 text-sm leading-6 text-muted">
              The feed loaded, but there are no public deals to show right now.
            </p>
          </section>
        ) : null}

        {result.status === "ok" && result.deals.length > 0 ? (
          <DealsExplorer deals={result.deals} />
        ) : null}
      </main>

      <footer className="border-t border-line bg-card">
        <div className="mx-auto w-full max-w-6xl px-4 py-5 text-sm leading-6 text-muted">
          <p>{AFFILIATE_DISCLOSURE}</p>
          <p className="mt-2">Expiry dates use South African time (Africa/Johannesburg).</p>
        </div>
      </footer>
    </div>
  );
}
