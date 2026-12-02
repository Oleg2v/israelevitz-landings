// Shared motion setup: Lenis smooth scroll driven by GSAP's ticker, ScrollTrigger sync.
// Everything is skipped when the user prefers reduced motion.
import { gsap } from "gsap";
import { ScrollTrigger } from "gsap/ScrollTrigger";
import Lenis from "lenis";

export const reducedMotion = () => matchMedia("(prefers-reduced-motion: reduce)").matches;

let started = false;
export function initMotion() {
  gsap.registerPlugin(ScrollTrigger);
  (window as any).ScrollTrigger = ScrollTrigger;
  if (started || reducedMotion()) return { gsap, ScrollTrigger, lenis: null as Lenis | null };
  started = true;
  const lenis = new Lenis({ duration: 1.1, smoothWheel: true, anchors: { offset: -16 } });
  (window as any).__lenis = lenis;
  lenis.on("scroll", ScrollTrigger.update);
  gsap.ticker.add((t) => lenis.raf(t * 1000));
  gsap.ticker.lagSmoothing(0);
  return { gsap, ScrollTrigger, lenis };
}

export { gsap, ScrollTrigger };
