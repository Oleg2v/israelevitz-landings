// Lead form: validation (Israeli phone), honeypot, attribution, submit.

const ATTR_KEY = "lp-attr";
const ATTR_FIELDS = ["utm_source", "utm_medium", "utm_campaign", "utm_term", "utm_content", "gclid"] as const;

type Attribution = Partial<Record<(typeof ATTR_FIELDS)[number], string>> & { landing_page?: string; referrer?: string; first_seen?: string };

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

/** Normalize an Israeli phone number to local format (0XXXXXXXXX) or return null if invalid. */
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
};

function setErr(form: HTMLFormElement, field: string, msg: string) {
  const input = form.elements.namedItem(field) as HTMLInputElement | null;
  const err = form.querySelector<HTMLElement>(`#${form.id}-${field}-err`);
  if (input) input.setAttribute("aria-invalid", msg ? "true" : "false");
  if (err) err.textContent = msg;
}

function validate(form: HTMLFormElement) {
  const name = (form.elements.namedItem("name") as HTMLInputElement).value.trim();
  const phoneRaw = (form.elements.namedItem("phone") as HTMLInputElement).value;
  const consent = (form.elements.namedItem("consent") as HTMLInputElement).checked;
  const phone = normalizeIlPhone(phoneRaw);
  const errors: Record<string, string> = {
    name: name.length >= 2 ? "" : MSG.name,
    phone: phone ? "" : MSG.phone,
    consent: consent ? "" : MSG.consent,
  };
  for (const [k, v] of Object.entries(errors)) setErr(form, k, v);
  const first = Object.keys(errors).find((k) => errors[k]);
  return { ok: !first, first, name, phone };
}

export function initLeadForms() {
  const attribution = captureAttribution();
  // Coming back with the Back button (bfcache) must not leave a disabled "sending" form.
  addEventListener("pageshow", (e) => {
    if (!(e as PageTransitionEvent).persisted) return;
    document.querySelectorAll<HTMLFormElement>("form.lead-form").forEach((f) => {
      const b = f.querySelector<HTMLButtonElement>(".lf-submit");
      const st = f.querySelector<HTMLElement>(".lf-status");
      if (b) b.disabled = false;
      if (st) st.textContent = "";
    });
  });
  document.querySelectorAll<HTMLFormElement>("form.lead-form:not([data-ready])").forEach((form) => {
    form.dataset.ready = "1";
    const status = form.querySelector<HTMLElement>(".lf-status");
    const btn = form.querySelector<HTMLButtonElement>(".lf-submit");

    form.addEventListener("input", (e) => {
      const t = e.target as HTMLInputElement;
      if (t.getAttribute("aria-invalid") === "true") setErr(form, t.name, "");
    });

    form.addEventListener("submit", async (e) => {
      e.preventDefault();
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
      btn && (btn.disabled = true);
      status && (status.textContent = MSG.sending);
      try {
        const res = await fetch(endpoint, {
          method: "POST",
          headers: { "content-type": "application/json" },
          body: JSON.stringify({
            name: v.name,
            phone: v.phone,
            consent: true,
            website: honeypot,
            landing: form.dataset.landing,
            page: location.pathname,
            ...attribution,
          }),
        });
        if (!res.ok) throw new Error(String(res.status));
        location.href = "/thank-you/";
      } catch {
        status && (status.textContent = MSG.error);
        btn && (btn.disabled = false);
      }
    });
  });
}
