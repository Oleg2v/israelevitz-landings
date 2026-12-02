// Review layer (preview only): Koranga-branded dock, design switcher, pinned comments.
import "./review.css";

/* ------------------------------------------------------------------ types */
type Comment = {
  id: string;
  parent_id: string | null;
  page: string;
  anchor: string | null;
  x: number | null;
  y: number | null;
  doc_x: number | null;
  doc_y: number | null;
  vw: number | null;
  device: string | null;
  design: string | null;
  author: string;
  org: string | null;
  body: string;
  resolved: number;
  resolved_by: string | null;
  created_at: string;
  updated_at: string | null;
};
type DesignKey = "palette" | "font" | "space" | "card" | "btn";
type Design = Record<DesignKey, string>;

/* ------------------------------------------------------------- constants */
const API = "/api/review";
const LS_TOKEN = "rv-token";
const LS_NAME = "rv-name";
const LS_PREFS = "rv-prefs";
const LS_ORG = "rv-org";
const LS_ONBOARD = "rv-onboarded";
const LS_HINT = "rv-hint-seen";
const LS_COLLAPSED = "rv-collapsed";
const ORG_LABEL: Record<string, string> = { koranga: "Koranga", client: "ישראלביץ" };
const orgLabel = (o?: string | null) => (o ? ORG_LABEL[o] || o : "");
const BRAND_URL = "https://koranga.co.il/";
const KEYS: DesignKey[] = ["palette", "font", "space", "card", "btn"];
const html = document.documentElement;
const variant = html.dataset.variant || "x";
const DESIGN_LS = `rv-design:${variant}`;

const PAGES = [
  { path: "/a/", label: "A" },
  { path: "/b/", label: "B" },
];

const OPTIONS: Record<DesignKey, { title: string; items: { v: string; l: string; sw?: string[]; f?: string }[] }> = {
  palette: {
    title: "פלטת צבעים",
    items: [
      { v: "ivory", l: "שנהב", sw: ["#f3efe8", "#1d1b18", "#7d5f3d"] },
      { v: "stone", l: "אבן", sw: ["#e6e4e0", "#1f2122", "#46524d"] },
      { v: "sand", l: "חול", sw: ["#efe6d8", "#2a2620", "#5f5d3f"] },
      { v: "night", l: "לילה", sw: ["#121110", "#efe9df", "#cfb084"] },
    ],
  },
  font: {
    title: "גופנים",
    items: [
      { v: "classic", l: "קלאסי", f: '"Frank Ruhl Libre Variable", serif' },
      { v: "modern", l: "מודרני", f: '"Heebo Variable", sans-serif' },
      { v: "luxe", l: "יוקרתי", f: '"Bellefair", serif' },
      { v: "editorial", l: "מגזיני", f: '"Noto Serif Hebrew Variable", serif' },
      { v: "contemporary", l: "עכשווי", f: '"Rubik Variable", sans-serif' },
    ],
  },
  space: {
    title: "מרווחים",
    items: [
      { v: "compact", l: "צפוף" },
      { v: "regular", l: "רגיל" },
      { v: "airy", l: "מרווח" },
    ],
  },
  card: {
    title: "כרטיסים וטופס",
    items: [
      { v: "sharp", l: "חד" },
      { v: "soft", l: "רך" },
      { v: "glass", l: "זכוכית" },
      { v: "elevated", l: "מורם" },
    ],
  },
  btn: {
    title: "כפתורים",
    items: [
      { v: "solid", l: "מלא" },
      { v: "outline", l: "מתאר" },
      { v: "pill", l: "מעוגל" },
    ],
  },
};

/* --------------------------------------------------------------- helpers */
type Attrs = Record<string, string | number | boolean | null | undefined | EventListener>;
function h<K extends keyof HTMLElementTagNameMap>(tag: K, attrs: Attrs = {}, ...kids: (Node | string | null | undefined | false)[]) {
  const el = document.createElement(tag);
  for (const [k, v] of Object.entries(attrs)) {
    if (v == null || v === false) continue;
    if (k.startsWith("on") && typeof v === "function") el.addEventListener(k.slice(2), v as EventListener);
    else if (k === "class") el.className = String(v);
    else el.setAttribute(k, v === true ? "" : String(v));
  }
  for (const c of kids) if (c != null && c !== false) el.append(c instanceof Node ? c : document.createTextNode(c));
  return el;
}
const svg = (inner: string, size = 18) => {
  const s = document.createElementNS("http://www.w3.org/2000/svg", "svg");
  s.setAttribute("viewBox", "0 0 24 24");
  s.setAttribute("width", String(size));
  s.setAttribute("height", String(size));
  s.setAttribute("aria-hidden", "true");
  s.setAttribute("focusable", "false");
  s.innerHTML = inner;
  return s;
};
const ICON = {
  pin: '<path d="M12 21s-6.5-5.6-6.5-11a6.5 6.5 0 1 1 13 0c0 5.4-6.5 11-6.5 11Z" fill="none" stroke="currentColor" stroke-width="1.6"/><path d="M12 7v6M9 10h6" stroke="currentColor" stroke-width="1.6"/>',
  list: '<path d="M4 6h16M4 12h16M4 18h10" stroke="currentColor" stroke-width="1.6" fill="none"/>',
  brush: '<path d="M14.5 4.5 19.5 9.5 11 18l-5 1 1-5 7.5-9.5Z" fill="none" stroke="currentColor" stroke-width="1.6"/><path d="M12.5 6.5l5 5" stroke="currentColor" stroke-width="1.6"/>',
  close: '<path d="M6 6l12 12M18 6 6 18" stroke="currentColor" stroke-width="1.6"/>',
  check: '<path d="m5 12.5 4.2 4.2L19 7" fill="none" stroke="currentColor" stroke-width="1.8"/>',
  trash: '<path d="M5 7h14M9 7V5h6v2m-8 0 1 12h8l1-12" fill="none" stroke="currentColor" stroke-width="1.6"/>',
  link: '<path d="M10 14a4 4 0 0 0 5.7 0l3-3a4 4 0 0 0-5.7-5.7l-1 1M14 10a4 4 0 0 0-5.7 0l-3 3a4 4 0 0 0 5.7 5.7l1-1" fill="none" stroke="currentColor" stroke-width="1.6"/>',
  reset: '<path d="M4 12a8 8 0 1 0 2.4-5.7M4 4v4h4" fill="none" stroke="currentColor" stroke-width="1.6"/>',
  mobile: '<rect x="7" y="3" width="10" height="18" rx="2" fill="none" stroke="currentColor" stroke-width="1.6"/>',
  desktop: '<rect x="3" y="4" width="18" height="12" rx="1.5" fill="none" stroke="currentColor" stroke-width="1.6"/><path d="M9 20h6" stroke="currentColor" stroke-width="1.6"/>',
  eye: '<path d="M2 12s3.6-6 10-6 10 6 10 6-3.6 6-10 6S2 12 2 12Z" fill="none" stroke="currentColor" stroke-width="1.6"/><circle cx="12" cy="12" r="2.6" fill="none" stroke="currentColor" stroke-width="1.6"/>',
  chevron: '<path d="m15 6-6 6 6 6" fill="none" stroke="currentColor" stroke-width="1.6"/>',
};
/** Brand mark: orange pixel arrow (agency). */
function brandMark(size = 22) {
  const s = document.createElementNS("http://www.w3.org/2000/svg", "svg");
  s.setAttribute("viewBox", "0 0 16 16");
  s.setAttribute("width", String(size));
  s.setAttribute("height", String(size));
  s.setAttribute("aria-hidden", "true");
  s.innerHTML =
    '<rect x="5" y="0" width="11" height="4" fill="#FB8500"/><rect x="12" y="0" width="4" height="11" fill="#FB8500"/>' +
    '<rect x="8" y="5" width="3" height="3" fill="#FCA84A"/><rect x="5" y="8" width="3" height="3" fill="#FDC27F"/><rect x="2" y="11" width="3" height="3" fill="#FEDBB3"/>';
  return s;
}

const deviceOf = (w = innerWidth) => (w < 768 ? "mobile" : w < 1100 ? "tablet" : "desktop");
const pageKey = () => location.pathname.replace(/\/?$/, "/");
const pageLabel = (p: string) => PAGES.find((x) => x.path === p)?.label ?? p;
const rtf = new Intl.RelativeTimeFormat("he", { numeric: "auto" });
function ago(iso: string) {
  const s = (new Date(iso).getTime() - Date.now()) / 1000;
  const a = Math.abs(s);
  if (a < 60) return "עכשיו";
  if (a < 3600) return rtf.format(Math.round(s / 60), "minute");
  if (a < 86400) return rtf.format(Math.round(s / 3600), "hour");
  return rtf.format(Math.round(s / 86400), "day");
}
const toneOf = (name: string) => [...name].reduce((a, c) => a + c.charCodeAt(0), 0) % 5;
const initial = (name: string) => (name.trim()[0] || "?").toUpperCase();

/* ---------------------------------------------------------------- design */
const defaults = (): Design => {
  try {
    return JSON.parse(html.dataset.defaults || "{}");
  } catch {
    return {} as Design;
  }
};
const currentDesign = (): Design => Object.fromEntries(KEYS.map((k) => [k, html.getAttribute(`data-${k}`) || ""])) as Design;
const designLabel = (d: Partial<Design>) =>
  KEYS.map((k) => OPTIONS[k].items.find((i) => i.v === d[k])?.l)
    .filter(Boolean)
    .join(" · ");

function applyDesign(d: Partial<Design>, persist = true) {
  for (const k of KEYS) if (d[k]) html.setAttribute(`data-${k}`, d[k]!);
  if (persist) {
    try {
      localStorage.setItem(DESIGN_LS, JSON.stringify(currentDesign()));
    } catch {}
  }
  window.dispatchEvent(new CustomEvent("rv:design", { detail: currentDesign() }));
  (window as any).ScrollTrigger?.refresh?.();
}
const encodeDesign = (d: Design) => btoa(unescape(encodeURIComponent(JSON.stringify(d))));

/* ------------------------------------------------------------------- api */
const auth = {
  get token() {
    try {
      return localStorage.getItem(LS_TOKEN);
    } catch {
      return null;
    }
  },
  get name() {
    try {
      return localStorage.getItem(LS_NAME);
    } catch {
      return null;
    }
  },
  get org() {
    try {
      return localStorage.getItem(LS_ORG);
    } catch {
      return null;
    }
  },
  save(name: string, token: string, org: string) {
    try {
      localStorage.setItem(LS_TOKEN, token);
      localStorage.setItem(LS_NAME, name);
      localStorage.setItem(LS_ORG, org);
    } catch {}
  },
  clear() {
    try {
      localStorage.removeItem(LS_TOKEN);
    } catch {}
  },
};
class ApiError extends Error {
  constructor(public status: number, msg: string) {
    super(msg);
  }
}
async function api<T>(path: string, init: RequestInit = {}): Promise<T> {
  const headers: Record<string, string> = { "content-type": "application/json" };
  if (auth.token) headers.authorization = `Bearer ${auth.token}`;
  const res = await fetch(API + path, { ...init, headers: { ...headers, ...(init.headers as any) } });
  if (res.status === 401 && path !== "/auth") {
    auth.clear();
    state.me = null;
    state.org = null;
    render();
  }
  if (!res.ok) throw new ApiError(res.status, (await res.json().catch(() => ({})))?.error || res.statusText);
  return res.json();
}

/* ----------------------------------------------------------------- state */
const prefs = (() => {
  try {
    return { scope: "page", resolved: false, ...JSON.parse(localStorage.getItem(LS_PREFS) || "{}") };
  } catch {
    return { scope: "page", resolved: false };
  }
})() as { scope: "page" | "all"; resolved: boolean };

const state = {
  me: auth.token ? auth.name : null,
  org: auth.token ? auth.org : null,
  comments: [] as Comment[],
  loaded: false,
  commenting: false,
  panel: null as null | "design" | "comments",
  active: null as string | null,
  draft: null as null | { anchor: string | null; x: number; y: number; doc_x: number; doc_y: number; px: number; py: number },
  loginFor: null as null | (() => void),
  collapsed: (() => {
    try {
      return localStorage.getItem(LS_COLLAPSED) === "1";
    } catch {
      return false;
    }
  })(),
};
const savePrefs = () => {
  try {
    localStorage.setItem(LS_PREFS, JSON.stringify(prefs));
  } catch {}
};

/* ------------------------------------------------------------------- DOM */
let root: HTMLElement, pinLayer: HTMLElement, dock: HTMLElement, panelHost: HTMLElement, overlay: HTMLElement, hoverBox: HTMLElement, toast: HTMLElement;
let iconSrc = "";
let lockupSrc = "";

function brandBlock(compact = false) {
  return h(
    "a",
    { class: "rv-brand" + (compact ? " rv-brand--compact" : ""), href: BRAND_URL, target: "_blank", rel: "noopener", title: "Koranga · Digital Performance" },
    iconSrc ? h("img", { src: iconSrc, alt: "Koranga", width: 40, height: 40, class: "rv-brand-icon" }) : brandMark(),
    h("span", { class: "rv-brand-text" }, h("small", {}, "Review Studio by"), h("b", {}, "koranga"), h("small", {}, "Digital Performance")),
    h("span", { class: "rv-brand-arrow", "aria-hidden": "true" }, brandMark(14)),
  );
}

function showToast(msg: string) {
  toast.textContent = msg;
  toast.classList.add("is-on");
  clearTimeout((showToast as any).t);
  (showToast as any).t = setTimeout(() => toast.classList.remove("is-on"), 2400);
}

/* ---------------------------------------------------------------- dock */
function renderDock() {
  const open = threads().filter((c) => !c.resolved).length;
  const here = pageKey();
  dock.classList.toggle("is-collapsed", state.collapsed);
  const mark = h(
    "button",
    {
      type: "button",
      class: "rv-dock-mark",
      title: state.collapsed ? "Koranga Review — פתיחה" : "Koranga Review — מזעור",
      "aria-label": state.collapsed ? "פתיחת כלי הסקירה" : "מזעור כלי הסקירה",
      "aria-expanded": String(!state.collapsed),
      onclick: () => {
        state.collapsed = !state.collapsed;
        try {
          localStorage.setItem(LS_COLLAPSED, state.collapsed ? "1" : "0");
        } catch {}
        if (state.collapsed) {
          state.panel = null;
          if (state.commenting) setCommenting(false);
        }
        render();
      },
    },
    brandMark(20),
    state.collapsed && open ? h("span", { class: "rv-badge rv-badge--mark" }, String(open)) : null,
  );
  if (state.collapsed) {
    dock.replaceChildren(mark);
    return;
  }
  dock.replaceChildren(
    mark,
    h(
      "nav",
      { class: "rv-seg", "aria-label": "גרסאות" },
      ...PAGES.map((p) =>
        h(
          "a",
          { href: p.path + location.search, class: "rv-seg-btn" + (p.path === here ? " is-on" : ""), "aria-current": p.path === here ? "page" : null },
          p.label,
        ),
      ),
    ),
    h("span", { class: "rv-sep", "aria-hidden": "true" }),
    h(
      "button",
      { type: "button", class: "rv-dock-btn" + (state.panel === "design" ? " is-on" : ""), "aria-pressed": String(state.panel === "design"), onclick: () => togglePanel("design") },
      svg(ICON.brush),
      h("span", { class: "rv-dock-label" }, "עיצוב"),
    ),
    h(
      "button",
      {
        type: "button",
        class: "rv-dock-btn rv-dock-btn--accent" + (state.commenting ? " is-on" : ""),
        "aria-pressed": String(state.commenting),
        title: "הוספת הערה (C)",
        onclick: () => requireLogin(() => setCommenting(!state.commenting)),
      },
      svg(ICON.pin),
      h("span", { class: "rv-dock-label" }, state.commenting ? "בחרו מקום…" : "הערה"),
    ),
    h(
      "button",
      { type: "button", class: "rv-dock-btn" + (state.panel === "comments" ? " is-on" : ""), "aria-pressed": String(state.panel === "comments"), onclick: () => requireLogin(() => togglePanel("comments")) },
      svg(ICON.list),
      h("span", { class: "rv-dock-label" }, "הערות"),
      open ? h("span", { class: "rv-badge" }, String(open)) : null,
    ),
  );
}

/* ------------------------------------------------------------ design panel */
function designPanel() {
  const cur = currentDesign();
  const def = defaults();
  const section = (k: DesignKey) => {
    const o = OPTIONS[k];
    return h(
      "fieldset",
      { class: "rv-field" },
      h("legend", {}, o.title),
      h(
        "div",
        { class: `rv-opts rv-opts--${k}` },
        ...o.items.map((it) =>
          h(
            "button",
            {
              type: "button",
              class: "rv-opt" + (cur[k] === it.v ? " is-on" : ""),
              "aria-pressed": String(cur[k] === it.v),
              onclick: () => {
                applyDesign({ [k]: it.v } as Partial<Design>);
                renderPanel();
              },
            },
            it.sw ? h("span", { class: "rv-sw" }, ...it.sw.map((c) => h("i", { style: `background:${c}` }))) : null,
            it.f ? h("span", { class: "rv-font-sample", style: `font-family:${it.f}` }, "אבג") : null,
            h("span", { class: "rv-opt-l" }, it.l + (def[k] === it.v ? " ·" : "")),
          ),
        ),
      ),
    );
  };
  return h(
    "section",
    { class: "rv-panel rv-panel--design", role: "dialog", "aria-label": "התאמת עיצוב", "data-lenis-prevent": true },
    h(
      "header",
      { class: "rv-panel-head" },
      h("div", {}, h("h2", {}, "התאמת עיצוב"), h("p", {}, "הבחירה נשמרת בדפדפן שלכם. נקודה (·) מסמנת את ברירת המחדל של הגרסה.")),
      h("button", { type: "button", class: "rv-icon-btn", "aria-label": "סגירה", onclick: () => togglePanel(null) }, svg(ICON.close)),
    ),
    h("div", { class: "rv-panel-body" }, ...KEYS.map(section)),
    h(
      "footer",
      { class: "rv-panel-foot" },
      h(
        "div",
        { class: "rv-row" },
        h(
          "button",
          {
            type: "button",
            class: "rv-btn rv-btn--ghost",
            onclick: () => {
              try {
                localStorage.removeItem(DESIGN_LS);
              } catch {}
              applyDesign(defaults(), false);
              renderPanel();
              showToast("העיצוב אופס לברירת המחדל");
            },
          },
          svg(ICON.reset, 16),
          "איפוס",
        ),
        h(
          "button",
          {
            type: "button",
            class: "rv-btn",
            onclick: async () => {
              const u = new URL(location.href);
              u.searchParams.set("d", encodeDesign(currentDesign()));
              u.searchParams.set("review", "");
              const link = u.toString().replace("review=&", "review&").replace(/review=$/, "review");
              try {
                await navigator.clipboard.writeText(link);
                showToast("הקישור לעיצוב הועתק");
              } catch {
                prompt("העתיקו את הקישור:", link);
              }
            },
          },
          svg(ICON.link, 16),
          "העתקת קישור",
        ),
      ),
      brandBlock(true),
    ),
  );
}

/* ---------------------------------------------------------- comments */
const threads = () => state.comments.filter((c) => !c.parent_id);
const repliesOf = (id: string) => state.comments.filter((c) => c.parent_id === id);
const visibleThreads = () =>
  threads().filter((c) => (prefs.scope === "all" || c.page === pageKey()) && (prefs.resolved || !c.resolved));
const pinNumber = (c: Comment) => threads().filter((t) => t.page === c.page).indexOf(c) + 1;

function avatar(name: string, org?: string | null) {
  return h("span", { class: "rv-ava", "data-tone": String(toneOf(name)), "data-org": org || "", "aria-hidden": "true" }, initial(name));
}
function orgBadge(org?: string | null) {
  if (!org) return null;
  return h("span", { class: "rv-org", "data-org": org }, org === "koranga" ? brandMark(10) : null, orgLabel(org));
}

function parseDesign(s: string | null): Partial<Design> | null {
  if (!s) return null;
  try {
    return JSON.parse(s);
  } catch {
    return null;
  }
}

function threadCard(c: Comment, inPopover = false) {
  const reps = repliesOf(c.id);
  const d = parseDesign(c.design);
  const mine = c.author === state.me;
  const reply = h("textarea", { class: "rv-input rv-reply-input", rows: 1, placeholder: "תגובה…", "aria-label": "תגובה", maxlength: 2000 }) as HTMLTextAreaElement;
  const sendReply = async () => {
    const text = reply.value.trim();
    if (!text) return;
    reply.disabled = true;
    try {
      const { comment } = await api<{ comment: Comment }>("/comments", { method: "POST", body: JSON.stringify({ parent_id: c.id, page: c.page, body: text, vw: innerWidth, device: deviceOf() }) });
      state.comments.push(comment);
      render();
    } catch {
      showToast("שליחת התגובה נכשלה");
      reply.disabled = false;
    }
  };
  reply.addEventListener("keydown", (e) => {
    if (e.key === "Enter" && (e.metaKey || e.ctrlKey)) {
      e.preventDefault();
      sendReply();
    }
  });
  const message = (m: Comment, root = false) =>
    h(
      "div",
      { class: "rv-msg" + (root ? " rv-msg--root" : "") },
      avatar(m.author, m.org),
      h(
        "div",
        { class: "rv-msg-main" },
        h(
          "div",
          { class: "rv-msg-meta" },
          h("b", {}, m.author),
          orgBadge(m.org),
          h("time", { datetime: m.created_at, title: new Date(m.created_at).toLocaleString("he-IL") }, ago(m.created_at)),
        ),
        h("p", { class: "rv-msg-body" }, m.body),
      ),
    );
  return h(
    "article",
    {
      class: "rv-thread" + (c.resolved ? " is-resolved" : "") + (state.active === c.id ? " is-active" : ""),
      "data-id": c.id,
      onclick: (e: Event) => {
        if (inPopover) return;
        if ((e.target as HTMLElement).closest("button,textarea,a")) return;
        focusThread(c);
      },
    },
    h(
      "header",
      { class: "rv-thread-head" },
      h("span", { class: "rv-num" }, String(pinNumber(c))),
      h(
        "span",
        { class: "rv-chips" },
        h("span", { class: "rv-chip" }, "גרסה " + pageLabel(c.page)),
        h("span", { class: "rv-chip", title: c.vw ? `${c.vw}px` : "" }, svg(c.device === "mobile" ? ICON.mobile : ICON.desktop, 13), c.vw ? `${c.vw}px` : c.device || ""),
        c.resolved ? h("span", { class: "rv-chip rv-chip--ok" }, svg(ICON.check, 13), "טופל") : null,
      ),
      h(
        "span",
        { class: "rv-thread-actions" },
        h(
          "button",
          {
            type: "button",
            class: "rv-icon-btn",
            title: c.resolved ? "פתיחה מחדש" : "סימון כטופל",
            "aria-label": c.resolved ? "פתיחה מחדש" : "סימון כטופל",
            onclick: async () => {
              try {
                const { comment } = await api<{ comment: Comment }>(`/comments/${c.id}`, { method: "PATCH", body: JSON.stringify({ resolved: !c.resolved }) });
                Object.assign(c, comment);
                render();
              } catch {
                showToast("העדכון נכשל");
              }
            },
          },
          svg(ICON.check, 16),
        ),
        mine
          ? h(
              "button",
              {
                type: "button",
                class: "rv-icon-btn",
                title: "מחיקה",
                "aria-label": "מחיקה",
                onclick: async () => {
                  if (!confirm("למחוק את ההערה?")) return;
                  try {
                    await api(`/comments/${c.id}`, { method: "DELETE" });
                    state.comments = state.comments.filter((x) => x.id !== c.id && x.parent_id !== c.id);
                    if (state.active === c.id) state.active = null;
                    render();
                  } catch {
                    showToast("המחיקה נכשלה");
                  }
                },
              },
              svg(ICON.trash, 16),
            )
          : null,
      ),
    ),
    message(c, true),
    ...reps.map((r) => message(r)),
    d
      ? h(
          "button",
          {
            type: "button",
            class: "rv-design-tag",
            title: "הצגת העמוד בעיצוב שבו נכתבה ההערה",
            onclick: () => {
              applyDesign(d);
              showToast("הוחל העיצוב של ההערה");
              renderPanel();
            },
          },
          svg(ICON.eye, 14),
          designLabel(d),
        )
      : null,
    h("div", { class: "rv-reply" }, reply, h("button", { type: "button", class: "rv-btn rv-btn--sm", onclick: sendReply }, "שליחה")),
  );
}

function commentsPanel() {
  const list = visibleThreads();
  const filter = (key: "scope" | "resolved", val: any, label: string) =>
    h(
      "button",
      {
        type: "button",
        class: "rv-filter" + (prefs[key] === val ? " is-on" : ""),
        "aria-pressed": String(prefs[key] === val),
        onclick: () => {
          (prefs as any)[key] = val;
          savePrefs();
          render();
        },
      },
      label,
    );
  return h(
    "section",
    { class: "rv-panel rv-panel--comments", role: "dialog", "aria-label": "הערות", "data-lenis-prevent": true },
    h(
      "header",
      { class: "rv-panel-head" },
      h(
        "div",
        {},
        h("h2", {}, "הערות"),
        state.me
          ? h(
              "p",
              { class: "rv-whoami" },
              `מחובר/ת בתור ${state.me}`,
              orgBadge(state.org),
              h(
                "button",
                {
                  type: "button",
                  class: "rv-link",
                  onclick: () => {
                    auth.clear();
                    state.me = null;
                    state.org = null;
                    state.comments = [];
                    state.panel = null;
                    render();
                  },
                },
                "יציאה",
              ),
            )
          : null,
      ),
      h("button", { type: "button", class: "rv-icon-btn", "aria-label": "סגירה", onclick: () => togglePanel(null) }, svg(ICON.close)),
    ),
    h(
      "div",
      { class: "rv-filters" },
      h("div", { class: "rv-filter-group" }, filter("scope", "page", "עמוד זה"), filter("scope", "all", "כל הגרסאות")),
      h("div", { class: "rv-filter-group" }, filter("resolved", false, "פתוחות"), filter("resolved", true, "כולל טופלו")),
    ),
    h(
      "div",
      { class: "rv-panel-body rv-threads" },
      !state.loaded
        ? h("p", { class: "rv-empty" }, "טוען…")
        : list.length
          ? h("div", { class: "rv-thread-list" }, ...list.map((c) => threadCard(c)))
          : h(
              "div",
              { class: "rv-empty" },
              h("p", {}, "אין עדיין הערות כאן."),
              h("button", { type: "button", class: "rv-btn", onclick: () => setCommenting(true) }, svg(ICON.pin, 16), "הוספת הערה"),
            ),
    ),
    h("footer", { class: "rv-panel-foot" }, h("p", { class: "rv-hint" }, "טיפ: מקש C להוספת הערה, Esc לביטול."), brandBlock(true)),
  );
}

function renderPanel() {
  panelHost.replaceChildren();
  if (state.panel === "design") panelHost.append(designPanel());
  if (state.panel === "comments") panelHost.append(commentsPanel());
  root.classList.toggle("has-panel", !!state.panel);
  root.dataset.panel = state.panel || "";
}

function togglePanel(p: typeof state.panel) {
  state.panel = state.panel === p ? null : p;
  if (state.panel === "comments") loadComments();
  render();
}

/* --------------------------------------------------------------- pins */
function cssPath(el: Element): string | null {
  const tagged = el.closest("[data-review-id]");
  if (tagged) {
    const base = `[data-review-id="${CSS.escape(tagged.getAttribute("data-review-id")!)}"]`;
    if (tagged === el) return base;
    const rest = pathBetween(tagged, el);
    return rest ? `${base} ${rest}` : base;
  }
  const withId = el.closest("[id]");
  if (withId && withId !== document.body) {
    const base = `#${CSS.escape(withId.id)}`;
    const rest = withId === el ? "" : pathBetween(withId, el);
    return rest ? `${base} ${rest}` : base;
  }
  return pathBetween(document.body, el) ? `body ${pathBetween(document.body, el)}` : null;
}
function pathBetween(ancestor: Element, el: Element) {
  const parts: string[] = [];
  let cur: Element | null = el;
  let depth = 0;
  while (cur && cur !== ancestor && depth < 10) {
    const parent: Element | null = cur.parentElement;
    if (!parent) break;
    const tag = cur.tagName.toLowerCase();
    const same = [...parent.children].filter((c) => c.tagName === cur!.tagName);
    parts.unshift(same.length > 1 ? `${tag}:nth-of-type(${same.indexOf(cur) + 1})` : tag);
    cur = parent;
    depth++;
  }
  return parts.length ? "> " + parts.join(" > ") : "";
}
const docSize = () => ({ w: document.documentElement.scrollWidth, h: document.documentElement.scrollHeight });

function pinPos(c: Comment): { left: number; top: number; exact: boolean } | null {
  if (c.anchor) {
    try {
      const el = document.querySelector(c.anchor);
      if (el && (el as HTMLElement).getClientRects().length) {
        const r = el.getBoundingClientRect();
        if (r.width || r.height) return { left: r.left + scrollX + (c.x ?? 0.5) * r.width, top: r.top + scrollY + (c.y ?? 0.5) * r.height, exact: true };
      }
    } catch {}
  }
  if (c.doc_x != null && c.doc_y != null) {
    const d = docSize();
    return { left: c.doc_x * d.w, top: c.doc_y * d.h, exact: false };
  }
  return null;
}

function renderPins() {
  pinLayer.replaceChildren();
  if (!state.me) return;
  const here = pageKey();
  for (const c of threads()) {
    if (c.page !== here) continue;
    if (c.resolved && !prefs.resolved) continue;
    const pos = pinPos(c);
    if (!pos) continue;
    const pin = h(
      "button",
      {
        type: "button",
        class: "rv-pin" + (c.resolved ? " is-resolved" : "") + (state.active === c.id ? " is-active" : "") + (pos.exact ? "" : " is-approx"),
        style: `left:${pos.left}px;top:${pos.top}px`,
        "aria-label": `הערה ${pinNumber(c)} מאת ${c.author}`,
        onclick: (e: Event) => {
          e.stopPropagation();
          state.active = state.active === c.id ? null : c.id;
          render();
        },
      },
      h("span", {}, String(pinNumber(c))),
    );
    pinLayer.append(pin);
    if (state.active === c.id) {
      const pop = h("div", { class: "rv-pop", style: popStyle(pos.left, pos.top), "data-lenis-prevent": true, onclick: (e: Event) => e.stopPropagation() }, threadCard(c, true));
      pinLayer.append(pop);
    }
  }
  if (state.draft) {
    const { px, py } = state.draft;
    pinLayer.append(h("span", { class: "rv-pin rv-pin--draft", style: `left:${px}px;top:${py}px` }, h("span", {}, "+")));
    pinLayer.append(composer(px, py));
  }
}

function popStyle(left: number, top: number) {
  const w = Math.min(340, innerWidth - 24);
  let x = left - w / 2;
  x = Math.max(scrollX + 12, Math.min(x, scrollX + innerWidth - w - 12));
  const below = top + 24;
  return `left:${x}px;top:${below}px;width:${w}px`;
}

function composer(px: number, py: number) {
  const ta = h("textarea", { class: "rv-input", rows: 3, placeholder: "מה כדאי לשנות כאן?", "aria-label": "תוכן ההערה", maxlength: 2000 }) as HTMLTextAreaElement;
  const submit = async () => {
    const text = ta.value.trim();
    if (!text || !state.draft) return;
    ta.disabled = true;
    try {
      const d = state.draft;
      const { comment } = await api<{ comment: Comment }>("/comments", {
        method: "POST",
        body: JSON.stringify({ page: pageKey(), anchor: d.anchor, x: d.x, y: d.y, doc_x: d.doc_x, doc_y: d.doc_y, vw: innerWidth, device: deviceOf(), design: JSON.stringify(currentDesign()), body: text }),
      });
      state.comments.push(comment);
      state.draft = null;
      state.active = comment.id;
      setCommenting(false);
      showToast("ההערה נשמרה");
    } catch {
      ta.disabled = false;
      showToast("שמירת ההערה נכשלה");
    }
  };
  ta.addEventListener("keydown", (e) => {
    if (e.key === "Enter" && (e.metaKey || e.ctrlKey)) {
      e.preventDefault();
      submit();
    }
    if (e.key === "Escape") cancelDraft();
  });
  const box = h(
    "div",
    { class: "rv-pop rv-composer", style: popStyle(px, py), "data-lenis-prevent": true, onclick: (e: Event) => e.stopPropagation() },
    h("div", { class: "rv-composer-head" }, avatar(state.me || "?", state.org), h("b", {}, state.me || ""), orgBadge(state.org), h("span", { class: "rv-chip" }, designLabel(currentDesign()))),
    ta,
    h(
      "div",
      { class: "rv-row" },
      h("button", { type: "button", class: "rv-btn rv-btn--ghost rv-btn--sm", onclick: cancelDraft }, "ביטול"),
      h("button", { type: "button", class: "rv-btn rv-btn--sm", onclick: submit }, "שמירת הערה"),
    ),
  );
  requestAnimationFrame(() => ta.focus({ preventScroll: true }));
  return box;
}
function cancelDraft() {
  state.draft = null;
  renderPins();
}

/* ------------------------------------------------------ comment mode */
const isOurs = (el: EventTarget | null) => el instanceof Element && !!el.closest("#rv-root");
function setCommenting(on: boolean) {
  state.commenting = on;
  if (!on) hoverBox.style.display = "none";
  root.classList.toggle("is-commenting", on);
  html.classList.toggle("rv-commenting", on);
  if (on && state.panel === "design") state.panel = null;
  render();
}
function onPointerMove(e: PointerEvent) {
  if (!state.commenting || isOurs(e.target) || e.pointerType === "touch") return;
  const el = e.target as Element;
  const r = el.getBoundingClientRect();
  Object.assign(hoverBox.style, { display: "block", left: `${r.left + scrollX}px`, top: `${r.top + scrollY}px`, width: `${r.width}px`, height: `${r.height}px` });
}
function onClickCapture(e: MouseEvent) {
  if (!state.commenting || isOurs(e.target)) {
    if (!isOurs(e.target) && state.active) {
      state.active = null;
      renderPins();
    }
    return;
  }
  e.preventDefault();
  e.stopPropagation();
  const el = e.target as Element;
  const r = el.getBoundingClientRect();
  const d = docSize();
  state.draft = {
    anchor: cssPath(el),
    x: r.width ? (e.clientX - r.left) / r.width : 0.5,
    y: r.height ? (e.clientY - r.top) / r.height : 0.5,
    doc_x: (e.clientX + scrollX) / d.w,
    doc_y: (e.clientY + scrollY) / d.h,
    px: e.clientX + scrollX,
    py: e.clientY + scrollY,
  };
  hoverBox.style.display = "none";
  renderPins();
}

/* -------------------------------------------------------------- login */
function requireLogin(next: () => void) {
  if (state.me) return next();
  state.loginFor = next;
  renderLogin();
}
function renderLogin() {
  overlay.replaceChildren();
  if (!state.loginFor) {
    overlay.hidden = true;
    return;
  }
  overlay.hidden = false;
  const name = h("input", { class: "rv-input", id: "rv-login-name", autocomplete: "name", maxlength: 40, value: auth.name || "", required: true }) as HTMLInputElement;
  const code = h("input", { class: "rv-input rv-code", id: "rv-login-code", inputmode: "numeric", autocomplete: "one-time-code", maxlength: 6, pattern: "[0-9]{6}", placeholder: "••••••", dir: "ltr", required: true }) as HTMLInputElement;
  const err = h("p", { class: "rv-err", role: "alert" });
  const btn = h("button", { type: "submit", class: "rv-btn rv-btn--block" }, "כניסה לסקירה") as HTMLButtonElement;
  const close = () => {
    state.loginFor = null;
    renderLogin();
  };
  const form = h(
    "form",
    {
      class: "rv-login",
      onsubmit: async (e: Event) => {
        e.preventDefault();
        err.textContent = "";
        btn.disabled = true;
        try {
          const r = await api<{ name: string; org: string; token: string }>("/auth", { method: "POST", body: JSON.stringify({ name: name.value, code: code.value }) });
          auth.save(r.name, r.token, r.org);
          state.me = r.name;
          state.org = r.org;
          const next = state.loginFor;
          state.loginFor = null;
          renderLogin();
          await loadComments();
          showToast(`שלום ${r.name} · ${orgLabel(r.org)}`);
          maybeOnboard(next);
        } catch (ex) {
          err.textContent = ex instanceof ApiError && ex.message === "name_required" ? "נא להזין שם" : "קוד הגישה שגוי";
          btn.disabled = false;
        }
      },
    },
    h("button", { type: "button", class: "rv-icon-btn rv-login-close", "aria-label": "סגירה", onclick: close }, svg(ICON.close)),
    h(
      "div",
      { class: "rv-login-hero" },
      lockupSrc ? h("img", { src: lockupSrc, alt: "Koranga · Digital Performance", width: 150, height: 160, class: "rv-login-lockup" }) : brandMark(56),
      h("span", { class: "rv-login-kicker" }, "Review Studio"),
    ),
    h("h2", {}, "חדר הסקירה"),
    h("p", { class: "rv-muted" }, "ישראלביץ אדריכלים · עיצוב פנים", h("br"), "הזינו שם וקוד גישה בן 6 ספרות כדי להשאיר הערות ישירות על העמוד."),
    h("label", { for: "rv-login-name" }, "שם"),
    name,
    h("label", { for: "rv-login-code" }, "קוד גישה"),
    code,
    err,
    btn,
    h("a", { class: "rv-login-foot", href: BRAND_URL, target: "_blank", rel: "noopener" }, "koranga.co.il · Digital Performance"),
  );
  overlay.append(form);
  overlay.onclick = (e) => {
    if (e.target === overlay) close();
  };
  requestAnimationFrame(() => (name.value ? code : name).focus());
}

/* --------------------------------------------------------- onboarding */
function maybeOnboard(next: (() => void) | null) {
  let seen = false;
  try {
    seen = !!localStorage.getItem(LS_ONBOARD);
  } catch {}
  if (seen) return next?.();
  overlay.replaceChildren();
  overlay.hidden = false;
  overlay.onclick = null;
  const done = () => {
    try {
      localStorage.setItem(LS_ONBOARD, "1");
    } catch {}
    overlay.hidden = true;
    overlay.replaceChildren();
    next?.();
  };
  const step = (n: string, icon: string, title: string, text: string) =>
    h("li", { class: "rv-step" }, h("span", { class: "rv-step-n" }, n), h("span", { class: "rv-step-ico" }, svg(icon, 18)), h("div", {}, h("b", {}, title), h("p", {}, text)));
  overlay.append(
    h(
      "div",
      { class: "rv-login rv-onboard", role: "dialog", "aria-label": "איך זה עובד" },
      h("div", { class: "rv-login-hero" }, lockupSrc ? h("img", { src: lockupSrc, alt: "Koranga", width: 110, height: 117, class: "rv-login-lockup rv-login-lockup--sm" }) : brandMark(44)),
      h("h2", {}, `ברוכים הבאים, ${state.me}`),
      h("p", { class: "rv-muted" }, "כך עובדים בחדר הסקירה של Koranga:"),
      h(
        "ol",
        { class: "rv-steps" },
        step("01", ICON.pin, "הערה על כל פרט", "לחצו על «הערה» (או מקש C) ובחרו נקודה בעמוד. ההערה נשמרת במקום המדויק."),
        step("02", ICON.brush, "משחק בעיצוב", "ב«עיצוב» אפשר להחליף גופנים, צבעים, מרווחים וסגנון כרטיסים — ולראות מיד."),
        step("03", ICON.list, "הכול במקום אחד", "כל ההערות של הצוות והלקוח מרוכזות ב«הערות», עם סימון «טופל»."),
      ),
      h("button", { type: "button", class: "rv-btn rv-btn--block", onclick: done }, "יאללה, מתחילים"),
      h("a", { class: "rv-login-foot", href: BRAND_URL, target: "_blank", rel: "noopener" }, "Review Studio by Koranga"),
    ),
  );
}

function firstVisitHint() {
  try {
    if (localStorage.getItem(LS_HINT) || state.me) return;
    localStorage.setItem(LS_HINT, "1");
  } catch {
    return;
  }
  const tip = h(
    "div",
    { class: "rv-hint-bubble", role: "status" },
    brandMark(16),
    h("span", {}, h("b", {}, "Koranga Review"), " · לחצו «הערה» כדי להתחיל"),
  );
  root.append(tip);
  setTimeout(() => tip.classList.add("is-on"), 50);
  setTimeout(() => {
    tip.classList.remove("is-on");
    setTimeout(() => tip.remove(), 400);
  }, 6500);
}

/* --------------------------------------------------------------- data */
let loading: Promise<void> | null = null;
async function loadComments() {
  if (!state.me) return;
  if (loading) return loading;
  loading = (async () => {
    try {
      const { comments, me, org } = await api<{ comments: Comment[]; me: string; org: string }>("/comments");
      state.comments = comments;
      state.me = me;
      state.org = org;
      state.loaded = true;
      render();
    } catch {
      /* handled in api() */
    } finally {
      loading = null;
    }
  })();
  return loading;
}

function focusThread(c: Comment) {
  if (c.page !== pageKey()) {
    const u = new URL(c.page, location.origin);
    u.search = location.search;
    u.hash = `rv-${c.id}`;
    location.href = u.toString();
    return;
  }
  state.active = c.id;
  render();
  const pos = pinPos(c);
  if (pos) {
    const top = Math.max(0, pos.top - innerHeight * 0.35);
    const lenis = (window as any).__lenis;
    lenis ? lenis.scrollTo(top) : scrollTo({ top, behavior: "smooth" });
  }
}

/* ------------------------------------------------------------- render */
function render() {
  renderDock();
  renderPanel();
  renderPins();
}

/* -------------------------------------------------------------- mount */
export function mountReview() {
  if (document.getElementById("rv-root")) return;
  const boot = document.getElementById("rv-boot");
  iconSrc = boot?.dataset.icon || "";
  lockupSrc = boot?.dataset.lockup || "";
  root = h("div", { id: "rv-root", dir: "rtl", lang: "he" });
  pinLayer = h("div", { class: "rv-pins" });
  hoverBox = h("div", { class: "rv-hover", "aria-hidden": "true" });
  dock = h("div", { class: "rv-dock", role: "toolbar", "aria-label": "כלי סקירה" });
  panelHost = h("div", { class: "rv-panel-host" });
  overlay = h("div", { class: "rv-overlay" });
  overlay.hidden = true;
  toast = h("div", { class: "rv-toast", role: "status", "aria-live": "polite" });
  root.append(hoverBox, pinLayer, panelHost, dock, overlay, toast);
  document.body.append(root);

  document.addEventListener("click", onClickCapture, true);
  document.addEventListener("pointermove", onPointerMove, { passive: true });
  document.addEventListener("keydown", (e) => {
    const t = e.target as HTMLElement;
    const typing = t && (t.isContentEditable || /^(INPUT|TEXTAREA|SELECT)$/.test(t.tagName));
    if (e.key === "Escape") {
      if (state.draft) return cancelDraft();
      if (state.commenting) return setCommenting(false);
      if (state.loginFor) {
        state.loginFor = null;
        return renderLogin();
      }
      if (state.panel) return togglePanel(null);
      if (state.active) {
        state.active = null;
        return renderPins();
      }
    }
    if (!typing && !e.metaKey && !e.ctrlKey && !e.altKey && (e.key === "c" || e.key === "C" || e.key === "ב")) {
      requireLogin(() => setCommenting(!state.commenting));
    }
  });

  let raf = 0;
  const relayout = () => {
    cancelAnimationFrame(raf);
    raf = requestAnimationFrame(renderPins);
  };
  addEventListener("resize", relayout);
  addEventListener("rv:design", relayout);
  new ResizeObserver(relayout).observe(document.body);
  document.fonts?.ready.then(relayout);

  const hash = location.hash.match(/^#rv-([0-9a-f-]{36})$/);
  if (hash) state.active = hash[1];

  render();
  firstVisitHint();
  if (state.me) {
    loadComments().then(() => {
      const c = state.comments.find((x) => x.id === state.active);
      if (c) setTimeout(() => focusThread(c), 300);
    });
  }
  setInterval(() => {
    if (state.me && !document.hidden && !state.draft) loadComments();
  }, 45000);
}
