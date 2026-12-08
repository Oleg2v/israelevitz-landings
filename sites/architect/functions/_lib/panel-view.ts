// Server-rendered HTML for the leads panel (/leads/). Hebrew, RTL, no external assets.
import { escapeHtml as esc, fmtLocal, formatIlPhone, intlPhone, LANDINGS } from "./common";
import { KORANGA_LOGO } from "./brand";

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

// The leads table has 11 columns: below this width it is shown as cards (it cannot fit without
// horizontal scrolling). The clicks table has 8 columns and fits from 861px.
const LEADS_TABLE_MIN = 1360;
const CLICKS_TABLE_MIN = 861;

/** Card layout for a data table on narrow screens; `t` is the table's own class. */
const cardsCss = (t: string) => `
  table.cards.${t} thead{display:none}
  table.cards.${t}{display:block}
  table.cards.${t} tbody{display:grid;gap:10px}
  table.cards.${t} tr{display:grid;grid-template-columns:repeat(6,minmax(0,1fr));gap:10px 10px;padding:14px;border:1px solid var(--line);border-radius:14px;background:linear-gradient(180deg,rgba(255,255,255,.035),rgba(255,255,255,.015))}
  table.cards.${t} tr[data-status=new]{border-color:rgba(251,133,0,.28)}
  table.cards.${t} td{display:block;grid-column:span 2;padding:0;border:0;min-width:0;overflow-wrap:break-word;font-size:13.5px}
  table.cards.${t} td::before{content:attr(data-label);display:block;font-size:12px;color:var(--faint);margin-bottom:2px}
  table.cards.${t} td.full{grid-column:1/-1}
  table.cards.${t} td.bare::before{display:none}
  table.cards.${t} .nw{white-space:normal}
  table.cards.${t} .c-date{order:1;grid-column:span 3}
  table.cards.${t} .c-landing{order:2}
  table.cards.${t} .c-gclid{order:3;grid-column:span 1}
  table.cards.${t} .c-src{order:4}
  table.cards.${t} .c-camp{order:5;grid-column:span 4}
  table.cards.${t} .c-kw{order:6;grid-column:span 4}
  table.cards.${t} .c-lp{order:8}
  /* wider cards: 12 columns, so each card is two compact rows of details */
  @media(min-width:760px){
    table.cards.${t} tr{grid-template-columns:repeat(12,minmax(0,1fr))}
    table.cards.${t} td{grid-column:span 3}
    table.cards.${t} .c-gclid,table.cards.${t} .c-lp,table.cards.${t} .k-page{grid-column:span 2}
    table.cards.${t} .c-kw{grid-column:span 3}
    table.cards.${t} .c-camp{grid-column:span 4}
  }`;

const CSS = `
@font-face{font-family:"Rubik Panel";font-style:normal;font-weight:300 900;font-display:swap;src:url(/panel/rubik-hebrew.woff2) format("woff2");unicode-range:U+0307-0308,U+0590-05FF,U+200C-2010,U+20AA,U+25CC,U+FB1D-FB4F}
@font-face{font-family:"Rubik Panel";font-style:normal;font-weight:300 900;font-display:swap;src:url(/panel/rubik-latin.woff2) format("woff2");unicode-range:U+0000-00FF,U+0131,U+0152-0153,U+02BB-02BC,U+02C6,U+02DA,U+02DC,U+0304,U+0308,U+0329,U+2000-206F,U+20AC,U+2122,U+2191,U+2193,U+2212,U+2215,U+FEFF,U+FFFD}
html{touch-action:manipulation}
:root{--bg:#0b0b0b;--surface:#151515;--raise:#1b1b1b;--ink:#f5f5f5;--muted:#a3a3a3;--faint:#767676;--line:rgba(255,255,255,.08);--line-2:rgba(255,255,255,.14);
--field:rgba(255,255,255,.16);--field-bg:#0f0f0f;--brand:#fb8500;--brand-2:#ffb35c;--accent:var(--brand);
--new-bg:rgba(251,133,0,.13);--new-ink:#ffb35c;--new-line:rgba(251,133,0,.42);--new-dot:#fb8500;
--talked-bg:rgba(96,165,250,.12);--talked-ink:#9cc8ff;--talked-line:rgba(96,165,250,.4);--talked-dot:#60a5fa;
--closed-bg:rgba(60,207,142,.12);--closed-ink:#7be3b4;--closed-line:rgba(60,207,142,.4);--closed-dot:#3ccf8e;
--wa:#5fe08f;--wa-bg:rgba(37,211,102,.1);--wa-line:rgba(37,211,102,.3);--danger:#ff8a80;--danger-bg:rgba(255,90,80,.12);
--radius:16px;--ctl:44px;
font-family:"Rubik Panel",system-ui,-apple-system,"Segoe UI",Roboto,Arial,"Noto Sans Hebrew",sans-serif;color-scheme:dark}
*{box-sizing:border-box}
html{-webkit-text-size-adjust:100%;background:var(--bg)}
body{margin:0;min-height:100vh;background:var(--bg);color:var(--ink);font-size:15px;line-height:1.5;position:relative;overflow-x:hidden;-webkit-font-smoothing:antialiased}
/* brand backdrop: a warm glow and the pixel grid of the logo mark, fading out under the header */
body::before{content:"";position:absolute;inset:0 0 auto 0;height:560px;pointer-events:none;
background:radial-gradient(900px 420px at 88% -140px,rgba(251,133,0,.16),transparent 70%),radial-gradient(700px 360px at 0 -200px,rgba(251,133,0,.07),transparent 70%)}
body::after{content:"";position:absolute;inset:0 0 auto 0;height:380px;pointer-events:none;
background-image:linear-gradient(rgba(255,255,255,.035) 1px,transparent 1px),linear-gradient(90deg,rgba(255,255,255,.035) 1px,transparent 1px);background-size:24px 24px;
-webkit-mask-image:linear-gradient(to bottom,#000,transparent);mask-image:linear-gradient(to bottom,#000,transparent)}
body>*{position:relative;z-index:1}
a{color:var(--brand-2);text-underline-offset:3px}
h1,h2{margin:0;line-height:1.25;font-weight:600}
::selection{background:rgba(251,133,0,.35);color:#fff}
/* viewport-fit=cover: keep content and the toast out of the notch and home-indicator areas (insets are physical) */
.wrap{max-width:1320px;margin:0 auto;padding:0 max(16px,env(safe-area-inset-right)) 0 max(16px,env(safe-area-inset-left))}
.ltr{direction:ltr;unicode-bidi:isolate}
.muted{color:var(--muted)}
.small{font-size:12.5px}
.klogo{display:block;height:30px;width:auto;color:#fff;flex:none}
.kmark{display:block;width:16px;height:16px;flex:none}
.bar{position:sticky;top:0;z-index:5;background:rgba(11,11,11,.74);-webkit-backdrop-filter:blur(14px) saturate(140%);backdrop-filter:blur(14px) saturate(140%);border-bottom:1px solid var(--line);padding-top:env(safe-area-inset-top)}
.bar-in{display:flex;align-items:center;gap:12px;min-height:64px}
.brand{display:flex;align-items:center;gap:14px;margin-inline-end:auto;min-width:0;flex:none}
.brand .sep{width:1px;height:28px;background:var(--line-2);flex:none}
.brand-t{display:grid;line-height:1.2;white-space:nowrap}
.brand-t b{font-size:16px;font-weight:600}
.brand-t small{font-size:12px;color:var(--muted)}
.who{color:var(--muted);font-size:14px;min-width:0;display:flex;align-items:center;gap:10px;white-space:nowrap}
.who-t{display:flex;gap:.3em;min-width:0}
/* a long user name is cut at its own end (it may be LTR), the label stays whole */
.who b{min-width:0;overflow:hidden;text-overflow:ellipsis;color:var(--ink);font-weight:500}
.av{display:grid;place-items:center;width:32px;height:32px;border-radius:50%;flex:none;background:linear-gradient(180deg,#ff9a1f,#fb8500);color:#111;font-weight:700;font-size:14px;text-transform:uppercase}
@media(max-width:559px){.who-t{display:none}.brand-t small{display:none}.brand{gap:10px}}
@media(max-width:359px){.brand .sep,.brand-t{display:none}}
.logout{display:inline-flex;align-items:center;justify-content:center;gap:6px;min-height:var(--ctl);min-width:var(--ctl);padding:0 12px;border-radius:12px;font-size:14px;flex:none;color:var(--muted);text-decoration:none;border:1px solid var(--line-2);background:rgba(255,255,255,.03)}
.logout svg{width:18px;height:18px}
main.wrap{display:grid;gap:20px;padding-top:24px;padding-bottom:32px}
main.wrap>*,.duo>*{min-width:0}
[id]{scroll-margin-top:84px}
.hello{display:flex;flex-wrap:wrap;align-items:flex-end;gap:6px 16px;padding-bottom:2px}
.hello h1{font-size:clamp(24px,4.2vw,34px);font-weight:600;letter-spacing:-.01em}
.hello h1 em{font-style:normal;background:linear-gradient(180deg,#ffb35c,#fb8500);-webkit-background-clip:text;background-clip:text;color:transparent}
.hello p{margin:0;color:var(--muted);font-size:14px}
.live{display:inline-flex;align-items:center;gap:8px;margin-inline-start:auto;font-size:13px;color:var(--muted);padding:6px 12px;border-radius:999px;border:1px solid var(--line);background:rgba(255,255,255,.03)}
.live i{width:8px;height:8px;border-radius:50%;background:var(--closed-dot);box-shadow:0 0 0 0 rgba(60,207,142,.6);animation:pulse 2.4s infinite}
@keyframes pulse{0%{box-shadow:0 0 0 0 rgba(60,207,142,.55)}70%,100%{box-shadow:0 0 0 8px rgba(60,207,142,0)}}
.group-title{display:flex;align-items:center;gap:8px;font-size:13px;line-height:1.25;font-weight:500;color:var(--muted);margin:0 0 10px;letter-spacing:.01em}
.group-title::before{content:"";width:8px;height:8px;background:var(--brand);flex:none}
.stats{display:grid;grid-template-columns:repeat(3,minmax(0,1fr));gap:10px}
/* six lead stats: 2 per row on phones keeps the status trio together (total+new, talked+closed, week+month) */
.stats.six{grid-template-columns:repeat(2,minmax(0,1fr))}
@media(min-width:760px){.stats.six{grid-template-columns:repeat(6,minmax(0,1fr))}}
/* label at the top, value at the bottom: values stay level when a label wraps on a narrow card */
.stat{position:relative;overflow:hidden;background:linear-gradient(180deg,#191919,#131313);border:1px solid var(--line);border-radius:var(--radius);padding:12px 14px;display:grid;gap:6px;align-content:space-between;min-width:0;box-shadow:inset 0 1px 0 rgba(255,255,255,.04)}
.stat .k{font-size:13px;color:var(--muted);display:flex;align-items:center;gap:7px;line-height:1.3}
.stat .v{font-size:28px;font-weight:600;font-variant-numeric:tabular-nums;line-height:1.1;letter-spacing:-.02em}
.stat.hot{background:radial-gradient(140% 120% at 100% 0,rgba(251,133,0,.28),transparent 60%),linear-gradient(180deg,#1a1510,#131313);border-color:rgba(251,133,0,.38)}
.stat.hot .k{color:#e8c9a6}
.stat.hot-wa{background:radial-gradient(140% 120% at 100% 0,rgba(37,211,102,.2),transparent 60%),linear-gradient(180deg,#121a15,#131313);border-color:rgba(37,211,102,.3)}
.stat.hot-wa .k{color:#b5dcc3}
@media(min-width:640px){.stat{padding:16px 18px}.stat .v{font-size:34px}}
.dot{width:9px;height:9px;border-radius:50%;flex:none}
.dot-new{background:var(--new-dot)}.dot-talked{background:var(--talked-dot)}.dot-closed{background:var(--closed-dot)}.dot-wa{background:#25d366}
.duo{display:grid;gap:20px}
/* the campaign card starts level with the WhatsApp stat cards, below their group title */
@media(min-width:1040px){.duo{grid-template-columns:minmax(0,1fr) minmax(0,2fr);align-items:start}.duo>.camp{margin-top:calc(13px * 1.25 + 10px)}}
.card{background:rgba(20,20,20,.9);border:1px solid var(--line);border-radius:var(--radius);padding:16px;box-shadow:inset 0 1px 0 rgba(255,255,255,.04),0 24px 48px -28px rgba(0,0,0,.9)}
@media(min-width:640px){.card{padding:20px 22px}}
.card-head{display:flex;flex-wrap:wrap;align-items:center;gap:6px 12px;margin-bottom:12px}
.card-head h2{font-size:18px}
.card-head .meta{color:var(--muted);font-size:13px;padding:3px 10px;border-radius:999px;background:rgba(255,255,255,.05);border:1px solid var(--line);font-variant-numeric:tabular-nums}
.card-head .actions{margin-inline-start:auto;display:flex;gap:8px;flex-wrap:wrap}
.btn{display:inline-flex;align-items:center;justify-content:center;gap:7px;min-height:var(--ctl);padding:8px 16px;border-radius:12px;border:1px solid var(--line-2);background:rgba(255,255,255,.04);color:var(--ink);font:inherit;font-weight:500;text-decoration:none;cursor:pointer;white-space:nowrap;transition:background-color .2s,border-color .2s,filter .2s}
.btn.primary{background:linear-gradient(180deg,#ff9a1f,#fb8500);border-color:transparent;color:#111;font-weight:600;box-shadow:0 10px 28px -12px rgba(251,133,0,.75)}
.btn svg{width:18px;height:18px;flex:none}
:focus-visible{outline:2px solid var(--brand-2);outline-offset:2px}
.filters{display:grid;grid-template-columns:repeat(2,minmax(0,1fr));gap:12px;align-items:end}
/* one field per row on small phones: two columns leave too little room for a date or a long option */
@media(max-width:419px){.filters{grid-template-columns:minmax(0,1fr)}}
.field{display:grid;gap:6px;min-width:0}
.field label{font-size:13px;color:var(--muted)}
.field select,.field input{display:block;width:100%;min-width:0;max-width:100%;min-height:var(--ctl);padding:8px 12px;border:1px solid var(--field);border-radius:12px;background-color:var(--field-bg);font:inherit;font-size:16px;line-height:1.4;color:inherit;-webkit-appearance:none;appearance:none;transition:border-color .2s,box-shadow .2s}
.field select:focus,.field input:focus{border-color:var(--brand);box-shadow:0 0 0 3px rgba(251,133,0,.22);outline:none}
.field select option{background:#161616;color:var(--ink)}
/* LTR values (password) still line up with the right-aligned labels */
.field input[dir=ltr]{text-align:right}
.field input:-webkit-autofill{-webkit-box-shadow:0 0 0 100px var(--field-bg) inset;-webkit-text-fill-color:var(--ink);caret-color:var(--ink)}
.field input[aria-invalid=true]{border-color:var(--danger);box-shadow:0 0 0 3px var(--danger-bg)}
/* selects and dates share one anatomy: own icon at the inline end (left in RTL), 40px reserved for it */
.field select,.field input[type=date]{padding-inline-end:40px;background-repeat:no-repeat;background-size:16px 16px;background-position:left 14px center;cursor:pointer}
.field select{background-image:url("data:image/svg+xml,%3Csvg xmlns='http://www.w3.org/2000/svg' viewBox='0 0 24 24'%3E%3Cpath d='m6 9 6 6 6-6' fill='none' stroke='%23ffb35c' stroke-width='2' stroke-linecap='round' stroke-linejoin='round'/%3E%3C/svg%3E")}
.field select::-ms-expand{display:none}
.field input[type=date]{position:relative;text-align:right;background-image:url("data:image/svg+xml,%3Csvg xmlns='http://www.w3.org/2000/svg' viewBox='0 0 24 24'%3E%3Cg fill='none' stroke='%23ffb35c' stroke-width='2' stroke-linecap='round' stroke-linejoin='round'%3E%3Crect x='3.5' y='5' width='17' height='15.5' rx='2.5'/%3E%3Cpath d='M3.5 10h17M8 3v4M16 3v4'/%3E%3C/g%3E%3C/svg%3E")}
.field input[type=date]::-webkit-date-and-time-value{text-align:right;margin:0;min-height:1.4em}
/* Chromium's own picker button becomes an invisible hit area over the drawn icon (iOS has none and opens on tap) */
.field input[type=date]::-webkit-calendar-picker-indicator{position:absolute;inset-inline-end:0;top:0;width:44px;height:100%;margin:0;padding:0;opacity:0;cursor:pointer}
.filter-actions{grid-column:1/-1;display:flex;gap:8px;flex-wrap:wrap;align-items:center}
.filter-actions .exports{margin-inline-start:auto;display:flex;gap:8px;flex-wrap:wrap}
/* phones: equal-width rows (submit [+ clear], then the exports) instead of a ragged stack */
@media(max-width:639px){
  .filter-actions>.btn{flex:1 1 0}
  .filter-actions .exports{flex:1 1 100%;margin:0;display:grid;grid-template-columns:repeat(auto-fit,minmax(190px,1fr))}
}
@media(max-width:959px){.filters .field:nth-of-type(5){grid-column:1/-1}}
@media(min-width:960px){.filters{grid-template-columns:repeat(5,minmax(0,1fr))}}
.jump{display:flex;gap:8px;flex-wrap:wrap}
.jump a{display:inline-flex;align-items:center;gap:8px;min-height:var(--ctl);padding:6px 16px;border-radius:999px;background:rgba(255,255,255,.04);border:1px solid var(--line-2);color:var(--ink);text-decoration:none;font-weight:500;transition:border-color .2s,background-color .2s}
.jump b{font-weight:600;color:var(--brand-2);font-variant-numeric:tabular-nums}
/* the 6px padding (cancelled by the margin) keeps focus rings and note halos inside the scroll clip */
.scroll{overflow-x:auto;-webkit-overflow-scrolling:touch;padding:6px;margin:-6px;scrollbar-color:#333 transparent}
table.data{width:100%;border-collapse:collapse;font-size:14px}
table.data th{text-align:start;vertical-align:bottom;font-weight:500;color:var(--faint);font-size:12.5px;letter-spacing:.02em;padding:8px;border-bottom:1px solid var(--line-2);white-space:nowrap}
/* the entry-page column holds short paths: its header may take two lines when the table is tight */
table.leads th.c-lp{white-space:normal}
table.data td{padding:12px 8px;border-bottom:1px solid var(--line);vertical-align:top}
/* outer columns flush with the card title */
table.data th:first-child,table.data td:first-child{padding-inline-start:0}
table.data th:last-child,table.data td:last-child{padding-inline-end:0}
table.data tbody tr:last-child td{border-bottom:0}
table.data .num{text-align:end;font-variant-numeric:tabular-nums;width:1%;white-space:nowrap}
.camp td.num{font-weight:600;font-size:15px}
/* campaign names and keywords: long single tokens (PMAX_..._2026) wrap inside a sensible column */
table.data bdi{overflow-wrap:anywhere}
table.data .c-camp{min-width:9em}
table.data .c-kw{min-width:7em}
.nw{white-space:nowrap}
.c-name{font-weight:600}
/* hyphenated name part: kept whole while it fits the line, broken at the hyphen only when it alone is wider */
.nb{display:inline-block;max-width:100%}
.c-date{white-space:nowrap;font-variant-numeric:tabular-nums}
.c-note{min-width:180px}
.phone{display:flex;gap:6px;align-items:center;flex-wrap:nowrap}
.wa{display:inline-flex;align-items:center;gap:7px;min-height:var(--ctl);padding:6px 12px;border-radius:12px;background:var(--wa-bg);border:1px solid var(--wa-line);color:var(--wa);text-decoration:none;font-weight:500;white-space:nowrap;font-variant-numeric:tabular-nums;transition:background-color .2s}
.wa svg,.tel svg{width:17px;height:17px;flex:none}
.tel{display:inline-flex;align-items:center;justify-content:center;min-height:var(--ctl);min-width:var(--ctl);border-radius:12px;border:1px solid var(--line-2);background:rgba(255,255,255,.04);color:var(--ink);transition:border-color .2s}
/* fixed minimum fits the longest label, so the pill does not resize while cycling */
.st{display:inline-flex;align-items:center;justify-content:center;gap:8px;min-height:var(--ctl);min-width:8.5em;padding:6px 14px;border-radius:999px;border:1px solid;font:inherit;font-weight:500;cursor:pointer;white-space:nowrap;-webkit-tap-highlight-color:transparent;transition:filter .2s,background-color .25s,color .25s,border-color .25s}
.st::before{content:"";width:7px;height:7px;border-radius:50%;background:currentColor;flex:none}
.st-new{background:var(--new-bg);color:var(--new-ink);border-color:var(--new-line)}
.st-new::before{background:var(--new-dot);box-shadow:0 0 10px var(--new-dot)}
.st-talked{background:var(--talked-bg);color:var(--talked-ink);border-color:var(--talked-line)}
.st-closed{background:var(--closed-bg);color:var(--closed-ink);border-color:var(--closed-line)}
/* padding-inline-end reserves the corner where the saving/saved icon is drawn (left = inline-end in this RTL page) */
.note{display:block;width:100%;min-height:var(--ctl);padding-block:10px;padding-inline:12px 36px;border:1px solid var(--field);border-radius:12px;font:inherit;font-size:16px;-webkit-appearance:none;appearance:none;line-height:1.4;resize:none;background:var(--field-bg) no-repeat left 12px bottom 13px/16px 16px;color:inherit;transition:border-color .2s,box-shadow .2s}
.note::placeholder{color:var(--faint)}
.note:focus{outline:none;border-color:var(--brand);box-shadow:0 0 0 3px rgba(251,133,0,.22)}
.note.saving{border-color:var(--brand);background-image:url("data:image/svg+xml,%3Csvg xmlns='http://www.w3.org/2000/svg' viewBox='0 0 24 24'%3E%3Ccircle cx='12' cy='12' r='9' fill='none' stroke='%23333333' stroke-width='3'/%3E%3Cpath d='M21 12a9 9 0 0 0-9-9' fill='none' stroke='%23fb8500' stroke-width='3' stroke-linecap='round'%3E%3CanimateTransform attributeName='transform' type='rotate' from='0 12 12' to='360 12 12' dur='.8s' repeatCount='indefinite'/%3E%3C/path%3E%3C/svg%3E")}
.note.saved{border-color:var(--closed-dot);box-shadow:0 0 0 3px var(--closed-bg);background-image:url("data:image/svg+xml,%3Csvg xmlns='http://www.w3.org/2000/svg' viewBox='0 0 24 24'%3E%3Cpath d='m5 12.5 4.5 4.5L19 7.5' fill='none' stroke='%233ccf8e' stroke-width='2.6' stroke-linecap='round' stroke-linejoin='round'/%3E%3C/svg%3E")}
.note.err{border-color:var(--danger);box-shadow:0 0 0 3px var(--danger-bg)}
.yes{color:var(--closed-dot);font-weight:700}
.empty{padding:32px 8px;text-align:center;color:var(--muted)}
.pager{display:flex;gap:8px;align-items:center;justify-content:center;flex-wrap:wrap;margin-top:14px}
.toast{position:fixed;left:max(16px,env(safe-area-inset-left));right:max(16px,env(safe-area-inset-right));bottom:calc(16px + env(safe-area-inset-bottom));margin:0 auto;max-width:420px;background:#1d1d1d;color:var(--ink);border:1px solid var(--line-2);border-inline-start:3px solid var(--brand);padding:12px 16px;border-radius:12px;text-align:center;box-shadow:0 18px 40px -12px rgba(0,0,0,.8);opacity:0;transform:translateY(8px);transition:opacity .2s,transform .2s;pointer-events:none;z-index:10}
.toast.show{opacity:1;transform:none}
.camp td:first-child{word-break:break-word}
@media(max-width:639px){.camp th.num{white-space:normal;line-height:1.25}}
.foot{display:flex;align-items:center;justify-content:center;gap:10px;padding-top:8px;padding-bottom:calc(28px + env(safe-area-inset-bottom));color:var(--faint);font-size:12.5px;letter-spacing:.02em}
.foot .klogo{height:22px;color:#cfcfcf}
.foot .sep{width:1px;height:16px;background:var(--line-2)}
@media(hover:hover){
  .btn:hover,.tel:hover,.jump a:hover,.logout:hover{border-color:rgba(255,255,255,.3);background-color:rgba(255,255,255,.07);color:var(--ink)}
  .btn.primary:hover{background-color:transparent;border-color:transparent;filter:brightness(1.07)}
  .wa:hover{background:rgba(37,211,102,.18)}
  .st:hover{filter:brightness(1.18)}
}
@media(prefers-reduced-motion:no-preference){
  main.wrap>*{animation:rise .55s cubic-bezier(.2,.7,.2,1) both}
  main.wrap>:nth-child(2){animation-delay:.05s}main.wrap>:nth-child(3){animation-delay:.1s}main.wrap>:nth-child(4){animation-delay:.15s}
  main.wrap>:nth-child(5){animation-delay:.2s}main.wrap>:nth-child(6){animation-delay:.25s}main.wrap>:nth-child(n+7){animation-delay:.3s}
  .login-card{animation:rise .55s cubic-bezier(.2,.7,.2,1) both}
}
@media(prefers-reduced-motion:reduce){.live i{animation:none}}
@keyframes rise{from{opacity:0;transform:translateY(10px)}to{opacity:1;transform:none}}
@media(max-width:${CLICKS_TABLE_MIN - 1}px){${cardsCss("clicks")}
  table.cards.clicks .c-kw{grid-column:span 3}
  table.cards.clicks .k-page{order:7;grid-column:span 1}
}
@media(max-width:${LEADS_TABLE_MIN - 1}px){${cardsCss("leads")}
  /* name and status share the first row; the name may use all the width the pill leaves */
  table.cards.leads td.c-name{grid-column:1/-1;grid-row:1;padding-inline-end:calc(8.5 * 13.5px + 12px); /* pill: min-width 8.5em of the 13.5px card text, plus a gap */font-size:17px;align-self:center}
  table.cards.leads td.c-status{grid-column:1/-1;grid-row:1;justify-self:end;align-self:center}
  table.cards.leads td.c-note{order:9;min-width:0}
}
@media(min-width:760px) and (max-width:${LEADS_TABLE_MIN - 1}px){
  table.cards.leads td.c-phone{grid-column:span 4}
}
@media(min-width:760px) and (max-width:${CLICKS_TABLE_MIN - 1}px){
  /* as in the lead cards: date, landing and the short fields fill row 1, source/campaign/keyword row 2 */
  table.cards.clicks .k-page,table.cards.clicks .c-lp{order:3;grid-column:span 2}
  table.cards.clicks .c-src,table.cards.clicks .c-camp,table.cards.clicks .c-kw{grid-column:span 4}
}
@media(min-width:${LEADS_TABLE_MIN}px){
  table.leads .c-name{min-width:8em}
  /* in the table the column grows to the whole part instead; the 12px column gaps (not 16px) leave room for that in the 1320px wrap */
  table.leads .nb{display:inline;white-space:nowrap}
  table.leads th,table.leads td{padding-inline:6px}
  /* text cells: first line on the centre line of the 44px controls in the same row */
  table.leads td:not(.c-phone,.c-status,.c-note){padding-top:calc(12px + (var(--ctl) - 1.5em) / 2)}
}
.login{min-height:100vh;min-height:100svh;display:grid;place-items:center;align-content:center;gap:18px;padding:max(16px,env(safe-area-inset-top)) max(16px,env(safe-area-inset-right)) max(16px,env(safe-area-inset-bottom)) max(16px,env(safe-area-inset-left))}
.login::before{content:"";position:fixed;inset:0;pointer-events:none;background:radial-gradient(50% 40% at 50% 38%,rgba(251,133,0,.14),transparent 70%)}
.login-card{position:relative;width:100%;max-width:400px;display:grid;gap:16px;padding:28px 24px 24px;border-color:rgba(255,255,255,.1);background:linear-gradient(180deg,rgba(251,133,0,.07),transparent 40%),rgba(20,20,20,.94)}
.login-card .klogo{height:48px;margin-bottom:8px;justify-self:center}
.login-card h1,.login-card>.muted{text-align:center}
.login-card h1{font-size:24px}
.login-card .btn.primary{margin-top:4px}
.login-foot{position:relative;margin:0;color:var(--faint);font-size:12.5px;letter-spacing:.02em}
.alert{margin:0;padding:10px 12px;border-radius:12px;background:var(--danger-bg);border:1px solid rgba(255,90,80,.3);color:var(--danger);font-size:14px}
`;

function shell(title: string, body: string, nonce?: string, script?: string) {
  return `<!doctype html><html lang="he" dir="rtl"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1,viewport-fit=cover"><meta name="robots" content="noindex,nofollow"><meta name="referrer" content="same-origin"><meta name="theme-color" content="#0b0b0b"><meta name="color-scheme" content="dark"><link rel="icon" href="data:image/svg+xml,%3Csvg xmlns='http://www.w3.org/2000/svg' viewBox='1 -1 16 16'%3E%3Crect x='5' y='0' width='11' height='4' fill='%23FB8500'/%3E%3Crect x='12' y='0' width='4' height='11' fill='%23FB8500'/%3E%3Crect x='8' y='5' width='3' height='3' fill='%23FCA84A'/%3E%3Crect x='5' y='8' width='3' height='3' fill='%23FDC27F'/%3E%3Crect x='2' y='11' width='3' height='3' fill='%23FEDBB3'/%3E%3C/svg%3E"><title>${esc(title)}</title><style>${CSS}</style></head><body>${body}${
    script && nonce ? `<script nonce="${esc(nonce)}">${script}</script>` : ""
  }</body></html>`;
}

const ICON_WA = `<svg viewBox="0 0 24 24" aria-hidden="true"><path fill="currentColor" d="M12 2a10 10 0 0 0-8.6 15.1L2 22l5-1.3A10 10 0 1 0 12 2Zm0 18.2c-1.5 0-3-.4-4.2-1.2l-.3-.2-3 .8.8-2.9-.2-.3A8.2 8.2 0 1 1 12 20.2Zm4.5-6.1c-.2-.1-1.5-.7-1.7-.8-.2-.1-.4-.1-.6.1l-.8 1c-.1.2-.3.2-.5.1a6.7 6.7 0 0 1-3.3-2.9c-.2-.4.2-.4.7-1.3.1-.2 0-.3 0-.4l-.8-1.8c-.2-.5-.4-.4-.6-.4h-.5a1 1 0 0 0-.7.3 3 3 0 0 0-.9 2.2c0 1.3.9 2.5 1 2.7.1.2 1.8 2.8 4.4 3.9 1.6.7 2.3.8 3.1.6.5-.1 1.5-.6 1.7-1.2.2-.6.2-1.1.2-1.2-.1-.1-.3-.2-.5-.3Z"/></svg>`;
const ICON_TEL = `<svg viewBox="0 0 24 24" aria-hidden="true"><path fill="none" stroke="currentColor" stroke-width="1.8" stroke-linejoin="round" d="M6.6 3.5h2.6l1.4 4-2 1.3a12 12 0 0 0 6.6 6.6l1.3-2 4 1.4v2.6a2 2 0 0 1-2.2 2A17 17 0 0 1 4.6 5.7a2 2 0 0 1 2-2.2Z"/></svg>`;
const ICON_OUT = `<svg viewBox="0 0 24 24" aria-hidden="true"><path fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round" d="M14 4h4a2 2 0 0 1 2 2v12a2 2 0 0 1-2 2h-4M9 8l-4 4 4 4M5 12h10"/></svg>`;
const ICON_DL = `<svg viewBox="0 0 24 24" aria-hidden="true"><path fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round" d="M12 4v11m0 0-4-4m4 4 4-4M5 19h14"/></svg>`;

// ---------------------------------------------------------------------------
// Pages

const FOOT_LINE = `<p class="login-foot">מערכת ניהול פניות · Lead Center</p>`;

export function renderLogin(error = "") {
  return shell(
    "כניסה | ניהול פניות",
    `<main class="login"><form class="card login-card" method="post" action="/leads/login">
${KORANGA_LOGO}
<h1>ניהול פניות</h1>
<p class="muted" style="margin:0">הזינו סיסמה כדי להיכנס</p>
${error ? `<p class="alert" role="alert" id="pw-err">${esc(error)}</p>` : ""}
<div class="field"><label for="pw">סיסמה</label><input id="pw" name="password" type="password" autocomplete="current-password" required autofocus dir="ltr"${error ? ` aria-invalid="true" aria-describedby="pw-err"` : ""}></div>
<button class="btn primary" type="submit">כניסה</button>
</form>${FOOT_LINE}</main>`,
  );
}

export function renderMessage(title: string, text: string, back?: { href: string; label: string }) {
  return shell(
    title,
    `<main class="login"><div class="card login-card">${KORANGA_LOGO}<h1>${esc(title)}</h1><p class="muted" style="margin:0">${esc(text)}</p>${
      back ? `<a class="btn primary" href="${esc(back.href)}">${esc(back.label)}</a>` : ""
    }</div>${FOOT_LINE}</main>`,
  );
}

/** Cross-site arrivals do not carry the SameSite=Strict cookie: reload once from this origin so it is sent. */
export function renderBounce(url: string) {
  return `<!doctype html><html lang="he" dir="rtl"><head><meta charset="utf-8"><meta name="robots" content="noindex,nofollow"><meta http-equiv="refresh" content="0;url=${esc(url)}"><title>ניהול פניות</title></head><body><p><a href="${esc(url)}">המשך</a></p></body></html>`;
}

const dash = `<span class="muted">—</span>`;
const txt = (v: string | null | undefined) => (v ? `<span class="ltr">${esc(v)}</span>` : dash);
/** Free text (campaign names, keywords): mostly Hebrew in Google Ads, so the direction follows the text. */
const auto = (v: string | null | undefined) => (v ? `<bdi dir="auto">${esc(v)}</bdi>` : dash);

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

/** A lead's name; a hyphenated or maqaf-joined part stays together on one line (.nb). */
const nameCell = (n: string) => n.split(/(\s+)/).map((w) => (/[-\u05BE]/.test(w) ? `<span class="nb">${esc(w)}</span>` : esc(w))).join("");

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
<td class="c-name bare" data-label="שם">${nameCell(r.name)}</td>
<td class="c-phone full" data-label="טלפון"><div class="phone"><a class="wa" href="https://wa.me/${esc(intl)}" target="_blank" rel="noopener noreferrer" aria-label="וואטסאפ ל-${esc(shown)}">${ICON_WA}<span class="ltr">${esc(shown)}</span></a><a class="tel" href="tel:+${esc(intl)}" aria-label="חיוג ל-${esc(shown)}">${ICON_TEL}</a></div></td>
<td class="c-src nw" data-label="מקור">${sourceCell(r)}</td>
<td class="c-camp" data-label="קמפיין">${auto(r.utm_campaign)}</td>
<td class="c-kw" data-label="מילת מפתח">${auto(r.utm_term)}</td>
<td class="c-gclid" data-label="gclid">${gclidCell(r.gclid)}</td>
<td class="c-lp" data-label="עמוד כניסה">${lpCell(r)}</td>
<td class="c-landing nw" data-label="דף נחיתה">${esc(LANDINGS[r.landing] || r.landing)}${r.channel !== "form" ? `<div class="muted small">${esc(CHANNEL_LABEL[r.channel] || r.channel)}</div>` : ""}</td>
<td class="c-status bare" data-label="סטטוס">${statusButton(r)}</td>
<td class="c-note full" data-label="הערה"><textarea class="note" rows="1" maxlength="1000" data-id="${esc(r.id)}" data-saved="${esc(r.note || "")}" aria-label="הערה ל${esc(r.name)}" placeholder="הוסיפו הערה…">${esc(r.note || "")}</textarea></td>
</tr>`;
}

function clickRow(r: ClickRow) {
  return `<tr>
<td class="c-date" data-label="תאריך"><span class="ltr">${esc(fmtLocal(r.created_at))}</span>${r.device ? `<div class="muted small">${esc(DEVICE_LABEL[r.device] || r.device)}</div>` : ""}</td>
<td class="c-src nw" data-label="מקור">${sourceCell(r)}</td>
<td class="c-camp" data-label="קמפיין">${auto(r.utm_campaign)}</td>
<td class="c-kw" data-label="מילת מפתח">${auto(r.utm_term)}</td>
<td class="c-gclid" data-label="gclid">${gclidCell(r.gclid)}</td>
<td class="k-page" data-label="עמוד">${txt(r.page)}</td>
<td class="c-lp" data-label="עמוד כניסה">${lpCell(r)}</td>
<td class="c-landing nw" data-label="דף נחיתה">${esc(LANDINGS[r.landing] || r.landing)}</td>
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

const stat = (label: string, value: number, key: string, dot = "", cls = "") =>
  `<div class="stat${cls ? ` ${cls}` : ""}"><span class="k">${dot ? `<span class="dot dot-${dot}" aria-hidden="true"></span>` : ""}${esc(label)}</span><span class="v" data-stat="${key}">${value}</span></div>`;

const opt = (value: string, label: string, current: string) => `<option value="${esc(value)}"${value === current ? " selected" : ""}>${esc(label)}</option>`;

export function renderDashboard(d: Dashboard, nonce: string, pageSize: number) {
  const f = d.filters;
  const s = d.stats;
  const ranged = f.from || f.to;
  const pages = { p: d.leads?.page ?? 1, cp: d.clicks?.page ?? 1 };

  const statsHtml = `<section aria-labelledby="t-leads">
<h2 class="group-title" id="t-leads">פניות${ranged ? " (סה״כ וסטטוסים בטווח שנבחר)" : ""}</h2>
<div class="stats six">
${stat("סה״כ פניות", s.total, "total", "", "hot")}
${stat(STATUS_LABEL.new, s.new, "new", "new")}
${stat(STATUS_LABEL.talked, s.talked, "talked", "talked")}
${stat(STATUS_LABEL.closed, s.closed, "closed", "closed")}
${stat("השבוע", s.week, "week")}
${stat("החודש", s.month, "month")}
</div></section>
<div class="duo"><section aria-labelledby="t-wa">
<h2 class="group-title" id="t-wa">קליקים לוואטסאפ${ranged ? " (בטווח שנבחר)" : ""}</h2>
<div class="stats">
${stat("סה״כ קליקים", s.clicks, "clicks", "wa", "hot-wa")}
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
            `<tr><td>${c.campaign ? auto(c.campaign) : `<span class="muted">${NO_CAMPAIGN}</span>`}</td><td class="num">${c.leads}</td><td class="num">${c.clicks}</td></tr>`,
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
      ? `<nav class="jump" aria-label="מעבר מהיר"><a href="#leads">פניות <b>${d.leads.total}</b></a><a href="#clicks">קליקים לוואטסאפ <b>${d.clicks.total}</b></a></nav>`
      : "";

  const leadsHtml = d.leads
    ? `<section class="card" id="leads" aria-labelledby="t-list">
<div class="card-head"><h2 id="t-list">פניות</h2><span class="meta">${rangeText(d.leads, pageSize)}</span></div>
${
  d.leads.rows.length
    ? `<div class="scroll"><table class="data cards leads"><thead><tr><th scope="col">תאריך</th><th scope="col">שם</th><th scope="col">טלפון</th><th scope="col">מקור</th><th scope="col">קמפיין</th><th scope="col">מילת מפתח</th><th scope="col">gclid</th><th scope="col" class="c-lp">עמוד כניסה</th><th scope="col">דף נחיתה</th><th scope="col">סטטוס</th><th scope="col">הערה</th></tr></thead><tbody>${d.leads.rows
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

  const initial = Array.from(d.user.trim())[0] || "?";
  const body = `<header class="bar"><div class="wrap bar-in"><div class="brand">${KORANGA_LOGO}<span class="sep" aria-hidden="true"></span><span class="brand-t"><b>ניהול פניות</b><small>ישראלביץ אדריכלים</small></span></div><span class="who" title="מחובר/ת: ${esc(d.user)}"><span class="av" aria-hidden="true">${esc(initial)}</span><span class="who-t">מחובר/ת: <b dir="auto">${esc(d.user)}</b></span></span><a class="logout" href="/leads/logout">${ICON_OUT}<span>יציאה</span></a></div></header>
<main class="wrap">
<div class="hello"><div><h1>לוח <em>פניות</em></h1><p>כל הפניות מדפי הנחיתה, הקליקים לוואטסאפ והקמפיינים במקום אחד</p></div><span class="live"><i aria-hidden="true"></i>עודכן <span class="ltr">${esc(fmtLocal(new Date().toISOString()))}</span></span></div>
${statsHtml}
${campHtml}
</div>
${filtersHtml}
${jump}
${leadsHtml}
${clicksHtml}
</main>
<footer class="wrap foot"><span>Lead Center</span><span class="sep" aria-hidden="true"></span>${KORANGA_LOGO}</footer>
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
  var counting = [];
  function finishCount() {
    for (var i = 0; i < counting.length; i++) counting[i].el.textContent = String(counting[i].to);
    counting = [];
  }
  (function countUp() {
    if (!window.requestAnimationFrame || (window.matchMedia && matchMedia("(prefers-reduced-motion: reduce)").matches)) return;
    var els = document.querySelectorAll("[data-stat]");
    for (var i = 0; i < els.length; i++) {
      var to = parseInt(els[i].textContent, 10) || 0;
      if (to > 0) { counting.push({ el: els[i], to: to }); els[i].textContent = "0"; }
    }
    if (!counting.length) return;
    var t0 = 0, dur = 900;
    function frame(t) {
      if (!counting.length) return;
      if (!t0) t0 = t;
      var p = Math.min(1, (t - t0) / dur), e = 1 - Math.pow(1 - p, 3);
      for (var i = 0; i < counting.length; i++) counting[i].el.textContent = String(Math.round(counting[i].to * e));
      if (p < 1) requestAnimationFrame(frame); else counting = [];
    }
    requestAnimationFrame(frame);
  })();
  var queue = {};
  document.addEventListener("click", function (e) {
    var btn = e.target.closest && e.target.closest("button.st[data-id]");
    if (!btn) return;
    finishCount();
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
      setTimeout(function () { t.classList.remove("saved"); }, 2500);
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
