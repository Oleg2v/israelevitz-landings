// Real projects from the studio website (israelevitz.com). Captions only state what the site states.
import type { ImageMetadata } from "astro";
import phKitchen from "../assets/projects/penthouse-jerusalem-kitchen.jpg";
import phStair from "../assets/projects/penthouse-jerusalem-stair.jpg";
import phLiving from "../assets/projects/penthouse-jerusalem-living.jpg";
import phLounge from "../assets/projects/penthouse-jerusalem-lounge.jpg";
import veilStair from "../assets/projects/veil-house-stair.jpg";
import veilLiving from "../assets/projects/veil-house-living.jpg";
import veilEvening from "../assets/projects/veil-house-evening.jpg";
import houseView from "../assets/projects/private-house-living-view.jpg";
import houseGlass from "../assets/projects/private-house-living-glass.jpg";

export type Shot = {
  src: ImageMetadata;
  alt: string;
  caption: string; // short project line, Hebrew
  focus?: string; // object-position for tight crops (mobile)
};

const PH = "פנטהאוז בירושלים";
const VEIL = "VEIL House · ראשון לציון";
const HOUSE = "בית פרטי";

export const shots = {
  phLiving: { src: phLiving, alt: "סלון בפנטהאוז בירושלים: קמין זכוכית, ספריית מדפים פתוחה ויציאה למרפסת", caption: PH, focus: "50% 55%" },
  phLounge: { src: phLounge, alt: "פינת ישיבה בפנטהאוז בירושלים עם קיר עץ, ספה נמוכה ווילונות שקופים", caption: PH, focus: "45% 60%" },
  phStair: { src: phStair, alt: "מדרגות מרחפות לצד קיר אבן בהיר בפנטהאוז בירושלים", caption: PH, focus: "38% 55%" },
  phKitchen: { src: phKitchen, alt: "אי מטבח משיש כהה ופינת אוכל בפנטהאוז בירושלים", caption: PH, focus: "50% 70%" },
  veilStair: { src: veilStair, alt: "מדרגות ספירלה שחורות בתוך מסך מוטות בבית VEIL", caption: VEIL, focus: "62% 55%" },
  veilLiving: { src: veilLiving, alt: "סלון פתוח לגינה עם שולחן זכוכית אובלי בבית VEIL", caption: VEIL, focus: "40% 60%" },
  veilEvening: { src: veilEvening, alt: "מבט ערב אל חלל המגורים של בית VEIL דרך קיר זכוכית ובריכת נוי", caption: VEIL, focus: "50% 50%" },
  houseView: { src: houseView, alt: "סלון בבית פרטי עם קירות זכוכית ונוף פתוח אל הגבעות", caption: HOUSE, focus: "55% 60%" },
  houseGlass: { src: houseGlass, alt: "חלל מגורים מואר בבית פרטי עם ספות לבנות וקירות זכוכית", caption: HOUSE, focus: "40% 60%" },
} satisfies Record<string, Shot>;

/** Variant A: cinematic slideshow (first one is the LCP image). */
export const heroA: Shot[] = [shots.houseView, shots.phLiving, shots.veilStair, shots.phKitchen];

/** Variant B: two collections switched by tabs. */
export const heroB = {
  penthouses: { label: "פנטהאוזים", items: [shots.phLiving, shots.phStair, shots.phLounge, shots.phKitchen] },
  houses: { label: "בתים פרטיים", items: [shots.houseView, shots.veilStair, shots.veilLiving, shots.houseGlass] },
};

export const TRUST = ["למעלה מ־20 שנות ניסיון", "אדריכלות ועיצוב פנים תחת קורת גג אחת", "פרויקטים שפורסמו ב־\u2068ArchDaily\u2069 וב־\u2068dwell\u2069"];
