// Lead form: validation (Israeli phone), honeypot, attribution, submit.
import { LANDING_ID, LEAD_CONVERSION_KEY } from "../config";

const ATTR_KEY = "lp-attr";
export const ATTR_FIELDS = ["utm_source", "utm_medium", "utm_campaign", "utm_term", "utm_content", "gclid"] as const;

export type Attribution = Partial<Record<(typeof ATTR_FIELDS)[number], string>> & { landing_page?: string; referrer?: string; first_seen?: string };

/** Store UTM / gclid and the entry page on first visit (and refresh them when a new ad click arrives). */
export function captureAttribution(): Attribution {
  let stored: Attribution = {};
  try {
    stored = JSON.parse(localStorage.getItem(ATTR_KEY) || "{}");
  } catch {}
  const q = new URLSearchParams(location.search);
  const fresh: Attribution = {};
  for (const k of ATTR_FIELDS) {
    const v = q.get(k);
    if (v) fresh[k] = v.slice(0, 300);
  }
  const hasNew = Object.keys(fresh).length > 0;
  if (hasNew || !stored.landing_page) {
    stored = {
      ...(hasNew ? {} : stored),
      ...fresh,
      landing_page: (location.pathname + location.search).slice(0, 500),
      referrer: document.referrer.slice(0, 300),
      first_seen: new Date().toISOString(),
    };
    try {
      localStorage.setItem(ATTR_KEY, JSON.stringify(stored));
    } catch {}
  }
  return stored;
}

/** Attribution fields sent with a lead or a click (same shape the server stores). */
export function attributionPayload(a: Attribution) {
  const out: Record<string, string> = { landing_page: a.landing_page || "", referrer: a.referrer || "" };
  for (const k of ATTR_FIELDS) out[k] = a[k] || "";
  return out;
}

/** Normalize an Israeli phone number to local format (0XXXXXXXXX) or return null if invalid.
 * Mirrored server-side in functions/_lib/common.ts; keep both in sync. */
export function normalizeIlPhone(raw: string): string | null {
  // Keep digits and a leading "+" only (drops spaces, dashes, brackets, dots and invisible bidi marks).
  let p = raw.replace(/[^\d+]/g, "");
  if (p.indexOf("+") > 0) return null;
  // +972 / 00972 / 972, with an optional trunk zero ("+972 (0)54…", "+972-054…").
  p = p.replace(/^(?:\+|00)?972(?:0)?/, "0");
  if (!/^\d+$/.test(p)) return null;
  if (/^05\d{8}$/.test(p)) return p; // mobile
  if (/^07\d{8}$/.test(p)) return p; // VoIP / 07x
  if (/^0[2-489]\d{7}$/.test(p)) return p; // landline
  return null;
}

const MSG = {
  name: "נא להזין שם מלא",
  phone: "נא להזין מספר טלפון ישראלי תקין",
  consent: "יש לאשר את מדיניות הפרטיות",
  sending: "שולח…",
  error: "משהו השתבש. נסו שוב או כתבו לנו בוואטסאפ.",
  rateLimited: "נשלחו כבר כמה פניות. נסו שוב בעוד כמה דקות או כתבו לנו בוואטסאפ",
};

function setErr(form: HTMLFormElement, field: string, msg: string) {
  const input = form.elements.namedItem(field) as HTMLInputElement | null;
  const err = form.querySelector<HTMLElement>(`#${form.id}-${field}-err`);
  if (input) input.setAttribute("aria-invalid", msg ? "true" : "false");
  if (err) err.textContent = msg;
}

const FIELDS = ["name", "phone", "consent"] as const;
type Field = (typeof FIELDS)[number];
const isField = (k: string): k is Field => (FIELDS as readonly string[]).includes(k);

/** The error message for one field ("" when its current value is valid). */
function fieldError(form: HTMLFormElement, field: Field): string {
  const input = form.elements.namedItem(field) as HTMLInputElement;
  if (field === "consent") return input.checked ? "" : MSG.consent;
  if (field === "phone") return normalizeIlPhone(input.value) ? "" : MSG.phone;
  return input.value.trim().length >= 2 ? "" : MSG.name;
}

function validate(form: HTMLFormElement) {
  const name = (form.elements.namedItem("name") as HTMLInputElement).value.trim();
  const phone = normalizeIlPhone((form.elements.namedItem("phone") as HTMLInputElement).value);
  const errors = Object.fromEntries(FIELDS.map((k) => [k, fieldError(form, k)])) as Record<Field, string>;
  for (const [k, v] of Object.entries(errors)) setErr(form, k, v);
  const first = FIELDS.find((k) => errors[k]);
  return { ok: !first, first, name, phone };
}

// While sending, the button itself says so (no extra line pushing the card taller); screen readers
// still hear it through the polite status region, which is visually hidden for this message only.
function setSending(btn: HTMLButtonElement, on: boolean) {
  const label = btn.querySelector<HTMLElement>(".lf-btn-label");
  btn.disabled = on;
  btn.toggleAttribute("aria-busy", on);
  if (!label) return;
  if (on) {
    label.dataset.idle ??= label.textContent || "";
    label.textContent = MSG.sending;
  } else if (label.dataset.idle != null) {
    label.textContent = label.dataset.idle;
  }
}

export function initLeadForms() {
  const attribution = captureAttribution();
  // Coming back with the Back button (bfcache) must not leave a disabled "sending" form.
  addEventListener("pageshow", (e) => {
    if (!(e as PageTransitionEvent).persisted) return;
    document.querySelectorAll<HTMLFormElement>("form.lead-form").forEach((f) => {
      const b = f.querySelector<HTMLButtonElement>(".lf-submit");
      const st = f.querySelector<HTMLElement>(".lf-status");
      if (b) setSending(b, false);
      if (st) st.textContent = "";
    });
  });
  document.querySelectorAll<HTMLFormElement>("form.lead-form:not([data-ready])").forEach((form) => {
    form.dataset.ready = "1";
    const status = form.querySelector<HTMLElement>(".lf-status");
    const btn = form.querySelector<HTMLButtonElement>(".lf-submit");

    // A shown error stays while the value is still invalid and clears as soon as it becomes valid
    // (no flicker or jump while typing). After the first send attempt, leaving a field re-checks it,
    // so an invalid value never loses its message.
    form.addEventListener("input", (e) => {
      const t = e.target as HTMLInputElement;
      if (isField(t.name) && t.getAttribute("aria-invalid") === "true" && !fieldError(form, t.name)) setErr(form, t.name, "");
    });
    form.addEventListener("focusout", (e) => {
      const t = e.target as HTMLInputElement;
      if (form.dataset.tried && isField(t.name) && t.name !== "consent") setErr(form, t.name, fieldError(form, t.name));
    });

    form.addEventListener("submit", async (e) => {
      e.preventDefault();
      form.dataset.tried = "1";
      const v = validate(form);
      if (!v.ok) {
        (form.elements.namedItem(v.first!) as HTMLInputElement)?.focus();
        return;
      }
      const honeypot = (form.elements.namedItem("website") as HTMLInputElement).value;
      const endpoint = form.dataset.endpoint;
      if (!endpoint) {
        // Endpoint not wired yet (design stage): just continue to the thank-you page.
        location.href = "/thank-you/";
        return;
      }
      btn && setSending(btn, true);
      if (status) {
        status.classList.add("sr-only");
        status.textContent = MSG.sending;
      }
      try {
        const res = await fetch(endpoint, {
          method: "POST",
          headers: { "content-type": "application/json" },
          body: JSON.stringify({
            ...attributionPayload(attribution),
            name: v.name,
            phone: v.phone,
            consent: true,
            website: honeypot,
            channel: "form",
            landing: form.dataset.landing || LANDING_ID,
            page: location.pathname,
          }),
        });
        if (res.status === 429) {
          status?.classList.remove("sr-only");
          status && (status.textContent = MSG.rateLimited);
          btn && setSending(btn, false);
          return;
        }
        if (!res.ok) throw new Error(String(res.status));
        const data = (await res.json().catch(() => ({}))) as { id?: string };
        if (!honeypot) try {
          // One Google Ads conversion per lead (never for a filled-in honeypot): /thank-you/ fires it once and clears the mark,
          // so a reload or a direct visit does not count again. The lead id doubles as transaction_id.
          sessionStorage.setItem(LEAD_CONVERSION_KEY, data.id || `t${Date.now()}`);
        } catch {}
        location.href = "/thank-you/";
      } catch {
        status?.classList.remove("sr-only");
        status && (status.textContent = MSG.error);
        btn && setSending(btn, false);
      }
    });
  });
}
