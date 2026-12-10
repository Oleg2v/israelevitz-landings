// Copy of every lead and WhatsApp click to the agency's shared leads panel (koranga-leads, client "israelevitz").
// Off unless HUB_URL and HUB_API_KEY are set (production only). It runs after the visitor already has the
// answer and never changes the landing's own flow: the row in this database, the e-mail and the
// Google Ads conversions stay exactly as before. The outcome is written to the row's hub_status:
//   sent | duplicate | failed:<why>   (prefixed "test:" for test traffic; NULL = not copied, e.g. preview)
// Rows with hub_status 'failed:%' can be copied again later with the hub's sync SQL (same event id, no duplicates).
import { type D1Database, type Env, ATTR_FIELDS } from "./common";
import type { LeadRecord } from "./mail";

type HubResult = { ok: boolean; status: string };

const TIMEOUT_MS = 5000;

/**
 * Each landing's permanent address. The agency panel labels a lead or click by this address (one campaign
 * page per landing: "עיצוב פנים", "אדריכל מורשה היתר"), so the label follows the row's `landing` field,
 * whatever host the page was opened on (pages.dev, a branch preview, a custom domain added later).
 */
const LANDING_URL: Record<string, string> = {
  design: "https://israelevitz-design.pages.dev",
  architect: "https://israelevitz-architect.pages.dev",
};
const pageUrl = (landing: string, page: string | null, origin: string) => `${LANDING_URL[landing] ?? origin}${page || "/"}`;
const ATTEMPTS = 2;

async function post(env: Env, route: "lead" | "click", body: Record<string, unknown>): Promise<HubResult> {
  if (!env.HUB_URL || !env.HUB_API_KEY) return { ok: false, status: "off" };
  const url = `${env.HUB_URL.replace(/\/+$/, "")}/api/v1/${route}`;
  let why = "error";
  for (let i = 0; i < ATTEMPTS; i++) {
    if (i) await new Promise((r) => setTimeout(r, 700));
    try {
      const res = await fetch(url, {
        method: "POST",
        headers: { authorization: `Bearer ${env.HUB_API_KEY}`, "content-type": "application/json" },
        body: JSON.stringify(body),
        signal: AbortSignal.timeout(TIMEOUT_MS),
      });
      if (res.ok) {
        const data = (await res.json().catch(() => ({}))) as { duplicate?: boolean };
        return { ok: true, status: data.duplicate ? "duplicate" : "sent" };
      }
      why = `http_${res.status}`;
      if (res.status < 500 && res.status !== 429) break; // a bad key or payload will not get better on retry
    } catch (e) {
      why = e instanceof Error ? e.name : "error";
    }
  }
  return { ok: false, status: `failed:${why}` };
}

function attribution(r: Record<string, unknown>) {
  const a: Record<string, unknown> = { landing_page: r.landing_page ?? null, referrer: r.referrer ?? null };
  for (const k of ATTR_FIELDS) a[k] = r[k] ?? null;
  return a;
}

async function mark(db: D1Database, table: "leads" | "clicks", id: string, test: boolean, r: HubResult) {
  if (r.status === "off") return;
  const status = `${test ? "test:" : ""}${r.status}`.slice(0, 120);
  await db.prepare(`UPDATE ${table} SET hub_status = ?1 WHERE id = ?2`).bind(status, id).run();
  if (!r.ok) console.warn(`hub copy of ${table} ${id} ${status}`);
}

/** Lead → hub. siteNotified: the addresses this landing's own e-mail actually reached. */
export async function leadToHub(env: Env, origin: string, lead: LeadRecord, opts: { test: boolean; siteNotified: string[] }) {
  const r = await post(env, "lead", {
    event_id: lead.id,
    source: "landing",
    submitted_at: lead.created_at,
    form: { id: "lead-form", name: null },
    fields: [
      { id: "name", label: "שם", type: "text", value: lead.name },
      { id: "phone", label: "טלפון", type: "tel", value: lead.phone },
    ],
    page: { url: pageUrl(lead.landing, lead.page, origin), title: null },
    attribution: attribution(lead),
    device: lead.device,
    test: opts.test,
    site_notified: opts.siteNotified,
  });
  await mark(env.DB, "leads", lead.id, opts.test, r);
}

export type ClickRecord = {
  id: string;
  created_at: string;
  landing: string;
  kind: string;
  page: string | null;
  device: string;
} & Record<string, unknown>;

export async function clickToHub(env: Env, origin: string, click: ClickRecord, opts: { test: boolean }) {
  const r = await post(env, "click", {
    event_id: click.id,
    clicked_at: click.created_at,
    kind: click.kind,
    page: { url: pageUrl(click.landing, click.page, origin), title: null },
    attribution: attribution(click),
    device: click.device,
    test: opts.test,
  });
  await mark(env.DB, "clicks", click.id, opts.test, r);
}
