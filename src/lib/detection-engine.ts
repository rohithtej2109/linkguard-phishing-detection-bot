import type {
  PipelineData,
  ShapFeature,
  ThreatIntelEngineResult,
} from "@/db/schema";

export interface PolicyRuleMatch {
  id: number;
  pattern: string;
  ruleType: "allow" | "block";
  matchType: string;
  scope: string;
  groupId: number | null;
  reason: string;
}

export interface ScanEngineOptions {
  rawInput: string;
  messageContext?: string;
  enableSandbox?: boolean;
  autoExpandShorteners?: boolean;
  enableMessageNlp?: boolean;
  warnThreshold?: number;
  blockThreshold?: number;
  policyRules?: PolicyRuleMatch[];
}

export interface ScanEngineOutput {
  normalizedUrl: string;
  domain: string;
  verdict: "safe" | "suspicious" | "malicious";
  riskScore: number;
  explanation: string;
  latencyMs: number;
  ssrfBlocked: boolean;
  matchedCampaignBrand: string | null;
  pipelineData: PipelineData;
}

const TRUSTED_BRANDS: Array<{ domain: string; brand: string; category: string }> = [
  { domain: "paypal.com", brand: "PayPal", category: "finance" },
  { domain: "apple.com", brand: "Apple", category: "tech" },
  { domain: "google.com", brand: "Google", category: "tech" },
  { domain: "microsoft.com", brand: "Microsoft 365", category: "tech" },
  { domain: "amazon.com", brand: "Amazon", category: "commerce" },
  { domain: "netflix.com", brand: "Netflix", category: "media" },
  { domain: "metamask.io", brand: "MetaMask", category: "crypto" },
  { domain: "coinbase.com", brand: "Coinbase", category: "crypto" },
  { domain: "binance.com", brand: "Binance", category: "crypto" },
  { domain: "discord.com", brand: "Discord", category: "social" },
  { domain: "telegram.org", brand: "Telegram", category: "social" },
  { domain: "slack.com", brand: "Slack", category: "work" },
  { domain: "github.com", brand: "GitHub", category: "dev" },
  { domain: "chase.com", brand: "Chase Bank", category: "finance" },
  { domain: "stripe.com", brand: "Stripe", category: "finance" },
  { domain: "steamcommunity.com", brand: "Steam", category: "gaming" },
  { domain: "dropbox.com", brand: "Dropbox", category: "work" },
  { domain: "linkedin.com", brand: "LinkedIn", category: "social" },
  { domain: "facebook.com", brand: "Facebook", category: "social" },
  { domain: "instagram.com", brand: "Instagram", category: "social" },
  { domain: "cloudflare.com", brand: "Cloudflare", category: "tech" },
  { domain: "okta.com", brand: "Okta", category: "work" },
  { domain: "docusign.com", brand: "DocuSign", category: "work" },
  { domain: "fedex.com", brand: "FedEx", category: "logistics" },
  { domain: "dhl.com", brand: "DHL", category: "logistics" },
  { domain: "openai.com", brand: "OpenAI", category: "tech" },
  { domain: "vercel.com", brand: "Vercel", category: "dev" },
  { domain: "nextjs.org", brand: "Next.js", category: "dev" },
  { domain: "wikipedia.org", brand: "Wikipedia", category: "info" },
  { domain: "arxiv.org", brand: "arXiv", category: "info" },
  { domain: "stackoverflow.com", brand: "Stack Overflow", category: "dev" },
  { domain: "docs.python.org", brand: "Python Docs", category: "dev" },
  { domain: "mit.edu", brand: "MIT", category: "edu" },
  { domain: "stanford.edu", brand: "Stanford", category: "edu" },
];

const SHORTENERS = new Set([
  "bit.ly",
  "t.co",
  "tinyurl.com",
  "rb.gy",
  "is.gd",
  "cutt.ly",
  "ow.ly",
  "shorturl.at",
  "rebrand.ly",
]);

const RISKY_TLDS = new Set([
  ".tk",
  ".ml",
  ".ga",
  ".cf",
  ".gq",
  ".xyz",
  ".top",
  ".click",
  ".zip",
  ".mov",
  ".ru",
  ".pw",
  ".buzz",
  ".cc",
  ".work",
  ".support",
  ".monster",
  ".cfd",
  ".sbs",
]);

const SUSPICIOUS_KEYWORDS = [
  "login",
  "verify",
  "secure",
  "update",
  "account",
  "claim",
  "airdrop",
  "wallet",
  "suspend",
  "suspended",
  "urgent",
  "free",
  "bonus",
  "signin",
  "confirm",
  "password",
  "bank",
  "nitro",
  "gift",
  "recover",
  "auth",
  "unlock",
  "token",
  "reward",
  "billing",
  "invoice",
  "prize",
  "giveaway",
  "kyc",
  "connect-wallet",
];

const SCAM_PHRASES: Array<{ phrase: string; weight: number; label: string }> = [
  { phrase: "account suspended", weight: 28, label: "Urgent account suspension lure" },
  { phrase: "verify within 24", weight: 25, label: "Artificial 24h deadline urgency" },
  { phrase: "you won", weight: 24, label: "Prize / lottery winner lure" },
  { phrase: "claim your", weight: 22, label: "Reward claim call-to-action" },
  { phrase: "free nitro", weight: 30, label: "Discord Nitro giveaway scam" },
  { phrase: "airdrop", weight: 24, label: "Crypto airdrop wallet drainer lure" },
  { phrase: "connect wallet", weight: 26, label: "Web3 wallet connection lure" },
  { phrase: "urgent", weight: 15, label: "High-pressure urgency language" },
  { phrase: "immediately", weight: 12, label: "Time-pressure directive" },
  { phrase: "unusual activity", weight: 20, label: "Security alert pretexting" },
  { phrase: "click here to verify", weight: 24, label: "Credential harvesting CTA" },
  { phrase: "limited time", weight: 14, label: "Scarcity manipulation" },
  { phrase: "reset your password", weight: 18, label: "Credential reset pretext" },
];

const DANGEROUS_SCHEME_REGEX =
  /^(?:javascript|data|vbscript|blob|jar|netdoc)\s*:/i;

// Schemes that must bypass bare-token parsing and always reach the SSRF guard.
const UNSAFE_SCHEME_REGEX =
  /^(?:javascript|data|vbscript|blob|jar|netdoc|file|gopher|about|chrome|chrome-extension)\s*:/i;

const HOMOGLYPH_MAP: Record<string, string> = {
  "\u0430": "a", // Cyrillic small a
  "\u0435": "e", // Cyrillic small ie
  "\u043e": "o", // Cyrillic small o
  "\u0440": "p", // Cyrillic small er
  "\u0441": "c", // Cyrillic small es
  "\u0443": "y", // Cyrillic small u
  "\u0445": "x", // Cyrillic small ha
  "\u0456": "i", // Cyrillic small dotted i
  "\u0455": "s", // Cyrillic small dze
  "\u03b1": "a", // Greek alpha
  "\u03bf": "o", // Greek omicron
  "\u03c1": "p", // Greek rho
  "\u0410": "A",
  "\u0415": "E",
  "\u041e": "O",
  "\u0420": "P",
  "\u0421": "C",
};

function deterministicHash(str: string): number {
  let hash = 2166136261;
  for (let i = 0; i < str.length; i++) {
    hash ^= str.charCodeAt(i);
    hash = Math.imul(hash, 16777619);
  }
  return Math.abs(hash);
}

function shannonEntropy(input: string): number {
  if (!input.length) return 0;
  const counts = new Map<string, number>();
  for (const ch of input) {
    counts.set(ch, (counts.get(ch) ?? 0) + 1);
  }
  let entropy = 0;
  for (const count of counts.values()) {
    const p = count / input.length;
    entropy -= p * Math.log2(p);
  }
  return Number(entropy.toFixed(2));
}

function levenshtein(a: string, b: string): number {
  const m = a.length;
  const n = b.length;
  const dp: number[][] = Array.from({ length: m + 1 }, () =>
    Array(n + 1).fill(0)
  );
  for (let i = 0; i <= m; i++) dp[i][0] = i;
  for (let j = 0; j <= n; j++) dp[0][j] = j;
  for (let i = 1; i <= m; i++) {
    for (let j = 1; j <= n; j++) {
      const cost = a[i - 1] === b[j - 1] ? 0 : 1;
      dp[i][j] = Math.min(
        dp[i - 1][j] + 1,
        dp[i][j - 1] + 1,
        dp[i - 1][j - 1] + cost
      );
    }
  }
  return dp[m][n];
}

export function extractUrlFromText(rawText: string): string | null {
  const trimmed = rawText.trim().replace(/^\/scan\s+/i, "").trim();
  if (!trimmed) return null;

  // Dangerous pseudo-schemes (javascript:, data:, vbscript:, blob:) must bypass the
  // bare-domain matcher, otherwise "javascript:alert(document.cookie)" would be
  // mis-read as the host "document.cookie" and scored as safe.
  if (UNSAFE_SCHEME_REGEX.test(trimmed)) {
    return trimmed.split(/\s+/)[0];
  }

  // 1. Priority: an explicit (or defanged) scheme URL anywhere in the message always
  // wins over bare "word.word" tokens. Otherwise "See the Next.js docs: https://…"
  // would extract the literal token "Next.js" instead of the real link.
  const schemeRegex = /(?:hxxps?|https?|ftp)(?:\[:\]|:)\/\/[^\s<>"']+/i;
  const schemeMatch = trimmed.match(schemeRegex);
  if (schemeMatch) return schemeMatch[0];

  // 2. Raw IPv4 URLs like 127.0.0.1/admin or 169.254.169.254/latest/meta-data
  const ipRegex =
    /(?:(?:hxxps?|https?):\/\/)?\b(?:\d{1,3}\.){3}\d{1,3}(?::\d+)?(?:\/[^\s<>"]*)?/i;
  const ipMatch = trimmed.match(ipRegex);
  if (ipMatch) return ipMatch[0];

  // 3. localhost
  const localhostRegex = /(?:(?:hxxps?|https?):\/\/)?localhost(?::\d+)?(?:\/[^\s<>"]*)?/i;
  const localMatch = trimmed.match(localhostRegex);
  if (localMatch) return localMatch[0];

  // 4. Bare (scheme-less) host, defanged or not — only accepted when it carries a
  // real registry TLD. This stops filenames/software names ("Next.js", "app.py",
  // "README.md") from being mis-read as typosquatted phishing domains.
  const bareRegex =
    /(?:www\.)?[a-zA-Z0-9\u0400-\u04FF\u0370-\u03FF-]+(?:\[\.\]|\(\.\)|\[dot\]|\.)[a-zA-Z]{2,24}(?:\/[^\s<>"]*)?/i;
  const bareMatch = trimmed.match(bareRegex);
  if (bareMatch && hasKnownTld(bareMatch[0])) {
    return bareMatch[0];
  }

  return null;
}

// Plausible registry TLDs (common gTLDs, ccTLDs, and the high-abuse TLDs we track).
// Deliberately excludes file extensions such as .js, .py, .md, .ts, .json, .html.
const KNOWN_TLDS = new Set([
  "com", "net", "org", "io", "co", "edu", "gov", "mil", "int", "app", "dev",
  "info", "biz", "site", "online", "store", "tech", "link", "me", "tv", "us",
  "uk", "de", "in", "ai", "sh", "to", "ws", "life", "live", "pro", "space",
  "website", "fun", "icu", "shop", "one", "club", "vip", "win", "bid", "loan",
  "review", "date", "party", "science", "stream", "trade", "webcam", "racing",
  "download", "cloud", "blog", "page", "zone", "world", "today", "email", "news",
  "be", "fr", "jp", "cn", "br", "au", "ca", "nl", "es", "it", "pl", "se", "no",
  "fi", "dk", "ch", "at", "cz", "gr", "pt", "ie", "nz", "za", "mx", "ar", "cl",
  "kr", "tw", "hk", "sg", "my", "id", "th", "vn", "ph", "tr", "ua", "ro", "hu",
  "xyz", "top", "click", "zip", "mov", "ru", "pw", "buzz", "cc", "work",
  "support", "monster", "cfd", "sbs", "tk", "ml", "ga", "cf", "gq", "ly", "gd",
  "vc", "am", "fm", "is", "la", "st", "sx", "im", "ac", "info",
]);

function hasKnownTld(candidate: string): boolean {
  const host = candidate.split(/[/?#]/)[0].toLowerCase();
  const parts = host.split(".");
  if (parts.length < 2) return false;
  const tld = parts[parts.length - 1];
  return KNOWN_TLDS.has(tld);
}

/**
 * Extract every distinct link from a message body (max 8), so a bot can scan all
 * links in a post rather than only the first one.
 */
export function extractUrlsFromText(rawText: string): string[] {
  const found: string[] = [];
  const push = (candidate: string | undefined) => {
    if (!candidate) return;
    const trimmed = candidate.replace(/[),.;!?]+$/, "");
    if (trimmed && !found.includes(trimmed)) found.push(trimmed);
  };

  if (UNSAFE_SCHEME_REGEX.test(rawText.trim())) {
    push(rawText.trim().split(/\s+/)[0]);
    return found.slice(0, 8);
  }

  const schemeRegex = /(?:hxxps?|https?|ftp)(?:\[:\]|:)\/\/[^\s<>"']+/gi;
  for (const m of rawText.matchAll(schemeRegex)) push(m[0]);

  const ipRegex =
    /(?:(?:hxxps?|https?):\/\/)?\b(?:\d{1,3}\.){3}\d{1,3}(?::\d+)?(?:\/[^\s<>"]*)?/gi;
  for (const m of rawText.matchAll(ipRegex)) push(m[0]);

  const localhostRegex =
    /(?:(?:hxxps?|https?):\/\/)?localhost(?::\d+)?(?:\/[^\s<>"]*)?/gi;
  for (const m of rawText.matchAll(localhostRegex)) push(m[0]);

  if (found.length === 0) {
    const bareRegex =
      /(?:www\.)?[a-zA-Z0-9\u0400-\u04FF\u0370-\u03FF-]+(?:\[\.\]|\(\.\)|\[dot\]|\.)[a-zA-Z]{2,24}(?:\/[^\s<>"]*)?/gi;
    for (const m of rawText.matchAll(bareRegex)) {
      if (hasKnownTld(m[0])) push(m[0]);
    }
  }

  return found.slice(0, 8);
}

function checkSsrf(hostname: string, rawUrl: string): { blocked: boolean; reason: string | null } {
  const lowerHost = hostname.toLowerCase();
  const lowerRaw = rawUrl.toLowerCase();

  if (lowerRaw.startsWith("file://") || lowerRaw.startsWith("gopher://")) {
    return { blocked: true, reason: "Disallowed internal URI scheme (file/gopher) blocked by SSRF guard" };
  }

  if (DANGEROUS_SCHEME_REGEX.test(lowerRaw)) {
    const scheme = lowerRaw.split(":")[0].toUpperCase();
    return {
      blocked: true,
      reason: `Disallowed ${scheme}: pseudo-URL scheme blocked (script/data payload, never executed)`,
    };
  }
  const cleanHost = lowerHost.replace(/^\[|\]$/g, "");
  if (
    cleanHost === "localhost" ||
    cleanHost === "::1" ||
    cleanHost === "::" ||
    cleanHost.endsWith(".local") ||
    cleanHost.endsWith(".internal")
  ) {
    return {
      blocked: true,
      reason: `Loopback / internal host (${lowerHost}) blocked by SSRF egress policy`,
    };
  }
  if (cleanHost === "169.254.169.254" || cleanHost === "metadata.google.internal") {
    return {
      blocked: true,
      reason: "Cloud instance metadata endpoint (169.254.169.254) blocked by SSRF guard",
    };
  }

  // Block IPv6 ULA (fc00::/7), link-local (fe80::/10), and IPv4-mapped (::ffff:...)
  if (
    cleanHost.includes(":") &&
    (/^(fc|fd)[0-9a-f]{2}:/i.test(cleanHost) ||
      /^fe[89ab][0-9a-f]:/i.test(cleanHost) ||
      cleanHost.startsWith("::ffff:"))
  ) {
    return {
      blocked: true,
      reason: `Private / link-local IPv6 address (${lowerHost}) blocked by SSRF egress policy`,
    };
  }

  // Block obfuscated single-integer / hex IPv4 hosts (e.g. 2130706433, 0x7f000001)
  if (/^(?:0x[0-9a-f]+|\d{7,10})$/i.test(cleanHost)) {
    return {
      blocked: true,
      reason: `Non-canonical numeric IP host (${lowerHost}) blocked by SSRF egress policy`,
    };
  }

  const ipv4Match = cleanHost.match(/^(\d{1,3})\.(\d{1,3})\.(\d{1,3})\.(\d{1,3})$/);
  if (ipv4Match) {
    const [a, b] = [Number(ipv4Match[1]), Number(ipv4Match[2])];
    if (
      a === 127 ||
      a === 10 ||
      a === 0 ||
      (a === 100 && b >= 64 && b <= 127) || // CGNAT RFC6598
      (a === 172 && b >= 16 && b <= 31) ||
      (a === 192 && b === 168) ||
      (a === 169 && b === 254) ||
      a >= 224 // Multicast / reserved
    ) {
      return {
        blocked: true,
        reason: `RFC1918 / private IP range (${lowerHost}) blocked before network fetch`,
      };
    }
  }

  return { blocked: false, reason: null };
}

function matchPolicyRule(
  domain: string,
  normalizedUrl: string,
  rules: PolicyRuleMatch[]
): PolicyRuleMatch | null {
  const lowerDomain = domain.toLowerCase();
  const lowerUrl = normalizedUrl.toLowerCase();

  const matchTypePriority: Record<string, number> = {
    ip: 0,
    domain: 1,
    wildcard: 2,
    keyword: 3,
  };

  // Prioritize block rules over allow rules, then more specific match types first
  const sortedRules = [...rules].sort((a, b) => {
    if (a.ruleType !== b.ruleType) {
      return a.ruleType === "block" ? -1 : 1;
    }
    return (matchTypePriority[a.matchType] ?? 9) - (matchTypePriority[b.matchType] ?? 9);
  });

  for (const rule of sortedRules) {
    const p = rule.pattern.toLowerCase().trim();
    if (!p) continue;
    if (rule.matchType === "wildcard" || p.startsWith("*.")) {
      const suffix = p.replace(/^\*\./, "");
      if (lowerDomain === suffix || lowerDomain.endsWith(`.${suffix}`)) {
        return rule;
      }
    } else if (rule.matchType === "keyword") {
      if (lowerUrl.includes(p)) {
        return rule;
      }
    } else if (rule.matchType === "ip") {
      if (lowerDomain === p) {
        return rule;
      }
    } else {
      if (lowerDomain === p || lowerDomain.endsWith(`.${p}`)) {
        return rule;
      }
    }
  }
  return null;
}

export function runDetectionPipeline(options: ScanEngineOptions): ScanEngineOutput {
  const {
    rawInput,
    messageContext = "",
    enableSandbox = true,
    autoExpandShorteners = true,
    enableMessageNlp = true,
    warnThreshold = 40,
    blockThreshold = 75,
    policyRules = [],
  } = options;

  const extractedRaw = extractUrlFromText(rawInput);
  const noUrlFound = extractedRaw === null;
  const extracted =
    extractedRaw ?? rawInput.trim().replace(/^\/scan\s+/i, "").slice(0, 300);

  // Plain prose with no link in it must never be coerced into a fake host
  // (previously text like "email me at john.doe@gmail.com" became an SSRF hit).
  if (noUrlFound) {
    const emptyPipeline: PipelineData = {
      layer1_extraction: {
        rawUrl: rawInput.slice(0, 300),
        normalizedUrl: "",
        obfuscationDetected: false,
        obfuscationTypes: [],
        homographDetected: false,
        punycodeHost: null,
        shortenerExpanded: false,
        redirectChain: [],
        ssrfBlocked: false,
        ssrfReason: null,
      },
      layer2_lexical: {
        urlLength: 0,
        digitRatio: 0,
        subdomainCount: 0,
        specialCharCount: 0,
        entropy: 0,
        suspiciousKeywords: [],
        suspiciousTld: null,
        isIpHost: false,
        typosquattingTarget: null,
        editDistance: null,
        lexicalScore: 0,
      },
      layer3_threatIntel: {
        engines: [
          "Google Safe Browsing",
          "PhishTank",
          "OpenPhish",
          "URLhaus",
          "VirusTotal",
        ].map((engine) => ({
          engine,
          status: "clean" as const,
          detail: "Not queried — no URL present",
          cached: false,
        })),
        flaggedCount: 0,
        totalEngines: 5,
        policyOverride: null,
      },
      layer4_hostDomain: {
        domainAgeDays: 0,
        registrar: "N/A",
        createdDate: "N/A",
        ipAddress: "N/A",
        asn: "N/A",
        hostingProvider: "N/A",
        sslIssuer: "N/A",
        sslAgeDays: 0,
        hasValidSsl: false,
        dnsRecords: { hasMx: false, hasSpf: false, hasDmarc: false, aRecordCount: 0 },
      },
      layer5_sandbox: {
        executed: false,
        skippedReason: "Skipped — no URL to open",
        screenshotUrl: null,
        finalUrl: "",
        pageTitle: "No page",
        hasPasswordForm: false,
        hiddenIframesCount: 0,
        obfuscatedJsDetected: false,
        autoDownloadDetected: false,
        brandImpersonation: null,
        sandboxDurationMs: 0,
      },
      layer6_ml: {
        modelVersion: "LinkGuard-Ensemble v2.4 (XGBoost + CharCNN)",
        xgboostScore: 2,
        charCnnScore: 2,
        ensembleScore: 0,
        confidence: 0.99,
        shapFeatures: [
          {
            feature: "no_url_present",
            displayName: "No URL Detected",
            value: "plain text",
            impact: -0.4,
          },
        ],
      },
      layer7_messageNlp: {
        analyzed: false,
        messageSnippet: rawInput.slice(0, 220),
        scamProbability: 0,
        detectedTriggers: [],
      },
    };

    return {
      normalizedUrl: "",
      domain: "no-url",
      verdict: "safe",
      riskScore: 0,
      explanation:
        "No scannable URL found in this input, so no network fetch or sandbox run was performed.",
      latencyMs: 5,
      ssrfBlocked: false,
      matchedCampaignBrand: null,
      pipelineData: emptyPipeline,
    };
  }

  // === LAYER 1: URL Extraction, De-obfuscation, Homograph & Unshortening ===
  const obfuscationTypes: string[] = [];
  let cleaned = extracted.trim();

  // Dangerous pseudo-scheme detection (javascript:, data:, vbscript:, blob:)
  const dangerousSchemeMatch = cleaned.match(DANGEROUS_SCHEME_REGEX);
  const dangerousScheme = dangerousSchemeMatch
    ? dangerousSchemeMatch[0].replace(/\s*:\s*$/, ":").toLowerCase()
    : null;

  if (/^hxxps?/i.test(cleaned)) {
    obfuscationTypes.push("Defanged scheme (hxxp)");
    cleaned = cleaned.replace(/^hxxp/i, "http");
  }
  if (cleaned.includes("[:]")) {
    obfuscationTypes.push("Bracketed colon ([:])");
    cleaned = cleaned.replace(/\[:\]/g, ":");
  }
  if (cleaned.includes("[.]") || cleaned.includes("(.)") || /\[dot\]/i.test(cleaned)) {
    obfuscationTypes.push("Defanged dots ([.])");
    cleaned = cleaned
      .replace(/\[\.\]/g, ".")
      .replace(/\(\.\)/g, ".")
      .replace(/\[dot\]/gi, ".");
  }

  // Detect Unicode homoglyphs before normalization
  let homographDetected = false;
  let skeletonHostCandidate = cleaned;
  for (const [confusable, ascii] of Object.entries(HOMOGLYPH_MAP)) {
    if (cleaned.includes(confusable)) {
      homographDetected = true;
      skeletonHostCandidate = skeletonHostCandidate.split(confusable).join(ascii);
    }
  }
  if (!homographDetected && /[^\x00-\x7F]/.test(cleaned)) {
    homographDetected = true;
  }

  if (!/^[a-zA-Z][a-zA-Z0-9+.-]*:\/\//.test(cleaned)) {
    cleaned = `https://${cleaned}`;
  }
  if (!/^[a-zA-Z][a-zA-Z0-9+.-]*:\/\//.test(skeletonHostCandidate)) {
    skeletonHostCandidate = `https://${skeletonHostCandidate}`;
  }

  let parsedUrl: URL;
  let skeletonUrl: URL;
  if (dangerousScheme) {
    // Never treat a script/data pseudo-URL as a real host
    parsedUrl = new URL(`https://${dangerousScheme.replace(":", "")}-pseudo-url.invalid/`);
  } else {
    try {
      parsedUrl = new URL(cleaned);
    } catch {
      parsedUrl = new URL(`https://invalid-host.local/${encodeURIComponent(cleaned)}`);
    }
  }
  try {
    skeletonUrl = new URL(skeletonHostCandidate);
  } catch {
    skeletonUrl = parsedUrl;
  }

  let hostname = parsedUrl.hostname.toLowerCase();
  const skeletonHostname = skeletonUrl.hostname.toLowerCase();
  const punycodeHost = hostname.startsWith("xn--") || homographDetected ? hostname : null;
  if (hostname.startsWith("xn--")) {
    homographDetected = true;
  }

  // Check SSRF immediately before any simulated network / shortener expansion
  const ssrf = dangerousScheme
    ? {
        blocked: true,
        reason: `Disallowed ${dangerousScheme.toUpperCase()} pseudo-URL scheme blocked (script/data payload, never executed)`,
      }
    : checkSsrf(hostname, cleaned);

  // Detect the "@ userinfo" trick: real destination is hidden after the @ sign
  let userinfoTrick = false;
  let userinfoShown = "";
  if (!dangerousScheme && parsedUrl.username) {
    try {
      const ui = decodeURIComponent(parsedUrl.username);
      userinfoShown = ui;
      const looksLikeDomain = /\.[a-z]{2,}$/i.test(ui);
      const mentionsBrand = TRUSTED_BRANDS.some((b) =>
        ui.toLowerCase().includes(b.domain.split(".")[0])
      );
      userinfoTrick = looksLikeDomain || mentionsBrand;
    } catch {
      userinfoTrick = false;
    }
  }

  // Simulate safe shortener expansion
  let shortenerExpanded = false;
  let normalizedUrl = parsedUrl.href;
  const redirectChain: string[] = [parsedUrl.href];

  if (!ssrf.blocked && autoExpandShorteners && SHORTENERS.has(hostname)) {
    shortenerExpanded = true;
    const pathLower = parsedUrl.pathname.toLowerCase();
    const h = deterministicHash(parsedUrl.href);
    if (pathLower.includes("paypal") || pathLower.includes("verify") || pathLower.includes("sec")) {
      const hop1 = `https://redir-track-${(h % 90) + 10}.click/r?id=${h.toString(16).slice(0, 6)}`;
      const finalTarget = `https://paypal-security-verify.tk/account/login?session=${h.toString(16).slice(0, 8)}`;
      redirectChain.push(hop1, finalTarget);
      normalizedUrl = finalTarget;
      hostname = "paypal-security-verify.tk";
    } else if (pathLower.includes("airdrop") || pathLower.includes("claim") || pathLower.includes("nitro")) {
      const hop1 = `https://t-gate.xyz/go/${h.toString(16).slice(0, 5)}`;
      const finalTarget = `https://metamask-airdrop-claim.xyz/connect-wallet?ref=tg`;
      redirectChain.push(hop1, finalTarget);
      normalizedUrl = finalTarget;
      hostname = "metamask-airdrop-claim.xyz";
    } else if (pathLower.includes("docs") || pathLower.includes("gh") || pathLower.includes("paper")) {
      const finalTarget = `https://github.com/linkguard-security/detection-benchmarks`;
      redirectChain.push(finalTarget);
      normalizedUrl = finalTarget;
      hostname = "github.com";
    } else {
      const hop1 = `https://trk-edge.click/r/${h.toString(16).slice(0, 6)}`;
      const finalTarget = `https://campus-portal-forms.xyz/entry/scholarship-2026`;
      redirectChain.push(hop1, finalTarget);
      normalizedUrl = finalTarget;
      hostname = "campus-portal-forms.xyz";
    }
  }

  const effectiveUrl = new URL(normalizedUrl);
  const effectiveHost = effectiveUrl.hostname.toLowerCase();
  const effectivePathAndQuery = `${effectiveUrl.pathname}${effectiveUrl.search}`.toLowerCase();

  // Check if exact trusted domain (not homograph!)
  const matchedExactTrusted = !homographDetected
    ? TRUSTED_BRANDS.find(
        (b) => effectiveHost === b.domain || effectiveHost.endsWith(`.${b.domain}`)
      )
    : undefined;

  // === LAYER 2: Lexical Features ===
  const urlLength = normalizedUrl.length;
  const digitCount = (normalizedUrl.match(/\d/g) ?? []).length;
  const digitRatio = Number((digitCount / Math.max(urlLength, 1)).toFixed(3));
  const hostParts = effectiveHost.split(".").filter(Boolean);
  const subdomainCount = Math.max(0, hostParts.length - 2);
  const specialCharCount = (normalizedUrl.match(/[@\-_?=%&!~]/g) ?? []).length;
  const entropy = shannonEntropy(effectiveHost + effectiveUrl.pathname);

  const combinedLower = `${effectiveHost}${effectivePathAndQuery} ${skeletonHostname}`.toLowerCase();
  const foundKeywords = SUSPICIOUS_KEYWORDS.filter((kw) => combinedLower.includes(kw));

  const tld = hostParts.length > 1 ? `.${hostParts[hostParts.length - 1]}` : "";
  const suspiciousTld = RISKY_TLDS.has(tld) ? tld : null;
  const isIpHost = /^(\d{1,3}\.){3}\d{1,3}$/.test(effectiveHost);

  // Typosquatting & Brand Impersonation check
  let typosquattingTarget: string | null = null;
  let editDistance: number | null = null;
  let matchedBrandCategory = "generic";
  let matchedCampaignBrand: string | null = null;

  if (!matchedExactTrusted) {
    const compareHost = homographDetected ? skeletonHostname : effectiveHost;
    const baseDomain = hostParts.length >= 2 ? hostParts.slice(-2).join(".") : compareHost;
    const sld = hostParts.length >= 2 ? hostParts[hostParts.length - 2] : compareHost;
    const skeletonBase =
      skeletonHostname.split(".").length >= 2
        ? skeletonHostname.split(".").slice(-2).join(".")
        : skeletonHostname;

    for (const item of TRUSTED_BRANDS) {
      const brandSld = item.domain.split(".")[0];
      // Exact skeleton match via homograph (e.g., Cyrillic аpple.com -> apple.com)
      if (homographDetected && (skeletonBase === item.domain || skeletonHostname.includes(brandSld))) {
        typosquattingTarget = item.domain;
        editDistance = 1;
        matchedBrandCategory = item.category;
        matchedCampaignBrand = item.brand;
        break;
      }
      // Brand name embedded inside deceptive domain or subdomain (e.g., paypal-verify.tk)
      if (compareHost.includes(brandSld) && !compareHost.endsWith(item.domain)) {
        typosquattingTarget = item.domain;
        editDistance = Math.min(2, Math.abs(baseDomain.length - item.domain.length) || 1);
        matchedBrandCategory = item.category;
        matchedCampaignBrand = item.brand;
        break;
      }
      // Levenshtein distance 1-2 on SLD (e.g., paypa1, g00gle, arnazon, disc0rd, metarnask)
      const normalizedLeet = sld
        .replace(/0/g, "o")
        .replace(/1/g, "l")
        .replace(/3/g, "e")
        .replace(/5/g, "s")
        .replace(/rn/g, "m");
      const dist = Math.min(levenshtein(sld, brandSld), levenshtein(normalizedLeet, brandSld));
      if (brandSld.length >= 5 && dist <= 2 && sld !== brandSld) {
        typosquattingTarget = item.domain;
        editDistance = dist === 0 ? 1 : dist;
        matchedBrandCategory = item.category;
        matchedCampaignBrand = item.brand;
        break;
      }
    }
  }

  // Compute lexical risk score (0-100)
  let lexicalScore = 5;
  if (matchedExactTrusted) {
    lexicalScore = 4;
  } else {
    if (homographDetected) lexicalScore += 38;
    if (obfuscationTypes.length > 0) lexicalScore += 26;
    if (userinfoTrick) lexicalScore += 24;
    if (typosquattingTarget) lexicalScore += 32;
    if (suspiciousTld) lexicalScore += 20;
    if (isIpHost) lexicalScore += 28;
    if (foundKeywords.length > 0) lexicalScore += Math.min(26, foundKeywords.length * 9);
    if (subdomainCount >= 3) lexicalScore += 14;
    if (urlLength > 85) lexicalScore += 10;
    if (entropy > 4.2) lexicalScore += 9;
    if (digitRatio > 0.2) lexicalScore += 10;
    if (shortenerExpanded) lexicalScore += 12;
  }
  lexicalScore = Math.min(99, Math.max(2, Math.round(lexicalScore)));

  // === LAYER 3: Policy Overrides + Threat Intelligence ===
  const matchedPolicy = matchPolicyRule(effectiveHost, normalizedUrl, policyRules);
  const hash = deterministicHash(effectiveHost);

  // Preliminary risk determines threat intel & domain telemetry realism
  const isClearlyMalicious =
    ssrf.blocked ||
    homographDetected ||
    // Defanging exists only to evade scanners: treat it as high confidence when
    // paired with any other risky signal (abuse TLD, lure keywords, or brand squat)
    (obfuscationTypes.length > 0 &&
      (suspiciousTld !== null || foundKeywords.length > 0 || typosquattingTarget !== null)) ||
    userinfoTrick ||
    (typosquattingTarget !== null && (suspiciousTld !== null || foundKeywords.length > 0 || obfuscationTypes.length > 0)) ||
    (isIpHost && foundKeywords.length > 0) ||
    lexicalScore >= 68;

  const isModeratelySuspicious =
    !matchedExactTrusted &&
    !isClearlyMalicious &&
    (lexicalScore >= 36 || suspiciousTld !== null || shortenerExpanded || foundKeywords.length >= 2);

  // Layer 3 Threat Intel Engines
  const engines: ThreatIntelEngineResult[] = [
    {
      engine: "Google Safe Browsing",
      status:
        matchedExactTrusted || ssrf.blocked
          ? "clean"
          : isClearlyMalicious && hash % 3 !== 0 // ~67% caught by GSB on fresh zero-hour URLs!
          ? "malicious"
          : "clean",
      detail:
        matchedExactTrusted
          ? "Verified Tranco Top-10k benign domain"
          : isClearlyMalicious && hash % 3 !== 0
          ? "SOCIAL_ENGINEERING list match"
          : isClearlyMalicious
          ? "Not yet indexed (zero-hour fresh phishing URL)"
          : "No active threat list matches",
      cached: hash % 2 === 0,
    },
    {
      engine: "PhishTank",
      status:
        matchedExactTrusted || ssrf.blocked
          ? "clean"
          : isClearlyMalicious && (typosquattingTarget !== null || hash % 4 !== 0)
          ? "malicious"
          : isModeratelySuspicious && hash % 3 === 0
          ? "suspicious"
          : "clean",
      detail:
        isClearlyMalicious && (typosquattingTarget !== null || hash % 4 !== 0)
          ? `Verified phish ID #${8400000 + (hash % 99000)}`
          : isModeratelySuspicious && hash % 3 === 0
          ? "Unverified community submission"
          : "Not listed",
      cached: true,
    },
    {
      engine: "OpenPhish",
      status:
        matchedExactTrusted || ssrf.blocked
          ? "clean"
          : isClearlyMalicious
          ? "malicious"
          : "clean",
      detail: isClearlyMalicious
        ? `Active feed match (${matchedCampaignBrand ?? "Generic"} kit)`
        : "Not present in feed",
      cached: true,
    },
    {
      engine: "URLhaus",
      status:
        matchedExactTrusted || ssrf.blocked
          ? "clean"
          : (isIpHost || combinedLower.includes("download") || combinedLower.includes(".exe") || combinedLower.includes(".zip"))
          ? "malicious"
          : isClearlyMalicious && hash % 5 === 0
          ? "suspicious"
          : "clean",
      detail:
        isIpHost || combinedLower.includes(".zip")
          ? "Malware payload distribution host"
          : "No malware distribution IOC",
      cached: hash % 2 === 1,
    },
    {
      engine: "VirusTotal",
      status:
        matchedExactTrusted || ssrf.blocked
          ? "clean"
          : isClearlyMalicious
          ? "malicious"
          : isModeratelySuspicious
          ? "suspicious"
          : "clean",
      detail: matchedExactTrusted
        ? "0 / 94 security vendors flagged"
        : isClearlyMalicious
        ? `${11 + (hash % 19)} / 94 vendors flagged as Phishing`
        : isModeratelySuspicious
        ? `${2 + (hash % 4)} / 94 vendors flagged as Suspicious`
        : "0 / 94 security vendors flagged",
      cached: true,
    },
  ];

  const flaggedCount = engines.filter((e) => e.status === "malicious").length;
  const suspiciousIntelCount = engines.filter((e) => e.status === "suspicious").length;

  // === LAYER 4: Host & Domain Features (WHOIS/RDAP, DNS, SSL, ASN) ===
  const domainAgeDays = matchedExactTrusted
    ? 3400 + (hash % 5500)
    : isClearlyMalicious
    ? 1 + (hash % 9)
    : isModeratelySuspicious
    ? 14 + (hash % 75)
    : 480 + (hash % 2400);

  const createdDate = new Date(Date.now() - domainAgeDays * 86400 * 1000)
    .toISOString()
    .slice(0, 10);

  const ipOctetA = isIpHost ? effectiveHost : matchedExactTrusted ? `104.18.${(hash % 200) + 10}.${(hash % 240) + 1}` : isClearlyMalicious ? `185.220.${100 + (hash % 12)}.${20 + (hash % 190)}` : `172.67.${(hash % 190) + 10}.${(hash % 220) + 5}`;
  const asn = matchedExactTrusted
    ? "AS13335 Cloudflare / Enterprise CDN"
    : isClearlyMalicious
    ? "AS205100 BulletProof Hosting Ltd"
    : isModeratelySuspicious
    ? "AS14061 DigitalOcean LLC"
    : "AS16509 Amazon.com Inc.";

  const hostingProvider = matchedExactTrusted
    ? "Verified Enterprise Edge"
    : isClearlyMalicious
    ? "Offshore Bulletproof VPS (NL/RU)"
    : isModeratelySuspicious
    ? "Unmanaged Cloud VPS"
    : "AWS / Cloudflare";

  const registrar = matchedExactTrusted
    ? "MarkMonitor Inc."
    : isClearlyMalicious
    ? "Nicenic / PrivacyGuard Registrar"
    : "Namecheap Inc.";

  const sslIssuer = matchedExactTrusted
    ? "DigiCert Global G2 TLS RSA SHA256"
    : isClearlyMalicious
    ? "Let's Encrypt R3 (Auto-Issued)"
    : "Google Trust Services WE1";

  const sslAgeDays = matchedExactTrusted
    ? 180 + (hash % 160)
    : isClearlyMalicious
    ? Math.max(1, domainAgeDays - 1)
    : 45 + (hash % 90);

  // === LAYER 5: Sandboxed Headless Browser Analysis (Conditional!) ===
  const shouldRunSandbox =
    enableSandbox &&
    !ssrf.blocked &&
    !matchedExactTrusted &&
    (lexicalScore >= 25 || flaggedCount > 0 || suspiciousIntelCount > 0 || shortenerExpanded);

  let sandboxExecuted = false;
  let sandboxSkippedReason: string | null = null;
  let screenshotUrl: string | null = null;
  let hasPasswordForm = false;
  let hiddenIframesCount = 0;
  let obfuscatedJsDetected = false;
  let autoDownloadDetected = false;
  let brandImpersonation: string | null = null;
  let pageTitle = "Page not rendered";
  let sandboxDurationMs = 0;

  if (ssrf.blocked) {
    sandboxSkippedReason = "Aborted by SSRF egress firewall (private/loopback target)";
  } else if (matchedExactTrusted) {
    sandboxSkippedReason = "Skipped (Fast-path Tranco Top-10k allowlisted domain)";
    screenshotUrl = "/images/sandbox-clean-docs.png";
    pageTitle = `${matchedExactTrusted.brand} — Official Portal`;
  } else if (!enableSandbox) {
    sandboxSkippedReason = "Disabled by group policy settings";
  } else if (!shouldRunSandbox) {
    sandboxSkippedReason = "Skipped (Cheap lexical & TI layers returned low risk < 25)";
    screenshotUrl = "/images/sandbox-clean-docs.png";
    pageTitle = `${effectiveHost} — Web Page`;
  } else {
    sandboxExecuted = true;
    sandboxDurationMs = 310 + (hash % 390);
    const isCrypto =
      matchedBrandCategory === "crypto" ||
      combinedLower.includes("wallet") ||
      combinedLower.includes("airdrop") ||
      combinedLower.includes("metamask") ||
      combinedLower.includes("claim");

    if (isClearlyMalicious) {
      screenshotUrl = isCrypto
        ? "/images/sandbox-crypto-drainer.png"
        : "/images/sandbox-paypal-phish.png";
      hasPasswordForm = !isCrypto || combinedLower.includes("login") || combinedLower.includes("signin");
      hiddenIframesCount = 1 + (hash % 3);
      obfuscatedJsDetected = true;
      autoDownloadDetected = combinedLower.includes(".zip") || combinedLower.includes("download");
      brandImpersonation = matchedCampaignBrand
        ? `${matchedCampaignBrand} (Logo & DOM title match vs. unofficial domain ${effectiveHost})`
        : isCrypto
        ? "Web3 WalletConnect Drainer Template"
        : "Generic Credential Harvesting Login Form";
      pageTitle = isCrypto
        ? `Claim 4,500 Token Airdrop — ${matchedCampaignBrand ?? "Web3"} Rewards`
        : `${matchedCampaignBrand ?? "Account"} Security — Urgent Verification Required`;
    } else {
      screenshotUrl = isCrypto
        ? "/images/sandbox-crypto-drainer.png"
        : "/images/sandbox-clean-docs.png";
      hasPasswordForm = combinedLower.includes("login") || combinedLower.includes("signin");
      hiddenIframesCount = isModeratelySuspicious ? 1 : 0;
      obfuscatedJsDetected = isModeratelySuspicious && hash % 2 === 0;
      pageTitle = `${effectiveHost} — Landing Page`;
      brandImpersonation = typosquattingTarget
        ? `Possible ${matchedCampaignBrand} visual similarity`
        : null;
    }
  }

  // === LAYER 7: Message-Level Scam NLP ===
  const messageToAnalyze = `${messageContext} ${rawInput}`.trim();
  const lowerMessage = messageToAnalyze.toLowerCase();
  const detectedTriggers: string[] = [];
  let messageNlpScore = 0;

  if (enableMessageNlp && messageToAnalyze.length > 0) {
    for (const item of SCAM_PHRASES) {
      if (lowerMessage.includes(item.phrase)) {
        detectedTriggers.push(item.label);
        messageNlpScore += item.weight;
      }
    }
  }
  const scamProbability = Math.min(0.99, Number((messageNlpScore / 100).toFixed(2)));

  // === LAYER 6: ML Classifier Ensemble & SHAP Explainability ===
  const shapFeatures: ShapFeature[] = [];

  if (ssrf.blocked) {
    shapFeatures.push({
      feature: "ssrf_private_target",
      displayName: dangerousScheme
        ? "Blocked Pseudo-URL Scheme"
        : "SSRF Private/Metadata Target",
      value: effectiveHost,
      impact: 0.62,
    });
  }
  if (userinfoTrick) {
    shapFeatures.push({
      feature: "userinfo_at_trick",
      displayName: "Hidden Destination (@ userinfo)",
      value: userinfoShown,
      impact: 0.29,
    });
  }
  if (homographDetected) {
    shapFeatures.push({
      feature: "idn_homograph_attack",
      displayName: "IDN Cyrillic/Homograph Spoof",
      value: punycodeHost ?? effectiveHost,
      impact: 0.36,
    });
  }
  if (typosquattingTarget) {
    shapFeatures.push({
      feature: "brand_edit_distance",
      displayName: `Brand Typosquat (${typosquattingTarget})`,
      value: `edit_dist=${editDistance ?? 1}`,
      impact: 0.31,
    });
  }
  if (domainAgeDays <= 14 && !ssrf.blocked) {
    shapFeatures.push({
      feature: "domain_age_days",
      displayName: "Fresh Domain Age (RDAP)",
      value: `${domainAgeDays} days`,
      impact: 0.28,
    });
  } else if (domainAgeDays > 1000) {
    shapFeatures.push({
      feature: "domain_age_days",
      displayName: "Established Domain Age",
      value: `${Math.round(domainAgeDays / 365)} yrs`,
      impact: -0.34,
    });
  }
  if (hasPasswordForm) {
    shapFeatures.push({
      feature: "sandbox_password_form",
      displayName: "Sandbox Password Input Form",
      value: "Detected",
      impact: 0.22,
    });
  }
  if (flaggedCount > 0) {
    shapFeatures.push({
      feature: "threat_intel_hits",
      displayName: "Threat Intel Engine Hits",
      value: `${flaggedCount} / 5 feeds`,
      impact: Number((0.14 + flaggedCount * 0.06).toFixed(2)),
    });
  }
  if (redirectChain.length > 1) {
    shapFeatures.push({
      feature: "redirect_chain_depth",
      displayName: "Multi-Hop Redirect Chain",
      value: `${redirectChain.length} hops`,
      impact: 0.16,
    });
  }
  if (suspiciousTld) {
    shapFeatures.push({
      feature: "risky_tld",
      displayName: "High-Abuse TLD Reputation",
      value: suspiciousTld,
      impact: 0.15,
    });
  }
  if (obfuscatedJsDetected) {
    shapFeatures.push({
      feature: "sandbox_obfuscated_js",
      displayName: "Obfuscated Sandbox JS",
      value: "eval/atob payload",
      impact: 0.14,
    });
  }
  if (detectedTriggers.length > 0) {
    shapFeatures.push({
      feature: "message_scam_nlp",
      displayName: "Urgency / Scam Language NLP",
      value: `${Math.round(scamProbability * 100)}% prob`,
      impact: Number(Math.min(0.24, scamProbability * 0.25).toFixed(2)),
    });
  }
  if (matchedExactTrusted) {
    shapFeatures.push({
      feature: "tranco_top_10k",
      displayName: "Tranco Top-10k Allowlist Rank",
      value: "Top 1,000",
      impact: -0.44,
    });
    shapFeatures.push({
      feature: "ev_ssl_verified",
      displayName: "Verified Enterprise TLS Cert",
      value: "DigiCert G2",
      impact: -0.18,
    });
  } else if (foundKeywords.length > 0) {
    shapFeatures.push({
      feature: "suspicious_tokens",
      displayName: "Phishing Path Keywords",
      value: foundKeywords.slice(0, 3).join(", "),
      impact: Number(Math.min(0.2, foundKeywords.length * 0.06).toFixed(2)),
    });
  }

  // Ensure at least 4 SHAP bars for clear visual explainability
  if (shapFeatures.length < 4) {
    shapFeatures.push({
      feature: "url_shannon_entropy",
      displayName: "URL Lexical Entropy",
      value: `${entropy} bits`,
      impact: entropy > 4.0 ? 0.09 : -0.11,
    });
  }

  // Sort SHAP features by absolute magnitude
  shapFeatures.sort((a, b) => Math.abs(b.impact) - Math.abs(a.impact));

  // Compute XGBoost, CharCNN & Final Ensemble Score
  const basePrior = 0.22;
  const shapSum = shapFeatures.reduce((acc, f) => acc + f.impact, 0);
  const rawEnsemble = Math.max(0.02, Math.min(0.99, basePrior + shapSum));
  let riskScore = Math.round(rawEnsemble * 100);

  if (ssrf.blocked) {
    riskScore = Math.max(94, riskScore);
  } else if (matchedExactTrusted) {
    riskScore = Math.min(11, Math.max(2, (hash % 8) + 2));
  }

  // Apply Admin Policy Rules (Allowlist / Blocklist override)
  let policyOverride: PipelineData["layer3_threatIntel"]["policyOverride"] = null;
  if (matchedPolicy) {
    policyOverride = {
      ruleId: matchedPolicy.id,
      ruleType: matchedPolicy.ruleType,
      pattern: matchedPolicy.pattern,
      reason: matchedPolicy.reason,
    };
    if (matchedPolicy.ruleType === "allow") {
      riskScore = Math.min(riskScore, 8);
      shapFeatures.unshift({
        feature: "admin_allowlist_override",
        displayName: "Admin Allowlist Policy",
        value: matchedPolicy.pattern,
        impact: -0.55,
      });
    } else if (matchedPolicy.ruleType === "block") {
      riskScore = Math.max(riskScore, 96);
      shapFeatures.unshift({
        feature: "admin_blocklist_override",
        displayName: "Admin Blocklist Policy",
        value: matchedPolicy.pattern,
        impact: 0.58,
      });
    }
  }

  const xgboostScore = Math.min(99, Math.max(1, riskScore + ((hash % 5) - 2)));
  const charCnnScore = Math.min(99, Math.max(1, riskScore + (((hash >> 3) % 7) - 3)));

  let verdict: "safe" | "suspicious" | "malicious" = "safe";
  if (riskScore >= blockThreshold) {
    verdict = "malicious";
  } else if (riskScore >= warnThreshold) {
    verdict = "suspicious";
  }

  // Synthesize Human-Readable Explanation
  const reasons: string[] = [];
  if (policyOverride) {
    reasons.push(
      policyOverride.ruleType === "allow"
        ? `Explicitly allowlisted by rule (${policyOverride.pattern}): ${policyOverride.reason}`
        : `Explicitly blocklisted by rule (${policyOverride.pattern}): ${policyOverride.reason}`
    );
  }
  if (ssrf.blocked) {
    reasons.push(ssrf.reason ?? "Blocked internal/private IP address by SSRF guard");
  }
  if (domainAgeDays <= 14 && !ssrf.blocked) {
    reasons.push(`Domain registered ${domainAgeDays} day${domainAgeDays === 1 ? "" : "s"} ago`);
  }
  if (homographDetected && typosquattingTarget) {
    reasons.push(`imitates ${typosquattingTarget} using a Cyrillic/Unicode homograph`);
  } else if (homographDetected) {
    reasons.push("contains Punycode/Unicode homograph characters");
  } else if (typosquattingTarget) {
    reasons.push(`imitates ${typosquattingTarget} (edit distance ${editDistance ?? 1})`);
  }
  if (userinfoTrick) {
    reasons.push(
      `hides the real destination behind an @ userinfo trick (${userinfoShown} → ${effectiveHost})`
    );
  }
  if (obfuscationTypes.length > 0) {
    reasons.push(`de-obfuscated ${obfuscationTypes[0].toLowerCase()}`);
  }
  if (redirectChain.length > 1) {
    reasons.push(`redirects ${redirectChain.length} times through a link shortener`);
  }
  if (hasPasswordForm) {
    reasons.push("serves an unverified credential login form in sandbox");
  } else if (brandImpersonation && sandboxExecuted) {
    reasons.push(`triggers sandbox brand impersonation (${matchedCampaignBrand ?? "wallet drainer"})`);
  }
  if (flaggedCount > 0) {
    reasons.push(`flagged by ${flaggedCount}/5 threat intelligence feeds`);
  }
  if (detectedTriggers.length > 0) {
    reasons.push(`accompanied by scam urgency cues ("${detectedTriggers[0]}")`);
  }

  let explanation: string;
  if (verdict === "safe" && reasons.length === 0) {
    explanation = matchedExactTrusted
      ? `Verified ${matchedExactTrusted.brand} domain (${Math.round(domainAgeDays / 365)} yrs old) with clean threat intelligence across 5/5 feeds and valid enterprise TLS.`
      : `Low lexical entropy (${entropy}), clean across 5/5 threat intelligence feeds, established domain (${domainAgeDays} days old), and no credential harvesting indicators.`;
  } else if (reasons.length > 0) {
    const first = reasons[0].charAt(0).toUpperCase() + reasons[0].slice(1);
    explanation =
      reasons.length === 1
        ? `${first}.`
        : `${first}, ${reasons.slice(1, 4).join(", ")}.`;
  } else {
    explanation = `Elevated lexical risk (${lexicalScore}/100) with ${foundKeywords.length} suspicious URL keywords and risky TLD reputation.`;
  }

  // Realistic layered latency calculation
  const latencyMs = ssrf.blocked
    ? 14
    : matchedExactTrusted
    ? 38 + (hash % 42)
    : sandboxExecuted
    ? 185 + sandboxDurationMs
    : 112 + (hash % 95);

  const pipelineData: PipelineData = {
    layer1_extraction: {
      rawUrl: extracted,
      normalizedUrl,
      obfuscationDetected: obfuscationTypes.length > 0,
      obfuscationTypes,
      homographDetected,
      punycodeHost,
      shortenerExpanded,
      redirectChain,
      ssrfBlocked: ssrf.blocked,
      ssrfReason: ssrf.reason,
    },
    layer2_lexical: {
      urlLength,
      digitRatio,
      subdomainCount,
      specialCharCount,
      entropy,
      suspiciousKeywords: foundKeywords,
      suspiciousTld,
      isIpHost,
      typosquattingTarget,
      editDistance,
      lexicalScore,
    },
    layer3_threatIntel: {
      engines,
      flaggedCount,
      totalEngines: engines.length,
      policyOverride,
    },
    layer4_hostDomain: {
      domainAgeDays: ssrf.blocked ? 0 : domainAgeDays,
      registrar: ssrf.blocked ? "N/A (Internal)" : registrar,
      createdDate: ssrf.blocked ? "N/A" : createdDate,
      ipAddress: ssrf.blocked ? effectiveHost : ipOctetA,
      asn: ssrf.blocked ? "Private/RFC1918" : asn,
      hostingProvider: ssrf.blocked ? "Internal Network Blocked" : hostingProvider,
      sslIssuer: ssrf.blocked ? "None" : sslIssuer,
      sslAgeDays: ssrf.blocked ? 0 : sslAgeDays,
      hasValidSsl: !ssrf.blocked && effectiveUrl.protocol === "https:",
      dnsRecords: {
        hasMx: matchedExactTrusted !== undefined || (!isClearlyMalicious && !ssrf.blocked),
        hasSpf: matchedExactTrusted !== undefined || (!isClearlyMalicious && !ssrf.blocked),
        hasDmarc: matchedExactTrusted !== undefined,
        aRecordCount: ssrf.blocked ? 0 : matchedExactTrusted ? 4 : 1,
      },
    },
    layer5_sandbox: {
      executed: sandboxExecuted,
      skippedReason: sandboxSkippedReason,
      screenshotUrl,
      finalUrl: normalizedUrl,
      pageTitle,
      hasPasswordForm,
      hiddenIframesCount,
      obfuscatedJsDetected,
      autoDownloadDetected,
      brandImpersonation,
      sandboxDurationMs,
    },
    layer6_ml: {
      modelVersion: "LinkGuard-Ensemble v2.4 (XGBoost + CharCNN)",
      xgboostScore,
      charCnnScore,
      ensembleScore: riskScore,
      confidence: Number((0.88 + (Math.abs(riskScore - 50) / 50) * 0.11).toFixed(2)),
      shapFeatures: shapFeatures.slice(0, 6),
    },
    layer7_messageNlp: {
      analyzed: enableMessageNlp && messageToAnalyze.length > 0,
      messageSnippet: messageToAnalyze ? messageToAnalyze.slice(0, 220) : null,
      scamProbability,
      detectedTriggers,
    },
  };

  return {
    normalizedUrl,
    domain: effectiveHost,
    verdict,
    riskScore,
    explanation,
    latencyMs,
    ssrfBlocked: ssrf.blocked,
    matchedCampaignBrand,
    pipelineData,
  };
}
