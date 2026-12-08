// Behaviour for the sections below the hero: project tabs, swipeable galleries,
// the floating WhatsApp button and gentle scroll reveals (motion is loaded lazily).

const rtl = () => document.documentElement.dir === "rtl";

/* ---------------- tabs ---------------- */
function initTabs(list: HTMLElement) {
  const tabs = [...list.querySelectorAll<HTMLButtonElement>('[role="tab"]')];
  const panel = (t: HTMLElement) => document.getElementById(t.getAttribute("aria-controls") || "");
  const select = (tab: HTMLButtonElement, focus = false) => {
    for (const t of tabs) {
      const on = t === tab;
      t.setAttribute("aria-selected", String(on));
      t.tabIndex = on ? 0 : -1;
      const p = panel(t);
      if (p) p.hidden = !on;
    }
    if (focus) tab.focus();
    const p = panel(tab);
    p?.querySelectorAll<HTMLElement>("[data-gallery]").forEach(syncGallery);
    // newly shown content changes the page height
    (window as unknown as { ScrollTrigger?: { refresh: () => void } }).ScrollTrigger?.refresh();
  };
  list.addEventListener("click", (e) => {
    const tab = (e.target as Element).closest<HTMLButtonElement>('[role="tab"]');
    if (tab && tab.getAttribute("aria-selected") !== "true") select(tab);
  });
  list.addEventListener("keydown", (e) => {
    const i = tabs.indexOf(document.activeElement as HTMLButtonElement);
    if (i < 0) return;
    const fwd = rtl() ? "ArrowLeft" : "ArrowRight";
    const back = rtl() ? "ArrowRight" : "ArrowLeft";
    let n = -1;
    if (e.key === fwd) n = (i + 1) % tabs.length;
    else if (e.key === back) n = (i - 1 + tabs.length) % tabs.length;
    else if (e.key === "Home") n = 0;
    else if (e.key === "End") n = tabs.length - 1;
    if (n < 0) return;
    e.preventDefault();
    select(tabs[n], true);
  });
}

/* ---------------- galleries ---------------- */
const pad = (n: number) => String(n).padStart(2, "0");

function galleryState(track: HTMLElement) {
  const slides = [...track.children] as HTMLElement[];
  const max = track.scrollWidth - track.clientWidth;
  const pos = Math.abs(track.scrollLeft); // RTL scrollLeft runs from 0 to negative values
  let idx = 0;
  if (slides.length > 1) {
    const step = slides[1].offsetWidth + parseFloat(getComputedStyle(track).columnGap || "0");
    idx = max - pos < 4 ? slides.length - 1 : Math.round(pos / Math.max(step, 1));
  }
  return { slides, max, pos, idx: Math.min(Math.max(idx, 0), slides.length - 1) };
}

function syncGallery(root: HTMLElement) {
  const track = root.querySelector<HTMLElement>(".case-track");
  if (!track) return;
  const { slides, max, pos, idx } = galleryState(track);
  const n = root.querySelector(".case-count-n");
  if (n) n.textContent = pad(idx + 1);
  const prev = root.querySelector<HTMLButtonElement>('[data-dir="prev"]');
  const next = root.querySelector<HTMLButtonElement>('[data-dir="next"]');
  if (prev) prev.disabled = pos < 4;
  if (next) next.disabled = max - pos < 4 || slides.length < 2;
}

function initGallery(root: HTMLElement) {
  const track = root.querySelector<HTMLElement>(".case-track");
  if (!track) return;
  let raf = 0;
  track.addEventListener(
    "scroll",
    () => {
      cancelAnimationFrame(raf);
      raf = requestAnimationFrame(() => syncGallery(root));
    },
    { passive: true },
  );
  root.addEventListener("click", (e) => {
    const btn = (e.target as Element).closest<HTMLButtonElement>("[data-dir]");
    if (!btn || btn.disabled) return;
    const { slides, idx } = galleryState(track);
    const to = slides[Math.min(Math.max(idx + (btn.dataset.dir === "next" ? 1 : -1), 0), slides.length - 1)];
    if (!to) return;
    const reduce = matchMedia("(prefers-reduced-motion: reduce)").matches;
    // Scroll only the track, never the page: offset of the target slide from the track's start edge.
    const tr = track.getBoundingClientRect();
    const sr = to.getBoundingClientRect();
    const padStart = parseFloat(getComputedStyle(track).paddingInlineStart || "0");
    const delta = rtl() ? sr.right - (tr.right - padStart) : sr.left - (tr.left + padStart);
    track.scrollBy({ left: delta, behavior: reduce ? "auto" : "smooth" });
  });
  syncGallery(root);
  addEventListener("resize", () => syncGallery(root), { passive: true });
}

export function initProjects() {
  document.querySelectorAll<HTMLElement>("[data-tabs]").forEach(initTabs);
  document.querySelectorAll<HTMLElement>("[data-gallery]").forEach(initGallery);
}

/* ---------------- floating WhatsApp ---------------- */
// Never cover a control: any link, button, field or tab under the floating button hides it.
const CONTROL = 'a[href], button, input, select, textarea, label, [role="tab"], [tabindex]:not([tabindex="-1"])';

export function initFloatingWhatsApp() {
  const wrap = document.querySelector<HTMLElement>("[data-fwa]");
  if (!wrap || !("IntersectionObserver" in window)) return;
  const hero = document.querySelector(".ha, .hb");
  // Hidden wherever a WhatsApp button is already on screen: the hero, the call-to-action rows,
  // the contact block and the footer.
  const blockers = [hero, ...document.querySelectorAll(".cta"), document.getElementById("contact"), document.querySelector(".foot")].filter(
    Boolean,
  ) as Element[];
  const visible = new Set<Element>();
  let covering = false;
  const apply = () => wrap.classList.toggle("is-on", visible.size === 0 && !covering);

  const io = new IntersectionObserver(
    (entries) => {
      for (const e of entries) e.isIntersecting ? visible.add(e.target) : visible.delete(e.target);
      apply();
    },
    { rootMargin: "0px 0px -15% 0px" },
  );
  blockers.forEach((el) => io.observe(el));

  const overControl = () => {
    const r = wrap.getBoundingClientRect(); // layout box, unaffected by the show/hide transform
    if (!r.width || getComputedStyle(wrap).display === "none") return false;
    const pts = [
      [r.left + 6, r.top + 4],
      [r.right - 6, r.top + 4],
      [r.left + 6, r.bottom - 4],
      [r.right - 6, r.bottom - 4],
      [(r.left + r.right) / 2, (r.top + r.bottom) / 2],
    ];
    for (const [x, y] of pts) {
      for (const el of document.elementsFromPoint(x, y)) {
        if (wrap.contains(el) || el.closest("#rv-root")) continue;
        if (el.closest(CONTROL)) return true;
        break; // only the topmost page element under this point matters
      }
    }
    return false;
  };
  let raf = 0;
  const check = () => {
    cancelAnimationFrame(raf);
    raf = requestAnimationFrame(() => {
      const next = overControl();
      if (next !== covering) {
        covering = next;
        apply();
      }
    });
  };
  addEventListener("scroll", check, { passive: true });
  addEventListener("resize", check, { passive: true });
  check();
}

/* ---------------- reveals ---------------- */
export async function initReveal() {
  if (matchMedia("(prefers-reduced-motion: reduce)").matches) return;
  const els = [...document.querySelectorAll<HTMLElement>("[data-reveal]")].filter((el) => {
    const r = el.getBoundingClientRect();
    return r.height > 0 && r.top > innerHeight * 0.95; // only what is still below the fold
  });
  if (!els.length) return;
  const { initMotion } = await import("./motion");
  const { gsap, ScrollTrigger } = initMotion();
  gsap.set(els, { opacity: 0, y: 28 });
  ScrollTrigger.batch(els, {
    start: "top 90%",
    once: true,
    interval: 0.1,
    batchMax: 4,
    onEnter: (batch) => {
      // After a fast fling, blocks already scrolled past appear at once; only what is on screen animates.
      const onScreen = batch.filter((el) => el.getBoundingClientRect().bottom > 0);
      const passed = batch.filter((el) => !onScreen.includes(el));
      if (passed.length) gsap.set(passed, { opacity: 1, y: 0, overwrite: true });
      gsap.to(onScreen, { opacity: 1, y: 0, duration: 0.9, ease: "power3.out", stagger: 0.08, overwrite: true });
    },
  });
  // Anything a jump (anchor link, find-in-page) skips past is shown at once.
  let pending = false;
  addEventListener(
    "scroll",
    () => {
      if (pending) return;
      pending = true;
      requestAnimationFrame(() => {
        pending = false;
        for (const el of els) if (el.style.opacity === "0" && el.getBoundingClientRect().bottom < 0) gsap.set(el, { opacity: 1, y: 0 });
      });
    },
    { passive: true },
  );
}
