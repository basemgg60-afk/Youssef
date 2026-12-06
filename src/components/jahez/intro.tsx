import { useEffect, useState } from "react";
import { useReducedMotion } from "framer-motion";
import { useT } from "@/lib/jahez/i18n";

const KEY = "jahez-intro";

export function IntroOverlay() {
  const t = useT();
  const reduced = useReducedMotion();
  const [show, setShow] = useState(false);

  useEffect(() => {
    try {
      if (sessionStorage.getItem(KEY) === "1") return;
    } catch {
      return;
    }
    setShow(true);
  }, []);

  useEffect(() => {
    if (!show || reduced) return;
    const timer = window.setTimeout(() => dismiss(), 5600);
    return () => window.clearTimeout(timer);
  }, [show, reduced]);

  function dismiss() {
    try {
      sessionStorage.setItem(KEY, "1");
    } catch {
      /* private mode */
    }
    setShow(false);
    window.dispatchEvent(new CustomEvent("jahez-intro-done"));
  }

  if (!show) return null;

  return (
    <div className="fixed inset-0 z-[60] grid place-items-center bg-bg text-fg" role="dialog" aria-label={t.brand}>
      <div className="grid-fade pointer-events-none absolute inset-0" />
      <button
        type="button"
        onClick={dismiss}
        className="press absolute end-4 top-4 z-10 h-11 rounded-control border border-line bg-surface px-4 text-sm"
      >
        {t.skip}
      </button>
      <div className={`relative mx-auto w-[min(92vw,440px)] text-center ${reduced ? "" : "intro-rise"}`}>
        <img
          src="/brand/jahez-mark.jpg"
          alt={t.brand}
          className="mx-auto aspect-square w-full rounded-card object-cover shadow-[0_0_80px_rgb(94_231_255/0.18)]"
        />
        <p className="mt-6 text-xs tracking-[0.35em] text-muted">{t.latin}</p>
        <p className="mt-3 text-sm text-muted">{t.tagline}</p>
      </div>
    </div>
  );
}
