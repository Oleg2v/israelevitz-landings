// Review comments API for the working (preview) project.
// Disabled unless REVIEW_ENABLED === "1", so the same code is inert in production.

interface Env {
  DB: D1Database;
  REVIEW_ENABLED?: string;
  REVIEW_CODES?: string; // comma-separated "code:org" pairs, e.g. "123456:koranga,654321:client"
  REVIEW_SECRET?: string; // HMAC key for session tokens
}

type D1Database = {
  prepare(q: string): {
    bind(...v: unknown[]): { all<T = unknown>(): Promise<{ results: T[] }>; first<T = unknown>(): Promise<T | null>; run(): Promise<unknown> };
  };
};

type Ctx = { request: Request; env: Env; params: { path?: string[] } };

const TOKEN_TTL_DAYS = 60;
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

type Who = { name: string; org: string };

function codeTable(env: Env) {
  return (env.REVIEW_CODES || "")
    .split(",")
    .map((s) => s.trim())
    .filter(Boolean)
    .map((pair) => {
      const [code, org = "guest"] = pair.split(":");
      return { code: code.replace(/\D/g, ""), org: org.trim().toLowerCase() };
    });
}

async function issueToken(env: Env, who: Who) {
  const payload = b64u(enc.encode(JSON.stringify({ n: who.name, o: who.org, e: Date.now() + TOKEN_TTL_DAYS * 864e5 })));
  return `${payload}.${await hmac(env.REVIEW_SECRET!, payload)}`;
}

async function readToken(env: Env, req: Request): Promise<Who | null> {
  const h = req.headers.get("authorization") || "";
  const t = h.startsWith("Bearer ") ? h.slice(7) : "";
  const [payload, sig] = t.split(".");
  if (!payload || !sig) return null;
  if (!safeEqual(sig, await hmac(env.REVIEW_SECRET!, payload))) return null;
  try {
    const { n, o, e } = JSON.parse(new TextDecoder().decode(fromB64u(payload)));
    if (typeof n !== "string" || typeof e !== "number" || e < Date.now()) return null;
    return { name: n, org: typeof o === "string" ? o : "guest" };
  } catch {
    return null;
  }
}

const clean = (v: unknown, max: number) => (typeof v === "string" ? v.trim().slice(0, max) : null);
const num = (v: unknown) => (typeof v === "number" && Number.isFinite(v) ? v : null);

export async function onRequest({ request, env, params }: Ctx): Promise<Response> {
  if (env.REVIEW_ENABLED !== "1" || !env.REVIEW_SECRET) return new Response("Not found", { status: 404 });

  const path = (params.path || []).join("/");
  const method = request.method.toUpperCase();

  if (path === "auth" && method === "POST") {
    const body = (await request.json().catch(() => ({}))) as { code?: string; name?: string };
    const code = String(body.code || "").replace(/\D/g, "");
    const name = clean(body.name, 40);
    const match = codeTable(env).find((c) => safeEqual(c.code, code));
    if (!match || !name) {
      await new Promise((r) => setTimeout(r, 600));
      return json({ error: !name ? "name_required" : "bad_code" }, 401);
    }
    const who = { name, org: match.org };
    return json({ ...who, token: await issueToken(env, who) });
  }

  const who = await readToken(env, request);
  if (!who) return json({ error: "unauthorized" }, 401);
  const me = who.name;

  if (path === "me" && method === "GET") return json(who);

  if (path === "comments" && method === "GET") {
    const page = new URL(request.url).searchParams.get("page");
    const q = page
      ? env.DB.prepare("SELECT * FROM review_comments WHERE page = ?1 ORDER BY created_at ASC").bind(page)
      : env.DB.prepare("SELECT * FROM review_comments ORDER BY created_at ASC").bind();
    const { results } = await q.all();
    return json({ comments: results, me, org: who.org });
  }

  if (path === "comments" && method === "POST") {
    const b = (await request.json().catch(() => ({}))) as Record<string, unknown>;
    const text = clean(b.body, 2000);
    const page = clean(b.page, 200);
    if (!text || !page) return json({ error: "invalid" }, 400);
    const parent = clean(b.parent_id, 64);
    const id = crypto.randomUUID();
    const now = new Date().toISOString();
    await env.DB.prepare(
      `INSERT INTO review_comments (id, parent_id, page, anchor, x, y, doc_x, doc_y, vw, device, design, author, org, body, created_at)
       VALUES (?1, ?2, ?3, ?4, ?5, ?6, ?7, ?8, ?9, ?10, ?11, ?12, ?13, ?14, ?15)`,
    )
      .bind(
        id,
        parent || null,
        page,
        parent ? null : clean(b.anchor, 400),
        parent ? null : num(b.x),
        parent ? null : num(b.y),
        parent ? null : num(b.doc_x),
        parent ? null : num(b.doc_y),
        num(b.vw),
        clean(b.device, 16),
        clean(typeof b.design === "string" ? b.design : JSON.stringify(b.design ?? null), 400),
        me,
        who.org,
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
    const row = await env.DB.prepare("SELECT * FROM review_comments WHERE id = ?1").bind(id).first<{ author: string }>();
    if (!row) return json({ error: "not_found" }, 404);

    if (method === "PATCH") {
      const b = (await request.json().catch(() => ({}))) as { resolved?: boolean; body?: string };
      const now = new Date().toISOString();
      if (typeof b.resolved === "boolean") {
        await env.DB.prepare("UPDATE review_comments SET resolved = ?1, resolved_by = ?2, updated_at = ?3 WHERE id = ?4")
          .bind(b.resolved ? 1 : 0, b.resolved ? me : null, now, id)
          .run();
      }
      const text = clean(b.body, 2000);
      if (text) {
        if (row.author !== me) return json({ error: "forbidden" }, 403);
        await env.DB.prepare("UPDATE review_comments SET body = ?1, updated_at = ?2 WHERE id = ?3").bind(text, now, id).run();
      }
      return json({ comment: await env.DB.prepare("SELECT * FROM review_comments WHERE id = ?1").bind(id).first() });
    }

    if (method === "DELETE") {
      if (row.author !== me) return json({ error: "forbidden" }, 403);
      await env.DB.prepare("DELETE FROM review_comments WHERE id = ?1 OR parent_id = ?1").bind(id).run();
      return json({ ok: true });
    }
  }

  return json({ error: "not_found" }, 404);
}
