import { useEffect, useRef, useState } from "react";
import { Link } from "@tanstack/react-router";
import { Download, Maximize2, Minus, Plus, Settings2, X } from "lucide-react";
import { getPublicWork } from "@/lib/wasl/api";
import type { PublicWork } from "@/lib/wasl/types";
import { useT } from "@/lib/jahez/i18n";
import { assist } from "@/lib/jahez/assist";
import { Button } from "@/components/ui/button";
import { Stage, type StageView } from "@/components/wasl/stage";

export function ProjectPreview({ slug, onClose }: { slug: string; onClose: () => void }) {
  const t = useT();
  const [work, setWork] = useState<PublicWork | null>(null);
  const [missing, setMissing] = useState(false);

  useEffect(() => {
    let live = true;
    assist("load");
    getPublicWork({ data: slug })
      .then((row) => {
        if (!live) return;
        if (!row) setMissing(true);
        else {
          setWork(row);
          assist("done", undefined);
        }
      })
      .catch(() => {
        if (live) setMissing(true);
      });
    return () => {
      live = false;
    };
  }, [slug]);

  if (!work) {
    return (
      <div className="fixed inset-0 z-[55] grid place-items-center bg-bg/80 p-4" role="dialog">
        <p className="text-sm text-muted">{missing ? t.empty : t.loading}</p>
        <button type="button" className="absolute end-4 top-4 h-11 px-3 text-sm" onClick={onClose}>
          {t.close}
        </button>
      </div>
    );
  }
  return <ProjectViewer work={work} mode="modal" onClose={onClose} />;
}

export function ProjectViewer({
  work,
  mode,
  onClose,
}: {
  work: PublicWork;
  mode: "modal" | "inline";
  onClose?: () => void;
}) {
  const t = useT();
  const frame = useRef<HTMLDivElement>(null);
  const viewport = useRef<HTMLDivElement>(null);
  const zoomRef = useRef(1);
  const panRef = useRef({ x: 0, y: 0 });
  const drag = useRef<{ x: number; y: number; px: number; py: number } | null>(null);
  const [zoom, setZoom] = useState(1);
  const [pan, setPan] = useState({ x: 0, y: 0 });
  const [interact, setInteract] = useState(false);
  const [advanced, setAdvanced] = useState(false);
  const [full, setFull] = useState(false);
  const [view, setView] = useState<StageView>({ wrap: true, lineNumbers: false, fontSize: 12, canvas: "dark" });

  function applyZoom(next: number) {
    const clamped = Math.min(4, Math.max(0.5, next));
    zoomRef.current = clamped;
    setZoom(clamped);
  }

  function reset(next = 1) {
    panRef.current = { x: 0, y: 0 };
    setPan({ x: 0, y: 0 });
    applyZoom(next);
  }

  useEffect(() => {
    const el = viewport.current;
    if (!el) return;
    const onWheel = (event: WheelEvent) => {
      event.preventDefault();
      applyZoom(zoomRef.current * (event.deltaY < 0 ? 1.08 : 0.92));
    };
    el.addEventListener("wheel", onWheel, { passive: false });
    return () => el.removeEventListener("wheel", onWheel);
  }, []);

  useEffect(() => {
    if (mode !== "modal") return;
    const onKey = (event: KeyboardEvent) => {
      if (event.key === "Escape") onClose?.();
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [mode, onClose]);

  useEffect(() => {
    assist("idle");
    const id = window.setTimeout(() => assist("wave"), 400);
    return () => window.clearTimeout(id);
  }, [work.slug]);

  function download() {
    const ext = work.kind === "python" ? "py" : work.kind === "html" ? "html" : "gd";
    const blob = new Blob([work.source || ""], { type: "text/plain;charset=utf-8" });
    const url = URL.createObjectURL(blob);
    const link = document.createElement("a");
    link.href = url;
    link.download = `${work.slug}.${ext}`;
    link.click();
    URL.revokeObjectURL(url);
  }

  async function toggleFull() {
    const el = frame.current;
    if (!el) return;
    if (document.fullscreenElement) {
      await document.exitFullscreen();
      setFull(false);
      return;
    }
    await el.requestFullscreen();
    setFull(true);
  }

  const shell = (
    <div ref={frame} className={mode === "modal" ? "panel flex max-h-[92vh] w-full max-w-6xl flex-col overflow-hidden" : "panel overflow-hidden"}>
      <div className="flex flex-wrap items-center gap-2 border-b border-line px-3 py-2">
        <p className="min-w-0 flex-1 truncate text-sm">{work.title}</p>
        <IconButton label={t.zoomOut} onClick={() => applyZoom(zoom - 0.25)}>
          <Minus className="size-4" />
        </IconButton>
        <IconButton label={t.zoomIn} onClick={() => applyZoom(zoom + 0.25)}>
          <Plus className="size-4" />
        </IconButton>
        <TextButton onClick={() => reset(1)}>{t.actual}</TextButton>
        <TextButton onClick={() => reset(0.85)}>{t.fit}</TextButton>
        <IconButton label={full ? t.exitFullscreen : t.fullscreen} onClick={() => void toggleFull()}>
          <Maximize2 className="size-4" />
        </IconButton>
        <IconButton label={t.download} onClick={download} disabled={!work.source.trim()}>
          <Download className="size-4" />
        </IconButton>
        <IconButton label={t.advanced} onClick={() => setAdvanced((value) => !value)}>
          <Settings2 className="size-4" />
        </IconButton>
        <TextButton onClick={() => setInteract((value) => !value)}>{interact ? t.interact : t.panMode}</TextButton>
        {mode === "modal" ? (
          <IconButton label={t.close} onClick={onClose}>
            <X className="size-4" />
          </IconButton>
        ) : (
          <Button variant="ghost" asChild>
            <Link to="/work/$slug" params={{ slug: work.slug }}>
              {t.page}
            </Link>
          </Button>
        )}
      </div>
      {advanced ? (
        <div className="grid gap-3 border-b border-line px-3 py-3 sm:grid-cols-2">
          <label className="flex items-center justify-between gap-3 text-sm">
            {t.wrap}
            <input type="checkbox" checked={view.wrap} onChange={(event) => setView({ ...view, wrap: event.target.checked })} />
          </label>
          <label className="flex items-center justify-between gap-3 text-sm">
            {t.lineNumbers}
            <input type="checkbox" checked={view.lineNumbers} onChange={(event) => setView({ ...view, lineNumbers: event.target.checked })} />
          </label>
          <label className="flex items-center justify-between gap-3 text-sm">
            {t.fontSize}
            <input
              type="range"
              min={11}
              max={20}
              value={view.fontSize}
              onChange={(event) => setView({ ...view, fontSize: Number(event.target.value) })}
            />
          </label>
          <label className="flex items-center justify-between gap-3 text-sm">
            {t.previewBg}
            <select
              className="h-11 rounded-control border border-line bg-bg px-2"
              value={view.canvas}
              onChange={(event) => setView({ ...view, canvas: event.target.value === "light" ? "light" : "dark" })}
            >
              <option value="dark">{t.night}</option>
              <option value="light">{t.day}</option>
            </select>
          </label>
        </div>
      ) : null}
      <div
        ref={viewport}
        className="relative min-h-72 overflow-hidden bg-bg"
        onDoubleClick={() => applyZoom(zoomRef.current > 1.2 ? 1 : 2)}
        onPointerDown={(event) => {
          if (interact) return;
          (event.currentTarget as HTMLDivElement).setPointerCapture(event.pointerId);
          drag.current = { x: event.clientX, y: event.clientY, px: panRef.current.x, py: panRef.current.y };
        }}
        onPointerMove={(event) => {
          if (!drag.current) return;
          const next = {
            x: drag.current.px + event.clientX - drag.current.x,
            y: drag.current.py + event.clientY - drag.current.y,
          };
          panRef.current = next;
          setPan(next);
        }}
        onPointerUp={() => {
          drag.current = null;
        }}
      >
        <div
          className="origin-top-left"
          style={{ transform: `translate(${pan.x}px, ${pan.y}px) scale(${zoom})` }}
        >
          <Stage
            kind={work.kind}
            title={work.title}
            source={work.source}
            embedUrl={work.embedUrl}
            slug={work.slug}
            view={view}
          />
        </div>
        {interact ? null : <div className="absolute inset-0" />}
      </div>
    </div>
  );

  if (mode === "inline") return shell;
  return (
    <div
      className="fixed inset-0 z-[55] grid place-items-center bg-bg/80 p-3 md:p-6"
      role="dialog"
      aria-modal="true"
      aria-label={work.title}
      onClick={(event) => {
        if (event.target === event.currentTarget) onClose?.();
      }}
    >
      {shell}
    </div>
  );
}

function IconButton({
  children,
  label,
  onClick,
  disabled,
}: {
  children: React.ReactNode;
  label: string;
  onClick?: () => void;
  disabled?: boolean;
}) {
  return (
    <button
      type="button"
      aria-label={label}
      title={label}
      disabled={disabled}
      onClick={onClick}
      className="press grid size-11 place-items-center rounded-control border border-line text-fg disabled:opacity-40"
    >
      {children}
    </button>
  );
}

function TextButton({ children, onClick }: { children: React.ReactNode; onClick: () => void }) {
  return (
    <button type="button" onClick={onClick} className="press h-11 rounded-control border border-line px-3 text-xs">
      {children}
    </button>
  );
}
