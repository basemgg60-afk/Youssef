import { useCallback, useEffect, useRef, useState } from "react";
import { createPortal } from "react-dom";
import { Maximize2, Minus, Plus, RotateCcw, X } from "lucide-react";
import { Link } from "@tanstack/react-router";
import { getPublicWork } from "@/lib/wasl/api";
import type { PublicWork } from "@/lib/wasl/types";
import { Stage } from "./stage";

export function ProjectViewer({ slug, onClose }: { slug: string; onClose: () => void }) {
  const [work, setWork] = useState<PublicWork | null>(null);
  const [error, setError] = useState("");
  const [scale, setScale] = useState(1);
  const [offset, setOffset] = useState({ x: 0, y: 0 });
  const [dragging, setDragging] = useState(false);
  const [fullscreen, setFullscreen] = useState(false);
  const start = useRef({ x: 0, y: 0, ox: 0, oy: 0 });
  const frame = useRef<HTMLDivElement>(null);

  useEffect(() => {
    let active = true;
    getPublicWork({ data: slug }).then((result) => {
      if (active) {
        if (result) setWork(result);
        else setError("المشروع غير متاح حالياً.");
      }
    }).catch(() => active && setError("تعذّر تحميل المشروع. حاول مرة أخرى."));
    return () => { active = false; };
  }, [slug]);

  useEffect(() => {
    const previous = document.body.style.overflow;
    document.body.style.overflow = "hidden";
    const onKey = (event: KeyboardEvent) => { if (event.key === "Escape") onClose(); };
    window.addEventListener("keydown", onKey);
    return () => { document.body.style.overflow = previous; window.removeEventListener("keydown", onKey); };
  }, [onClose]);

  const changeScale = useCallback((next: number) => setScale(Math.min(3, Math.max(0.5, next))), []);
  function reset() { setScale(1); setOffset({ x: 0, y: 0 }); }
  function wheel(event: React.WheelEvent) {
    event.preventDefault();
    changeScale(scale + (event.deltaY < 0 ? 0.1 : -0.1));
  }
  function pointerDown(event: React.PointerEvent) {
    if (scale <= 1) return;
    setDragging(true);
    start.current = { x: event.clientX, y: event.clientY, ox: offset.x, oy: offset.y };
    (event.currentTarget as HTMLElement).setPointerCapture(event.pointerId);
  }
  function pointerMove(event: React.PointerEvent) {
    if (!dragging) return;
    setOffset({ x: start.current.ox + event.clientX - start.current.x, y: start.current.oy + event.clientY - start.current.y });
  }
  function toggleFullscreen() {
    if (!frame.current) return;
    if (!document.fullscreenElement) void frame.current.requestFullscreen?.().then(() => setFullscreen(true));
    else void document.exitFullscreen?.().then(() => setFullscreen(false));
  }

  return createPortal(
    <div className="fixed inset-0 z-[100] grid place-items-center bg-black/80 p-2 backdrop-blur-sm sm:p-5" onMouseDown={(event) => { if (event.target === event.currentTarget) onClose(); }}>
      <section ref={frame} role="dialog" aria-modal="true" aria-label={work?.title ?? "معاينة المشروع"} className="flex max-h-[96dvh] w-full max-w-6xl flex-col overflow-hidden rounded-2xl border border-white/10 bg-bg shadow-2xl">
        <header className="flex flex-wrap items-center justify-between gap-3 border-b border-line px-4 py-3">
          <div className="min-w-0">
            <h2 className="truncate font-semibold">{work?.title ?? "معاينة المشروع"}</h2>
            <p className="text-xs text-muted">{work ? "استخدم عجلة الماوس للتكبير واسحب لفحص التفاصيل" : "تحميل المعاينة…"}</p>
          </div>
          <div className="flex flex-wrap items-center gap-1">
            <button className="viewer-control" aria-label="تصغير" onClick={() => changeScale(scale - 0.1)}><Minus size={17} /></button>
            <span className="min-w-12 text-center font-mono text-xs" dir="ltr">{Math.round(scale * 100)}%</span>
            <button className="viewer-control" aria-label="تكبير" onClick={() => changeScale(scale + 0.1)}><Plus size={17} /></button>
            <button className="viewer-control" aria-label="إعادة الضبط" onClick={reset}><RotateCcw size={16} /></button>
            <button className="viewer-control" aria-label="ملء الشاشة" onClick={toggleFullscreen}><Maximize2 size={16} /></button>
            <button className="viewer-control" aria-label="إغلاق" onClick={onClose}><X size={18} /></button>
          </div>
        </header>
        <div className="min-h-0 flex-1 overflow-auto bg-[#10110f] p-2 sm:p-4" onWheel={wheel} onDoubleClick={() => changeScale(scale > 1 ? 1 : 1.5)}>
          <div className="mx-auto min-h-[60vh] max-w-5xl" onPointerDown={pointerDown} onPointerMove={pointerMove} onPointerUp={() => setDragging(false)} onPointerCancel={() => setDragging(false)} style={{ cursor: scale > 1 ? dragging ? "grabbing" : "grab" : "default", touchAction: scale > 1 ? "none" : "pan-y" }}>
            {work ? <div style={{ transform: `translate(${offset.x}px, ${offset.y}px) scale(${scale})`, transformOrigin: "center top", transition: dragging ? "none" : "transform 120ms ease-out" }}><Stage kind={work.kind} title={work.title} source={work.source} embedUrl={work.embedUrl} slug={work.slug} /></div> : <div className="grid min-h-[60vh] place-items-center text-sm text-muted">{error || "يتم تجهيز المعاينة…"}</div>}
          </div>
        </div>
        {work ? <footer className="flex flex-wrap items-center justify-between gap-3 border-t border-line px-4 py-3 text-sm"><span className="text-muted">{work.summary}</span><Link to="/work/$slug" params={{ slug: work.slug }} onClick={onClose} className="text-fg underline underline-offset-4">فتح صفحة المشروع</Link></footer> : null}
      </section>
      <style>{`.viewer-control{display:grid;place-items:center;width:36px;height:36px;border:1px solid var(--line);border-radius:10px;color:var(--fg)}.viewer-control:hover{background:var(--surface)}`}</style>
    </div>, document.body,
  );
}
