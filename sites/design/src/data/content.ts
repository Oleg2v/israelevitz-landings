// Page content below the hero. Every fact comes from the studio's own website (israelevitz.com):
// project pages, the penthouse and private-house design pages, the About page and the press pages.
// Lines are condensed from the published texts; nothing here is invented.
import type { ImageMetadata } from "astro";
import phLiving from "../assets/projects/penthouse-jerusalem-living.jpg";
import phLibrary from "../assets/projects/penthouse-jerusalem-library.jpg";
import phDining from "../assets/projects/penthouse-jerusalem-dining.jpg";
import phKitchen from "../assets/projects/penthouse-jerusalem-kitchen.jpg";
import phRoof from "../assets/projects/penthouse-jerusalem-roof.jpg";
import phBedroom from "../assets/projects/penthouse-jerusalem-bedroom.jpg";
import wKitchen from "../assets/projects/w-apartment-kitchen.jpg";
import wLiving from "../assets/projects/w-apartment-living.jpg";
import veilLiving from "../assets/projects/veil-house-living.jpg";
import veilKitchen from "../assets/projects/veil-house-kitchen.jpg";
import veilEvening from "../assets/projects/veil-house-evening.jpg";
import veilSpiral from "../assets/projects/veil-house-spiral.jpg";
import veilBedroom from "../assets/projects/veil-house-bedroom.jpg";
import phStoneStair from "../assets/projects/penthouse-jerusalem-stone-stair.jpg";
import phRoofKitchen from "../assets/projects/penthouse-jerusalem-roof-kitchen.jpg";
import obsidianLiving from "../assets/projects/obsidian-house-living.jpg";
import auraLiving from "../assets/projects/aura-house-living.jpg";
import lumaKitchen from "../assets/projects/luma-house-kitchen.jpg";
import mytheraBedroom from "../assets/projects/mythera-house-bedroom.jpg";
import founderDan from "../assets/studio/founder-dan.jpg";
import founderHila from "../assets/studio/founder-hila.jpg";

export type Photo = { src: ImageMetadata; alt: string; caption?: string; focus?: string };
export type Fact = { k: string; v: string };
export type Case = {
  id: string;
  name: string;
  latin?: boolean; // the name is in Latin script
  place: string;
  lead: string;
  points: string[];
  facts: Fact[];
  photos: Photo[];
};
export type Card = {
  id: string;
  name: string;
  place: string;
  facts: string;
  line: string;
  photos: Photo[]; // the first one leads; a lone card in a collection shows two
};
export type Collection = { id: string; label: string; case: Case; cards: Card[] };

const M2 = "מ״ר";

export const PROJECTS = {
  eyebrow: "פרויקטים נבחרים",
  title: "בתים שתוכננו סביב האנשים שגרים בהם",
  lead: "פנטהאוזים, דירות ובתים פרטיים שבהם האדריכלות ועיצוב הפנים תוכננו יחד, כשפה אחת לבית כולו.",
};

export const COLLECTIONS: Collection[] = [
  {
    id: "penthouses",
    label: "פנטהאוזים ודירות",
    case: {
      id: "jerusalem-penthouse",
      name: "פנטהאוז דופלקס בירושלים",
      place: "מתחם פארק המסילה, ירושלים",
      lead: "איחדנו דירת פנטהאוז ודירה נוספת לבית רחב ידיים בן שתי קומות, עבור משפחה של תושבי חוץ: מרחב שמרגיש חי, נוח ונושם סביב השנה, ולא רק ״דירת נופש״ שמחכה לבעליה.",
      points: [
        "חלל ציבורי פתוח שמחבר בין המטבח, פינת האוכל והסלון",
        "ספריית מתכת מרחפת עם קמין אתנול, שמחלקת את החלל בלי לחסום את האור והנוף",
        "עץ אלון טבעי, אבן טאג׳ מאהל ופרקט רחב, בפלטה רגועה ועל־זמנית",
        "קומת גג עם בריכה, מטבח חוץ ופינות ישיבה מוצלות מול נוף ירושלים",
      ],
      facts: [
        { k: "סוג", v: "פנטהאוז דופלקס" },
        { k: "היקף", v: "תכנון אדריכלי ועיצוב פנים" },
      ],
      photos: [
        { src: phDining, alt: "פינת אוכל עגולה לצד גרם מדרגות מרחף עם מעקה כבלים", caption: "פינת האוכל והמדרגות" },
        { src: phLiving, alt: "סלון הפנטהאוז: ספריית מתכת מרחפת עם קמין אתנול ויציאה למרפסת", caption: "ספריית המתכת והקמין" },
        { src: phLibrary, alt: "ספריית נגרות כהה עד התקרה עם תאורת לד נסתרת בכל תא", caption: "חדר הלימוד" },
        { src: phKitchen, alt: "מטבח עם אי מרכזי משיש כהה ושולחן אוכל ארוך", caption: "מטבח לאירוח" },
        { src: phRoof, alt: "בריכה על הגג עם דק עץ וצמחייה מול נוף ירושלים", caption: "קומת הגג" },
        { src: phBedroom, alt: "חדר שינה עם קיר מרופד, תאורה עקיפה ווילונות שקופים", caption: "חדר שינה" },
      ],
    },
    cards: [
      {
        id: "w-apartment",
        name: "W Apartment",
        place: "מגדל \u2068W PRIME\u2069, תל אביב",
        facts: `140 ${M2} · 2017`,
        line: "דירה במגדל מגורים: קיר ארונות כהה, פרקט עץ ונוף העיר מכל חלון.",
        photos: [
          { src: wLiving, alt: "סלון בדירה במגדל W PRIME עם חלון רחב אל נוף תל אביב", focus: "50% 55%" },
          { src: wKitchen, alt: "מטבח בדירה במגדל W PRIME: קיר ארונות שחור ואי מטבח", focus: "50% 55%" },
        ],
      },
    ],
  },
  {
    id: "houses",
    label: "בתים פרטיים",
    case: {
      id: "veil-house",
      name: "VEIL House",
      latin: true,
      place: "ראשון לציון",
      lead: "בית למשפחה עם שישה ילדים: קומת קרקע שקופה ופתוחה אל הגינה, וקומה עליונה מוגנת שבה סבכה אורגנית וחצרות פרטיות שומרות על פרטיות.",
      points: [
        "בטון חשוף, זכוכית, פלדה ועץ, כשפה חומרית אחת מבפנים ומבחוץ",
        "גרם מדרגות ספירלי שיוצר מוקד פיסולי בין המפלסים",
        "בריכת שיקוף עם עץ במרכזה, שנראית מהסלון",
      ],
      facts: [
        { k: "שטח בנוי", v: `350 ${M2}` },
        { k: "שנת סיום", v: "2023" },
      ],
      photos: [
        { src: veilKitchen, alt: "מטבח ושולחן אוכל ארוך, ומאחוריהם גרם מדרגות ספירלי", caption: "מטבח ופינת אוכל" },
        { src: veilLiving, alt: "סלון פתוח לגינה עם שולחן זכוכית אובלי ותקרת בטון חשוף", caption: "חלל המגורים" },
        { src: veilSpiral, alt: "מבט מלמטה אל גרם המדרגות הספירלי בתוך מסך מוטות", caption: "המדרגות הספירליות" },
        { src: veilBedroom, alt: "חדר שינה עם קיר זכוכית, ומאחוריו הסבכה האורגנית וצמחיית החצר הפרטית", caption: "חדר שינה מול החצר הפרטית" },
        { src: veilEvening, alt: "מבט ערב אל חלל המגורים דרך קיר זכוכית ובריכת שיקוף", caption: "בריכת השיקוף בערב" },
      ],
    },
    cards: [
      {
        id: "obsidian-house",
        name: "OBSIDIAN House",
        place: "קיסריה",
        facts: `400 ${M2} · 2022`,
        line: "קיר עץ אגוז, אבן כהה ומתכת, בצבעוניות מונוכרומטית.",
        photos: [{ src: obsidianLiving, alt: "סלון עם קיר עץ אגוז וספות אפורות בבית OBSIDIAN", focus: "55% 55%" }],
      },
      {
        id: "aura-house",
        name: "AURA House",
        place: "בית הכרם, ירושלים",
        facts: `745 ${M2} · 2024`,
        line: "אבן טבעית, משטחים מינרליים, מתכת, זכוכית ואמנות.",
        photos: [{ src: auraLiving, alt: "חלל מגורים פתוח עם ספות בהירות, מטבח כהה ומחיצת רפפות בבית AURA", focus: "50% 55%" }],
      },
      {
        id: "luma-house",
        name: "LUMA House",
        place: "עין איילה",
        facts: `500 ${M2} · 2018`,
        line: "בטון, עץ טיק וזכוכית, באור טבעי שמשתנה לאורך היום.",
        photos: [{ src: lumaKitchen, alt: "מטבח עם אי כהה וקיר עץ, פתוח אל החצר בבית LUMA", focus: "55% 55%" }],
      },
      {
        id: "mythera-house",
        name: "MYTHERA House",
        place: "סביון",
        facts: `500 ${M2} · 2024`,
        line: "אבן, זכוכית ומתכת בגוונים מאופקים, סביב חצר משפחתית.",
        photos: [{ src: mytheraBedroom, alt: "חדר שינה עם קיר שיש בדוגמת עורקים שחור־לבן בבית MYTHERA", focus: "50% 50%" }],
      },
    ],
  },
];

export const APPROACH = {
  eyebrow: "הגישה שלנו",
  title: "בית שמרגיש נכון, לא רק נראה מרשים",
  quote: "ההבדל טמון בפרטים הקטנים: גוון העץ, המרקם של האבן, התאורה שמעל פינת האוכל.",
  lead: "המטרה אינה ליצור בתים שנראים זהים, אלא להעניק לכל בית אופי משלו, בהתאם לטעם האישי ולאורח החיים של הדיירים.",
  photo: { src: phStoneStair, alt: "גרם מדרגות מרחף לצד קיר אבן טבעית ומעקה כבלים דקים, באור טבעי", focus: "62% 50%" } as Photo,
  principles: [
    { t: "אור ונוף", d: "פתחים וחלונות גבוהים שמכניסים אור טבעי ומחברים את הבית אל הנוף והסביבה." },
    { t: "חומרים טבעיים", d: "עץ, אבן, זכוכית, מתכת ובטון. המפגש בין חומרים בעלי אופי שונה מעניק לחלל עומק." },
    { t: "נגרות בהתאמה אישית", d: "אחסון אינטגרלי וארונות בקו אחיד שמפחיתים עומס חזותי, בלי להתפשר על נוחות." },
    { t: "שכבות של אור", d: "פרופילים שקועים, לד נסתר ותאורה ממוקדת, שנבחרים לפי איכות האור והשימוש בחלל." },
  ],
};

export const PROCESS = {
  eyebrow: "תהליך העבודה",
  title: "איך אנחנו עובדים",
  lead: "אדריכלות ועיצוב פנים תחת קורת גג אחת: מהרעיון הראשון, דרך התכנון ועד הליווי בביצוע.",
  steps: [
    { t: "הקשבה", d: "מכירים אתכם: הצרכים, ההעדפות והשאיפות, איך נראה היום שלכם, האירוח והתחביבים." },
    { t: "תפיסה עיצובית", d: "מתגבשת שפה אחת לבית כולו: חלוקת החללים, החומרים, הצבעים והתאורה." },
    { t: "תכנון מפורט", d: "תכנון דקדקני, עד פרטי הנגרות, שמאפשר עבודה מהירה ומדויקת בשטח עם מינימום שינויים." },
    { t: "ליווי עד המפתח", d: "ליווי מקצועי במהלך הביצוע ובבחירת חומרי הגמר, וכשנדרש גם מול הרשויות וההיתרים." },
  ],
};

export const ABOUT = {
  eyebrow: "הסטודיו",
  title: "דן והילה ישראלביץ",
  /** the agency's wording: a headline and its subline (they sent them split by an asterisk) */
  motto: ["כשהפרקטיות פוגשת אסתטיקה נוצרת תרבות מגורים", "החופש לחיות, היופי שבעיצוב, האיזון ביניהם"],
  paragraphs: [
    "תהליכי עבודה הדוקים מתורגמים לתכנון מקצועי ומדויק, ולרצף אחד בין האדריכלות לעיצוב הפנים, תחת קורת גג אחת, עם מענה וליווי לאורך כל הדרך.",
  ],
  people: [
    { name: "דני ישראלביץ׳", role: "אדריכל, בעלים", photo: { src: founderDan, alt: "דני ישראלביץ׳", focus: "50% 30%" } as Photo },
    { name: "הילה דינאי ישראלביץ", role: "אדריכלית, בעלים", photo: { src: founderHila, alt: "הילה דינאי ישראלביץ", focus: "50% 50%" } as Photo },
  ],
  pressLabel: "פרויקטים של הסטודיו פורסמו ב־",
  press: ["The New York Times", "dwell", "ArchDaily", "Domus", "Archello", "גלובס", "TheMarker", "ynet"],
  tv: "בטלוויזיה: ״הבתים היפים בישראל״, ״על הסט עם נועה תשבי״",
  award: "Luxury Lifestyle Awards 2022 · Architect Studio, Israel",
};

export const CONTACT = {
  eyebrow: "שיחת ייעוץ",
  title: "תכנון חווית המגורים שלכם מתחילה בשיחה",
  lead: "השאירו פרטים ונחזור אליכם בהקדם, או כתבו לנו בוואטסאפ.",
  address: "ויקטור הוגו 17, תל אביב",
  photo: { src: phRoofKitchen, alt: "מטבח חוץ מתחת לפרגולה בקומת הגג של הפנטהאוז בירושלים", focus: "56% 62%" } as Photo,
};
