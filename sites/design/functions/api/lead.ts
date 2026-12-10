// POST /api/lead — lead form intake (JSON from src/lib/lead-form.ts, or a plain form post without JS).
import {
  type Ctx,
  clean,
  clientKey,
  deviceFromUA,
  escapeHtml,
  hitStmt,
  isForeignOrigin,
  isTestRequest,
  json,
  landingOf,
  normalizeIlPhone,
  overLimit,
  pickAttribution,
  pruneHits,
  readBody,
  cleanPath,
} from "../_lib/common";
import { leadToHub } from "../_lib/hub";
import { type LeadRecord, sendLeadEmail } from "../_lib/mail";

const LIMIT = 5; // stored leads per client
const WINDOW_MS = 10 * 60 * 1000;
const THANK_YOU = "/thank-you/";

const MSG: Record<string, string> = {
  invalid: "הפרטים שנשלחו אינם תקינים. חזרו לטופס ונסו שוב.",
  rate_limited: "נשלחו כבר כמה פניות. נסו שוב בעוד כמה דקות או כתבו לנו בוואטסאפ",
  server_error: "משהו השתבש. נסו שוב או כתבו לנו בוואטסאפ.",
};

/** Plain-HTML answer for form posts made without JavaScript. */
function htmlMessage(code: string, status: number) {
  const body = `<!doctype html><html lang="he" dir="rtl"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"><meta name="robots" content="noindex"><title>שליחת פרטים</title></head>
<body style="font-family:Heebo,system-ui,sans-serif;max-width:34rem;margin:15vh auto;padding:0 16px;line-height:1.6;color:#1d2433">
<p>${escapeHtml(MSG[code] || MSG.server_error)}</p><p><a href="/">חזרה לדף</a></p></body></html>`;
  return new Response(body, { status, headers: { "content-type": "text/html; charset=utf-8", "cache-control": "no-store" } });
}

const redirect = (to: string) => new Response(null, { status: 303, headers: { location: to, "cache-control": "no-store" } });

export async function onRequest(ctx: Ctx): Promise<Response> {
  const { request, env } = ctx;
  if (request.method !== "POST") return json({ error: "method_not_allowed" }, 405, { allow: "POST" });
  if (!env.DB) return json({ error: "not_configured" }, 503);
  if (isForeignOrigin(request)) return json({ error: "forbidden" }, 403);

  const parsed = await readBody(request);
  const asForm = parsed?.form ?? false;
  const fail = (code: string, status: number) => (asForm ? htmlMessage(code, status) : json({ error: code }, status));
  if (!parsed) return fail("invalid", 400);
  const b = parsed.data;

  const key = `lead:${await clientKey(env, request)}`;
  if (await overLimit(env.DB, key, LIMIT, WINDOW_MS)) return fail("rate_limited", 429);

  // Honeypot filled in: answer like a success, store nothing.
  if (typeof b.website === "string" && b.website.trim()) {
    return asForm ? redirect(THANK_YOU) : json({ ok: true, id: crypto.randomUUID() });
  }

  const name = clean(b.name, 200);
  const phone = normalizeIlPhone(b.phone);
  const consent = b.consent === true || (asForm && (b.consent === "on" || b.consent === "1" || b.consent === "true"));
  if (!name || name.length < 2 || name.length > 80 || !phone || !consent) {
    return fail("invalid", 400);
  }

  const referer = request.headers.get("referer");
  let refererPath: string | null = null;
  try {
    refererPath = referer ? new URL(referer).pathname : null;
  } catch {}

  const lead: LeadRecord = {
    id: crypto.randomUUID(),
    created_at: new Date().toISOString(),
    landing: landingOf(b.landing, env),
    channel: "form",
    name,
    phone,
    page: cleanPath(b.page) ?? cleanPath(refererPath),
    device: deviceFromUA(request),
    ...pickAttribution(b),
  };

  try {
    await env.DB.batch([
      env.DB.prepare(
        `INSERT INTO leads (id, created_at, landing, channel, name, phone, page, landing_page, referrer,
           utm_source, utm_medium, utm_campaign, utm_term, utm_content, gclid, device, status)
         VALUES (?1, ?2, ?3, ?4, ?5, ?6, ?7, ?8, ?9, ?10, ?11, ?12, ?13, ?14, ?15, ?16, 'new')`,
      ).bind(
        lead.id,
        lead.created_at,
        lead.landing,
        lead.channel,
        lead.name,
        lead.phone,
        lead.page,
        lead.landing_page,
        lead.referrer,
        lead.utm_source,
        lead.utm_medium,
        lead.utm_campaign,
        lead.utm_term,
        lead.utm_content,
        lead.gclid,
        lead.device,
      ),
      hitStmt(env.DB, key),
    ]);
  } catch (e) {
    console.error("lead insert failed", e instanceof Error ? e.message : e);
    return fail("server_error", 500);
  }

  // Notification runs after the response; any failure is only logged. Then the copy to the agency
  // panel (after the e-mail, so the panel knows whom the e-mail reached).
  const origin = new URL(request.url).origin;
  const panelUrl = `${origin}/leads/`;
  const test = isTestRequest(env, request);
  ctx.waitUntil(
    Promise.all([
      sendLeadEmail(env, lead, { panelUrl, test }).then((r) => {
        if (!r.sent && r.reason !== "not_configured") console.warn("lead e-mail not sent:", r.reason);
        return leadToHub(env, origin, lead, { test, siteNotified: r.sent ? r.to : [] });
      }),
      pruneHits(env.DB),
    ]).catch((e) => console.warn("lead post-processing failed", e instanceof Error ? e.message : e)),
  );

  return asForm ? redirect(THANK_YOU) : json({ ok: true, id: lead.id });
}
