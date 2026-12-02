// Variant A: crossfading project slideshow with progress bars, parallax on scroll.
import { initMotion, reducedMotion } from "./motion";

const DURATION = 6.5; // seconds per slide

export function initHeroA() {
  const root = document.querySelector<HTMLElement>(".ha");
  if (!root || root.dataset.ready) return;
  root.dataset.ready = "1";
  const { gsap } = initMotion();
  const reduce = reducedMotion();

  const media = root.querySelector<HTMLElement>(".ha-media")!;
  const dots = [...root.querySelectorAll<HTMLButtonElement>(".ha-dot")];
  const countEl = root.querySelector<HTMLElement>(".ha-count-n");
  const capEl = root.querySelector<HTMLElement>(".ha-cap-text");
  const captions: string[] = [capEl?.textContent || ""];
  root.querySelectorAll<HTMLTemplateElement>("template.ha-tpl").forEach((t) => (captions[Number(t.dataset.i)] = t.dataset.caption || ""));

  let slides: HTMLElement[] = [media.querySelector<HTMLElement>(".ha-slide")!];
  let current = 0;
  let progress: gsap.core.Tween | null = null;
  let inView = true;

  // Hydrate the remaining slides after the page has loaded, so they never compete with the LCP image.
  const hydrate = () => {
    root.querySelectorAll<HTMLTemplateElement>("template.ha-tpl").forEach((t) => {
      const node = t.content.firstElementChild as HTMLElement;
      media.insertBefore(node, media.querySelector(".ha-scrim"));
      slides[Number(t.dataset.i)] = node;
      t.remove();
    });
  };

  const setDot = (i: number) =>
    dots.forEach((d, k) => {
      d.setAttribute("aria-pressed", String(k === i));
      d.style.setProperty("--p", "0");
    });

  const runProgress = () => {
    progress?.kill();
    const dot = dots[current];
    if (!dot || reduce) {
      dot?.style.setProperty("--p", "1");
      return;
    }
    const state = { p: 0 };
    progress = gsap.to(state, {
      p: 1,
      duration: DURATION,
      ease: "none",
      onUpdate: () => dot.style.setProperty("--p", String(state.p)),
      onComplete: () => go(current + 1),
      paused: !inView || document.hidden,
    });
  };

  function go(next: number) {
    if (slides.length < dots.length) return runProgress();
    next = (next + slides.length) % slides.length;
    if (next === current) return;
    const from = slides[current];
    const to = slides[next];
    current = next;
    setDot(next);
    if (countEl) countEl.textContent = String(next + 1).padStart(2, "0");
    if (capEl) {
      gsap.fromTo(capEl, { opacity: 0, y: 6 }, { opacity: 1, y: 0, duration: reduce ? 0 : 0.6, ease: "power2.out" });
      capEl.textContent = captions[next] || "";
    }
    from.classList.remove("is-active");
    from.setAttribute("aria-hidden", "true");
    to.classList.add("is-active");
    to.removeAttribute("aria-hidden");
    if (reduce) {
      gsap.set(from, { opacity: 0 });
      gsap.set(to, { opacity: 1 });
    } else {
      gsap.set(to, { zIndex: 1 });
      gsap.set(from, { zIndex: 0 });
      const img = to.querySelector("img");
      gsap.fromTo(to, { opacity: 0 }, { opacity: 1, duration: 1.4, ease: "power2.inOut", onComplete: () => gsap.set(from, { opacity: 0 }) });
      if (img) gsap.fromTo(img, { scale: 1.09 }, { scale: 1, duration: DURATION + 1.4, ease: "power1.out" });
    }
    runProgress();
  }

  dots.forEach((d, i) => d.addEventListener("click", () => go(i)));

  const start = () => {
    hydrate();
    runProgress();
  };
  if (document.readyState === "complete") setTimeout(start, 1200);
  else addEventListener("load", () => setTimeout(start, 1200), { once: true });

  // Pause when the hero is off screen or the tab is hidden.
  new IntersectionObserver(([e]) => {
    inView = e.isIntersecting;
    if (!progress) return;
    inView && !document.hidden ? progress.resume() : progress.pause();
  }).observe(root);
  document.addEventListener("visibilitychange", () => {
    if (!progress) return;
    document.hidden || !inView ? progress.pause() : progress.resume();
  });

  // Gentle parallax on scroll (desktop and tablet only).
  if (!reduce) {
    const mm = gsap.matchMedia();
    mm.add("(min-width: 1024px)", () => {
      gsap.to(media, { yPercent: 12, ease: "none", scrollTrigger: { trigger: root, start: "top top", end: "bottom top", scrub: true } });
      gsap.to(root.querySelector(".ha-copy"), { y: -60, opacity: 0.2, ease: "none", scrollTrigger: { trigger: root, start: "top top", end: "bottom top", scrub: true } });
    });
  }
}
