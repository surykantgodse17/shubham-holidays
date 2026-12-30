import { useLayoutEffect } from "react";
import { useLocation } from "react-router-dom";

/** Reset window scroll on route changes so detail pages open at the top. */
export function ScrollToTop() {
  const { pathname } = useLocation();

  useLayoutEffect(() => {
    window.scrollTo(0, 0);
    document.getElementById("app-scroll")?.scrollTo(0, 0);
  }, [pathname]);

  return null;
}
