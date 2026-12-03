// Working (preview) project only: the root address opens the full landing (variant A) straight
// away; B is one tap away in the review bar. Inert in production, where REVIEW_ENABLED is unset.

interface Env {
  REVIEW_ENABLED?: string;
}
type Ctx = { request: Request; env: Env; next: () => Promise<Response> };

export const onRequest = ({ request, env, next }: Ctx) => {
  if (env.REVIEW_ENABLED !== "1" || (request.method !== "GET" && request.method !== "HEAD")) return next();
  const url = new URL(request.url);
  return new Response(null, {
    status: 302,
    headers: { location: "/a/" + url.search, "cache-control": "no-store", "x-robots-tag": "noindex" },
  });
};
