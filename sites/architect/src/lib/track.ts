// WhatsApp click tracking: one beacon per click (with the stored attribution) and, when configured,
// a Google Ads conversion. Never blocks or changes the link's own navigation.
import { GTAG, LANDING_ID, TRACK_ENDPOINT } from "../config";
import { attributionPayload, captureAttribution } from "./lead-form";

const SELECTOR = '[data-track="whatsapp"]';
let lastSent = 0;

function send(payload: Record<string, string>) {
  if (!TRACK_ENDPOINT) return;
  const body = JSON.stringify(payload);
  try {
    // A string body goes out as text/plain, which needs no CORS preflight and survives the page unloading.
    if (navigator.sendBeacon?.(TRACK_ENDPOINT, body)) return;
  } catch {}
  try {
    fetch(TRACK_ENDPOINT, { method: "POST", body, keepalive: true, headers: { "content-type": "text/plain;charset=UTF-8" } }).catch(() => {});
  } catch {}
}

type Gtag = (...args: unknown[]) => void;

/** Records the click; `done` runs once the Google Ads hit is out (or at once when there is none). */
function onWhatsApp(done?: () => void) {
  const now = Date.now();
  if (now - lastSent < 1000) return done?.(); // a double tap is one click
  lastSent = now;
  send({ ...attributionPayload(captureAttribution()), kind: "whatsapp", landing: LANDING_ID, page: location.pathname });
  const w = window as unknown as { gtag?: Gtag; __lpGtag?: () => void };
  w.__lpGtag?.(); // make sure gtag.js is on its way before the conversion is queued
  const gtag = w.gtag;
  if (!GTAG.waConversion || typeof gtag !== "function") return done?.();
  try {
    gtag("event", "conversion", {
      send_to: GTAG.waConversion,
      value: GTAG.waValue,
      currency: GTAG.currency,
      transport_type: "beacon", // survives the page being backgrounded or left
      ...(done ? { event_callback: done } : {}),
    });
  } catch {
    done?.();
  }
}

export function initTracking() {
  const w = window as unknown as { __lpTracking?: boolean };
  if (w.__lpTracking) return;
  w.__lpTracking = true;
  captureAttribution(); // store UTM / gclid on arrival even if the visitor never opens the form
  const handler = (e: MouseEvent) => {
    if (e.type === "auxclick" && e.button !== 1) return; // middle click opens the link too
    const link = (e.target as Element | null)?.closest?.(SELECTOR) as HTMLAnchorElement | null;
    if (!link) return;
    const sameTab = e.type === "click" && link.target !== "_blank" && !(e.metaKey || e.ctrlKey || e.shiftKey || e.altKey) && e.button === 0;
    if (!sameTab) return onWhatsApp(); // new tab: this page stays, the hit goes out on its own
    // Same-tab link: hold the navigation until the conversion is sent (at most 800 ms).
    e.preventDefault();
    let gone = false;
    const go = () => {
      if (gone) return;
      gone = true;
      location.href = link.href;
    };
    setTimeout(go, 800);
    onWhatsApp(go);
  };
  // Capture phase: runs before any other handler.
  document.addEventListener("click", handler, { capture: true });
  document.addEventListener("auxclick", handler, { capture: true });
}
