import { CopyCodeButton } from "@/components/CopyCodeButton";
import type { Deal } from "@/lib/deals";

type DealCardProps = {
  deal: Deal;
};

export function DealCard({ deal }: DealCardProps) {
  const rel = deal.affiliate
    ? "noopener noreferrer nofollow sponsored"
    : "noopener noreferrer";

  return (
    <article className="flex h-full flex-col gap-4 rounded-xl border border-line bg-card p-4 shadow-sm">
      <div className="flex flex-wrap items-center gap-2">
        <h2 className="text-base font-semibold text-foreground">{deal.company}</h2>
        {deal.category ? (
          <span className="rounded-full border border-line px-2 py-0.5 text-xs text-muted">
            {deal.category}
          </span>
        ) : null}
        <span
          className={`rounded-full px-2 py-0.5 text-xs font-semibold ${
            deal.currency === "USD"
              ? "bg-usd/10 text-usd"
              : "bg-zar/10 text-zar"
          }`}
        >
          {deal.currency}
        </span>
        {deal.affiliate ? (
          <span className="rounded-full bg-warn/10 px-2 py-0.5 text-xs font-semibold text-warn">
            #ad · Sponsored
          </span>
        ) : null}
      </div>

      <p className="text-sm leading-6 text-foreground">{deal.offer}</p>

      {deal.discount ? (
        <p className="text-2xl font-semibold tracking-tight text-accent">{deal.discount}</p>
      ) : null}

      {deal.minSpend ? (
        <p className="text-sm text-muted">Min spend: {deal.minSpend}</p>
      ) : null}

      <p className="text-sm font-medium text-warn">{deal.expiryLabel}</p>

      {deal.code ? (
        <div className="flex items-center gap-2 rounded-lg border border-dashed border-line bg-background px-3 py-2">
          <code className="min-w-0 flex-1 truncate font-mono text-sm">{deal.code}</code>
          <CopyCodeButton code={deal.code} />
        </div>
      ) : null}

      {deal.link ? (
        <a
          href={deal.link}
          target="_blank"
          rel={rel}
          className="mt-auto inline-flex h-11 items-center justify-center rounded-md bg-accent px-4 text-sm font-semibold text-accent-ink hover:opacity-90"
        >
          View deal
        </a>
      ) : null}
    </article>
  );
}
