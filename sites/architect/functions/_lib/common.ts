// Shared helpers for the lead Functions (lead intake, click tracking, leads panel).
// No route lives here: this folder only exports helpers.

export type D1Result<T = unknown> = { results: T[]; meta?: { changes?: number } };
export type D1Stmt = {
  bind(...v: unknown[]): D1Stmt;
  all<T = unknown>(): Promise<D1Result<T>>;
  first<T = unknown>(): Promise<T | null>;
  run(): Promise<D1Result>;
};
export type D1Database = { prepare(q: string): D1Stmt; batch(stmts: D1Stmt[]): Promise<D1Result[]> };

export interface Env {
  DB: D1Database;
  IP_SALT?: string; // secret used to hash client IPs for throttling (raw IPs are never stored)
  LANDING_ID?: string; // fallback landing id when a request does not name a known one
  LEADS_USERS?: string; // panel users: comma-separated "name:password" pairs
  LEADS_SECRET?: string; // HMAC key for panel sessions
  MAIL_PROVIDER?: string; // "resend" turns lead e-mails on; unset = off
  RESEND_API_KEY?: string;
  MAIL_FROM?: string; // e.g. "Leads <leads@example.com>"
  LEAD_EMAIL_TO?: string; // comma-separated recipients
  HUB_URL?: string; // agency leads panel (koranga-leads); with HUB_API_KEY every lead and click is copied there
  HUB_API_KEY?: string; // that panel's API key for this client (secret)
  LEAD_TEST_KEY?: string; // secret; a request with cookie lp_test=<key> is a test (see isTestRequest)
  TEST_EMAIL_TO?: string; // recipients of test-lead e-mails (never the client); empty = no e-mail for tests
}

export type Ctx = {
  request: Request;
  env: Env;
  params: { path?: string[] };
  waitUntil(p: Promise<unknown>): void;
};

export const enc = new TextEncoder();
const dec = new TextDecoder();

export const NO_STORE = { "cache-control": "no-store", "x-robots-tag": "noindex, nofollow" };

export const json = (data: unknown, status = 200, extra: Record<string, string> = {}) =>
  new Response(JSON.stringify(data), {
    status,
    headers: { "content-type": "application/json; charset=utf-8", ...NO_STORE, ...extra },
  });

export const b64u = (buf: ArrayBuffer | Uint8Array) =>
  btoa(String.fromCharCode(...new Uint8Array(buf))).replace(/\+/g, "-").replace(/\//g, "_").replace(/=+$/, "");
export const fromB64u = (s: string) => Uint8Array.from(atob(s.replace(/-/g, "+").replace(/_/g, "/")), (c) => c.charCodeAt(0));
export const b64uText = (s: string) => b64u(enc.encode(s));
export const textFromB64u = (s: string) => dec.decode(fromB64u(s));

export async function hmac(secret: string, data: string) {
  const key = await crypto.subtle.importKey("raw", enc.encode(secret), { name: "HMAC", hash: "SHA-256" }, false, ["sign"]);
  return b64u(await crypto.subtle.sign("HMAC", key, enc.encode(data)));
}

export function safeEqual(a: string, b: string) {
  if (a.length !== b.length) return false;
  let r = 0;
  for (let i = 0; i < a.length; i++) r |= a.charCodeAt(i) ^ b.charCodeAt(i);
  return r === 0;
}

// ---------------------------------------------------------------------------
// Input cleaning

// Control characters become spaces; invisible direction/format marks are dropped.
const CONTROL_RE = /[\u0000-\u001f\u007f-\u009f]/g;
const INVISIBLE_RE = /[\u200b\u200e\u200f\u202a-\u202e\u2066-\u2069\ufeff]/g;

/** Trimmed single-line string capped at `max` chars, or null when empty / not a string. */
export function clean(v: unknown, max: number): string | null {
  if (typeof v !== "string") return null;
  const s = v.replace(INVISIBLE_RE, "").replace(CONTROL_RE, " ").replace(/\s+/g, " ").trim().slice(0, max);
  return s || null;
}

/** Multi-line text (notes): keeps line breaks, drops other control characters. */
export function cleanText(v: unknown, max: number): string | null {
  if (typeof v !== "string") return null;
  const s = v
    .replace(/\r\n?/g, "\n")
    .replace(INVISIBLE_RE, "")
    .replace(/[\u0000-\u0009\u000b-\u001f\u007f-\u009f]/g, "")
    .trim()
    .slice(0, max);
  return s || null;
}

/** Same-site path ("/a/?x=1"); anything else (full URLs, "//host", "javascript:") is dropped. */
export function cleanPath(v: unknown, max = 300): string | null {
  const s = clean(v, max);
  return s && s.startsWith("/") && !s.startsWith("//") ? s : null;
}

/**
 * Normalize an Israeli phone number to local format (0XXXXXXXXX) or return null.
 * Mirrors normalizeIlPhone in src/lib/lead-form.ts; keep both in sync.
 */
export function normalizeIlPhone(raw: unknown): string | null {
  if (typeof raw !== "string" || raw.length > 40) return null;
  let p = raw.replace(/[^\d+]/g, "");
  if (p.indexOf("+") > 0) return null;
  p = p.replace(/^(?:\+|00)?972(?:0)?/, "0");
  if (!/^\d+$/.test(p)) return null;
  if (/^05\d{8}$/.test(p)) return p; // mobile
  if (/^07\d{8}$/.test(p)) return p; // VoIP / 07x
  if (/^0[2-489]\d{7}$/.test(p)) return p; // landline
  return null;
}

/** "0541234567" -> "054-123-4567", "031234567" -> "03-123-4567". */
export function formatIlPhone(p: string) {
  if (/^0[57]\d{8}$/.test(p)) return `${p.slice(0, 3)}-${p.slice(3, 6)}-${p.slice(6)}`;
  if (/^0\d{8}$/.test(p)) return `${p.slice(0, 2)}-${p.slice(2, 5)}-${p.slice(5)}`;
  return p;
}

/** International digits for wa.me / tel: links ("0541234567" -> "972541234567"). */
export const intlPhone = (p: string) => `972${p.replace(/^0/, "")}`;

export function deviceFromUA(req: Request): "mobile" | "tablet" | "desktop" {
  const ua = req.headers.get("user-agent") || "";
  if (/iPad|Tablet|PlayBook|Silk|Kindle|Android(?!.*Mobi)/i.test(ua)) return "tablet";
  if (/Mobi|iPhone|iPod|Android|Windows Phone|IEMobile|Opera Mini|BlackBerry/i.test(ua)) return "mobile";
  if (req.headers.get("sec-ch-ua-mobile") === "?1") return "mobile";
  return "desktop";
}

// ---------------------------------------------------------------------------
// Attribution

export const ATTR_FIELDS = ["utm_source", "utm_medium", "utm_campaign", "utm_term", "utm_content", "gclid"] as const;
export const ATTR_MAX = 300;

export type Attribution = {
  landing_page: string | null;
  referrer: string | null;
} & Record<(typeof ATTR_FIELDS)[number], string | null>;

export function pickAttribution(b: Record<string, unknown>): Attribution {
  const out = {
    landing_page: cleanPath(b.landing_page, ATTR_MAX),
    referrer: clean(b.referrer, ATTR_MAX),
  } as Attribution;
  for (const k of ATTR_FIELDS) out[k] = clean(b[k], ATTR_MAX);
  return out;
}

export const LANDINGS: Record<string, string> = { design: "עיצוב פנים", architect: "אדריכלות" };

export function landingOf(v: unknown, env: Env) {
  if (typeof v === "string" && v in LANDINGS) return v;
  const d = env.LANDING_ID || "design";
  return d in LANDINGS ? d : "design";
}

// ---------------------------------------------------------------------------
// Request checks and throttling

/**
 * QA on production without reaching the client: the tester's browser carries the cookie
 * lp_test=<LEAD_TEST_KEY> (a secret, at least 16 characters). Such a lead is mailed only to
 * TEST_EMAIL_TO and goes to the agency panel marked as a test; clicks are marked too.
 */
export function isTestRequest(env: Env, req: Request) {
  const want = env.LEAD_TEST_KEY || "";
  if (want.length < 16) return false;
  const m = /(?:^|;\s*)lp_test=([^;]+)/.exec(req.headers.get("cookie") || "");
  return !!m && safeEqual(m[1].trim(), want);
}

/** Origin (or Referer) host must equal the request host. Missing both = not same-origin. */
export function isSameOrigin(req: Request) {
  const host = new URL(req.url).host;
  const src = req.headers.get("origin") || req.headers.get("referer");
  if (!src || src === "null") return false;
  try {
    return new URL(src).host === host;
  } catch {
    return false;
  }
}

/** Public endpoints: reject browser requests sent from other sites (requests without Origin are allowed). */
export function isForeignOrigin(req: Request) {
  const o = req.headers.get("origin");
  if (!o) return false;
  try {
    return new URL(o).host !== new URL(req.url).host;
  } catch {
    return true;
  }
}

/** Non-reversible per-client key: HMAC of the connecting IP with a server secret. */
export async function clientKey(env: Env, req: Request) {
  const ip = req.headers.get("cf-connecting-ip") || "unknown";
  const salt = env.IP_SALT || env.LEADS_SECRET || "lp-ip";
  return (await hmac(salt, `ip:${ip}`)).slice(0, 22);
}

/** The visitor's device, for spotting repeated taps: client IP + user agent, hashed (nothing raw is stored). */
export async function deviceKey(env: Env, req: Request) {
  const ip = req.headers.get("cf-connecting-ip") || "unknown";
  const ua = req.headers.get("user-agent") || "";
  const salt = env.IP_SALT || env.LEADS_SECRET || "lp-ip";
  return (await hmac(salt, `dev:${ip}|${ua}`)).slice(0, 22);
}

export async function overLimit(db: D1Database, key: string, limit: number, windowMs: number) {
  const row = await db
    .prepare("SELECT COUNT(*) AS n FROM rate_hits WHERE key = ?1 AND ts > ?2")
    .bind(key, Date.now() - windowMs)
    .first<{ n: number }>();
  return (row?.n ?? 0) >= limit;
}

/** Statement that records one hit (run it alone or inside a batch). */
export const hitStmt = (db: D1Database, key: string) => db.prepare("INSERT INTO rate_hits (key, ts) VALUES (?1, ?2)").bind(key, Date.now());

/** Occasionally drop throttle rows older than a day. */
export async function pruneHits(db: D1Database, force = false) {
  if (!force && Math.random() > 0.05) return;
  await db.prepare("DELETE FROM rate_hits WHERE ts < ?1").bind(Date.now() - 864e5).run();
}

/**
 * Read a small request body as an object: JSON (any content type, e.g. sendBeacon text/plain) or,
 * when `forms` is on, form data.
 */
export async function readBody(
  req: Request,
  maxBytes = 16 * 1024,
  forms = true,
): Promise<{ data: Record<string, unknown>; form: boolean } | null> {
  const len = Number(req.headers.get("content-length") || 0);
  if (len > maxBytes) return null;
  const ct = req.headers.get("content-type") || "";
  try {
    if (forms && /application\/x-www-form-urlencoded|multipart\/form-data/i.test(ct)) {
      const fd = await req.formData();
      const data: Record<string, unknown> = {};
      fd.forEach((v, k) => {
        if (typeof v === "string") data[k] = v;
      });
      return { data, form: true };
    }
    const text = await req.text();
    if (text.length > maxBytes) return null;
    const data = JSON.parse(text);
    return data && typeof data === "object" && !Array.isArray(data) ? { data, form: false } : null;
  } catch {
    return null;
  }
}

// ---------------------------------------------------------------------------
// Time (Asia/Jerusalem)

export const TZ = "Asia/Jerusalem";
const WEEKDAYS = ["Sun", "Mon", "Tue", "Wed", "Thu", "Fri", "Sat"];
const tzFmt = new Intl.DateTimeFormat("en-GB", {
  timeZone: TZ,
  year: "numeric",
  month: "2-digit",
  day: "2-digit",
  hour: "2-digit",
  minute: "2-digit",
  second: "2-digit",
  hourCycle: "h23",
  weekday: "short",
});

export function tzParts(d: Date) {
  const o: Record<string, string> = {};
  for (const p of tzFmt.formatToParts(d)) o[p.type] = p.value;
  return { y: +o.year, m: +o.month, d: +o.day, hh: +o.hour, mi: +o.minute, ss: +o.second, wd: WEEKDAYS.indexOf(o.weekday) };
}

/** UTC instant of local midnight (Israel time) of the given calendar day. Day overflow is allowed (d = 0, 32 ...). */
export function localMidnightUtc(y: number, m: number, d: number) {
  const guess = Date.UTC(y, m - 1, d);
  const offset = (t: number) => {
    const p = tzParts(new Date(t));
    return Date.UTC(p.y, p.m - 1, p.d, p.hh, p.mi, p.ss) - t;
  };
  let t = guess - offset(guess);
  t = guess - offset(t); // settle across a DST change
  return new Date(t);
}

const pad = (n: number) => String(n).padStart(2, "0");

/** "03/12/26 14:05" (Israel time). */
export function fmtLocal(iso: string) {
  const d = new Date(iso);
  if (isNaN(+d)) return iso;
  const p = tzParts(d);
  return `${pad(p.d)}/${pad(p.m)}/${String(p.y).slice(2)} ${pad(p.hh)}:${pad(p.mi)}`;
}

/** { date: "2026-12-03", time: "14:05" } (Israel time) for exports. */
export function localDateTime(iso: string) {
  const d = new Date(iso);
  if (isNaN(+d)) return { date: iso, time: "" };
  const p = tzParts(d);
  return { date: `${p.y}-${pad(p.m)}-${pad(p.d)}`, time: `${pad(p.hh)}:${pad(p.mi)}` };
}

export function escapeHtml(v: unknown) {
  return String(v ?? "")
    .replace(/&/g, "&amp;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;")
    .replace(/"/g, "&quot;")
    .replace(/'/g, "&#39;");
}
