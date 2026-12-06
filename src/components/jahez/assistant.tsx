import { useEffect, useState } from "react";
import { useRouterState } from "@tanstack/react-router";
import { useReducedMotion } from "framer-motion";
import { usePrefs, useT } from "@/lib/jahez/i18n";
import type { Pose } from "@/lib/jahez/assist";

export function Assistant() {
  const t = useT();
  const { prefs } = usePrefs();
  const reduced = useReducedMotion();
  const path = useRouterState({ select: (state) => state.location.pathname });
  const [open, setOpen] = useState(true);
  const [pose, setPose] = useState<Pose>("wave");
  const [tip, setTip] = useState("");
  const [look, setLook] = useState({ x: -8, y: 8 });

  useEffect(() => {
    const timer = window.setTimeout(() => setPose("idle"), 2200);
    return () => window.clearTimeout(timer);
  }, []);

  useEffect(() => {
    const onAssist = (event: Event) => {
      const detail = (event as CustomEvent<{ pose?: Pose; tip?: string }>).detail;
      if (detail?.pose) setPose(detail.pose);
      if (detail?.tip) setTip(detail.tip);
      if (detail?.pose === "done") {
        window.setTimeout(() => setPose("idle"), 1800);
      }
    };
    window.addEventListener("jahez-assist", onAssist);
    return () => window.removeEventListener("jahez-assist", onAssist);
  }, []);

  useEffect(() => {
    if (reduced) return;
    const onMove = (event: PointerEvent) => {
      const x = (event.clientX / window.innerWidth - 0.5) * 28;
      const y = (event.clientY / window.innerHeight - 0.5) * -16;
      setLook({ x, y });
    };
    window.addEventListener("pointermove", onMove);
    return () => window.removeEventListener("pointermove", onMove);
  }, [reduced]);

  const routeTip = path.startsWith("/studio/new")
    ? t.tipUpload
    : path.startsWith("/work")
      ? t.tipZoom
      : path.startsWith("/studio")
        ? t.tipStudio
        : t.tipHello;
  const line = tip || routeTip;

  return (
    <div className="fixed bottom-4 end-4 z-40 flex flex-col items-end gap-2">
      {open && prefs.tips ? (
        <p className="panel max-w-56 px-3 py-2 text-xs leading-5 text-muted">{line}</p>
      ) : null}
      <button
        type="button"
        className="panel press grid size-16 place-items-center overflow-hidden"
        aria-expanded={open}
        aria-label={open ? t.assistClose : t.assistOpen}
        onClick={() => {
          setOpen((value) => !value);
          setPose("wave");
        }}
      >
        <Panther pose={pose} look={reduced ? { x: -8, y: 6 } : look} />
      </button>
    </div>
  );
}

function Panther({ pose, look }: { pose: Pose; look: { x: number; y: number } }) {
  const leap = pose === "done" ? -18 : pose === "load" ? 10 : -8;
  return (
    <span className="panther-stage" aria-hidden>
      <span
        className={`panther pose-${pose}`}
        style={{ transform: `rotateX(${look.y + leap * 0.2}deg) rotateY(${look.x}deg) rotateZ(${leap}deg)` }}
      >
        <span className="tail" />
        <span className="torso" />
        <span className="head">
          <span className="ear ear-a" />
          <span className="ear ear-b" />
          <span className="eye" />
        </span>
        <span className="leg leg-a" />
        <span className="leg leg-b" />
        <span className={`leg leg-c ${pose === "wave" || pose === "idle" ? "paw-wave" : ""}`} />
        <span className="leg leg-d" />
      </span>
    </span>
  );
}
