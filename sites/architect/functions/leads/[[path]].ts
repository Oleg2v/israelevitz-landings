// Leads panel: /leads/ (dashboard), /leads/login, /leads/logout, /leads/api/{status,note},
// /leads/export.csv, /leads/clicks.csv. Users come from LEADS_USERS ("name:password,name:password").
import {
  type Ctx,
  type Env,
  b64u,
  b64uText,
  cleanText,
  clientKey,
  formatIlPhone,
  hitStmt,
  hmac,
  isSameOrigin,
  json,
  LANDINGS,
  localDateTime,
  localMidnightUtc,
  NO_STORE,
  overLimit,
  pruneHits,
  readBody,
  safeEqual,
  textFromB64u,
  tzParts,
} from "../_lib/common";
import {
  type ClickRow,
  type Dashboard,
  type Filters,
  type LeadRow,
  type ListPage,
  CHANNEL_LABEL,
  DEVICE_LABEL,
  renderBounce,
  renderDashboard,
  renderLogin,
  renderMessage,
  STATUS_LABEL,
  STATUS_ORDER,
} from "../_lib/panel-view";

const COOKIE = "lp_admin";
const SESSION_DAYS = 14;
const FAIL_LIMIT = 8; // failed logins per client per window
const FAIL_WINDOW_MS = 15 * 60 * 1000;
const PAGE_SIZE = 100;
const EXPORT_MAX = 50_000;
const UUID_RE = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/;
const DATE_RE = /^(\d{4})-(\d{2})-(\d{2})$/;

const LEAD_COLS =
  "id, created_at, landing, channel, name, phone, page, landing_page, referrer, utm_source, utm_medium, utm_campaign, utm_term, utm_content, gclid, device, status, note, updated_at";
const CLICK_COLS = "id, created_at, landing, kind, page, landing_page, referrer, utm_source, utm_medium, utm_campaign, utm_term, utm_content, gclid, device";

// ---------------------------------------------------------------------------
// Responses

function htmlResponse(body: string, status = 200, nonce = "", extra: Record<string, string> = {}) {
  return new Response(body, {
    status,
    headers: {
      "content-type": "text/html; charset=utf-8",
      ...NO_STORE,
      "content-security-policy": `default-src 'none'; style-src 'unsafe-inline'; script-src ${nonce ? `'nonce-${nonce}'` : "'none'"}; connect-src 'self'; img-src 'self' data:; font-src 'self'; form-action 'self'; base-uri 'none'; frame-ancestors 'none'`,
      "x-frame-options": "DENY",
      "x-content-type-options": "nosniff",
      "referrer-policy": "same-origin",
      ...extra,
    },
  });
}

const redirect = (to: string, extra: Record<string, string> = {}) =>
  new Response(null, { status: 303, headers: { location: to, ...NO_STORE, ...extra } });

// ---------------------------------------------------------------------------
// Users and sessions

type User = { name: string; pw: string };

function users(env: Env): User[] {
  return (env.LEADS_USERS || "")
    .split(",")
    .map((pair) => {
      const i = pair.indexOf(":");
      return i > 0 ? { name: pair.slice(0, i).trim(), pw: pair.slice(i + 1).trim() } : null;
    })
    .filter((u): u is User => !!u && !!u.name && u.pw.length >= 6);
}

/** Fingerprint of a user's current password: sessions die when the password changes. */
const userKey = async (env: Env, u: User) => (await hmac(env.LEADS_SECRET!, `user:${u.name}:${u.pw}`)).slice(0, 16);

/** Compares the password with every configured user (no early exit) using equal-length digests. */
async function findUser(env: Env, password: string) {
  const probe = await hmac(env.LEADS_SECRET!, `pw:${password}`);
  let match: User | null = null;
  for (const u of users(env)) {
    const ok = safeEqual(probe, await hmac(env.LEADS_SECRET!, `pw:${u.pw}`));
    if (ok && !match) match = u;
  }
  return match;
}

async function issueSession(env: Env, u: User) {
  const payload = b64uText(JSON.stringify({ name: u.name, k: await userKey(env, u), exp: Date.now() + SESSION_DAYS * 864e5 }));
  return `${payload}.${await hmac(env.LEADS_SECRET!, `session:${payload}`)}`;
}

function cookieValue(req: Request, name: string) {
  for (const part of (req.headers.get("cookie") || "").split(";")) {
    const i = part.indexOf("=");
    if (i > 0 && part.slice(0, i).trim() === name) return part.slice(i + 1).trim();
  }
  return "";
}

async function readSession(env: Env, req: Request): Promise<string | null> {
  const [payload, sig] = cookieValue(req, COOKIE).split(".");
  if (!payload || !sig) return null;
  if (!safeEqual(sig, await hmac(env.LEADS_SECRET!, `session:${payload}`))) return null;
  try {
    const { name, k, exp } = JSON.parse(textFromB64u(payload));
    if (typeof name !== "string" || typeof k !== "string" || typeof exp !== "number" || exp < Date.now()) return null;
    const u = users(env).find((x) => x.name === name);
    if (!u || !safeEqual(k, await userKey(env, u))) return null; // user removed or password changed
    return name;
  } catch {
    return null;
  }
}

const sessionCookie = (token: string, maxAge: number) => `${COOKIE}=${token}; Path=/leads; Max-Age=${maxAge}; HttpOnly; Secure; SameSite=Strict`;

// ---------------------------------------------------------------------------
// Filters and queries

function parseFilters(sp: URLSearchParams): Filters {
  const pick = (k: string, allowed: readonly string[]) => {
    const v = sp.get(k) || "";
    return allowed.includes(v) ? v : "";
  };
  const date = (k: string) => {
    const v = sp.get(k) || "";
    return DATE_RE.test(v) && !isNaN(Date.parse(v)) ? v : "";
  };
  return {
    status: pick("status", STATUS_ORDER),
    from: date("from"),
    to: date("to"),
    landing: pick("landing", Object.keys(LANDINGS)),
    channel: pick("channel", ["form", "whatsapp"]),
  };
}

function dayStartIso(v: string, addDays = 0) {
  const [, y, m, d] = v.match(DATE_RE)!;
  return localMidnightUtc(+y, +m, +d + addDays).toISOString();
}

type Where = { sql: string; args: unknown[] };

function where(f: Filters, opts: { dates?: boolean; status?: boolean; channel?: boolean } = {}): Where {
  const c: string[] = [];
  const args: unknown[] = [];
  if (f.landing) {
    c.push("landing = ?");
    args.push(f.landing);
  }
  if (opts.dates !== false && f.from) {
    c.push("created_at >= ?");
    args.push(dayStartIso(f.from));
  }
  if (opts.dates !== false && f.to) {
    c.push("created_at < ?");
    args.push(dayStartIso(f.to, 1));
  }
  if (opts.status && f.status) {
    c.push("status = ?");
    args.push(f.status);
  }
  if (opts.channel && f.channel) {
    c.push("channel = ?");
    args.push(f.channel);
  }
  return { sql: c.length ? ` WHERE ${c.join(" AND ")}` : "", args };
}

/** Start of this week (Sunday) and this month, Israel time, as ISO strings. */
function periodStarts() {
  const p = tzParts(new Date());
  return { week: localMidnightUtc(p.y, p.m, p.d - p.wd).toISOString(), month: localMidnightUtc(p.y, p.m, 1).toISOString() };
}

const pageParam = (sp: URLSearchParams, k: string) => Math.max(1, Math.min(10_000, parseInt(sp.get(k) || "1", 10) || 1));

async function loadDashboard(env: Env, user: string, sp: URLSearchParams): Promise<Dashboard> {
  const f = parseFilters(sp);
  const db = env.DB;
  const range = where(f); // landing + dates
  const landingOnly = where(f, { dates: false });
  const list = where(f, { status: true, channel: true });
  const { week, month } = periodStarts();
  const showClicks = f.channel !== "form";
  const p = pageParam(sp, "p");
  const cp = pageParam(sp, "cp");

  const res = await db.batch([
    db
      .prepare(
        `SELECT COUNT(*) AS total, COALESCE(SUM(status = 'new'), 0) AS s_new, COALESCE(SUM(status = 'talked'), 0) AS s_talked,
           COALESCE(SUM(status = 'closed'), 0) AS s_closed FROM leads${range.sql}`,
      )
      .bind(...range.args),
    db
      .prepare(`SELECT COALESCE(SUM(created_at >= ?), 0) AS week, COALESCE(SUM(created_at >= ?), 0) AS month FROM leads${landingOnly.sql}`)
      .bind(week, month, ...landingOnly.args),
    db.prepare(`SELECT COUNT(*) AS total FROM clicks${range.sql}`).bind(...range.args),
    db
      .prepare(`SELECT COALESCE(SUM(created_at >= ?), 0) AS week, COALESCE(SUM(created_at >= ?), 0) AS month FROM clicks${landingOnly.sql}`)
      .bind(week, month, ...landingOnly.args),
    db.prepare(`SELECT COALESCE(utm_campaign, '') AS c, COUNT(*) AS n FROM leads${range.sql} GROUP BY 1`).bind(...range.args),
    db.prepare(`SELECT COALESCE(utm_campaign, '') AS c, COUNT(*) AS n FROM clicks${range.sql} GROUP BY 1`).bind(...range.args),
    db.prepare(`SELECT COUNT(*) AS n FROM leads${list.sql}`).bind(...list.args),
    db.prepare(`SELECT ${LEAD_COLS} FROM leads${list.sql} ORDER BY created_at DESC LIMIT ? OFFSET ?`).bind(...list.args, PAGE_SIZE, (p - 1) * PAGE_SIZE),
    db.prepare(`SELECT ${CLICK_COLS} FROM clicks${range.sql} ORDER BY created_at DESC LIMIT ? OFFSET ?`).bind(...range.args, PAGE_SIZE, (cp - 1) * PAGE_SIZE),
  ]);
  const one = <T>(i: number) => (res[i].results[0] || {}) as T;
  const n = (v: unknown) => Number(v) || 0;

  const a = one<{ total: number; s_new: number; s_talked: number; s_closed: number }>(0);
  const b = one<{ week: number; month: number }>(1);
  const c = one<{ total: number }>(2);
  const d = one<{ week: number; month: number }>(3);

  const camp = new Map<string, { campaign: string; leads: number; clicks: number }>();
  const entry = (k: string) => camp.get(k) || camp.set(k, { campaign: k, leads: 0, clicks: 0 }).get(k)!;
  for (const r of res[4].results as { c: string; n: number }[]) entry(r.c).leads += n(r.n);
  for (const r of res[5].results as { c: string; n: number }[]) entry(r.c).clicks += n(r.n);
  const campaigns = [...camp.values()]
    .sort((x, y) => y.leads - x.leads || y.clicks - x.clicks || x.campaign.localeCompare(y.campaign))
    .slice(0, 50);

  const leadTotal = n(one<{ n: number }>(6).n);
  const clickTotal = n(c.total);
  const pageOf = <T>(rows: T[], total: number, page: number): ListPage<T> => ({ rows, total, page, pages: Math.max(1, Math.ceil(total / PAGE_SIZE)) });

  return {
    user,
    filters: f,
    stats: {
      total: n(a.total),
      new: n(a.s_new),
      talked: n(a.s_talked),
      closed: n(a.s_closed),
      week: n(b.week),
      month: n(b.month),
      clicks: clickTotal,
      clicksWeek: n(d.week),
      clicksMonth: n(d.month),
    },
    campaigns,
    // WhatsApp-only view hides the form list unless leads were recorded with that channel.
    leads: f.channel === "whatsapp" && leadTotal === 0 ? null : pageOf(res[7].results as LeadRow[], leadTotal, p),
    clicks: showClicks ? pageOf(res[8].results as ClickRow[], clickTotal, cp) : null,
  };
}

// ---------------------------------------------------------------------------
// CSV (UTF-8 with BOM, CRLF, Excel-friendly)

const BOM = String.fromCharCode(0xfeff);

function csvCell(v: unknown) {
  let s = v == null ? "" : String(v);
  if (/^[=+\-@\t\r]/.test(s)) s = `'${s}`; // keep spreadsheet apps from running cell text as a formula
  return /[",\r\n]/.test(s) ? `"${s.replace(/"/g, '""')}"` : s;
}

function csvResponse(name: string, header: string[], rows: unknown[][]) {
  const body = BOM + [header, ...rows].map((r) => r.map(csvCell).join(",")).join("\r\n") + "\r\n";
  const today = localDateTime(new Date().toISOString()).date;
  return new Response(body, {
    headers: {
      "content-type": "text/csv; charset=utf-8",
      "content-disposition": `attachment; filename="${name}-${today}.csv"`,
      ...NO_STORE,
      "x-content-type-options": "nosniff",
    },
  });
}

async function exportLeads(env: Env, sp: URLSearchParams) {
  const f = parseFilters(sp);
  const w = where(f, { status: true, channel: true });
  const { results } = await env.DB.prepare(`SELECT ${LEAD_COLS} FROM leads${w.sql} ORDER BY created_at DESC LIMIT ?`)
    .bind(...w.args, EXPORT_MAX)
    .all<LeadRow>();
  const header = [
    "תאריך",
    "שעה",
    "שם",
    "טלפון",
    "סטטוס",
    "הערה",
    "דף נחיתה",
    "ערוץ",
    "מקור (utm_source)",
    "מדיום (utm_medium)",
    "קמפיין (utm_campaign)",
    "מילת מפתח (utm_term)",
    "תוכן (utm_content)",
    "gclid",
    "עמוד כניסה",
    "עמוד שליחה",
    "הגיע מ (referrer)",
    "מכשיר",
    "עודכן",
    "מזהה",
  ];
  const rows = results.map((r) => {
    const t = localDateTime(r.created_at);
    const u = r.updated_at ? localDateTime(r.updated_at) : null;
    return [
      t.date,
      t.time,
      r.name,
      formatIlPhone(r.phone),
      STATUS_LABEL[r.status] || r.status,
      r.note,
      LANDINGS[r.landing] || r.landing,
      CHANNEL_LABEL[r.channel] || r.channel,
      r.utm_source,
      r.utm_medium,
      r.utm_campaign,
      r.utm_term,
      r.utm_content,
      r.gclid,
      r.landing_page,
      r.page,
      r.referrer,
      DEVICE_LABEL[r.device || ""] || r.device,
      u ? `${u.date} ${u.time}` : "",
      r.id,
    ];
  });
  return csvResponse("leads", header, rows);
}

async function exportClicks(env: Env, sp: URLSearchParams) {
  const f = parseFilters(sp);
  const w = where(f);
  const { results } = await env.DB.prepare(`SELECT ${CLICK_COLS} FROM clicks${w.sql} ORDER BY created_at DESC LIMIT ?`)
    .bind(...w.args, EXPORT_MAX)
    .all<ClickRow>();
  const header = [
    "תאריך",
    "שעה",
    "דף נחיתה",
    "מקור (utm_source)",
    "מדיום (utm_medium)",
    "קמפיין (utm_campaign)",
    "מילת מפתח (utm_term)",
    "תוכן (utm_content)",
    "gclid",
    "עמוד",
    "עמוד כניסה",
    "הגיע מ (referrer)",
    "מכשיר",
    "מזהה",
  ];
  const rows = results.map((r) => {
    const t = localDateTime(r.created_at);
    return [
      t.date,
      t.time,
      LANDINGS[r.landing] || r.landing,
      r.utm_source,
      r.utm_medium,
      r.utm_campaign,
      r.utm_term,
      r.utm_content,
      r.gclid,
      r.page,
      r.landing_page,
      r.referrer,
      DEVICE_LABEL[r.device || ""] || r.device,
      r.id,
    ];
  });
  return csvResponse("whatsapp-clicks", header, rows);
}

// ---------------------------------------------------------------------------
// Router

export async function onRequest({ request, env }: Ctx): Promise<Response> {
  const url = new URL(request.url);
  if (url.pathname === "/leads") return redirect(`/leads/${url.search}`);
  if (!env.DB || !env.LEADS_SECRET || !users(env).length) {
    return htmlResponse(renderMessage("ניהול פניות", "הפאנל עדיין לא הוגדר (חסרים משתמשים או מפתח)."), 503);
  }

  const path = url.pathname.replace(/^\/leads\/?/, "").replace(/\/+$/, "");
  const method = request.method.toUpperCase();

  if (path === "login") {
    if (method !== "POST") return redirect("/leads/");
    if (!isSameOrigin(request)) return htmlResponse(renderLogin("הבקשה נחסמה. רעננו את הדף ונסו שוב."), 403);
    const key = `login:${await clientKey(env, request)}`;
    if (await overLimit(env.DB, key, FAIL_LIMIT, FAIL_WINDOW_MS)) {
      return htmlResponse(renderLogin("יותר מדי ניסיונות כושלים. נסו שוב בעוד רבע שעה."), 429);
    }
    const body = await readBody(request, 4096);
    const password = typeof body?.data.password === "string" ? body.data.password.slice(0, 200) : "";
    const user = password ? await findUser(env, password) : null;
    if (!user) {
      await hitStmt(env.DB, key).run();
      await pruneHits(env.DB);
      await new Promise((r) => setTimeout(r, 400));
      return htmlResponse(renderLogin("סיסמה שגויה"), 401);
    }
    return redirect("/leads/", { "set-cookie": sessionCookie(await issueSession(env, user), SESSION_DAYS * 86400) });
  }

  if (path === "logout") return redirect("/leads/", { "set-cookie": sessionCookie("", 0) });

  const user = await readSession(env, request);

  if (path === "api/status" || path === "api/note") {
    if (method !== "POST") return json({ error: "method_not_allowed" }, 405, { allow: "POST" });
    if (!isSameOrigin(request)) return json({ error: "forbidden" }, 403);
    if (!user) return json({ error: "unauthorized" }, 401);
    const body = await readBody(request, 8 * 1024);
    const id = typeof body?.data.id === "string" ? body.data.id : "";
    if (!UUID_RE.test(id)) return json({ error: "invalid" }, 400);
    const now = new Date().toISOString();

    if (path === "api/status") {
      const status = body!.data.status;
      if (typeof status !== "string" || !STATUS_LABEL[status]) return json({ error: "invalid" }, 400);
      const r = await env.DB.prepare("UPDATE leads SET status = ?1, updated_at = ?2 WHERE id = ?3").bind(status, now, id).run();
      if (!r.meta?.changes) return json({ error: "not_found" }, 404);
      return json({ ok: true, id, status });
    }

    const note = cleanText(body!.data.note, 1000);
    const r = await env.DB.prepare("UPDATE leads SET note = ?1, updated_at = ?2 WHERE id = ?3").bind(note, now, id).run();
    if (!r.meta?.changes) return json({ error: "not_found" }, 404);
    return json({ ok: true, id, note: note || "" });
  }

  if (path === "export.csv" || path === "clicks.csv") {
    if (!user) return redirect("/leads/");
    return path === "export.csv" ? exportLeads(env, url.searchParams) : exportClicks(env, url.searchParams);
  }

  if (path === "" && (method === "GET" || method === "HEAD")) {
    if (!user) {
      // Arriving from another site (e.g. a link in an e-mail): the Strict cookie was not sent; reload once.
      if (request.headers.get("sec-fetch-site") === "cross-site" && cookieValue(request, COOKIE) === "" && request.headers.get("sec-fetch-mode") === "navigate") {
        return htmlResponse(renderBounce(url.pathname + url.search), 200);
      }
      return htmlResponse(renderLogin());
    }
    const nonce = b64u(crypto.getRandomValues(new Uint8Array(16)));
    return htmlResponse(renderDashboard(await loadDashboard(env, user, url.searchParams), nonce, PAGE_SIZE), 200, nonce);
  }

  return htmlResponse(renderMessage("לא נמצא", "הדף המבוקש לא נמצא.", { href: "/leads/", label: "חזרה לפניות" }), 404);
}
