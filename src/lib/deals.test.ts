import { afterEach, describe, expect, it, vi } from "vitest";
import {
  detectCurrency,
  expiryLabel,
  isAffiliateFlag,
  isExpired,
  isPersonalFlag,
  loadDeals,
  parseCsv,
  parseDealsCsv,
  sanitizeOutboundUrl,
  todayInJohannesburg,
} from "./deals";

const HEADER =
  "Company,Offer,Code,Discount,Min spend,Expiry,Category,Link,Affiliate,Personal";

function csv(...rows: string[]): string {
  return [HEADER, ...rows].join("\n");
}

describe("RFC 4180 CSV parsing", () => {
  it("parses quoted fields, embedded commas, escaped quotes, and CRLF", () => {
    const input =
      'Company,Offer\r\n"Acme, Inc.","Save ""big"" today, online"\r\nShop,"Line one\nLine two"\n';

    expect(parseCsv(input)).toEqual([
      ["Company", "Offer"],
      ["Acme, Inc.", 'Save "big" today, online'],
      ["Shop", "Line one\nLine two"],
    ]);
  });

  it("trims headers and matches them case-insensitively", () => {
    const deals = parseDealsCsv(
      " company , OFFER , min spend , EXPIRY \nTakealot,R100 off,R500,2099-01-01\n",
      "2026-12-19",
    );

    expect(deals).toHaveLength(1);
    expect(deals[0]?.company).toBe("Takealot");
    expect(deals[0]?.offer).toBe("R100 off");
    expect(deals[0]?.minSpend).toBe("R500");
  });

  it("throws on an unterminated quoted field", () => {
    expect(() => parseCsv('Company,Offer\n"Broken,deal')).toThrow(
      /unterminated quoted field/,
    );
  });
});

describe("Personal filter", () => {
  it.each(["yes", "YES", "true", "TRUE", "1"])(
    "excludes rows where Personal is %s",
    (flag) => {
      const deals = parseDealsCsv(
        csv(`Secret,Hidden deal,,,,,,https://example.com,no,${flag}`),
        "2026-12-19",
      );
      expect(deals).toHaveLength(0);
    },
  );

  it("keeps rows when Personal is blank or no", () => {
    const deals = parseDealsCsv(
      csv(
        "Public Co,Open deal,,,,,,https://example.com,no,",
        "Also Public,Another deal,,,,,,https://example.com,no,no",
      ),
      "2026-12-19",
    );
    expect(deals.map((deal) => deal.company)).toEqual(["Public Co", "Also Public"]);
  });

  it("treats personal flags as case-insensitive truthy values", () => {
    expect(isPersonalFlag(" Yes ")).toBe(true);
    expect(isPersonalFlag("no")).toBe(false);
    expect(isPersonalFlag("")).toBe(false);
  });
});

describe("SAST expiry filtering", () => {
  it("uses Africa/Johannesburg for today, including the UTC+2 date boundary", () => {
    expect(todayInJohannesburg(new Date("2026-12-19T21:30:00.000Z"))).toBe("2026-12-19");
    expect(todayInJohannesburg(new Date("2026-12-19T22:30:00.000Z"))).toBe("2026-12-20");
  });

  it("hides rows whose expiry is strictly before today in SAST", () => {
    const deals = parseDealsCsv(
      csv(
        "Old,Expired deal,,,,2026-12-18,,,no,",
        "Current,Still valid,,,,2026-12-19,,,no,",
        "Soon,Upcoming,,,,2026-12-22,,,no,",
      ),
      "2026-12-19",
    );

    expect(deals.map((deal) => deal.company)).toEqual(["Current", "Soon"]);
    expect(isExpired("2026-12-18", "2026-12-19")).toBe(true);
    expect(isExpired("2026-12-19", "2026-12-19")).toBe(false);
  });

  it("labels a blank expiry as No end date stated", () => {
    const deals = parseDealsCsv(csv("Open Co,No end deal,,,,,,,no,"), "2026-12-19");
    expect(deals).toHaveLength(1);
    expect(deals[0]?.expiry).toBeNull();
    expect(deals[0]?.expiryLabel).toBe("No end date stated");
    expect(expiryLabel(null, "2026-12-19")).toBe("No end date stated");
  });

  it("shows Ends today, Ends in 3 days, and a formatted later date", () => {
    expect(expiryLabel("2026-12-19", "2026-12-19")).toBe("Ends today");
    expect(expiryLabel("2026-12-22", "2026-12-19")).toBe("Ends in 3 days");
    expect(expiryLabel("2027-01-12", "2026-12-19")).toBe("Ends 12 Jan 2027");
  });
});

describe("outbound link sanitization", () => {
  it("allows http and https URLs and rejects javascript or invalid values", () => {
    expect(sanitizeOutboundUrl("https://shop.example/deal")).toBe(
      "https://shop.example/deal",
    );
    expect(sanitizeOutboundUrl("http://shop.example/deal")).toBe(
      "http://shop.example/deal",
    );
    expect(sanitizeOutboundUrl("javascript:alert(1)")).toBeNull();
    expect(sanitizeOutboundUrl("not a url")).toBeNull();
    expect(sanitizeOutboundUrl("")).toBeNull();
  });

  it("strips marketing and email tracking query parameters", () => {
    const cleaned = sanitizeOutboundUrl(
      "https://shop.example/deal?id=42&utm_source=news&utm_medium=email&fbclid=abc&gclid=def&mc_cid=1&mc_eid=2&mkt_tok=3&oly_enc_id=4&oly_anon_id=5&vero_id=6&_hsenc=7&_hsmi=8&hsCtaTracking=9&igshid=10&si=11&ref_src=12&trk=13&tracking_id=14&email_id=15&subscriber_id=16&send_id=17&campaign_id=18&keep=yes",
    );

    expect(cleaned).toBe("https://shop.example/deal?id=42&keep=yes");
  });

  it("drops unsafe links from parsed deals instead of rendering them", () => {
    const deals = parseDealsCsv(
      csv("Bad Link,Offer,,,,,,javascript:alert(1),no,"),
      "2026-12-19",
    );
    expect(deals[0]?.link).toBeNull();
  });
});

describe("USD vs ZAR detection", () => {
  it("detects USD from $, USD, or US$ in Offer, Discount, or Min spend", () => {
    expect(detectCurrency("Save $10", "", "")).toBe("USD");
    expect(detectCurrency("Deal", "USD 20 off", "")).toBe("USD");
    expect(detectCurrency("Deal", "", "US$50")).toBe("USD");
  });

  it("labels rand amounts as ZAR", () => {
    expect(detectCurrency("R200 off", "R200", "R1000")).toBe("ZAR");
    expect(detectCurrency("Free delivery", "10%", "")).toBe("ZAR");
  });

  it("sets the currency field on parsed deals", () => {
    const deals = parseDealsCsv(
      csv(
        "US Store,$15 off,,$15,$40,2099-01-01,Tech,https://example.com,no,",
        "SA Store,R80 off,,R80,R500,2099-01-01,Home,https://example.com,no,",
      ),
      "2026-12-19",
    );

    expect(deals[0]?.currency).toBe("USD");
    expect(deals[1]?.currency).toBe("ZAR");
  });
});

describe("Affiliate detection", () => {
  it.each(["yes", "YES", "true", "1"])("treats Affiliate=%s as sponsored", (flag) => {
    expect(isAffiliateFlag(flag)).toBe(true);
    const deals = parseDealsCsv(
      csv(`Partner,Deal,,,,,,https://example.com,${flag},`),
      "2026-12-19",
    );
    expect(deals[0]?.affiliate).toBe(true);
  });

  it("does not mark blank or no as affiliate", () => {
    expect(isAffiliateFlag("no")).toBe(false);
    expect(isAffiliateFlag("")).toBe(false);
    const deals = parseDealsCsv(
      csv("Direct,Deal,,,,,,https://example.com,no,"),
      "2026-12-19",
    );
    expect(deals[0]?.affiliate).toBe(false);
  });
});

describe("loadDeals", () => {
  afterEach(() => {
    vi.unstubAllGlobals();
    vi.restoreAllMocks();
  });

  it("returns unconfigured when the CSV URL is unset", async () => {
    await expect(loadDeals({ csvUrl: "" })).resolves.toEqual({ status: "unconfigured" });
  });

  it("returns a generic error when fetch fails and debug is off", async () => {
    vi.stubGlobal(
      "fetch",
      vi.fn(async () => new Response("nope", { status: 503, statusText: "Unavailable" })),
    );
    const errorSpy = vi.spyOn(console, "error").mockImplementation(() => {});

    const result = await loadDeals({
      csvUrl: "https://example.com/deals.csv",
      showDebugErrors: "false",
    });

    expect(result).toEqual({
      status: "error",
      message: "The deals feed could not be loaded.",
      debug: null,
    });
    expect(errorSpy).toHaveBeenCalled();
  });

  it("includes the real HTTP error when SHOW_DEBUG_ERRORS is true", async () => {
    vi.stubGlobal(
      "fetch",
      vi.fn(async () => new Response("nope", { status: 404, statusText: "Not Found" })),
    );
    vi.spyOn(console, "error").mockImplementation(() => {});

    const result = await loadDeals({
      csvUrl: "https://example.com/deals.csv",
      showDebugErrors: "true",
    });

    expect(result.status).toBe("error");
    if (result.status === "error") {
      expect(result.debug).toContain("HTTP 404");
    }
  });

  it("fetches once with 30-minute revalidation and parses the CSV", async () => {
    const fetchMock = vi.fn(async () => {
      return new Response(csv("Shop,R50 off,,R50,,2099-01-01,Home,https://shop.example,yes,"), {
        status: 200,
        headers: { "Content-Type": "text/csv" },
      });
    });
    vi.stubGlobal("fetch", fetchMock);

    const result = await loadDeals({ csvUrl: "https://example.com/deals.csv" });

    expect(fetchMock).toHaveBeenCalledTimes(1);
    expect(fetchMock).toHaveBeenCalledWith("https://example.com/deals.csv", {
      next: { revalidate: 1800 },
    });
    expect(result.status).toBe("ok");
    if (result.status === "ok") {
      expect(result.deals).toHaveLength(1);
      expect(result.deals[0]?.affiliate).toBe(true);
    }
  });
});
