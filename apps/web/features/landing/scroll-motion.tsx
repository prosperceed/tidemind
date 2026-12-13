"use client";

import { useEffect } from "react";

/**
 * Scroll motion for the landing page, from one observer and one scroll
 * listener:
 * - elements marked `data-reveal` fade and slide in the first time they enter
 *   the viewport (`data-revealed` is set, CSS does the rest);
 * - `--scroll-y` and `--scroll-progress` on <html> drive the hero parallax and
 *   the progress bar;
 * - `data-scrolled` on <html> turns the header solid once the page moves.
 *
 * Content is visible without JavaScript: hiding only starts once this sets
 * `data-motion` on <html>. With reduced motion requested, it only reveals.
 */
export function ScrollMotion() {
  useEffect(() => {
    const root = document.documentElement;
    const reduced = window.matchMedia("(prefers-reduced-motion: reduce)").matches;
    const targets = Array.from(document.querySelectorAll<HTMLElement>("[data-reveal]"));

    if (reduced || typeof IntersectionObserver === "undefined") {
      for (const target of targets) target.dataset.revealed = "";
      return;
    }

    root.dataset.motion = "";
    const observer = new IntersectionObserver(
      (entries) => {
        for (const entry of entries) {
          if (!entry.isIntersecting) continue;
          if (entry.target instanceof HTMLElement) entry.target.dataset.revealed = "";
          observer.unobserve(entry.target);
        }
      },
      { rootMargin: "0px 0px -8% 0px", threshold: 0.12 },
    );
    for (const target of targets) {
      // Anything already scrolled past (a reload mid-page) shows at once.
      if (target.getBoundingClientRect().bottom < 0) target.dataset.revealed = "";
      else observer.observe(target);
    }

    let frame = 0;
    const update = () => {
      frame = 0;
      const y = window.scrollY;
      const max = root.scrollHeight - window.innerHeight;
      root.style.setProperty("--scroll-y", `${y}px`);
      root.style.setProperty("--scroll-progress", max > 0 ? String(Math.min(1, y / max)) : "0");
      if (y > 8) root.dataset.scrolled = "";
      else delete root.dataset.scrolled;
    };
    const onScroll = () => {
      if (!frame) frame = requestAnimationFrame(update);
    };
    update();
    window.addEventListener("scroll", onScroll, { passive: true });
    window.addEventListener("resize", onScroll, { passive: true });

    return () => {
      observer.disconnect();
      window.removeEventListener("scroll", onScroll);
      window.removeEventListener("resize", onScroll);
      if (frame) cancelAnimationFrame(frame);
      delete root.dataset.motion;
      delete root.dataset.scrolled;
      root.style.removeProperty("--scroll-y");
      root.style.removeProperty("--scroll-progress");
    };
  }, []);

  return null;
}
