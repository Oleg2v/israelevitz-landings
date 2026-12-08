// Hero slideshow: facades of private houses designed by the studio (photos and project facts from
// israelevitz.com). Every line of text comes from the studio's permit page
// (israelevitz.com/אדריכל-מורשה-להיתר), word for word or as a fragment of a sentence there.
import type { ImageMetadata } from "astro";
import atariaVineyard from "../assets/projects/ataria-house-vineyard.jpg";
import monarchCantilever from "../assets/projects/monarch-house-cantilever.jpg";
import vectorCorner from "../assets/projects/vector-house-corner.jpg";
import veilDusk from "../assets/projects/veil-house-facade-dusk.jpg";

export type Shot = {
  src: ImageMetadata;
  alt: string;
  caption: string; // project name and place
  focus?: string; // object-position for tight crops (mobile)
};

/** Cinematic slideshow (the first one is the LCP image). */
export const heroA: Shot[] = [
  { src: atariaVineyard, alt: "בית פרטי חד־קומתי עם קירות זכוכית ופרגולת בטון, מול כרם ענבים במושב אמונים", caption: "ATARIA House · אמונים", focus: "50% 40%" },
  { src: monarchCantilever, alt: "בית פרטי: קומה עליונה מבטון הנשלחת בקונזולה מעל קומת הקרקע והבריכה", caption: "MONARCH House · מכבים–רעות", focus: "50% 35%" },
  { src: vectorCorner, alt: "בית פרטי דו־קומתי על מגרש פינתי: גג משופע כהה וחזית זכוכית דו־קומתית, בשעת ערב", caption: "VECTOR House · קיסריה", focus: "40% 45%" },
  { src: veilDusk, alt: "חזית בית פרטי עטופה בסבכה אורגנית מוארת מבפנים, בשעת ערב", caption: "VEIL House · ראשון לציון", focus: "50% 45%" },
];

/** H1 of the permit page, one visual line per item. */
export const TITLE = ["אדריכל מורשה להיתר", "לבניית בית פרטי"];

/** Lines under the title, one per slide (fragments of the page's intro and benefits). */
export const PHRASES = [
  "היתר בנייה במסלול מהיר",
  "לקצר את הדרך לתחילת הבנייה",
  "ודאות תכנונית וכלכלית גבוהה יותר",
  "ריכוז האחריות התכנונית והרישויית תחת קורת גג אחת",
];

export const TRUST = ["ניסיון אדריכלי של עשרות שנים", "הסמכה להנפקת היתרי בנייה", "בתים פרטיים ווילות בהתאמה אישית"];

/** The page's closing heading, and the last line of its FAQ. */
export const HERO_FORM = {
  title: "האם הפרויקט שלכם מתאים למסלול רישוי עצמי?",
  subtitle: "השאירו פרטים ונשמח לבחון עמכם את האפשרויות העומדות בפניכם לקידום היתר הבנייה.",
};
