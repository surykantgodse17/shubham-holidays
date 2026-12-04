import { useLayoutEffect } from "react";
import { useLocation } from "react-router-dom";

/** Reset window scroll on route changes so detail pages open at the top. */
export function ScrollToTop() {
  const { pathname } = useLocation();

  useLayoutEffect(() => {
    const root = document.documentElement;
    const previous = root.style.scrollBehavior;
    // Override global CSS `scroll-behavior: smooth` so route changes jump, not animate.
    root.style.scrollBehavior = "auto";
    window.scrollTo(0, 0);
    root.style.scrollBehavior = previous;
  }, [pathname]);

  return null;
}
