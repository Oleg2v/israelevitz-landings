// Variant B: collection tabs (penthouses / private houses), arrow + swipe navigation,
// clip-path wipe between shots, gentle autoplay that stops on interaction.
import { initMotion, reducedMotion } from "./motion";

const AUTOPLAY = 6000;

export function initHeroB() {
  const root = document.querySelector<HTMLElement>(".hb");
  if (!root || root.dataset.ready) return;
  root.dataset.ready = "1";
  const { gsap } = initMotion();
  const reduce = reducedMotion();

  const frame = root.querySelector<HTMLElement>(".hb-frame")!;
  const tabs = [...root.querySelectorAll<HTMLButtonElement>(".hb-tab")];
  const countN = root.querySelector<HTMLElement>(".hb-count-n");
  const countT = root.querySelector<HTMLElement>(".hb-count-t");
  const capEl = root.querySelector<HTMLElement>(".hb-cap-text");
  const curtain = root.querySelector<HTMLElement>(".hb-curtain");

  type Item = { el?: HTMLElement; tpl?: HTMLTemplateElement; caption: string };
  const groups: Record<string, Item[]> = {};
  const firstShot = frame.querySelector<HTMLElement>(".hb-shot")!;
  groups.penthouses = [{ el: firstShot, caption: capEl?.textContent || "" }];
  frame.querySelectorAll<HTMLTemplateElement>("template.hb-tpl").forEach((t) => {
    const g = t.dataset.group!;
    (groups[g] ||= [])[Number(t.dataset.i)] = { tpl: t, caption: t.dataset.caption || "" };
  });

  let group = "penthouses";
  let index = 0;
  let busy = false;
  let timer = 0;
  let userTouched = false;
  let pending: [string, number, number] | null = null; // last request made during a transition

  const materialize = (it: Item) => {
    if (it.el) return it.el;
    const node = it.tpl!.content.firstElementChild!.cloneNode(true) as HTMLElement;
    frame.insertBefore(node, curtain);
    it.el = node;
    it.tpl!.remove();
    return node;
  };
  const current = () => groups[group][index].el!;

  function show(nextGroup: string, nextIndex: number, dir = 1) {
    if (busy) {
      pending = [nextGroup, nextIndex, dir];
      return;
    }
    const list = groups[nextGroup];
    nextIndex = (nextIndex + list.length) % list.length;
    if (nextGroup === group && nextIndex === index) return;
    const from = current();
    const to = materialize(list[nextIndex]);
    group = nextGroup;
    index = nextIndex;

    tabs.forEach((t) => t.setAttribute("aria-selected", String(t.dataset.group === group)));
    frame.setAttribute("aria-labelledby", `hb-tab-${group}`);
    if (countN) countN.textContent = String(index + 1).padStart(2, "0");
    if (countT) countT.textContent = String(list.length).padStart(2, "0"); // collections can differ in length
    if (capEl) capEl.textContent = list[index].caption;

    gsap.set(from, { opacity: 1 }); // keep the outgoing shot visible under the wipe
    from.classList.remove("is-active");
    from.setAttribute("aria-hidden", "true");
    to.classList.add("is-active");
    to.removeAttribute("aria-hidden");

    if (reduce) {
      gsap.set(from, { opacity: 0 });
      gsap.set(to, { opacity: 1, clipPath: "none" });
      return;
    }
    busy = true;
    // RTL: "next" wipes in from the left edge, "previous" from the right.
    const startClip = dir > 0 ? "inset(0% 0% 0% 100%)" : "inset(0% 100% 0% 0%)";
    gsap.set(to, { opacity: 1, zIndex: 1, clipPath: startClip });
    gsap.set(from, { zIndex: 0 });
    const img = to.querySelector("img");
    const tl = gsap.timeline({
      onComplete: () => {
        gsap.set(from, { opacity: 0, clearProps: "transform" });
        gsap.set(to, { clearProps: "clipPath,zIndex" });
        busy = false;
        if (pending) {
          const [g, i, d] = pending;
          pending = null;
          show(g, i, d);
        }
      },
    });
    tl.to(to, { clipPath: "inset(0% 0% 0% 0%)", duration: 1.1, ease: "expo.inOut" }, 0)
      .fromTo(img, { scale: 1.15 }, { scale: 1, duration: 1.6, ease: "expo.out" }, 0)
      .to(from.querySelector("img"), { scale: 1.06, duration: 1.1, ease: "expo.inOut" }, 0);
    if (capEl) tl.fromTo(capEl, { opacity: 0, y: 8 }, { opacity: 1, y: 0, duration: 0.6, ease: "power2.out" }, 0.45);
  }

  const schedule = () => {
    clearTimeout(timer);
    if (reduce || userTouched) return;
    timer = window.setTimeout(() => {
      if (!document.hidden && inView) show(group, index + 1, 1);
      schedule();
    }, AUTOPLAY);
  };
  const touched = () => {
    userTouched = true;
    clearTimeout(timer);
  };

  tabs.forEach((t) =>
    t.addEventListener("click", () => {
      touched();
      if (t.dataset.group !== group) show(t.dataset.group!, 0, 1);
    }),
  );
  root.querySelectorAll<HTMLButtonElement>(".hb-arrow").forEach((b) =>
    b.addEventListener("click", () => {
      touched();
      const d = Number(b.dataset.dir);
      show(group, index + d, d);
    }),
  );
  // Keyboard arrows on tabs (RTL aware).
  root.querySelector(".hb-tabs")?.addEventListener("keydown", (e) => {
    const k = (e as KeyboardEvent).key;
    if (k !== "ArrowLeft" && k !== "ArrowRight") return;
    const i = tabs.findIndex((t) => t.dataset.group === group);
    const next = tabs[(i + (k === "ArrowLeft" ? 1 : -1) + tabs.length) % tabs.length];
    next.focus();
    next.click();
  });
  // Swipe on touch devices.
  let x0 = 0;
  frame.addEventListener("touchstart", (e) => (x0 = e.touches[0].clientX), { passive: true });
  frame.addEventListener(
    "touchend",
    (e) => {
      const dx = e.changedTouches[0].clientX - x0;
      if (Math.abs(dx) < 40) return;
      touched();
      const d = dx > 0 ? 1 : -1; // RTL: swipe right = next
      show(group, index + d, d);
    },
    { passive: true },
  );

  let inView = true;
  new IntersectionObserver(([e]) => (inView = e.isIntersecting)).observe(frame);

  const start = () => {
    // Pre-build the next shots once the page is idle so switching is instant.
    Object.values(groups).forEach((list) => list.forEach((it) => it.tpl && materialize(it)));
    frame.querySelectorAll<HTMLElement>(".hb-shot:not(.is-active)").forEach((el) => gsap.set(el, { opacity: 0 }));
    schedule();
  };
  setTimeout(start, 900);
}
