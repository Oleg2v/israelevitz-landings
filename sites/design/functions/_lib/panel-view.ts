// Server-rendered HTML for the leads panel (/leads/). Hebrew, RTL, no external assets.
import { escapeHtml as esc, fmtLocal, formatIlPhone, intlPhone, LANDINGS } from "./common";

export type Filters = { status: string; from: string; to: string; landing: string; channel: string };

export const STATUS_LABEL: Record<string, string> = { new: "חדש", talked: "דיברנו", closed: "נסגרה עסקה" };
export const STATUS_ORDER = ["new", "talked", "closed"] as const;
export const CHANNEL_LABEL: Record<string, string> = { form: "טופס", whatsapp: "וואטסאפ" };
export const DEVICE_LABEL: Record<string, string> = { mobile: "נייד", tablet: "טאבלט", desktop: "מחשב" };
export const NO_CAMPAIGN = "ללא קמפיין / אורגני";

type Attr = {
  landing: string;
  page: string | null;
  landing_page: string | null;
  referrer: string | null;
  utm_source: string | null;
  utm_medium: string | null;
  utm_campaign: string | null;
  utm_term: string | null;
  utm_content: string | null;
  gclid: string | null;
  device: string | null;
};
export type LeadRow = Attr & { id: string; created_at: string; channel: string; name: string; phone: string; status: string; note: string | null; updated_at: string | null };
export type ClickRow = Attr & { id: string; created_at: string; kind: string };
export type ListPage<T> = { rows: T[]; total: number; page: number; pages: number };
export type Stats = { total: number; new: number; talked: number; closed: number; week: number; month: number; clicks: number; clicksWeek: number; clicksMonth: number };
export type Dashboard = {
  user: string;
  filters: Filters;
  stats: Stats;
  campaigns: { campaign: string; leads: number; clicks: number }[];
  leads: ListPage<LeadRow> | null;
  clicks: ListPage<ClickRow> | null;
};

/** Query string for the current filters (+ extra params); empty values are left out. */
export function qs(f: Filters, extra: Record<string, string | number | undefined> = {}) {
  const sp = new URLSearchParams();
  for (const [k, v] of Object.entries({ ...f, ...extra })) {
    if (v === undefined || v === "" || ((k === "p" || k === "cp") && Number(v) <= 1)) continue;
    sp.set(k, String(v));
  }
  const s = sp.toString();
  return s ? `?${s}` : "";
}

const hasFilters = (f: Filters) => Object.values(f).some(Boolean);

// ---------------------------------------------------------------------------
// Shell

const CSS = `
:root{--bg:#f4f5f7;--surface:#fff;--ink:#1b2230;--muted:#5d6676;--line:#e2e5eb;--field:#cdd2db;--accent:#2457d6;
--new-bg:#e8efff;--new-ink:#1d4ed8;--new-line:#bdd0ff;--talked-bg:#fff3d6;--talked-ink:#8a5300;--talked-line:#efd08a;
--closed-bg:#e3f5ea;--closed-ink:#146c37;--closed-line:#a7dbbb;--wa:#147a3f;--wa-bg:#e5f5ec;--radius:12px;
font-family:"Heebo",system-ui,-apple-system,"Segoe UI",Roboto,Arial,"Noto Sans Hebrew",sans-serif;color-scheme:light}
*{box-sizing:border-box}
html{-webkit-text-size-adjust:100%}
body{margin:0;background:var(--bg);color:var(--ink);font-size:15px;line-height:1.5}
a{color:var(--accent);text-underline-offset:3px}
h1,h2{margin:0;line-height:1.25}
.wrap{max-width:1320px;margin:0 auto;padding:0 16px}
.ltr{direction:ltr;unicode-bidi:isolate}
.muted{color:var(--muted)}
.small{font-size:12.5px}
.bar{background:var(--surface);border-bottom:1px solid var(--line)}
.bar-in{display:flex;align-items:center;gap:12px;min-height:56px}
.brand{font-size:17px;font-weight:700;margin-inline-end:auto}
.who{color:var(--muted);font-size:14px}
.logout{display:inline-flex;align-items:center;min-height:44px;padding:0 4px;font-size:14px}
main.wrap{display:grid;gap:16px;padding-top:16px;padding-bottom:56px}
main.wrap>*,.duo>*{min-width:0}
.group-title{font-size:13px;font-weight:600;color:var(--muted);margin:0 0 8px}
.stats{display:grid;grid-template-columns:repeat(3,minmax(0,1fr));gap:8px}
@media(min-width:1040px){.stats.six{grid-template-columns:repeat(6,minmax(0,1fr))}}
.stat{background:var(--surface);border:1px solid var(--line);border-radius:var(--radius);padding:10px 12px;display:grid;gap:2px;min-width:0}
.stat .k{font-size:13px;color:var(--muted);display:flex;align-items:center;gap:6px;line-height:1.3}
.stat .v{font-size:24px;font-weight:700;font-variant-numeric:tabular-nums;line-height:1.2}
@media(min-width:640px){.stat{padding:12px 14px}.stat .v{font-size:26px}}
.dot{width:9px;height:9px;border-radius:50%;flex:none}
.dot-new{background:var(--new-ink)}.dot-talked{background:#d08a00}.dot-closed{background:var(--closed-ink)}.dot-wa{background:var(--wa)}
.duo{display:grid;gap:16px}
@media(min-width:1040px){.duo{grid-template-columns:minmax(0,1fr) minmax(0,2fr);align-items:start}}
.card{background:var(--surface);border:1px solid var(--line);border-radius:var(--radius);padding:16px}
.card-head{display:flex;flex-wrap:wrap;align-items:center;gap:6px 14px;margin-bottom:10px}
.card-head h2{font-size:17px}
.card-head .meta{color:var(--muted);font-size:14px}
.card-head .actions{margin-inline-start:auto;display:flex;gap:8px;flex-wrap:wrap}
.btn{display:inline-flex;align-items:center;justify-content:center;gap:6px;min-height:44px;padding:8px 16px;border-radius:10px;border:1px solid var(--field);background:var(--surface);color:var(--ink);font:inherit;font-weight:500;text-decoration:none;cursor:pointer;white-space:nowrap}
.btn:hover{border-color:#9aa3b2}
.btn.primary{background:var(--accent);border-color:var(--accent);color:#fff}
.btn svg{width:18px;height:18px}
:focus-visible{outline:3px solid #7aa2ff;outline-offset:2px}
.filters{display:grid;grid-template-columns:repeat(2,minmax(0,1fr));gap:12px;align-items:end}
.field{display:grid;gap:4px;min-width:0}
.field label{font-size:13px;color:var(--muted)}
.field select,.field input{display:block;width:100%;min-width:0;max-width:100%;min-height:44px;padding:8px 12px;border:1px solid var(--field);border-radius:10px;background-color:#fff;font:inherit;font-size:16px;line-height:1.4;color:inherit;-webkit-appearance:none;appearance:none}
.field select{padding-inline-end:40px;background-image:url("data:image/svg+xml,%3Csvg xmlns='http://www.w3.org/2000/svg' viewBox='0 0 24 24'%3E%3Cpath d='m6 9 6 6 6-6' fill='none' stroke='%231b2230' stroke-width='2' stroke-linecap='round' stroke-linejoin='round'/%3E%3C/svg%3E");background-repeat:no-repeat;background-size:16px 16px;background-position:left 14px center;cursor:pointer}
.field select::-ms-expand{display:none}
.field input[type=date]{text-align:right}
.field input[type=date]::-webkit-date-and-time-value{text-align:right;margin:0}
.field input[type=date]::-webkit-calendar-picker-indicator{margin-inline-start:8px;opacity:.7;cursor:pointer}
.filter-actions{grid-column:1/-1;display:flex;gap:8px;flex-wrap:wrap;align-items:center}
.filter-actions .exports{margin-inline-start:auto;display:flex;gap:8px;flex-wrap:wrap}
@media(max-width:959px){.filters .field:nth-of-type(5){grid-column:1/-1}}
@media(min-width:960px){.filters{grid-template-columns:repeat(5,minmax(0,1fr))}}
.jump{display:flex;gap:8px;flex-wrap:wrap}
.jump a{display:inline-flex;align-items:center;min-height:40px;padding:6px 14px;border-radius:999px;background:var(--surface);border:1px solid var(--line);color:var(--ink);text-decoration:none;font-weight:500}
.scroll{overflow-x:auto;-webkit-overflow-scrolling:touch}
table.data{width:100%;border-collapse:collapse;font-size:14px}
table.data th{text-align:start;font-weight:600;color:var(--muted);font-size:13px;padding:8px;border-bottom:1px solid var(--line);white-space:nowrap}
table.data td{padding:10px 8px;border-bottom:1px solid var(--line);vertical-align:top}
table.data tbody tr:last-child td{border-bottom:0}
table.data .num{text-align:end;font-variant-numeric:tabular-nums;width:1%;white-space:nowrap}
.nw{white-space:nowrap}
.c-name{font-weight:600}
.c-date{white-space:nowrap}
.c-note{min-width:180px}
.phone{display:flex;gap:6px;align-items:center;flex-wrap:nowrap}
.wa{display:inline-flex;align-items:center;gap:6px;min-height:40px;padding:6px 10px;border-radius:10px;background:var(--wa-bg);color:var(--wa);text-decoration:none;font-weight:600;white-space:nowrap}
.wa svg,.tel svg{width:16px;height:16px;flex:none}
.tel{display:inline-flex;align-items:center;justify-content:center;min-height:40px;min-width:40px;border-radius:10px;border:1px solid var(--line);color:var(--ink)}
.st{min-height:40px;min-width:96px;padding:6px 14px;border-radius:999px;border:1px solid;font:inherit;font-weight:600;cursor:pointer;white-space:nowrap;-webkit-tap-highlight-color:transparent}
.st-new{background:var(--new-bg);color:var(--new-ink);border-color:var(--new-line)}
.st-talked{background:var(--talked-bg);color:var(--talked-ink);border-color:var(--talked-line)}
.st-closed{background:var(--closed-bg);color:var(--closed-ink);border-color:var(--closed-line)}
.note{display:block;width:100%;min-height:40px;padding:8px 12px;border:1px solid var(--field);border-radius:10px;font:inherit;font-size:16px;-webkit-appearance:none;appearance:none;line-height:1.4;resize:vertical;background:#fff;color:inherit;transition:border-color .2s,box-shadow .2s}
.note.saving{border-color:#9aa3b2}
.note.saved{border-color:var(--closed-ink);box-shadow:0 0 0 3px var(--closed-bg)}
.note.err{border-color:#b3261e;box-shadow:0 0 0 3px #fde4e2}
.yes{color:var(--closed-ink);font-weight:700}
.empty{padding:28px 8px;text-align:center;color:var(--muted)}
.pager{display:flex;gap:8px;align-items:center;justify-content:center;flex-wrap:wrap;margin-top:12px}
.toast{position:fixed;left:16px;right:16px;bottom:16px;margin:0 auto;max-width:420px;background:#1b2230;color:#fff;padding:12px 16px;border-radius:10px;text-align:center;opacity:0;transform:translateY(8px);transition:opacity .2s,transform .2s;pointer-events:none;z-index:10}
.toast.show{opacity:1;transform:none}
.camp td:first-child{word-break:break-word}
@media(max-width:860px){
  table.cards thead{display:none}
  table.cards,table.cards tbody{display:block}
  table.cards tr{display:grid;grid-template-columns:repeat(6,minmax(0,1fr));gap:8px 10px;padding:14px 2px;border-bottom:1px solid var(--line)}
  table.cards tbody tr:last-child{border-bottom:0}
  table.cards td{display:block;grid-column:span 2;padding:0;border:0;min-width:0;overflow-wrap:anywhere;font-size:13.5px}
  table.cards td::before{content:attr(data-label);display:block;font-size:12px;color:var(--muted);margin-bottom:1px}
  table.cards td.full{grid-column:1/-1}
  table.cards td.half{grid-column:span 3}
  table.cards td.bare::before{display:none}
  table.cards .nw{white-space:normal}
  table.leads .c-name{order:1;grid-column:span 3;font-size:17px;align-self:center}
  table.leads .c-status{order:2;grid-column:span 3;justify-self:end;align-self:center}
  table.leads .c-phone{order:3}
  table.leads .c-date{order:4}
  table.leads .c-landing{order:5}
  table.leads .c-gclid{order:6}
  table.leads .c-src{order:7}
  table.leads .c-camp{order:8}
  table.leads .c-kw{order:9}
  table.leads .c-lp{order:10}
  table.leads .c-note{order:11;min-width:0}
  table.clicks .k-lp{grid-column:span 4}
}
.login{min-height:100vh;display:grid;place-items:center;padding:16px}
.login-card{width:100%;max-width:380px;display:grid;gap:14px;padding:24px}
.login-card h1{font-size:22px}
.alert{margin:0;padding:10px 12px;border-radius:10px;background:#fde4e2;color:#8c1d18;font-size:14px}
`;

function shell(title: string, body: string, nonce?: string, script?: string) {
  return `<!doctype html><html lang="he" dir="rtl"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1,viewport-fit=cover"><meta name="robots" content="noindex,nofollow"><meta name="referrer" content="same-origin"><title>${esc(title)}</title><style>${CSS}</style></head><body>${body}${
    script && nonce ? `<script nonce="${esc(nonce)}">${script}</script>` : ""
  }</body></html>`;
}

const ICON_WA = `<svg viewBox="0 0 24 24" aria-hidden="true"><path fill="currentColor" d="M12 2a10 10 0 0 0-8.6 15.1L2 22l5-1.3A10 10 0 1 0 12 2Zm0 18.2c-1.5 0-3-.4-4.2-1.2l-.3-.2-3 .8.8-2.9-.2-.3A8.2 8.2 0 1 1 12 20.2Zm4.5-6.1c-.2-.1-1.5-.7-1.7-.8-.2-.1-.4-.1-.6.1l-.8 1c-.1.2-.3.2-.5.1a6.7 6.7 0 0 1-3.3-2.9c-.2-.4.2-.4.7-1.3.1-.2 0-.3 0-.4l-.8-1.8c-.2-.5-.4-.4-.6-.4h-.5a1 1 0 0 0-.7.3 3 3 0 0 0-.9 2.2c0 1.3.9 2.5 1 2.7.1.2 1.8 2.8 4.4 3.9 1.6.7 2.3.8 3.1.6.5-.1 1.5-.6 1.7-1.2.2-.6.2-1.1.2-1.2-.1-.1-.3-.2-.5-.3Z"/></svg>`;
const ICON_TEL = `<svg viewBox="0 0 24 24" aria-hidden="true"><path fill="none" stroke="currentColor" stroke-width="1.8" stroke-linejoin="round" d="M6.6 3.5h2.6l1.4 4-2 1.3a12 12 0 0 0 6.6 6.6l1.3-2 4 1.4v2.6a2 2 0 0 1-2.2 2A17 17 0 0 1 4.6 5.7a2 2 0 0 1 2-2.2Z"/></svg>`;
const ICON_DL = `<svg viewBox="0 0 24 24" aria-hidden="true"><path fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round" d="M12 4v11m0 0-4-4m4 4 4-4M5 19h14"/></svg>`;

// ---------------------------------------------------------------------------
// Pages

export function renderLogin(error = "") {
  return shell(
    "כניסה | ניהול פניות",
    `<main class="login"><form class="card login-card" method="post" action="/leads/login">
<h1>ניהול פניות</h1>
<p class="muted" style="margin:0">הזינו סיסמה כדי להיכנס</p>
${error ? `<p class="alert" role="alert">${esc(error)}</p>` : ""}
<div class="field"><label for="pw">סיסמה</label><input id="pw" name="password" type="password" autocomplete="current-password" required autofocus dir="ltr"></div>
<button class="btn primary" type="submit">כניסה</button>
</form></main>`,
  );
}

export function renderMessage(title: string, text: string) {
  return shell(title, `<main class="login"><div class="card login-card"><h1>${esc(title)}</h1><p class="muted" style="margin:0">${esc(text)}</p></div></main>`);
}

/** Cross-site arrivals do not carry the SameSite=Strict cookie: reload once from this origin so it is sent. */
export function renderBounce(url: string) {
  return `<!doctype html><html lang="he" dir="rtl"><head><meta charset="utf-8"><meta name="robots" content="noindex,nofollow"><meta http-equiv="refresh" content="0;url=${esc(url)}"><title>ניהול פניות</title></head><body><p><a href="${esc(url)}">המשך</a></p></body></html>`;
}

const dash = `<span class="muted">—</span>`;
const txt = (v: string | null | undefined) => (v ? `<span class="ltr">${esc(v)}</span>` : dash);

function pathOf(lp: string | null) {
  if (!lp) return "";
  try {
    return new URL(lp, "https://x.invalid").pathname;
  } catch {
    return lp;
  }
}

function sourceCell(r: Attr) {
  if (r.utm_source || r.utm_medium) return `<span class="ltr">${esc([r.utm_source || "?", r.utm_medium].filter(Boolean).join(" / "))}</span>`;
  if (r.referrer) {
    let host = r.referrer;
    try {
      host = new URL(r.referrer).hostname;
    } catch {}
    return `<span class="muted">הפניה: </span><span class="ltr">${esc(host)}</span>`;
  }
  return `<span class="muted">ישיר</span>`;
}

const gclidCell = (g: string | null) => (g ? `<span class="yes" title="${esc(g)}" aria-label="יש gclid">✓</span>` : `<span class="muted" aria-label="אין gclid">—</span>`);

function lpCell(r: Attr) {
  const p = pathOf(r.landing_page);
  return p ? `<span class="ltr" title="${esc(r.landing_page)}">${esc(p)}</span>` : dash;
}

function statusButton(r: LeadRow) {
  const s = STATUS_LABEL[r.status] ? r.status : "new";
  const next = STATUS_ORDER[(STATUS_ORDER.indexOf(s as (typeof STATUS_ORDER)[number]) + 1) % STATUS_ORDER.length];
  return `<button type="button" class="st st-${s}" data-id="${esc(r.id)}" data-status="${s}" aria-label="סטטוס: ${STATUS_LABEL[s]}. הקשה תשנה ל${STATUS_LABEL[next]}">${STATUS_LABEL[s]}</button>`;
}

function leadRow(r: LeadRow) {
  const intl = intlPhone(r.phone);
  const shown = formatIlPhone(r.phone);
  return `<tr data-status="${esc(r.status)}">
<td class="c-date" data-label="תאריך"><span class="ltr">${esc(fmtLocal(r.created_at))}</span>${r.device ? `<div class="muted small">${esc(DEVICE_LABEL[r.device] || r.device)}</div>` : ""}</td>
<td class="c-name bare" data-label="שם">${esc(r.name)}</td>
<td class="c-phone full" data-label="טלפון"><div class="phone"><a class="wa" href="https://wa.me/${esc(intl)}" target="_blank" rel="noopener noreferrer" aria-label="וואטסאפ ל-${esc(shown)}">${ICON_WA}<span class="ltr">${esc(shown)}</span></a><a class="tel" href="tel:+${esc(intl)}" aria-label="חיוג ל-${esc(shown)}">${ICON_TEL}</a></div></td>
<td class="c-src" data-label="מקור">${sourceCell(r)}</td>
<td class="c-camp" data-label="קמפיין">${txt(r.utm_campaign)}</td>
<td class="c-kw" data-label="מילת מפתח">${txt(r.utm_term)}</td>
<td class="c-gclid" data-label="gclid">${gclidCell(r.gclid)}</td>
<td class="c-lp full" data-label="עמוד כניסה">${lpCell(r)}</td>
<td class="c-landing nw" data-label="דף נחיתה">${esc(LANDINGS[r.landing] || r.landing)}${r.channel !== "form" ? `<div class="muted small">${esc(CHANNEL_LABEL[r.channel] || r.channel)}</div>` : ""}</td>
<td class="c-status bare" data-label="סטטוס">${statusButton(r)}</td>
<td class="c-note full" data-label="הערה"><textarea class="note" rows="1" maxlength="1000" data-id="${esc(r.id)}" data-saved="${esc(r.note || "")}" aria-label="הערה ל${esc(r.name)}" placeholder="הוסיפו הערה…">${esc(r.note || "")}</textarea></td>
</tr>`;
}

function clickRow(r: ClickRow) {
  return `<tr>
<td class="c-date" data-label="תאריך"><span class="ltr">${esc(fmtLocal(r.created_at))}</span>${r.device ? `<div class="muted small">${esc(DEVICE_LABEL[r.device] || r.device)}</div>` : ""}</td>
<td class="nw" data-label="מקור">${sourceCell(r)}</td>
<td data-label="קמפיין">${txt(r.utm_campaign)}</td>
<td data-label="מילת מפתח">${txt(r.utm_term)}</td>
<td data-label="gclid">${gclidCell(r.gclid)}</td>
<td data-label="עמוד">${txt(r.page)}</td>
<td class="k-lp" data-label="עמוד כניסה">${lpCell(r)}</td>
<td class="nw" data-label="דף נחיתה">${esc(LANDINGS[r.landing] || r.landing)}</td>
</tr>`;
}

function pager(f: Filters, list: ListPage<unknown>, param: "p" | "cp", other: Record<string, number>, anchor: string) {
  if (list.pages <= 1) return "";
  const link = (n: number, label: string) => `<a class="btn" href="${esc(qs(f, { ...other, [param]: n }) || "?")}#${anchor}">${label}</a>`;
  return `<nav class="pager" aria-label="עמודים">${list.page > 1 ? link(list.page - 1, "הקודם") : ""}<span class="muted">עמוד ${list.page} מתוך ${list.pages}</span>${
    list.page < list.pages ? link(list.page + 1, "הבא") : ""
  }</nav>`;
}

function rangeText(list: ListPage<unknown>, size: number) {
  if (!list.total) return "0";
  const a = (list.page - 1) * size + 1;
  const b = Math.min(list.total, list.page * size);
  return list.total <= size ? String(list.total) : `${a}–${b} מתוך ${list.total}`;
}

const stat = (label: string, value: number, key: string, dot = "") =>
  `<div class="stat"><span class="k">${dot ? `<span class="dot dot-${dot}" aria-hidden="true"></span>` : ""}${esc(label)}</span><span class="v" data-stat="${key}">${value}</span></div>`;

const opt = (value: string, label: string, current: string) => `<option value="${esc(value)}"${value === current ? " selected" : ""}>${esc(label)}</option>`;

export function renderDashboard(d: Dashboard, nonce: string, pageSize: number) {
  const f = d.filters;
  const s = d.stats;
  const ranged = f.from || f.to;
  const pages = { p: d.leads?.page ?? 1, cp: d.clicks?.page ?? 1 };

  const statsHtml = `<section aria-labelledby="t-leads">
<h2 class="group-title" id="t-leads">פניות${ranged ? " (סה״כ וסטטוסים בטווח שנבחר)" : ""}</h2>
<div class="stats six">
${stat("סה״כ פניות", s.total, "total")}
${stat(STATUS_LABEL.new, s.new, "new", "new")}
${stat(STATUS_LABEL.talked, s.talked, "talked", "talked")}
${stat(STATUS_LABEL.closed, s.closed, "closed", "closed")}
${stat("השבוע", s.week, "week")}
${stat("החודש", s.month, "month")}
</div></section>
<div class="duo"><section aria-labelledby="t-wa">
<h2 class="group-title" id="t-wa">קליקים לוואטסאפ${ranged ? " (בטווח שנבחר)" : ""}</h2>
<div class="stats">
${stat("סה״כ קליקים", s.clicks, "clicks", "wa")}
${stat("השבוע", s.clicksWeek, "clicks-week")}
${stat("החודש", s.clicksMonth, "clicks-month")}
</div></section>`;

  const campHtml = `<section class="card camp" aria-labelledby="t-camp">
<div class="card-head"><h2 id="t-camp">לפי קמפיין</h2><span class="meta">${ranged ? "בטווח התאריכים שנבחר" : "כל הזמן"}</span></div>
${
  d.campaigns.length
    ? `<div class="scroll"><table class="data"><thead><tr><th scope="col">קמפיין</th><th scope="col" class="num">פניות</th><th scope="col" class="num">קליקים לוואטסאפ</th></tr></thead><tbody>${d.campaigns
        .map(
          (c) =>
            `<tr><td>${c.campaign ? `<span class="ltr">${esc(c.campaign)}</span>` : `<span class="muted">${NO_CAMPAIGN}</span>`}</td><td class="num">${c.leads}</td><td class="num">${c.clicks}</td></tr>`,
        )
        .join("")}</tbody></table></div>`
    : `<p class="empty">אין עדיין נתונים</p>`
}
</section>`;

  const exportQs = qs(f);
  const filtersHtml = `<form class="card filters" id="filters" method="get" action="/leads/" aria-label="סינון">
<div class="field"><label for="f-status">סטטוס</label><select id="f-status" name="status">${opt("", "הכל", f.status)}${STATUS_ORDER.map((k) => opt(k, STATUS_LABEL[k], f.status)).join("")}</select></div>
<div class="field"><label for="f-from">מתאריך</label><input id="f-from" name="from" type="date" value="${esc(f.from)}"></div>
<div class="field"><label for="f-to">עד תאריך</label><input id="f-to" name="to" type="date" value="${esc(f.to)}"></div>
<div class="field"><label for="f-landing">דף נחיתה</label><select id="f-landing" name="landing">${opt("", "הכל", f.landing)}${Object.entries(LANDINGS)
    .map(([k, v]) => opt(k, v, f.landing))
    .join("")}</select></div>
<div class="field"><label for="f-channel">ערוץ</label><select id="f-channel" name="channel">${opt("", "הכל", f.channel)}${opt("form", "טופס", f.channel)}${opt("whatsapp", "וואטסאפ", f.channel)}</select></div>
<div class="filter-actions"><button class="btn primary" type="submit">סינון</button>${hasFilters(f) ? `<a class="btn" href="/leads/">ניקוי</a>` : ""}
<span class="exports"><a class="btn" href="/leads/export.csv${esc(exportQs)}">${ICON_DL}ייצוא פניות (CSV)</a><a class="btn" href="/leads/clicks.csv${esc(exportQs)}">${ICON_DL}ייצוא קליקים (CSV)</a></span></div>
</form>`;

  const jump =
    d.leads && d.clicks
      ? `<nav class="jump" aria-label="מעבר מהיר"><a href="#leads">פניות (${d.leads.total})</a><a href="#clicks">קליקים לוואטסאפ (${d.clicks.total})</a></nav>`
      : "";

  const leadsHtml = d.leads
    ? `<section class="card" id="leads" aria-labelledby="t-list">
<div class="card-head"><h2 id="t-list">פניות</h2><span class="meta">${rangeText(d.leads, pageSize)}</span></div>
${
  d.leads.rows.length
    ? `<div class="scroll"><table class="data cards leads"><thead><tr><th scope="col">תאריך</th><th scope="col">שם</th><th scope="col">טלפון</th><th scope="col">מקור</th><th scope="col">קמפיין</th><th scope="col">מילת מפתח</th><th scope="col">gclid</th><th scope="col">עמוד כניסה</th><th scope="col">דף נחיתה</th><th scope="col">סטטוס</th><th scope="col">הערה</th></tr></thead><tbody>${d.leads.rows
        .map(leadRow)
        .join("")}</tbody></table></div>${pager(f, d.leads, "p", { cp: pages.cp }, "leads")}`
    : `<p class="empty">אין פניות להצגה</p>`
}
</section>`
    : "";

  const clicksHtml = d.clicks
    ? `<section class="card" id="clicks" aria-labelledby="t-clicks">
<div class="card-head"><h2 id="t-clicks">קליקים לוואטסאפ</h2><span class="meta">${rangeText(d.clicks, pageSize)}</span></div>
${
  d.clicks.rows.length
    ? `<div class="scroll"><table class="data cards clicks"><thead><tr><th scope="col">תאריך</th><th scope="col">מקור</th><th scope="col">קמפיין</th><th scope="col">מילת מפתח</th><th scope="col">gclid</th><th scope="col">עמוד</th><th scope="col">עמוד כניסה</th><th scope="col">דף נחיתה</th></tr></thead><tbody>${d.clicks.rows
        .map(clickRow)
        .join("")}</tbody></table></div>${pager(f, d.clicks, "cp", { p: pages.p }, "clicks")}`
    : `<p class="empty">אין קליקים להצגה</p>`
}
</section>`
    : "";

  const body = `<header class="bar"><div class="wrap bar-in"><span class="brand">ניהול פניות</span><span class="who">מחובר/ת: <b>${esc(d.user)}</b></span><a class="logout" href="/leads/logout">יציאה</a></div></header>
<main class="wrap">
${statsHtml}
${campHtml}
</div>
${filtersHtml}
${jump}
${leadsHtml}
${clicksHtml}
</main>
<div class="toast" id="toast" role="status" aria-live="polite"></div>`;

  return shell("ניהול פניות", body, nonce, CLIENT_JS);
}

// ---------------------------------------------------------------------------
// Client script (inline, CSP nonce). Plain ES2017, no dependencies.

const CLIENT_JS = `(function () {
  var ORDER = ["new", "talked", "closed"];
  var LABEL = { new: "חדש", talked: "דיברנו", closed: "נסגרה עסקה" };
  var toastEl = document.getElementById("toast");
  var toastTimer;
  function toast(msg) {
    toastEl.textContent = msg;
    toastEl.classList.add("show");
    clearTimeout(toastTimer);
    toastTimer = setTimeout(function () { toastEl.classList.remove("show"); }, 2800);
  }
  function post(url, data) {
    return fetch(url, {
      method: "POST",
      credentials: "same-origin",
      keepalive: true,
      headers: { "content-type": "application/json" },
      body: JSON.stringify(data)
    }).then(function (r) {
      if (r.status === 401) {
        toast("פג תוקף החיבור. מתחברים מחדש…");
        setTimeout(function () { location.reload(); }, 1400);
        throw new Error("auth");
      }
      if (!r.ok) throw new Error("http " + r.status);
      return r.json();
    });
  }
  function nextOf(s) { return ORDER[(ORDER.indexOf(s) + 1) % ORDER.length]; }
  function paint(btn, s) {
    btn.dataset.status = s;
    btn.className = "st st-" + s;
    btn.textContent = LABEL[s];
    btn.setAttribute("aria-label", "סטטוס: " + LABEL[s] + ". הקשה תשנה ל" + LABEL[nextOf(s)]);
    var row = btn.closest("tr");
    if (row) row.dataset.status = s;
  }
  function bump(s, d) {
    var el = document.querySelector('[data-stat="' + s + '"]');
    if (el) el.textContent = String(Math.max(0, (parseInt(el.textContent, 10) || 0) + d));
  }
  var queue = {};
  document.addEventListener("click", function (e) {
    var btn = e.target.closest && e.target.closest("button.st[data-id]");
    if (!btn) return;
    var id = btn.dataset.id, prev = btn.dataset.status, next = nextOf(prev);
    paint(btn, next);
    bump(prev, -1);
    bump(next, 1);
    queue[id] = (queue[id] || Promise.resolve()).then(function () {
      return post("/leads/api/status", { id: id, status: next }).catch(function (err) {
        if (btn.dataset.status === next) {
          paint(btn, prev);
          bump(next, -1);
          bump(prev, 1);
        }
        if (err.message !== "auth") toast("שמירת הסטטוס נכשלה. נסו שוב.");
      });
    });
  });

  function grow(t) {
    t.style.height = "auto";
    t.style.height = Math.min(t.scrollHeight + 2, 260) + "px";
  }
  var notes = document.querySelectorAll("textarea.note");
  for (var i = 0; i < notes.length; i++) if (notes[i].value) grow(notes[i]);
  document.addEventListener("input", function (e) {
    var t = e.target;
    if (!t.matches || !t.matches("textarea.note")) return;
    grow(t);
    t.classList.remove("saved", "err");
  });
  function saveNote(t) {
    var v = t.value.trim();
    if (v === (t.dataset.saved || "") || t.dataset.busy) return;
    t.dataset.busy = "1";
    t.classList.add("saving");
    post("/leads/api/note", { id: t.dataset.id, note: v }).then(function (res) {
      t.dataset.saved = res.note || "";
      t.classList.remove("saving", "err");
      t.classList.add("saved");
      setTimeout(function () { t.classList.remove("saved"); }, 1600);
    }).catch(function (err) {
      t.classList.remove("saving");
      t.classList.add("err");
      if (err.message !== "auth") toast("שמירת ההערה נכשלה. נסו שוב.");
    }).then(function () {
      delete t.dataset.busy;
      if (t !== document.activeElement && t.value.trim() !== (t.dataset.saved || "")) saveNote(t);
    });
  }
  document.addEventListener("focusout", function (e) {
    if (e.target.matches && e.target.matches("textarea.note")) saveNote(e.target);
  });
  addEventListener("pagehide", function () {
    var n = document.querySelectorAll("textarea.note");
    for (var i = 0; i < n.length; i++) saveNote(n[i]);
  });

  var form = document.getElementById("filters");
  if (form) {
    form.addEventListener("change", function (e) {
      if (e.target.tagName === "SELECT") form.requestSubmit ? form.requestSubmit() : form.submit();
    });
    form.addEventListener("submit", function () {
      for (var i = 0; i < form.elements.length; i++) {
        var el = form.elements[i];
        if ((el.tagName === "SELECT" || el.tagName === "INPUT") && !el.value) el.disabled = true;
      }
    });
    addEventListener("pageshow", function () {
      for (var i = 0; i < form.elements.length; i++) form.elements[i].disabled = false;
    });
  }
})();`;
