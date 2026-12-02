// Central landing configuration. Values that differ between the working and the
// production project come from build-time env (PUBLIC_*) or Pages env vars.

export const LANDING_ID = "design"; // stored with every lead (shared DB for both landings)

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
const WA_TEXT = "היי, הגעתי מהאתר ואשמח לשמוע על עיצוב פנים";
export const WHATSAPP_URL = `https://wa.me/${WA_NUMBER}?text=${encodeURIComponent(WA_TEXT)}`;

// Form endpoint (Pages Function, stage 2). Until it exists the form validates and goes to /thank-you/.
export const LEAD_ENDPOINT = import.meta.env.PUBLIC_LEAD_ENDPOINT || "";

// Google Ads (agency code to be provided). Empty = gtag is not loaded.
export const GTAG = {
  id: import.meta.env.PUBLIC_GTAG_ID || "", // e.g. "AW-XXXXXXXXX"
  conversionLabel: import.meta.env.PUBLIC_GTAG_CONVERSION || "", // e.g. "AW-XXXXXXXXX/abcDEF"
};

export const REVIEW = import.meta.env.PUBLIC_REVIEW === "1";
