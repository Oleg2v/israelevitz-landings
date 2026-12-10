// Lead notification e-mail. Off unless MAIL_PROVIDER is set; a failure here never fails the lead request.
import { type Env, escapeHtml, fmtLocal, formatIlPhone, intlPhone, LANDINGS } from "./common";

export type LeadRecord = {
  id: string;
  created_at: string;
  landing: string;
  channel: string;
  name: string;
  phone: string;
  page: string | null;
  landing_page: string | null;
  referrer: string | null;
  utm_source: string | null;
  utm_medium: string | null;
  utm_campaign: string | null;
  utm_term: string | null;
  utm_content: string | null;
  gclid: string | null;
  device: string;
};

export type MailResult = { sent: true; id?: string; to: string[] } | { sent: false; reason: string };

const DEVICE: Record<string, string> = { mobile: "נייד", tablet: "טאבלט", desktop: "מחשב" };

function leadRows(lead: LeadRecord): [string, string][] {
  return [
    ["שם", lead.name],
    ["טלפון", formatIlPhone(lead.phone)],
    ["תאריך ושעה", fmtLocal(lead.created_at)],
    ["דף נחיתה", LANDINGS[lead.landing] || lead.landing],
    ["ערוץ", lead.channel === "form" ? "טופס" : lead.channel],
    ["עמוד השליחה", lead.page || "—"],
    ["עמוד כניסה ראשון", lead.landing_page || "—"],
    ["הגיע מ (referrer)", lead.referrer || "—"],
    ["מקור (utm_source)", lead.utm_source || "—"],
    ["מדיום (utm_medium)", lead.utm_medium || "—"],
    ["קמפיין (utm_campaign)", lead.utm_campaign || "—"],
    ["מילת מפתח (utm_term)", lead.utm_term || "—"],
    ["תוכן (utm_content)", lead.utm_content || "—"],
    ["gclid", lead.gclid ? "כן" : "לא"],
    ["מכשיר", DEVICE[lead.device] || lead.device],
    ["מזהה", lead.id],
  ];
}

export function leadEmail(lead: LeadRecord, panelUrl?: string, test = false) {
  const subject = `${test ? "[בדיקה] " : ""}פנייה חדשה מדף הנחיתה — ${lead.name}`;
  const rows = leadRows(lead);
  const wa = `https://wa.me/${intlPhone(lead.phone)}`;
  const text = [
    ...(test ? ["*** פניית בדיקה — אין צורך לטפל ***", ""] : []),
    "התקבלה פנייה חדשה מדף הנחיתה.",
    "",
    ...rows.map(([k, v]) => `${k}: ${v}`),
    "",
    `וואטסאפ: ${wa}`,
    ...(panelUrl ? [`לכל הפניות: ${panelUrl}`] : []),
  ].join("\n");
  const cell = "padding:8px 12px;border-bottom:1px solid #e3e6ec;vertical-align:top;text-align:right";
  const html = `<!doctype html><html lang="he" dir="rtl"><body style="margin:0;padding:24px;background:#f6f7f9;font-family:Heebo,Arial,sans-serif;color:#1d2433">
<div style="max-width:560px;margin:0 auto;background:#fff;border:1px solid #e3e6ec;border-radius:12px;overflow:hidden" dir="rtl">
${test ? `<p style="margin:0;padding:10px 20px;background:#fff4e5;color:#8a4b00;font-size:14px">פניית בדיקה של המערכת. אין צורך לטפל בה.</p>` : ""}<h1 style="margin:0;padding:18px 20px;font-size:20px;border-bottom:1px solid #e3e6ec">פנייה חדשה מדף הנחיתה</h1>
<table role="presentation" style="width:100%;border-collapse:collapse;font-size:15px">${rows
    .map(([k, v]) => `<tr><th style="${cell};color:#5b6475;font-weight:500;white-space:nowrap">${escapeHtml(k)}</th><td style="${cell}">${escapeHtml(v)}</td></tr>`)
    .join("")}</table>
<p style="margin:0;padding:18px 20px">
<a href="${escapeHtml(wa)}" style="display:inline-block;padding:10px 16px;border-radius:8px;background:#1f8f4e;color:#fff;text-decoration:none">שליחת וואטסאפ</a>
<a href="tel:+${escapeHtml(intlPhone(lead.phone))}" style="display:inline-block;padding:10px 16px;margin-inline-start:8px;border-radius:8px;border:1px solid #c9ced8;color:#1d2433;text-decoration:none">חיוג</a>
${panelUrl ? `<a href="${escapeHtml(panelUrl)}" style="display:inline-block;padding:10px 16px;margin-inline-start:8px;color:#2457d6">לכל הפניות</a>` : ""}
</p></div></body></html>`;
  return { subject, text, html };
}

export async function sendLeadEmail(env: Env, lead: LeadRecord, opts: { panelUrl?: string; test?: boolean } = {}): Promise<MailResult> {
  const provider = (env.MAIL_PROVIDER || "").trim().toLowerCase();
  if (!provider) return { sent: false, reason: "not_configured" };
  // a test lead (see isTestRequest) never goes to the client's recipients
  const to = ((opts.test ? env.TEST_EMAIL_TO : env.LEAD_EMAIL_TO) || "")
    .split(",")
    .map((s) => s.trim())
    .filter(Boolean);
  if (opts.test && !to.length) return { sent: false, reason: "no_test_recipient" };
  if (!to.length || !env.MAIL_FROM) return { sent: false, reason: "missing_settings" };
  const { subject, text, html } = leadEmail(lead, opts.panelUrl, opts.test);

  try {
    if (provider === "resend") {
      if (!env.RESEND_API_KEY) return { sent: false, reason: "missing_api_key" };
      const res = await fetch("https://api.resend.com/emails", {
        method: "POST",
        headers: { authorization: `Bearer ${env.RESEND_API_KEY}`, "content-type": "application/json" },
        body: JSON.stringify({ from: env.MAIL_FROM, to, subject, text, html }),
        signal: AbortSignal.timeout(10_000),
      });
      if (!res.ok) return { sent: false, reason: `http_${res.status}` };
      const data = (await res.json().catch(() => ({}))) as { id?: string };
      return { sent: true, id: data.id, to };
    }
    return { sent: false, reason: "unsupported_provider" };
  } catch (e) {
    return { sent: false, reason: e instanceof Error ? e.name : "error" };
  }
}
