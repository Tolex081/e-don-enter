import { useEffect, useRef, useState } from "react";

export const calm = () => window.matchMedia("(prefers-reduced-motion: reduce)").matches;

/** True while the element is on the screen, so nothing plays where nobody can see it. */
export function useInView<T extends Element>(margin = "0px") {
  const ref = useRef<T>(null);
  const [inView, setInView] = useState(false);
  useEffect(() => {
    const watch = new IntersectionObserver(([e]) => setInView(!!e?.isIntersecting), { rootMargin: margin });
    if (ref.current) watch.observe(ref.current);
    return () => watch.disconnect();
  }, [margin]);
  return [ref, inView] as const;
}

/** Stops the endless movement inside a part of the page while it is off the screen. */
export function useRest<T extends Element>() {
  const [ref, inView] = useInView<T>();
  return [ref, inView ? "" : " resting"] as const;
}

/** Counts up to a new total. It always ends on the exact amount, and money going down is never animated. */
export function useCount(target: bigint): bigint {
  const [shown, setShown] = useState(target);
  const from = useRef(target);
  useEffect(() => {
    const start = from.current;
    from.current = target;
    if (target <= start || calm()) return setShown(target);
    let n = 0;
    const t = window.setInterval(() => {
      n++;
      // Whole cents on the way up, so the number never flickers with long tails.
      const cent = 10n ** 16n, now = start + ((target - start) * BigInt(n * (48 - n))) / 576n;
      setShown(n >= 24 ? target : now - (now % cent));
      if (n >= 24) window.clearInterval(t);
    }, 28);
    return () => window.clearInterval(t);
  }, [target]);
  return shown;
}
