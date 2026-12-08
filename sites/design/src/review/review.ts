// Review layer (preview only): Koranga-branded dock, design switcher, pinned comments.
// Inlined and injected on mount, so the stylesheet never reaches the production build.
import reviewCss from "./review.css?inline";
import logoSvg from "./koranga-logo.svg?raw";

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
  /** uid of the session that wrote it (ownership is decided by this, never by name). */
  author_id: string | null;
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
const LS_UID = "rv-uid";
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
  { path: "/a/", label: "A", name: "קולנועי" },
];
const LS_HELP = "rv-help-seen";
const SS_SHARED = "rv-shared";
/** Only these same-origin paths are ever navigated to from comment data. */
const isKnownPage = (p: unknown): p is string => typeof p === "string" && PAGES.some((x) => x.path === p);
const MOBILE_MQ = "(max-width: 640px)";
const isMobile = () => matchMedia(MOBILE_MQ).matches;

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

/* --------------------------------------------------------------- presets */
// Curated, fully thought-through combinations. Every one is checked on both variants and all screen sizes.
type Preset = { id: string; name: string; hint: string; d: Record<"palette" | "font" | "space" | "card" | "btn", string> };
const PRESETS: Preset[] = [
  { id: "night", name: "גלריה לילית", hint: "כהה וקולנועי, סריף קלאסי", d: { palette: "night", font: "classic", space: "regular", card: "glass", btn: "solid" } },
  { id: "ivory", name: "שנהב קלאסי", hint: "בהיר ושקט, סריף מעודן", d: { palette: "ivory", font: "classic", space: "regular", card: "sharp", btn: "solid" } },
  { id: "minimal", name: "מינימל אדריכלי", hint: "קווים נקיים וכתב דק", d: { palette: "ivory", font: "modern", space: "regular", card: "sharp", btn: "solid" } },
  { id: "stone", name: "אבן מגזינית", hint: "אפור חם, אוויר של מגזין", d: { palette: "stone", font: "editorial", space: "airy", card: "soft", btn: "outline" } },
  { id: "sand", name: "חול חם", hint: "גוונים חמים וכתב יוקרתי", d: { palette: "sand", font: "luxe", space: "regular", card: "soft", btn: "pill" } },
  { id: "modern", name: "עכשווי", hint: "חד, נקי ומודרני", d: { palette: "stone", font: "contemporary", space: "compact", card: "elevated", btn: "solid" } },
];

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
  // The full WhatsApp glyph (bubble and handset), the same path as the site's WhatsApp buttons.
  wa: '<path fill="currentColor" d="M19.05 4.91A9.82 9.82 0 0 0 12.04 2C6.6 2 2.17 6.43 2.17 11.87c0 1.74.46 3.45 1.32 4.95L2.09 22l5.3-1.39a9.86 9.86 0 0 0 4.65 1.18h.01c5.44 0 9.87-4.43 9.87-9.87 0-2.64-1.03-5.12-2.87-7.01Zm-7.01 15.2h-.01a8.2 8.2 0 0 1-4.18-1.15l-.3-.18-3.15.83.84-3.07-.2-.32a8.17 8.17 0 0 1-1.26-4.36c0-4.52 3.68-8.2 8.21-8.2 2.19 0 4.25.86 5.8 2.41a8.15 8.15 0 0 1 2.4 5.8c0 4.52-3.68 8.2-8.15 8.24Zm4.5-6.14c-.25-.12-1.46-.72-1.69-.8-.23-.08-.39-.12-.56.12-.16.25-.64.8-.79.97-.14.16-.29.18-.54.06-.25-.12-1.04-.38-1.98-1.22-.73-.65-1.23-1.46-1.37-1.71-.14-.25-.02-.38.11-.5.11-.11.25-.29.37-.43.12-.14.16-.25.25-.41.08-.16.04-.31-.02-.43-.06-.12-.56-1.34-.76-1.84-.2-.48-.41-.42-.56-.42h-.48c-.16 0-.43.06-.66.31-.23.25-.86.84-.86 2.05 0 1.21.88 2.38 1 2.54.12.16 1.73 2.64 4.2 3.7.59.25 1.05.4 1.4.52.59.19 1.13.16 1.55.1.47-.07 1.46-.6 1.66-1.18.21-.58.21-1.07.14-1.18-.06-.1-.22-.16-.47-.28Z"/>',
};
/** Quoted UI labels («התאמה אישית») never break across lines: the term to look for stays whole. */
const keepQuotes = (t: string) => t.replace(/«[^»]*»/g, (q) => q.replace(/ /g, "\u00a0"));
/** Brand mark: orange pixel arrow (agency). */
function brandMark(size = 22) {
  const s = document.createElementNS("http://www.w3.org/2000/svg", "svg");
  // The glyph spans x 2-16 / y 0-14: a viewBox around that box centres it in round buttons.
  s.setAttribute("viewBox", "1 -1 16 16");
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
/** location.search without the shared-design `d` param (keeps `review` and anything else). */
function searchWithoutDesign() {
  const p = new URLSearchParams(location.search);
  p.delete("d");
  const s = p.toString().replace(/(^|&)review=(?=&|$)/g, "$1review");
  return s ? `?${s}` : "";
}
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
  get uid() {
    try {
      return localStorage.getItem(LS_UID);
    } catch {
      return null;
    }
  },
  save(name: string, token: string, org: string, uid: string) {
    try {
      localStorage.setItem(LS_TOKEN, token);
      localStorage.setItem(LS_NAME, name);
      localStorage.setItem(LS_ORG, org);
      localStorage.setItem(LS_UID, uid);
    } catch {}
  },
  saveUid(uid: string) {
    try {
      localStorage.setItem(LS_UID, uid);
    } catch {}
  },
  clear() {
    try {
      localStorage.removeItem(LS_TOKEN);
      localStorage.removeItem(LS_UID);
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
  if (res.status === 401 && path !== "/auth") signOut();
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
  uid: auth.token ? auth.uid : null,
  comments: [] as Comment[],
  loaded: false,
  commenting: false,
  panel: null as null | "design" | "comments" | "send" | "help",
  customOpen: false,
  sendNote: "",
  savedSig: "",
  active: null as string | null,
  draft: null as null | { anchor: string | null; x: number; y: number; doc_x: number; doc_y: number; px: number; py: number; text: string },
  loginFor: null as null | (() => void),
  // Phones and tablets start with the bar collapsed to its round mark, so it never covers the first screen's
  // buttons; an explicit expand/collapse choice is remembered and wins.
  collapsed: (() => {
    let saved: string | null = null;
    try {
      saved = localStorage.getItem(LS_COLLAPSED);
    } catch {}
    return saved ? saved === "1" : matchMedia("(max-width: 1023px)").matches;
  })(),
};
const savePrefs = () => {
  try {
    localStorage.setItem(LS_PREFS, JSON.stringify(prefs));
  } catch {}
};
/** Unsent reply text per thread id, so re-renders never wipe what someone is typing. */
const replyDrafts = new Map<string, string>();
/** Focus the composer textarea once, right after a new draft pin is placed. */
let focusComposerNext = false;

/** Logout and any 401: drop the session and everything tied to it. */
function signOut() {
  auth.clear();
  state.me = null;
  state.org = null;
  state.uid = null;
  state.comments = [];
  state.loaded = false;
  state.draft = null;
  state.active = null;
  replyDrafts.clear();
  if (state.panel === "comments") state.panel = null;
  setCommenting(false); // also re-renders
}

/* ------------------------------------------------------------------- DOM */
let root: HTMLElement, pinLayer: HTMLElement, dock: HTMLElement, panelHost: HTMLElement, overlay: HTMLElement, hoverBox: HTMLElement, toast: HTMLElement;
/** Agency logo (vector, true proportions). Static trusted asset, not user content. */
function brandLogo(cls: string) {
  const el = h("span", { class: `rv-logo ${cls}`, translate: "no" });
  el.innerHTML = logoSvg;
  return el;
}

/* ------------------------------------------------------------ focus */
const byKey = (key: string) => root.querySelector<HTMLElement>(`[data-key="${CSS.escape(key)}"]`);
function focusKey(key: string) {
  const el = byKey(key);
  el?.focus({ preventScroll: true });
  return !!el;
}
/** Run a DOM rebuild; if it replaced the focused control, re-focus its successor (same data-key). */
function keepFocus(rebuild: () => void) {
  const a = document.activeElement;
  const key = a instanceof HTMLElement && root.contains(a) ? a.dataset.key : undefined;
  const field = a instanceof HTMLTextAreaElement || a instanceof HTMLInputElement ? a : null;
  const sel = field ? ([field.selectionStart, field.selectionEnd, field.selectionDirection] as const) : null;
  rebuild();
  if (!key || (a as HTMLElement).isConnected) return;
  const next = byKey(key);
  if (!next) return;
  next.focus({ preventScroll: true });
  if (sel && (next instanceof HTMLTextAreaElement || next instanceof HTMLInputElement)) {
    try {
      const end = next.value.length;
      next.setSelectionRange(Math.min(sel[0] ?? end, end), Math.min(sel[1] ?? end, end), sel[2] ?? undefined);
    } catch {}
  }
}
/** True while someone is typing in (or has unsent text in) a field of the panel or a popover. */
function isTypingInRoot() {
  const a = document.activeElement;
  if (a instanceof HTMLElement && root.contains(a) && /^(INPUT|TEXTAREA)$/.test(a.tagName)) return true;
  return [panelHost, pinLayer].some((host) =>
    [...host.querySelectorAll<HTMLInputElement | HTMLTextAreaElement>("textarea, input")].some((f) => f.value.trim() !== ""),
  );
}

/* ------------------------------------------------------- modal overlay */
let overlayReturn: { el: HTMLElement | null; key: string | undefined } | null = null;
const inerted: Element[] = [];
function setInert(on: boolean) {
  if (!on) {
    for (const el of inerted.splice(0)) el.removeAttribute("inert");
    return;
  }
  if (inerted.length) return;
  for (const el of [...document.body.children, dock, panelHost, pinLayer]) {
    if (el === root || el.hasAttribute("inert")) continue;
    el.setAttribute("inert", "");
    inerted.push(el);
  }
}
/** Show a modal dialog in the overlay: everything else becomes inert until closeOverlay(). */
function openOverlay(dialog: HTMLElement) {
  if (overlay.hidden) {
    const a = document.activeElement;
    overlayReturn = a instanceof HTMLElement && a !== document.body ? { el: a, key: root.contains(a) ? a.dataset.key : undefined } : null;
  }
  overlay.replaceChildren(dialog);
  overlay.onclick = null;
  overlay.hidden = false;
  setInert(true);
}
function closeOverlay() {
  if (overlay.hidden) return;
  overlay.hidden = true;
  overlay.replaceChildren();
  overlay.onclick = null;
  setInert(false);
  const ret = overlayReturn;
  overlayReturn = null;
  if (!ret) return;
  if (ret.el?.isConnected) ret.el.focus({ preventScroll: true });
  else if (ret.key) focusKey(ret.key); // dock was re-rendered meanwhile
}

/** Tab and Shift+Tab stay inside an open modal dialog, and inside an open sheet on phones (it covers the page). */
function containTab(e: KeyboardEvent) {
  const box = !overlay.hidden ? overlay.firstElementChild : isMobile() && state.panel ? panelHost.firstElementChild : null;
  if (!(box instanceof HTMLElement)) return;
  const a = document.activeElement;
  const inBox = a instanceof HTMLElement && box.contains(a);
  if (!inBox && overlay.hidden) return; // phones: focus already left the sheet on purpose (a tap on the page)
  const items = [...box.querySelectorAll<HTMLElement>("a[href], button:not([disabled]), input:not([disabled]), textarea:not([disabled]), [tabindex]:not([tabindex='-1'])")].filter(
    (el) => el.getClientRects().length > 0,
  );
  if (!items.length) return;
  const first = items[0];
  const last = items[items.length - 1];
  // The panel title (tabindex=-1) holds focus right after opening: it counts as the start.
  const atStart = !inBox || a === first || (a as HTMLElement).tabIndex < 0;
  if (e.shiftKey && atStart) {
    e.preventDefault();
    last.focus();
  } else if (!e.shiftKey && (!inBox || a === last)) {
    e.preventDefault();
    first.focus();
  }
}

function brandBlock(compact = false) {
  return h(
    "a",
    { class: "rv-brand" + (compact ? " rv-brand--compact" : ""), href: BRAND_URL, target: "_blank", rel: "noopener", title: "Koranga · Digital Performance", "data-key": "panel:brand", translate: "no" },
    h("small", { class: "rv-brand-kicker" }, "Review Studio by"),
    brandLogo("rv-logo--foot"),
  );
}

function showToast(msg: string) {
  toast.textContent = msg;
  toast.classList.add("is-on");
  clearTimeout((showToast as any).t);
  (showToast as any).t = setTimeout(() => toast.classList.remove("is-on"), Math.max(2400, msg.length * 55));
}

/* ---------------------------------------------------------------- dock */
function renderDock() {
  keepFocus(buildDock);
}
function buildDock() {
  const open = threads().filter((c) => !c.resolved).length;
  const here = pageKey();
  dock.classList.toggle("is-collapsed", state.collapsed);
  // Phones and the docked side column: round icon buttons, only the comment button keeps a visible label.
  dock.classList.toggle("is-compact", isMobile() || (!!state.panel && dockMQ.matches));
  const mark = h(
    "button",
    {
      type: "button",
      class: "rv-dock-mark",
      "data-key": "dock:mark",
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
        if (!state.collapsed && hintPending) firstVisitHint();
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
          {
            href: p.path + searchWithoutDesign(),
            class: "rv-seg-btn" + (p.path === here ? " is-on" : ""),
            "aria-current": p.path === here ? "page" : null,
            "data-key": `seg:${p.path}`,
          },
          p.label,
        ),
      ),
    ),
    h("span", { class: "rv-sep", "aria-hidden": "true" }),
    h(
      "button",
      {
        type: "button",
        class: "rv-dock-btn" + (state.panel === "design" || state.panel === "send" ? " is-on" : ""),
        "aria-pressed": String(state.panel === "design" || state.panel === "send"),
        title: "עיצוב",
        "data-key": "dock:design",
        onclick: () => togglePanel(state.panel === "send" ? "send" : "design"),
      },
      svg(ICON.brush),
      h("span", { class: "rv-dock-label" }, "עיצוב"),
    ),
    h(
      "button",
      {
        type: "button",
        class: "rv-dock-btn rv-dock-btn--accent" + (state.commenting ? " is-on" : ""),
        "aria-pressed": String(state.commenting),
        "data-key": "dock:comment",
        title: "הוספת הערה (C)",
        onclick: () => requireLogin(() => setCommenting(!state.commenting)),
      },
      svg(ICON.pin),
      // Narrow phones have no room for the long state label: it stays the accessible name, "הערה" is shown.
      state.commenting ? h("span", { class: "rv-dock-label rv-dock-label--long" }, "בחרו מקום…") : h("span", { class: "rv-dock-label" }, "הערה"),
      state.commenting ? h("span", { class: "rv-dock-label--short", "aria-hidden": "true" }, "הערה") : null,
    ),
    h(
      "button",
      {
        type: "button",
        class: "rv-dock-btn" + (state.panel === "comments" ? " is-on" : ""),
        "aria-pressed": String(state.panel === "comments"),
        title: "הערות",
        "data-key": "dock:comments",
        onclick: () => requireLogin(() => togglePanel("comments")),
      },
      svg(ICON.list),
      h("span", { class: "rv-dock-label" }, "הערות"),
      open ? h("span", { class: "rv-badge" }, String(open)) : null,
    ),
    h(
      "button",
      {
        type: "button",
        class: "rv-dock-btn rv-dock-btn--icon" + (state.panel === "help" ? " is-on" : ""),
        "aria-pressed": String(state.panel === "help"),
        "aria-label": "איך זה עובד",
        title: "איך זה עובד",
        "data-key": "dock:help",
        onclick: () => togglePanel("help"),
      },
      h("span", { class: "rv-q", "aria-hidden": "true" }, "?"),
    ),
  );
}

/* ------------------------------------------------------------ design panel */
const matchPreset = (d: Partial<Design>) => PRESETS.find((p) => KEYS.every((k) => p.d[k] === d[k])) || null;
const currentPage = () => PAGES.find((p) => p.path === pageKey()) || null;
const paletteSw = (v: string) => OPTIONS.palette.items.find((i) => i.v === v)?.sw || ["#eee", "#111", "#888"];
const fontFamily = (v: string) => OPTIONS.font.items.find((i) => i.v === v)?.f || "inherit";

/** Tiny live mock of a style: background, headline in its font, a card and a button in its shapes. */
function presetMock(d: Preset["d"]) {
  const [bg, ink, accent] = paletteSw(d.palette);
  const radius = d.card === "soft" ? 8 : d.card === "glass" ? 10 : d.card === "elevated" ? 4 : 0;
  const btnR = d.btn === "pill" ? 999 : d.card === "soft" || d.card === "glass" ? 6 : 0;
  const btnBg = d.btn === "outline" ? "transparent" : d.btn === "pill" ? accent : ink;
  const btnInk = d.btn === "outline" ? ink : d.btn === "pill" ? (d.palette === "night" ? "#15130f" : "#fff") : bg;
  return h(
    "span",
    { class: "rv-mock", style: `background:${bg};color:${ink}`, "aria-hidden": "true" },
    h("span", { class: "rv-mock-title", style: `font-family:${fontFamily(d.font)}` }, "עיצוב פנים"),
    h(
      "span",
      {
        class: "rv-mock-card",
        style: `border-radius:${radius}px;border-color:${d.card === "sharp" ? ink + "33" : "transparent"};background:${d.card === "glass" ? "rgba(255,255,255,.14)" : d.card === "soft" ? ink + "12" : d.card === "elevated" ? (d.palette === "night" ? "#1f1d1b" : "#fff") : "transparent"};box-shadow:${d.card === "elevated" ? "0 4px 10px rgba(0,0,0,.18)" : "none"}`,
      },
      h("i", { style: `background:${ink}22` }),
      h("i", { style: `background:${ink}22` }),
      h("b", { style: `border-radius:${btnR}px;background:${btnBg};color:${btnInk};border:1px solid ${d.btn === "outline" ? ink : btnBg}` }, "שליחה"),
    ),
  );
}

function designPanel() {
  const cur = currentDesign();
  const def = defaults();
  const active = matchPreset(cur);
  // Opening the panel on a custom combination shows its options; after that the header toggles freely.
  if (!active && panelHost.dataset.kind !== "design") state.customOpen = true;
  const section = (k: DesignKey) => {
    const o = OPTIONS[k];
    return h(
      "fieldset",
      { class: "rv-field" },
      h("legend", {}, o.title),
      h(
        "div",
        { class: `rv-opts rv-opts--${k}`, style: `--n:${o.items.length}` },
        ...o.items.map((it) =>
          h(
            "button",
            {
              type: "button",
              class: "rv-opt" + (cur[k] === it.v ? " is-on" : ""),
              "aria-pressed": String(cur[k] === it.v),
              "data-key": `opt:${k}:${it.v}`,
              onclick: () => {
                applyDesign({ [k]: it.v } as Partial<Design>);
                renderPanel();
              },
            },
            it.sw ? h("span", { class: "rv-sw" }, ...it.sw.map((c) => h("i", { style: `background:${c}` }))) : null,
            it.f ? h("span", { class: "rv-font-sample", style: `font-family:${it.f}` }, "אבג") : null,
            h("span", { class: "rv-opt-l" }, it.l),
            def[k] === it.v ? h("span", { class: "rv-opt-def", title: "ברירת המחדל של הגרסה" }, h("span", { class: "rv-sr" }, "(ברירת מחדל)")) : null,
          ),
        ),
      ),
    );
  };
  const page = currentPage();
  return h(
    "section",
    { class: "rv-panel rv-panel--design", role: "dialog", "aria-label": "בחירת עיצוב", "data-lenis-prevent": true },
    h(
      "header",
      { class: "rv-panel-head" },
      h(
        "div",
        {},
        h("h2", { tabindex: -1, "data-key": "panel:design:title" }, "בחירת עיצוב"),
        h("p", {}, page ? `גרסה ${page.label} — ${page.name}. בחרו סגנון מוכן, והעמוד מתעדכן מיד.` : "בחרו סגנון מוכן, והעמוד מתעדכן מיד."),
      ),
      h("button", { type: "button", class: "rv-icon-btn", "aria-label": "סגירה", "data-key": "panel:close", onclick: () => closePanel() }, svg(ICON.close)),
    ),
    h(
      "div",
      { class: "rv-panel-body" },
      h(
        "div",
        { class: "rv-presets", role: "list" },
        ...PRESETS.map((p) =>
          h(
            "button",
            {
              type: "button",
              role: "listitem",
              class: "rv-preset" + (active?.id === p.id ? " is-on" : ""),
              "aria-pressed": String(active?.id === p.id),
              "data-key": `preset:${p.id}`,
              onclick: () => {
                applyDesign(p.d);
                renderPanel();
                showToast(`הוחל: ${p.name}`);
              },
            },
            presetMock(p.d),
            h("span", { class: "rv-preset-name" }, p.name),
            h("span", { class: "rv-preset-hint" }, p.hint),
            active?.id === p.id ? h("span", { class: "rv-preset-check", "aria-hidden": "true" }, svg(ICON.check, 14)) : null,
          ),
        ),
      ),
      h(
        "button",
        {
          type: "button",
          class: "rv-custom-toggle",
          "aria-expanded": String(state.customOpen),
          "data-key": "design:custom",
          onclick: () => {
            state.customOpen = !state.customOpen;
            renderPanel();
          },
        },
        h("span", {}, "התאמה אישית", h("small", {}, active ? "גופן, צבעים, מרווחים, כרטיסים וכפתורים" : "מותאם אישית · " + designLabel(cur))),
        svg(ICON.chevron, 16),
      ),
      state.customOpen ? h("div", { class: "rv-custom" }, ...KEYS.map(section)) : null,
    ),
    h(
      "footer",
      { class: "rv-panel-foot" },
      h(
        "button",
        {
          type: "button",
          class: "rv-btn rv-btn--block rv-btn--send",
          "data-key": "design:send",
          onclick: () => {
            state.panel = "send";
            render();
            focusKey("panel:send:title");
          },
        },
        svg(ICON.check, 18),
        "סיימתי — שליחת הבחירה",
      ),
      h(
        "div",
        { class: "rv-row rv-row--split" },
        h(
          "button",
          {
            type: "button",
            class: "rv-link",
            "data-key": "design:reset",
            onclick: () => {
              try {
                localStorage.removeItem(DESIGN_LS);
              } catch {}
              applyDesign(defaults(), false);
              renderPanel();
              showToast("חזרה לעיצוב המקורי של הגרסה");
            },
          },
          "חזרה לעיצוב המקורי",
        ),
        brandBlock(true),
      ),
    ),
  );
}

/* ------------------------------------------------------------- send choice */
function shareLink(d: Design) {
  const u = new URL(pageKey(), location.origin);
  const q = new URLSearchParams();
  q.set("d", encodeDesign(d));
  return `${u.href}?review&${q.toString()}`;
}
function choiceText(d: Design, note: string) {
  const page = currentPage();
  const preset = matchPreset(d);
  const lines = [
    "הבחירה שלי לדף הנחיתה של ישראלביץ אדריכלים:",
    page ? `• גרסה ${page.label} — ${page.name}` : "",
    `• סגנון: ${preset ? preset.name : "מותאם אישית"} (${designLabel(d)})`,
    note ? `• הערה: ${note}` : "",
    "",
    shareLink(d),
  ];
  return lines.filter((l, i) => l || i === 4).join("\n");
}
async function saveChoice(d: Design, note: string) {
  if (!state.me) return false;
  const sig = JSON.stringify([pageKey(), d, note]);
  if (state.savedSig === sig) return true;
  const preset = matchPreset(d);
  try {
    const { comment } = await api<{ comment: Comment }>("/comments", {
      method: "POST",
      body: JSON.stringify({
        page: pageKey(),
        anchor: null,
        doc_x: 0.5,
        doc_y: 0.01,
        vw: innerWidth,
        device: deviceOf(),
        design: JSON.stringify(d),
        body: `✅ בחירת עיצוב: ${preset ? preset.name : "מותאם אישית"} (${designLabel(d)})${note ? "\n" + note : ""}`,
      }),
    });
    state.comments.push(comment);
    state.savedSig = sig;
    renderDock();
    return true;
  } catch {
    return false;
  }
}

function sendPanel() {
  const d = currentDesign();
  const page = currentPage();
  const preset = matchPreset(d);
  const note = h("textarea", { class: "rv-input", rows: 2, maxlength: 400, placeholder: "רוצים להוסיף משהו? (לא חובה)", "aria-label": "הערה לבחירה", "data-key": "send:note" }) as HTMLTextAreaElement;
  note.value = state.sendNote;
  note.addEventListener("input", () => (state.sendNote = note.value));
  const status = h("p", { class: "rv-send-status", role: "status" });
  const afterShare = async (msg: string) => {
    showToast(msg);
    if (state.me) {
      const ok = await saveChoice(d, state.sendNote.trim());
      status.textContent = ok ? "הבחירה נשמרה גם בחדר הסקירה ✓" : "";
    }
  };
  const row = (k: DesignKey) =>
    h("li", {}, h("span", {}, OPTIONS[k].title), h("b", {}, OPTIONS[k].items.find((i) => i.v === d[k])?.l || d[k]));
  const canShare = typeof navigator.share === "function";
  return h(
    "section",
    { class: "rv-panel rv-panel--design rv-panel--send", role: "dialog", "aria-label": "שליחת הבחירה", "data-lenis-prevent": true },
    h(
      "header",
      { class: "rv-panel-head" },
      h(
        "div",
        {},
        h("h2", { tabindex: -1, "data-key": "panel:send:title" }, "הבחירה שלכם מוכנה"),
        h("p", {}, "שלחו את הקישור — הוא פותח את העמוד בדיוק בעיצוב הזה."),
      ),
      h("button", { type: "button", class: "rv-icon-btn", "aria-label": "סגירה", "data-key": "panel:close", onclick: () => closePanel() }, svg(ICON.close)),
    ),
    h(
      "div",
      { class: "rv-panel-body" },
      h(
        "div",
        { class: "rv-choice" },
        preset ? presetMock(preset.d) : presetMock(d as Preset["d"]),
        h(
          "div",
          {},
          h("span", { class: "rv-choice-kicker" }, page ? `גרסה ${page.label} — ${page.name}` : ""),
          h("b", { class: "rv-choice-name" }, preset ? preset.name : "סגנון מותאם אישית"),
        ),
      ),
      h("ul", { class: "rv-choice-list" }, ...KEYS.map(row)),
      note,
    ),
    h(
      "footer",
      { class: "rv-panel-foot" },
      h(
        "a",
        {
          class: "rv-btn rv-btn--block rv-btn--wa",
          href: "#",
          "data-key": "send:wa",
          onclick: (e: Event) => {
            e.preventDefault();
            window.open(`https://wa.me/?text=${encodeURIComponent(choiceText(d, state.sendNote.trim()))}`, "_blank", "noopener");
            afterShare("נפתח וואטסאפ — בחרו למי לשלוח");
          },
        },
        svg(ICON.wa, 18),
        "שליחה בוואטסאפ",
      ),
      h(
        "div",
        { class: "rv-row rv-row--equal" },
        h(
          "button",
          {
            type: "button",
            class: "rv-btn rv-btn--ghost",
            "data-key": "send:copy",
            onclick: async () => {
              const text = choiceText(d, state.sendNote.trim());
              try {
                await navigator.clipboard.writeText(text);
                afterShare("הקישור והפרטים הועתקו");
              } catch {
                prompt("העתיקו את הטקסט:", text);
                afterShare("מוכן לשליחה");
              }
            },
          },
          svg(ICON.link, 16),
          "העתקה",
        ),
        canShare
          ? h(
              "button",
              {
                type: "button",
                class: "rv-btn rv-btn--ghost",
                "data-key": "send:share",
                onclick: async () => {
                  try {
                    await navigator.share({ title: "בחירת עיצוב — ישראלביץ", text: choiceText(d, state.sendNote.trim()) });
                    afterShare("נשלח");
                  } catch {
                    /* user cancelled */
                  }
                },
              },
              svg('<path d="M12 3v12M7 8l5-5 5 5M5 13v6h14v-6" fill="none" stroke="currentColor" stroke-width="1.6"/>', 16),
              "שיתוף",
            )
          : null,
        h(
          "button",
          {
            type: "button",
            class: "rv-btn rv-btn--ghost",
            "data-key": "send:back",
            onclick: () => {
              state.panel = "design";
              render();
              focusKey("panel:design:title");
            },
          },
          "חזרה לבחירה",
        ),
      ),
      status,
      brandBlock(true),
    ),
  );
}

/* ------------------------------------------------------------------- help */
function helpPanel() {
  const step = (n: string, title: string, text: string) => h("li", { class: "rv-step" }, h("span", { class: "rv-step-n" }, n), h("div", {}, h("b", {}, title), h("p", {}, keepQuotes(text))));
  return h(
    "section",
    { class: "rv-panel rv-panel--help", role: "dialog", "aria-label": "איך זה עובד", "data-lenis-prevent": true },
    h(
      "header",
      { class: "rv-panel-head" },
      h("div", {}, h("h2", { tabindex: -1, "data-key": "panel:help:title" }, "איך בוחרים עיצוב"), h("p", {}, "שלושה צעדים, כמה דקות.")),
      h("button", { type: "button", class: "rv-icon-btn", "aria-label": "סגירה", "data-key": "panel:close", onclick: () => closePanel() }, svg(ICON.close)),
    ),
    h(
      "div",
      { class: "rv-panel-body" },
      h(
        "ol",
        { class: "rv-steps" },
        step("01", "בוחרים סגנון", "«עיצוב» ← סגנון מוכן. רוצים לדייק? «התאמה אישית»: גופן, צבעים, מרווחים, כרטיסים וכפתורים."),
        step("02", "מעירים במקום", "«הערה» ← לוחצים על המקום בעמוד וכותבים. בפעם הראשונה: שם וקוד גישה."),
        step("03", "שולחים את הבחירה", "«עיצוב» ← «סיימתי — שליחת הבחירה» ← וואטסאפ או העתקה."),
      ),
    ),
    h(
      "footer",
      { class: "rv-panel-foot" },
      h(
        "button",
        {
          type: "button",
          class: "rv-btn rv-btn--block",
          "data-key": "help:start",
          onclick: () => {
            state.panel = "design";
            // Starting from the guide means using the bar it describes: a bar collapsed by default opens
            // (for this visit only; a remembered choice is not changed).
            state.collapsed = false;
            render();
            focusKey("panel:design:title");
          },
        },
        "יאללה, לבחירת העיצוב",
      ),
      brandBlock(true),
    ),
  );
}

/** Shown once after opening a shared design link. */
function sharedBanner() {
  let d: Design | null = null;
  try {
    d = JSON.parse(sessionStorage.getItem(SS_SHARED) || "null");
    sessionStorage.removeItem(SS_SHARED);
  } catch {}
  if (!d) return;
  const page = currentPage();
  const preset = matchPreset(d);
  const bar = h(
    "div",
    { class: "rv-shared", role: "status" },
    brandMark(16),
    h(
      "span",
      { class: "rv-shared-text" },
      h("span", {}, h("b", {}, "מוצג העיצוב שנבחר: "), `${page ? `גרסה ${page.label} · ` : ""}${preset ? preset.name : "מותאם אישית"}`),
      // The option list gets its own line, so a separator never dangles at a line end.
      h("small", { title: designLabel(d) }, designLabel(d)),
    ),
    h("button", { type: "button", class: "rv-icon-btn", "aria-label": "סגירה", onclick: () => close() }, svg(ICON.close, 16)),
  );
  // It never lies over the page header's logo or links (e.g. a phone's WhatsApp button): where it would, it
  // moves just below the header band. Checked again whenever its width or place changes.
  const place = () => {
    const head = document.querySelector<HTMLElement>(".ha-top, .hb-top");
    if (!head || !bar.isConnected) return;
    bar.style.top = "";
    const b = bar.getBoundingClientRect();
    const covers = [...head.querySelectorAll("a, button")].some((el) => {
      const r = el.getBoundingClientRect();
      return r.width > 0 && r.left < b.right && r.right > b.left && r.top < b.bottom && r.bottom > b.top;
    });
    if (covers) bar.style.top = `${head.getBoundingClientRect().bottom + scrollY + 8}px`;
  };
  const close = () => {
    removeEventListener("resize", place);
    bar.remove();
  };
  bar.addEventListener("transitionend", place);
  addEventListener("resize", place);
  root.append(bar);
  place();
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
  // The same thread can be shown in the panel and in its pin popover: keep their keys distinct.
  const key = (s: string) => (inPopover ? "pop:" : "") + s;
  const reps = repliesOf(c.id);
  const d = parseDesign(c.design);
  const mine = !!state.uid && c.author_id === state.uid;
  const reply = h("textarea", {
    class: "rv-input rv-reply-input",
    rows: 1,
    placeholder: "תגובה…",
    "aria-label": "תגובה",
    maxlength: 2000,
    "data-key": key(`reply:${c.id}`),
  }) as HTMLTextAreaElement;
  reply.value = replyDrafts.get(c.id) || "";
  reply.addEventListener("input", () => {
    if (reply.value) replyDrafts.set(c.id, reply.value);
    else replyDrafts.delete(c.id);
  });
  const sendReply = async () => {
    const text = reply.value.trim();
    if (!text) return;
    const hadFocus = document.activeElement === reply;
    reply.disabled = true;
    try {
      const { comment } = await api<{ comment: Comment }>("/comments", { method: "POST", body: JSON.stringify({ parent_id: c.id, page: c.page, body: text, vw: innerWidth, device: deviceOf() }) });
      replyDrafts.delete(c.id);
      state.comments.push(comment);
      render();
      if (hadFocus) focusKey(key(`reply:${c.id}`));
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
  const message = (m: Comment, isRoot = false) =>
    h(
      "div",
      { class: "rv-msg" + (isRoot ? " rv-msg--root" : "") },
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
      inPopover
        ? h("span", { class: "rv-num" }, String(pinNumber(c)))
        : h(
            "button",
            { type: "button", class: "rv-num", "aria-label": `הערה ${pinNumber(c)} — הצגה בעמוד`, "data-key": `thread:${c.id}:go`, onclick: () => focusThread(c) },
            String(pinNumber(c)),
          ),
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
            class: "rv-icon-btn" + (c.resolved ? " is-on" : ""),
            title: c.resolved ? "פתיחה מחדש" : "סימון כטופל",
            "aria-label": c.resolved ? "פתיחה מחדש" : "סימון כטופל",
            "data-key": key(`thread:${c.id}:resolve`),
            onclick: async () => {
              try {
                const { comment } = await api<{ comment: Comment }>(`/comments/${c.id}`, { method: "PATCH", body: JSON.stringify({ resolved: !c.resolved }) });
                Object.assign(c, comment);
                render();
                // With the default filters a resolved thread leaves the page: say what happened.
                showToast(c.resolved ? "סומן כטופל" : "נפתח מחדש");
                if (!root.contains(document.activeElement)) focusKey(inPopover || !state.panel ? "dock:comments" : `panel:${state.panel}:title`);
              } catch {
                showToast("העדכון נכשל");
              }
            },
          },
          svg(c.resolved ? ICON.reset : ICON.check, 16),
        ),
        mine
          ? h(
              "button",
              {
                type: "button",
                class: "rv-icon-btn",
                title: "מחיקה",
                "aria-label": "מחיקה",
                "data-key": key(`thread:${c.id}:delete`),
                onclick: async () => {
                  if (!confirm("למחוק את ההערה?")) return;
                  try {
                    await api(`/comments/${c.id}`, { method: "DELETE" });
                    state.comments = state.comments.filter((x) => x.id !== c.id && x.parent_id !== c.id);
                    replyDrafts.delete(c.id);
                    if (state.active === c.id) state.active = null;
                    render();
                    if (!root.contains(document.activeElement)) focusKey(inPopover || !state.panel ? "dock:comments" : `panel:${state.panel}:title`);
                  } catch (ex) {
                    const status = ex instanceof ApiError ? ex.status : 0;
                    showToast(
                      status === 409
                        ? "לא ניתן למחוק הערה שיש בה תגובות של אחרים — אפשר לסמן אותה כטופלה"
                        : status === 403
                          ? "אפשר למחוק רק הערות שלכם"
                          : "המחיקה נכשלה",
                    );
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
            "data-key": key(`thread:${c.id}:design`),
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
    h("div", { class: "rv-reply" }, reply, h("button", { type: "button", class: "rv-btn rv-btn--sm", "data-key": key(`thread:${c.id}:send`), onclick: sendReply }, "שליחה")),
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
        "data-key": `filter:${key}:${val}`,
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
        h("h2", { tabindex: -1, "data-key": "panel:comments:title" }, "הערות"),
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
                  "data-key": "panel:logout",
                  onclick: () => {
                    state.panel = null;
                    signOut();
                    focusKey("dock:comments");
                  },
                },
                "יציאה",
              ),
            )
          : null,
      ),
      h("button", { type: "button", class: "rv-icon-btn", "aria-label": "סגירה", "data-key": "panel:close", onclick: () => closePanel() }, svg(ICON.close)),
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
              h("button", { type: "button", class: "rv-btn", "data-key": "panel:add", onclick: () => setCommenting(true) }, svg(ICON.pin, 16), "הוספת הערה"),
            ),
    ),
    h("footer", { class: "rv-panel-foot" }, h("p", { class: "rv-hint rv-hint--keys" }, "טיפ: מקש C להוספת הערה, Esc לביטול."), brandBlock(true)),
  );
}

let bodyObserver = { disconnect() {} } as Pick<ResizeObserver, "disconnect">;
function renderPanel() {
  keepFocus(() => {
    const same = !!state.panel && panelHost.dataset.kind === state.panel;
    const scrollTop = panelHost.querySelector<HTMLElement>(".rv-panel-body")?.scrollTop ?? 0;
    const presetsLeft = panelHost.querySelector<HTMLElement>(".rv-presets")?.scrollLeft ?? 0;
    panelHost.replaceChildren();
    const panel =
      state.panel === "design"
        ? designPanel()
        : state.panel === "comments"
          ? commentsPanel()
          : state.panel === "send"
            ? sendPanel()
            : state.panel === "help"
              ? helpPanel()
              : null;
    if (panel) {
      if (same) panel.classList.add("is-static"); // a rebuild, not an opening: no entry animation
      panelHost.append(panel);
      const body = panel.querySelector<HTMLElement>(".rv-panel-body");
      if (same && body) body.scrollTop = scrollTop;
      const presets = panel.querySelector<HTMLElement>(".rv-presets");
      if (presets) {
        if (same) presets.scrollLeft = presetsLeft; // choosing a style never jumps the carousel back to the start
        revealChosen(presets);
      }
      if (body) {
        // A fade at the bottom edge while more content waits below (review.css: .is-more).
        const more = () => body.classList.toggle("is-more", body.scrollTop + body.clientHeight < body.scrollHeight - 2);
        body.addEventListener("scroll", more, { passive: true });
        bodyObserver.disconnect();
        const ro = new ResizeObserver(more);
        ro.observe(body);
        bodyObserver = ro;
      }
    }
    panelHost.dataset.kind = state.panel || "";
    syncDocked();
    root.classList.toggle("has-panel", !!state.panel);
    root.dataset.panel = state.panel || "";
  });
}

/** Phones: the preset carousel scrolls the chosen style fully into view (16px from the sheet edge). */
function revealChosen(list: HTMLElement) {
  const card = list.querySelector<HTMLElement>(".rv-preset.is-on");
  if (!card || list.scrollWidth <= list.clientWidth) return;
  const l = list.getBoundingClientRect();
  const c = card.getBoundingClientRect();
  const dx = c.left < l.left + 16 ? c.left - l.left - 16 : c.right > l.right - 16 ? c.right - l.right + 16 : 0;
  if (dx) list.scrollLeft += dx;
}

/** On wide screens an open panel docks to the side and the page reflows next to it, so nothing is hidden. */
const dockMQ = matchMedia("(min-width: 1200px)");
function syncDocked() {
  const docked = !!state.panel && dockMQ.matches;
  if (html.classList.contains("rv-docked") === docked) return;
  html.classList.toggle("rv-docked", docked);
  setTimeout(() => {
    (window as any).ScrollTrigger?.refresh?.();
    dispatchEvent(new Event("resize"));
  }, 380);
}
dockMQ.addEventListener?.("change", () => {
  syncDocked();
  if (dock) renderDock();
});
matchMedia(MOBILE_MQ).addEventListener?.("change", () => dock && renderDock());

function togglePanel(p: typeof state.panel) {
  const prev = state.panel;
  state.panel = state.panel === p ? null : p;
  if (state.panel === "comments") loadComments();
  render();
  if (state.panel && state.panel !== prev) focusKey(`panel:${state.panel}:title`);
}
/** Close the open panel (close button / Esc) and return focus to the dock button that opens it. */
function closePanel() {
  const prev = state.panel;
  state.panel = null;
  render();
  if (prev) focusKey(`dock:${prev}`);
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
/** Anchor-less points are stored across the page column (the body box), so docking the side panel never moves them. */
function pageColumn() {
  const b = document.body.getBoundingClientRect();
  return b.width ? { x: b.left + scrollX, w: b.width } : { x: 0, w: docSize().w };
}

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
    const col = pageColumn();
    return { left: col.x + c.doc_x * col.w, top: c.doc_y * docSize().h, exact: false };
  }
  return null;
}

/* Pin geometry: a 30px drop whose pointed corner sits on the point. It grows to the right of the point,
   or to the left when that would leave the viewport. Popovers centre on the drop, not on the point. */
const PIN = 30;
const pinFlips = (left: number) => left + PIN > scrollX + document.documentElement.clientWidth - 4;
const pinCentre = (left: number) => (pinFlips(left) ? left - PIN / 2 : left + PIN / 2);

/** The part of the viewport a popover may use: never under the dock, a side panel or a bottom sheet. */
function freeArea() {
  const vw = document.documentElement.clientWidth;
  const a = { x0: 12, x1: vw - 12, y0: 12, y1: innerHeight - 12 };
  const d = dock.getBoundingClientRect();
  if (d.height) a.y1 = Math.min(a.y1, d.top - 10);
  const p = panelHost.querySelector(".rv-panel")?.getBoundingClientRect();
  if (p && p.height) {
    if (p.width > vw * 0.6) a.y1 = Math.min(a.y1, p.top - 10); // phone sheet
    else if (p.left > vw / 2) a.x1 = Math.min(a.x1, p.left - 12);
    else a.x0 = Math.max(a.x0, p.right + 12);
  }
  return a;
}
/** Place a popover under its pin, or above it when there is more room there; it never leaves the free area. */
function placePop(pop: HTMLElement, left: number, top: number) {
  const a = freeArea();
  const w = Math.max(200, Math.min(340, a.x1 - a.x0));
  const x = Math.max(a.x0, Math.min(pinCentre(left) - scrollX - w / 2, a.x1 - w));
  pop.style.width = `${w}px`;
  pop.style.left = `${x + scrollX}px`;
  pop.style.maxHeight = "";
  const h = pop.offsetHeight;
  const py = top - scrollY; // the pin's point, in viewport coordinates
  const below = py + 12; // popover top when it opens below the pin
  const above = py - PIN - 12; // popover bottom when it opens above the pin
  const roomBelow = a.y1 - below;
  const roomAbove = above - a.y0;
  let y = below;
  // A pin outside the viewport (deep link before its scroll) keeps the default.
  if (py >= a.y0 && py <= a.y1 + PIN && roomBelow < h) {
    if (roomAbove >= h) y = above - h;
    else if (roomAbove > roomBelow) {
      pop.style.maxHeight = `${Math.max(140, roomAbove)}px`;
      y = above - pop.offsetHeight;
    } else pop.style.maxHeight = `${Math.max(140, roomBelow)}px`;
  }
  pop.style.top = `${y + scrollY}px`;
}

function renderPins() {
  keepFocus(buildPins);
}
function buildPins() {
  // Rebuilt on every relayout: keep the open popover's scroll and skip its entry animation.
  const prevPop = pinLayer.querySelector<HTMLElement>(".rv-pop[data-thread]");
  const prevPopId = prevPop?.dataset.thread;
  const prevPopScroll = prevPop?.scrollTop ?? 0;
  const hadComposer = !!pinLayer.querySelector(".rv-composer");
  pinLayer.replaceChildren();
  if (!state.me) return;
  const here = pageKey();
  const placed: { left: number; top: number }[] = [];
  for (const c of threads()) {
    if (c.page !== here) continue;
    if (c.resolved && !prefs.resolved) continue;
    const pos = pinPos(c);
    if (!pos) continue;
    // Pins on the same spot (e.g. several design choices) fan out sideways, so each one stays tappable.
    const clash = () => placed.some((p) => Math.abs(p.left - pos.left) < PIN && Math.abs(p.top - pos.top) < PIN);
    for (let i = 0; i < 12 && clash(); i++) pos.left += pinFlips(pos.left + PIN + 4) ? -(PIN + 4) : PIN + 4;
    placed.push({ left: pos.left, top: pos.top });
    const pin = h(
      "button",
      {
        type: "button",
        class:
          "rv-pin" +
          (c.resolved ? " is-resolved" : "") +
          (state.active === c.id ? " is-active" : "") +
          (pos.exact ? "" : " is-approx") +
          (pinFlips(pos.left) ? " is-flip" : ""),
        style: `left:${pos.left}px;top:${pos.top}px`,
        "aria-label": `הערה ${pinNumber(c)} מאת ${c.author}`,
        "aria-expanded": String(state.active === c.id),
        "data-key": `pin:${c.id}`,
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
      const same = prevPopId === c.id;
      const pop = h(
        "div",
        {
          class: "rv-pop" + (same ? " is-static" : ""),
          "data-thread": c.id,
          "data-lenis-prevent": true,
          onclick: (e: Event) => e.stopPropagation(),
        },
        threadCard(c, true),
      );
      pinLayer.append(pop);
      placePop(pop, pos.left, pos.top);
      if (same) pop.scrollTop = prevPopScroll;
    }
  }
  if (state.draft) {
    const { px, py } = state.draft;
    pinLayer.append(h("span", { class: "rv-pin rv-pin--draft" + (pinFlips(px) ? " is-flip" : ""), style: `left:${px}px;top:${py}px` }, h("span", {}, "+")));
    const box = composer(hadComposer);
    pinLayer.append(box);
    placePop(box, px, py);
  }
}

function composer(rebuilt = false) {
  const ta = h("textarea", { class: "rv-input", rows: 3, placeholder: "מה כדאי לשנות כאן?", "aria-label": "תוכן ההערה", maxlength: 2000, "data-key": "composer:text" }) as HTMLTextAreaElement;
  ta.value = state.draft?.text || "";
  ta.addEventListener("input", () => {
    if (state.draft) state.draft.text = ta.value;
  });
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
      focusKey(`pin:${comment.id}`);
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
    if (e.key === "Escape") {
      e.stopPropagation(); // one Esc cancels the draft only; the next one leaves comment mode
      cancelDraft();
    }
  });
  const box = h(
    "div",
    { class: "rv-pop rv-composer" + (rebuilt ? " is-static" : ""), "data-lenis-prevent": true, onclick: (e: Event) => e.stopPropagation() },
    h(
      "div",
      { class: "rv-composer-head" },
      avatar(state.me || "?", state.org),
      h("span", { class: "rv-composer-who" }, h("b", { title: state.me || "" }, state.me || ""), orgBadge(state.org)),
      h("span", { class: "rv-chip", title: designLabel(currentDesign()) }, designLabel(currentDesign())),
    ),
    ta,
    h(
      "div",
      { class: "rv-row" },
      h("button", { type: "button", class: "rv-btn rv-btn--ghost rv-btn--sm", "data-key": "composer:cancel", onclick: cancelDraft }, "ביטול"),
      h("button", { type: "button", class: "rv-btn rv-btn--sm", "data-key": "composer:save", onclick: submit }, "שמירת הערה"),
    ),
  );
  // Only grab focus for a freshly placed draft; plain re-renders keep whatever had focus.
  if (focusComposerNext) {
    focusComposerNext = false;
    requestAnimationFrame(() => focusKey("composer:text"));
  }
  return box;
}
function cancelDraft() {
  const hadFocus = !!document.activeElement?.closest(".rv-composer");
  state.draft = null;
  renderPins();
  if (hadFocus) focusKey("dock:comment");
}

/* ------------------------------------------------------ comment mode */
const isOurs = (el: EventTarget | null) => el instanceof Element && !!el.closest("#rv-root");
function setCommenting(on: boolean) {
  state.commenting = on;
  if (!on) hoverBox.style.display = "none";
  root.classList.toggle("is-commenting", on);
  html.classList.toggle("rv-commenting", on);
  // On mobile the panel is a bottom sheet that would cover the pin/composer; the floating design panel covers
  // the page too. A docked panel sits beside the page, so it stays (closing it would reflow the page by 412px).
  if (on && (isMobile() || (state.panel === "design" && !dockMQ.matches))) state.panel = null;
  render();
}
function onPointerMove(e: PointerEvent) {
  if (!state.commenting || isOurs(e.target) || e.pointerType === "touch") return;
  const el = e.target as Element;
  const r = el.getBoundingClientRect();
  Object.assign(hoverBox.style, { display: "block", left: `${r.left + scrollX}px`, top: `${r.top + scrollY}px`, width: `${r.width}px`, height: `${r.height}px` });
}
function onClickCapture(e: MouseEvent) {
  if (!state.me) return;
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
  const col = pageColumn();
  // Keyboard-activated click (Enter/Space): no real pointer position, so pin the element's centre.
  const kbd = e.detail === 0 || (e.clientX === 0 && e.clientY === 0);
  const cx = kbd ? r.left + r.width / 2 : e.clientX;
  const cy = kbd ? r.top + r.height / 2 : e.clientY;
  state.draft = {
    anchor: cssPath(el),
    x: kbd || !r.width ? 0.5 : (cx - r.left) / r.width,
    y: kbd || !r.height ? 0.5 : (cy - r.top) / r.height,
    doc_x: (cx + scrollX - col.x) / col.w,
    doc_y: (cy + scrollY) / d.h,
    px: cx + scrollX,
    py: cy + scrollY,
    text: state.draft?.text || "", // moving the pin keeps what was already typed
  };
  focusComposerNext = true;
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
  if (!state.loginFor) {
    closeOverlay();
    return;
  }
  const name = h("input", { class: "rv-input", id: "rv-login-name", autocomplete: "name", maxlength: 40, value: auth.name || "", required: true, "aria-describedby": "rv-login-err" }) as HTMLInputElement;
  const code = h("input", { class: "rv-input rv-code", id: "rv-login-code", inputmode: "numeric", autocomplete: "one-time-code", maxlength: 6, pattern: "[0-9]{6}", placeholder: "••••••", dir: "ltr", required: true, "aria-describedby": "rv-login-err" }) as HTMLInputElement;
  const err = h("p", { class: "rv-err", id: "rv-login-err", role: "alert" });
  /** Show a Hebrew error and mark the field it belongs to (the browser's own bubbles are off: they are English). */
  const fail = (field: HTMLInputElement | null, msg: string) => {
    err.textContent = msg;
    for (const f of [name, code]) {
      if (f === field) f.setAttribute("aria-invalid", "true");
      else f.removeAttribute("aria-invalid");
    }
    field?.focus();
  };
  // Editing clears a stale error.
  for (const f of [name, code])
    f.addEventListener("input", () => {
      if (!err.textContent) return;
      err.textContent = "";
      name.removeAttribute("aria-invalid");
      code.removeAttribute("aria-invalid");
    });
  const btn = h("button", { type: "submit", class: "rv-btn rv-btn--block" }, "כניסה לסקירה") as HTMLButtonElement;
  const close = () => {
    state.loginFor = null;
    renderLogin();
  };
  const form = h(
    "form",
    {
      class: "rv-login",
      role: "dialog",
      "aria-modal": "true",
      "aria-labelledby": "rv-login-title",
      novalidate: true,
      onsubmit: async (e: Event) => {
        e.preventDefault();
        if (!name.value.trim()) return fail(name, "נא להזין שם");
        if (!/^[0-9]{6}$/.test(code.value.trim())) return fail(code, "נא להזין קוד גישה בן 6 ספרות");
        fail(null, "");
        btn.disabled = true;
        try {
          const r = await api<{ name: string; org: string; uid: string; token: string }>("/auth", { method: "POST", body: JSON.stringify({ name: name.value.trim(), code: code.value.trim() }) });
          auth.save(r.name, r.token, r.org, r.uid);
          state.me = r.name;
          state.org = r.org;
          state.uid = r.uid;
          const next = state.loginFor;
          state.loginFor = null;
          renderLogin();
          await loadComments();
          // The greeting waits for the onboarding dialog (if any), so it never covers the dialog's button.
          maybeOnboard(() => {
            showToast(`שלום ${r.name} · ${orgLabel(r.org)}`);
            next?.();
          });
        } catch (ex) {
          const why = ex instanceof ApiError ? ex : null;
          btn.disabled = false;
          if (why?.status === 429 || why?.message === "rate_limited") fail(null, "יותר מדי ניסיונות. נסו שוב בעוד כמה דקות");
          else if (why?.message === "name_required") fail(name, "נא להזין שם");
          else if (why?.message === "bad_code" || why?.status === 401) fail(code, "קוד הגישה שגוי");
          else fail(null, "הכניסה נכשלה. נסו שוב");
        }
      },
    },
    h("button", { type: "button", class: "rv-icon-btn rv-login-close", "aria-label": "סגירה", onclick: close }, svg(ICON.close)),
    h(
      "div",
      { class: "rv-login-hero" },
      brandLogo("rv-logo--hero"),
      h("span", { class: "rv-login-kicker", translate: "no" }, "Review Studio"),
    ),
    h("h2", { id: "rv-login-title" }, "חדר הסקירה"),
    // Two block lines instead of a <br>: each balances on its own (no lone last word).
    h("p", { class: "rv-muted" }, h("span", {}, "ישראלביץ אדריכלים · עיצוב פנים"), h("span", {}, "הזינו שם וקוד גישה בן 6 ספרות כדי להשאיר הערות ישירות על העמוד.")),
    h("label", { for: "rv-login-name" }, "שם"),
    name,
    h("label", { for: "rv-login-code" }, "קוד גישה"),
    code,
    err,
    btn,
    h("a", { class: "rv-login-foot", href: BRAND_URL, target: "_blank", rel: "noopener", translate: "no" }, "koranga.co.il · Digital Performance"),
  );
  openOverlay(form);
  overlay.onclick = (e) => {
    if (e.target === overlay) close();
  };
  requestAnimationFrame(() => (name.value ? code : name).focus());
}

/* --------------------------------------------------------- onboarding */
/** Set while the onboarding dialog is open: closes it (Esc does the same as its button). */
let closeOnboarding: (() => void) | null = null;
function maybeOnboard(next: (() => void) | null) {
  let seen = false;
  try {
    seen = !!localStorage.getItem(LS_ONBOARD);
  } catch {}
  if (seen) return next?.();
  const done = () => {
    try {
      localStorage.setItem(LS_ONBOARD, "1");
    } catch {}
    closeOnboarding = null;
    closeOverlay();
    next?.();
  };
  const step = (n: string, icon: string, title: string, text: string) =>
    h("li", { class: "rv-step" }, h("span", { class: "rv-step-n" }, n), h("span", { class: "rv-step-ico" }, svg(icon, 18)), h("div", {}, h("b", {}, title), h("p", {}, keepQuotes(text))));
  const start = h("button", { type: "button", class: "rv-btn rv-btn--block", onclick: done }, "יאללה, מתחילים");
  openOverlay(
    h(
      "div",
      { class: "rv-login rv-onboard", role: "dialog", "aria-modal": "true", "aria-labelledby": "rv-onboard-title" },
      h("button", { type: "button", class: "rv-icon-btn rv-login-close", "aria-label": "סגירה", onclick: done }, svg(ICON.close)),
      h("div", { class: "rv-login-hero" }, brandLogo("rv-logo--hero rv-logo--sm")),
      h("h2", { id: "rv-onboard-title" }, `ברוכים הבאים, ${state.me}`),
      h("p", { class: "rv-muted" }, "כך עובדים בחדר הסקירה של Koranga:"),
      h(
        "ol",
        { class: "rv-steps" },
        step("01", ICON.pin, "הערה על כל פרט", "לחצו על «הערה» (או מקש C) ובחרו נקודה בעמוד. ההערה נשמרת במקום המדויק."),
        step("02", ICON.brush, "משחק בעיצוב", "ב«עיצוב» אפשר להחליף גופנים, צבעים, מרווחים וסגנון כרטיסים — ולראות מיד."),
        step("03", ICON.list, "הכול במקום אחד", "כל ההערות של הצוות והלקוח מרוכזות ב«הערות», עם סימון «טופל»."),
      ),
      start,
      h("a", { class: "rv-login-foot", href: BRAND_URL, target: "_blank", rel: "noopener", translate: "no" }, "Review Studio by Koranga"),
    ),
  );
  closeOnboarding = done;
  start.focus({ preventScroll: true });
}

/** The hint points at the bar's comment button: with the bar collapsed it waits until the bar is opened. */
let hintPending = false;
function firstVisitHint() {
  hintPending = false;
  try {
    if (localStorage.getItem(LS_HINT) || state.me) return;
    if (state.collapsed) {
      hintPending = true;
      return;
    }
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
  // On wide screens the bubble sits beside the bar (see review.css), so it needs the bar's width.
  tip.style.setProperty("--rv-dock-w", `${dock.offsetWidth}px`);
  setTimeout(() => tip.classList.add("is-on"), 50);
  // It may lie over page text beside the bar: it goes after a few seconds, or as soon as the page is used.
  const hide = () => {
    clearTimeout(timer);
    for (const ev of ["pointerdown", "keydown", "scroll"]) removeEventListener(ev, hide, true);
    tip.classList.remove("is-on");
    setTimeout(() => tip.remove(), 400);
  };
  const timer = setTimeout(hide, 6500);
  for (const ev of ["pointerdown", "keydown", "scroll"]) addEventListener(ev, hide, { capture: true, passive: true });
}

/* --------------------------------------------------------------- data */
let loading: Promise<void> | null = null;
/** A background poll found changes but was held back because someone is typing. */
let pollDeferred = false;
/** Cheap change detector: count + ids + updated_at + resolved. */
const commentsSig = (list: Comment[]) => `${list.length}|${list.map((c) => `${c.id}:${c.updated_at || ""}:${c.resolved}`).join(",")}`;
/** `poll`: background refresh — never re-render when nothing changed or while someone is typing. */
async function loadComments(poll = false) {
  if (!state.me) return;
  if (loading) return loading;
  loading = (async () => {
    try {
      const { comments, me, org, uid } = await api<{ comments: Comment[]; me: string; org: string; uid: string }>("/comments");
      if (!state.me) return; // signed out while the request was in flight
      state.me = me;
      state.org = org;
      if (uid && uid !== state.uid) {
        state.uid = uid;
        auth.saveUid(uid);
      }
      if (poll && state.loaded) {
        if (commentsSig(comments) === commentsSig(state.comments)) return;
        if (isTypingInRoot()) {
          pollDeferred = true;
          return;
        }
      }
      pollDeferred = false;
      state.comments = comments;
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
    // Never navigate to arbitrary strings from comment data: known same-origin pages only.
    if (!isKnownPage(c.page)) return;
    location.href = c.page + "?review#rv-" + c.id;
    return;
  }
  state.active = c.id;
  if (isMobile()) state.panel = null; // the bottom sheet would cover the pin
  render();
  if (!root.contains(document.activeElement)) focusKey(`pin:${c.id}`);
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
  document.head.append(h("style", { id: "rv-style" }, reviewCss));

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
      // Modal dialogs first: nothing behind them should react.
      if (closeOnboarding) return closeOnboarding();
      if (state.loginFor) {
        state.loginFor = null;
        return renderLogin();
      }
      if (state.draft) return cancelDraft();
      if (state.commenting) return setCommenting(false);
      if (state.panel) return closePanel();
      if (state.active) {
        const id = state.active;
        const inPop = !!document.activeElement?.closest(".rv-pop");
        state.active = null;
        renderPins();
        if (inPop) focusKey(`pin:${id}`);
        return;
      }
    }
    if (e.key === "Tab") return containTab(e);
    if (!overlay.hidden) return; // no shortcuts while a modal dialog is open
    if (!typing && !e.metaKey && !e.ctrlKey && !e.altKey && (e.key === "c" || e.key === "C" || e.key === "ב")) {
      requireLogin(() => setCommenting(!state.commenting));
    }
  });
  // A poll held back while typing is retried as soon as the fields are left empty and unfocused.
  root.addEventListener("focusout", () =>
    setTimeout(() => {
      if (pollDeferred && state.me && !state.draft && !isTypingInRoot()) loadComments(true);
    }, 0),
  );

  let raf = 0;
  const relayout = () => {
    cancelAnimationFrame(raf);
    raf = requestAnimationFrame(renderPins);
  };
  addEventListener("resize", relayout);
  addEventListener("rv:design", relayout);
  new ResizeObserver(relayout).observe(document.body);
  document.fonts?.ready.then(relayout);

  const hashId = location.hash.match(/^#rv-([0-9a-f-]{36})$/)?.[1] ?? null;

  render();
  sharedBanner();
  let helpSeen = true;
  try {
    helpSeen = !!localStorage.getItem(LS_HELP);
    localStorage.setItem(LS_HELP, "1");
  } catch {}
  if (!helpSeen && !state.me) {
    state.panel = "help";
    render();
  } else firstVisitHint();
  if (state.me) {
    loadComments().then(() => {
      // Deep link: only act on a known thread whose page is one of ours.
      const c = hashId ? threads().find((x) => x.id === hashId) : undefined;
      if (c && isKnownPage(c.page)) setTimeout(() => focusThread(c), 300);
    });
  }
  setInterval(() => {
    if (state.me && !document.hidden && !state.draft) loadComments(true);
  }, 45000);
}
