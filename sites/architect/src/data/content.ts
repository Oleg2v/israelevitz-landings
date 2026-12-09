// Page content below the hero. Sentences come word for word from the studio's permit page
// (israelevitz.com/אדריכל-מורשה-להיתר; its blog list is left out), except the headings and lines the
// agency rewrote (benefits and stages titles, stages note, projects CTA, about title, contact title). Project names, places, areas and
// years come from the project pages on israelevitz.com; the photos are the studio's own.
import type { ImageMetadata } from "astro";
import atariaLawn from "../assets/projects/ataria-house-lawn.jpg";
import monarchTrees from "../assets/projects/monarch-house-trees.jpg";
import monarchCantilever from "../assets/projects/monarch-house-cantilever.jpg";
import monarchPool from "../assets/projects/monarch-house-pool.jpg";
import monarchSlope from "../assets/projects/monarch-house-slope.jpg";
import monarchGarden from "../assets/projects/monarch-house-garden.jpg";
import monarchSide from "../assets/projects/monarch-house-side.jpg";
import monarchEntry from "../assets/projects/monarch-house-entry.jpg";
import obsidianFront from "../assets/projects/obsidian-house-front.jpg";
import gelerenterStreet from "../assets/projects/gelerenter-house-street.jpg";
import incisionStreet from "../assets/projects/incision-house-street.jpg";
import eaveGarden from "../assets/projects/eave-house-garden.jpg";
import apertureStreet from "../assets/projects/aperture-house-street.jpg";
import mrFacade from "../assets/projects/mr-house-facade.jpg";
import veilNight from "../assets/projects/veil-house-facade-night.jpg";
import atariaVineyard from "../assets/projects/ataria-house-vineyard.jpg";
import vectorCorner from "../assets/projects/vector-house-corner.jpg";
import veilDusk from "../assets/projects/veil-house-facade-dusk.jpg";
import founderDan from "../assets/studio/founder-dan.jpg";
import founderHila from "../assets/studio/founder-hila.jpg";

export type Photo = { src: ImageMetadata; alt: string; caption?: string; focus?: string };
export type Fact = { k: string; v: string };
export type Case = {
  id: string;
  name: string;
  latin?: boolean; // the name is in Latin script
  place: string;
  lead?: string;
  points?: string[];
  facts: Fact[];
  photos: Photo[];
};
export type Card = {
  id: string;
  name: string;
  place: string;
  facts: string;
  line?: string;
  photos: Photo[]; // the first one leads; a lone card in a collection shows two
};
export type Collection = { id: string; label: string; case: Case; cards: Card[] };

const M2 = "מ״ר";

/** Opening section: the page's intro and its first heading. */
export const INTRO = {
  eyebrow: "מסלול רישוי עצמי",
  title: "היתר בנייה במסלול מהיר",
  quote: "הדרך להגשמת החזון האדריכלי של בית פרטי אינה חייבת להיות רצופה בתקופות המתנה ממושכות לקבלת היתר בנייה.",
  paragraphs: [
    "משרד ישראלביץ אדריכלים מציע ללקוחותיו אפשרות לקדם פרויקטים של בנייה פרטית במסלול רישוי עצמי, המשלב בין ניסיון אדריכלי של עשרות שנים לבין הסמכה להנפקת היתרי בנייה. השילוב מאפשר לצמצם את התלות בהליכי הרישוי הרגילים, לקצר את הדרך לתחילת הבנייה ולנהל את הפרויקט מתוך ודאות תכנונית וכלכלית גבוהה יותר.",
    "בשונה מהליך הרישוי הרגיל, שבו הסמכות להנפקת היתר בנייה נתונה לרשות הרישוי המקומית, אדריכל מורשה להיתר הוא בעל הסמכה מיוחדת המאפשרת לו להנפיק היתרי בנייה בעצמו, בכפוף להוראות החוק ולקבלת האישורים הנדרשים. מסלול רישוי באמצעות מורשה להיתר מתאים בעיקר למבנים בייעוד מגורים, כאשר התכנון עומד בהוראות התוכנית החלה ואינו מצריך שינוי שלה, בקשת הקלות או שימוש חורג, ובכפוף ליתר תנאי המסלול.",
  ],
  photo: { src: atariaLawn, alt: "בית פרטי חד־קומתי עם קירות זכוכית, פרגולת בטון ומדשאה, במושב אמונים", focus: "45% 55%" } as Photo,
};

export const BENEFITS = {
  eyebrow: "יתרונות",
  title: "היתרונות בעבודה עם אדריכל מורשה היתר!",
  lead: "מעבר לקיצור זמני היתר הבנייה, רישוי עצמי בבנייה מעניק לבעלי מגרשים וליזמים שורה של יתרונות בעלי משמעות לאורך הפרויקט:",
  steps: [
    { t: "חיסכון בזמן", d: "צמצום שלבי ההמתנה בהליכי הרישוי והתקדמות יעילה יותר לקראת הבנייה." },
    { t: "ודאות כלכלית", d: "צמצום החשיפה להוצאות הנלוות לעיכובים, ובהן עלויות מימון, שכירות והתייקרות עלויות הביצוע." },
    { t: "רציפות תכנונית", d: "תיאום בין הדרישות האדריכליות וההנדסיות של הפרויקט." },
    { t: "ניצול מיטבי של זכויות הבנייה", d: "גיבוש פתרונות אדריכליים הממצים את האפשרויות הקיימות במסגרת התוכנית החלה." },
    { t: "ניהול יעיל של הפרויקט", d: "ריכוז האחריות התכנונית והרישויית תחת קורת גג אחת." },
  ],
};

export const STAGES = {
  eyebrow: "מתי פונים",
  title: "שירות מורשה להיתר מתאים לשלבים שונים של הפרויקט",
  steps: [
    { t: "לפני רכישת מגרש ובחינת פוטנציאל הבנייה." },
    { t: "לקראת תכנון בית פרטי או וילה." },
    { t: "במסגרת פרויקט הריסת בית קיים ובניית בית חדש במקומו." },
    { t: "במהלך תכנון אדריכלי שכבר החל." },
    { t: "לאחר השלמת תוכניות אדריכליות." },
    { t: "כאשר הליך קבלת היתר הבנייה מתעכב ונבחנת האפשרות לעבור למסלול רישוי עצמי." },
  ],
  note: "גם אם בחרתם אדריכל או שיש לכם תוכניות מוכנות, אנחנו יכולים לקדם עבורכם את היתר הבנייה במהירות.",
};

export const PROJECTS = {
  eyebrow: "פרויקטים",
  title: "בתים פרטיים ווילות בהתאמה אישית",
  cta: "לבדיקת זכאות להיתר מהיר, השאירו פרטים ונחזור אליכם בהקדם",
};

export const COLLECTIONS: Collection[] = [
  {
    id: "houses",
    label: "בתים פרטיים",
    case: {
      id: "monarch-house",
      name: "MONARCH House",
      latin: true,
      place: "מכבים–רעות",
      facts: [
        { k: "שטח מגרש", v: `1,000 ${M2}` },
        { k: "שטח בנוי", v: `350 ${M2}` },
        { k: "שנת סיום", v: "2025" },
      ],
      photos: [
        { src: monarchTrees, alt: "בית MONARCH: קומה עליונה מבטון וחזית זכוכית, מעל קומת קרקע פתוחה אל הבריכה, מבעד לעצי הגינה", focus: "60% 45%" },
        { src: monarchCantilever, alt: "הקומה העליונה של בית MONARCH נשלחת בקונזולה מעל הבריכה וחלל הישיבה שמתחתיה", focus: "50% 40%" },
        { src: monarchPool, alt: "קומת הקרקע של בית MONARCH פתוחה אל בריכה ארוכה, מתחת לקומה העליונה המחופה עץ", focus: "50% 55%" },
        { src: monarchSlope, alt: "בית MONARCH על מגרש משופע, ממבט מהגינה התחתונה", focus: "40% 45%" },
        { src: monarchGarden, alt: "בית MONARCH ממבט מהגינה: עצים, מדשאה ושתי הקומות של הבית", focus: "45% 45%" },
        { src: monarchSide, alt: "חזית הבטון הארוכה של בית MONARCH לאורך הרחוב", focus: "60% 50%" },
        { src: monarchEntry, alt: "שביל הכניסה לבית MONARCH בין קירות בהירים ועצים", focus: "50% 55%" },
      ],
    },
    cards: [
      // the three houses of the hero slideshow come first, so every caption there has its card here
      {
        id: "ataria-house",
        name: "ATARIA House",
        place: "אמונים",
        facts: `מגרש 1,000 ${M2} · 236 ${M2} בנוי · 2025`,
        photos: [{ src: atariaVineyard, alt: "בית ATARIA באמונים: בית חד־קומתי עם קירות זכוכית ופרגולת בטון, מול כרם ענבים", focus: "50% 45%" }],
      },
      {
        id: "vector-house",
        name: "VECTOR House",
        place: "קיסריה",
        facts: `מגרש 600 ${M2} · 300 ${M2} בנוי · 2025`,
        photos: [{ src: vectorCorner, alt: "בית VECTOR בקיסריה על מגרש פינתי: גג משופע כהה וחזית זכוכית דו־קומתית, בשעת ערב", focus: "40% 45%" }],
      },
      {
        id: "veil-house",
        name: "VEIL House",
        place: "ראשון לציון",
        facts: `מגרש 500 ${M2} · 350 ${M2} בנוי · 2023`,
        photos: [{ src: veilDusk, alt: "חזית בית VEIL בראשון לציון עטופה בסבכה אורגנית מוארת מבפנים, בשעת ערב", focus: "50% 45%" }],
      },
      {
        id: "obsidian-house",
        name: "OBSIDIAN House",
        place: "קיסריה",
        facts: `מגרש 630 ${M2} · 400 ${M2} בנוי · 2022`,
        photos: [{ src: obsidianFront, alt: "חזית בית OBSIDIAN בקיסריה: מעטפת כהה וגאומטרית לצד קיר אבן בהיר", focus: "60% 45%" }],
      },
      {
        id: "gelerenter-house",
        name: "Gelerenter House",
        place: "אירוס",
        facts: `מגרש 500 ${M2} · 300 ${M2} בנוי · 2021`,
        photos: [{ src: gelerenterStreet, alt: "בית Gelerenter: תיבת בטון ופלדה כהה המונחת בהסטה מעל קומת הקרקע", focus: "50% 50%" }],
      },
      {
        id: "incision-house",
        name: "INCISION House",
        place: "קיסריה",
        facts: `מגרש 630 ${M2} · 400 ${M2} בנוי · 2022`,
        photos: [{ src: incisionStreet, alt: "חזית בית INCISION בקיסריה: נפח כהה לצד קיר לבן מחורר, ממבט מהרחוב", focus: "45% 50%" }],
      },
      {
        id: "eave-house",
        name: "EAVE House",
        place: "עומר",
        facts: `מגרש 600 ${M2} · 280 ${M2} בנוי · 2024`,
        photos: [{ src: eaveGarden, alt: "בית EAVE בעומר: גג בטון משופע, חזית זכוכית, קיר אבן וחיפוי עץ, מול גינה מדברית", focus: "50% 50%" }],
      },
      {
        id: "aperture-house",
        name: "APERTURE House",
        place: "תל אביב",
        facts: `מגרש 566 ${M2} · 400 ${M2} בנוי · 2023`,
        photos: [{ src: apertureStreet, alt: "חזית לבנה של בית APERTURE בתל אביב עם מסגרת פתוחה ועצים בחצר הקדמית", focus: "40% 45%" }],
      },
      {
        id: "mr-house",
        name: "MR House",
        place: "נחלת יהודה, ראשון לציון",
        facts: `מגרש 468 ${M2} · 300 ${M2} בנוי · 2020`,
        photos: [{ src: mrFacade, alt: "בית MR: קומה עליונה מבטון ועץ כהה מעל קומת קרקע מזוגגת, בשעת ערב", focus: "50% 50%" }],
      },
    ],
  },
];

export const ABOUT = {
  eyebrow: "המשרד",
  title: "משלבים ניסיון אדריכלי וסמכויות רישוי",
  paragraphs: [
    "עם עשרות שנות ניסיון בתכנון בתים פרטיים ווילות בהתאמה אישית, משרד ישראלביץ אדריכלים מביא עמו היכרות מעמיקה עם הליכי התכנון והבנייה, דרישות הרשויות והמורכבות הכרוכה בקידום פרויקטים של בנייה פרטית.",
    "הסמכת מורשה להיתר מרחיבה את המעטפת המקצועית של המשרד ומאפשרת לחבר בין איכות אדריכלית, חשיבה יצירתית ויעילות תהליכית, מבלי להתפשר על החזון האדריכלי ועל הסטנדרטים של הפרויקט.",
  ],
  people: [
    { name: "דני ישראלביץ׳", role: "אדריכל, בעלים", photo: { src: founderDan, alt: "דני ישראלביץ׳", focus: "50% 30%" } as Photo },
    { name: "הילה דינאי ישראלביץ", role: "אדריכלית, בעלים", photo: { src: founderHila, alt: "הילה דינאי ישראלביץ", focus: "50% 50%" } as Photo },
  ],
};

export const FAQ = {
  eyebrow: "שאלות נפוצות",
  title: "שאלות ותשובות",
  items: [
    {
      q: "מהו אדריכל מורשה להיתר?",
      a: "אדריכל מורשה להיתר הוא אדריכל רשוי בעל הסמכה מיוחדת מטעם רשם המהנדסים והאדריכלים, המאפשרת לו להנפיק היתרי בנייה בפרויקטים העומדים בתנאי החוק. הסמכה זו מאפשרת לצמצם את התלות בהליכי הרישוי הרגילים ולקצר את הדרך משלב התכנון לתחילת הבנייה.",
    },
    {
      q: "מי יכול להיות מורשה להיתר?",
      a: "אדריכל רשוי העומד בדרישות החוק מבחינת ותק, ניסיון מקצועי והיקף פעילות בתחום התכנון והרישוי, וקיבל הסמכה מתאימה מטעם רשם המהנדסים והאדריכלים. לא כל אדריכל רשוי מחזיק בסמכות להנפיק היתרי בנייה באופן עצמאי.",
    },
    {
      q: "כמה זמן לוקח להוציא היתר בנייה באמצעות אדריכל מורשה להיתר?",
      a: "משך קבלת היתר הבנייה תלוי במאפייני הפרויקט, במורכבות התכנון ובאישורים הנדרשים. היתר בנייה במסלול מהיר באמצעות מורשה להיתר עשוי לקצר משמעותית את זמני הרישוי בהשוואה למסלול הרגיל, אך לא ניתן להתחייב לפרק זמן אחיד לכל פרויקט.",
    },
    {
      q: "האם כל בית פרטי מתאים למסלול רישוי עצמי בבנייה?",
      a: "לא בהכרח. המסלול מתאים בעיקר למבנים בייעוד מגורים, כאשר התכנון תואם את הוראות התוכנית החלה ואינו מצריך הקלות, שימוש חורג או שינוי של התוכנית, ובכפוף ליתר תנאי החוק. במשרד ישראלביץ אדריכלים ניתן לבחון את מאפייני הפרויקט ואת התאמתו למסלול.",
    },
    {
      q: "האם ניתן לעבור למסלול רישוי עצמי כאשר היתר הבנייה מתעכב בוועדה המקומית?",
      a: "במקרים מסוימים ניתן לבחון מעבר למסלול רישוי באמצעות מורשה להיתר, גם לאחר שהחל הליך הרישוי הרגיל. האפשרות תלויה בשלב שבו נמצא הפרויקט, במצב הבקשה להיתר ובעמידה בתנאי החוק.",
    },
    {
      q: "האם היתר בנייה שהונפק על ידי מורשה להיתר שווה בתוקפו להיתר מהוועדה המקומית?",
      a: "כן. היתר בנייה שהונפק כדין על ידי אדריכל מורשה להיתר הוא היתר בנייה בעל תוקף חוקי, בדומה להיתר שהונפק במסגרת הליך הרישוי הרגיל.",
    },
    {
      q: "כיצד ניתן לבדוק אם הפרויקט שלי מתאים למסלול רישוי באמצעות מורשה להיתר?",
      a: "בין שאתם נמצאים לפני רכישת מגרש, בשלבי תכנון בית פרטי או במהלך הליכי הרישוי, ניתן לפנות למשרד ישראלביץ אדריכלים לבחינת התאמת הפרויקט למסלול. השאירו פרטים ונשמח לבחון עמכם את האפשרויות העומדות בפניכם לקידום היתר הבנייה.",
    },
  ],
};

export const CONTACT = {
  eyebrow: "בדיקת התאמה",
  title: "האם הפרויקט שלכם זכאי להיתר מהיר?",
  paragraphs: [
    "מתכננים לבנות בית פרטי, נמצאים בשלבי תכנון מתקדמים או מעוניינים לקצר את הליך קבלת היתר הבנייה?",
    "גם אם אינכם בטוחים שהפרויקט שלכם עומד בתנאים הנדרשים למסלול רישוי באמצעות מורשה להיתר, אנו מזמינים אתכם להשאיר פרטים. צוות המשרד יבחן עמכם את מאפייני הפרויקט, את האפשרויות העומדות בפניכם ואת התאמתו למסלול.",
  ],
  address: "ויקטור הוגו 17, תל אביב",
  photo: { src: veilNight, alt: "חזית בית VEIL בראשון לציון בשעת ערב: סבכה אורגנית מוארת וקומת קרקע מזוגגת", focus: "55% 50%" } as Photo,
};
