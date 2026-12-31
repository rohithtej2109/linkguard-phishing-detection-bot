import type { ThreatIntelEngineResult } from "@/db/schema";

const REQUEST_TIMEOUT_MS = 3500;

async function fetchWithTimeout(
  url: string,
  init: RequestInit
): Promise<Response> {
  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), REQUEST_TIMEOUT_MS);
  try {
    return await fetch(url, { ...init, signal: controller.signal });
  } finally {
    clearTimeout(timer);
  }
}

async function queryGoogleSafeBrowsing(
  targetUrl: string
): Promise<ThreatIntelEngineResult | null> {
  const apiKey = process.env.GOOGLE_SAFE_BROWSING_API_KEY?.trim();
  if (!apiKey) return null;

  try {
    const res = await fetchWithTimeout(
      `https://safebrowsing.googleapis.com/v4/threatMatches:find?key=${encodeURIComponent(apiKey)}`,
      {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          client: { clientId: "linkguard", clientVersion: "1.0.0" },
          threatInfo: {
            threatTypes: [
              "MALWARE",
              "SOCIAL_ENGINEERING",
              "UNWANTED_SOFTWARE",
              "POTENTIALLY_HARMFUL_APPLICATION",
            ],
            platformTypes: ["ANY_PLATFORM"],
            threatEntryTypes: ["URL"],
            threatEntries: [{ url: targetUrl }],
          },
        }),
      }
    );

    if (!res.ok) return null;
    const data = (await res.json()) as {
      matches?: Array<{ threatType?: string }>;
    };
    const matches = data.matches ?? [];
    if (matches.length > 0) {
      const types = [...new Set(matches.map((m) => m.threatType).filter(Boolean))];
      return {
        engine: "Google Safe Browsing",
        status: "malicious",
        detail: `Live API match: ${types.join(", ") || "THREAT_MATCH"}`,
        cached: false,
      };
    }

    return {
      engine: "Google Safe Browsing",
      status: "clean",
      detail: "Live API check: No threat list matches",
      cached: false,
    };
  } catch {
    return null;
  }
}

async function queryVirusTotal(
  targetUrl: string
): Promise<ThreatIntelEngineResult | null> {
  const apiKey = process.env.VIRUSTOTAL_API_KEY?.trim();
  if (!apiKey) return null;

  try {
    const urlId = Buffer.from(targetUrl).toString("base64url");
    const res = await fetchWithTimeout(
      `https://www.virustotal.com/api/v3/urls/${urlId}`,
      {
        method: "GET",
        headers: { "x-apikey": apiKey },
      }
    );

    if (!res.ok) return null;
    const data = (await res.json()) as {
      data?: {
        attributes?: {
          last_analysis_stats?: {
            malicious?: number;
            suspicious?: number;
            harmless?: number;
            undetected?: number;
          };
        };
      };
    };

    const stats = data.data?.attributes?.last_analysis_stats;
    if (!stats) return null;

    const malicious = stats.malicious ?? 0;
    const suspicious = stats.suspicious ?? 0;
    const total =
      malicious +
      suspicious +
      (stats.harmless ?? 0) +
      (stats.undetected ?? 0);

    if (malicious >= 2) {
      return {
        engine: "VirusTotal",
        status: "malicious",
        detail: `Live API: ${malicious} / ${total} vendors flagged malicious`,
        cached: false,
      };
    }
    if (malicious === 1 || suspicious >= 2) {
      return {
        engine: "VirusTotal",
        status: "suspicious",
        detail: `Live API: ${malicious} malicious, ${suspicious} suspicious / ${total} vendors`,
        cached: false,
      };
    }

    return {
      engine: "VirusTotal",
      status: "clean",
      detail: `Live API: 0 / ${total} vendors flagged`,
      cached: false,
    };
  } catch {
    return null;
  }
}

async function queryUrlhaus(
  targetUrl: string
): Promise<ThreatIntelEngineResult | null> {
  const enabled = process.env.ENABLE_LIVE_URLHAUS === "true";
  const authKey = process.env.URLHAUS_AUTH_KEY?.trim();
  if (!enabled && !authKey) return null;

  try {
    const headers: Record<string, string> = {
      "Content-Type": "application/x-www-form-urlencoded",
    };
    if (authKey) {
      headers["Auth-Key"] = authKey;
    }

    const res = await fetchWithTimeout("https://urlhaus-api.abuse.ch/v1/url/", {
      method: "POST",
      headers,
      body: new URLSearchParams({ url: targetUrl }).toString(),
    });

    if (!res.ok) return null;
    const data = (await res.json()) as {
      query_status?: string;
      threat?: string;
      url_status?: string;
    };

    if (data.query_status === "ok") {
      return {
        engine: "URLhaus",
        status: "malicious",
        detail: `Live API: ${data.threat ?? "malware_download"} (${data.url_status ?? "active"})`,
        cached: false,
      };
    }

    if (data.query_status === "no_results") {
      return {
        engine: "URLhaus",
        status: "clean",
        detail: "Live API: Not listed in URLhaus",
        cached: false,
      };
    }

    return null;
  } catch {
    return null;
  }
}

/**
 * Queries configured live threat-intel APIs in parallel.
 * Returns a map keyed by engine name for any provider that responded;
 * unconfigured or failing providers are omitted so callers keep heuristic fallback.
 */
export async function queryLiveThreatIntel(
  normalizedUrl: string
): Promise<Map<string, ThreatIntelEngineResult>> {
  const results = await Promise.all([
    queryGoogleSafeBrowsing(normalizedUrl),
    queryVirusTotal(normalizedUrl),
    queryUrlhaus(normalizedUrl),
  ]);

  const map = new Map<string, ThreatIntelEngineResult>();
  for (const item of results) {
    if (item) {
      map.set(item.engine, item);
    }
  }
  return map;
}
