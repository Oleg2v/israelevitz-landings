// Landing 2 (architecture & building permits): contact settings agreed with the agency,
// recorded ahead of the build. Same studio number as landing 1.

export const LANDING_ID = "architect"; // stored with every lead (shared DB for both landings)

export const PHONE = {
  display: "054-232-1340",
  intl: "972542321340", // wa.me and tel: links
  tel: "tel:+972542321340",
};

// The prefilled WhatsApp message is added with the landing texts.
export const WHATSAPP_URL = `https://wa.me/${PHONE.intl}`;

// Lead notification recipient (Pages env LEAD_EMAIL_TO on the production project).
export const LEAD_EMAIL_TO = "limor@israelevitz.com";
