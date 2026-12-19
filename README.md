# 3Pillars Deals

Standalone South African deals site. It reads a published Google Sheet CSV and lists current public offers.

This is not the Past and Present hardware shop, and it is not the 3Pillars B2B portal.

## Local setup

```bash
npm install
cp .env.example .env.local
npm run dev
```

## Environment variables

| Name | Purpose |
| --- | --- |
| `DEALS_PUBLIC_CSV_URL` | Published Google Sheet CSV URL for the Public tab. Leave empty to show the unconfigured empty state. |
| `SHOW_DEBUG_ERRORS` | Set to `true` to show the real fetch or parse error on the page. When unset, the page shows a generic error and the server still logs the real error. |

The CSV is fetched on the server with a 30-minute revalidation window.

Expected columns: `Company`, `Offer`, `Code`, `Discount`, `Min spend`, `Expiry`, `Category`, `Link`, `Affiliate`. An optional `Personal` column is used only to hide private rows.

## Scripts

```bash
npm run test
npm run lint
npm run build
```

## Vercel

Set `DEALS_PUBLIC_CSV_URL` and, if needed, `SHOW_DEBUG_ERRORS` in the Vercel project environment, then deploy this Next.js app.
