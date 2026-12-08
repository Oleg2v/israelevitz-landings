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

  const phrases = [...root.querySelectorAll<HTMLElement>(".ha-phrase")];
  let phrase = 0;
  const nextPhrase = () => {
    if (phrases.length < 2) return;
    phrases[phrase].classList.remove("is-on");
    phrase = (phrase + 1) % phrases.length;
    phrases[phrase].classList.add("is-on");
  };

  let slides: HTMLElement[] = [media.querySelector<HTMLElement>(".ha-slide")!];
  let current = 0;
  let progress: gsap.core.Tween | null = null;
  let inView = true;
  let userPaused = false; // pause button or manual navigation
  let hold = false; // temporary: pointer/focus inside the form card
  const pauseBtn = root.querySelector<HTMLButtonElement>(".ha-pause");
  const shouldRun = () => inView && !document.hidden && !userPaused && !hold;
  const sync = () => {
    if (!progress) return;
    shouldRun() ? progress.resume() : progress.pause();
  };
  const setPaused = (p: boolean) => {
    userPaused = p;
    if (pauseBtn) {
      pauseBtn.setAttribute("aria-pressed", String(p));
      pauseBtn.setAttribute("aria-label", p ? "הפעלת מצגת התמונות" : "השהיית מצגת התמונות");
      pauseBtn.dataset.state = p ? "paused" : "playing";
    }
    sync();
  };

  // Hydrate the remaining slides after the page has loaded, so they never compete with the LCP image.
  let hydrated = false;
  const hydrate = () => {
    if (hydrated) return;
    hydrated = true;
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
      paused: !shouldRun(),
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
    nextPhrase(); // one line per slide
    if (countEl) countEl.textContent = String(next + 1).padStart(2, "0");
    if (capEl) {
      gsap.fromTo(capEl, { opacity: 0, y: 6 }, { opacity: 1, y: 0, duration: reduce ? 0 : 0.6, ease: "power2.out" });
      capEl.textContent = captions[next] || "";
    }
    gsap.set(from, { opacity: 1 }); // keep the outgoing slide visible until the new one has faded in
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
      if (img) gsap.fromTo(img, { scale: 1.05 }, { scale: 1, duration: DURATION + 1.4, ease: "power1.out" });
    }
    runProgress();
  }

  const choose = (i: number) => {
    setPaused(true); // the visitor took control: stop auto-advance
    hydrate(); // a choice made before the timed start below must still switch the slide
    go(i);
  };
  dots.forEach((d, i) => d.addEventListener("click", () => choose(i)));
  pauseBtn?.addEventListener("click", () => setPaused(!userPaused));
  // Never move the stage while someone is filling the form.
  const card = root.querySelector<HTMLElement>(".ha-card");
  card?.addEventListener("pointerenter", () => ((hold = true), sync()));
  card?.addEventListener("pointerleave", () => ((hold = card.contains(document.activeElement)), sync()));
  card?.addEventListener("focusin", () => ((hold = true), sync()));
  card?.addEventListener("focusout", (e) => {
    if (!card.contains((e as FocusEvent).relatedTarget as Node)) {
      hold = false;
      sync();
    }
  });

  const start = () => {
    hydrate();
    if (!progress) runProgress(); // an early dot choice may already have started it
  };
  // Replay a dot or pause tap made before this module had loaded (recorded by HeroA.astro).
  const pending = root.dataset.pending;
  delete root.dataset.pending;
  if (pending === "pause") setPaused(true);
  else if (pending != null && dots[Number(pending)]) choose(Number(pending));
  setTimeout(start, 900);

  // Pause when the hero is off screen or the tab is hidden.
  new IntersectionObserver(([e]) => {
    inView = e.isIntersecting;
    sync();
  }).observe(root);
  document.addEventListener("visibilitychange", sync);
  if (reduce) setPaused(true);

  // Gentle parallax on scroll (desktop and tablet only).
  if (!reduce) {
    const mm = gsap.matchMedia();
    mm.add("(min-width: 1024px)", () => {
      gsap.to(media, { yPercent: 12, ease: "none", scrollTrigger: { trigger: root, start: "top top", end: "bottom top", scrub: true } });
      gsap.to(root.querySelector(".ha-copy"), { y: -60, opacity: 0.2, ease: "none", scrollTrigger: { trigger: root, start: "top top", end: "bottom top", scrub: true } });
    });
  }
}
