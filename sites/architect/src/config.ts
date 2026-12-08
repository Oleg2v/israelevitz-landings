// Central landing configuration. Values that differ between the working and the
// production project come from build-time env (PUBLIC_*) or Pages env vars.

export const LANDING_ID = "architect"; // stored with every lead (shared DB for both landings)

export const STUDIO = {
  nameHe: "ישראלביץ אדריכלים",
  logo: "ISRAELEVITZ",
  logoSub: "ARCHITECTS",
  site: "https://www.israelevitz.com",
};

export const LEGAL = {
  privacy: "https://www.israelevitz.com/%D7%9E%D7%93%D7%99%D7%A0%D7%99%D7%95%D7%AA-%D7%94%D7%A4%D7%A8%D7%98%D7%99%D7%95%D7%AA/",
  accessibility: "https://www.israelevitz.com/%D7%94%D7%A6%D7%94%D7%A8%D7%AA-%D7%A0%D7%92%D7%99%D7%A9%D7%95%D7%AA/",
};

const WA_NUMBER = "972542321340";
const WA_TEXT = "היי, הגעתי מהאתר ואשמח לשמוע על היתר בנייה באמצעות אדריכל מורשה להיתר";
export const WHATSAPP_URL = `https://wa.me/${WA_NUMBER}?text=${encodeURIComponent(WA_TEXT)}`;

// Form endpoint (Pages Function functions/api/lead.ts). Override with PUBLIC_LEAD_ENDPOINT;
// an empty value turns sending off (the form validates and goes straight to /thank-you/).
export const LEAD_ENDPOINT: string = import.meta.env.PUBLIC_LEAD_ENDPOINT ?? "/api/lead";

// WhatsApp click beacon (Pages Function functions/api/track.ts). Empty = clicks are not recorded.
export const TRACK_ENDPOINT: string = import.meta.env.PUBLIC_TRACK_ENDPOINT ?? "/api/track";

// Google Ads (same account and conversions as landing 1, as agreed with the agency). Production
// builds only: the preview build (PUBLIC_REVIEW=1) never loads gtag, so QA there cannot add
// conversions. PUBLIC_GTAG_* override the defaults.
const ADS_ON = import.meta.env.PUBLIC_REVIEW !== "1";
export const GTAG = {
  id: import.meta.env.PUBLIC_GTAG_ID ?? (ADS_ON ? "AW-18450488791" : ""),
  // Lead: fired on /thank-you/ once per submitted lead.
  conversionLabel: import.meta.env.PUBLIC_GTAG_CONVERSION ?? (ADS_ON ? "AW-18450488791/pTyMCK_y5MMdENe78N1E" : ""),
  // WhatsApp click (value as in the agency snippet).
  waConversion: import.meta.env.PUBLIC_GTAG_WA_CONVERSION ?? (ADS_ON ? "AW-18450488791/lCMbCLPU5scdENe78N1E" : ""),
  waValue: 1.0,
  currency: "ILS",
};

/** sessionStorage key: set by the form right before /thank-you/, consumed there once. */
export const LEAD_CONVERSION_KEY = "lp-lead-conversion";

/** Preview build: no Google Ads, a small "preview" note on system screens. */
export const REVIEW = import.meta.env.PUBLIC_REVIEW === "1";
