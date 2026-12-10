// POST /api/track — WhatsApp click beacon (navigator.sendBeacon text/plain, or JSON).
import {
  type Ctx,
  cleanPath,
  clientKey,
  deviceFromUA,
  deviceKey,
  hitStmt,
  isForeignOrigin,
  isTestRequest,
  landingOf,
  overLimit,
  pickAttribution,
  pruneHits,
  readBody,
} from "../_lib/common";
import { type ClickRecord, clickToHub } from "../_lib/hub";

const LIMIT = 30; // stored clicks per client
const WINDOW_MS = 10 * 60 * 1000;
const KINDS = new Set(["whatsapp"]);
const REPEAT_MS = 10 * 1000; // a repeat tap from the same device on the same landing within this is not a new click

const empty = (status: number) => new Response(null, { status, headers: { "cache-control": "no-store" } });

export async function onRequest(ctx: Ctx): Promise<Response> {
  const { request, env } = ctx;
  if (request.method !== "POST") return new Response(null, { status: 405, headers: { allow: "POST" } });
  if (!env.DB) return empty(503);
  if (isForeignOrigin(request)) return empty(403);

  const parsed = await readBody(request, 8 * 1024, false); // always JSON, whatever the content type
  if (!parsed) return empty(400);
  const b = parsed.data;
  if (typeof b.kind !== "string" || !KINDS.has(b.kind)) return empty(400);

  const key = `track:${await clientKey(env, request)}`;
  if (await overLimit(env.DB, key, LIMIT, WINDOW_MS)) return empty(429);

  const landing = landingOf(b.landing, env);
  // Repeated taps (double tap, back and tap again) count once. The 10-second slot is claimed in one
  // statement, so two beacons arriving together cannot both pass; it is claimed only by a click that
  // is recorded, so the window runs from the last recorded click. Google Ads counts in the browser
  // and is not affected.
  const now = Date.now();
  const slot = `wa-once:${landing}:${b.kind}:${await deviceKey(env, request)}`;
  const claim = await env.DB.prepare(
    "INSERT INTO rate_hits (key, ts) SELECT ?1, ?2 WHERE NOT EXISTS (SELECT 1 FROM rate_hits WHERE key = ?1 AND ts > ?3)",
  )
    .bind(slot, now, now - REPEAT_MS)
    .run();
  if (!claim.meta?.changes) return empty(204);

  const a = pickAttribution(b);
  const click: ClickRecord = {
    id: crypto.randomUUID(),
    created_at: new Date(now).toISOString(),
    landing,
    kind: b.kind,
    page: cleanPath(b.page),
    device: deviceFromUA(request),
    ...a,
  };
  try {
    await env.DB.batch([
      env.DB.prepare(
        `INSERT INTO clicks (id, created_at, landing, kind, page, landing_page, referrer,
           utm_source, utm_medium, utm_campaign, utm_term, utm_content, gclid, device)
         VALUES (?1, ?2, ?3, ?4, ?5, ?6, ?7, ?8, ?9, ?10, ?11, ?12, ?13, ?14)`,
      ).bind(
        click.id,
        click.created_at,
        click.landing,
        click.kind,
        click.page,
        a.landing_page,
        a.referrer,
        a.utm_source,
        a.utm_medium,
        a.utm_campaign,
        a.utm_term,
        a.utm_content,
        a.gclid,
        click.device,
      ),
      hitStmt(env.DB, key),
    ]);
  } catch (e) {
    console.error("click insert failed", e instanceof Error ? e.message : e);
    return empty(500);
  }
  const test = isTestRequest(env, request);
  ctx.waitUntil(
    Promise.all([
      clickToHub(env, new URL(request.url).origin, click, { test }).catch((e) =>
        console.warn("hub copy of click failed", e instanceof Error ? e.message : e),
      ),
      pruneHits(env.DB).catch(() => {}),
    ]),
  );
  return empty(204);
}
