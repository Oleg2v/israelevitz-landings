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

function onWhatsApp() {
  const now = Date.now();
  if (now - lastSent < 1000) return; // a double tap is one click
  lastSent = now;
  send({ ...attributionPayload(captureAttribution()), kind: "whatsapp", landing: LANDING_ID, page: location.pathname });
  const gtag = (window as unknown as { gtag?: (...args: unknown[]) => void }).gtag;
  if (GTAG.waConversion && typeof gtag === "function") {
    try {
      gtag("event", "conversion", { send_to: GTAG.waConversion });
    } catch {}
  }
}

export function initTracking() {
  const w = window as unknown as { __lpTracking?: boolean };
  if (w.__lpTracking) return;
  w.__lpTracking = true;
  captureAttribution(); // store UTM / gclid on arrival even if the visitor never opens the form
  const handler = (e: MouseEvent) => {
    if (e.type === "auxclick" && e.button !== 1) return; // middle click opens the link too
    const target = e.target as Element | null;
    if (target?.closest?.(SELECTOR)) onWhatsApp();
  };
  // Capture phase and passive: runs before any other handler and never calls preventDefault.
  document.addEventListener("click", handler, { capture: true, passive: true });
  document.addEventListener("auxclick", handler, { capture: true, passive: true });
}
