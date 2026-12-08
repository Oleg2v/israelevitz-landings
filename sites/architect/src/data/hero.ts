// Hero slideshow: facades of private houses built by the studio (photos and facts from the
// project pages on israelevitz.com). Lines under the title come from the permit page itself.
import type { ImageMetadata } from "astro";
import atariaVineyard from "../assets/projects/ataria-house-vineyard.jpg";
import monarchCantilever from "../assets/projects/monarch-house-cantilever.jpg";
import vectorCorner from "../assets/projects/vector-house-corner.jpg";
import veilDusk from "../assets/projects/veil-house-facade-dusk.jpg";

export type Shot = {
  src: ImageMetadata;
  alt: string;
  caption: string; // short project line, Hebrew
  focus?: string; // object-position for tight crops (mobile)
};

/** Variant A: cinematic slideshow (first one is the LCP image). */
export const heroA: Shot[] = [
  { src: atariaVineyard, alt: "בית פרטי חד־קומתי עם קירות זכוכית ופרגולה, מול כרם ענבים במושב אמונים", caption: "ATARIA House · אמונים", focus: "50% 45%" },
  { src: monarchCantilever, alt: "בית פרטי ממבט מהגינה: קומה עליונה מבטון הנשלחת בקונזולה מעל קומת הקרקע והבריכה", caption: "MONARCH House · מכבים–רעות", focus: "60% 40%" },
  { src: vectorCorner, alt: "בית פרטי דו־קומתי על מגרש פינתי: גג משופע כהה וחזית זכוכית דו־קומתית, בשעת ערב", caption: "VECTOR House · קיסריה", focus: "40% 45%" },
  { src: veilDusk, alt: "חזית בית פרטי עטופה בסבכה אורגנית מוארת מבפנים, בשעת ערב", caption: "VEIL House · ראשון לציון", focus: "55% 45%" },
];

/** H1 of the client's permit page, one visual line per item. */
export const TITLE = ["אדריכל מורשה להיתר", "לבניית בית פרטי"];

/** Lines under the title (one per slide), quoted from the permit page. */
export const PHRASES = [
  "היתר בנייה במסלול מהיר",
  "ניסיון אדריכלי של עשרות שנים לצד הסמכה להנפקת היתרי בנייה",
  "ריכוז האחריות התכנונית והרישויית תחת קורת גג אחת",
  "ודאות תכנונית וכלכלית גבוהה יותר",
];

export const TRUST = ["עשרות שנות ניסיון בתכנון בתים פרטיים", "הסמכה להנפקת היתרי בנייה", "פרויקטים שפורסמו ב־⁨ArchDaily⁩ וב־⁨dwell⁩"];

export const HERO_FORM = {
  title: "האם הפרויקט שלכם מתאים למסלול רישוי עצמי?",
  subtitle: "השאירו פרטים לקבלת מידע נוסף ולבחינת התאמת הפרויקט שלכם למסלול",
};
