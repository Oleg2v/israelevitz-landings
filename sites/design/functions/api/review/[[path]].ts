// Review comments API for the working (preview) project.
// Disabled unless REVIEW_ENABLED === "1", so the same code is inert in production.

interface Env {
  DB: D1Database;
  REVIEW_ENABLED?: string;
  REVIEW_CODES?: string; // comma-separated "code:org" pairs, e.g. "123456:koranga,654321:client"
  REVIEW_SECRET?: string; // HMAC key for session tokens
}

type D1Stmt = { all<T = unknown>(): Promise<{ results: T[] }>; first<T = unknown>(): Promise<T | null>; run(): Promise<unknown> };
type D1Database = { prepare(q: string): { bind(...v: unknown[]): D1Stmt } };
type Ctx = { request: Request; env: Env; params: { path?: string[] } };

type Who = { name: string; org: string; uid: string; key: string };
type Row = { id: string; parent_id: string | null; page: string; author: string; author_id: string | null };

const TOKEN_TTL_DAYS = 30;
const CODE_LEN = 6;
const FAIL_WINDOW_MS = 15 * 60 * 1000;
const FAIL_LIMIT = 8; // failed logins per IP per window
// Only same-site page paths are accepted (prevents javascript:/off-site URLs being stored and followed).
const PAGE_RE = /^\/(?:[a-z0-9-]+\/)*$/;

const enc = new TextEncoder();

const json = (data: unknown, status = 200) =>
  new Response(JSON.stringify(data), {
    status,
    headers: { "content-type": "application/json; charset=utf-8", "cache-control": "no-store", "x-robots-tag": "noindex" },
  });

const b64u = (buf: ArrayBuffer | Uint8Array) =>
  btoa(String.fromCharCode(...new Uint8Array(buf))).replace(/\+/g, "-").replace(/\//g, "_").replace(/=+$/, "");
const fromB64u = (s: string) => Uint8Array.from(atob(s.replace(/-/g, "+").replace(/_/g, "/")), (c) => c.charCodeAt(0));

async function hmac(secret: string, data: string) {
  const key = await crypto.subtle.importKey("raw", enc.encode(secret), { name: "HMAC", hash: "SHA-256" }, false, ["sign"]);
  return b64u(await crypto.subtle.sign("HMAC", key, enc.encode(data)));
}

function safeEqual(a: string, b: string) {
  if (a.length !== b.length) return false;
  let r = 0;
  for (let i = 0; i < a.length; i++) r |= a.charCodeAt(i) ^ b.charCodeAt(i);
  return r === 0;
}

/** Short, non-reversible identifier of an access code; lets tokens die when a code is removed or rotated. */
async function codeKey(secret: string, code: string) {
  return (await hmac(secret, `code:${code}`)).slice(0, 12);
}

async function codeTable(env: Env) {
  const rows = (env.REVIEW_CODES || "")
    .split(",")
    .map((s) => s.trim())
    .filter(Boolean)
    .map((pair) => {
      const [code, org = "guest"] = pair.split(":");
      return { code: code.replace(/\D/g, ""), org: org.trim().toLowerCase() };
    })
    .filter((c) => c.code.length === CODE_LEN);
  return Promise.all(rows.map(async (c) => ({ ...c, key: await codeKey(env.REVIEW_SECRET!, c.code) })));
}

async function issueToken(env: Env, who: Who) {
  const payload = b64u(enc.encode(JSON.stringify({ n: who.name, o: who.org, u: who.uid, k: who.key, e: Date.now() + TOKEN_TTL_DAYS * 864e5 })));
  return `${payload}.${await hmac(env.REVIEW_SECRET!, payload)}`;
}

async function readToken(env: Env, req: Request): Promise<Who | null> {
  const h = req.headers.get("authorization") || "";
  const t = h.startsWith("Bearer ") ? h.slice(7) : "";
  const [payload, sig] = t.split(".");
  if (!payload || !sig) return null;
  if (!safeEqual(sig, await hmac(env.REVIEW_SECRET!, payload))) return null;
  try {
    const { n, o, u, k, e } = JSON.parse(new TextDecoder().decode(fromB64u(payload)));
    if (typeof n !== "string" || typeof u !== "string" || typeof k !== "string" || typeof e !== "number" || e < Date.now()) return null;
    const table = await codeTable(env);
    if (!table.some((c) => c.key === k)) return null; // code was removed or rotated
    return { name: n, org: typeof o === "string" ? o : "guest", uid: u, key: k };
  } catch {
    return null;
  }
}

const clean = (v: unknown, max: number) => (typeof v === "string" ? v.trim().slice(0, max) : null);
const num = (v: unknown) => (typeof v === "number" && Number.isFinite(v) ? v : null);

async function tooManyFailures(env: Env, ip: string) {
  const row = await env.DB.prepare("SELECT COUNT(*) AS n FROM review_auth_fail WHERE ip = ?1 AND ts > ?2")
    .bind(ip, Date.now() - FAIL_WINDOW_MS)
    .first<{ n: number }>();
  return (row?.n ?? 0) >= FAIL_LIMIT;
}
async function recordFailure(env: Env, ip: string) {
  await env.DB.prepare("INSERT INTO review_auth_fail (ip, ts) VALUES (?1, ?2)").bind(ip, Date.now()).run();
  await env.DB.prepare("DELETE FROM review_auth_fail WHERE ts < ?1").bind(Date.now() - 864e5).run();
}

export async function onRequest({ request, env, params }: Ctx): Promise<Response> {
  if (env.REVIEW_ENABLED !== "1" || !env.REVIEW_SECRET) return new Response("Not found", { status: 404 });

  const path = (params.path || []).join("/");
  const method = request.method.toUpperCase();

  if (path === "auth" && method === "POST") {
    const ip = request.headers.get("cf-connecting-ip") || "unknown";
    if (await tooManyFailures(env, ip)) return json({ error: "rate_limited" }, 429);
    const body = (await request.json().catch(() => ({}))) as { code?: string; name?: string };
    const code = String(body.code || "").replace(/\D/g, "");
    const name = clean(body.name, 40);
    const match = code.length === CODE_LEN ? (await codeTable(env)).find((c) => safeEqual(c.code, code)) : undefined;
    if (!match || !name) {
      if (!match) await recordFailure(env, ip);
      await new Promise((r) => setTimeout(r, 400));
      return json({ error: !match ? "bad_code" : "name_required" }, 401);
    }
    const who: Who = { name, org: match.org, uid: crypto.randomUUID(), key: match.key };
    return json({ name: who.name, org: who.org, uid: who.uid, token: await issueToken(env, who) });
  }

  const who = await readToken(env, request);
  if (!who) return json({ error: "unauthorized" }, 401);

  if (path === "me" && method === "GET") return json({ name: who.name, org: who.org, uid: who.uid });

  if (path === "comments" && method === "GET") {
    const page = new URL(request.url).searchParams.get("page");
    const cols = "id, parent_id, page, anchor, x, y, doc_x, doc_y, vw, device, design, author, org, author_id, body, resolved, resolved_by, created_at, updated_at";
    const q =
      page && PAGE_RE.test(page)
        ? env.DB.prepare(`SELECT ${cols} FROM review_comments WHERE page = ?1 ORDER BY created_at ASC`).bind(page)
        : env.DB.prepare(`SELECT ${cols} FROM review_comments ORDER BY created_at ASC`).bind();
    const { results } = await q.all();
    return json({ comments: results, me: who.name, org: who.org, uid: who.uid });
  }

  if (path === "comments" && method === "POST") {
    const b = (await request.json().catch(() => ({}))) as Record<string, unknown>;
    const text = clean(b.body, 2000);
    const parentId = clean(b.parent_id, 64);
    let page = clean(b.page, 120);
    if (parentId) {
      // Replies always inherit the parent's page; never trust the client for it.
      const parent = await env.DB.prepare("SELECT id, page, parent_id FROM review_comments WHERE id = ?1").bind(parentId).first<Row>();
      if (!parent || parent.parent_id) return json({ error: "invalid_parent" }, 400);
      page = parent.page;
    }
    if (!text || !page || !PAGE_RE.test(page)) return json({ error: "invalid" }, 400);
    const id = crypto.randomUUID();
    const now = new Date().toISOString();
    await env.DB.prepare(
      `INSERT INTO review_comments (id, parent_id, page, anchor, x, y, doc_x, doc_y, vw, device, design, author, org, author_id, body, created_at)
       VALUES (?1, ?2, ?3, ?4, ?5, ?6, ?7, ?8, ?9, ?10, ?11, ?12, ?13, ?14, ?15, ?16)`,
    )
      .bind(
        id,
        parentId || null,
        page,
        parentId ? null : clean(b.anchor, 400),
        parentId ? null : num(b.x),
        parentId ? null : num(b.y),
        parentId ? null : num(b.doc_x),
        parentId ? null : num(b.doc_y),
        num(b.vw),
        clean(b.device, 16),
        clean(typeof b.design === "string" ? b.design : JSON.stringify(b.design ?? null), 400),
        who.name,
        who.org,
        who.uid,
        text,
        now,
      )
      .run();
    const row = await env.DB.prepare("SELECT * FROM review_comments WHERE id = ?1").bind(id).first();
    return json({ comment: row }, 201);
  }

  const m = path.match(/^comments\/([0-9a-f-]{36})$/);
  if (m) {
    const id = m[1];
    const row = await env.DB.prepare("SELECT id, parent_id, page, author, author_id FROM review_comments WHERE id = ?1").bind(id).first<Row>();
    if (!row) return json({ error: "not_found" }, 404);
    const mine = !!row.author_id && row.author_id === who.uid;

    if (method === "PATCH") {
      const b = (await request.json().catch(() => ({}))) as { resolved?: boolean; body?: string };
      const now = new Date().toISOString();
      if (typeof b.resolved === "boolean") {
        await env.DB.prepare("UPDATE review_comments SET resolved = ?1, resolved_by = ?2, updated_at = ?3 WHERE id = ?4")
          .bind(b.resolved ? 1 : 0, b.resolved ? who.name : null, now, id)
          .run();
      }
      const text = clean(b.body, 2000);
      if (text) {
        if (!mine) return json({ error: "forbidden" }, 403);
        await env.DB.prepare("UPDATE review_comments SET body = ?1, updated_at = ?2 WHERE id = ?3").bind(text, now, id).run();
      }
      return json({ comment: await env.DB.prepare("SELECT * FROM review_comments WHERE id = ?1").bind(id).first() });
    }

    if (method === "DELETE") {
      if (!mine) return json({ error: "forbidden" }, 403);
      // A thread with other people's replies cannot be deleted (mark it resolved instead).
      const foreign = await env.DB.prepare("SELECT COUNT(*) AS n FROM review_comments WHERE parent_id = ?1 AND (author_id IS NULL OR author_id != ?2)")
        .bind(id, who.uid)
        .first<{ n: number }>();
      if ((foreign?.n ?? 0) > 0) return json({ error: "has_replies" }, 409);
      await env.DB.prepare("DELETE FROM review_comments WHERE id = ?1 OR parent_id = ?1").bind(id).run();
      return json({ ok: true });
    }
  }

  return json({ error: "not_found" }, 404);
}
